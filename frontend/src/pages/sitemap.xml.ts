import { getCollection } from 'astro:content';

export async function GET({ site }: { site: URL }) {
  const articles = await getCollection('articles');
  const events = await getCollection('events');
  const members = await getCollection('members');
  const activities = await getCollection('activities');
  const paths = ['/', '/blog/', '/events/', '/about/', '/community/', '/fr/', '/fr/blog/', '/fr/events/', '/fr/about/', '/fr/community/',
    ...[...articles, ...events, ...members, ...activities].map(entry => {
      const [lang, slug] = entry.id.split('/');
      return `${lang === 'fr' ? '/fr' : ''}/${entry.collection === 'articles' ? 'blog' : entry.collection === 'events' ? 'events' : 'community/' + entry.collection}/${slug}/`;
    })];
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const urls = paths.map(path => `<url><loc>${new URL(base + path, site)}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
