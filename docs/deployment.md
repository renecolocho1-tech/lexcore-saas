# LexCore SaaS Production Deployment

This guide prepares LexCore SaaS v1 for an initial production deployment, preferably on Vercel.

## Recommended Platform

Use Vercel for the Next.js application and Supabase for PostgreSQL, Auth, and Storage.

Recommended production flow:

1. Create or select the production Supabase project.
2. Configure Supabase Auth redirect URLs.
3. Create the private Storage bucket.
4. Configure Resend sender/domain.
5. Add environment variables in Vercel.
6. Apply Prisma migrations against production.
7. Deploy the app.
8. Verify the final production domain and `NEXT_PUBLIC_APP_URL`.
9. Run the post-deploy checklist.

## Required Environment Variables

Set these variables in Vercel Project Settings > Environment Variables:

```env
DATABASE_URL=
DIRECT_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=
RESEND_API_KEY=
RESEND_FROM_EMAIL=
```

Notes:

- `DATABASE_URL` should use the pooled Supabase connection string for application traffic.
- `DIRECT_URL` should use the direct Supabase connection string for Prisma migrations.
- `NEXT_PUBLIC_APP_URL` must be the production app URL, for example `https://lexcore.example.com`.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only. Never expose it in browser code.
- Only public Supabase URL, public anon key, and app URL should use the `NEXT_PUBLIC_` prefix.
- Do not use `localhost` values in production.

## Prisma and Database

The Prisma datasource is PostgreSQL:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

Before deploying, apply migrations intentionally from a trusted machine or CI job:

```bash
npm install
npx prisma generate
npx prisma migrate deploy
```

For local development, `npx prisma migrate dev` is fine. For production, prefer `npx prisma migrate deploy`.

The Vercel build should not run destructive or interactive migrations automatically. Prisma Client is generated during install through the `postinstall` script:

```bash
prisma generate
```

The project build command is:

```bash
npm run build
```

## Vercel Settings

Suggested Vercel settings:

- Framework Preset: Next.js
- Install Command: `npm install` or the Vercel default install command.
- Build Command: `npm run build`
- Output Directory: leave default
- Development Command: `npm run dev`

Add all required environment variables for Production, Preview, and Development as appropriate.

Concrete Vercel setup:

1. Connect the Git repository to a new Vercel project.
2. Confirm the framework preset is Next.js.
3. Add every required environment variable before the first production build.
4. Confirm the Build Command is `npm run build`.
5. Keep the default Install Command or set it to `npm install`.
6. Deploy after production database migrations have been applied.
7. Confirm the generated Vercel domain or custom domain.
8. Set `NEXT_PUBLIC_APP_URL` to the final public domain.
9. Redeploy if `NEXT_PUBLIC_APP_URL` changed after the first deployment.

## Supabase Auth

In Supabase Auth settings, configure the production app URL and allowed redirect URLs.

Use the production domain:

```txt
https://your-production-domain.com
https://your-production-domain.com/auth/callback
https://your-production-domain.com/invitations/accept
```

For local development, keep:

```txt
http://localhost:3000
http://localhost:3000/auth/callback
http://localhost:3000/invitations/accept
```

Email/password auth and email confirmation should be enabled for the MVP flow.

After Vercel provides the final production domain, add that exact domain to Supabase Auth. If the domain changes, update both Supabase Auth redirect URLs and `NEXT_PUBLIC_APP_URL`, then redeploy.

## Supabase Storage

Create a private bucket:

- Bucket name: `documents`
- Visibility: private
- Public access: disabled
- Public policies: not required for the MVP

LexCore stores files under:

```txt
organizations/{organizationId}/documents/{uuid}-{safeFileName}
```

Document downloads are served through a server route that validates the authenticated user, role, document organization, and file asset organization before generating a short-lived signed URL.

## Resend

Configure Resend before testing invitations:

- Verify the sender domain or sender email.
- Set `RESEND_API_KEY`.
- Set `RESEND_FROM_EMAIL`, for example:

```env
RESEND_FROM_EMAIL="LexCore <invitaciones@your-domain.com>"
```

If email sending fails, LexCore still creates the invitation and shows the temporary invitation link in Settings.

For production, use a verified domain or verified sender email before sending real invitations. After deploy, send one test invitation and confirm the email link points to the final production domain.

## URL Usage

LexCore uses `NEXT_PUBLIC_APP_URL` for invitation links and auth email callbacks when available. Request origin is only used as a fallback for local/development flows.

Before production demo, confirm:

- `NEXT_PUBLIC_APP_URL` is not `http://localhost:3000`.
- Supabase Auth redirect URLs include the production domain.
- Invitation emails point to the production app.

## Recommended First Deploy Order

1. Configure variables in Vercel.
2. Configure Supabase Auth redirect URLs with the intended production domain.
3. Create the private `documents` bucket in Supabase Storage.
4. Run production migrations with `npx prisma migrate deploy`.
5. Deploy in Vercel.
6. Verify the final public domain.
7. Update `NEXT_PUBLIC_APP_URL` with the final URL if it changed.
8. Add the final URL to Supabase Auth redirect URLs if it changed.
9. Redeploy if `NEXT_PUBLIC_APP_URL` changed.
10. Run the post-deploy checklist.

## Primer deploy real - orden exacto

1. Configurar proyecto en Vercel.
2. Agregar variables de entorno.
3. Configurar Supabase Auth Redirect URLs.
4. Crear bucket privado `documents`.
5. Ejecutar `npx prisma migrate deploy` contra producción.
6. Hacer deploy.
7. Verificar URL final.
8. Actualizar `NEXT_PUBLIC_APP_URL` si cambió.
9. Hacer redeploy si cambió `NEXT_PUBLIC_APP_URL`.
10. Ejecutar checklist post-deploy.

## Post-Deploy Checklist

- [ ] Production environment variables are set in Vercel.
- [ ] `NEXT_PUBLIC_APP_URL` points to the production domain.
- [ ] Prisma migrations have been applied with `npx prisma migrate deploy`.
- [ ] Vercel deployment build succeeds.
- [ ] Supabase Auth email/password login works.
- [ ] Email confirmation callback returns to `/auth/callback`.
- [ ] A new OWNER can register and reach Dashboard.
- [ ] Dashboard metrics load for the created organization.
- [ ] Private bucket `documents` exists.
- [ ] Document upload succeeds.
- [ ] Document download returns a signed URL after permission validation.
- [ ] Resend invitation email sends successfully.
- [ ] Invitation acceptance works with the invited email.
- [ ] `/settings/audit` opens for OWNER/ADMIN and redirects other roles.
- [ ] `READ_ONLY` cannot create, edit, or delete records.
