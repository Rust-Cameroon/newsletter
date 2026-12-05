# Frontend

Astro builds the English and French pages from Markdown in `src/content/articles`, `src/content/events`, `src/content/members`, and `src/content/activities`. Decap CMS serves the editor at `/admin/` locally and at `https://rustcameroun.com/admin/` on GitHub Pages.

From the repository root, use Node.js 24 and run `npm ci`, `npm --prefix frontend ci`, `npm run dev`, and `npm run cms` in another terminal. Open `http://localhost:4321/`. `npm run build` writes the GitHub Pages site to `frontend/dist`.

See the root README for Pages publishing, CMS authentication, and Giscus setup.
