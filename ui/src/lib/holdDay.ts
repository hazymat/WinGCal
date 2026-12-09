import { tick } from 'svelte'
import { isWarping } from './warp'
// Events arriving after launch (or from a sync) add days above the one being read: keep that day exactly where it is on screen while the list redraws
export function holdReadingDay(list: HTMLElement | undefined, readingLine: number) {
  if (!list || isWarping(list)) return
  const line = list.scrollTop + readingLine, section = Array.from(list.querySelectorAll<HTMLElement>('[data-day]')).find(candidate => candidate.offsetTop + candidate.offsetHeight > line)
  if (!section) return
  const key = section.dataset.day!, offset = list.scrollTop - section.offsetTop
  tick().then(() => { const now = list.querySelector<HTMLElement>(`[data-day="${key}"]`); if (now) list.scrollTop = now.offsetTop + offset })
}
