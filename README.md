# MyEdSpace — Secure Livestream Viewer

A login-gated YouTube livestream viewer that tracks key video interactions
(play / pause / seek). Built with **React + TypeScript + Vite**, tested with
**Vitest + React Testing Library**. No backend, no heavy dependencies.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # run the test suite (Vitest)
npm run typecheck  # tsc --noEmit
npm run build      # production build
```

You can point the player at any video with `?v=<youtubeId>` (e.g.
`/?v=M7lc1UVf-VE`), which also makes the error states easy to see
(`/?v=totallyinvalid`).

## Expected behaviour

| Step | Result |
| ---- | ------ |
| Logged out | Video not rendered; "Please log in" prompt + CTA shown |
| Click **Log in** | Embedded player becomes visible |
| Play / Pause / Seek | Each event captured and shown in the event log (and `console`) |
| Click **Log out** | Player unmounts; "Please log in" prompt returns |

All seven behaviours from the brief are covered, and verified both in jsdom tests
and in a real browser (cookie persistence, logout, and YouTube error handling).

## How it's structured

Each concern lives behind its own boundary so pieces can be tested, reused, and
swapped independently:

```
src/
  auth/
    AuthContext.tsx       # mock login state (isLoggedIn, login, logout, blueprintId)
    session.ts            # cookie-backed session (persist + expiry)
    fingerprint.ts        # browser "blueprint" → opaque session id
  analytics/
    AnalyticsContext.tsx  # single track() sink + in-memory event list
    types.ts              # VideoEvent shape
  player/
    youtube.ts            # typed IFrame-API wrapper + one-time script loader
    useYouTubePlayer.ts   # player lifecycle → play/pause/seek callbacks
    VideoPlayer.tsx       # wires player events to analytics
  components/
    VideoGate.tsx         # access-control boundary
    LoginToggle.tsx       # login button / avatar + logout dropdown
    BlueprintAvatar.tsx   # deterministic identicon from the session id
    EventLog.tsx          # renders captured events
  App.tsx                 # composes the providers
