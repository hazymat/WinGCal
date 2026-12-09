import { sendToShell } from './bridge'
import { parseWhen, startOfDay } from './lib/dates'

export type Calendar = { key: string; account: string; name: string; colour: string; shown: boolean; inSwitcher?: boolean; notify?: boolean; primary?: boolean; readOnly?: boolean }
export type CalendarEvent = { id: string; calendarKey: string; title: string; start: string; end: string; allDay: boolean; location?: string; description?: string; meetUrl?: string; recurring?: boolean; colour?: string; declined?: boolean }
export type Placed = CalendarEvent & { startAt: Date; endAt: Date; colourShown: string }
export type TaskList = { key: string; account: string; name: string; shown: boolean }
export type TaskItem = { id: string; listKey: string; title: string; notes: string; due: string; completed: boolean; completedAt: string; position: string; parent: string }
export type ViewMode = 'auto' | 'month' | 'week' | 'agenda' | 'split'

// Small per-PC choices the page remembers itself; everything else comes from the shell
export function readSetting(name: string, fallback: string) { try { return localStorage.getItem('wingcal.' + name) ?? fallback } catch { return fallback } }
export function writeSetting(name: string, value: string) { try { localStorage.setItem('wingcal.' + name, value) } catch { } }

export const app = $state({
  window: { glass: false, clear: false, frameless: true, maximised: false, pinned: false },
  accounts: [] as { email: string; lastSync: string; error?: string }[],
  calendars: [] as Calendar[],
  events: [] as CalendarEvent[],
  syncing: false, offline: false, sampleData: false,
  updateReady: '',
  tasks: { enabled: false, lists: [] as TaskList[], items: [] as TaskItem[] },
})
export const ui = $state({
  skin: readSetting('skin', 'auto'), accent: readSetting('accent', ''), glassTransparency: Number(readSetting('glassTransparency', '-1')), glassTintHue: Number(readSetting('glassTintHue', '0')), lookVersion: 0, readingDay: null as Date | null, // Agenda: the day on the reading line, which the strip's month heading follows
  windowTint: Number(readSetting('windowTint', '6')), panelTint: Number(readSetting('panelTint', '42')), panelGrain: Number(readSetting('panelGrain', '0')), eventTint: Number(readSetting('eventTint', '0')), glassThickness: Number(readSetting('glassThickness', '40')), frostColour: Number(readSetting('frostColour', '40')), confirmDelete: null as string[] | null, // events waiting on the glass Delete dialog
 frostRects: [] as { left: number; top: number; width: number; height: number }[], wallpaper: null as null | { image: string; monitor: { x: number; y: number; width: number; height: number }; origin: { x: number; y: number }; frost: number }, // clear glass: tint of the see-through window and of the frosted panels
  view: readSetting('view', 'auto') as ViewMode,
  focus: startOfDay(new Date()), // the day the view is built around
  today: startOfDay(new Date()), // moves on at midnight
  selectedEvent: null as null | { event: Placed; left: number; top: number },
  picked: [] as string[], // events Ctrl- or Shift-clicked, for the selection bar
  pickedDays: null as null | { from: Date; to: Date; timed?: boolean }, // days held or dragged across (any view), for the bar's New event; timed: hours dragged in Week, from and to exact times
  nextDismissed: [] as string[], // Next event capsules let go with × (event id + start)
  switcherOpen: false,
  hint: '' as string,
  tasksOpen: readSetting('tasksOpen', '1') === '1', // the side column, when the window is wide enough
  tip: null as null | { title: string; text: string },
})

export const calendarByKey = (key: string) => app.calendars.find(calendar => calendar.key === key)

// Events of shown calendars as dates, in start order (all-day first on a day). Calendar order (Settings › Calendars) decides among all-day events and events starting together
export function placedEvents(): Placed[] {
  const shown = new Map(app.calendars.filter(calendar => calendar.shown).map(calendar => [calendar.key, calendar]))
  const rank = new Map(app.calendars.map((calendar, index) => [calendar.key, index]))
  return app.events.filter(event => shown.has(event.calendarKey) && !event.declined)
    .map(event => Object.assign({}, event, { startAt: parseWhen(event.start), endAt: parseWhen(event.end), colourShown: event.colour || shown.get(event.calendarKey)!.colour }))
    .sort((first, second) => (first.allDay && second.allDay ? rank.get(first.calendarKey)! - rank.get(second.calendarKey)! : 0) || first.startAt.getTime() - second.startAt.getTime() || Number(second.allDay) - Number(first.allDay) || rank.get(first.calendarKey)! - rank.get(second.calendarKey)! || (second.endAt.getTime() - second.startAt.getTime()) - (first.endAt.getTime() - first.startAt.getTime()))
}

// Events touching one day (all-day ends are exclusive)
export function eventsOn(events: Placed[], day: Date) {
  const dayStart = startOfDay(day).getTime(), dayEnd = dayStart + 86_400_000
  return events.filter(event => event.startAt.getTime() < dayEnd && (event.endAt.getTime() > dayStart || (event.endAt.getTime() === event.startAt.getTime() && event.startAt.getTime() >= dayStart)))
}

export function toggleCalendar(key: string) {
  const calendar = calendarByKey(key); if (!calendar) return
  calendar.shown = !calendar.shown
  sendToShell({ type: 'showCalendar', key, shown: calendar.shown })
}

export function hint(text: string) { ui.hint = text; const shownText = text; setTimeout(() => { if (ui.hint === shownText) ui.hint = '' }, 2600) }

// Today moves on at midnight (or on waking from sleep) without a restart; a view left on today moves with it
setInterval(() => { const now = startOfDay(new Date()); if (now.getTime() === ui.today.getTime()) return; if (ui.focus.getTime() === ui.today.getTime()) ui.focus = now; ui.today = now }, 30_000)
