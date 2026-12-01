import type { OAuthProvider } from './OAuthProvider';

// Browsers report a closed sign-in window only in the message: Chrome says "did not approve", Firefox "cancelled".
const CLOSED_WINDOW = /did not approve|cancel/i;

/** What the provider's redirect says: a code, or an error with the provider's own words. */
export type RedirectResult =
    { code: string } | { error: string; description?: string | undefined };

/** The URL of the provider's sign-in page, for a code with PKCE. */
export function buildAuthorizeUrl(
    provider: OAuthProvider,
    options: { redirectUri: string; challenge: string; state: string }
): string {
    const url = new URL(provider.authorizeUrl);
    url.search = new URLSearchParams({
        client_id: provider.clientId,
        response_type: 'code',
        redirect_uri: options.redirectUri,
        code_challenge_method: 'S256',
        code_challenge: options.challenge,
        state: options.state,
        scope: provider.scopes.join(' '),
    }).toString();
    return url.toString();
}

/** Reads the provider's redirect, after a check that it answers this sign-in. */
export function parseRedirect(url: string, state: string): RedirectResult {
    const params = new URL(url).searchParams;
    if (params.get('state') !== state) return { error: 'state_mismatch' };

    const error = params.get('error');
    if (error !== null) {
        const description = params.get('error_description');
        return description === null ? { error } : { error, description };
    }

    const code = params.get('code');
    return code === null ? { error: 'missing_code' } : { code };
}

/** Whether the browser stopped the sign-in because the person closed its window. */
export function isClosedWindow(error: unknown): boolean {
    return error instanceof Error && CLOSED_WINDOW.test(error.message);
}
