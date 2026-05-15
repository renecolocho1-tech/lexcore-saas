# Production Operations Checklist

Use this checklist when preparing real production variables, running Prisma migrations, and deploying LexCore SaaS v1.

## Antes de ejecutar migraciones en producción

- [ ] Confirmar que `DATABASE_URL` apunta a la base de datos de producción correcta.
- [ ] Confirmar que `DIRECT_URL` apunta a la conexión directa de Supabase, si aplica.
- [ ] Crear un backup o snapshot de Supabase antes de migrar.
- [ ] Verificar que las migraciones locales están completas y revisadas.
- [ ] Ejecutar el estado de migraciones contra la base correcta:

```bash
npx prisma migrate status
```

- [ ] Si el estado es correcto, ejecutar:

```bash
npx prisma migrate deploy
```

- [ ] Nunca usar este comando contra producción:

```bash
npx prisma migrate dev
```

`migrate dev` es solo para desarrollo local.

## Variables de Vercel - verificación una por una

- [ ] `DATABASE_URL`: privada, apunta a la base de producción.
- [ ] `DIRECT_URL`: privada, apunta a la conexión directa de producción.
- [ ] `NEXT_PUBLIC_SUPABASE_URL`: pública, URL del proyecto Supabase.
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`: pública, anon key del proyecto Supabase.
- [ ] `SUPABASE_SERVICE_ROLE_KEY`: privada, nunca debe tener prefijo `NEXT_PUBLIC`.
- [ ] `NEXT_PUBLIC_APP_URL`: pública, dominio final de Vercel o dominio custom.
- [ ] `RESEND_API_KEY`: privada.
- [ ] `RESEND_FROM_EMAIL`: remitente verificado en Resend.

## Errores comunes y solución

### Prisma Client no generado

Sintoma: el build falla porque no encuentra Prisma Client.

Solucion:

- Confirmar que `package.json` incluye `"postinstall": "prisma generate"`.
- Confirmar que el install command de Vercel ejecuta `npm install` o el default de Vercel.
- Reintentar el deploy.

### Error de DATABASE_URL

Sintoma: Prisma o la app no pueden conectarse a la base de datos.

Solucion:

- Confirmar que `DATABASE_URL` usa el connection string correcto de producción.
- Confirmar usuario, password, host, puerto y nombre de base.
- En Supabase, usar la URL pooled para trafico de aplicación si corresponde.

### Error de DIRECT_URL

Sintoma: las migraciones fallan o Prisma no puede abrir conexión directa.

Solucion:

- Confirmar que `DIRECT_URL` usa la conexión directa de Supabase.
- Revisar si el entorno desde donde se ejecuta la migración tiene acceso de red a Supabase.
- Reintentar `npx prisma migrate status` antes de `npx prisma migrate deploy`.

### Supabase Auth callback inválido

Sintoma: el usuario confirma email o inicia sesión, pero vuelve a una URL inválida.

Solucion:

- Agregar el dominio final en Supabase Auth Redirect URLs.
- Incluir:

```txt
https://TU-DOMINIO.vercel.app/auth/callback
https://TU-DOMINIO.vercel.app/invitations/accept
```

- Confirmar que `NEXT_PUBLIC_APP_URL` apunta al mismo dominio final.

### Invitaciones con URL incorrecta

Sintoma: el correo de invitación apunta a localhost, preview URL antigua o dominio incorrecto.

Solucion:

- Actualizar `NEXT_PUBLIC_APP_URL` en Vercel.
- Hacer redeploy para que el valor público quede incluido en el build.
- Enviar una nueva invitación de prueba.

### Documentos no suben por bucket inexistente

Sintoma: la subida de documentos falla.

Solucion:

- Crear el bucket `documents` en Supabase Storage.
- Confirmar que el bucket es privado.
- Confirmar que el nombre exacto es `documents`.

### Documentos no descargan por falta de service role

Sintoma: la descarga de documentos falla o no se genera signed URL.

Solucion:

- Configurar `SUPABASE_SERVICE_ROLE_KEY` en Vercel como variable privada.
- Confirmar que no tiene prefijo `NEXT_PUBLIC`.
- Redeploy si la variable fue agregada después del deploy.

### Correos no salen por Resend no verificado

Sintoma: la invitación se crea, pero el correo no llega.

Solucion:

- Verificar dominio o remitente en Resend.
- Confirmar `RESEND_API_KEY`.
- Confirmar `RESEND_FROM_EMAIL`.
- Probar una nueva invitación.

### NEXT_PUBLIC_APP_URL incorrecto y necesidad de redeploy

Sintoma: enlaces públicos siguen usando una URL anterior.

Solucion:

- Actualizar `NEXT_PUBLIC_APP_URL` con el dominio final.
- Hacer redeploy en Vercel.
- Repetir prueba de registro, callback e invitación.

## Orden operativo recomendado

1. Crear/verificar proyecto Supabase.
2. Configurar variables reales localmente para producción solo si se va a migrar desde local.
3. Ejecutar `npx prisma migrate status`.
4. Ejecutar `npx prisma migrate deploy`.
5. Crear bucket privado `documents`.
6. Configurar Resend.
7. Configurar variables en Vercel.
8. Configurar Supabase Auth Redirect URLs.
9. Deploy en Vercel.
10. Ajustar `NEXT_PUBLIC_APP_URL` con URL final.
11. Redeploy si se actualizó `NEXT_PUBLIC_APP_URL`.
12. Ejecutar checklist post-deploy.
