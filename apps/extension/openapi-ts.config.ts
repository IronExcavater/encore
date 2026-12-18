// The generate:spotify script runs Hey API through pnpm dlx with TypeScript 6, because it needs the
// TypeScript compiler API, which TypeScript 7 doesn't have. So this config is a plain object with no import.

// Hey API writes only the operations that the app calls, so the generated code stays small.
const OPERATIONS = [
    'GET /me',
    'GET /me/player',
    'PUT /me/player/play',
    'PUT /me/player/pause',
    'POST /me/player/next',
    'POST /me/player/previous',
    'PUT /me/player/seek',
    'PUT /me/player/shuffle',
    'PUT /me/player/repeat',
    'PUT /me/player/volume',
];

type Field = { nullable?: boolean; oneOf?: { enum?: unknown[] }[] };
type Schema = { properties?: Record<string, Field> };

function allowNull(schema: Schema, property: string): void {
    const field = schema.properties?.[property];
    if (field) field.nullable = true;
}

// Spotify writes "can be null" as an object that is only null, and Hey API makes that `z.unknown()`, which takes anything.
type HeaderContext = { defaultValue: string[]; file?: unknown };

// Hey API copies its fetch client in with no file, and that copy fails exactOptionalPropertyTypes, so it skips checks like node_modules.
function markCopiedClient(context: HeaderContext): string[] {
    if (context.file) return context.defaultValue;
    return [...context.defaultValue, '// @ts-nocheck'];
}

function dropNullObject(schema: Schema, property: string): void {
    const field = schema.properties?.[property];
    if (!field?.oneOf) return;
    field.oneOf = field.oneOf.filter((option) => !option.enum?.includes(null));
    field.nullable = true;
}

export default {
    input: 'https://developer.spotify.com/reference/web-api/open-api-schema.yaml',
    output: {
        path: 'src/integrations/spotify/generated',
        header: markCopiedClient,
    },
    parser: {
        filters: {
            deprecated: false,
            operations: { include: OPERATIONS },
        },
        // One function per schema with a mistake, added when a real response fails its check.
        patch: {
            schemas: {
                // Spotify's own description says that display_name is null when the user has none.
                PrivateUserObject: (schema: Schema) =>
                    allowNull(schema, 'display_name'),
                CurrentlyPlayingItemObject: (schema: Schema) => {
                    dropNullObject(schema, 'item');
                    dropNullObject(schema, 'context');
                },
            },
        },
    },
    plugins: [
        '@hey-api/client-fetch',
        'zod',
        { name: '@hey-api/sdk', validator: true },
    ],
};
