# TaskFlow Database (MongoDB + Mongoose)

Database name (development): `taskflow` (see `MONGODB_URI`). Models live in
`server/src/models/`. All collections use Mongoose `timestamps` unless noted.

## Collections

### `users`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | exposed as `id` |
| `name` | String | required, 2–80, trimmed |
| `email` | String | required, **unique**, lower-cased, trimmed |
| `passwordHash` | String | bcrypt hash; `select: false`; never serialised |
| `title` | String | job title, ≤80 |
| `bio` | String | ≤500 |
| `avatarColor` | String | enum `indigo, emerald, amber, rose, sky, violet, teal, orange` |
| `tokenVersion` | Number | default 0; incremented on logout / password change to revoke tokens; never serialised |
| `lastLoginAt` | Date | |
| `createdAt`, `updatedAt` | Date | timestamps |

Indexes: `{ email: 1 }` unique.

### `projects`

| Field | Type | Notes |
|---|---|---|
| `name` | String | required, 2–80 |
| `key` | String | required, upper-case, `^[A-Z][A-Z0-9]{1,5}$` |
| `description` | String | ≤1000 |
| `color` | String | cosmetic |
| `owner` | ObjectId → users | creator |
| `members` | Array of subdocuments | see below |
| `createdAt`, `updatedAt` | Date | |

`members[]` subdocument (has its own `_id`):

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | membership entry id |
| `user` | ObjectId → users | the member |
| `role` | String | `admin` or `member` |
| `joinedAt` | Date | |

Indexes: `{ 'members.user': 1 }`. Invariant: every project keeps at least one `admin`.

### `tasks`

| Field | Type | Notes |
|---|---|---|
| `project` | ObjectId → projects | required, indexed |
| `title` | String | required, 2–160 |
| `description` | String | ≤5000 |
| `status` | String | `todo`, `in_progress`, `in_review`, `done` (default `todo`) |
| `priority` | String | `low`, `medium`, `high`, `urgent` (default `medium`) |
| `assignee` | ObjectId → users \| null | must be a current member of `project` |
| `reporter` | ObjectId → users | creator |
| `dueDate` | Date \| null | |
| `completedAt` | Date \| null | set when status becomes `done`, cleared when it leaves `done` |
| `labels` | [String] | ≤8, each ≤24 chars |
| `version` | Number | optimistic-concurrency counter, starts at 0, +1 per successful update |
| `createdAt`, `updatedAt` | Date | timestamps |

Indexes: `{ project: 1 }`, `{ project: 1, status: 1, priority: 1 }`, `{ project: 1, createdAt: -1 }`, `{ assignee: 1, status: 1 }`.

Note: `project` is the isolation boundary. Every task query made on behalf of a user must be
scoped to a project that user belongs to.

### `activities`

| Field | Type | Notes |
|---|---|---|
| `project` | ObjectId → projects | required, indexed |
| `task` | ObjectId → tasks \| null | indexed |
| `taskTitle` | String \| null | snapshot of the title at the time of the event |
| `actor` | ObjectId → users | the authenticated user who performed the action |
| `action` | String | `project.created`, `project.updated`, `member.added`, `member.removed`, `member.role_changed`, `task.created`, `task.updated`, `task.deleted` |
| `changes` | [{ field, from, to }] | for updates: exactly the fields that changed |
| `meta` | Mixed | optional extra data (e.g. member id/name) |
| `createdAt` | Date | `updatedAt` disabled |

Indexes: `{ project: 1, createdAt: -1 }`, `{ task: 1 }`.

## Relationships

```
users 1───* projects.members (role per project)
projects 1───* tasks
projects 1───* activities
tasks 1───* activities (task may be deleted; taskTitle keeps history readable)
users 1───* tasks (assignee / reporter)
```

## Seed data

`npm run seed` loads `server/src/seed/seed-data.json` (each team's package has its own
dataset) into the database from `MONGODB_URI`:

- 10 users (3 demo accounts + 7 teammates), 3 projects, about 70 tasks with a mix of
  statuses, priorities, due dates (past and future), unassigned tasks and a bulk-imported batch.
- One `project.created` activity per project and one `task.created` per task.

The script refuses to run when `NODE_ENV=production` or when the database name does not
contain `taskflow` (override with `--force`). It only clears TaskFlow's four collections.

## Evaluation databases

`npm run evaluate` never touches your development database. It starts a throw-away
in-memory MongoDB (`mongodb-memory-server`), gives each test file its own database, and
discards everything at the end.
