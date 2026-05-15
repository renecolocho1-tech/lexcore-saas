# Manual Vercel Deploy Guide

Use this guide to deploy LexCore SaaS v1 manually from your computer.

## A. Prepare the Local Project

Open a terminal in the project folder:

```bash
cd path/to/lexcore-saas
```

Install dependencies and verify the project:

```bash
npm install
npm run lint
npm run build
```

Both `npm run lint` and `npm run build` should pass before deploying.

## B. Push the Project to GitHub

Create a new GitHub repository, then commit and push the project:

```bash
git init
git add .
git commit -m "Prepare LexCore SaaS MVP for deploy"
git branch -M main
git remote add origin https://github.com/YOUR_USER/YOUR_REPOSITORY.git
git push -u origin main
```

If the repository already exists locally, only commit and push the latest changes.

## C. Create the Vercel Project

1. Open Vercel.
2. Create a new project.
3. Import the GitHub repository.
4. Select the `Next.js` framework preset.
5. Verify the commands:

```txt
Install Command: npm install
Build Command: npm run build
```

The project includes:

```json
"postinstall": "prisma generate"
```

That means Prisma Client is generated during dependency installation.

## D. Configure Environment Variables in Vercel

In Vercel Project Settings > Environment Variables, add these variables without exposing their values publicly:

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

Use production values for the Production environment.

`NEXT_PUBLIC_APP_URL` must be the public Vercel URL or custom domain, for example:

```txt
https://TU-DOMINIO.vercel.app
```

## E. Configure Supabase

In Supabase:

1. Copy the project URL into `NEXT_PUBLIC_SUPABASE_URL`.
2. Copy the anon/public key into `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Copy the service role key into `SUPABASE_SERVICE_ROLE_KEY`.
4. Keep `SUPABASE_SERVICE_ROLE_KEY` private. Do not expose it in browser code or public docs.

Configure Auth Redirect URLs:

```txt
https://TU-DOMINIO.vercel.app/auth/callback
https://TU-DOMINIO.vercel.app/invitations/accept
```

Also configure the production site URL in Supabase Auth settings:

```txt
https://TU-DOMINIO.vercel.app
```

Create the private Storage bucket:

```txt
Bucket name: documents
Visibility: private
Public access: disabled
```

Confirm the `documents` bucket is not public.

## F. Run Production Migrations

### Option 1: Recommended Local Execution

From your computer, configure `DATABASE_URL` and `DIRECT_URL` to point to the production Supabase database, then run:

```bash
npx prisma migrate deploy
```

This applies existing migrations to production.

Do not use this command until the production database URLs are correct.

### Option 2: Secure CI or Deployment Environment

You can also run:

```bash
npx prisma migrate deploy
```

from a secure CI job or controlled deployment environment after the production variables are configured.

Never run this against production:

```bash
npx prisma migrate dev
```

`migrate dev` is for local development only.

## G. Configure Resend

In Resend:

1. Verify the sender domain or sender email.
2. Create or copy the production API key.
3. Set `RESEND_API_KEY` in Vercel.
4. Set `RESEND_FROM_EMAIL` with a valid verified sender, for example:

```env
RESEND_FROM_EMAIL="LexCore <invitaciones@tu-dominio.com>"
```

After deploy, test one invitation email and confirm the link points to the production app.

## H. First Deploy

1. Deploy the project in Vercel.
2. Review the build logs.
3. Confirm Prisma Client generation runs during install.
4. Confirm `npm run build` succeeds.
5. Open the deployed app.
6. If Vercel assigns a different final domain, update `NEXT_PUBLIC_APP_URL`.
7. Add the final domain to Supabase Auth Redirect URLs if it changed.
8. Redeploy after changing `NEXT_PUBLIC_APP_URL`.

## I. Post-Deploy Checklist

- [ ] Register a new user.
- [ ] Log in.
- [ ] Complete onboarding.
- [ ] Create a client.
- [ ] Create a case.
- [ ] Create a task.
- [ ] Create a calendar event.
- [ ] Upload a document.
- [ ] Download the document.
- [ ] Invite a member.
- [ ] Accept the invitation with the invited email.
- [ ] Change a member role.
- [ ] Deactivate a member.
- [ ] Review audit logs as OWNER or ADMIN.
- [ ] Edit profile.
- [ ] Edit organization settings.
- [ ] Validate that `READ_ONLY` cannot create, edit, or delete records.
