# Design

A free, open-source web app that lets any ward publish its weekly sacrament meeting program at `sacrament.fyi/<country>/<state>/<ward>`, the same path as the ward's page on local.churchofjesuschrist.org. Not an official Church site.

Read only the file your task links to. Work to do is in [todo/](../todo/README.md).

| File | Covers |
|---|---|
| [architecture.md](architecture.md) | Hosting, routes, security, dates, tooling |
| [storage.md](storage.md) | The three Google files, cell format, saving, conflicts, Public file |
| [program.md](program.md) | Weeks, program entries, labels, hymns, contacts, missionaries |
| [announcements.md](announcements.md) | Text format, dates, sections, styles |
| [templates.md](templates.md) | Templates, themes, print layouts, images, seasonal looks |
| [editing.md](editing.md) | Weekly flow, editing on the program, saving, undo, refresh, publishing, statistics, retention |
| [conducting.md](conducting.md) | The bishopric's page: blocks, script library, conduct mode, working without internet |
| [mockups/](mockups/README.md) | Pictures and pages of how each screen should look |
| [google.md](google.md) | Sign-in, permissions, inviting editors, ward setup |
| [open-questions.md](open-questions.md) | Undecided items and the default to use meanwhile |

**(proposed)** marks a detail the owner has not confirmed. Use it, but it is cheap to change.

## Rules that every change must keep

1. Free for every ward.
2. No server of our own. Static files only, no Node.js server, Worker or function.
3. Ward data lives only in Google Drive, in files owned by the app's own Google account and shared with each ward. This repo holds only the mapping from a ward's URL to its Public file.
4. Google enforces access. No login system, roles or passwords of our own.
5. Templates live only in this repo and never run scripts. Google stores only data and settings.
6. Only the `drive.file` Google permission.
