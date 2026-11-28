# SKYON WhatsApp Studio

Authenticated lead research, campaign review, and WhatsApp conversation management using SQLite and a locally linked WhatsApp Web session.

## Requirements and first setup

Use Node.js 24 or newer. The backend uses Node's built-in `node:sqlite` module.

```powershell
npm install
Copy-Item .env.example .env
```

Set a unique `BOOTSTRAP_ADMIN_EMAIL` and a `BOOTSTRAP_ADMIN_PASSWORD` with at least 12 characters. On the first startup, SKYON creates that administrator account. These bootstrap values are ignored once any account exists; changing the environment variable later does not reset a password. Do not commit `.env` or paste credentials into the UI.

For production, set `NODE_ENV=production`, serve the app only over HTTPS, and set `APP_ORIGIN` to the exact public origin (scheme and hostname, no trailing slash). Set `TRUST_PROXY` only to the number of trusted reverse proxies in front of the app.

## Deploy on a VPS with Cloudflare Tunnel

The current WhatsApp Web browser session and SQLite database need a persistent machine and disk. This deployment runs the Node app and headless browser in Docker on a VPS; Cloudflare Tunnel provides the public HTTPS hostname. It does not run the app inside Cloudflare Workers or Pages.

1. Push the source to a private GitHub repository. `.gitignore` excludes `.env`, the local database and uploaded lead files, and WhatsApp session credentials. Review the staged files before the first push.
2. Provision a Linux VPS with Docker Engine and the Docker Compose plugin. Clone the repository there and create a private `.env` from `.env.example`.
3. Configure your deployment mode in `.env`:
   - **Direct / Standalone Mode**: Set `APP_ORIGIN=http://localhost:3000` (or your domain). Run `docker compose up -d --build`. The application is published on `HOST_PORT` (default 3000).
   - **Cloudflare Tunnel Mode**: Set `APP_ORIGIN` to your public HTTPS hostname (e.g. `https://studio.example.com`) and set `CLOUDFLARE_TUNNEL_TOKEN` to your tunnel token. In Cloudflare Zero Trust, point the public hostname route to `http://app:3000`. Run `docker compose --profile tunnel up -d --build`. The Compose file sets `TRUST_PROXY=1` for the single `cloudflared` proxy hop.
4. From the repository directory on the VPS, run:

   ```sh
   # Standalone mode:
   docker compose up -d --build

   # Or Cloudflare Tunnel mode:
   docker compose --profile tunnel up -d --build
   docker compose logs -f app cloudflared
   ```

The app has no publicly published Docker port; traffic reaches it through the tunnel. Docker named volumes persist the SQLite data and linked-device session across container rebuilds. Back up these volumes securely. A new deployment starts with empty data volumes; your current local database, uploaded lead files, and linked WhatsApp session are **not** automatically transferred. Re-link WhatsApp in Settings on the VPS. Do not copy a live SQLite database without using a consistent backup.

The GitHub Actions workflow runs the test suite and builds the frontend on pushes and pull requests. It does not deploy to the VPS; deployment is performed by running Compose on the VPS.

## Link WhatsApp

Sign in as an administrator, open **Settings**, and start either QR login or phone-number pairing. For QR login, open WhatsApp on your phone, go to **Linked devices → Link a device**, and scan the code shown in Settings. For phone pairing, choose **Phone-number code**, enter the phone number with country code, then enter the displayed code in WhatsApp under **Linked devices → Link with phone number**.

The linked session is stored in `.wwebjs_auth/` on the same machine and reused when you start the browser session again. Keep this folder private and backed up securely; do not commit or share it. Run a single application instance against a session directory. Stopping the browser session preserves the local login.

This uses the **unofficial WhatsApp Web client**, not Meta's supported WhatsApp Business Cloud API. WhatsApp may change or block this integration, disconnect the linked device, or restrict the account. Use only a WhatsApp account you control, message recipients who have opted in, and use the official Cloud API for a production service. A previous `npm audit` reported 16 dependency advisories (11 high, 5 moderate); review current audit results and resolve them before treating this as a public production service. Avoid forced dependency upgrades without compatibility testing.

## Run and validate

```powershell
npm start
npm test
npm run build
```

Open the configured origin and sign in with the bootstrap administrator account. Administrators can add Agent/Admin accounts in **Settings**. Agents can work with leads and inbox conversations; only administrators can link WhatsApp, start/stop campaigns, send a test message, change accounts, or delete conversations.

Campaign dispatch requires documented opt-in, a saved draft, server-side approval, the configured daily cap, a delay between sends, and the India-time send window. The application enforces a maximum daily cap of 30 sends, a 45–90 second delay, and a 10:00–19:00 India-time window. These controls do not guarantee WhatsApp policy compliance.

## Inbox, retention, and replies

Direct inbound WhatsApp messages, outbound campaign messages, replies, and available delivery acknowledgements are persisted in `data/skyon.db`. Messages are retained until an administrator deletes their conversation from the inbox. Back up the database securely and apply your organization's privacy and retention policy.

Free-form replies are allowed only within 24 hours of the customer's latest inbound message. The server blocks replies after that window. Group messages are not imported.

## CLI and legacy session data

The CLI supports CSV import, previews, and research. Live sends are available only through the authenticated dashboard. Existing `.wwebjs_auth` session data is reused; if the directory belongs to a different or unwanted account, stop before linking and have an administrator explicitly unlink or remove that session.

The first application startup requires bootstrap administrator credentials if the database has no users. Additive SQLite migrations preserve lead data in an existing database while creating the auth and inbox tables.
