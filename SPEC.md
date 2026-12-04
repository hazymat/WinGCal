# WinGCal: specification

Source of truth for WinGCal. Propose changes here rather than silently diverging.

## What it is

A Google Calendar widget for the Windows desktop. One small glass window shows your calendars like a paper calendar, sits on the desktop (still there after Win+D), and goes back to the right place, size and scale whenever a monitor is plugged in or unplugged. It reads and writes Google Calendar for one or more Google accounts.

Same family as WinSqueeze and WinTapeRecorder: C# .NET 8 WPF shell hosting WebView2, a Svelte front end, Velopack updates from GitHub releases, the same Settings window layout and the same Appearance options (skin, colour, scale, glass, window).

## Principles

1. **A widget first.** It lives on the desktop and stays out of the way. Everything you do daily is in the window; set-up lives in Settings.
2. **Never lose a place.** Each monitor setup has its own position, size and scale.
3. **Your data is yours.** Full JSON export of everything Google holds for each event. Nothing leaves the PC except calls to Google (and the update check to GitHub).
4. **Layout follows the window.** Any size, from a narrow strip to full screen; the calendar picks the layout that fits.

## Window

### Pin

A pin button near the top right of the title strip (the WinSqueeze pin glyph; upright and lit in the accent when on).

| | Pinned | Unpinned (first install) |
|---|---|---|
| Move and resize | Locked | Drag the title strip, resize from the edges |
| Win+D (Show desktop) | Stays showing, with the desktop icons | Minimises with everything else |
| Z-order | Sits on the desktop, under other windows | Normal window |
| Taskbar and Alt+Tab | Hidden | Shown |

**Settings › Window › Pinned to the desktop** is one slider: far left = pinned, stays behind other windows; 1 to 30 = pinned, and a click brings it to the front until that many seconds after you click away; far right = not pinned (a normal window). The line under it says what the current position does. The pin button pins it in the last pinned position (far left until changed). Win+D still leaves a pinned widget showing, and it stays locked in place.

To move a pinned widget: unpin, move or resize, pin again. Hovering the title strip of a pinned widget shows a quiet lock hint the first time someone tries to drag it ("Unpin to move").

Implementation: pinned sets the window's owner to the desktop (`Progman`), adds `WS_EX_TOOLWINDOW`, and keeps it at the bottom of the z-order (`HWND_BOTTOM` on activation). A fallback watches for Show desktop (foreground becomes `WorkerW`/`Progman`) and re-shows the window without activating it if Windows hid it anyway. The window stays top-level so the acrylic glass keeps working.

### Tray

As WinSqueeze. Settings › Window › Start and tray:

