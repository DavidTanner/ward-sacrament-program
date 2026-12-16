import { renderProgram } from './render'
import { sample } from './sample'

// shortcut: always the sample, until the routes and the public page (todo 13 and 14) choose what to show.
const [week] = sample.weeks
if (week) document.querySelector('#app')?.replaceChildren(await renderProgram(sample, week))
