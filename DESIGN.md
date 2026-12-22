# DESIGN.md

Encore's design guide: how the extension and its UI library should look and behave for a person. [AGENTS.md](AGENTS.md) says how to write the code; this guide says what the code should do. People and coding agents read both.

## How to read this guide

- **Every rule has an ID**, like `P2` for a principle, `H5` for a heuristic, `C3` for a craft rule and `L1` for a law. Use the ID in a review: "this moves the popup when the trigger grows (P2)". A named rule is easier to discuss than a taste.
- **Each rule starts with one bold sentence.** That sentence is the rule. The lines under it give the reason and examples from Encore.
- **Settle a choice with the rules.** When two designs both work, pick the one that follows more of them. When you break one on purpose, say why in the pull request.
- **Order of authority:** accessibility (P12) first, then the principles (P), then the heuristics (H), then the craft rules (C). The laws (L) explain why a rule works; they don't add rules.
- **Agents:** before you change UI, read the [quick reference](#quick-reference) and the [review checklist](#review-checklist). Look up a word you don't know in the [glossary](#glossary).

## What Encore is

Encore is a UI debugger for frontend developers: start a capture in the popup, then step through what changed in a side panel next to the page under test. Both surfaces are narrow, and the person's attention is on their own page. So the UI must be quick to read, calm, and never in the way.

## Quick reference

| ID  | Rule                                                           |
| --- | -------------------------------------------------------------- |
| P1  | The content comes first; controls stay quiet until needed.     |
| P2  | Nothing moves unless the person moved it.                      |
| P3  | State stays visible.                                           |
| P4  | The pointer and the keys each get a natural path.              |
| P5  | Familiar first, then ours.                                     |
| P6  | One way to do each thing.                                      |
| P7  | Compose; don't inject.                                         |
| P8  | Fit the narrow surface.                                        |
| P9  | Forgive mistakes.                                              |
| P10 | Say what happened, in plain words.                             |
| P11 | Motion explains; it doesn't decorate.                          |
| P12 | Everyone can use it.                                           |
| H1  | Show the system status.                                        |
| H2  | Match the real world.                                          |
| H3  | Give control and freedom.                                      |
| H4  | Keep consistency and standards.                                |
| H5  | Prevent errors.                                                |
| H6  | Let people recognise, not recall.                              |
| H7  | Make it flexible and efficient.                                |
| H8  | Keep it aesthetic and minimal.                                 |
| H9  | Help people recognise, diagnose and recover from errors.       |
| H10 | Give help where the task is.                                   |
| C1  | Build hierarchy with weight and colour before size.            |
| C2  | Space groups things; use the 4px scale.                        |
| C3  | Colour: neutrals for most, the accent for the one main action. |
| C4  | Few type sizes, short lines, aligned edges.                    |
| C5  | Separate with space and background before borders.             |
| C6  | Design every state: empty, loading, error, full, disabled.     |
| C7  | Targets are big enough and far enough apart.                   |
| C8  | Labels are a last resort; let the content say what it is.      |

## Principles

These come from the reviews of Encore's UI. They are the house rules, and they win over the general rules below.

### P1. The content comes first

**The person's page and the measurements of it are the point; controls help, and they stay quiet until a person needs them.**

- A control earns its space. A table's column menu button is a ghost with no fill until hover, and a group header is a small pill over the list, not a bar across it.
- Don't add a header or a label that only repeats what the options already say. The editor's menus have no header rows.
- Chrome is light: a floating surface takes `surface-glass` or `surface-solid`, not a heavy box.
- Do: hide a row's drag handle until hover or focus. Don't: give every row a handle that is always on.

### P2. Nothing moves unless the person moved it

**A jump, a flicker or a scroll bar that flashes makes the whole UI feel broken, even when it works.**

- A popup keeps its place while it is open. It doesn't follow a trigger that grows on hover (`steadyAnchor`), and it fades out where it was.
- A popup that slides in near the edge of the window adds no scroll bar, because popups use fixed positioning.
- A placeholder doesn't flash when the line type changes, and a field doesn't change height when it gets focus.
- Do: reserve the space a control will need. Don't: let a late measurement push content after the first paint (layout shift).

### P3. State stays visible

**A person should see what a thing is doing without opening it or remembering it.**

- When focus moves to a link popover, the editor still shows the marked text, or a caret on an empty line (`useHeldSelection`).
- A column with a filter shows its value in the header, and a pinned column shows a pin and a raised background.
- A row that turns something on and off names its next action ("Unpin column"), and a check mark shows a choice.
- A toggle in a menu that only changes a setting keeps the menu open, so the person sees the new state.

### P4. The pointer and the keys each get a natural path

**Each input should feel direct, and one input should never break another.** People use a mouse, a trackpad, touch and the keyboard, often all in one session.

- The highlight follows the pointer. After a click on Back in a drill-down menu, the row under the pointer has the highlight, not the row that opened the level.
- A hover can open a submenu, and a click pins it open, like the menu that a click opens.
- The arrow keys move by place: ← and → along a strip of actions, ↑ and ↓ between lines. A key that has nowhere to go keeps its usual job.
- Escape closes the nearest thing first: a tooltip, then one menu level, then the menu.
- Focus never gets lost. When a popup closes, focus goes back to where the person was, with no focus ring after a pointer close.

### P5. Familiar first, then ours

**Use the habits people bring from their system and from other apps before you invent a new one.**

- Build on Base UI and the ARIA patterns, so menus, dialogs and lists work as a person expects.
- Borrow known gestures: a double click on a column edge fits the column, as in a spreadsheet. A strip of quick actions sits at the top of a menu, as in a desktop context menu. A number field has an up and a down button, as the system one does.
- Change a known pattern only when it makes the task clearer, and keep its keys and roles.

### P6. One way to do each thing

**The same job looks and works the same everywhere, so a person learns it once and a change happens in one place.**

- Every floating box takes `@apply floating`, every scroll uses `ScrollArea`, and every error shows through `Notice`.
- Every control that a person changes takes `value`, `defaultValue` and `onValueChange`.
- Text goes through `Text`, icons come from `@encore/icons`, and colours, sizes and motion come from the theme tokens.
- Do: add a variant to a component. Don't: copy it to change one detail.

### P7. Compose; don't inject

**A component is a container or a wrapper that a consumer fills; it doesn't add content or behaviour of its own.**

- A Card shares its hover and press state with its children, and the children choose how to respond. It doesn't add a play button.
- A Tooltip wraps the element it belongs to, and a Menu takes its trigger as a prop. No component takes a tooltip or a popover prop.
- The rows in a `MenuActions` strip are ordinary `MenuRow`s, so every kind of row works there.

### P8. Fit the narrow surface

**The popup and the side panel are small, and a person can resize them.**

- Layouts change with container queries, not with the window size.
- A toolbar folds its controls into a More menu one at a time, and the most used controls fold last.
- A submenu drills down over its parent when there is no room beside it.
- A long label cuts off with an ellipsis. A control that has a fallback, like an icon, uses it when the room runs out.

### P9. Forgive mistakes

**When a person knows they can undo, they explore freely.**

- A second click on the current choice turns it off, as Bold does: a sort, a text size, a list.
- A click outside cancels an edit, and Undo takes back the last change.
- Ask for confirmation only when something can't come back. Prefer Undo to "Are you sure?".

### P10. Say what happened, in plain words

**A vague message helps neither the person nor the developer.**

- An error says what happened and keeps the service's own words as its detail. "Something went wrong" is only for a real bug.
- "Nothing found" is a result with its own message, not an error.
- Labels and messages use simple words, and the same word for the same thing everywhere.

### P11. Motion explains; it doesn't decorate

**Motion shows where a thing came from and where it went; it is short, and it never makes a person wait.**

- A popup fades and scales from its trigger, and a drill-down level slides in from the side it came from.
- Animate `transform` and `opacity`, give every transition a `duration-*` token (100, 200 or 300 ms), and respect reduced motion.
- An icon can react to hover, a press or a change of state, but only to show that state.

### P12. Everyone can use it

**Accessibility is part of every design from the start, not a check at the end.**

- Every control has a name, a role and a visible focus ring, and text keeps WCAG AA contrast.
- Meaning never depends on colour alone.
- Never use the native `title` attribute; use `Tooltip`, which works with the keyboard and on touch.

## Nielsen's usability heuristics

Jakob Nielsen's [10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) are rules of thumb for interaction design, and the usual base of a heuristic evaluation (a review of a UI against a list of rules). Each one below says what it means in Encore and which principle carries it.

### H1. Visibility of system status

**Tell the person what is happening, through feedback that comes in time.**

- A press shows at once; a load that takes longer than about 400 ms shows a `Skeleton` or a `Spinner` (L5).
- The timeline shows the frame, the time and where things changed. A saved setting shows its new value in place (P3).

### H2. Match between the system and the real world

**Use the person's words and the order and pictures they know from the real world.**

- Say "Capture again", not "Re-instantiate session". Use the words of frontend work: frame, element, box, opacity, focus.
- Controls map to what they change: an up button makes a number bigger, and a seek bar runs left to right like time.

### H3. User control and freedom

**Give a clearly marked way out of any action that a person didn't mean to start.**

- Escape and a click outside close a popup. Undo takes back an edit. Back returns from a drill-down level (P9).
- Don't trap a person in a flow: a dialog always has a way to cancel.

### H4. Consistency and standards

**A person should never wonder whether two words, looks or actions mean the same thing.**

- Internal consistency is P6: one component for each job. External consistency is P5: the platform's patterns and the ARIA roles.

### H5. Error prevention

**The best error message is the one a person never sees.**

- Constrain the input: a `NumberField` has a minimum and a maximum, and its buttons turn off at the limits. An `OptionBox` offers only the valid choices.
- Turn off an action that can't run now, and say why in a tooltip, rather than let it fail.
- Put a destructive action apart from the others and give it the negative tone.

### H6. Recognition rather than recall

**Show the options; don't make a person remember them.**

- A menu row shows its shortcut, a filter shows its value in the header, and a toggle shows a check mark (P3).
- Keep context in view: a popover leaves the marked text visible.

### H7. Flexibility and efficiency of use

**Accelerators speed up the expert and stay out of the beginner's way.**

- Keyboard shortcuts, a quick-action strip, a double click to fit a column, and Shift for a large step in a number field or a slider.
- Each accelerator also has a visible, slower path, like a menu row.

### H8. Aesthetic and minimalist design

**Every extra element competes with the ones that matter.**

- This is P1. Remove before you add, and hide what is rarely needed behind a menu (progressive disclosure).

### H9. Help people recognise, diagnose and recover from errors

**An error says, in plain words, what went wrong and what to do next.**

- This is P10. Show the error next to its cause: a field's error is on the field, and a failed load is where the content would be, with a way to try again.

### H10. Help and documentation

**The best help is in the UI, at the moment of need.**

- Prefer a clear label, a description under a field, a tooltip and a helpful empty state to a help page.

## Craft rules

Visual rules that most UI designers teach, from Refactoring UI (Adam Wathan and Steve Schoger, also in Schoger's redesign videos on YouTube), the NN/g YouTube channel and other design channels. They say how to make the principles look right.

### C1. Build hierarchy with weight and colour before size

**Make the important thing stand out by making the rest quieter, not by making it louder.**

- Use three levels of text colour: `text-default` for the main text, `text-subdued` for secondary text and `text-faint` for the least important. Use bold for emphasis before a bigger size.
- Emphasise by de-emphasising: a secondary action is a tertiary or ghost button, so the primary one stands out without a bigger size.
- Squint test: blur your eyes at the screen. The thing a person should see first must still stand out.

### C2. Space groups things; use the 4px scale

**Things that belong together sit closer together than things that don't (proximity).**

- Use the Tailwind spacing scale, in steps of 4px: mostly 4, 8, 12, 16 and 24. Don't use odd values like 5px or 13px.
- The space inside a group is smaller than the space between groups. A label sits nearer to its field than to the field above.
- Start with too much white space and remove it; a crowded layout is harder to fix than a loose one.

### C3. Colour: neutrals for most, the accent for the one main action

**Colour is a signal, so spend it only where it means something.**

- Most of the UI is neutral backgrounds and text. The accent (green) marks the one main action or the current state. This is the 60-30-10 idea: about 60% neutral, 30% secondary surfaces, 10% accent.
- Tones carry meaning: negative, warning and info. Use them only for that meaning, and always with an icon or words too (P12).
- Don't put grey text on a coloured background; use a lighter or darker tint of that background's colour instead.

### C4. Few type sizes, short lines, aligned edges

**Typography does most of the work of a calm UI.**

- Use the theme's three sizes, `text-small`, `text-medium` and `text-large`, and change weight and colour for the levels between.
- Keep a line of body text to about 45–75 characters, and align text to a shared left edge. Don't centre long text.
- Align numbers to the right in a table, and use tabular figures where values change, like a time.

### C5. Separate with space and background before borders

**Borders add noise; use them last.**

- To separate two areas, first try more space, then a different background like `bg-raised` or a `tint`, and only then a line.
- A box on a surface of a similar colour can take a soft shadow or a subtle border, but not both, and not a heavy one.

### C6. Design every state

**A component isn't finished until each of its states looks right.**

- The states: empty, loading, partial, full, too much (overflow), error, disabled, hover, focus and press.
- An empty state says why it is empty and offers the next step, like "Search for a song".
- A loading state keeps the layout (a `Skeleton` the shape of the content), so nothing jumps when the data arrives (P2).

### C7. Targets are big enough and far enough apart

**A control that is hard to hit is slow and error-prone (L1).**

- An interactive target is at least 24 × 24 px, as WCAG 2.2 asks, and a frequent control on a touch surface is bigger. A small icon can have a larger hit area than its picture.
- Put a frequent action near where the pointer already is, and a destructive one away from it.

### C8. Labels are a last resort

**When the content shows what it is, a label only adds noise.**

- A track title, an artist and a duration need no "Title:", "Artist:" or "Duration:". Format the value instead, like 3:45.
- Keep labels where the value is ambiguous, and on every form field (P12).

## Laws of UX

From Jon Yablonski's [Laws of UX](https://lawsofux.com/). They explain why the rules above work.

| ID  | Law                        | What it means here                                                                     |
| --- | -------------------------- | -------------------------------------------------------------------------------------- |
| L1  | Fitts's law                | The time to hit a target grows with its distance and shrinks with its size (C7).       |
| L2  | Hick's law                 | More choices take longer to decide; group and hide the rare ones (H8).                 |
| L3  | Jakob's law                | People spend most of their time in other apps, so they expect ours to work alike (P5). |
| L4  | Miller's law               | People keep only a few things in mind at once; chunk long lists into groups.           |
| L5  | Doherty threshold          | A response under about 400 ms keeps a person in flow; show progress past that (H1).    |
| L6  | Tesler's law               | Some complexity can't go away; the system, not the person, should carry it.            |
| L7  | Aesthetic-usability effect | People find a good-looking UI easier to use and forgive it more; craft matters.        |
| L8  | Von Restorff effect        | The item that differs is the one people remember; keep one accent per view (C3).       |
| L9  | Postel's law               | Accept input liberally (like "3:45" or "225" for a time) and show it strictly.         |
| L10 | Peak-end rule              | People judge an experience by its peak and its end; make the finish of a task clear.   |

## Glossary

Terms that designers and reviewers use. Each one has a single meaning in this guide.

- **Affordance:** what an element lets a person do, like a slider that can be dragged.
- **Signifier:** the visible sign of an affordance, like a grip on a handle or a pointer cursor.
- **Mental model:** what a person believes about how the system works. A good design matches it (H2).
- **Visual hierarchy:** the order in which the eye reads a screen, set by weight, colour, size, space and position (C1).
- **Visual weight:** how strongly an element pulls the eye.
- **White space (negative space):** the empty space around and between elements. It is part of the design (C2).
- **Gestalt principles:** how people group what they see: proximity, similarity, common region, continuity and closure.
- **Progressive disclosure:** show the common options first and the rare ones on demand, like a submenu or a More menu.
- **Cognitive load:** the mental effort a UI asks for. Lower it with fewer choices, clear words and visible state.
- **Chrome:** the controls and frames around the content, as opposed to the content itself (P1).
- **Ghost button:** a button with no fill or border until hover.
- **Empty state, skeleton:** what a view shows with no data, and a grey placeholder in the shape of content that is loading (C6).
- **Layout shift:** content that moves after it first paints, often from a late image or measurement (P2).
- **Optical alignment:** alignment that looks right to the eye rather than by the numbers, like a play icon moved a little to the right.
- **Microinteraction:** a small piece of feedback for one action, like a heart that fills on Save.
- **Dark pattern:** a design that tricks a person into an action. Encore never uses one.
- **Heuristic evaluation:** a review of a UI against a list of rules, like the heuristics here.
- **Happy path, edge case:** the usual flow with no problems, and a rare input or state at the limits (C6).
- **Accelerator:** a faster path for an expert, like a shortcut (H7).
- **Hit area (target):** the region that reacts to a pointer, which can be larger than the visible element (C7).

## Review checklist

Run through this before you open a pull request that changes UI. Each line names the rule it checks.

1. Does the content stand out, and does each control earn its space? (P1, H8, C1)
2. Does anything jump, flicker or add a scroll bar? (P2)
3. Can a person see the current state without opening anything? (P3, H1, H6)
4. Does it work with the pointer, the keyboard and touch, with focus never lost? (P4, P12)
5. Is there an existing component or pattern for this job? (P5, P6, H4)
6. Does the component let the consumer fill it, or does it add content? (P7)
7. Does it fit and stay usable at the smallest surface size? (P8)
8. Can a person undo or leave every action? (P9, H3)
9. Do errors say what happened in plain words, next to their cause? (P10, H9)
10. Does each animation explain something, and does reduced motion turn it off? (P11)
11. Does every state look right: empty, loading, error, disabled? (C6)
12. Are spacing, colour and type from the theme tokens? (C2, C3, C4)

## Keep this guide true

- **Pin the behaviour with a test.** Each example in the principles has a story with a `play` function, so it can't quietly come back.
- **Add what a review teaches** to the rule that it belongs to. If it fits none, it may be a new principle. Keep the IDs stable: add new rules at the end of their group.

## Sources

- Jakob Nielsen, NN/g, [10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-usability-heuristics/), and the NN/g YouTube channel.
- Adam Wathan and Steve Schoger, [Refactoring UI](https://refactoringui.com/), and Schoger's redesign videos and "Little UI Details" tips: hierarchy by de-emphasis, fewer borders, labels as a last resort, and no grey text on colour.
- Jon Yablonski, [Laws of UX](https://lawsofux.com/).
- Apple, [Human Interface Guidelines: Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles): agency, familiarity, simplicity and "Don't mistake delight for decoration".
- Vitaly Friedman, [A practical guide to design principles](https://smart-interface-design-patterns.com/articles/design-principles-your-compass-in-a-hype-driven-world/): a principle takes a position and settles a real choice.
- Nathan Curtis, [Principles of designing systems](https://medium.com/eightshapes-llc/294ee45dcf81), and UX Collective, [Defining design system principles](https://uxdesign.cc/defining-design-system-principles-69e4790b95b0).
- Figma, [UI design principles](https://www.figma.com/resource-library/ui-design-principles/), and UX Planet's design rules: the 4px and 8px spacing scale and the 60-30-10 colour split.
- W3C, [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/); Google Chrome, [modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance).
