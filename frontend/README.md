# Frontend

Astro builds the English and French pages from Markdown in `src/content/articles` and `src/content/events`. Decap CMS serves the editor at `/newsletter/admin/`.

From the repository root, use Node.js 24 and run `npm ci`, `npm --prefix frontend ci`, `npm run dev`, and `npm run cms` in another terminal. Open `http://localhost:4321/newsletter/`. `npm run build` writes the GitHub Pages site to `frontend/dist`.

See the root README for Pages publishing, CMS authentication, and Giscus setup.
