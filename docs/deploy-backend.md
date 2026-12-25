# Deploy Dido Shop backend

Cloud deploy only. This machine has the Supabase CLI and does not have Docker, so skip `supabase start`, `supabase functions serve`, and any other local stack commands.

The locked contract is `docs/backend-contract.md`. The locked schema is `docs/schema.sql`. Do not invent a second schema, envelope, or route map.

Frontend: Vite React on GitHub Pages, hash routes, `base: './'`.  
Backend: hosted Supabase Postgres + Edge Function `api`.  
Images: browser uploads to ImageKit. Supabase stores URLs only.

Never put the service role key, ImageKit private key, or staff password hashes in frontend code or GitHub Pages.

## What you need before starting

- A Supabase account
- An ImageKit account
- Supabase CLI (`supabase --version`)
- The Edge Function source at `supabase/functions/api` (see `supabase/functions/api/README.md`)
- SQL already in the repo: `supabase/migrations/202612250001_init.sql`, `supabase/migrations/202612250002_staff_login.sql`, and `supabase/seed.sql`, matching `docs/schema.sql`. This deploy guide does not rewrite schema.

Copy the example secrets file and fill in real values from the dashboards. Do not commit the filled file.

```powershell
Copy-Item .env.backend.example .env.backend
```

## 1. Create a Supabase project

### Dashboard

