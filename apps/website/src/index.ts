import { z } from 'zod';

import { CACHE_SECONDS, matchRoute, toGeniusUrl } from './routes';

const settingsSchema = z.object({ GENIUS_ACCESS_TOKEN: z.string().min(1) });

// One person can't use up the token's limit, so each client address has a limit of its own.
function clientKey(request: Request): string {
    return request.headers.get('CF-Connecting-IP') ?? 'unknown';
}

/** The Encore website's Worker. This round it is only a proxy for Genius, so the Genius token never leaves Cloudflare. */
export default {
    async fetch(request, env, context): Promise<Response> {
        const route =
            request.method === 'GET' ? matchRoute(new URL(request.url)) : null;
        if (route === null) return new Response('Not found', { status: 404 });

        const settings = settingsSchema.safeParse(env);
        if (!settings.success) {
            console.error('The Worker has no GENIUS_ACCESS_TOKEN secret.');
            return new Response('The server is not set up', { status: 500 });
        }

        const { success } = await env.GENIUS_LIMITER.limit({
            key: clientKey(request),
        });
        if (!success) {
            return new Response('Too many requests', {
                status: 429,
                headers: { 'Retry-After': '60' },
            });
        }

        const geniusUrl = toGeniusUrl(route);
        // The Cache API does nothing on workers.dev, so caching starts when the Worker has its own domain.
        const cached = await caches.default.match(geniusUrl);
        if (cached) return cached;

        let genius: Response;
        try {
            genius = await fetch(geniusUrl, {
                headers: {
                    Authorization: `Bearer ${settings.data.GENIUS_ACCESS_TOKEN}`,
                },
            });
        } catch (error) {
            console.error('Genius could not be reached', error);
            return new Response('Genius could not be reached', {
                status: 502,
            });
        }

        // The extension checks the body, so the Worker passes the status and JSON on as they are, with no CORS headers.
        const answer = new Response(genius.body, {
            status: genius.status,
            headers: {
                'Content-Type':
                    genius.headers.get('Content-Type') ?? 'application/json',
                // An error can pass in a moment, so no cache keeps it.
                'Cache-Control': genius.ok
                    ? `max-age=${CACHE_SECONDS[route.kind]}`
                    : 'no-store',
            },
        });
        if (genius.ok) {
            context.waitUntil(caches.default.put(geniusUrl, answer.clone()));
        }
        return answer;
    },
} satisfies ExportedHandler<Env>;
