import { handleGenius } from './genius/proxy';
import { problem } from './http';

/** One area of the API, like `/api/genius/*`. */
export type ApiHandler = (
    request: Request,
    env: Env,
    context: ExecutionContext
) => Promise<Response>;

// Each area owns the paths under its name, so a new one is a folder and one line here.
const AREAS = new Map<string, ApiHandler>([['genius', handleGenius]]);

/** Sends an `/api/<area>/…` request to its area, or answers 404. */
export function handleApi(
    request: Request,
    env: Env,
    context: ExecutionContext
): Promise<Response> {
    const area = new URL(request.url).pathname.split('/')[2] ?? '';
    const handler = AREAS.get(area);
    if (handler === undefined) {
        return Promise.resolve(
            problem(404, 'not_found', 'No API answers at this path.')
        );
    }
    return handler(request, env, context);
}
