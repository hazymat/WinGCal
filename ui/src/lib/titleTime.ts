// Times typed in an event title ("10am Meet Stuart", "Lunch at 12:30", "9.30 - 3.20", "0900h->1500", "9am for 1.5hrs", "10pm until late").
// Only offered, never applied by itself: the event window underlines the words and asks. Bare numbers ("1", "12") are not times; "at 12" and "@12" are.
export type TitleTime = { from: number; to: number; text: string; start: number | null; end: number | null } // minutes from the start day's midnight (end can pass 1440 into the next day)
type Clock = { hours: number; minutes: number; meridiem: 'am' | 'pm' | null; twentyFour: boolean; kind: 'strong' | 'colon' | 'dot' | 'four' | 'bare' }

const time = String.raw`(?:noon|midday|midnight|\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?m\.?|\d{1,2}[:.]\d{2}|\d{4}\s*h(?:rs)?|\d{4}|\d{1,2}\s*o'?clock|\d{1,2})`
const joiner = String.raw`\s*(?:->|-+>?|–|—|→|>|to\b|till\b|til\b|'til\b|until\b|thru\b|through\b)\s*`
const length = String.raw`\s+for\s+(?:an?\s+hour\s+and\s+a\s+half|half\s+an?\s+hour|an?\s+hour|\d+(?:\.\d+)?\s*(?:hours?|hrs?|h|minutes?|mins?|m)(?:\s*\d+\s*(?:minutes?|mins?|m)?)?)`
const pattern = new RegExp(String.raw`(?<![\w@:.])(?:(at|@|from|starting\s+at)\s*)?(${time})(?![\w:]|\.\d)(?:(${joiner})(late|${time})(?![\w:]|\.\d)|(${length})(?!\w)|(\s+onwards))?|(?<![\w@])(until|till|til)\s+(${time})(?![\w:]|\.\d)`, 'gi')

function readClock(text: string): Clock | null {
  const word = text.toLowerCase().replace(/\s+/g, '')
  if (word === 'noon' || word === 'midday') return { hours: 12, minutes: 0, meridiem: null, twentyFour: true, kind: 'strong' }
  if (word === 'midnight') return { hours: 24, minutes: 0, meridiem: null, twentyFour: true, kind: 'strong' }
  const parts = word.match(/^(\d{1,2})(?:([:.])(\d{2}))?([ap])?\.?m?\.?(o'?clock)?$/) ?? word.match(/^(\d{2})()(\d{2})(h(?:rs)?)?$/)
  if (!parts) return null
  const hours = Number(parts[1]), minutes = Number(parts[3] || 0), meridiem = parts[4] === 'a' ? 'am' : parts[4] === 'p' ? 'pm' : null
  if (minutes > 59 || (meridiem ? hours < 1 || hours > 12 : hours > 23)) return null
  const fourDigits = parts[2] === '' && !!parts[3]
  const kind = meridiem || parts[5] || (fourDigits && parts[4]) ? 'strong' : parts[2] === ':' ? 'colon' : parts[2] === '.' ? 'dot' : fourDigits ? 'four' : 'bare'
  return { hours, minutes, meridiem, twentyFour: hours > 12 || /^0\d/.test(word), kind }
}
const withMeridiem = (clock: Clock, meridiem: 'am' | 'pm') => (clock.hours % 12 + (meridiem === 'pm' ? 12 : 0)) * 60 + clock.minutes
// A start with no am/pm: 1 to 6 reads as afternoon, 7 to 12 as morning (or noon), unless written 24-hour (13:00, 09:00, 0900)
function startMinutes(clock: Clock, end: Clock | null) {
  if (clock.meridiem) return withMeridiem(clock, clock.meridiem)
  if (clock.twentyFour) return clock.hours % 24 * 60 + clock.minutes
  if (end?.meridiem) { const same = withMeridiem(clock, end.meridiem), endAt = withMeridiem(end, end.meridiem); return same < endAt || end.meridiem === 'am' ? same : withMeridiem(clock, 'am') }
  return withMeridiem(clock, clock.hours >= 1 && clock.hours <= 6 ? 'pm' : clock.hours === 12 ? 'pm' : 'am')
}
// An end is the first reading after the start, running into the next day if it has to (10pm-2 ends at 2am)
function endMinutes(clock: Clock, start: number) {
  const readings = clock.meridiem ? [withMeridiem(clock, clock.meridiem)] : clock.twentyFour ? [clock.hours * 60 + clock.minutes] : [withMeridiem(clock, 'am'), withMeridiem(clock, 'pm')]
  const sameDay = readings.find(reading => reading > start)
  return sameDay ?? readings[0] + 1440
}
function lengthMinutes(text: string) {
  const words = text.toLowerCase().replace(/^\s*for\s+/, '').trim()
  if (/hour\s+and\s+a\s+half/.test(words)) return 90
  if (/^half/.test(words)) return 30
  if (/^an?\s+hour/.test(words)) return 60
  const parts = words.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)(?:\s*(\d+))?/)
  if (!parts) return 0
  return Math.round(/^m/.test(parts[2]) ? Number(parts[1]) : Number(parts[1]) * 60 + Number(parts[3] || 0))
}
// "Until late": midnight, or 1am for something starting after 9pm
const lateFor = (start: number) => start > 21 * 60 ? 1500 : 1440

export function findTitleTime(title: string): TitleTime | null {
  pattern.lastIndex = 0
  for (let found = pattern.exec(title); found; found = pattern.exec(title)) {
    const [whole, anchor, startText, , endText, lengthText, onwards, endWord, endOnlyText] = found
    const from = found.index, to = from + whole.length
    const atStart = !title.slice(0, from).trim(), atEnd = !title.slice(to).replace(/[\s.,;:!?)]+$/, '')
    if (endWord) { // "until 5pm": only the end
      const end = readClock(endOnlyText)
      if (end && (end.kind !== 'bare' || atEnd)) return { from, to, text: whole, start: null, end: endMinutes(end, end.meridiem || end.twentyFour ? -1 : 7 * 60 + 59) }
      continue
    }
    const startClock = readClock(startText), endClock = endText && !/^late$/i.test(endText) ? readClock(endText) : null
    if (!startClock || (endText && !/^late$/i.test(endText) && !endClock)) continue
    const firm = (clock: Clock | null) => !!clock && (clock.kind === 'strong' || clock.kind === 'colon')
    const paired = !!endText || !!lengthText
    // Plain "10" or "2026" alone are not times; at the very start or end of the title "9.30" or "10-12" are; "at"/"@" makes anything a time
    const accepted = !!anchor || firm(startClock) || firm(endClock) || ((atStart || atEnd) && (startClock.kind === 'dot' || paired))
    if (!accepted) continue
    const start = startMinutes(startClock, endClock)
    const end = endClock ? endMinutes(endClock, start) : endText ? lateFor(start) : lengthText ? start + lengthMinutes(lengthText) : null
    if (end !== null && end <= start) continue
    return { from, to, text: whole, start, end: onwards ? null : end }
  }
  return null
}

// The title with the time taken out, tidied ("Meet Stuart at 10am, at School" -> "Meet Stuart, at School")
export function withoutTime(title: string, found: TitleTime) {
  return (title.slice(0, found.from) + ' ' + title.slice(found.to)).replace(/\s{2,}/g, ' ').replace(/\s+([,;.!?])/g, '$1').replace(/([,;])\s*[,;]/g, '$1').replace(/^[\s,;:\-–—]+|[\s,;:\-–—]+$/g, '')
}
