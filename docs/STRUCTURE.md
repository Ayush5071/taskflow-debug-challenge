# TaskFlow — Project Structure Guide

Tip: run **`npm run structure`** in the project folder to print this tree, with notes, in your terminal.

TaskFlow is a **MERN** app:

| Letter | Technology | Where in this project | What it does |
|---|---|---|---|
| **M** | MongoDB | runs on your computer (port 27017) | stores users, projects, tasks, activity |
| **E** | Express | `server/` | the backend API (`http://localhost:5000/api/...`) |
| **R** | React | `client/` | the website you click on (`http://localhost:5173`) |
| **N** | Node.js | runs both | JavaScript runtime |

## 1. How a request travels (read this first)

When you click **Save** on a task in the browser, this happens:

```
 Browser (React)                                  Backend (Express)                         Database
 ─────────────────                                ─────────────────────                     ─────────
 pages/ProjectPage.jsx                            routes/projectRoutes.js                   MongoDB
   └─ services/taskService.js   ── HTTP ──►         └─ middleware/auth.js      (logged in?)
        └─ services/api.js     PATCH /api/...          └─ middleware/project.js (member? role?)
           (adds the login token)                       └─ middleware/validate.js (body ok?)
                                                          └─ controllers/taskController.js
                                                               └─ services/taskService.js ──► models/Task.js ──► tasks collection
                                                               └─ services/activityService.js ──► activities collection
                         ◄── JSON response ──
```

To debug a ticket, follow this path step by step: find the **route** for the URL, see
which **middleware** runs, then read the **controller** and the **service** it calls.

## 2. Folder tree