1. Open [https://supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. Create a new project. Pick a name, a database password, and a region close to the shop.
3. Wait until the project is ready.
4. Open **Project Settings → API** (or **API Keys**) and copy:
   - Project URL → `SUPABASE_URL`
   - `anon` / publishable key → frontend only (`VITE_SUPABASE_ANON_KEY`)
   - `service_role` / secret key → `SUPABASE_SERVICE_ROLE_KEY`
5. Copy the project ref from the project URL: `https://supabase.com/dashboard/project/<PROJECT_REF>`.

### CLI (optional)

```powershell
supabase login
supabase orgs list
supabase projects create dido-shop --org-id <ORG_ID> --db-password <DB_PASSWORD> --region eu-west-1
supabase projects list
```

Use a region from `supabase projects create --help`. Store the database password yourself. This guide does not invent credentials.

## 2. Link the repo to the cloud project

From the repo root:

```powershell
supabase login
supabase link --project-ref <PROJECT_REF>
```

`supabase/config.toml` is already in the repo. Leave SQL and database settings to the SQL files. Function `api` is configured with `verify_jwt = false` because staff auth uses a custom session token.

## 3. Run migrations and seed on the hosted database

Docker is not available, so apply SQL to the **remote** project.

### Migrations

```powershell
supabase migration list --remote
supabase db push --remote
```

If the CLI asks for the database password, use the password from project creation.

### Seed

After migrations succeed, apply `supabase/seed.sql` once on the remote database. The seed uses plain `INSERT` statements, so run it only on an empty catalog:

```powershell
supabase db query --remote --file supabase/seed.sql
```

If `config.toml` later enables seed paths, you can also use:

```powershell
supabase db push --remote --include-seed
```

`supabase seed buckets` only seeds Storage buckets. Dido Shop stores image URLs, not files in Supabase Storage, so bucket seeding is not required.

### Fallback

If a migration push fails, apply the same SQL in **Dashboard → SQL Editor**: first `supabase/migrations/202612250001_init.sql` (or `docs/schema.sql`), then `supabase/migrations/202612250002_staff_login.sql`, then `supabase/migrations/202612250003_service_role_grants.sql`, then `supabase/seed.sql`. Do not edit those files during deploy.

Newer hosted projects do not grant table or sequence access to `service_role` automatically. The `api` function needs those grants, including `order_items_id_seq`.

Confirm tables exist: `categories`, `products`, `product_colors`, `settings`, `staff`, `staff_sessions`, `orders`, `order_items`, `order_notes`, `order_history`. Confirm `settings` has the single row `id = 1`.

## 4. Set Edge Function secrets

Fill `.env.backend` with values from the Supabase and ImageKit dashboards. Empty placeholders are not valid secrets.

Required server secrets:

| Secret | Where to copy it from |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL, `https://<PROJECT_REF>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role / secret key |
| `IMAGEKIT_PRIVATE_KEY` | ImageKit dashboard → Developer options |
| `IMAGEKIT_PUBLIC_KEY` | ImageKit dashboard → Developer options |
| `IMAGEKIT_URL_ENDPOINT` | ImageKit URL endpoint, `https://ik.imagekit.io/<IMAGEKIT_ID>` |

Hosted Edge Functions also receive platform `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Still set all five names above so the `api` function can read a single, explicit secret list.

```powershell
supabase secrets set --env-file .env.backend
supabase secrets list
```

`secrets list` shows names only. It must include:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `IMAGEKIT_PRIVATE_KEY`
- `IMAGEKIT_PUBLIC_KEY`
- `IMAGEKIT_URL_ENDPOINT`

ImageKit private key stays on the server. The browser may use `VITE_IMAGEKIT_PUBLIC_KEY` and `VITE_IMAGEKIT_URL_ENDPOINT` after `imagekit.auth`.

## 5. Deploy function `api`

The function must exist at `supabase/functions/api/index.ts` before deploy.

This shop uses a custom staff session token in `Authorization: Bearer <session_token>`, not Supabase Auth JWTs. Shoppers have no accounts. `supabase/config.toml` sets `[functions.api] verify_jwt = false`. Also pass `--no-verify-jwt` on deploy so the gateway does not reject staff tokens. The function still enforces staff auth itself.

Docker is not installed, so bundle on the Supabase API:

```powershell
supabase functions deploy api --no-verify-jwt --use-api
supabase functions list
```

The live endpoint is:

```text
POST https://<PROJECT_REF>.supabase.co/functions/v1/api
```

Body: `{ "action": "<name>", ...fields }` as in `docs/backend-contract.md`.

Smoke-check from a terminal (replace the URL and anon key with your project values):

```powershell
curl -i -X OPTIONS "https://<PROJECT_REF>.supabase.co/functions/v1/api" `
  -H "Origin: https://<GITHUB_USER>.github.io" `
  -H "Access-Control-Request-Method: POST" `
  -H "Access-Control-Request-Headers: authorization, apikey, content-type"

curl -i -X POST "https://<PROJECT_REF>.supabase.co/functions/v1/api" `
  -H "Origin: https://<GITHUB_USER>.github.io" `
  -H "apikey: <ANON_KEY>" `
  -H "Authorization: Bearer <ANON_KEY>" `
  -H "Content-Type: application/json" `
  -d "{\"action\":\"shop.home\"}"
```

A successful home response uses the contract envelope (`code` 2000).

## 6. CORS for GitHub Pages

GitHub Pages origins are the browser `Origin` header, not the path:

- User/org site: `https://<GITHUB_USER>.github.io`
- Project site: `https://<GITHUB_USER>.github.io` (the `/didoshop/` path is not part of the origin)
- Custom domain, if you add one: `https://<YOUR_DOMAIN>`
- Local Vite, for development only: `http://localhost:5173`

Hash routes (`#/boutique`) do not change the origin.

**Confirmed in repo today:** shared helper `supabase/functions/_shared/envelope.ts` sends:

- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Headers: authorization, x-client-info, apikey, content-type`

`*` allows GitHub Pages origins, custom domains, and local Vite. That is enough for the Pages frontend to call `POST /functions/v1/api`.

The `api` function must:

1. Answer `OPTIONS` with the same CORS headers (`cors()` in the shared helper).
2. Attach those CORS headers to every JSON envelope response.
3. Allow `POST` and `OPTIONS`. If a browser preflight fails, add `Access-Control-Allow-Methods: POST, OPTIONS`.

If CORS is later restricted to named origins, allow the GitHub Pages origin (and the custom domain) explicitly. Do not use cookie credentials with `*`.

Staff `Authorization` is a custom session token. The browser will preflight because of `Authorization` and `Content-Type: application/json`. CORS must keep allowing those request headers.

## 7. Frontend values (GitHub Pages build)

These are public and may ship with the static site. They are not Edge Function secrets:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_IMAGEKIT_PUBLIC_KEY`
- `VITE_IMAGEKIT_URL_ENDPOINT`

Keep `SUPABASE_SERVICE_ROLE_KEY` and `IMAGEKIT_PRIVATE_KEY` off GitHub Pages.

## Checklist

- [ ] Hosted Supabase project created
- [ ] Repo linked with `supabase link`
- [ ] Migrations applied on remote (`docs/schema.sql` tables present)
- [ ] Seed applied
- [ ] Five function secrets set
- [ ] `api` deployed with `--no-verify-jwt --use-api`
- [ ] `OPTIONS` and `POST` from the GitHub Pages origin succeed
- [ ] `shop.home` returns the contract envelope
