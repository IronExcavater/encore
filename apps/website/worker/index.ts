import { handleGenius } from './genius/proxy';
import { problem } from './http';

/**
 * The Encore website's API. Cloudflare serves the built pages in `dist` itself, and `run_worker_first` in
 * `wrangler.jsonc` sends only `/api/*` here. Each area of the API, like `genius`, has a folder of its own.
 */
export default {
    fetch(request, env, context): Promise<Response> | Response {
        const { pathname } = new URL(request.url);
        if (pathname.startsWith('/api/genius/')) {
            return handleGenius(request, env, context);
        }
        return problem(404, 'not_found', 'No API answers at this path.');
    },
} satisfies ExportedHandler<Env>;
