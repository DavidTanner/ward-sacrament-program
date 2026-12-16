import type { Announcement } from './entries'
import type { Section, Snapshot } from './schema'

/** One Sunday's announcements, ready to publish. The rules are in docs/announcements.md. */
export function chooseAnnouncements(announcements: Announcement[], sections: Section[], sunday: string): Snapshot['sections'] {
  const showing = announcements
    .filter(({ from, until }) => from <= sunday && (!until || sunday <= until))
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
  const ids = new Set(sections.map(section => section.id))

  // Only the listed fields are copied, because an entry also holds who changed it.
  return [
    { id: 'noSection', announcements: showing.filter(({ section }) => !ids.has(section)) },
    ...sections.map(({ id, heading }) => ({ id, heading, announcements: showing.filter(({ section }) => section === id) })),
  ]
    .filter(section => section.announcements.length > 0)
    .map(section => ({ ...section, announcements: section.announcements.map(({ id, text, until }) => ({ id, text, until })) }))
}

function sortKey({ from, until = '9999-12-31' }: Announcement): string {
  return until + from
}
