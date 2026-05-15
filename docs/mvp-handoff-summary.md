# LexCore SaaS v1 MVP Handoff Summary

## A. Estado general

- MVP funcional.
- `npm run lint` pasa correctamente.
- `npm run build` pasa correctamente.
- Listo para deploy manual en Vercel siguiendo la documentacion del proyecto.
- Deploy real aun pendiente de ejecucion externa porque Codex no tiene acceso a Vercel, Supabase ni Resend desde este entorno.

## B. Stack

- Next.js 16.2.6
- TypeScript
- Prisma 6.19.3
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Resend
- Vercel recomendado para deploy

## C. Modulos implementados

- Auth con Supabase.
- Onboarding.
- Dashboard con metricas reales por organizacion.
- Clientes.
- Casos.
- Tareas.
- Calendario.
- Documentos reales con Supabase Storage privado.
- Settings.
- Perfil de usuario.
- Miembros.
- Invitaciones.
- Auditoria.
- Documentacion de despliegue.

## D. Seguridad implementada

- Aislamiento multiempresa por `organizationId`.
- Roles del sistema: `OWNER`, `ADMIN`, `LAWYER`, `ASSISTANT`, `READ_ONLY`.
- Permisos server-side con validacion real en acciones protegidas.
- UI condicionada por permisos.
- Supabase Storage privado para documentos.
- Descargas mediante signed URLs generadas desde servidor.
- `SUPABASE_SERVICE_ROLE_KEY` solo en servidor.
- Auditoria basica de acciones principales.
- Proteccion de usuarios inactivos o soft-deleted.

## E. Variables necesarias

Configurar estas variables sin exponer valores secretos:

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

## F. Documentos disponibles

- `README.md`
- `docs/deployment.md`
- `docs/manual-vercel-deploy.md`
- `docs/pre-deploy-checklist.md`
- `docs/production-ops-checklist.md`
- `docs/demo-checklist.md`
- `docs/release-notes-mvp.md`

## G. Pendiente para produccion real

- Configurar Supabase real.
- Crear bucket privado `documents`.
- Configurar variables en Vercel.
- Ejecutar `npx prisma migrate deploy` contra produccion.
- Configurar redirects de Supabase Auth.
- Configurar Resend con remitente verificado.
- Hacer deploy.
- Ejecutar checklist post-deploy.

## H. Limitaciones conocidas

- Sin billing avanzado.
- Sin reportes avanzados.
- Sin OCR, preview o indexacion de documentos.
- Sin borrado fisico de archivos al hacer soft delete.
- Auditoria basica.
- Roles predefinidos.
- Entrega de correos depende de Resend bien configurado.

## I. Proximas fases recomendadas despues del deploy

- Billing y planes.
- Mejoras de documentos.
- Reportes.
- Notificaciones.
- Mejor UX del dashboard.
- Backups y monitoreo.
- Hardening de produccion.
