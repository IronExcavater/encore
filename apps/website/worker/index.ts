import { handleApi } from './api';

/**
 * The Encore website on Cloudflare. Cloudflare serves the built pages in `dist` without the Worker, and the Worker
 * answers `/api/*`, which `run_worker_first` in `wrangler.jsonc` sends to it.
 */
export default {
    fetch(request, env, context): Promise<Response> {
        const { pathname } = new URL(request.url);
        if (pathname.startsWith('/api/')) {
            return handleApi(request, env, context);
        }
        // A page request reaches the Worker only in local dev without assets first, so it goes back to the pages.
        return env.ASSETS.fetch(request);
    },
} satisfies ExportedHandler<Env>;
