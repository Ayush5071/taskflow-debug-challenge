# TaskFlow — Reported Issues (Competition Tickets)

These ten tickets were filed by QA, customers and a security review. Each one describes
**what goes wrong** (the symptom) and **what should happen instead**. Finding where and
why it goes wrong is your job. The tickets do not tell you which files are involved.

**Difficulty mix:** 4 very easy, 2 easy, 2 medium, 2 hard. Start with the very easy ones.
The harder tickets can have more than one cause, and you must find all of them.

General rules for every ticket:

- The behaviour described in [API.md](API.md), [DATABASE.md](DATABASE.md) and
  [FEATURES.md](FEATURES.md) is the contract. Fix the code so it honours the contract.
  Do not change the contract.
- Points are awarded per ticket **only when the whole ticket is resolved**. A partial fix
  earns 0 for that ticket.
- Breaking existing behaviour (core regression checks) costs points.
- `npm run evaluate` runs **public** checks that show each symptom. The official score
  uses a larger **hidden** set of checks that covers all the acceptance criteria below.

| # | Ticket | Points | Difficulty |
|---|---|---|---|
| 01 | Authentication and session handling | 5 | ⭐ very easy |
| 02 | Task creation and persistence | 5 | ⭐ very easy |
| 03 | Combined task filtering | 8 | ⭐ very easy |
| 04 | Project role-based access control | 10 | ⭐ very easy |
| 05 | Membership validation for task assignment | 10 | ⭐⭐ easy |
| 06 | Pagination consistency | 10 | ⭐⭐ easy |
| 07 | Dashboard analytics | 12 | ⭐⭐⭐ medium |
| 08 | Concurrent task updates | 12 | ⭐⭐⭐ medium |
| 09 | Activity history attribution | 13 | ⭐⭐⭐⭐ hard |
| 10 | Cross-project and cross-user data isolation | 15 | ⭐⭐⭐⭐ hard |
| | **Total** | **100** | |

**How to work on a ticket (suggested):**
1. Reproduce the symptom: in the browser, with `curl`/Postman, or by running `npm run evaluate -- --verbose`.
2. Follow the request: route → middleware → controller → service → model (see the project structure in the README).
3. Add `console.log` lines or use the debugger to compare what happens with what the ticket expects.
4. Make the smallest change that fixes it, then run `npm run evaluate` again to check nothing else broke.
5. Got a new best score? **Call the coordinator and show the SCORE CARD** printed at the end of
   `npm run evaluate`. They note your score and time for the live ranking (highest score first; on a
   tie, whoever reached it first). See "Report your score" in the README.

---

## ISSUE-01 — Signing out doesn't end the session (5 pts, very easy)

**Reported by:** Security review

**Symptom**
"Sign out" is documented to sign the user out on **all devices**. After signing out, a
previously copied access token can still be used to call the API.

**Steps to reproduce**
1. `POST /api/auth/login` and copy the `token`.
2. `POST /api/auth/logout` with that token (returns 204).
3. `GET /api/auth/me` with the same token. **Actual:** `200`. **Expected:** `401`.

**Acceptance criteria**
- After `POST /api/auth/logout`, every token issued to that user before the logout is rejected with `401`, on every device.
- After `PATCH /api/users/me/password`, old tokens are rejected and the newly returned token works.
- Valid tokens keep working. Expired or tampered tokens are rejected.

---

## ISSUE-02 — New tasks vanish after refresh (5 pts, very easy)

**Reported by:** Customer support

**Symptom**
Creating a task shows a success message, and the response contains the new task. But
after reloading the page the task is gone, and opening it by its id returns 404.

**Acceptance criteria**
- `POST /api/projects/:projectId/tasks` returns `201` and the task is **stored in MongoDB**
  with every submitted field (title, description, status, priority, assignee, dueDate, labels).
- The created task can be fetched by id and appears in the task list.
- Creating a task with status `done` sets `completedAt`.
- The `task.created` activity entry refers to a task that exists.
- Defaults (`status: todo`, `priority: medium`, `version: 0`) and validation errors (`400`, nothing stored) keep working.

---

## ISSUE-03 — Combining filters shows the wrong tasks (8 pts, very easy)

**Reported by:** QA

**Symptom**
Filtering by *Status = To do* **and** *Priority = High* returns tasks that are to do **or**
high priority, instead of only tasks that are both.

**Steps to reproduce**
`GET /api/projects/:projectId/tasks?status=todo&priority=high` returns tasks such as
`done/high` and `todo/medium`.

**Acceptance criteria**
- Different filters combine with **AND**: `status`, `priority`, `assignee` and `q` can be used together.
- Inside one filter, comma-separated values mean **any of** (e.g. `status=todo,done`).
- `pagination.total` matches the combined filters.
- Single filters, no filters and the text search keep working.

---

## ISSUE-04 — Members can do admin-only things (10 pts, very easy)

