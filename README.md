# WinterGift · Secret Santa Studio

A static Secret Santa organizer and 3D animated envelope reveal app built with React, Vite, and Tailwind CSS.

## Deploying to GitHub Pages

Choose **GitHub Actions** (not Jekyll) so GitHub compiles the TypeScript/React source into `dist/` before publishing.

1. Push all files (including `.github/workflows/deploy.yml`) to `main` or `master`.
2. In your GitHub repository, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Open the **Actions** tab and verify **Deploy to GitHub Pages** succeeded (if it hasn't run yet, click **Run workflow**).

> **Note:** If you manually created a "Static HTML" workflow in GitHub's UI (`static.yml`), remove it or update it to run `npm install && npm run build` and upload `./dist` instead of `.` (otherwise GitHub Pages either serves raw `.tsx` files or misses `dist/index.html`).

### Manual Static Build

```bash
npm install --legacy-peer-deps
npm run build
```

Upload the contents of `dist/` (which includes `./assets/...` relative paths and `.nojekyll`) to any static host.
