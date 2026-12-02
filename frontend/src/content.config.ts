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
  members: defineCollection({
    loader: glob({ pattern: '**/*.md', base: './src/content/members' }),
    schema: z.object({
      name: z.string(),
      role: z.string(),
      location: z.string().optional(),
      bio: z.string(),
      image: z.string().optional().nullable(),
      link: z.string().url().optional().or(z.literal('')),
    }),
  }),
  activities: defineCollection({
    loader: glob({ pattern: '**/*.md', base: './src/content/activities' }),
    schema: z.object({ ...fields, date: z.coerce.date().optional(), gallery: z.array(z.object({ image: z.string(), alt: z.string() })).optional() }),
  }),
  events: defineCollection({
    loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
    schema: z.object({ ...fields, location: z.string() }),
  }),
};
