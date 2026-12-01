// RFC 7636 suggests 32 random bytes, which give a 43 character verifier in base64url.
const VERIFIER_BYTES = 32;

function toBase64Url(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes))
        .replace(/=+$/, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

/** A random PKCE code verifier. */
export function createVerifier(): string {
    return toBase64Url(crypto.getRandomValues(new Uint8Array(VERIFIER_BYTES)));
}

/** The S256 code challenge for a verifier: base64url of its SHA-256, without padding. */
export async function toCodeChallenge(verifier: string): Promise<string> {
    const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(verifier)
    );
    return toBase64Url(new Uint8Array(digest));
}
