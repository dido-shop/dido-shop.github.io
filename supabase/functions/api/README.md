# Edge Function `api`

Single backend entry for Dido Shop. Contract: `docs/backend-contract.md`.  
Deploy steps: `docs/deploy-backend.md`.

`POST /functions/v1/api` with JSON `{ "action": "<name>", ...fields }`.  
Every response uses the shared envelope from `../_shared/envelope.ts`.

## Secrets

Read these from the function environment. Set them with `supabase secrets set`. Do not hardcode values.

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `IMAGEKIT_PRIVATE_KEY`
- `IMAGEKIT_PUBLIC_KEY`
- `IMAGEKIT_URL_ENDPOINT`

Use the service role for writes. Never return password hashes or the ImageKit private key.

## CORS (GitHub Pages)

The Vite app is served from GitHub Pages (`https://<user>.github.io`, optional custom domain). Handle `OPTIONS` with `cors()` and send the shared CORS headers on every response.

Current shared helper allows origin `*` and headers `authorization, x-client-info, apikey, content-type`. That permits GitHub Pages. Keep allowing `POST` and `OPTIONS`.

## Auth

Staff send `Authorization: Bearer <session_token>`. That token is not a Supabase Auth JWT. Deploy with `--no-verify-jwt`. Enforce staff sessions inside this function.

## Cloud deploy (no Docker)

```powershell
supabase functions deploy api --no-verify-jwt --use-api
```
