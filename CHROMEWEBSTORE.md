# Chrome Web Store listing — Encore — UI Debugger

> Last updated: 2026-12-27

The text for the store's dashboard, kept next to the code that it describes. Update it when the manifest's permissions, the features or the data that a capture keeps change.

## Store listing

**Extension name:** Encore — UI Debugger

**Short description:** Capture a UI interaction, step through it frame by frame, and copy what moved.

**Detailed description:**

```text
Encore shows what happened between frames.

Some interface bugs last only a few frames: a menu that jumps as it closes, a scroll bar that flashes, a panel that lands in the wrong place. Encore captures one interaction on your page, and you step through it frame by frame.

WHAT YOU CAN DO
Record any page from the popup, the side panel or with a shortcut.
Pick an element to follow, or let Encore follow what you press and the popups that open.
See at once when a popup moves while it closes, or when the page overflows for a moment.
Step through each frame, and see every element's position, size and opacity and how far they changed.
Draw the recorded outlines over the page.
Copy a short report for an issue or a pull request.
Capture again after the fix, and compare the two.

HOW TO USE IT
1. Open the page with the bug, and select Record.
2. Do the thing that looks wrong.
3. Select Stop, then Inspect.

PRIVACY
Everything stays in your browser. Encore has no account and no analytics. It never keeps what you type, the text of the page or its full address. It asks for each site the first time you record there.

HELP
Report a bug or ask a question at https://github.com/IronExcavater/encore/issues
```

**Category:** Developer Tools

**Single purpose:** Records one interaction on a web page, and shows how its elements moved and changed in each frame.

**Language:** English

## Graphics

| Asset            | Size       | Status                                                                   |
| ---------------- | ---------- | ------------------------------------------------------------------------ |
| Store icon       | 128 × 128  | Built from `apps/extension/src/assets/icon.svg`. Needs a new logo first. |
| Screenshots 1–3  | 1280 × 800 | Not made. Wait for the new logo.                                         |
| Small promo tile | 440 × 280  | Not made. Wait for the new logo.                                         |

The logo still shows the microphone and the green arcs of the music companion that Encore was, which look like another company's brand. Replace it before the first submission.

What each screenshot shows:

1. The side panel next to a page, on a finding: a menu that moved 90 px while closing.
2. The outlines on the page, on a frame in the middle of the move.
3. The report with a comparison of two captures.

## Permissions

| Permission                        | Why Encore needs it                                                                                                                                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                         | Keeps the last two captures until the browser closes, so the side panel can show them, and saves the size of the popup.                                                                                                                           |
| `scripting`                       | Adds the recorder to the tab when the person records, picks an element or shows outlines, and at no other time.                                                                                                                                   |
| `activeTab`                       | Records the tab where the person opened Encore or pressed its shortcut, also when they allow no site.                                                                                                                                             |
| `sidePanel`                       | Shows the capture next to the page, so the person can step through frames and see the outlines on the page.                                                                                                                                       |
| `<all_urls>` (optional host only) | A developer can debug any site, so no fixed list fits. Encore gets no site at install. It asks for one site when the person first records there, so the side panel can start, stop and draw outlines on it. Settings lists and removes each site. |

**Remote code:** none. All code is in the package.

## Data use

Encore handles this data on the device, to show the capture to the person who made it. It sends none of it.

| Data type                                                                   | Handled | Sent off the device | What it is                                                                                                   |
| --------------------------------------------------------------------------- | ------- | ------------------- | ------------------------------------------------------------------------------------------------------------ |
| User activity                                                               | Yes     | No                  | Pointer presses with their position, and presses of Escape, Enter, Tab and the arrow keys, during a capture. |
| Website content                                                             | Yes     | No                  | The position, size and opacity of elements, and their tag, ID, role, test ID and first two classes.          |
| Web history                                                                 | Yes     | No                  | The origin of the captured page, without its path. The browser deletes it when it closes.                    |
| Personal, health, financial, authentication, communication or location data | No      | No                  | —                                                                                                            |

- Encore sells no data and shares none with third parties.
- Encore uses the data only to show a capture and write its report.
- Encore uses no data for credit or lending.

**Privacy policy:** the website's `/privacy` page. Deploy the website before the submission, and open the link to check it.

## Distribution

- **Visibility:** public, in all regions.
- **Support:** https://github.com/IronExcavater/encore/issues
- **Contact email:** set in the dashboard, not in this file.

## Before the first submission

- [ ] Replace the logo, and make the screenshots with it.
- [ ] Set the first version in `apps/extension/package.json`, like `1.0.0`. `0.0.0` is only for development.
- [ ] Deploy the website, so that the privacy policy is live.
- [ ] Try the extension by hand: the shortcut, the question for a new site, and the side panel next to a page.
- [ ] Upload the file from `pnpm zip`, and copy this text into the dashboard.
