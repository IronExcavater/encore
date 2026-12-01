// RFC 7636 allows only these characters in a verifier.
const UNRESERVED =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
const VERIFIER_LENGTH = 64;

/** A random PKCE code verifier. */
export function createVerifier(): string {
    const values = crypto.getRandomValues(new Uint8Array(VERIFIER_LENGTH));
    return Array.from(
        values,
        (value) => UNRESERVED[value % UNRESERVED.length]
    ).join('');
}

/** The S256 code challenge for a verifier: base64url of its SHA-256, without padding. */
export async function toCodeChallenge(verifier: string): Promise<string> {
    const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(verifier)
    );
    const binary = String.fromCharCode(...new Uint8Array(digest));
    return btoa(binary)
        .replace(/=+$/, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}
