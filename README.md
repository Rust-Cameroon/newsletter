# Rust Cameroon

The community website is a static Astro site published on GitHub Pages at `https://rust-cameroon.github.io/newsletter/`. Articles, events, community members, and activities are Markdown content collections, edited through Decap CMS. English pages live at the site root and French pages under `/fr/`.

## Local development

Use Node.js 24 (`.nvmrc`). From the repository root:

```sh
npm ci
npm --prefix frontend ci
npm run dev
npm run cms
```

Open `http://localhost:4321/` and the local editorial desk at `http://localhost:4321/admin/`. The CMS proxy must run while editing locally. `npm run build` generates the site in `frontend/dist`.

Articles, events, members, and activities live in `frontend/src/content/{articles,events,members,activities}/{en,fr}`. The community pages at `/community/` and `/fr/community/` display these collections. Decap stores uploaded images in `frontend/public/uploads`; those images are committed with the content.

## Publishing

The [Pages workflow](.github/workflows/deploy.yml) builds and deploys on changes to `main`. Set the repository's Pages source to **GitHub Actions**. The workflow uses the project path `/newsletter/`. For a custom domain, update Astro's `site` and `base` settings, the CMS media URL, and the sitemap URL before switching DNS.

Decap uses the GitHub backend with an editorial workflow. Production editing requires a GitHub OAuth authentication service for the `Rust-Cameroon/newsletter` repository. GitHub Pages cannot run that service, so it must be hosted separately or supplied by a Decap-compatible provider. Editors need repository write access. Published content commits to GitHub and triggers the Pages workflow.

The earlier checked-in post and event JSON files were empty. If a production server holds content, export and migrate it to Markdown before retiring that server.

## Article subscriptions

The English and French article feeds are available at `/rss.xml` and `/fr/rss.xml`. The subscribe links on the site open the corresponding feed, which updates when a new article is published. Readers can follow it in an RSS reader that provides notifications. Email newsletters require a feed-to-email provider and a public signup page. No email service is connected yet.

## Comments

Articles embed Giscus and map each language route to a GitHub Discussion in the repository's Announcements category. Discussions are enabled. Install the [Giscus GitHub App](https://github.com/apps/giscus) for this repository to activate comments. Visitors sign in with GitHub to post.
