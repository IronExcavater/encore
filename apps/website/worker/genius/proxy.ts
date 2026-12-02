import { problem } from '../http';
import { CACHE_SECONDS, matchRoute, toGeniusUrl } from './routes';

// One person can't use up the token's limit, so each client address has a limit of its own.
function clientKey(request: Request): string {
    return request.headers.get('CF-Connecting-IP') ?? 'unknown';
}

/**
 * `/api/genius/*`: song, artist and album info from Genius, with the token that only the Worker holds. Genius's
 * answer passes on as it is, because the extension checks it, and it has no CORS headers, so web pages can't read it.
 */
export async function handleGenius(
    request: Request,
    env: Env,
    context: ExecutionContext
): Promise<Response> {
    if (request.method !== 'GET') {
        return problem(
            405,
            'method_not_allowed',
            'The Genius API takes GET only.',
            { Allow: 'GET' }
        );
    }
    const route = matchRoute(new URL(request.url));
    if (route === null) {
        return problem(404, 'not_found', 'No Genius call matches this path.');
    }

    // Secrets come from `wrangler secret put` in production and from `.env` in local dev, so one can be missing.
    const token = env.GENIUS_ACCESS_TOKEN;
    if (!token) {
        console.error('The Worker is missing the GENIUS_ACCESS_TOKEN secret.');
        return problem(500, 'not_configured', 'The server is not set up.');
    }

    const { success } = await env.GENIUS_LIMITER.limit({
        key: clientKey(request),
    });
    if (!success) {
        return problem(
            429,
            'rate_limited',
            'Too many requests. Try again in a minute.',
            { 'Retry-After': '60' }
        );
    }

    const geniusUrl = toGeniusUrl(route);
    // The Cache API does nothing on workers.dev, so caching starts when the site has its own domain.
    const cached = await caches.default.match(geniusUrl);
    if (cached) return cached;

    let genius: Response;
    try {
        genius = await fetch(geniusUrl, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });
    } catch (error) {
        console.error('Genius could not be reached', error);
        return problem(
            502,
            'upstream_unreachable',
            'Genius could not be reached.'
        );
    }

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
}
