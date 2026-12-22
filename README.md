<<<<<<< HEAD
# ChaseFlow — Invoice Payment Chaser

Track unpaid invoices, see who owes you what, and send polite-to-firm reminders by email or WhatsApp.
Pure static site: **no backend, no build step, no dependencies.**

## Deploy to Netlify
1. Go to https://app.netlify.com/drop
2. Drag this whole folder onto the page. Done.

(Or connect a Git repo — `netlify.toml` already sets the publish directory to the root.)

## Pages
| File | Purpose |
|---|---|
| `index.html` | Marketing landing page |
| `login.html` | Business-user sign in / sign up, and Admin sign in (`?as=admin`) |
| `app.html` | User app: dashboard, invoices, clients (one-time business setup on first login) |
| `admin.html` | Admin console: overview, accounts (suspend / reset password), activity log |

## First run
- Users: **Get started → Create an account**.
- Admin: open `login.html?as=admin`. The first visit asks you to create the admin account (no default password exists).

## Records are permanent
Invoices, payments and reminders can't be edited or deleted anywhere in the UI (no settings, backup or delete screens). Business details are entered once at first login and locked. Message text is edited when sending.

## Important limits (read before selling)
- **Permanence is enforced by the interface only.** Data lives in the browser, so someone using dev tools could still change it. True tamper-proof records need a hosted backend.
All data lives in each visitor's own browser (`localStorage`). That makes it private and free to host, but:
- **Accounts and invoices are per device/browser.** There is no sync between devices or users.
- **The admin only sees accounts created on the same browser.** It is a device-level console, not a central SaaS admin.
- **Login is client-side.** Passwords are salted + hashed (PBKDF2), but anyone with access to the browser's dev tools can read or edit local data. It protects against casual access, not a determined attacker.
- Reminders are **prepared, not sent automatically**: buttons open the user's own email app (`mailto:`) or WhatsApp (`wa.me`).

To sell it as a multi-user service (shared admin, sync, automatic sending) you would add a hosted backend later
(e.g. Supabase/Firebase + Netlify Functions). The UI here can stay as it is.

## SEO checklist (after you know your domain)
The landing page already has title, description, Open Graph / Twitter tags, structured data, `robots.txt` and a 404 page. Two things need your real URL, so set them once deployed:
1. In `index.html` add `<link rel="canonical" href="https://YOUR-DOMAIN/">` and change `og:image` / `twitter:image` to `https://YOUR-DOMAIN/assets/og-image.png`.
2. Add a `sitemap.xml` listing `https://YOUR-DOMAIN/` and a `Sitemap:` line in `robots.txt`.
App, admin and login pages are `noindex`.

## Security headers
`netlify.toml` sets a strict Content-Security-Policy, HSTS, no-framing and no-sniff headers. If you add external scripts, fonts or images, allow them in that policy.

## Customising
- Brand colours and spacing: CSS variables at the top of `css/styles.css`.
- Message templates: defaults in `js/app.js` (`TPL`); users edit the text when sending.
- Currency list: `js/app.js` (`cur_` in `setup`).
- Before deploying, delete the `.claude` folder (local preview config only).
=======
# ChaseFlow
>>>>>>> fb72880b6782b428af4306ae64005f2f5f722c81
