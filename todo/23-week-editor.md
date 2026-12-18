# Try the week editor with a real ward

Needs: nothing. **Owner**
Read: [editing.md](../docs/editing.md#editing-on-the-program)

The editor at `/<ward>/edit` loads the Program file and saves with autosave. Tests use fake Google calls, so check it with a real ward:

- On a laptop, fill in a whole week: officers, hymns, prayers, speakers, and an added speaker (`speaker3`). Move and remove an item. Reload: everything is still there.
- Do the same on a phone, and once with only a keyboard.
- Chorister: the usual name, another name, "Nobody this week", "Use the usual name".
- Add, edit and remove an announcement and a section.
- Change weeks, then use Back: the week and `?date=` follow. Print a week: no "Add …" prompts.
- Publish a week: the public page shows it, and an edit after that shows "Changed since published" and stays off the public page. Change a contact and the accent color in Settings: the public page shows them without publishing.
- In Settings, upload a large phone photo as the cover, from a phone and from a laptop, and a building map as the extra page. The Images tab holds each in a few cells, near 100 KB. The public page shows both, on a phone, a laptop and printed.
- In Settings, use a Media Library picture by link as the cover, with its page and credit, then publish: the public page shows it and its credit, which opens the picture's page. Printed, the credit shows without its address.
- Undo and Redo, with the buttons, with Ctrl/Cmd+Z outside a box, and on a phone: an edit, an added, moved and removed item, and an announcement. Ctrl/Cmd+Z while typing in a box undoes only the typing. In a second tab, change a name, then undo the same name in the first: it asks which to keep.
- Two people, or two tabs, on the same week: a change in one shows in the other within a minute, also after returning to a hidden tab. An entry open or being typed in the other is left as it is, and saving it asks or combines as usual. Publishing in one shows "Published" in the other.
- Week type: make a planned regular Sunday a fast Sunday, then a ward conference, then "No meeting" with a reason in your own words. Names already entered stay, empty rows go, and one Undo puts each change back. In a second tab, fill in an empty speaker just before the first tab changes the type: the speaker stays.
- Conducting page, `/<ward>/bishopric`, on a laptop, a phone and with only a keyboard: add a sustaining with two people and callings, an ordination with an office, and an "Anything else". Move one, remove one, then Undo. Reload: everything is still there, and the Program and Public files are unchanged. In a second tab, change the chorister in the program editor without publishing: within a minute the conducting page shows the new name. Print it: portrait. Someone invited with "Program" only sees that the page is for the bishopric.
- Conduct, on a phone: someone who hasn't seen it conducts a sample meeting without help. On the Sunday it opens in Conduct; "Back to Prepare" and "Conduct" switch without signing in again. In a second tab, change a name and remove the current step: the step stays, marked "Updated" or "Removed". Lock the phone for over an hour: it shows "Not updated since" and never asks to sign in until Prepare.
- Script library, on a laptop, a phone and with only a keyboard: add a set with the name of who is conducting, give it a welcome, and add a ward hymn script. Prepare uses them, and with "Use the ward’s scripts where mine has none" off the hymns show no words. Type `{nmae}` in a script: it says so, and a title change elsewhere still saves. Remove the set, then Undo: the set and its scripts come back. Reload: everything is still there, in the Bishopric file's Scripts and Config tabs only. In Conduct, pass the first step, then change that script in a second tab: the words being read don't change. In Prepare, choose another set for the week and another script for one step: a second tab shows both within a minute.
- Without internet, on an iPhone and an Android phone: open the conducting page online until Prepare shows "Ready without internet", close the browser, turn on airplane mode, and open it again. Within a few seconds it shows the week, Conduct works, and an edit waits on the phone and saves after the connection is back. On a Wi-Fi network with no internet it opens after about 3 seconds. After a new release, the first online visit works and the next offline one still opens. "Remove from this device" deletes it: in airplane mode the page no longer opens.
- Statistics, on the conducting page, on a laptop, a phone and with only a keyboard: with a few past weeks filled in, each role lists who did it longest ago first, and typing part of a name finds it. Remove a name from statistics: it's gone, Settings lists it, and Put back brings it back after a reload. The program editor and the public page show no statistics.
- Publish about eight weeks ahead, so the Public file needs more than its 1,000 rows: the public page still loads.

Done when: all of these work, or new tasks exist for what doesn't.
