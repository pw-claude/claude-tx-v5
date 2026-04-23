'use strict';

const express    = require('express');
const https      = require('https');
const nodemailer = require('nodemailer');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── Helper: make an HTTPS request, return { statusCode, body } ────────────────
function httpsRequest(options, bodyStr) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let parsed;
        try { parsed = JSON.parse(data); } catch { parsed = data; }
        resolve({ statusCode: res.statusCode, body: parsed });
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

function cmAuth(apiKey) {
  return 'Basic ' + Buffer.from(apiKey + ':x').toString('base64');
}

// ── POST /api/send-classic ────────────────────────────────────────────────────
app.post('/api/send-classic', async (req, res) => {
  const { apiKey, clientId, payload } = req.body;
  if (!apiKey) return res.status(400).json({ error: 'API key is required' });

  const qs    = clientId ? '?clientID=' + encodeURIComponent(clientId) : '';
  const body  = JSON.stringify(payload);

  try {
    const result = await httpsRequest({
      hostname: 'api.createsend.com',
      path:     '/api/v3.3/transactional/classicEmail/send' + qs,
      method:   'POST',
      headers:  {
        'Authorization': cmAuth(apiKey),
        'Content-Type':  'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, body);
    res.status(result.statusCode).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/list-smart-emails ───────────────────────────────────────────────
app.post('/api/list-smart-emails', async (req, res) => {
  const { apiKey, clientId } = req.body;
  if (!apiKey) return res.status(400).json({ error: 'API key is required' });

  const qs = clientId
    ? '?status=active&clientID=' + encodeURIComponent(clientId)
    : '?status=active';

  try {
    const result = await httpsRequest({
      hostname: 'api.createsend.com',
      path:     '/api/v3.3/transactional/smartEmail' + qs,
      method:   'GET',
      headers:  { 'Authorization': cmAuth(apiKey) }
    });
    res.status(result.statusCode).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/send-smart ──────────────────────────────────────────────────────
app.post('/api/send-smart', async (req, res) => {
  const { apiKey, smartEmailId, payload } = req.body;
  if (!apiKey)       return res.status(400).json({ error: 'API key is required' });
  if (!smartEmailId) return res.status(400).json({ error: 'Smart Email ID is required' });

  const body = JSON.stringify(payload);

  try {
    const result = await httpsRequest({
      hostname: 'api.createsend.com',
      path:     '/api/v3.3/transactional/smartEmail/' + encodeURIComponent(smartEmailId) + '/send',
      method:   'POST',
      headers:  {
        'Authorization': cmAuth(apiKey),
        'Content-Type':  'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, body);
    res.status(result.statusCode).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/send-smtp ───────────────────────────────────────────────────────
app.post('/api/send-smtp', async (req, res) => {
  const { smtpToken, port: portRaw, from, to, cc, subject, htmlBody, textBody,
          groupName, trackOpens, trackClicks, inlineCSS } = req.body;
  if (!smtpToken) {
    return res.status(400).json({ error: 'SMTP token is required' });
  }

  // Validate port — only allow known CM ports
  const ALLOWED_PORTS = [25, 465, 587, 2525];
  const port = parseInt(portRaw, 10) || 587;
  if (!ALLOWED_PORTS.includes(port)) {
    return res.status(400).json({ error: 'Invalid port. Must be one of: 25, 465, 587, 2525' });
  }

  // Port 465 uses implicit SSL/TLS; all others use STARTTLS (secure: false)
  const secure = (port === 465);

  const transporter = nodemailer.createTransport({
    host:              'smtp.api.createsend.com',
    port,
    secure,
    auth:              { user: smtpToken, pass: smtpToken },
    tls:               { rejectUnauthorized: false },
    connectionTimeout: 30000,
    greetingTimeout:   20000,
    socketTimeout:     30000
  });

  const mail = { from, to, subject, headers: {} };
  if (cc)       mail.cc   = cc;
  if (htmlBody) mail.html = htmlBody;
  if (textBody) mail.text = textBody;

  // Campaign Monitor custom SMTP headers
  if (groupName)                 mail.headers['X-CMail-GroupName']   = groupName;
  if (trackOpens  !== undefined) mail.headers['X-CMail-TrackOpens']  = trackOpens  ? 'true' : 'false';
  if (trackClicks !== undefined) mail.headers['X-CMail-TrackClicks'] = trackClicks ? 'true' : 'false';
  if (inlineCSS   !== undefined) mail.headers['X-CMail-InlineCSS']   = inlineCSS   ? 'true' : 'false';

  try {
    const info = await transporter.sendMail(mail);
    res.json({
      statusCode: 200,
      body: {
        accepted:  info.accepted,
        rejected:  info.rejected,
        messageId: info.messageId,
        response:  info.response
      }
    });
  } catch (err) {
    // Return a clean, descriptive error rather than a raw timeout stack
    const msg = err.code === 'ETIMEDOUT'  ? `Connection timed out on port ${port}. Try a different port.`
              : err.code === 'ECONNREFUSED' ? `Connection refused on port ${port}. Try a different port.`
              : err.code === 'EAUTH'        ? 'Authentication failed. Check your SMTP token.'
              : err.message;
    res.status(500).json({ error: msg });
  }
});

// ── Fallback → index.html ─────────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log('CM Email Tester running on port ' + PORT);
});
