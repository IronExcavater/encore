import type { Box } from './session';

// A tag that no page uses, so a new script finds the drawing of the last one.
const HOST_TAG = 'encore-outlines';
// Inline styles win over the page's own rules for the host.
const HOST_STYLE =
    'position: fixed; inset: 0; margin: 0; border: 0; padding: 0; width: 100vw; height: 100vh; background: transparent; pointer-events: none; contain: strict';
const SHADOW_STYLE = `
.box {
    position: absolute;
    box-sizing: border-box;
    border: 2px solid #ff2e88;
}
.label {
    position: absolute;
    bottom: 100%;
    left: -2px;
    padding: 0 4px;
    border-radius: 2px 2px 0 0;
    background: #ff2e88;
    color: #fff;
    font: 600 11px/16px system-ui, sans-serif;
    white-space: nowrap;
}
`;

/** A box to outline over the page, in viewport pixels, with the name of its target. */
export type OutlineBox = Box & { label: string };

function drawBox({ x, y, width, height, label }: OutlineBox): HTMLElement {
    const box = document.createElement('div');
    box.className = 'box';
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
    box.style.width = `${width}px`;
    box.style.height = `${height}px`;
    const name = document.createElement('span');
    name.className = 'label';
    name.textContent = label;
    box.append(name);
    return box;
}

/** Removes the outlines from the page. */
export function clearOutlines(): void {
    for (const host of document.querySelectorAll(HOST_TAG)) host.remove();
}

/**
 * Draws an outline and a label over each box, in place of the last drawing, and tells whether it drew. The outlines
 * take no clicks and stay out of the accessibility tree, and an empty list clears them. A page of another origin than
 * the capture's gets no outlines.
 */
export function drawOutlines(
    boxes: readonly OutlineBox[],
    origin: string
): boolean {
    clearOutlines();
    if (boxes.length === 0) return true;
    // The labels name parts of the captured site, so another site never gets them.
    if (location.origin !== origin) return false;
    const host = document.createElement(HOST_TAG);
    host.setAttribute('aria-hidden', 'true');
    host.setAttribute('popover', 'manual');
    host.style.cssText = HOST_STYLE;
    // A closed root keeps the labels from the page's scripts.
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = SHADOW_STYLE;
    shadow.append(style, ...boxes.map(drawBox));
    document.body.append(host);
    // The top layer puts the outlines over the page's own popups, where the browser has it.
    if (typeof host.showPopover === 'function') host.showPopover();
    return true;
}
