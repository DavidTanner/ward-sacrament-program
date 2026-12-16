// Plain dates are ISO strings such as 2026-12-20. Calculate them in UTC only, or they can shift a day.

export function todayIn(timeZone: string, now: Date): string {
  // Swedish dates are written as ISO dates.
  return new Intl.DateTimeFormat('sv-SE', { timeZone }).format(now)
}

/** The date itself if it is a Sunday, otherwise the next Sunday. */
export function toSunday(date: string): string {
  return addDays(date, (7 - new Date(date).getUTCDay()) % 7)
}

export function upcomingSunday(timeZone: string, now: Date): string {
  return toSunday(todayIn(timeZone, now))
}

export function formatDate(date: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date))
}

/** Such as "January 18 – 23, 2027". */
export function formatDates(first: string, last: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).formatRange(new Date(first), new Date(last))
}

export function addDays(date: string, days: number): string {
  const day = new Date(date)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}
