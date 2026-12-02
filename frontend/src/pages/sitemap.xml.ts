import { getCollection } from 'astro:content';

export async function GET({ site }: { site: URL }) {
  const articles = await getCollection('articles');
  const events = await getCollection('events');
  const paths = ['/', '/blog/', '/events/', '/about/', '/fr/', '/fr/blog/', '/fr/events/', '/fr/about/',
    ...[...articles, ...events].map(entry => {
      const [lang, slug] = entry.id.split('/');
      return `${lang === 'fr' ? '/fr' : ''}/${entry.collection === 'articles' ? 'blog' : 'events'}/${slug}/`;
    })];
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const urls = paths.map(path => `<url><loc>${new URL(base + path, site)}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
