// The made-up ward's Bishopric file. The app ships no wording: these are one made-up ward's own words.
// It has no prayer script, so the prayers show only their names and the hymns' wording for this week introduces them.
import type { Bishopric } from '../conducting'
import type { Script } from '../entries'

const saved = { v: 1, changedAt: '2027-01-12T17:00:00Z', changedBy: 'Brother Owen Pruitt' }

const scripts: Omit<Script, 'v' | 'order'>[] = [
  { id: 's1', set: '', kind: 'welcome', title: 'Welcome', text: 'Welcome to sacrament meeting. {presiding} is presiding, and {conducting} is conducting.' },
  { id: 's2', set: 'owen', kind: 'welcome', title: 'Short welcome', text: 'Good morning, and welcome. {presiding} is presiding, and I am {conducting}.' },
  { id: 's3', set: '', kind: 'thankMusic', title: 'Thank the music', text: 'Thank you to {chorister} for leading the music and to {accompanist} for accompanying.' },
  { id: 's4', set: '', kind: 'hymn', title: 'Hymn', text: 'We’ll now sing hymn number {number}, {title}.' },
  { id: 's6', set: '', kind: 'releases', title: 'Release', text: 'The following have been released, and we thank them for their service:\n{people}\nThose who wish to thank them may show it by raising their hand.' },
  { id: 's7', set: '', kind: 'sustainings', title: 'Sustaining', text: 'We have called the following to serve. Please stand as your name is read:\n{people}\nThose in favor of sustaining them, please show it by raising your hand.\n[Pause]\nAny opposed, by the same sign.' },
  { id: 's8', set: '', kind: 'speaker', title: 'Speaker', text: 'We’ll now hear from {name}.' },
  { id: 's9', set: '', kind: 'musicalNumber', title: 'Musical number', text: 'We’ll now enjoy a musical number by {performers}.' },
  { id: 's10', set: '', kind: 'fastSunday', title: 'Fast Sunday', text: 'Today is fast Sunday. After the sacrament, the time is yours to share your testimonies.' },
]

export function sampleBishopric(): Bishopric {
  return {
    Weeks: new Map([['2027-01-17', [
      { ...saved, id: 'welcome', kind: 'welcome', order: 0.4 },
      { ...saved, id: 'thankMusic', kind: 'thankMusic', order: 0.7 },
      { ...saved, id: 'openingHymn', kind: 'itemScript', wording: 'We’ll begin by singing hymn number {number}, {title}, after which {openingPrayer} will offer the invocation.' },
      { ...saved, id: 'r1', kind: 'releases', order: 3.3, people: [{ name: 'Sister Ruth Calloway', calling: 'Primary teacher' }] },
      { ...saved, id: 'r2', kind: 'sustainings', order: 3.6, people: [
        { name: 'Sister Hannah Doyle', calling: 'Primary teacher' },
        { name: 'Brother Peter Lindqvist', calling: 'Sunday School president' },
      ] },
      { ...saved, id: 'closingHymn', kind: 'itemScript', wording: 'We thank {youthSpeaker}, {speaker1} and {speaker2} for their messages, and the {musicalNumber.performers} for {musicalNumber.title}.\nWe’ll close by singing hymn number {number}, {title}, after which {closingPrayer} will offer the benediction.' },
    ]]]),
    Scripts: new Map(scripts.map((script, index) => [script.id, [{ ...saved, ...script, order: index + 1 }]])),
    Config: new Map([['sets', [{ ...saved, id: 'sets', sets: [{ id: 'owen', name: 'Brother Owen Pruitt' }] }]]]),
  }
}