**Reported by:** Penetration test

**Symptom**
The UI hides admin buttons from regular members. But by calling the API directly, a
regular **member** can delete tasks, change project settings and manage members, and can
even **promote themselves to admin**.

**Acceptance criteria** (see the permission table in [FEATURES.md](FEATURES.md#roles-and-permissions))
- Members get `403` when they try to: delete a task, update or delete the project, add or
  remove members, or change any member's role (including their own).
- Admins can still do all of these.
- Members can still view the project and members, and create and update tasks.
- Non-members still get `404`. The last admin of a project still cannot be demoted.

---

## ISSUE-05 — Tasks can be assigned to people outside the project (10 pts, easy)

**Reported by:** Customer

**Symptom**
Creating a task for someone who is not in the project is correctly refused. But when
**editing** an existing task, it can be assigned to any registered user, even someone who
has no access to the project.

**Acceptance criteria**
- Creating **or updating** a task with an `assignee` who is not a **current member** of that
  project returns `400`, and nothing changes (including the task's `version`).
- Assigning to a project member, and unassigning with `null`, keep working.
- When a member is removed from a project, their unfinished tasks there become unassigned.

---

## ISSUE-06 — Some tasks never show up in the list (10 pts, easy)

**Reported by:** QA

**Symptoms**
- **Unassigned** tasks never appear in the task list, so pages come back with fewer rows than the page size.
- The page count is sometimes one too low. For example, 23 tasks with 10 per page shows
  only 2 pages, so the last tasks can never be reached.

**Acceptance criteria**
- Visiting pages `1..totalPages` returns every matching task **exactly once**.
- Every page except the last is full. `totalPages` (= total ÷ limit, rounded **up**) and `hasNextPage` are correct.
- Unassigned tasks are listed with `assignee: null`.
- `limit` is still capped at 50, and pages past the end return an empty `data` array.

---

## ISSUE-07 — Dashboard numbers are wrong (12 pts, medium)

**Reported by:** Project managers

**Symptoms**
- The project dashboard shows **0** for everything, even for busy projects. The tasks clearly
  exist: the task list and the project cards show them.
- Stakeholders also say the **overdue** number counts tasks that are already finished.

**Acceptance criteria** (see [API.md](API.md#dashboard))
- `summary`, `byStatus`, `byPriority`, `workload` and `completedTrend` reflect **only** the requested project's tasks.
- `overdue` counts tasks with a due date in the past that are **not** `done`.
- `dueThisWeek` counts unfinished tasks due within the next 7 days.
- `completedTrend` has 7 entries (UTC days, oldest first).
- An empty project returns zeros.

---

## ISSUE-08 — Two people editing at once: one change disappears (12 pts, medium)

**Reported by:** Customer (two teammates editing the same task)

**Symptom**
Two people open the same task, both edit and save at the same moment, and **both** see
"saved". One person's change silently disappears, and the task's `version` only went up by one.

**Acceptance criteria**
- `PATCH /api/projects/:projectId/tasks/:taskId` uses the `version` the client last read.
- When several updates based on the **same version** arrive at the same time, **exactly one**
  succeeds (`200`, version + 1). All others get `409 VERSION_CONFLICT` and change nothing.
- Sequential updates with the correct version keep working; stale versions get `409`; a missing version is rejected.
- `completedAt` stays consistent with status changes.

---

## ISSUE-09 — Activity history credits the wrong person (13 pts, hard)

**Reported by:** Team lead (audit trail review)

**Symptoms**
- When someone edits a task, the activity feed often says somebody else made the change.
  It is frequently the person who originally created the task.
- The "what changed" details of task updates are always empty.
- Saving a task without changing anything should not add anything to the history.

**Acceptance criteria**
- Every `task.updated` entry has the **logged-in user who made the change** as `actor`.
- `changes` lists exactly the fields that changed, with correct `from` and `to` values
  (also for several fields at once and for a sequence of edits by different people).
- An update that changes nothing creates **no** `task.updated` entry.
- Rejected updates (validation errors, version conflicts) create no entries.
- Create and delete entries keep the correct actor; the deleted task's title is preserved.

---

## ISSUE-10 — Data leaks across projects and users (15 pts, hard)

**Reported by:** External security audit

**Symptoms**
- A user who belongs to project A was able to **edit and delete a task of project B**
  (which they are not a member of) by putting B's task id into a project A URL.
- "My tasks" could be made to show **another user's** tasks.

**Acceptance criteria**
- No endpoint lets a user read, modify or delete a task from a project they are not currently
  a member of. Such requests behave as if the task does not exist (`404`), and nothing changes.
- `GET /api/users/me/tasks` returns only tasks assigned to the logged-in user, from projects
  they are **currently** a member of. No query parameter can change whose tasks are returned.
- Users' access to their own projects and tasks is unchanged.
