import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';

export async function articleFeed(lang: 'en' | 'fr', site: URL) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const articles = (await getCollection('articles'))
    .filter(article => article.id.startsWith(lang + '/'))
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  return rss({
    title: lang === 'fr' ? 'Rust Cameroun — Articles' : 'Rust Cameroon — Articles',
    description: lang === 'fr'
      ? 'Les nouveaux articles de la communauté Rust au Cameroun.'
      : 'New articles from the Rust community in Cameroon.',
    site: new URL(base + '/', site),
    items: articles.map(article => ({
      title: article.data.title,
      description: article.data.description,
      pubDate: article.data.date,
      link: `${base}${lang === 'fr' ? '/fr' : ''}/blog/${article.id.slice(3)}/`,
    })),
    customData: `<language>${lang}</language>`,
  });
}
