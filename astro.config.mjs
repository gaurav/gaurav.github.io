import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.ggvaidya.com',
  // Entity IRIs are fragments on directory-style URLs (/projects/#translator),
  // so every page is served with a trailing slash.
  trailingSlash: 'always',
  integrations: [vue(), sitemap()],
});