- **Show an icon in the system tray** (on by default). Left-click shows or hides the widget. The menu opens with a small shaded row showing just the version number, then has Show/Hide, Refresh from Google, Pinned to the desktop, Skin, Check for updates, Settings and Quit.
- The icon is bold line art drawn at the tray's own size (read from the taskbar's scaling) with no background, like Windows' own battery and network icons: a calendar leaf that is the whole square slot, edge to edge on whole pixels (Windows gives an app's tray icon a square, so this is as tall as it can be), in an outline as thin as Windows' own battery icon (elegant, never chunky: Mat 19 Nov), with a thin rule a pixel short of a quarter of the way down and today's date in semibold as big as fits under it. It is white on a dark taskbar and near-black on a light one, and redraws when the taskbar's colour or scaling changes and at midnight.
- **Tray dots** (the same rules, colours and timing as WinSwitch, so the apps read alike). One dot at the icon's top right, with a clear ring cut round it:
  - **Amber (#E0912F), flashing** (900 ms on, 500 ms off): an event from a Notify calendar is inside its lead time, the same moment the countdown capsule appears. It goes the moment the event starts, or when the event is dismissed, moved, deleted or its calendar is hidden: a dot never outlives what it stands for. Left-click brings up the countdown capsule (even with the pop-out turned off, and in Do not disturb, because it was asked for).
  - **Blue (#4CC2FF)**: an update is downloaded. It flashes until seen (the card or the menu), then stays solid until the update is installed. Left-click shows the update card with "Update WinGCal now"; once seen, the click shows the card and shows or hides the calendar as usual.
  - Amber wins when both apply. A click on a dot whose explanation is already on screen shows or hides the calendar.
  - The menu has the matching rows straight under the version, bold, with the same dot, flashing while the menu is open: "Update WinGCal to x.y.z" and "In 12 min: <event>". The hover text starts with them: "🟠 In 12 min: <event>", "🔵 Update ready: x.y.z".
  - The card is WinGCal's own (dark glass, bottom right above the clock, edge in the dot's colour, fades after 5 s unless the pointer is on it), never a Windows notification. Its dot is a lamp that breathes like WinSqueeze's hi-fi update lamp (1.6 s a breath), in the dot's colour, never green. When an update finishes downloading with the calendar hidden, this card shows instead of a balloon (not in Do not disturb or full screen).
  - Wording is always "Update WinGCal", never "Restart".
  - Settings › Window › Start and tray: **Blue dot when an update is ready**, **Amber dot before an event** (both on by default).
- **Start hidden in the tray** (off by default).
- **Close (X) keeps WinGCal running in the tray** (off by default, so Close and Alt+F4 quit). The first time, a tip says where it went.
- With the icon off (as WinSqueeze): no balloons, and the window is never hidden. The two options become "…to the taskbar" and minimise instead; a pinned widget has no taskbar button, so it starts showing and Close quits. Launching WinGCal again always brings it forward.

Hiding to the tray works when pinned too: the widget hides, and Show desktop doesn't bring it back until it's shown again.

### Monitor setups

A **monitor setup** is the set of monitors connected, identified the way Windows identifies them: each monitor's EDID manufacturer and product codes plus its EDID serial (from `QueryDisplayConfig` / `DisplayConfigGetDeviceInfo` and the registry; never the port or instance, which change between boots and docks; identical serial-less monitors are numbered left to right), sorted, so the same monitors give the same setup whichever order they come up in. The laptop screen alone is one setup; laptop plus the desk monitor is another.

Per setup WinGCal remembers: which monitor the widget is on (by that monitor's id), its position relative to that monitor's top-left corner, its size, maximised or not, and the app's **Scale** (Settings › Appearance, or Ctrl+mouse wheel over the calendar in 5% steps, 75–150%; event windows follow it). All in physical pixels, so a different Windows scaling on another monitor doesn't move it.

- When the displays change (plug, unplug, dock, resolution or Windows scaling change), WinGCal waits for Windows to settle (about 1.5 s), identifies the setup, and moves, resizes and rescales the widget to what that setup had last time.
- A setup it hasn't seen starts from the nearest one it has on a monitor that is connected now; if none, it keeps the size and goes top right of the main screen. Never another monitor's position.
- Moving, resizing or changing Scale saves to the current setup straight away.
- Settings › Window lists remembered setups by their monitors' names ("Built-in display + DELL U2720Q"), the current one marked, each with Forget.

### Frameless and glass

As WinSqueeze: frameless by default (drag from the title strip, resize from the edges when unpinned), Windows 11 acrylic glass behind a tinted page, transparency and tint sliders, glass kept when another app is in front.

### Clear glass

On by default for the glass skins (Settings › Appearance › Glass › Clear window). The window itself is see-through, with only a faint tint (Window tint slider, default 6%) and a thin glint around its edge. The title strip, the calendar and the tasks column each sit on their own frosted panel (Panel frost slider, default 42%), so they read as separate things on the desktop. Windows blurs a whole window or nothing, so each panel has a hidden backing window behind it carrying the acrylic blur; the backings follow the window as it moves, resizes, hides and shows. Popovers (event card, quick switcher, tasks overlay, hints) sit over the calendar itself, where blur can't reach, so they are near-solid. Turning Clear window off returns to one acrylic sheet with the transparency slider.

Clear glass sliders: **Window tint** (the see-through window), **Panel tint** (how dark the panels are), **Panel frost** (how strong the blur behind the panels is, 0 to 100%; 0 leaves the panels clear), **Frost grain** (extra noise over the panels, none by default), **Frost colour** (how much colour the frost keeps from the desktop behind, 40% by default, 0 = grey; the wallpaper frost only) and **Glass thickness** (40% by default: the desktop behind a panel is magnified a little, and each edge catches a thin bright line of the colours just beyond it, 1 to 2.5 px). **Tint colour** colours both the window tint and the panel tint (no colour = neutral grey). Windows' own frost has one fixed strength and ignores window transparency, so the page draws the frost itself: the shell sends the wallpaper of the window's monitor (as Windows places it: fill, fit, stretch, tile, centre, span; half size, sent again only when the wallpaper or monitor changes) and where the window sits, and the page blurs it behind each panel by the Panel frost amount. When another app's window is behind (an unpinned calendar moved over it), the panels switch to Windows' own frost instead, which blurs what is really there (fixed strength, no thickness edge), and back to the wallpaper frost once only the desktop is behind; checked as the window moves and every 0.7 s. Event windows do the same, switching to plain acrylic. If the wallpaper can't be read, the backing windows' Windows frost is used instead (on or off only). The backing frost always shares the widget's owner and follows it in the z-order, so other windows or a click on the desktop never bring it in front of the calendar. **Event tint** (Appearance › Colour, none by default, up to 60%) tints each event's panel in Agenda and Split with its calendar's colour.

### Title strip

Left: month and year of what's shown (click: back to today; left out rather than cut to a stub when the strip is too crowded), previous and next arrows, and an accent "Today" pill while you're away from today (the mini month has the same pill). Right: view switcher (Month, Week, Agenda, Month and days; by default the window size picks the view, which shows lit with a small accent dot; clicking a view keeps it, clicking the kept view again goes back to following the size), skin picker (a dropdown of the skins, each name shown in its own skin's colours and lettering), calendar switcher, refresh, Settings, pin, and (unpinned only) minimise and close. The strip hides its quieter buttons as the window narrows; the pin and the calendar switcher always stay. Under 560 px wide the view switcher and skin picker move into a ⋯ menu (which always lists every view); under 440 px the menu takes the rest too.

Nothing in the window selects as text or can be dragged: a desktop widget must not change by an accidental drag. Data only changes through a second deliberate step (open the card, then edit).

## Calendar views

The layout follows the window's size (CSS breakpoints in device-independent pixels, after Scale):

- **Agenda** (narrow, under ~420 px wide): a list of days, today first, each event a row with its calendar's colour bar, time and title. It never runs out: scrolling near the end adds more weeks (as far as events are synced, Settings › Sync), and the mini month above turns its page to follow the day at the top of the list. The mouse wheel over the mini month turns a month per notch, and the list glides to that month. A page turn scrolls the whole sheet like one continuous run of weeks (shared weeks lined up), with weight: it overshoots a touch and settles, and a further turn mid-glide carries on from where it has got to. Days with nothing on (Settings › General › Empty days in Agenda): hidden (default), a blank row each, or grouped, each run of them in a month as one blank row ("Sun 20 to Thu 31"). Today, the selected day and a clicked day always have their own row.
- **Split** (short and wide, about 1.6 to 3.2 times as wide as tall, under ~560 px high): a month on the left where each day shows its shape: a faint 7am to 11pm line with each timed event drawn at its time and length in its colour, and all-day events as ribbons along the bottom that run on across a multi-day event's days, and a scrolling list of days on the right (Today, Tomorrow, then dates). Clicking a day scrolls the list to it; scrolling the list moves the selected day with it; the mouse wheel over the month turns its pages. The list is a narrow compact column (the month takes up to two thirds of the width): one line per event in small text, timed events showing only their start time, quiet days left out except today and the selected day, so a 420 px high window shows at least five events and a day with several events lays them out in two columns once the list is wide enough. Each event sits on its own glass panel. As in Agenda, the selected day sits a quarter of the way down with the days before it faded above, and days drift in from below. A handle between the halves resizes them (remembered; double-click returns to automatic). A resize never changes the selected day. While today is out of sight, a Today pill (pointing up or down) floats over the top of the list, as in Agenda.
- **Week** (medium, or very wide and short): seven day columns with all-day events on top and a time grid below, scrolled to the working day, a red now-line on today. A sideways wheel turns a page: the old week slides slowly out as the new one slides in beside it (0.9 s, no fade). Dragging down a day (on into the next days to run across them) picks those hours in quarter hours, and pressing and holding an hour picks an hour from there; the bar then offers New event, which opens with those times. In the all-day row, drag or hold picks days.
- **Month** (large): a traditional six-week grid; each day shows as many events as fit, then "+3 more". Today has a steady accent ring with a glint sweeping across every few seconds (Week's today column too). A click on a day marks it softly (a light wash and outline, never like today). Dragging across days, or pressing and holding (or right-clicking) one, picks them for the bar's New event, as in Agenda's and Month and days' month. Weekends shaded slightly. Multi-day events are a thread rather than a block in Month and Week: the name over a thin line in the calendar's colour, a dot where it starts and a dot where it ends (Month and days: a thin 2 px ribbon).
- **Mini month** (a corner of Week and Agenda when there's room): click a day to go there.

### Event windows

Clicking an event opens it in its own glass window straight away (no hover card): the details are the form, ready to edit (title, calendar, all day, start and end date and time, place with a Map link, video call link, notes). Save (Enter or Ctrl+S) sends only what changed and closes the window; Cancel (Esc) closes it, straight away when nothing changed, otherwise asking "Save your changes?" with Save as the default (Enter saves and closes, Esc goes back). Each bottom button shows its key (Del, Esc, Enter); Del outside a text box asks to delete, with Delete focused. With Clear glass the whole window is one frosted panel over the wallpaper, with the same tint, grain and Glass thickness as the calendar; no heading, just minimise and close. Esc closes Settings. The window opens next to the click on the same monitor, keeps its glass when in the background, and long titles wrap; it follows changes made elsewhere unless it has unsaved edits. Delete asks inside the window, with "This event" or "All events in the series" for repeats. "Open in Google" (under the notes) for guests, reminders and the rest. Read-only calendars show the same window without Save or Delete. Double-click an empty spot of a day for a New event window (all day on that day; in Week, an hour from the clicked time) with a calendar picker and Add event. The calendar for a new event (or for several changed at once) is a glass drop-down with each calendar's colour dot, offering only the calendars picked in Settings › Calendars (all writable ones if none are); the account shows only with more than one. Arrows move, Enter picks, Esc closes just the list. A new event starts in the default calendar chosen in Settings › Calendars › New events (or the first offered one).

The windows are glass like the calendar (acrylic for the glass skins, solid for Paper, Technical and Wall calendar), frameless with their own minimise and close, movable anywhere and resizable. Open as many as you like (one per event; opening it again brings it forward). They share one taskbar button, so right-click › Close all windows closes them together; the calendar itself keeps no taskbar button. Windows message boxes are never used outside Settings: the selection bar's Delete asks in a glass dialog in the calendar (with the series choice), and its Edit… opens a glass "Change N events" window.

**Times typed in the title.** A time written in the title (only the title, never the place or notes) is underlined as you type, and a small balloon just above it offers it: "Set start 10:00", "Set end 17:00" or "Set 10:00 – 12:00". Nothing changes until it's clicked or Tab is pressed (the balloon never takes the focus, and Enter still saves the event as typed). Once set, All day is unticked, the balloon offers "✕ Remove from title" (Tab again) and Reset (back to the times before); editing the underlined words moves the times with them, and deleting them puts the old times back. Changing the times by hand ends the link. Read: "10am …" or "9.30 …" at the start or end, "at 12" / "@12" anywhere, am/pm or 10:30 anywhere, ranges ("10-12", "10:00 till 12", "9.30 - 3.20", "0900h->1500", "11-2pm", "from 10 to 12"), lengths ("9am for 1.5hrs", "for an hour", "for 90 mins"), "until 5", "8pm onwards" and "10pm until late" (to midnight, or 1am after 9pm). A plain number ("1", "12") or year is never a time; with no am/pm, 1 to 6 reads as afternoon and an end is the first reading after the start (overnight if it has to be).

Press and hold an event (or Ctrl+click or Shift+click) to start picking several; while some are picked, a click adds or removes one. A floating rounded bar near the bottom (over the calendar, never pushing it up) shows "N events selected" with Edit… (a glass "Change N events" window: tick Date, Starts at, Ends at, Place or Calendar; each event keeps its own time and length where it makes sense; only ticked fields change; moving calendars stays within the account, never for repeats), Copy (titles and times as text), Delete (a glass dialog listing them; for repeats, only these occurrences or the whole series) and ×. Esc or × ends picking.

**Birthdays:** in every view, an event titled "<name>'s birthday" (or bday), or a contacts birthday titled with just the name, shows as a cake and the person's first name and initials ("🎂 Ingrid G"; "Mum's birthday" is "🎂 Mum"). Any other title with birthday in it ("Birthday meal") keeps its words with the cake in front. The event window keeps the full title.

**Next event:** a countdown capsule to the next timed event from the calendars ticked under Notify (Settings › Calendars; none by default, so no capsule). It looks nothing like an event: a bright pill only as wide as its words, centred, with a dark dial holding the time to go ("37 min", seconds in the last 100, hours beyond 99 minutes, then "GO") and a ring that runs down over the lead time, beside the event's name and start time. It shows from the chosen lead time (5 minutes to a day before, 1 hour by default) until ten minutes after the event starts; in the last five minutes it pulses and glows. A click opens the event, the round video button (events with a video call) opens the call in the browser, and × dismisses it until the next event. Colour (amber by default, or the calendar's, the accent, or one chosen) and Boldness (tinted to full colour) are under Settings › Calendars › Next event. In Agenda and Month and days it floats over the top of the list, on the faded days (the Today pill moves below it); in Month and Week it sits centred above the view.

**Next event, pop-out and sounds:** WinGCal's own, never Windows notifications. At three moments (when the lead time is reached, five minutes before, and at start time) the same capsule drops in as a small always-on-top window at the top centre of the calendar's monitor, over whatever is in front, without taking the keyboard: 20 seconds each time (60 at start time, and for as long as the pointer is on it), then it slides away. Same dial, name, join button and ×; × there or in the calendar lets the event go in both. A sound plays at the same moments, made by WinGCal itself (no sound files): two soft rising notes as it appears, three brighter ones at start time, as Chime, Marimba or Bell. Settings › Calendars › Next event: Pop out over other windows (on), Sound (Chime; None turns it off, Play tries it) and Volume (60%). An event already under way when WinGCal starts isn't announced.

**Today** holds a steady accent wash (no pulse); in Agenda and Split, each time today comes into view a line chases once round its border, then the ring fades as a glint sweeps across today's panel. It plays again only after today has left the view and come back.

**Strip light** (Settings › Appearance › Colour, slider 0–100%, default 50%, 0 = off): in Agenda and Month and days a soft, slightly warm daylight glow (broad and feathered, screen-blended so it reads as light rather than metal), fixed in space, sweeps across each of today's and upcoming events as it scrolls past; today's events catch a brighter, glossier reflection. Past days get a tungsten warm-up instead: once the past fills most of the view (a past day on the reading line and today in the bottom quarter or below), they flicker and glow warm after 0.7 s, with a warm pool of light over the past days only. Each event reflects it as if set at its own slight angle, like the hand-set panes of an old sash window: the light jumps and slides differently from one event to the next (the events themselves stay flat).

**Moving events (drag and drop).** Press and hold an event (Settings › View › Hold to pick up, 350 ms by default) and it lifts with a little wiggle, together with any other picked events, as a stack that follows the pointer. The day under the pointer is outlined; in Week's hours a dashed box shows the new time (quarter hours). In Agenda every empty day opens up as a dashed box to drop into, while the day under the pointer stays exactly where it is and the days above and below move apart around it (and close up the same way after the drop) and the day under the pointer gets a "Move here" slot; holding near the top or bottom scrolls. Dropping moves each carried event by the same days (and minutes in Week), keeping its length; dropping where it started leaves them picked, and letting go without having moved the pointer always puts them back where they were, whatever moved underneath. Esc cancels, and also clears any focus ring left on the held event.

**New events from Agenda's month.** A click on a day only goes to it. Dragging across days, or press and hold (or right-click) on one, picks them: the highlight stretches across each week they cover and the bar at the bottom offers New event (Enter) and Cancel (Esc). New event opens the event window as an all-day event over the picked days. A press anywhere outside the picked days (other than the bar) only lets them go, like Esc: it doesn't go to or pick the day pressed.

**The bar's keys.** Every bar shows its keys and always has Cancel (Esc). Picked events: Edit (E), Copy (Ctrl+C), Delete (Del), Cancel (Esc).

**Undo.** Every change WinGCal makes to an event (moving, editing, adding, deleting, changing several at once, moving to another calendar) is recorded. Straight after, a bar says what happened ("Moved “Team stand-up” to Thu 12 Nov") with Undo (Ctrl+Z) and a doughnut counting down 8 s until it goes (hovering holds it); after an undo it offers Redo (Ctrl+Y). Ctrl+Z (newest change still in effect) and Ctrl+Y or Ctrl+Shift+Z (most recently undone) work at any time in the calendar. Settings › History lists the last 1,000 changes, newest first, kept across restarts (history.json in the data folder), each with Undo or Redo, in any order. A deleted event comes back as itself (Google keeps it, marked cancelled); if Google won't, it's added again from its saved fields and later history follows its new ID.

Week starts on the Windows setting (Monday in the UK). Times follow Windows' 12/24-hour setting.

### Calendar switcher (quick)

A button in the title strip showing coloured dots for the calendars on view. It opens a glass popover: calendars grouped by account, a tick and colour dot each, click to show or hide. Changes apply immediately and are the same choice as Settings › Calendars.

Settings › Calendars lists every calendar with two ticks: Show (the same choice as the switcher) and In switcher. The switcher lists only the calendars ticked In switcher (all of them by default), so rarely changed calendars stay out of it; a calendar left out keeps whatever Show it has. Up and down arrows on each row set the calendars' order within their account: the order of the switcher and the dots at the top, and which events come first on a day (all-day events, and events starting at the same time).

## Google accounts and sync

- **Accounts:** sign in with Google in the browser (OAuth 2.0 for installed apps: system browser, loopback redirect, PKCE). Scope `https://www.googleapis.com/auth/calendar` (read and write). Any number of accounts. Refresh tokens are stored encrypted with Windows DPAPI (current user) in the data folder.
- **Calendars:** each account's calendar list (own, shared, subscribed, holidays, birthdays). Settings › Calendars ticks which show; colours follow Google's, with an optional override per calendar.
- **Sync range:** by default from 2 months ago to 12 months ahead. Back: a number of months, or from a date, or everything. Ahead: 1 to 10 years (a limit, so endless repeating events stop somewhere). Recurring events are fetched expanded (`singleEvents=true`) for display.
- **First event:** Settings › Sync shows each calendar's first ever event (date, time and title) so you can choose how far back to go. Found with one request per calendar (`orderBy=startTime`, `singleEvents=true`, from 1900, one result).
- **Refresh:** every 5 minutes, on resume from sleep, when the network returns, and with the refresh button. Cached on disk so the widget opens instantly offline; an offline note shows in the title strip.
- **Writing:** create, edit (title, time, all-day, calendar, location, description, reminders, repeat) and delete. Editing a repeating event asks: this event, this and following, or all.

## Export (Settings › Export)

Exports every event of every calendar of every account (or chosen ones) to one JSON file, for backup. Not limited to the sync range: the export fetches everything (`singleEvents=false`, so repeating events keep their rules, plus their changed and cancelled instances; all event types).

The file keeps Google's own event resource for each event untouched (so every field Google has is there: reminders and their methods, recurrence rules, attendees, conference data, attachments, colours, extended properties, HTML descriptions, time zones, created and updated times, iCal UID…) and wraps it with where it came from:

```json
{
  "format": "wingcal-export", "version": 1, "exportedAt": "2026-11-10T19:30:00Z", "app": "WinGCal 0.1.12",
  "accounts": [{
    "email": "someone@gmail.com",
    "calendars": [{
      "id": "…", "summary": "…", "timeZone": "Europe/London", "accessRole": "owner", "primary": true,
      "backgroundColor": "#9fe1e7", "defaultReminders": [{ "method": "popup", "minutes": 10 }], "notificationSettings": { … },
      "calendarListEntry": { …Google's whole calendarList resource… },
      "events": [{ …Google's whole event resource… }]
    }]
  }]
}
```

## Settings window

Same layout as WinSqueeze (left sidebar of pages grouped under small headings, white cards, tinted callouts, expanders):

- **Calendar:** Accounts (sign in, sign out, last sync); Calendars (tick, colour); Sync (range back and ahead, first event per calendar, refresh interval); Tasks (turn on, allow per account, lists to show); Export.
- **Look:** Appearance (Skin, Colour, Size › Scale, Glass, Window); Calendar view (week start, 12/24 h, which views Auto may use, show declined events, show weekends, time grid hours).
- **App:** Window (pin, start with Windows, monitor setups); General; About (version, updates channel, versions list, privacy, about the developer).

## Skins

- **Glass** (Auto, Dark, Light): frosted, the same tokens as WinSqueeze. The only skins the Glass setting applies to.
- **Paper:** a lined writing pad: very faint blue rules that events sit on, a faint red line under the title strip and each week, headings, weekday names and day numbers handwritten (Caveat), today (and the selected day in Split) circled in pen; event text in Inter, kept small (10px in Month) beside the handwriting. Circles are drawn by hand in one stroke: off-centre, never round, the end overshooting the start, and seeded by the date so every day's circle is a little different. All-day and multi-day events are their name written in the calendar's colour, after a hand-drawn star (a birthday has its cake instead), with a wavering pen line under it: a one-day event has just the line; a multi-day event's line runs across its days with an arrowhead at each end (pointing back on its first day, forward on its last).
- **Technical:** graphite with a faint blueprint grid, JetBrains Mono, amber highlight, square corners and dots.
- **Wall calendar:** textured parchment with a spiral binding along the top, Fraunces for headings and day numbers, Newsreader for text, Sundays in red, today circled.

Paper, Technical and Wall calendar are solid. Fonts are bundled (fontsource), so nothing is fetched at run time. Each skin is tokens plus a few shape touches in `ui/src/skins.css`.

## Tasks

Google Tasks beside the calendar, off by default (Settings › Tasks). Turning it on asks each account for task access separately (incremental consent), so calendar-only users never see a tasks permission.

- Every list of every allowed account; Settings › Tasks picks which show. Lists group under their account when there's more than one.
- A column on the right when the window is at least 760 px wide (the title strip's Tasks button shows or hides it); narrower, the button opens it as a panel over the calendar.
- Each list: tasks in Google's order with subtasks indented, a round tick box, a due chip (red when late), delete on hover, "Add a task", and a collapsed "Completed (n)" (the last 30 days).
- Synced with the calendars (same refresh). If Google takes access back, the account drops out of Tasks.

## Updates, crash log, data

As WinTapeRecorder: Velopack, every push to main is a dev pre-release, stable promoted by hand (`stable_version`). Data in `%LOCALAPPDATA%\WinGCal-data` (settings.json, tokens, cache, logs\crash.log); `portable.txt` beside the exe keeps it next to the exe.

## Google Cloud client

The OAuth client (Desktop app) is created in the developer's Google Cloud project. Its id and secret are not in the repo: CI writes them in at build time from the repository secrets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; local builds read `google-client.json` from the data folder. Google treats a desktop client's secret as not secret, but keeping it out of the repo stops copies of the app using our quota.

The consent screen must be **In production** (an unverified app shows Google's warning but works; in Testing, sign-ins expire after 7 days). Verification for the calendar scope comes later.

## Build phases

1. **Shell and glass calendar** with sample events: window, frameless, glass, pin, monitor setups, Settings with Appearance and Window, Month/Week/Agenda layouts, calendar switcher. Updates and CI.
2. **Google:** accounts, calendar list, sync and cache, Settings › Calendars and Sync, first event.
3. **Editing:** event card, create, edit, delete, repeating events.
4. **Export.**
5. **More skins** and per-skin options.
6. **Tasks.**
