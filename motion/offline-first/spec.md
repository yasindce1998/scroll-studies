## Concept

"Offline First" is a full-screen portfolio hero for a fictional mobile app developer, Riley Ames. A phone sits in the centre running a small notes app. Cut the signal (airplane mode) and it keeps working: every note you write queues in a visible outbox with a pending badge and a retry counter. Turn the signal back on and the queue drains one change at a time, each sent change pulsing out as a ring and leaving the list. If the same note was edited on another device, a conflict sheet asks for a last-write or merge choice. The point: offline is a normal state the app is built for, and you can watch it happen.

## Look

| Token | Value | Used for |
|---|---|---|
| cream | #fffaf3 | Page background, phone-free areas |
| paper | #ffffff | Cards, notes, inputs, phone screen tint (#fffdf9) |
| ink | #1e2a3b | Headings, body text, phone frame (#1e2a3b to #172130) |
| muted | #5a6779 | Taglines, status lines, labels |
| sky | #5cb8ff | Online track, syncing dot, halo rings, cloud glow |
| sky-deep | #1b6fbf | Sync button, primary sheet action, focus ring |
| sky-soft | #dff2ff | Online badge, synced chip, sending chip |
| sky-ink | #135a9a | Text on sky surfaces |
| sun | #ff8a4c | Offline track, pending dot, hint dot, offline sun glow |
| sun-deep | #d9561c | "First" in the title, add button, conflict badge and dot |
| sun-soft | #ffe6d6 | Pending chip, queue count, offline badge |
| sun-ink | #a64311 | Text on sun surfaces |
| line | #1e2a3b1f | Hairline card and input borders |

Background: a vertical sky gradient from #d4efff to #eefaff, plus a radial sky glow top right (#c4e9ff) and a radial peach glow bottom left (#ffdcc2) on cream. A 5% multiply grain overlay covers the page.

Fonts (self-hosted, no network): Fredoka 500 and 600 for the logo, h1, card titles and app title, with ui-rounded as fallback. Nunito variable (200 to 1000) for body, chips and the phone UI, with ui-rounded and system-ui as fallback. The "How this page was made" pill uses ui-monospace at 12px.

Radii: cards 24px, phone frame 52px, phone screen 42px, note rows 16px, inputs and buttons 14 to 16px, chips and badges fully rounded.

## Layout

Desktop (900px and wider):

- Top left: logo "Riley Ames" with a sky-to-sun half-and-half dot, Fredoka 22px, 64px from the left and 22px from the top.
- Top right: a white pill reading "Mobile App Developer", 13px Nunito 600, with a hairline border.
- Left, vertically centred, 26vw wide up to 340px: the h1 "Offline" over "First" (in sun-deep), Fredoka 600 at clamp(48px, 5.4vw, 84px), line height 0.98. Tagline "Keep writing after the signal drops." below in 17 to 21px Nunito 600, muted. A hint line with a sun dot: "Flip airplane mode · type a note · press Enter".
- Centre: the stage. The phone is 300 by 620 px, centred at 53% across and 51% down, scaled by `--s` (at most 1.08, and fitted to 90% of the viewport height).
- Right, vertically centred, 22vw wide (250 to 300px): two stacked cards. "Connection" holds the airplane switch and the Sync now button. "Outbox" lists queued changes, with a count badge and "Synced N" on the right.
- Bottom left: white "How this page was made →" pill, 20px from the left and bottom.

Mobile and narrow (below 900px wide, at least 520px tall): logo at top left, role pill at top right (hidden below 600px). Title block at 56px from the top with the h1 at clamp(34px, 9.4vw, 54px). The stage sits between the title and the dock; its top and bottom are measured from the DOM each time the layout runs, and the phone scale is `min((width − 40) / 340, (bottom − top) / 650)`, clamped to 0.3 to 1. The dock is a two-column card grid at the bottom (switch and Sync side by side, status full width), then an outbox strip that scrolls sideways. Under 640px tall the outbox empty message is hidden.

Landscape phones (under 520px tall): three short columns. Title at the left (36px h1), phone in the centre with scale `(height − 56) / 640` clamped to 0.5 to 0.8, and the Connection and Outbox cards stacked at the right with a 48px top offset.

## The phone

