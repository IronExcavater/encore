/** The signed-in person, as the app shows them. No field is one that only Spotify can fill. */
export type Profile = {
    /** The account's lasting ID, for links to other systems. */
    accountId: string | null;
    name: string;
    /** The smallest profile image, or null when the person has none. */
    imageUrl: string | null;
};
