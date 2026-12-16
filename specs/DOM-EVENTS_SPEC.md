# Short-lived notifications (toasts) after an action + Chrome attach over IPv6

Source: task 2026-12-16, case MTS DSP dev6 (group create form, SAVE button).

## Problem

After a click the app shows a toast for 2-4 s. `click({autoAnalyzeAfter: true})` and `analyzePage({diff: true})` do not see it ("No APOM changes detected after click", `addedCount: 0`). The agent concludes "nothing happened" while the user sees a validation error.

Case: toast appeared ~890 ms after the click; node `div.sc-gXfVtv.jMpdsA.item-enter.item-enter-active` (styled-components + react-transition-group), no role, no aria-live, not in a known portal, no toast/snackbar/alert words in classes. Text "Ошибка валидации\nБюджет Рекламодателя обязательно к заполнению". Only a hand-made MutationObserver on `document.body` caught it.

## Findings in code

- `index.js:648` `getApomSnapshot` + click delta (`index.js:700-750`): delta is built only from APOM nodes with an id, i.e. interactive elements. A non-interactive text node (toast, inline field error) never gets into the delta.
- The delta is taken once, right after `executeClickAction`. Anything that appears later, or appears and disappears before the snapshot, is lost.
- `click.waitAfter` is in the schema ("default: 1500") but the click handler and `executeClickAction` never use it. The click waits only for network idle / `waitForSelector`. So `waitAfter: 300` from the case did nothing at all.
- `pom/apom-tree-converter.js:196` `detectPageAlerts`: role=alert, aria-live=assertive, classes error/warning/toast/snackbar/alert-banner. Hash classes + CSSTransition (`item-enter`) are not recognized.
- `utils/hints-generator.js:139`: same, `.alert, [role="alert"], .notification, .message`.
- `analyzePage({diff: true})` (`index.js:3458`, `calculateApomDiff`): returns `alerts` as a full list, no "new since last snapshot" mark.
- `browser/browser-manager.js:94`, `utils/browser-manager.js:57`: `http.get('http://localhost:PORT/json/version')`. On Windows + Node 22 `localhost` resolves to `::1`, Chrome with `--remote-debugging-port` listens on 127.0.0.1 only: `ECONNREFUSED ::1`, "Could not get Chrome WebSocket endpoint after multiple retries" while Chrome is alive.

## Changes

### Phase 1. DOM observer during an action (main)

New module `utils/dom-observer.js`:

- Browser side (injected via `frame.evaluate`): installs a `MutationObserver` on `document.documentElement`, `childList + subtree + characterData`, state in `window.__ctDomWatch__[token]`. Timestamps relative to start (`performance.now()`).
- On added element: keep only top-most added nodes of a batch (skip a node whose ancestor was added in the same window). Skip `script/style/svg/link/meta/noscript/template`, empty text. Text is read a bit later (next animation frame + 50 ms re-read, plus characterData updates under a recorded node), because React often adds an empty wrapper first and fills it next tick.
- Recorded per event: `t` (ms from start), `kind` appeared/removed/textChanged, text (visible `innerText`, up to 300 chars, newlines shown as " / "), tag, short class (first 2-3 classes, hash-like classes kept but enter/exit classes always kept), role, aria-live, short path selector, `position` (fixed/absolute of the node or nearest positioned ancestor), z-index.
- Removal: on `removedNodes`, if a removed node is or contains a recorded node, emit `removed` for it with the text captured earlier (the node is already detached, so we must not read it at removal time).
- Noise filter:
  - same text appeared twice in a row: one line with `x2`;
  - bulk insert: more than 8 appeared nodes under one container within 150 ms (dropdown with options, list re-render) collapse into one line `+N elements in ul.menu (role=listbox), first: "..."` - the options are in the APOM delta anyway;
  - hard cap 200 events per window, then `... (N more)`.
- "Looks like a notification" flag on an appeared node when any is true: it was removed within the window; it (or a positioned ancestor) is `position: fixed`, or `absolute` with z-index >= 10 above content; class matches `enter|exit|appear|notif|toast|snack|message|alert`.

Node side:

- `startDomObserver(page, ctx)` installs in the active frame `ctx` and, if it differs, in the top page as well (toasts usually render in the top document even when the form is in an iframe). Returns a handle.
- `collectDomEvents(handle, observeMs, startedAt)`: waits until `startedAt + observeMs`, reads and removes the observer from each frame, merges events by time. If the frame was destroyed (navigation, iframe removed) the error is caught and the result says `page navigated during observation, events partial`.
- Format appended to the tool result:

