# Encore — UI Debugger

See what happened between frames.

Some UI bugs last only a few frames: a menu that jumps as it closes, a scroll bar that flashes, a click that lands on the wrong element. Encore captures one interaction on your page, lets you step through it frame by frame, and copies a short report of what moved. After the fix, capture again and compare.

It answers three questions in seconds: **what changed, when did it change, and what can I give someone else to reproduce it?**

## What it does

| Feature                                                                            | State   |
| ---------------------------------------------------------------------------------- | ------- |
| Start and stop a capture from the popup or with a shortcut (Alt+Shift+R)           | Planned |
| Track the clicked element, popups that appear, and elements you pick               | Planned |
| Step through the capture in the side panel: a timeline with markers at each change | Planned |
| See each element's box, opacity and how far it moved since the frame before        | Planned |
| Draw the recorded outlines over the page                                           | Planned |
| Find a target that moves while it closes, and a moment of document overflow        | Planned |
| Copy a Markdown report, then capture again and compare the two                     | Planned |

## Privacy

Encore is local and opt-in. A capture starts only when you start it, and it stays in your browser until the browser closes or you discard it. It never keeps typed values, page text, credentials, request bodies, full URLs or the page's HTML: only element boxes, opacity, focus, pointer and named-key events, and the page's origin. Nothing leaves your browser except a report that you copy.

Encore asks once for each site where you record ("Allow Encore on localhost:6006"), and Settings lists those sites and removes them.

## Browsers

| Browser            | Minimum | Popup | Side panel          | Background     | Store                             |
| ------------------ | ------- | :---: | ------------------- | -------------- | --------------------------------- |
| Chrome             | 114     |  ✅   | ✅ `sidePanel`      | Service worker | Chrome Web Store                  |
| Edge               | 114     |  ✅   | ✅ `sidePanel`      | Service worker | Edge Add-ons or Chrome Web Store  |
| Firefox            | 142     |  ✅   | ✅ `sidebar_action` | Event page     | Firefox Add-ons                   |
| Opera and Opera GX | 74      |  ✅   | ✅ `sidebar_action` | Service worker | Opera add-ons or Chrome Web Store |
| Safari for Mac     | 26      |  ✅   | A tab in its place  | Service worker | App Store                         |

The first version is checked in Chromium first, and the other browsers follow.

## Build it yourself

The stores are coming later. Until then, see [Contributing](CONTRIBUTING.md) to build and load the extension.

The music companion that Encore was before is kept in the tag `music-final`.
