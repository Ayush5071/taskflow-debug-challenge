# TaskFlow REST API

Base URL in development: `http://localhost:5000/api`. The Vite dev server proxies
`http://localhost:5173/api/*` to the API, so the web client uses relative `/api` URLs.

This document is the **official API contract**. Status codes, paths and shapes below are
what the server must do.

## Conventions

| Topic | Convention |
|---|---|
| Format | JSON request and response bodies (`Content-Type: application/json`), max body 100 kB. |
| Auth | `Authorization: Bearer <token>` on every endpoint except register, login and health. |
| IDs | MongoDB ObjectId strings (24 hex chars), exposed as `id`. |
| Dates | ISO-8601 strings in UTC (`2026-12-02T10:30:00.000Z`). |
| Errors | `{ "error": { "code": "STRING", "message": "Human readable", "details": [ { "field", "message" } ]? } }` |
| Unknown fields | Ignored. Only documented fields are written. |
| Non-members | Requests for a project you are not a member of return `404` (existence is not revealed). |

### Error codes

| HTTP | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid body, query or ids in the body |
| 400 | `BAD_JSON` | Malformed JSON |
| 401 | `UNAUTHORIZED` | Missing, invalid, expired or revoked token; bad credentials |
| 403 | `FORBIDDEN` | Authenticated member without the required project role |
| 404 | `NOT_FOUND` | Resource missing or not accessible to you; unknown route |
| 409 | `EMAIL_TAKEN`, `ALREADY_MEMBER`, `DUPLICATE` | Uniqueness conflicts |
| 409 | `VERSION_CONFLICT` | Task changed since the version you sent |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 100 kB |
| 500 | `INTERNAL_ERROR` | Unexpected error (no stack traces are returned) |

### Authentication and tokens

- Tokens are JWTs signed with HS256 (`JWT_SECRET`). Payload: `{ sub: <userId>, tv: <tokenVersion>, iat, exp }`.
- Lifetime: `JWT_EXPIRES_IN` (default `2h`). Expired tokens are rejected; only a few seconds of clock-skew tolerance are allowed.
- Every user has a `tokenVersion`. **Logout** and **password change** increment it, which
  revokes every token issued earlier. This is "sign out everywhere".

### Pagination

List endpoints accept `page` (1-based, default 1) and `limit` (default 10 for tasks, 20 for
activity, max 50) and respond with:

```json
"pagination": { "page": 2, "limit": 10, "total": 47, "totalPages": 5, "hasNextPage": true, "hasPrevPage": true }
```

`totalPages = ceil(total / limit)`. Walking pages `1..totalPages` returns every matching
item exactly once, in a stable order, even when many items share the same sort value.

---

## Endpoint summary

| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | `/api/health` | – | – | Liveness check |
| POST | `/api/auth/register` | – | – | Create account, returns token |
| POST | `/api/auth/login` | – | – | Log in, returns token |
| GET | `/api/auth/me` | ✔ | – | Current user |
| POST | `/api/auth/logout` | ✔ | – | Revoke all of the user's tokens |
| GET | `/api/users/me` | ✔ | – | Current user's profile |
| PATCH | `/api/users/me` | ✔ | – | Update name, title, bio, avatar colour |
| PATCH | `/api/users/me/password` | ✔ | – | Change password (revokes other sessions) |
| GET | `/api/users/me/tasks` | ✔ | – | Tasks assigned to me across my projects |
| GET | `/api/projects` | ✔ | – | Projects I belong to |
| POST | `/api/projects` | ✔ | – | Create project (creator becomes admin) |
| GET | `/api/projects/:projectId` | ✔ | member | Project details |
| PATCH | `/api/projects/:projectId` | ✔ | admin | Update name, description, colour |
| DELETE | `/api/projects/:projectId` | ✔ | admin | Delete project with its tasks and activity |
| GET | `/api/projects/:projectId/members` | ✔ | member | List members |
| POST | `/api/projects/:projectId/members` | ✔ | admin | Add member by email |
| PATCH | `/api/projects/:projectId/members/:userId` | ✔ | admin | Change member role |
| DELETE | `/api/projects/:projectId/members/:userId` | ✔ | admin | Remove member |
| GET | `/api/projects/:projectId/tasks` | ✔ | member | List tasks (filters, sort, pagination) |
| POST | `/api/projects/:projectId/tasks` | ✔ | member | Create task |
| GET | `/api/projects/:projectId/tasks/:taskId` | ✔ | member | Get task |
| PATCH | `/api/projects/:projectId/tasks/:taskId` | ✔ | member | Update task (optimistic concurrency) |
| DELETE | `/api/projects/:projectId/tasks/:taskId` | ✔ | admin | Delete task |
| GET | `/api/projects/:projectId/dashboard` | ✔ | member | Analytics |
| GET | `/api/projects/:projectId/activity` | ✔ | member | Activity history |

