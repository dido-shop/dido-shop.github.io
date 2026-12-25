# Deploy the Dido Shop frontend to GitHub Pages

The shop UI is a Vite React static site. GitHub Pages hosts the files in `dist/` after `npm run build`. The default `*.github.io` URL is enough. A custom domain is optional.

Vite `base` is already `'./'` in `vite.config.js`. Hash routes (`#/…`) keep deep links working on Pages without a server rewrite.

The frontend is published from `dido-shop/dido-shop.github.io`. That repository name makes GitHub Pages serve the shop at `https://dido-shop.github.io/`.

## What is public

These frontend values are **public by design**. Vite copies every `VITE_` variable into the JavaScript bundle that browsers download:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_IMAGEKIT_PUBLIC_KEY`
- `VITE_IMAGEKIT_URL_ENDPOINT`

Anyone who opens the site can read them. That is expected. Protect data with Supabase Row Level Security and the Edge Function, not by hiding these four values.

Never put these in the repo, in `.env` files that get committed, in GitHub Pages, or in any `VITE_` variable:

- Supabase service role key
- ImageKit private key
- Staff password hashes

Copy `.env.example` to `.env` for local work. Keep `.env` untracked.

## 1. Create the GitHub repository

From the project root (PowerShell):

```powershell
git init -b main
git add .
git status
```

Confirm `.env`, `node_modules`, and `dist` are not staged. Then commit and create the remote. Replace `YOUR_GITHUB_USER` and `YOUR_REPO` with your account and repository name.

```powershell
git commit -m "Initial Dido Shop frontend"
gh repo create YOUR_REPO --public --source=. --remote=origin --push
```

If you do not use GitHub CLI, create an empty repository on github.com (no README, no `.gitignore`, no license), then:

```powershell
git remote add origin https://github.com/YOUR_GITHUB_USER/YOUR_REPO.git
git push -u origin main
```

The default branch must be `main`. The Pages workflow runs on pushes to `main`.

## 2. Add the public VITE_ values as Actions variables

In the GitHub repository:

1. Open **Settings → Secrets and variables → Actions**.
2. Open the **Variables** tab.
3. Add these repository variables with the real project values:

| Name | Example shape (not a real secret) |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://YOUR_PROJECT.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | the Supabase anon / publishable key |
| `VITE_IMAGEKIT_PUBLIC_KEY` | the ImageKit public key |
| `VITE_IMAGEKIT_URL_ENDPOINT` | `https://ik.imagekit.io/YOUR_IMAGEKIT_ID` |

The workflow reads `${{ vars.* }}` at build time. Do not commit the real values.

## 3. Turn on GitHub Pages with Actions

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open **Actions**, select **Deploy frontend to GitHub Pages**, and run it if it did not start on the last push to `main`.

The workflow checks out the repo, runs `npm ci && npm run build`, uploads `dist` with `actions/upload-pages-artifact`, and publishes it with `actions/deploy-pages`.

`public/.nojekyll` is copied into `dist/` so Pages serves the Vite output as a static site.

## 4. Open the site

After the deploy job succeeds, the site is at:

- User site: `https://dido-shop.github.io/`
- The repository must stay named `dido-shop.github.io`. Any other name is published under `https://dido-shop.github.io/<repo>/`.

The first load can take a minute after the workflow turns green.

## Custom domain (optional)

The `github.io` URL is enough. To use your own domain:

1. Open **Settings → Pages → Custom domain**.
2. Enter the domain and save.
3. At your DNS host, point the domain at GitHub Pages:
   - Apex (`example.com`): `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www`: `CNAME` to `YOUR_GITHUB_USER.github.io`
4. Wait for DNS, then enable **Enforce HTTPS** on the Pages settings page.

Relative Vite `base: './'` works on both the `github.io` URL and a custom domain.

## Local production check

```powershell
copy .env.example .env
# fill the four VITE_ values in .env
npm ci
npm run build
npm run preview
```

## Later deploys

Push to `main`. The same workflow rebuilds and republishes `dist`.
