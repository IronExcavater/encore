import type { ImageObject } from './generated/types.gen';

/** The smallest image by width. Spotify gives no order for the images. */
export function findSmallest(images: ImageObject[]): ImageObject | undefined {
    return images.reduce<ImageObject | undefined>((smallest, image) => {
        if (smallest === undefined) return image;
        return (image.width ?? Infinity) < (smallest.width ?? Infinity)
            ? image
            : smallest;
    }, undefined);
}
