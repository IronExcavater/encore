import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// Astro builds static pages into dist, and Cloudflare serves them beside the Worker.
export default defineConfig({
    vite: { plugins: [tailwindcss()] },
});
