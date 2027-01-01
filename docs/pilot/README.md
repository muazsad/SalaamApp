# Pilot kit

For trying the app with one real class, next to the paper book.

| For | Page | |
|---|---|---|
| Muaz | [setup.md](setup.md) | The school's own database, from nothing to the first admin and the first class. Also: print the records, close the app at once. |
| Muaz and the school | [what-is-missing.md](what-is-missing.md) | What has to be there first, in the browser and on phones |
| Teachers | [pages/teachers.html](pages/teachers.html) | One page to print |
| Parents | [pages/parents.html](pages/parents.html) | One page to print |
| Teacher and a second person | [pages/daily-sheet.html](pages/daily-sheet.html) | Two sides to print: the sheet for each class and day, and how to use it |
| Everyone in the office | [pages/back-to-paper.html](pages/back-to-paper.html) | One page to print: when something breaks |

## Fill in the gaps, and print

Nothing about the school is made up. What only the school knows is a gap with a line under it.

1. Copy the folder `pages` to your desktop, so that no name or phone number gets into this public repository.
2. Open a page in a text editor, and look for `class="gap"`. Write the name, number or address in place of the words in it. Or print the pages as they are, and fill the gaps in by hand.
3. Open it in a browser and print it, on US Letter or A4, in black and white. Turn off "Headers and footers", and leave the scale at 100%.

The words in **bold** are the ones on the buttons. `npm run check` fails when one of them is not in the app any more, so whoever changes a button changes the page too.

## The trial in short

1. One class. The **paper book stays the real record** until the school decides otherwise.
2. Every school day somebody compares the two, on the daily sheet.
3. After **10 clean days in a row** the school can decide to trust the app.
4. When something breaks, go back to the book at once, and say so.
