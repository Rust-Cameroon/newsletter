import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rust-cameroon.github.io',
  base: process.env.NODE_ENV === 'production' ? '/newsletter' : '/',
  devToolbar: { enabled: false },
});
