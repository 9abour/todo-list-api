Your `todo-list-api` workspace is empty, and I reviewed your **personal-blogging** project — good foundation to reuse. Below is Project #2 scoped to the same patterns (`mapRow`, parameterized SQL, dynamic PATCH, migration runner, `{ error: "..." }` responses).

---

# Project #2: To-Do List API — BRD

## 1. Overview

| Item | Detail |
|------|--------|
| **Project** | To-Do List API (roadmap.sh Project #2) |
| **Purpose** | REST API where registered users manage their own tasks |
| **Stack** | Node.js, TypeScript, Express, PostgreSQL, `pg`, migrations |
| **Auth approach** | **Server-side sessions** (`express-session` + session cookie) — see recommendation below |
| **Repo** | Standalone `todo-list-api` (same patterns as `personal-blogging`) |

### Why sessions (not JWT) for Project #2

| Sessions | JWT (save for Project #4) |
|----------|---------------------------|
| Server stores who is logged in; logout = destroy session | Client holds token; revocation is harder |
| Cookie sent automatically by browser/Postman | Client must attach `Authorization` header |
| Teaches **middleware + `req.user`** without token crypto | Adds signing, expiry, refresh concepts |

Use `express-session` with a **memory store** while learning. Upgrade to `connect-pg-simple` later if you want sessions to survive server restarts.

---

## 2. Stakeholders & users

- **End user** — registers, logs in, CRUDs their own tasks
- **You (developer)** — learns auth, FK relationships, authorization

---

## 3. Scope

### In scope

- User registration and login (hashed passwords)
- Session-based authentication
- Protected task CRUD scoped to `user_id`
- Task status: `pending` | `in_progress` | `done`
- Filter tasks by `status`
- Versioned SQL migrations
- Health check endpoint

### Out of scope

- JWT, OAuth, roles/admin
- Redis, caching, pagination
- Frontend, file uploads
- Email verification, password reset

---

## 4. Functional requirements

### 4.1 Users (public)

| ID | Requirement |
|----|-------------|
| U-1 | Register with `email`, `password`; `name` optional |
| U-2 | `email` unique; duplicate → `409 Conflict` |
| U-3 | Password hashed with **bcrypt** before storage |
| U-4 | Login with valid credentials creates a session |
| U-5 | Logout destroys the session |
| U-6 | Never return `password_hash` in API responses |

### 4.2 Tasks (protected)

| ID | Requirement |
|----|-------------|
| T-1 | Create task with `title` (required), `description` (optional), `status` (default `pending`) |
| T-2 | List **only** the authenticated user's tasks |
| T-3 | Filter list by `?status=pending\|in_progress\|done` |
| T-4 | Get one task by ID — only if owned by user |
| T-5 | Update `title`, `description`, `status` (partial PATCH) |
| T-6 | Delete task — only if owned by user |
| T-7 | Invalid `status` value → `400` |

### 4.3 Authorization policy (pick one — recommended below)

**Recommended: always return `404` when a task doesn't exist OR doesn't belong to the user.**

Why: returning `403` on someone else's task ID tells an attacker the task exists. `404` avoids that leak. Use `401` only for missing/invalid session.

---

## 5. Non-functional requirements

| ID | Requirement |
|----|-------------|
| NF-1 | Parameterized queries only (`$1`, `$2`, …) |
| NF-2 | Consistent errors: `{ "error": "message" }` |
| NF-3 | HTTP codes: `201`, `400`, `401`, `404`, `409`, `500` |
| NF-4 | `updated_at` set on task updates |
| NF-5 | Session cookie: `httpOnly`; `secure: true` in production |
| NF-6 | Reuse migration workflow from Project #1 |

---

## 6. Data model (summary)

```
users (1) ──< tasks (many)
```

| `users` | `tasks` |
|---------|---------|
| `id` PK | `id` PK |
| `email` UNIQUE | `user_id` FK → `users.id` ON DELETE CASCADE |
| `password_hash` | `title` NOT NULL |
| `name` nullable | `description` nullable |
| `created_at` | `status` CHECK enum |
| `updated_at` | `created_at`, `updated_at` |

---

# What to learn before coding (delta from Project #1)

Work through these **in order** before writing routes.

## 1. Password hashing (bcrypt)

**Why:** DB leaks must not expose usable passwords.

```bash
pnpm add bcrypt
pnpm add -D @types/bcrypt
```

- `bcrypt.hash(plainPassword, 10)` → store result in `password_hash`
- `bcrypt.compare(plainPassword, hash)` → `true`/`false` at login
- **Never** store or log plain passwords

**Common mistake:** hashing on login instead of only at register (re-hash changes every time bcrypt runs).

---

## 2. Relational modeling (FK + ownership)

**Why:** tasks belong to a user; every task query must include `user_id`.

```sql
-- Every task query should look like this pattern:
WHERE id = $1 AND user_id = $2
```

**Common mistake:** `SELECT * FROM tasks WHERE id = $1` without `user_id` — any logged-in user can access any task.

---

## 3. Authentication vs authorization

| Term | Meaning | Example |
|------|---------|---------|
| **Authentication** | Who are you? | Login → session with `userId` |
| **Authorization** | Can you do this? | Task `user_id` must match session user |

Middleware handles **authentication** (`401`). Model/query layer handles **authorization** (`404`).

---

## 4. Express sessions

**Why:** HTTP is stateless; sessions tie requests to a logged-in user.

Flow:

```
POST /auth/login → server sets req.session.userId → Set-Cookie: connect.sid=...
GET /tasks      → browser sends cookie → middleware reads session → req.user
POST /auth/logout → req.session.destroy()
```

New deps:

```bash
pnpm add express-session
pnpm add -D @types/express-session
```

**Common mistakes:**
- Protecting `/auth/register` and `/auth/login` with auth middleware
- Forgetting `app.set('trust proxy', 1)` behind a reverse proxy in production
- Not setting `SESSION_SECRET` in `.env`

---

## 5. Auth middleware (`req.user` pattern)

**Why:** DRY — every protected route shouldn't re-check the session.

```typescript
// Extend Express Request once (e.g. src/types/express.d.ts)
declare namespace Express {
  interface Request {
    user?: { id: number; email: string };
  }
}
```

**Common mistake:** reading `req.body.userId` from the client — ownership must come from the **session**, never the request body.

---

## 6. Public vs protected routes

```typescript
app.use('/auth', authRoutes);           // public
app.use('/tasks', requireAuth, taskRoutes); // protected
```

---

## 7. Status filtering (like Project #1 filters)

Same pattern as `tags` / `publishedAfter` on articles — optional query param builds a dynamic `WHERE`.

---

## 8. TypeScript module augmentation

You'll extend `Express.Request` for `req.user`. Small but important for type safety.

---

# Database schema & migrations

Create these in `db/migrations/` (copy `migrate.ts` from personal-blogging unchanged).

### `001_create_users_table.sql`

```sql
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
```

### `002_create_tasks_table.sql`

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'done')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks (user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_user_id_status ON tasks (user_id, status);
```

**Why `ON DELETE CASCADE`:** deleting a user removes their tasks — fine for this project.

**Why composite index `(user_id, status)`:** list + filter is your hottest query.

---

# API endpoint spec

## Public

| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| `GET` | `/` | — | `200` `{ message }` | — |
| `POST` | `/auth/register` | `{ email, password, name? }` | `201` user (no hash) | `400`, `409` |
| `POST` | `/auth/login` | `{ email, password }` | `200` user (no hash) | `400`, `401` |
| `POST` | `/auth/logout` | — | `200` `{ message }` | — |

## Protected (session required)

| Method | Path | Body / Query | Success | Errors |
|--------|------|--------------|---------|--------|
| `GET` | `/tasks` | `?status=pending` | `200` `[tasks]` | `400`, `401` |
| `GET` | `/tasks/:id` | — | `200` task | `400`, `401`, `404` |
| `POST` | `/tasks` | `{ title, description?, status? }` | `201` task | `400`, `401` |
| `PATCH` | `/tasks/:id` | `{ title?, description?, status? }` | `200` task | `400`, `401`, `404` |
| `DELETE` | `/tasks/:id` | — | `200` `{ message }` | `400`, `401`, `404` |

### Example responses

**Register — `201`**
```json
{
  "id": 1,
  "email": "alice@example.com",
  "name": "Alice",
  "createdAt": "2026-06-21T10:00:00.000Z",
  "updatedAt": "2026-06-21T10:00:00.000Z"
}
```

**List tasks — `200`**
```json
[
  {
    "id": 1,
    "userId": 1,
    "title": "Buy groceries",
    "description": null,
    "status": "pending",
    "createdAt": "...",
    "updatedAt": "..."
  }
]
```

---

# Suggested folder structure

```
todo-list-api/
├── db/
│   └── migrations/
│       ├── 001_create_users_table.sql
│       └── 002_create_tasks_table.sql
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   │   └── db.ts                 # copy from personal-blogging
│   ├── types/
│   │   └── express.d.ts          # req.user augmentation
│   ├── middleware/
│   │   └── authMiddleware.ts
│   ├── models/
│   │   ├── userModel.ts
│   │   └── taskModel.ts
│   ├── routes/
│   │   ├── authRoutes.ts
│   │   └── taskRoutes.ts
│   └── scripts/
│       └── migrate.ts            # copy from personal-blogging
├── .env
├── package.json
└── README.md
```

### Suggested build order

1. Scaffold project (copy `db.ts`, `migrate.ts`, `server.ts`, `app.ts` skeleton)
2. Run migrations
3. `userModel` + `authRoutes` (register/login/logout)
4. `authMiddleware`
5. `taskModel` + `taskRoutes`
6. README + manual tests

---

# Small code examples (starter snippets only)

## `src/types/express.d.ts`

```typescript
declare namespace Express {
  interface Request {
    user?: {
      id: number;
      email: string;
      name: string | null;
    };
  }
}
```

## `src/middleware/authMiddleware.ts`

```typescript
import { Request, Response, NextFunction } from 'express';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const userId = req.session?.userId;

  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // Attach minimal user context for routes/models
  req.user = {
    id: userId,
    email: req.session.email!,
    name: req.session.name ?? null,
  };

  next();
}
```

**Why:** one gate for all `/tasks` routes. Routes trust `req.user.id`, not client input.

**Session typing** — extend session in the same file or a `session.d.ts`:

```typescript
import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId: number;
    email: string;
    name: string | null;
  }
}
```

## `src/app.ts` — session setup (snippet)

```typescript
import session from 'express-session';