```
** DOM EVENTS (3000ms) **
+887ms appeared [div.item-enter, no role, fixed] "Ошибка валидации / Бюджет Рекламодателя обязательно к заполнению"
+3420ms removed [div.item-exit] "Ошибка валидации / ..."
Looks like a notification: "Ошибка валидации / Бюджет Рекламодателя обязательно к заполнению" (appeared +887ms, gone +3420ms)
```

  No events: `** DOM EVENTS (3000ms) ** none`.

New params on `click`, `type`, `selectOption`, `smartFindElement` (in `action`):

- `observeDom?: boolean`. Default: `true` on `click` when `autoAnalyzeAfter` is set, otherwise `false`.
- `observeMs?: number`: window length, default 3000, max 10000. Counted from the start of the action, independent of `waitAfter` and network wait. If the action itself took longer than `observeMs`, no extra wait.

Order in `click`: install observer -> pre APOM snapshot -> click -> APOM delta -> wait for the rest of the window -> DOM EVENTS. The tool timeout (`click.timeout`, default 30 s) stays as is; `observeMs` is capped so it never eats it all.

### Phase 2. `watchDom` tool (manual mode)

`watchDom({action: "start" | "stop" | "read", filter?: string, frame?: "active" | "top" | "all"})`

- `start`: installs the same observer without a time limit (ring buffer 500 events). Repeated start restarts it.
- `read`: returns the log since start (or since the last read with `since: "last"`), without stopping; `filter` is a case-insensitive substring or `/regex/` on the text.
- `stop`: returns the log and removes the observer.
- After navigation the observer is gone: `read` says so instead of returning an empty log.
- For toasts not caused by a click: timer, network reply, Enter key.
- Registered in tool-definitions, tool-schemas, the ENABLED_TOOLS groups, README.

### Phase 3. Wider notification heuristics

In `detectPageAlerts` and `hints-generator.js`:

- New source `positioned`: visible element with `position: fixed` (or a child of a fixed container), z-index >= 10, text 10-300 chars, no interactive descendants except at most one button (close). Excluded: header/nav/footer, elements wider than 90% of the viewport and taller than 30% (sticky headers, cookie bars still count only if they have short text).
- Classes `*-enter*`, `*-appear*` (react-transition-group) on a visible element with text 10-300 chars.
- `hints-generator`: same rules reused (shared helper, no copy-paste between the two files if the injection order allows it; otherwise a small duplicated function with a comment).

### Phase 4. `analyzePage({diff: true})` for alerts and text

- `diff.alerts = { added: [...], removed: [...] }` by comparing alert texts with the previous analysis of the same URL. The full `alerts` list stays.
- Non-interactive text blocks: out of scope beyond alerts (would bloat the output; the DOM observer covers the case). Note in README.
- Run the analyzePage benchmark from CLAUDE.md (size must stay < 40 KB).

### Phase 5. Chrome attach over IPv6

- Both `browser-manager.js`: request `http://127.0.0.1:PORT/json/version`; if that fails with ECONNREFUSED, try `http://[::1]:PORT` (Chrome may listen only on ::1 when started with `--remote-debugging-address=::1`). Same for any `browserURL` passed to `puppeteer.connect`.
- The websocket URL returned by Chrome is used as is.

### Phase 6. `click.waitAfter`

Decision (2026-12-17): option A, implemented, default 0.

## Out of scope

- Shadow DOM inside closed shadow roots (observer does not see them).
- Cross-origin iframes other than the active frame.

## Verification

- `npm run build`.
- e2e script (scratch, like the previous e2e-*.mjs) with a local test page:
  1. button: after 800 ms a `div.x-enter` without role with text "Ошибка валидации" is appended to body, removed after 2500 ms. `click({autoAnalyzeAfter: true, waitAfter: 300})` returns DOM EVENTS with `appeared` and `removed` lines and a "Looks like a notification" line.
  2. same toast inside an iframe, `switchFrame` to it, click: toast is caught (in the iframe and when the iframe triggers a toast in the top page).
  3. click that changes nothing: DOM EVENTS `none`, click took at most `observeMs` + 300 ms longer than without observation.
  4. click that opens a dropdown with 50 options: DOM EVENTS has one summary line, not 50.
  5. `analyzePage()`, toast appears (fixed, hash class), `analyzePage({diff: true})`: toast in `diff.alerts.added`.
  6. `watchDom start` -> toast by `setTimeout` without click -> `watchDom read` shows it -> `stop`.
  7. navigation during the window: result says partial, click does not fail.
  8. `openBrowser` attaches when only 127.0.0.1 is listened on (Chrome with `--remote-debugging-port`), on Node 22 Windows.
- analyzePage benchmark (Google) within limits.
- README: new params, watchDom, tool count, ENABLED_TOOLS group.
- Live check on MTS DSP dev6: SAVE without budget shows the validation toast in DOM EVENTS.
