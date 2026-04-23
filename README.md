# Campaign Monitor Transactional Email Tester

A web-based tool for the Campaign Monitor support team to test all three transactional email methods:
- **Classic API** — send email supplying full content via the CM API
- **Smart Email** — trigger a pre-built CM template with optional variables
- **Classic SMTP** — send via Campaign Monitor's SMTP gateway

---

## Deploy to Railway (Recommended — free tier available)

1. Create a free account at [railway.app](https://railway.app)
2. Click **New Project → Deploy from GitHub repo**
   - Or use **Deploy from local** and upload this folder
3. Railway auto-detects Node.js and runs `npm start`
4. Once deployed, Railway gives you a public URL (e.g. `https://cm-tester.up.railway.app`)
5. Share that URL with the support team — no installs needed

### Via Railway CLI (alternative)
```bash
npm install -g @railway/cli
railway login
railway init
railway up
```

---

## Deploy to Render (also free tier)

1. Push this folder to a GitHub repo
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your GitHub repo
4. Set:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** Node
5. Click Deploy — Render gives you a public URL

---

## Run Locally (for testing)

Requires [Node.js](https://nodejs.org) v16+.

```bash
npm install
npm start
```

Then open `http://localhost:3000` in your browser.

---

## Project Structure

```
cm-email-tester/
├── server.js          # Express server + API proxy routes
├── package.json
├── public/
│   └── index.html     # Full UI (single file)
└── README.md
```

## API Routes (server-side)

| Route | Description |
|-------|-------------|
| `POST /api/send-classic` | Proxies Classic Transactional API call |
| `POST /api/list-smart-emails` | Fetches Smart Email list for an account |
| `POST /api/send-smart` | Sends a Smart Transactional email |
| `POST /api/send-smtp` | Sends via CM SMTP (smtp.csend.com:587) |

## Security Notes

- API keys and SMTP credentials are **never stored** — they are passed through in-memory per request only
- All CM API calls are made server-side, avoiding CORS issues
- For production use, consider adding basic auth to the Express app to prevent public access
