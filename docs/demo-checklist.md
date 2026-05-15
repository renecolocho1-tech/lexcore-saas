# LexCore SaaS MVP Demo Checklist

Use this checklist before an internal demo. Run the demo with a clean test organization when possible.

## Setup

- [ ] `.env` is configured from `.env.example`.
- [ ] Supabase Auth email/password is enabled.
- [ ] Supabase Storage bucket `documents` exists and is private.
- [ ] Resend sender is verified.
- [ ] `npx prisma generate` has been run.
- [ ] Local demo database migrations have been applied with `npx prisma migrate dev`.
- [ ] `npm run build` passes.
- [ ] Demo server runs with `npm run dev`.

## Auth and Onboarding

- [ ] Register a new account.
- [ ] Confirm the email if confirmation is enabled.
- [ ] Log in successfully.
- [ ] Confirm onboarding creates or loads the first organization.
- [ ] Confirm an inactive or soft-deleted local user cannot enter the app.

## Dashboard

- [ ] Dashboard loads without errors.
- [ ] Metrics show real counts for the current organization.
- [ ] Empty organization state does not break the page.

## Clients

- [ ] Create a client.
- [ ] Edit the client.
- [ ] Soft delete the client.
- [ ] Confirm `READ_ONLY` cannot create, edit, or delete.

## Cases

- [ ] Create a case linked to a client.
- [ ] Edit the case.
- [ ] Soft delete the case.
- [ ] Confirm `READ_ONLY` cannot create, edit, or delete.

## Tasks

- [ ] Create a task linked to a case.
- [ ] Edit the task.
- [ ] Soft delete the task.
- [ ] Confirm `READ_ONLY` cannot create, edit, or delete.

## Calendar

- [ ] Create a calendar event linked to a case.
- [ ] Edit the event.
- [ ] Soft delete the event.
- [ ] Confirm `READ_ONLY` cannot create, edit, or delete.

## Documents

- [ ] Upload a supported file.
- [ ] Confirm the document appears in the list.
- [ ] Search by title or file name.
- [ ] Filter by client.
- [ ] Filter by case.
- [ ] Download the document.
- [ ] Edit document metadata.
- [ ] Soft delete the document.
- [ ] Confirm `READ_ONLY` can download but cannot create, edit, or delete.

## Settings

- [ ] Edit `Mi perfil` name.
- [ ] Confirm email, role, and organization are read-only in profile.
- [ ] Edit organization name, country, currency, and timezone as OWNER/ADMIN.
- [ ] Confirm LAWYER, ASSISTANT, and READ_ONLY cannot edit organization data.

## Members and Invitations

- [ ] OWNER creates an invitation.
- [ ] ADMIN creates an invitation only for operational roles.
- [ ] Confirm ADMIN cannot invite OWNER or ADMIN.
- [ ] Revoke an invitation.
- [ ] Accept an invitation with the matching email.
- [ ] Confirm mismatched email cannot accept the invitation.
- [ ] Deactivate a member.
- [ ] Re-invite the same user and confirm inactive membership is reactivated.
- [ ] Change a member role.
- [ ] Confirm ADMIN cannot manage OWNER or ADMIN.
- [ ] Confirm the organization cannot be left without an active OWNER.

## Audit

- [ ] Open `/settings/audit` as OWNER or ADMIN.
- [ ] Confirm recent actions appear.
- [ ] Filter by action.
- [ ] Filter by entity type.
- [ ] Confirm LAWYER, ASSISTANT, and READ_ONLY are redirected away.
- [ ] Confirm audit metadata does not expose tokens, signed URLs, service role keys, or document contents.
