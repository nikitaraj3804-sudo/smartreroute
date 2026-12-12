# SmartReroute — Full Topic List (Revision Checklist)

Everything covered so far, organized in the order you learned it.
Use this to check your own understanding before moving to new topics.

---

## PART A — SQL & Databases (Done)

### A1. Database fundamentals
- [ ] What a relational database is; tables as rows/columns
- [ ] Primary keys (`SERIAL PRIMARY KEY`) — auto-incrementing unique ids
- [ ] Foreign keys (`REFERENCES table(column)`) — linking tables together
- [ ] Data types: `VARCHAR`, `INTEGER`, `FLOAT`

### A2. Core SQL commands
- [ ] `CREATE TABLE` — defining structure
- [ ] `INSERT INTO ... VALUES` — adding rows
- [ ] `SELECT` — reading data, `WHERE` filtering
- [ ] `UPDATE ... SET ... WHERE` — modifying existing rows
- [ ] `ALTER TABLE ... ADD COLUMN` — changing structure after creation
- [ ] `DROP TABLE ... CASCADE` — deleting tables and dependents

### A3. JOINs (the important one)
- [ ] Basic `JOIN ... ON` — combining two tables
- [ ] Table aliasing (`AS h1`, `AS h2`) — using the same table twice in one query
- [ ] Self-joins — joining a table to itself (used for 2-hop reachability)

### A4. Applied SQL — reachability queries
- [ ] Direct (1-hop) reachability via `WHERE`
- [ ] Indirect (2-hop) reachability via self-join
- [ ] Why raw SQL doesn't scale well past a few hops (motivates moving to code)

---

## PART B — Backend Setup (Done)

### B1. Node.js project basics
- [ ] `npm init` and `package.json`
- [ ] Installing packages with `npm install`
- [ ] `node_modules` and `package-lock.json` — what they are, why not to edit them

### B2. Prisma (ORM)
- [ ] What an ORM is and why it's used instead of raw SQL everywhere
- [ ] `schema.prisma` — `generator`, `datasource`, `model` blocks
- [ ] `@map` and `@@map` — translating snake_case SQL to camelCase JS
- [ ] `npx prisma generate` — generating the JS client from the schema
- [ ] Relations in Prisma (`@relation`) — enabling `hub.orders` style access

### B3. Environment variables
- [ ] What `.env` files are for
- [ ] Why secrets (like DB passwords) shouldn't be hardcoded in code
- [ ] `.gitignore` — keeping `.env` out of version control

### B4. Real-world debugging
- [ ] Diagnosing a blocked network port (5432) using `Test-NetConnection`
- [ ] Understanding pooled vs. direct database connection strings
- [ ] Solving it with Neon's serverless driver (WebSocket-based connection over port 443 instead of raw TCP 5432)

---

## PART C — JavaScript & Algorithms (Done)

### C1. Async JavaScript
- [ ] `async function` — functions that can pause and wait
- [ ] `await` — pausing until a Promise (like a DB call) resolves
- [ ] `.catch()` / `.finally()` — handling errors and cleanup

### C2. Core JS data structures used
- [ ] Plain objects `{}` as key-value lookup tables
- [ ] Arrays — `.push()`, `.shift()`, `.unshift()`, `.join()`
- [ ] `Set` — storing unique values, `.has()` / `.add()`
- [ ] Variable scope — why a variable declared inside a function isn't visible outside it

### C3. Graph theory & BFS (the core algorithm)
- [ ] Graphs as nodes (hubs) + edges (connections)
- [ ] Adjacency list — reshaping flat data into a fast lookup structure
- [ ] Breadth-First Search (BFS) — exploring level by level
- [ ] Queue (FIFO) — the structure that drives BFS order
- [ ] Path reconstruction — using a "cameFrom" map to trace the route back

### C4. Applying the algorithm to real data
- [ ] Fetching a specific row (`findUnique`) vs. all rows (`findMany`) vs. first match (`findFirst`)
- [ ] Case-insensitive text search (`mode: 'insensitive'`)
- [ ] Structuring reusable functions with parameters and return values (`checkReroute(orderId)`)

---

## PART D — APIs & Express (In progress — study these before continuing)

### D1. What an API is
- [ ] REST API concept — URL + HTTP method = an action on a resource
- [ ] HTTP methods: `GET`, `POST`, `PUT`, `DELETE` — what each conventionally does

### D2. HTTP fundamentals
- [ ] Anatomy of a request and response
- [ ] Status codes (200, 404, 500, etc.) and why they matter
- [ ] JSON as the standard data format for APIs

### D3. Express.js
- [ ] Routing — `app.get()`, and soon `app.post()`, `app.put()`, `app.delete()`
- [ ] Route parameters (`:orderId`) and `req.params`
- [ ] Middleware — functions that run between request and route handler (not yet covered)
- [ ] `res.json()` vs `res.send()`

### D4. Node.js runtime concepts
- [ ] Why Node.js needs `async`/`await` for I/O (database, file, network calls)
- [ ] Basic idea of the event loop (just enough to understand non-blocking behavior)

---

## PART E — Not yet started (upcoming)

- [ ] Cost-comparison logic (comparing rerouted path cost vs. original)
- [ ] More API endpoints (`GET /orders`, `GET /hubs`, `POST /reroute-request`)
- [ ] React frontend basics applied to this project
- [ ] Connecting frontend to backend (fetch/axios calls)
- [ ] Leaflet.js map integration
- [ ] Deployment (Vercel for frontend, Render/Railway for backend)
- [ ] README, architecture diagram, demo video

---

## How to use this list
Go through Part D (the section you're about to study) topic by topic — for each,
try explaining it in your own words before checking a source. When you're ready,
come back and I'll quiz you on a few of these the same way we tested SQL earlier,
before we continue building.
