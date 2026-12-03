This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Deploy on Railway

1. Push the repo to GitHub, then in Railway: **New Project → Deploy from GitHub repo**. `railway.json` sets build/start; Node >= 22 is taken from `engines`.
2. Add a **Volume** to the service and mount it at `/data` (the SQLite database must live on a volume, otherwise it is wiped on every deploy).
3. Set **Variables**:
   - `PORTAL_DB_PATH=/data/portal.db`
   - `ADMIN_LOGIN=admin`
   - `ADMIN_PASSWORD=<strong password>` (if unset, the default `admin` / `admin2026` is used — change it!)
   - `PORTAL_SESSION_SECRET=<long random string>` (optional; otherwise generated and stored in the DB)
4. **Settings → Networking → Generate Domain**.

On every start the admin account is created if missing. If `ADMIN_PASSWORD` is set explicitly, the admin password is reset to it on each start.
