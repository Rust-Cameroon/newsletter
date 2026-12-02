import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const fields = {
  title: z.string(),
  description: z.string(),
  date: z.coerce.date(),
  image: z.string().optional().nullable(),
};
export const collections = {
  articles: defineCollection({
    loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
    schema: z.object({ ...fields, category: z.string(), author: z.string() }),
  }),
  events: defineCollection({
    loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
    schema: z.object({ ...fields, location: z.string() }),
  }),
};