```
TaskFlow/
├── README.md                 start here
├── AGENTS.md                 rules for AI assistants (guide mode)
├── package.json              npm commands: setup, check:db, seed, dev, evaluate, structure…
├── .env.example              settings template (npm run setup creates .env from it)
├── taskflow.variant.json     your team's package id (do not edit)
│
├── docs/
│   ├── ISSUES.md             ★ the 10 tickets you must fix
│   ├── API.md                every endpoint with examples (the "contract")
│   ├── DATABASE.md           collections and fields
│   ├── FEATURES.md           expected product behaviour + permission table
│   └── STRUCTURE.md          this file
│
├── scripts/                  helpers behind the npm commands
│   ├── dev.js                runs backend + frontend together (npm run dev)
│   ├── setup.js              creates .env (npm run setup)
│   ├── check-db.js           tests the MongoDB connection (npm run check:db)
│   └── structure.js          prints the folder tree (npm run structure)
│
├── server/                   BACKEND (Express + Mongoose)
│   ├── package.json
│   └── src/
│       ├── index.js          starts everything: connect to MongoDB, then listen on port 5000
│       ├── app.js            builds the Express app: security headers, JSON parsing, routes, error handler
│       ├── config/
│       │   ├── env.js        reads .env (PORT, MONGODB_URI, JWT_SECRET, …)
│       │   └── db.js         connect / disconnect MongoDB
│       ├── routes/           "which URL goes to which code"
│       │   ├── authRoutes.js     /api/auth/register, /login, /me, /logout
│       │   ├── userRoutes.js     /api/users/me, /me/password, /me/tasks
│       │   └── projectRoutes.js  /api/projects/... (projects, members, tasks, dashboard, activity)
│       ├── middleware/       code that runs BEFORE the handler
│       │   ├── auth.js           reads "Authorization: Bearer <token>", finds the user
│       │   ├── project.js        loads the project, checks you are a member / have the right role
│       │   ├── validate.js       checks request body fields (types, lengths, allowed values)
│       │   └── errorHandler.js   converts errors to { error: { code, message } } JSON
│       ├── controllers/      handlers: read the request, call services, send the response
│       │   ├── authController.js       register, login, me, logout
│       │   ├── userController.js       profile, change password, "my tasks"
│       │   ├── projectController.js    projects + members (add, change role, remove)
│       │   ├── taskController.js       create / get / update / delete a task
│       │   ├── dashboardController.js  project dashboard
│       │   └── activityController.js   activity history
│       ├── services/         business logic (the "brain")
│       │   ├── tokenService.js      create / verify JWT login tokens
│       │   ├── taskService.js       task list (filters, sorting, pages), task lookup, task update
│       │   ├── dashboardService.js  dashboard numbers using MongoDB aggregation
│       │   └── activityService.js   saves history entries, works out what changed
│       ├── models/           Mongoose schemas (the shape of each MongoDB document)
│       │   ├── User.js  Project.js  Task.js  Activity.js
│       │   └── index.js
│       ├── utils/http.js     error helpers (400/401/403/404/409), id check, pick(), regex escape
│       └── seed/
│           ├── seed.js        npm run seed: wipes TaskFlow collections and loads demo data
│           └── seed-data.json your team's demo data
│
├── client/                   FRONTEND (React + Vite + Tailwind CSS)
│   ├── index.html
│   ├── vite.config.js        dev server on 5173; forwards /api to http://localhost:5000
│   ├── tailwind.config.js
│   └── src/
│       ├── main.jsx          React entry point
│       ├── App.jsx           page routes (/login, /projects, /projects/:id/:tab, /my-tasks, /profile)
│       ├── index.css, brand.css   styles and colours
│       ├── pages/
│       │   ├── AuthPages.jsx     login + register
│       │   ├── ProjectsPage.jsx  project cards + "New project"
│       │   ├── ProjectPage.jsx   one project with tabs: Tasks, Dashboard, Activity, Members, Settings
│       │   ├── MyTasksPage.jsx   tasks assigned to you
│       │   └── ProfilePage.jsx   profile + change password
│       ├── components/
│       │   ├── AppLayout.jsx       top navigation bar
│       │   ├── ProtectedRoute.jsx  sends logged-out users to /login
│       │   ├── TaskTable.jsx       task list (table on desktop, cards on phone)
│       │   ├── TaskFilters.jsx     search + status/priority/assignee/sort dropdowns
│       │   ├── TaskFormModal.jsx   create / edit task dialog
│       │   ├── Pagination.jsx      Previous / 1 2 3 / Next
│       │   ├── DashboardPanel.jsx  KPI cards and charts
│       │   ├── ActivityFeed.jsx    history list
│       │   ├── MemberManager.jsx   add / remove members, change roles
│       │   └── ui.jsx              small shared pieces (Spinner, Badge, Modal, Error/Empty states…)
│       ├── hooks/
│       │   ├── useAuth.jsx     login state for the whole app (token in localStorage)
│       │   ├── useAsync.js     load data + loading/error state
│       │   ├── useTasks.js     task list state: filters, page, reload
│       │   ├── useProject.js   load one project
│       │   └── useDebounce.js  waits until you stop typing in search
│       └── services/
│           ├── api.js            fetch wrapper: adds the token, turns errors into ApiError
│           ├── authService.js    login/register/logout + profile calls
│           ├── projectService.js project, member, dashboard, activity calls
│           ├── taskService.js    task calls
│           ├── taskQuery.js      turns the filter dropdowns into ?status=…&priority=… query strings
│           └── format.js         date formatting helpers
│
├── evaluation/               npm run evaluate (public checks + scoring). DO NOT EDIT
└── logs/                     evaluation logs are written here. DO NOT EDIT OR DELETE
```

## 3. Useful places to look when debugging

| You want to… | Look at |
|---|---|
| See which code handles a URL | `server/src/routes/*.js` |
| See why you get 401 / 403 / 404 | `server/src/middleware/auth.js`, `server/src/middleware/project.js` |
| See what a task looks like in the database | `server/src/models/Task.js`, or open MongoDB Compass → `taskflow` → `tasks` |
| See what the browser sends | Browser DevTools (F12) → **Network** tab → click the request |
| See server errors | the terminal where the backend runs (`[api]` lines) |
| Try an API call without the UI | `curl` or Postman (examples in README and docs/API.md) |
