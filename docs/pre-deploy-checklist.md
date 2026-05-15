# LexCore SaaS Pre-Deploy Checklist

Use this checklist before the first production deployment to Vercel.

## Comandos finales antes de desplegar

Run these commands before deploying:

```bash
npm install
npx prisma generate
npm run lint
npm run build
npx prisma migrate deploy
```

Only run `npx prisma migrate deploy` against the production database when `DATABASE_URL` and `DIRECT_URL` are correctly configured for production.

## A. Vercel

- [ ] Create the Vercel project.
- [ ] Confirm the Framework Preset is `Next.js`.
- [ ] Add all required environment variables.
- [ ] Confirm the Build Command is `npm run build`.
- [ ] Confirm the Install Command is `npm install` or the Vercel default.
- [ ] Confirm the public production domain.
- [ ] Set `NEXT_PUBLIC_APP_URL` to the real production URL.
- [ ] Confirm `NEXT_PUBLIC_APP_URL` does not use `localhost`.

## B. Supabase

- [ ] Confirm `DATABASE_URL` uses the pooled PostgreSQL connection string.
- [ ] Confirm `DIRECT_URL` uses the direct PostgreSQL connection string.
- [ ] Configure production Auth redirect URLs:

```txt
https://your-production-domain.com
https://your-production-domain.com/auth/callback
https://your-production-domain.com/invitations/accept
```

- [ ] Confirm email confirmation is configured for the intended production flow.
- [ ] Create the Storage bucket `documents`.
- [ ] Confirm the `documents` bucket is private.
- [ ] Confirm the `documents` bucket is not public.
- [ ] Copy `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Supabase.
- [ ] Copy `SUPABASE_SERVICE_ROLE_KEY` from Supabase.
- [ ] Confirm `SUPABASE_SERVICE_ROLE_KEY` is only configured as a private server variable.

## C. Prisma

- [ ] Run locally before deploy:

```bash
npx prisma generate
```

- [ ] Apply production migrations intentionally:

```bash
npx prisma migrate deploy
```

- [ ] Do not use `npx prisma migrate dev` in production.
- [ ] Confirm migrations complete before validating the production app.

## D. Resend

- [ ] Configure `RESEND_API_KEY`.
- [ ] Configure `RESEND_FROM_EMAIL`.
- [ ] Confirm the sender domain or sender email is verified in Resend.
- [ ] Send a test invitation after deploy.
- [ ] Confirm the invitation email points to the production app URL.

## E. Post-Deploy Tests

- [ ] Register a new user.
- [ ] Confirm email and complete login.
- [ ] Complete onboarding.
- [ ] Create a client.
- [ ] Create a case.
- [ ] Upload a document.
- [ ] Download the document.
- [ ] Invite a member.
- [ ] Accept the invitation with the invited email.
- [ ] Review audit logs as OWNER or ADMIN.
- [ ] Verify `READ_ONLY` cannot create, edit, or delete records.