```

- **Access control** is a single boundary — `VideoGate`. Logged-out users never
  get `VideoPlayer` in their tree at all (we render a prompt + CTA instead of
  hiding it with CSS), so the embed is never even mounted without a session.
- **Mock auth with persistence** lives in `auth/`. Login is simulated via
  `AuthContext`, but persisted to a cookie (`session.ts`) so a returning user
  stays logged in across reloads. The session id is a `fingerprint.ts`
  "blueprint" hash of stable browser signals, shown as a circular identicon
  avatar; logout sits in a dropdown that closes on outside-click / Escape.
- **Analytics** funnels through one `track()` function. Events are kept in
  memory and mirrored to the console. Swapping in a real destination later is a
  one-line change in `AnalyticsContext` — nothing in the components moves.
- **The YouTube API is fully isolated** in `player/youtube.ts`. The rest of the
  app talks to a small typed surface, which is exactly what lets the tests mock
  it cleanly. Playback (volume, speed, fullscreen) uses YouTube's native
  controls.

## Session: persist, slide, and expire

`auth/session.ts` stores an expiry timestamp in a cookie (24h). On load the
session is restored if still valid, and an expired/stale cookie is ignored and
cleared. While logged in, `AuthContext` watches the expiry and:

- **refreshes** the cookie if it lapses *while the user is still on the page*
  (tab visible) — a sliding session for active viewers;
- **logs out** if it lapses while the tab is hidden (they've left);
- **re-validates** when returning to a backgrounded tab, since background timers
  get throttled.

## Side effects & async handling

- The IFrame API script loads **once**, behind a shared promise
  (`ensureYouTubeApi`) — repeated mounts don't re-inject it.
- `useYouTubePlayer` owns the whole player lifecycle: it creates the player on
  mount and, in cleanup, clears the poll interval and destroys the player. A
  `cancelled` flag guards against the async API resolving after unmount — which
  also makes it safe under React 18 StrictMode double-invocation.
- **Unavailable videos are handled.** `onError` is mapped to a friendly message
  (removed/private, embedding disabled, invalid ID…) shown in place of the
  embed, rather than leaving YouTube's raw error in the iframe.
- **Loading can't hang forever.** The IFrame API doesn't reliably fire `onError`
  for every bad ID (and a blocked script fires nothing at all), so a timeout
  fallback surfaces the unavailable message if the player neither readies nor
  errors within a few seconds. (Confirmed in a real browser: a malformed id
  shows the message via this fallback.)
- The 16:9 ratio is preserved by giving the aspect-ratio box to a **wrapper** and
  letting YouTube replace an inner node — because `new YT.Player(el)` *replaces*
  the element you hand it.

### Tracking play / pause / seek

Play and pause map from the player's `onStateChange`. **Seek is the interesting
one: the IFrame API exposes no seek event.** The hook polls `getCurrentTime()`
(every 300ms) and flags a seek when the observed position is further from where
playback *should* be than a threshold — where "should be" is the last position
plus the wall-clock time elapsed since, scaled by the current **playback rate**.

Using elapsed wall time (not a raw delta between samples) is what fixes the
tricky cases:

- **Pause → wait → resume** reports the correct position; a delayed/throttled
  poll or a paused tab no longer masquerades as a seek.
- **Seek while paused** fires no state change — only the poll catches it.
- **Seek while playing**: YouTube re-emits `PLAYING` for the resume; we detect
  the jump and suppress the spurious `play`, reporting it as `seek`.
- **Buffering** freezes the "expected" position so a stall can't look like a
  seek, and a buffer-driven `PLAYING` isn't logged as a fresh play.

The event log shows each event with an `m:ss` label (`seek 0:10 from 0:31`),
auto-scrolls to the newest event unless you've scrolled up to read history, and
caps its height (≈3 events on mobile, ≈5 on wide screens) with a styled
scrollbar.

## Testing

```bash
npm test
```

- `components/VideoGate.test.tsx` — **access control**: logged-out users get the
  prompt and **no** player; logging in reveals it; logging out (via the avatar
  menu) hides it again.
- `player/tracking.test.tsx` — **interaction tracking**: mocks the YouTube API
  boundary (no network/iframe), captures the `onStateChange` handler, and
  asserts play, pause, seek-while-paused, seek-while-playing, and the
  unavailable-video message.
- `player/loading-timeout.test.tsx` — the timeout fallback when the player never
  readies.
- `auth/persistence.test.tsx` / `auth/session-expiry.test.tsx` — cookie restore,
  ignore-expired, login-writes / logout-clears, and sliding-expiry vs. logout.
- `auth/fingerprint.test.ts`, `components/LoginToggle.test.tsx` — session id and
  the avatar/menu.

Mocking the API boundary is the bonus the brief asks for: tests drive realistic
player behaviour by hand and stay fast and deterministic.

## Tradeoffs & what I'd improve with more time

- **Client-side gating is UX, not security.** It keeps the embed out of the DOM,
  but anyone can flip a flag in devtools — or forge the session cookie, since
  it's client-set. In production the cookie would be `HttpOnly` + `Secure` and
  server-issued, and the playback URL would be short-lived and server-signed
  against it (e.g. signed HLS / a per-session token). The `AuthContext` surface
  is designed so that swap requires no component changes. The fingerprint id is
  likewise a demo stand-in for a server-issued user id (spoofable, not unique).
- **Seek detection is heuristic.** The wall-clock + playback-rate model handles
  the common cases above, but polling still can't be pixel-perfect: an extreme
  background-tab gap or unusual buffering could mis-fire. With more time I'd lean
  on `onStateChange` BUFFERING/PLAYING transitions more precisely and add a unit
  test around playback-rate.
- **Analytics is fire-and-forget and in-memory.** A production sink would batch,
  retry, and survive reloads — all behind the same `track()` seam.
- **Engagement chart (next).** With the data we already collect, a small
  hand-rolled SVG "most-played" area chart (timeline on X, watch/replay density
  on Y, accumulated from the existing 300ms poll) would be a natural addition —
  kept dependency-free to honour "avoid large libraries".
- **Config:** the video ID is a prop with a `?v=` override and a default; a real
  app would source it from the class/session being viewed.