app.use(
  session({
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

app.use('/auth', authRoutes);
app.use('/tasks', requireAuth, taskRoutes);
```

## `src/models/userModel.ts` — register with bcrypt (snippet)

```typescript
import bcrypt from 'bcrypt';
import { client } from '../config/db';

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function mapRow(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createUser(input: {
  email: string;
  password: string;
  name?: string;
}): Promise<User> {
  const passwordHash = await bcrypt.hash(input.password, 10);

  const result = await client.query<UserRow>(
    `INSERT INTO users (email, password_hash, name)
     VALUES ($1, $2, $3)
     RETURNING id, email, password_hash, name, created_at, updated_at`,
    [input.email, passwordHash, input.name ?? null]
  );

  return mapRow(result.rows[0]);
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const result = await client.query<UserRow>(
    `SELECT id, email, password_hash, name, created_at, updated_at
     FROM users WHERE email = $1`,
    [email]
  );
  return result.rows[0] ?? null;
}
```

**Login route logic (you write in `authRoutes.ts`):**

```typescript
const user = await findUserByEmail(email);
const valid = user && (await bcrypt.compare(password, user.password_hash));
if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

req.session.userId = user.id;
req.session.email = user.email;
req.session.name = user.name;
```

## `src/models/taskModel.ts` — one CRUD function (ownership baked in)

```typescript
export async function getTaskByIdForUser(
  taskId: number,
  userId: number
): Promise<Task | null> {
  const result = await client.query<TaskRow>(
    `SELECT id, user_id, title, description, status, created_at, updated_at
     FROM tasks
     WHERE id = $1 AND user_id = $2`,
    [taskId, userId]
  );

  const row = result.rows[0];
  return row ? mapRow(row) : null;
}
```

**Why `AND user_id = $2`:** authorization at the data layer — even if a route forgets to check, the query won't leak other users' tasks.

## `src/routes/taskRoutes.ts` — one protected route

```typescript
taskRoutes.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid id' });
  }

  try {
    const task = await getTaskByIdForUser(id, req.user!.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch task' });
  }
});
```

---

# Acceptance criteria

- [ ] `users` and `tasks` tables created via migrations
- [ ] Register creates user with bcrypt-hashed password
- [ ] Login sets session; logout clears it
- [ ] `/tasks/*` returns `401` without session
- [ ] User only sees/edits/deletes own tasks (`user_id` in every query)
- [ ] `GET /tasks?status=pending` filters correctly
- [ ] Invalid status → `400`
- [ ] PATCH updates `status` and `updated_at`
- [ ] Duplicate email → `409`
- [ ] README with setup + curl/Postman examples
- [ ] Tested manually end-to-end

---

# Test plan (curl)

Assume `http://localhost:3000`. Use `-c cookies.txt -b cookies.txt` to persist the session cookie.

```bash
# 1. Health check
curl http://localhost:3000/

# 2. Register
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{"email":"alice@example.com","password":"secret123","name":"Alice"}'

# 3. Logout (optional) then login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{"email":"alice@example.com","password":"secret123"}'

# 4. Create task (needs cookie)
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -b cookies.txt \
  -d '{"title":"Learn auth middleware","status":"in_progress"}'

# 5. List all my tasks
curl http://localhost:3000/tasks -b cookies.txt

# 6. Filter by status
curl "http://localhost:3000/tasks?status=pending" -b cookies.txt

# 7. Get one task
curl http://localhost:3000/tasks/1 -b cookies.txt

# 8. Update status
curl -X PATCH http://localhost:3000/tasks/1 \
  -H "Content-Type: application/json" \
  -b cookies.txt \
  -d '{"status":"done"}'

# 9. Delete task
curl -X DELETE http://localhost:3000/tasks/1 -b cookies.txt

# 10. No auth → 401
curl http://localhost:3000/tasks

# 11. Register second user, try to access first user's task → 404
```

### Postman tips

1. Enable **automatic cookie handling** (or use the Cookies tab).
2. Register/login once; subsequent task requests reuse `connect.sid`.
3. Save requests in a collection: Auth → Tasks.

---

# Common mistakes checklist

| Mistake | Fix |
|---------|-----|
| Plain-text passwords in DB | `bcrypt.hash` on register only |
| `userId` from `req.body` | Use `req.user.id` from session |
| Task queries without `user_id` | Always `WHERE ... AND user_id = $n` |
| Auth middleware on `/auth/login` | Only mount on `/tasks` |
| `403` for other user's task | Prefer `404` to avoid ID enumeration |
| Returning `password_hash` | `mapRow()` omits it |
| Invalid `status` in PATCH | Validate against allowed values |

---

# Your next step

1. Scaffold `todo-list-api` (copy boilerplate from `personal-blogging`).
2. Add migrations `001` and `002` above; run `pnpm db:migrate`.
3. Implement `userModel` + `authRoutes` + session in `app.ts`.
4. Add `authMiddleware`, then `taskModel` + `taskRoutes`.

When you have code in the repo, ask for a review — same flow as Project #1. I can also help scaffold the empty `package.json` and copied files if you want that as a starting point.