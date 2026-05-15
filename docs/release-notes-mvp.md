# LexCore SaaS v1 MVP Release Notes

## MVP Name

LexCore SaaS v1

## Stack

- Next.js 16.2.6
- TypeScript
- Prisma 6.19.3
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Resend
- Tailwind CSS

## Included Modules

- Supabase authentication with email confirmation.
- User provisioning and organization onboarding.
- Organization-scoped dashboard metrics.
- Clients CRUD.
- Cases CRUD.
- Tasks CRUD.
- Calendar events CRUD.
- Documents CRUD with private file uploads and signed downloads.
- Settings with user profile and organization configuration.
- Member management.
- Organization invitations by email.
- Invitation acceptance and inactive membership reactivation.
- Basic system audit log and OWNER/ADMIN audit view.

## Available Roles

- `OWNER`: full organization administration.
- `ADMIN`: organization administration for operational users and settings, with restricted OWNER/ADMIN management.
- `LAWYER`: operational access for legal work.
- `ASSISTANT`: limited operational access.
- `READ_ONLY`: read-only access to organization data and document downloads.

## Implemented Security

- Server-side role checks with `requireRole`.
- Server Actions use the authenticated user's current organization context.
- Client-provided `organizationId` and `userId` are not trusted for protected updates.
- Core records are scoped by `organizationId`.
- Soft-deleted or inactive users and organizations are blocked from app context.
- `READ_ONLY` users cannot mutate data through Server Actions.
- Sensitive keys are kept server-side.

## Documents and Storage

- Supabase Storage bucket required: `documents`.
- The bucket must be private.
- Public storage policies are not required for the MVP.
- Files are stored under:

```txt
organizations/{organizationId}/documents/{uuid}-{safeFileName}
```

- Downloads are generated through a server route after permission and organization checks.
- Physical files are not deleted when documents are soft-deleted.

## Audit

Audit logging is implemented for main actions across clients, cases, documents, invitations, memberships, organization settings, and user profile updates.

Audit writes are best-effort: a failed audit insert does not break the main user action. Metadata is intentionally minimal and should not include tokens, signed URLs, service role keys, or document contents.

## Required Configuration

Environment variables:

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

External services:

- Supabase project with PostgreSQL, Auth, and private Storage bucket `documents`.
- Supabase Auth redirect URLs for the production domain.
- Resend API key and verified sender/domain.
- Vercel project configured for Next.js.

## Known MVP Limitations

- Single active organization context per user session.
- No advanced billing or subscription management.
- No advanced reporting dashboards beyond MVP metrics.
- No full document preview, OCR, or content indexing.
- No physical deletion of uploaded files after soft delete.
- Audit view is basic and limited to recent/filterable records.
- No granular custom permissions beyond the predefined roles.
- Email delivery depends on correct Resend domain/sender configuration.
- Production migrations must be executed intentionally with `npx prisma migrate deploy`.

## Recommended Next Steps After Deploy

- Run the full post-deploy checklist.
- Create a clean demo organization and test all MVP flows.
- Verify Supabase Auth callbacks with the final production domain.
- Verify document upload/download against the private bucket.
- Verify invitation email delivery through Resend.
- Review audit logs after the first demo run.
- Add monitoring/logging for production errors.
- Plan backup and recovery procedures for Supabase PostgreSQL and Storage.
- Define the next permissions and reporting requirements before expanding modules.
