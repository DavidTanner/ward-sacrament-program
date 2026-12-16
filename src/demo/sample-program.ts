// The made-up ward as its Program file would hold it.
import type { ConfigEntry } from '../entries'
import type { Program } from '../draft'
import { addDays } from '../dates'
import { sample } from '../sample'

const saved = { v: 1, changedAt: '2027-01-12T17:00:00Z', changedBy: 'Sister Clara Whitlock' }

export function sampleProgram(): Program {
  const { formatVersion, ward, labels, display, contacts, missionaries, images, weeks } = sample
  const [week] = weeks
  if (!week) throw new Error('The sample has no week')
  const { date, type, items, officers, sections, theme } = week
  const config: ConfigEntry[] = [
    { ...saved, id: 'ward', formatVersion, ...ward },
    { ...saved, id: 'theme', ...theme },
    { ...saved, id: 'labels', labels },
    { ...saved, id: 'display', ...display },
    { ...saved, id: 'sections', sections: sections.map(({ id, heading }) => ({ id, heading })) },
    { ...saved, id: 'contacts', contacts },
    { ...saved, id: 'missionaries', missionaries },
    // The week has no entry for these two, so it shows the usual names.
    { ...saved, id: 'officers', chorister: officers.chorister, accompanist: officers.accompanist },
  ]
  return {
    Weeks: new Map([[date, [
      { ...saved, id: 'week', kind: 'week', type },
      { ...saved, id: 'presiding', kind: 'officer', name: officers.presiding ?? '' },
      { ...saved, id: 'conducting', kind: 'officer', name: officers.conducting ?? '' },
      ...items.map((item, index) => ({ ...saved, ...item, order: index + 1 })),
    ]]]),
    Config: new Map(config.map(entry => [entry.id, [entry]])),
    Announcements: new Map(sections.flatMap(({ id: section, announcements }) => announcements.map(announcement => [
      announcement.id,
      [{ ...saved, ...announcement, section, from: addDays(date, -7) }],
    ]))),
    images,
  }
}
