/** A failed API call, as JSON: a short code for code to read and a sentence for a person. */
export function problem(
    status: number,
    code: string,
    message: string,
    headers: HeadersInit = {}
): Response {
    const all = new Headers(headers);
    // An error can pass in a moment, so no cache keeps it.
    all.set('Cache-Control', 'no-store');
    return Response.json(
        { error: { code, message } },
        { status, headers: all }
    );
}
