# DESIGN.md

Encore's design principles: how the extension and its UI library should look and behave. [AGENTS.md](AGENTS.md) says how to write the code; this guide says what the code should do for a person. People and coding agents read both.

Each principle has its reason and examples from real reviews. Use a principle to settle a choice: when two designs both work, pick the one that follows more of them. When you break one on purpose, say why in the pull request.

## What Encore is

Encore is a companion to music: playback, lyrics and the library, in a popup or a side panel next to the page a person is on. Both surfaces are narrow, and the person is mostly doing something else. So the UI must be quick to read, calm, and never in the way.

## 1. The content comes first

The music, the lyrics and the person's own text are the point. Controls help, and they stay quiet until a person needs them.

- A control earns its space. A table's column menu button is a ghost with no fill until hover, and a group header is a small pill over the list, not a bar across it.
- Don't add a header or a label that only repeats what the options already say. The editor's menus have no header rows.
- Chrome is light: a floating surface takes `surface-glass` or `surface-solid`, not a heavy box.
- Do: hide a row's drag handle until hover or focus. Don't: give every row a handle that is always on.

## 2. Nothing moves unless the person moved it

A jump, a flicker or a scroll bar that flashes makes the whole UI feel broken, even when it works.

- A popup keeps its place while it is open. It doesn't follow a trigger that grows on hover (`steadyAnchor`), and it fades out where it was.
- A popup that slides in near the edge of the window adds no scroll bar, because popups use fixed positioning.
- A placeholder doesn't flash when the line type changes, and a field doesn't change height when it gets focus.
- Do: reserve the space a control will need. Don't: let a late measurement push content after the first paint.

## 3. State stays visible

A person should see what a thing is doing without opening it or remembering it.

- When focus moves to a link popover, the editor still shows the marked text, or a caret on an empty line (`useHeldSelection`).
- A column with a filter shows its value in the header, and a pinned column shows a pin and a raised background.
- A row that turns something on and off names its next action ("Unpin column"), and a check mark shows a choice.
- A toggle in a menu that only changes a setting keeps the menu open, so the person sees the new state.

## 4. The pointer and the keys each get a natural path

People use a mouse, a trackpad, touch and the keyboard, often all in one session. Each input should feel direct, and one should never break another.

- The highlight follows the pointer. After a click on Back in a drill-down menu, the row under the pointer has the highlight, not the row that opened the level.
- A hover can open a submenu, and a click pins it open, like the menu that a click opens.
- The arrow keys move by place: ← and → along a strip of actions, ↑ and ↓ between lines. A key that has nowhere to go keeps its usual job.
- Escape closes the nearest thing first: a tooltip, then one menu level, then the menu.
- Focus never gets lost. When a popup closes, focus goes back to where the person was, with no focus ring after a pointer close.

## 5. Familiar first, then ours

People bring habits from their system and from other apps. Use those habits before you invent a new one.

- Build on Base UI and the ARIA patterns, so menus, dialogs and lists work as a person expects.
- Borrow known gestures: a double click on a column edge fits the column, as in a spreadsheet. A strip of quick actions sits at the top of a menu, as in a desktop context menu.
- Change a known pattern only when it makes the task clearer, and keep its keys and roles.

## 6. One way to do each thing

The same job looks and works the same everywhere. A person learns it once, and a change happens in one place.

- Every floating box takes `@apply floating`, every scroll uses `ScrollArea`, and every error shows through `Notice`.
- Every control that a person changes takes `value`, `defaultValue` and `onValueChange`.
- Text goes through `Text`, icons come from `@encore/icons`, and colours, sizes and motion come from the theme tokens.
- Do: add a variant to a component. Don't: copy it to change one detail.

## 7. Compose; don't inject

A component is a container or a wrapper that a consumer fills. It doesn't add content or behaviour of its own.

- A Card shares its hover and press state with its children, and the children choose how to respond. It doesn't add a play button.
- A Tooltip wraps the element it belongs to, and a Menu takes its trigger as a prop. No component takes a tooltip or a popover prop.
- The rows in a `MenuActions` strip are ordinary `MenuRow`s, so every kind of row works there.

## 8. Fit the narrow surface

The popup and the side panel are small, and a person can resize them.

- Layouts change with container queries, not with the window size.
- A toolbar folds its controls into a More menu one at a time, and the most used controls fold last.
- A submenu drills down over its parent when there is no room beside it.
- A long label cuts off with an ellipsis. A control that has a fallback, like an icon, uses it when the room runs out.

## 9. Forgive mistakes

When a person knows they can undo, they explore freely.

- A second click on the current choice turns it off, as Bold does: a sort, a text size, a list.
- A click outside cancels an edit, and Undo takes back the last change.
- Ask for confirmation only when something can't come back.

## 10. Say what happened, in plain words

A vague message helps neither the person nor the developer.

- An error says what happened and keeps the service's own words as its detail. "Something went wrong" is only for a real bug.
- "Nothing found" is a result with its own message, not an error.
- Labels and messages use simple words, and the same word for the same thing everywhere.

## 11. Motion explains; it doesn't decorate

Motion shows where a thing came from and where it went. It is short, and it never makes a person wait.

- A popup fades and scales from its trigger, and a drill-down level slides in from the side it came from.
- Animate `transform` and `opacity`, give every transition a `duration-*` token, and respect reduced motion.
- An icon can react to hover, a press or a change of state, but only to show that state.

## 12. Everyone can use it

Accessibility is part of every design from the start, not a check at the end.

- Every control has a name, a role and a visible focus ring, and text keeps WCAG AA contrast.
- Meaning never depends on colour alone.
- Never use the native `title` attribute; use `Tooltip`, which works with the keyboard and on touch.

## How to use this guide

- **In a design or a review,** name the principle: "this moves the popup when the trigger grows (2)". A principle is easier to discuss than a taste.
- **Pin the behaviour with a test.** Each example above has a story with a `play` function, so it can't quietly come back.
- **Keep this guide true.** When a review teaches something new, add it to the principle that it belongs to. If it fits none, it may be a new principle.

## Sources

These principles come from the reviews of Encore's UI, checked against:

- Apple, [Human Interface Guidelines: Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles): agency, familiarity, simplicity ("every element earning its place") and "Don't mistake delight for decoration".
- Vitaly Friedman, [A practical guide to design principles](https://smart-interface-design-patterns.com/articles/design-principles-your-compass-in-a-hype-driven-world/): a principle takes a position and settles a real choice.
- Nathan Curtis, [Principles of designing systems](https://medium.com/eightshapes-llc/294ee45dcf81).
- UX Collective, [Defining design system principles](https://uxdesign.cc/defining-design-system-principles-69e4790b95b0): lead by example, not by explanation.
- Jon Yablonski, [Laws of UX](https://lawsofux.com/): Jakob's law for familiar patterns, Fitts's law for the size and place of controls, and the Doherty threshold for quick feedback.
- W3C, [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/), and Google Chrome, [modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance): the menu and spatial navigation patterns.
