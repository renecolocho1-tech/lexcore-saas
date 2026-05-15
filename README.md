# LexCore SaaS

LexCore SaaS v1 is a multi-user, multi-organization legal CRM MVP for law firms. It includes authenticated access, organization-scoped data, role-based permissions, document storage, invitations, member management, and audit logging.

## Stack

- Next.js 16.2.6
- TypeScript
- Prisma 6.19.3
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Resend
- Tailwind CSS

## Implemented Modules

- Supabase authentication with email confirmation.
- User provisioning and organization onboarding.
- Organization-scoped dashboard metrics.
- Clients CRUD.
- Cases CRUD.
- Tasks CRUD.
- Calendar events CRUD.
- Documents CRUD with private Supabase Storage uploads and signed downloads.
- Settings with user profile and organization configuration.
- Role-based server permissions and matching UI visibility.
- Member management.
- Organization invitations by email.
- Invitation acceptance and reactivation of inactive memberships.
- Basic audit log creation and OWNER/ADMIN audit view.

## Roles

- `OWNER`: full organization administration, including OWNER/ADMIN invitations and protected member operations.
- `ADMIN`: manages operational users and organization settings, but cannot manage OWNER/ADMIN invitations.
- `LAWYER`: operational create/edit access for core legal work, with limited delete permissions where enabled.
- `ASSISTANT`: operational create/edit access where enabled, without delete privileges.
- `READ_ONLY`: read-only access to organization data and document downloads.

## Environment Variables

Create `.env` from `.env.example` and fill in the values:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.supabase.co:5432/postgres"
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
RESEND_API_KEY=
RESEND_FROM_EMAIL="LexCore <invitaciones@tu-dominio.com>"
```

Notes:

- `DATABASE_URL` is used by Prisma for pooled application/database access.
- `DIRECT_URL` is used by Prisma migrations and direct database operations.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only. Do not expose it in client code.
- `NEXT_PUBLIC_APP_URL` is used to generate invitation and auth callback links.

## Supabase Configuration

### Auth

Enable Supabase Auth email/password sign up and email confirmation for the MVP demo flow. Set the application URL and allowed redirect URLs to include:

- `http://localhost:3000`
- `http://localhost:3000/auth/callback`
- `http://localhost:3000/invitations/accept`

Adjust the host if running on a different demo URL.

### Storage

Create a private bucket:

- Bucket name: `documents`
- Visibility: private
- Public policies: not required for the MVP

Documents are stored under:

```txt
organizations/{organizationId}/documents/{uuid}-{safeFileName}
```

Downloads are generated through a server route that validates role and `organizationId`, then creates a short-lived signed URL with the service role key.

## Resend Configuration

Set:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`

`RESEND_FROM_EMAIL` should be a verified sender/domain in Resend. If email delivery fails during a demo, LexCore still creates the invitation and shows the temporary invitation link in Settings.

## Commands

Local development:

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
npm run lint
npm run build
npm start
```

Useful project scripts:

```bash
npm run lint
npm run build
npm start
npm run prisma:format
npm run prisma:generate
npm run prisma:migrate
npm run prisma:studio
```

Production migrations:

```bash
npx prisma migrate deploy
```

Use `npx prisma migrate deploy` for production. The `npm run prisma:migrate` script runs `prisma migrate dev` and is only for local development.

## Demo Flow

Recommended internal demo path:

1. Register a new OWNER account and confirm email.
2. Open Dashboard and confirm organization metrics load.
3. Create a client.
4. Create a case linked to the client.
5. Create a task linked to the case.
6. Create a calendar event linked to the case.
7. Upload a document linked to the client/case.
8. Download the document.
9. Edit profile and organization settings.
10. Invite another user as `LAWYER` or `ASSISTANT`.
11. Accept the invitation with the invited email.
12. Change that member role, then deactivate the member.
13. Open Settings > Audit and confirm logs appear.

See [docs/demo-checklist.md](docs/demo-checklist.md) for a step-by-step checklist.

## Deployment

See [docs/deployment.md](docs/deployment.md) for the recommended Vercel deployment steps, production environment variables, Supabase Auth redirect URLs, Storage setup, Prisma migration notes, and post-deploy checklist.

Before the first production deploy, use [docs/pre-deploy-checklist.md](docs/pre-deploy-checklist.md) to verify Vercel, Supabase, Prisma, Resend, and the first post-deploy smoke tests.

For a practical manual deployment walkthrough, see [docs/manual-vercel-deploy.md](docs/manual-vercel-deploy.md).

For migration and production variable operations, use [docs/production-ops-checklist.md](docs/production-ops-checklist.md).

See [docs/release-notes-mvp.md](docs/release-notes-mvp.md) for MVP scope, included modules, known limitations, and recommended next steps after deploy.

For the final MVP delivery summary, see [docs/mvp-handoff-summary.md](docs/mvp-handoff-summary.md).

## Security Notes

- All core app routes require an authenticated Supabase user.
- Server Actions use the current server context; they do not trust client-provided `organizationId`.
- Core listings and mutations are scoped by the active membership organization.
- `READ_ONLY` cannot mutate data through Server Actions.
- Documents use private storage and signed URLs generated only after server-side permission checks.
- Audit writes are best-effort and do not break the main user action if logging fails.
