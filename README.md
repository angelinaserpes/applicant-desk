# Applicant desk

A recruiter dashboard for screening applicants and moving them from review to interview.

**[Open the live demo](https://applicant-desk-beta.vercel.app)** (no login needed, best on a laptop)

![Applicant table with stages, filters and a status menu on every row](docs/table.png)

## The design question

How quickly can a recruiter move from a full list to a decision?

- **Table first.** Experience, company, designation, location, CTC, tenure and reason for change sit in one row, so applicants can be compared without opening each profile.
- **Side panel for screening.** Clicking a name opens the details beside the list, with Shortlist, Hold, Schedule and Reject at the top. The recruiter keeps their place and can go straight to the next person.
- **Context for the numbers.** The panel shows where an applicant's CTC sits among the others, and how much of their experience is in their current job.
- **Board for the pipeline.** The same applicants grouped by stage, so it is easy to see where people are piling up.
- **Quiet styling.** Colour is kept mainly for status, so decisions stand out.

| Side panel | Board |
|---|---|
| ![Applicant details beside the list](docs/panel.png) | ![Applicants grouped by stage](docs/board.png) |

![Dark mode with an interview scheduled](docs/dark.png)

## What it does

- Shortlist, hold, schedule or reject, with undo
- Search, sort, and filter by experience or location
- Select several applicants and shortlist, hold or reject them together
- Save an interview date, time and format, with upcoming interviews in the sidebar
- Drag cards between stages on the board
- Add and edit applicants, or import rows from Excel, Google Sheets or a CSV file
- Dark mode and a phone layout
- With the side panel open: `1` to `4` to decide, up and down arrows to move, `Esc` to close

## Run it

There is nothing to install or build. Download the repo and open `index.html` in a browser.

| File | Contents |
|---|---|
| `index.html` | Layout, styles, sample applicants and browser storage |
| `app.js` | Table, side panel, board, scheduling and import |

It is plain HTML, CSS and JavaScript with no framework.

## About the data

The applicants and companies are made up. Changes are saved only in your own browser, and "Reset the demo" brings the samples back.

## Next steps

- Shared access, so a hiring team sees the same decisions
- Calendar invites for scheduled interviews
