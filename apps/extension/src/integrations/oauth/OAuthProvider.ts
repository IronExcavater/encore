import type { ErrorSource } from '@/shared/AppError';

/** One OAuth 2.0 provider that the extension signs in to with PKCE, like Spotify. */
export type OAuthProvider = {
    /** The source of the errors that this sign-in throws. */
    source: ErrorSource;
    /** The public client ID. PKCE needs no client secret, so none exists. */
    clientId: string;
    authorizeUrl: string;
    tokenUrl: string;
    scopes: readonly string[];
    /** Where the tokens live. Local storage keeps the refresh token across a browser restart. */
    storageKey: `local:${string}`;
};