- Frame: 300 by 620, radius 52, 10px bezel with a diagonal gradient from #3a4960 through #1e2a3b to #172130, a 1.5px inner white hairline, and a soft drop shadow. Two side buttons are drawn with pseudo-elements.
- Its transform follows the pointer: `translate3d(px × 14px, py × 10px, 0) rotateX(py × −6deg) rotateY(px × 9deg)`, where px and py are exponentially smoothed toward the pointer position in −1…1 at rate 5 with `1 − e^(−dt × 5)`, and dt is capped at 0.05 s. The pointer values reset to 0 when the pointer leaves the document.
- Status bar: "9:41" clock, a 88 by 26 dark island, signal bars (four 3px bars, 4px to 10.4px tall) and a battery. In airplane mode the bars drop to 30% opacity and a small airplane glyph appears.
- App header: "Notes" in Fredoka 28px, with a badge on the right that reads All synced, N waiting, Offline · N waiting, Syncing N, or Needs a choice. Badge colour follows the state (sky when synced, sun when pending or offline, sun-deep when there is a conflict).
- Offline banner: a peach strip with "Offline. N changes will sync once signal returns." It opens with a 0.45s grid-row transition and is hidden when online.
- Compose: an input (46px tall, radius 15px, maxlength 60, placeholder "Write a note…") and a 46px sun-deep "+" button. Enter or the button adds the note. An empty submit shakes the input for 0.42s.
- Notes list: rows with a 3px left accent in the state colour (sun for pending, sky for syncing, sun-deep for conflict, pale sky for synced), 16px radius, and a chip on the right that reads synced, queued, retry N, sending or conflict. Clicking a note text edits it; the hint "Editing · Enter saves · Esc cancels" appears above the list. Rows enter with a 0.6s fade and rise from −10px.

Seed notes: "Pack charger and passport", "Trip plan: Lisbon, 3 nights" (server copy: "Trip plan: Lisbon, 4 nights"), and "Ask Mira about the sync spec".

## Outbox and sync

Each change is a job with kind (new or edit), text, base text and retry count. Jobs go one at a time: the first queued job is sent, taking 520 ms, and then completes. While offline, a retry tick runs every 2400 ms: each queued job gets +1 retry and the chip reads "retry N". Sync now nudges the button (0.42s side-to-side) and triggers a pump, or a retry tick while offline. A completed job fades and slides right out over 360 ms, and a sky ring pulses from the phone centre (0.9s, scale 0.8 to 1.9, fading out).

Conflicts: when an edit job is sent and the server copy of the note has changed since the job's base, the job becomes a conflict and a sheet covers the phone (sheet spring 0.55s, rising 40px, over a 24% ink scrim with 3px blur). Its two versions read "This phone · 9:43" and "Laptop · 9:42". The buttons are "Merge both" (the primary button, focused on open) and "Last write wins". Merge keeps the server text and appends the local change if the local text starts with the base text; otherwise it writes "server · local". Last write wins keeps the phone version.

Counters: `data-queued` is the number of jobs not yet done, `data-synced` the number completed, `data-retries` the total retry ticks, `data-online` is "true" or "false" and `data-sync` is idle, syncing or conflict. The status line is aria-live polite.

## Interaction

- Opening: at 350 ms the page becomes ready. The phone rig rises 48px and scales in over 1.2s (opacity 0.9s). The intro fades in after 0.15s, the side cards after 0.3s, and the pill after 4s.
- Airplane switch: a 52 by 30 track in sky, switching to sun. The 24px knob slides 22px with a spring `cubic-bezier(0.34, 1.56, 0.64, 1)` over 0.5s. The sub-label reads "Signal on" or "Signal off · queueing". The phone sun glow shifts from warm to deeper peach and the halo rings turn sun.
- Sync now: a 46px sky-deep button with a rotating-arrow icon.
- Halo: three concentric rings (420, 540 and 660 px) and two dots, spinning in 70 s.
- Clouds: two white clouds drift 46px and back over 22 s and 28 s.
- Easing throughout: `cubic-bezier(0.22, 1, 0.36, 1)`, plus the spring above for knobs and pops.

## Reduced motion and errors

With `prefers-reduced-motion: reduce` the page is ready at once. All CSS transitions and animations are set to 0 s (clouds, halo, pill and the ping ring stop entirely), the pointer tilt is off (the phone stays flat), and sends complete instantly with no delay. Jobs still queue, retry, sync and conflict exactly as in the default mode. There are no network requests and no external assets, so there is no loading failure to handle.

## Acceptance checklist

- No console errors, no requests outside 127.0.0.1, no sideways scroll at 1440 by 900.
- Layout at 320 by 568, 390 by 844, 768 by 1024, 1440 by 900 and 844 by 390: the title, logo, switch, sync button and pill stay inside the viewport, and the title never overlaps the dock. The phone never overlaps the title or dock at these sizes (checked by measuring the boxes).
- Airplane mode on, then two notes: `data-online="false"`, `data-queued="2"`, two outbox jobs with pending chips. Airplane mode off: the queue drains to `data-queued="0"` and `data-synced="2"`.
- A queued job shows retry chips while offline.
- Enter in the input adds a note, clears the input, and syncs it when online.
- Editing a note that changed on the server opens the conflict sheet. Merge produces "Trip plan: Lisbon, 4 nights + flights". Last write wins keeps "Trip plan: Lisbon, 3 nights + flights".
- Sync now flushes the outbox. Pointer left and right tilts the phone in that direction (data-tilt-x crosses ±0.3).
- Reduced motion: ready immediately, no tilt, no cloud or halo animation, and the queue still works.
- Passes the test suite on chromium, firefox and webkit.
