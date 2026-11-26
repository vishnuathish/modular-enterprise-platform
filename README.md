# Modular Enterprise Platform

## Applications

- `auth` - Next.js sign-in and module landing page (`http://localhost:3000`)
- `auth-server` - Central authentication API (`http://localhost:3001`)
- `crm-client` - Next.js CRM interface (`http://localhost:3002`)
- `crm-server` - Independent CRM API (`http://localhost:3003`)

## Local setup

1. Set MongoDB connection strings and matching JWT secrets in `auth-server/.env` and `crm-server/.env`.
2. Start each application with `npm install` followed by `npm run dev`.
3. Create a user with `POST http://localhost:3001/api/users/signUp`.
4. Sign in at `http://localhost:3000`.

Example registration:

```json
{
  "name": "CRM User",
  "email": "crm@example.com",
  "password": "StrongPass123",
  "hasAccessFor": ["CRM"]
}
```

## Role and permission management

The role schema stores `role` (`ADMIN`, `EMPLOYEE`, `EMPLOYER`, `MANAGER`), `permissions` (an array containing `CREATE`, `DELETE`, `EDIT`, and/or `VIEW`), and an optional `moduleName` (`CRM`, `RECRUITMENT`, `FINANCE`, or `ERP`).

Create a role with `POST http://localhost:3001/api/roles`. For local development (`NODE_ENV=development`), requests from localhost can create non-ADMIN roles without an access token. Unauthenticated ADMIN role creation remains blocked. In other environments, callers must be authenticated, and only a user already assigned an `ADMIN` role can create roles.

For initial setup, set a private `ADMIN_BOOTSTRAP_KEY` in `auth-server/.env`. The first active user can create the initial ADMIN role by sending that key in the `x-admin-bootstrap-key` header. The endpoint assigns that role to the signed-in user. Bootstrap is allowed only while no active user has an ADMIN role.

Example request body:

```json
{
  "role": "ADMIN",
  "permissions": ["CREATE", "EDIT", "VIEW"],
  "moduleName": "CRM"
}
```

`moduleName` is optional according to the schema. Never commit or share the bootstrap key.

## Session architecture

The auth service issues access and refresh JWTs plus HTTP-only cookies. Refresh tokens are rotated and only their SHA-256 hashes are stored in MongoDB. Auth stores active sessions in the existing `UserSession` model.

For CRM navigation, auth verifies the access session and CRM permission, then issues a short-lived CRM audience JWT as the HTTP-only `crm_session` cookie. The CRM server verifies that cookie independently and never accepts user identity or permissions from the browser.

Separate localhost ports share the host cookie domain. In production, prefer a shared parent domain or a reverse proxy. If applications use different domains, configure `sameSite=none`, HTTPS, secure cookies, and matching CORS origins. Do not use tokens in URLs or browser storage.
