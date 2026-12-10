# Save Your Day

The existing Vietnamese invitation-card site is served by Node.js. Email/password accounts, server sessions, and orders use MySQL. The invitation designer, saved designs, and cart still use this browser's local storage.

## Local setup

Requirements: Node.js 20.6 or newer and MySQL 8.0 or newer (or a compatible managed MySQL service).

1. Create a MySQL database and user that can create/read/write tables in that database. The schema file creates the `save_your_day` database if the connecting account has that privilege. If your database administrator creates it for you, remove the `CREATE DATABASE` and `USE save_your_day` statements from the setup before running it, or use a separate user with access to that database.
2. Copy `.env.example` to `.env`. Set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` to your own connection details. Set `MYSQL_SSL=true` when your hosted database requires TLS; its certificate must be trusted by Node.js. `.env` is ignored by Git and must stay private. Never put database credentials in browser code or send them in chat.
3. Run [`mysql/schema.sql`](mysql/schema.sql) in your MySQL client. The seed uses `INSERT IGNORE`, so it will not overwrite product prices that you later update.
4. Install dependencies with `npm install`, start with `npm run dev`, and open `http://127.0.0.1:3000`. Deploy the Node server behind an HTTPS reverse proxy and set `NODE_ENV=production` so session cookies are Secure. Set database connection variables through the host's secret/environment settings.

The server hashes passwords with bcrypt and creates random, HttpOnly, SameSite session cookies; only a hash of each session token is stored in MySQL. Order requests require a valid session, and product prices and order totals are calculated by the server using the database catalog. New orders always remain `pending` with payment method `unconfigured`.

## Not configured yet

Google/Facebook buttons are placeholders: implementing either provider requires choosing and configuring its OAuth app credentials and callback handling. Email confirmation and password recovery require an email delivery provider. Payment is also not connected; choose a QR/bank-transfer provider and add a signature-verified, idempotent webhook before accepting or marking payments as received. Never treat a client action as proof of payment.

No hosting, database service, OAuth apps, email provider, or payment provider has been created or configured for you.

Run local server checks with `npm test`; `node --check app.js` and `node --check server.js` verify JavaScript syntax.
