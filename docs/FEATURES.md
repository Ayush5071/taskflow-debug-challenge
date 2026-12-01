# TaskFlow Features

TaskFlow is a compact team project and task management SaaS: React + Vite + Tailwind on
the front end, Express + Mongoose on the back end, MongoDB for storage, JWT for auth.

## Accounts and sessions
- Register with name, email and password (bcrypt-hashed, min 8 chars).
- Log in with email and password. Errors never reveal whether the email exists.
- The session token is stored in `localStorage` (`taskflow.token`) and restored on reload.
  Any `401` from the API ends the local session and shows "Your session has ended".
- **Sign out** signs the user out on all devices (server-side token revocation).
- **Change password** (Profile page) revokes all other sessions; the current tab gets a new token.

## Profile
- Edit name, job title, bio and avatar colour. Email is read-only.

## Projects
- Create projects with a name, a short **key** (e.g. `WEB`), a description and a colour.
  The creator becomes the project's first **admin**.
- The project list shows only projects you belong to, with your role, members and progress.
- Admins can rename, re-describe or delete a project (Settings tab; deleting removes its
  tasks and history).

## Membership
- Admins add existing users by email as `member` or `admin`, change roles and remove members.
- A project always keeps at least one admin.
- When a member is removed, their unfinished tasks in that project become unassigned.
  Completed tasks keep their assignee for history.

## Roles and permissions

| Action | Admin | Member | Non-member |
|---|:-:|:-:|:-:|
| View project, members, tasks, dashboard, activity | ✔ | ✔ | 404 |
| Create tasks | ✔ | ✔ | 404 |
| Edit tasks (any field, incl. status and assignee) | ✔ | ✔ | 404 |
| Delete tasks | ✔ | 403 | 404 |
| Edit project settings / delete project | ✔ | 403 | 404 |
| Add / remove members, change roles | ✔ | 403 | 404 |

Permissions are enforced **on the server**. The UI hides admin-only controls only as a convenience.

## Tasks
- Fields: title, description, status (To do → In progress → In review → Done), priority
  (Low, Medium, High, Urgent), assignee (a project member or unassigned), due date, labels.
- Quick status change from the list; full edit in a modal.
- **Optimistic concurrency:** each task has a `version`. Edits send the version the user
  loaded. If someone else saved first, the user sees "This task was changed by someone
  else" and must reload. No silent overwrites.
- Overdue due dates are highlighted.

## Filtering, search, sorting and pagination
- Filter by status, priority and assignee (anyone / me / unassigned / a member) and
  search title or description. Filters combine (AND).
- Sort by newest, oldest, due date, recently updated or title.
- Server-side pagination (10 per page) with Previous/Next and page numbers. Every task
  appears exactly once across pages.

## Dashboard (per project)
- KPI cards: total, completed (with completion %), open, overdue (past due, not done),
  due this week.
- 7-day completion trend (UTC days, oldest to newest).
- Open work per assignee, tasks by status and by priority.

## Activity history
- A per-project feed of project, member and task events, newest first, paginated.
- Each entry shows **who** did it, **what** changed (field: from → to), and when.
- The task title is kept even after the task is deleted.

## My tasks
- All tasks assigned to you across projects you currently belong to, filterable by
  Open / Completed / All, linking back to each project.

## UI quality
- Responsive layout (table on desktop, cards on mobile; collapsible navigation).
- Clear loading, error (with retry) and empty states throughout.
- Accessible labels on form controls and dialogs; keyboard `Esc` closes dialogs.

## Security baseline
- bcrypt password hashing, JWT (HS256) with expiry and server-side revocation.
- Server-side authorization on every project resource; non-members receive `404`.
- Whitelisted, validated input; regex search input is escaped; JSON body size limit.
- Helmet security headers, restricted CORS, generic error messages without stack traces.
