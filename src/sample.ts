import type { PublicDocument } from './schema'

/** A made-up ward. No real names. */
export const sample: PublicDocument = {
  formatVersion: 1,
  ward: { name: 'Maple Hollow Ward', timeZone: 'America/Denver', language: 'en' },
  labels: { openingPrayer: 'Invocation', closingPrayer: 'Benediction' },
  display: {
    officers: ['presiding', 'conducting', 'chorister', 'accompanist'],
    hymns: 'numberAndTitle',
    emptyPrayer: 'By Invitation',
    coverSubtitle: 'Sacrament Meeting',
    coverCaption: 'Evening in the hollow',
  },
  contacts: [
    {
      label: 'Bishopric',
      unit: '1234567',
      orgId: '00000000-0000-4000-8000-000000000001',
      note: 'Contact the executive secretary for appointments.',
    },
    { label: 'Elders Quorum', unit: '1234567', orgId: '00000000-0000-4000-8000-000000000002' },
    { label: 'Relief Society', unit: '1234567', orgId: '00000000-0000-4000-8000-000000000003' },
    { label: 'Stake Young Women', unit: '7654321', orgId: '00000000-0000-4000-8000-000000000004' },
  ],
  missionaries: [
    { name: 'Elder Jonah Reyes', mission: 'Peru Lima North Mission', details: 'Home in March' },
    { name: 'Sister Amelia Frost', mission: 'Japan Sapporo Mission' },
  ],
  images: [
    {
      id: 'cover1',
      // A plain green gradient, 64 by 32.
      data: 'data:image/webp;base64,UklGRkgAAABXRUJQVlA4IDwAAADQAwCdASpAACAAPtFYpEuoJSOhsAgBABoJZwDSNCHXYLeyp++VLGgA/idrcsKEzkkBg7+2KWqC7N6AAAA=',
    },
  ],
  weeks: [
    {
      date: '2027-01-17',
      type: 'regular',
      officers: {
        presiding: 'Bishop Daniel Hartwell',
        conducting: 'Brother Owen Pruitt',
        chorister: 'Sister Lena Marsh',
        accompanist: 'Brother Theo Vance',
      },
      items: [
        { id: 'openingHymn', kind: 'hymn', role: 'opening', number: 2, title: 'The Spirit of God' },
        { id: 'openingPrayer', kind: 'prayer', role: 'opening', name: 'Sister Clara Whitlock' },
        { id: 'business', kind: 'section', name: 'business' },
        { id: 'sacramentHymn', kind: 'hymn', role: 'sacrament', number: 193, title: 'I Stand All Amazed' },
        { id: 'sacrament', kind: 'section', name: 'sacrament' },
        { id: 'youthSpeaker', kind: 'speaker', youth: true, name: 'Miles Anders' },
        { id: 'speaker1', kind: 'speaker', name: 'Sister Joanna Reyes', topic: 'Finding peace in small things' },
        { id: 'musicalNumber', kind: 'musicalNumber', performers: 'Ward Choir', title: 'Come, Come, Ye Saints' },
        { id: 'k3f', kind: 'custom', label: 'Narrator', text: 'Brother Elias Moreno' },
        { id: 'speaker2', kind: 'speaker', name: 'Brother Samuel Okoro', topic: 'Serving those nearby' },
        { id: 'closingHymn', kind: 'hymn', role: 'closing', number: 152, title: 'God Be with You Till We Meet Again' },
        { id: 'closingPrayer', kind: 'prayer', role: 'closing' },
      ],
      sections: [
        {
          id: 'events',
          heading: 'Events This Week',
          announcements: [
            { id: 'a1', text: '**Youth activity** Wednesday at 7:00 p.m. in the gym.\nBring a board game.', until: '2027-01-20' },
            { id: 'a2', text: '**Temple night** Friday at 6:30 p.m. Meet in the foyer.', until: '2027-01-22' },
          ],
        },
        {
          id: 'dates',
          heading: 'Save the Dates',
          announcements: [
            { id: 'a3', text: '**Ward potluck** Saturday, February 6 at 5:30 p.m.\n\n[Sign up](https://example.com/potluck) or ask in the foyer.', until: '2027-02-06' },
            { id: 'a4', text: 'The building is cleaned every Saturday at 9:00 a.m.' },
          ],
        },
      ],
      theme: {
        preset: 'classic',
        fonts: 'garamond',
        accent: '#2F5447',
        divider: 'flourish',
        rows: 'dots',
        coverShape: 'banner',
        announcements: 'sections',
        cover: 'cover1',
      },
    },
  ],
}