"member" means any member of the project (admin or member). "admin" means project admins only.

---

## Health

### `GET /api/health`
`200 { "status": "ok", "time": "2026-12-02T10:00:00.000Z" }`

## Auth

### `POST /api/auth/register`

| Field | Type | Rules |
|---|---|---|
| `name` | string | required, 2–80 chars |
| `email` | string | required, valid email, unique (case-insensitive) |
| `password` | string | required, 8–128 chars |

```http
POST /api/auth/register
{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "correct horse" }
```

`201`
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "id": "665f…", "name": "Ada Lovelace", "email": "ada@example.com", "title": "", "bio": "", "avatarColor": "indigo", "lastLoginAt": "…", "createdAt": "…", "updatedAt": "…" }
}
```
Errors: `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`. Password hashes and token versions are never returned.

### `POST /api/auth/login`
Body `{ "email", "password" }`. `200 { token, user }`.
Wrong email or password: `401` with the same message (`Invalid email or password`) in both cases.

### `GET /api/auth/me`
`200 { "user": { … } }`

### `POST /api/auth/logout`
Increments the user's `tokenVersion`. Every token issued before this call (on any device) is rejected afterwards. `204`.

## Users

### `PATCH /api/users/me`
Partial update of `name` (2–80), `title` (≤80), `bio` (≤500), `avatarColor`
(`indigo|emerald|amber|rose|sky|violet|teal|orange`). Other fields (email, password, …) are ignored.
`200 { "user": { … } }`

### `PATCH /api/users/me/password`
Body `{ "currentPassword", "newPassword" }` (new: 8–128 chars).
`200 { token, user }`. The returned token is the only valid one afterwards. Wrong current password: `401`.

### `GET /api/users/me/tasks`
Tasks **assigned to the authenticated user** in projects they are **currently a member of**,
sorted by due date, at most 100. Optional `status` (comma separated). No other query
parameter changes whose tasks are returned.

`200`
```json
{ "data": [ { "...task fields": "…", "projectSummary": { "id": "…", "name": "Mobile App", "key": "MOB", "color": "emerald" } } ] }
```

## Projects

### Project object

```json
{
  "id": "6660…", "name": "Website Relaunch", "key": "WEB", "description": "…", "color": "indigo",
  "owner": "665f…",
  "members": [ { "user": { "id": "665f…", "name": "Priya Reyes", "email": "admin@taskflow.test", "avatarColor": "sky" }, "role": "admin", "joinedAt": "…" } ],
  "myRole": "admin",
  "createdAt": "…", "updatedAt": "…"
}
```
`GET /api/projects` items also include `taskCounts: { total, done }`.

### `POST /api/projects`

| Field | Type | Rules |
|---|---|---|
| `name` | string | required, 2–80 |
| `key` | string | required, 2–6 letters/digits starting with a letter, stored upper-case |
| `description` | string | ≤1000 |
| `color` | string | ≤20 |

`201 { "project": { … , "myRole": "admin" } }`. The creator becomes owner and admin.

### `PATCH /api/projects/:projectId` (admin)
Partial: `name`, `description`, `color`. `200 { project }`. Member: `403`.

### `DELETE /api/projects/:projectId` (admin)
Deletes the project, its tasks and its activity. `204`.

## Members

### `GET /api/projects/:projectId/members`
`200 { "data": [ { "user": { "id", "name", "email", "avatarColor", "title" }, "role": "admin|member", "joinedAt" } ] }`

### `POST /api/projects/:projectId/members` (admin)
Body `{ "email": "kim@example.com", "role": "member" }` (`role` defaults to `member`).
`201 { "member": { user, role, joinedAt } }`. Unknown email `404`; already a member `409 ALREADY_MEMBER`.

### `PATCH /api/projects/:projectId/members/:userId` (admin)
Body `{ "role": "admin" | "member" }`. `200 { member }`.
Demoting the last admin: `400`. Members (including for themselves): `403`.

### `DELETE /api/projects/:projectId/members/:userId` (admin)
`204`. Removing the last admin: `400`.
Side effect: the removed user's **unfinished** tasks in this project become unassigned
(`assignee: null`). Completed tasks keep their assignee.

## Tasks

### Task object

```json
{
  "id": "6661…",
  "project": "6660…",
  "title": "Implement SSO integration",
  "description": "",
  "status": "todo | in_progress | in_review | done",
  "priority": "low | medium | high | urgent",
  "assignee": { "id": "665f…", "name": "Kofi Andersen", "email": "member@taskflow.test", "avatarColor": "rose" },
  "reporter": { "id": "665f…", "name": "Priya Reyes", "email": "admin@taskflow.test", "avatarColor": "sky" },
  "dueDate": "2026-12-10T12:00:00.000Z",
  "completedAt": null,
  "labels": ["backend", "security"],
  "version": 3,
  "createdAt": "…",
  "updatedAt": "…"
}
```
`assignee` is `null` when unassigned. `completedAt` is set when status becomes `done` and cleared when it leaves `done`.

### `GET /api/projects/:projectId/tasks`

| Query | Description |
|---|---|
| `status` | One or more statuses, comma separated (`todo,in_review`) |
| `priority` | One or more priorities, comma separated |
| `assignee` | A user id, `me`, or `unassigned` |
| `q` | Case-insensitive text search in title and description (treated literally) |
| `sort` | `createdAt`, `updatedAt`, `dueDate`, `title`; prefix `-` for descending. Default `-createdAt` |
| `page`, `limit` | Pagination (limit default 10, max 50) |

Different filters combine with **AND**; values inside one filter combine with **OR**.
Invalid filter values: `400`.

```http
GET /api/projects/6660…/tasks?status=todo,in_progress&priority=high&assignee=me&sort=dueDate&page=1&limit=10
```
`200`
```json
{ "data": [ { "…task" : "…" } ], "pagination": { "page": 1, "limit": 10, "total": 3, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false } }
```

### `POST /api/projects/:projectId/tasks`

| Field | Type | Rules |
|---|---|---|
| `title` | string | required, 2–160 |
| `description` | string | ≤5000 |
| `status` | string | enum, default `todo` |
| `priority` | string | enum, default `medium` |
| `assignee` | id \| null | must be a **current member of this project** |
| `dueDate` | ISO string \| null | |
| `labels` | string[] | ≤8 items, ≤24 chars each, de-duplicated |

`201 { "task": { … } }`. The task is persisted with all submitted fields, `reporter` = caller, `version: 0`.
A `task.created` activity entry is recorded.

### `GET /api/projects/:projectId/tasks/:taskId`
`200 { task }`. A task that does not belong to `:projectId` returns `404`.

### `PATCH /api/projects/:projectId/tasks/:taskId`

Partial update of `title`, `description`, `status`, `priority`, `assignee`, `dueDate`, `labels`, plus:

| Field | Type | Rules |
|---|---|---|
| `version` | integer | **required**. The `version` the client last read |

Optimistic concurrency:
- If `version` does not equal the stored version, respond `409 VERSION_CONFLICT` (`details.currentVersion` may be included) and change nothing.
- The compare-and-update must be **atomic**. If several requests carry the same version
  concurrently, exactly one succeeds and the others get `409`.
- On success the stored `version` increases by exactly 1.

`assignee` must be a current project member (`400` otherwise). Only the task's own project
can be used in the URL; otherwise `404`. If fields actually changed, a `task.updated`
activity entry is recorded with `actor` = the caller and `changes: [{ field, from, to }]`.

```http
PATCH /api/projects/6660…/tasks/6661…
{ "status": "in_review", "priority": "high", "version": 3 }
```
`200 { "task": { …, "status": "in_review", "priority": "high", "version": 4 } }`

`409`
```json
{ "error": { "code": "VERSION_CONFLICT", "message": "This task was changed by someone else. Reload it and try again.", "details": { "currentVersion": 4 } } }
```

### `DELETE /api/projects/:projectId/tasks/:taskId` (admin)
`204`. Records `task.deleted` (title preserved in `taskTitle`). Members: `403`. Task from another project: `404`.

## Dashboard

### `GET /api/projects/:projectId/dashboard`

All numbers cover **only this project**. Day boundaries are **UTC**.

```json
{
  "dashboard": {
    "summary": { "total": 34, "completed": 12, "open": 22, "overdue": 4, "dueThisWeek": 6, "completionRate": 35 },
    "byStatus": { "todo": 9, "in_progress": 8, "in_review": 5, "done": 12 },
    "byPriority": { "low": 5, "medium": 11, "high": 12, "urgent": 6 },
    "completedTrend": [
      { "date": "2026-11-26", "count": 1 }, { "date": "2026-11-27", "count": 0 }, { "date": "2026-11-28", "count": 2 },
      { "date": "2026-11-29", "count": 0 }, { "date": "2026-11-30", "count": 3 }, { "date": "2026-12-01", "count": 1 },
      { "date": "2026-12-02", "count": 2 }
    ],
    "workload": [ { "user": { "id": "…", "name": "…", "email": "…", "avatarColor": "…" }, "open": 5 } ],
    "generatedAt": "2026-12-02T10:00:00.000Z"
  }
}
```

| Field | Definition |
|---|---|
| `summary.total` | All tasks in the project |
| `summary.completed` | Tasks with status `done` |
| `summary.open` | `total - completed` |
| `summary.overdue` | `dueDate < now` **and** status is not `done` |
| `summary.dueThisWeek` | Status not `done` and `now <= dueDate <= now + 7 days` |
| `summary.completionRate` | `round(completed / total * 100)`, `0` when empty |
| `completedTrend` | Exactly 7 entries: each UTC calendar day from 6 days ago through today, oldest first; `count` = `done` tasks whose `completedAt` falls on that UTC day |
| `workload` | Unfinished, assigned tasks per assignee, most open first (max 8) |

## Activity

### `GET /api/projects/:projectId/activity`
Query: `page`, `limit` (default 20), optional `taskId` to narrow to one task of **this project**.
Newest first.

```json
{
  "data": [
    {
      "id": "…", "project": "…", "task": "…", "taskTitle": "Implement SSO integration",
      "actor": { "id": "…", "name": "Kofi Andersen", "email": "member@taskflow.test", "avatarColor": "rose" },
      "action": "task.updated",
      "changes": [ { "field": "status", "from": "todo", "to": "in_progress" } ],
      "createdAt": "…"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
}
```

Actions: `project.created`, `project.updated`, `member.added`, `member.removed`,
`member.role_changed`, `task.created`, `task.updated`, `task.deleted`.
`actor` is always the authenticated user who performed the action. Updates that change
nothing, and rejected requests, are not recorded.
