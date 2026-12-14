# API de eventos con NestJS

API REST para gestionar eventos, organizadores, asistentes e inscripciones. Usa PostgreSQL, TypeORM y autenticación Bearer con JWT.

## Instalación y acceso

1. Instala Node.js 24 y dispone de una base PostgreSQL para la aplicación.
2. Ejecuta `npm ci` y copia `.env.example` a `.env`.
3. Configura `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` y un `JWT_SECRET` aleatorio propio. Deja `DB_SYNCHRONIZE=false` para aplicar el esquema mediante migraciones.
4. Ejecuta `npm run migration:run` y después `npm start`.
5. Abre [Swagger UI](http://localhost:3000/docs) o el [contrato OpenAPI](http://localhost:3000/docs-json). Ajusta el puerto si cambiaste `PORT`.

Para probar operaciones protegidas, registra o autentica una cuenta con `POST /auth/register` o `POST /auth/login`. En Swagger, pulsa **Authorize** y pega el valor de `access_token`. La interfaz agrega el prefijo Bearer.

La integración opcional con NestJS Observe se activa al configurar `OBSERVE_APP_KEY` y `OBSERVE_APP_SECRET`.

## Cambios de la Etapa 3

- `@Roles` ejecuta el guard JWT y comprueba el rol recuperado de la base. La cuenta pública se crea con rol `user`. La asignación posterior de roles requiere `admin`.
- Los perfiles de organizador y asistente se vinculan a cuentas por `userId`. Los eventos heredan la propiedad de su organizador y las inscripciones la de su asistente.
- La migración `AddRolesAndOwnership1710000003000` normaliza las cuentas existentes al rol `user` porque las rutas anteriores permitían elegir el rol. Conserva los perfiles y los eventos existentes. Sus vínculos de cuenta se asignan desde administración después de verificar al titular.
- Para habilitar el primer administrador después de migrar, registra una cuenta y cambia su rol con acceso administrativo a PostgreSQL. Sustituye el correo de ejemplo por el de la cuenta autorizada.

  ```sql
  UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';
  ```

- La API devuelve errores con `statusCode`, `message` y `path`. Las validaciones pueden devolver varios mensajes. Los errores inesperados se registran en el servidor y la respuesta pública usa un mensaje genérico.
- Swagger documenta autenticación Bearer, DTOs de entrada y salida, filtros, ejemplos de autenticación y eventos, y estados de respuesta. El contrato JSON está disponible en `/docs-json`.

## Permisos

| Recurso | Público | `user` | `admin` |
| --- | --- | --- | --- |
| `/auth` | Registro e inicio de sesión | Perfil propio | Perfil propio |
| `/events` | Listado y detalle | Crea con su perfil de organizador y edita o elimina sus eventos | Gestiona todos los eventos |
| `/organizers` | Listado y detalle | Consulta pública | Crea, edita, vincula cuentas y elimina |
| `/attendees` | — | Crea, consulta, edita y elimina su perfil | Gestiona todos los perfiles |
| `/registrations` | — | Crea y consulta sus inscripciones | Crea y consulta todas las inscripciones |
| `/users` | — | Consulta, edita y elimina su cuenta. El rol lo administra un `admin` | Crea, lista, consulta, edita y elimina cuentas |

El listado de eventos mantiene los filtros `page`, `limit`, `search`, `isActive`, `sortBy` y `order`. La respuesta conserva `data` y `meta`.

## Pruebas y compilación

| Comando | Verificación |
| --- | --- |
| `npm run build` | Compila NestJS y los metadatos de OpenAPI |
| `npm test` | Pruebas unitarias Jest con mocks de repositorio y migraciones |
| `npm run test:migrations` | Ciclo completo de migraciones (`up`, idempotencia, `down`, normalización de roles y restricciones) con PostgreSQL |
| `npm run test:e2e` | Autenticación JWT, validación, permisos, CRUD, Swagger y migraciones con PostgreSQL |
| `npm run test:legacy` | Suite Vitest de las etapas anteriores |

Las pruebas E2E leen los parámetros de conexión de `.env` o del entorno. El usuario de PostgreSQL necesita conectarse a la base de mantenimiento `postgres` y crear una base temporal. La suite genera un nombre único, aplica las migraciones y elimina la base al terminar. Se conservan las bases de la aplicación.

La participación de cada integrante se acredita con el historial Git del repositorio.

## URLs

| Servicio | Producción |
| --- | --- |
| Cliente | https://coursehub-client.onrender.com |
| API | https://coursehub-api-20g4.onrender.com/v1 |
| Swagger | https://coursehub-api-20g4.onrender.com/api/docs |
| JSON | https://coursehub-api-20g4.onrender.com/api/docs-json |

## Integrantes y Responsabilidades

| Integrante | Responsabilidades | Archivos |
| --- | --- | --- |
| Nikolái Molina | Cliente web React, Docker y Compose, CI, documentación y despliegue | `client/`, `compose.yaml`, `.github/workflows/`, `render.yaml` |
| Erick Vilela | Aviso de demora en el inicio de sesión | `client/src/pages/LoginPage.tsx` |
| Germán Frías | Servidor de producción por defecto en Swagger | `src/common/configure-swagger.ts` |
| Diogo Sánchez | URLs de producción y tabla de responsabilidades en el README | `README.md` |
