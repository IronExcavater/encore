import type { AuthService } from '@/features/auth/authService';
import type { PlayerService } from '@/features/player/playerService';

/** What each background service answers in a story. A call with no answer fails, so a story names each call it needs. */
export type Background = {
    auth?: Partial<AuthService> | undefined;
    player?: Partial<PlayerService> | undefined;
};

type Answer = (...args: never[]) => Promise<unknown>;

const services = new Map<string, Partial<Record<string, Answer>>>();

/** Sets what the background answers, until a story sets it again. */
export function setBackground(background: Background): void {
    services.clear();
    for (const [key, service] of Object.entries(background)) {
        if (service) services.set(key, service);
    }
}

/** Takes the place of proxy-service in Storybook, so each proxy calls the answer that the story set for its key. */
export function createProxyService(key: string): object {
    return new Proxy(
        {},
        {
            // A `then` would make the proxy look like a promise, so only real method names get an answer.
            get: (_target, method) =>
                typeof method === 'string' && method !== 'then'
                    ? (...args: unknown[]) => answer(key, method, args)
                    : undefined,
        }
    );
}

function answer(
    key: string,
    method: string,
    args: unknown[]
): Promise<unknown> {
    const call = services.get(key)?.[method];
    if (!call) {
        return Promise.reject(
            new Error(`The story sets no answer for ${key}.${method}.`)
        );
    }
    return Promise.resolve(Reflect.apply(call, undefined, args));
}
