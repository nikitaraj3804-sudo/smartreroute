# SmartReroute — Backend Setup, Explained Line by Line

This covers everything from `npm init` through `test.js` and `reroute.js`.
Keep this alongside `smartreroute_schema.sql` as your project reference.

---

## 1. Project setup commands

```
npm init -y
```
Creates `package.json` — the project's ID card, tracking its name and every
library (dependency) it uses.

```
npm install express
```
Installs Express — not used yet, but will become the web server framework
that handles incoming requests (e.g. "get all orders", "request a reroute").

```
npm install prisma@6 @prisma/client@6
```
- `prisma` — the command-line tool (`npx prisma ...`)
- `@prisma/client` — the library your code imports to actually run queries

We deliberately pinned to version 6 after hitting breaking changes in the
newly-released Prisma 7 (which requires a different config setup involving
`prisma.config.ts` and driver adapters just to get started).

```
npm install @prisma/adapter-neon @neondatabase/serverless ws dotenv
```
- `@prisma/adapter-neon` — translates Prisma's queries into Neon's
  WebSocket-based connection format
- `@neondatabase/serverless` — Neon's own driver, does the actual WebSocket
  connection work
- `ws` — a WebSocket library that Neon's driver needs internally
- `dotenv` — lets plain Node.js scripts read the `.env` file directly

**Why the adapter was needed:** our network blocks outbound port 5432 (the
standard Postgres port), which is what Prisma tries to use by default. The
Neon serverless driver instead connects over WebSockets, which ride on the
same kind of connection as normal secure web traffic and aren't blocked the
same way.

---

## 2. `schema.prisma`, line by line

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["driverAdapters"]
}
```
- `generator client { ... }` — tells Prisma "generate JS code I can import"
- `provider = "prisma-client-js"` — use the classic generator that outputs
  plain JavaScript (not the newer TypeScript-only one, which broke our
  first `test.js` attempt)
- `previewFeatures = ["driverAdapters"]` — enables using a custom driver
  adapter (like Neon's) instead of Prisma's default connection method

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```
- `provider = "postgresql"` — tells Prisma what kind of database this is
- `url = env("DATABASE_URL")` — read the connection string from `.env`
  rather than hardcoding it (keeps secrets out of code you might commit
  to GitHub)

```prisma
model Hub {
  id        Int      @id @default(autoincrement())
  name      String?
  city      String?
  latitude  Float?
  longitude Float?

  connectionsFrom HubsConnection[] @relation("FromHub")
  connectionsTo   HubsConnection[] @relation("ToHub")
  orders          Order[]

  @@map("hubs")
}
```
- `model Hub { ... }` — defines a data shape called `Hub` for use in JS
- `id Int @id @default(autoincrement())` — matches SQL's
  `id SERIAL PRIMARY KEY`
- `name String?` — a text field; `?` means it can be null/empty
- `connectionsFrom` / `connectionsTo` / `orders` — not real columns; they
  tell Prisma "other tables have foreign keys pointing at me", enabling
  things like `hub.orders` in JS without writing a manual JOIN
- `@@map("hubs")` — the real SQL table is called `hubs` (lowercase); this
  line maps the JS name `Hub` to that real table name

The `HubsConnection`, `Order`, and `RerouteRequest` models follow the same
pattern, each with `@map(...)` on individual fields to translate
snake_case SQL column names (e.g. `from_hub_id`) into Prisma's camelCase
convention (`fromHubId`).

---

## 3. `.env`

```
DATABASE_URL="postgresql://neondb_owner:...@ep-muddy-cell-au6onvas.../neondb?sslmode=require..."
```
The real secret connection string to Neon. Lives here (not in code) so it
can be safely excluded from GitHub via `.gitignore`.

---

## 4. `test.js`, line by line

```javascript
require('dotenv').config();
```
Loads `.env` into `process.env` so the rest of the script can read
`DATABASE_URL`. Without this, it would be `undefined`.

```javascript
const { neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const { PrismaClient } = require('@prisma/client');
const ws = require('ws');
```
Imports: Neon's config object, Prisma's Neon adapter, Prisma's main client
class, and the WebSocket library.

```javascript
neonConfig.webSocketConstructor = ws;
```
Tells Neon's driver which WebSocket implementation to use — Node.js
doesn't have one built in the way browsers do.

```javascript
const connectionString = process.env.DATABASE_URL;
const adapter = new PrismaNeon({ connectionString });
```
Reads the connection string, creates an adapter configured to use it —
this is the piece that knows how to reach the database over WebSockets.

```javascript
const prisma = new PrismaClient({ adapter });
```
Creates the actual database client, but passes in the custom `adapter`
instead of using Prisma's default (blocked) connection method.

```javascript
async function main() {
  const hubs = await prisma.hub.findMany();
  console.log(hubs);
}
```
- `async function main() { ... }` — a function that can use `await` inside
- `prisma.hub.findMany()` — "get every row from `hubs`" (like
  `SELECT * FROM hubs;`), returned as a JS array
- `await` — pause until the database actually responds
- `console.log(hubs)` — print the result

```javascript
main()
  .catch((error) => console.error(error))
  .finally(() => prisma.$disconnect());
```
- `main()` — actually runs the function (defining it doesn't run it)
- `.catch(...)` — print any error instead of crashing silently
- `.finally(...)` — always close the connection cleanly afterward

---

## 5. `reroute.js`

Identical setup (lines 1-10) to `test.js`. Only difference is inside
`main()`:

```javascript
const connections = await prisma.hubsConnection.findMany();
```
Fetches all rows from `hubs_connections` — the graph's "edges" — as a JS
array. This is the data our BFS pathfinding function will search through
next.

---

## What's proven working so far

Your JS code → Prisma Client → Neon serverless driver (WebSocket) →
real Neon database → correct data returned.

Next: writing a BFS (Breadth-First Search) function in plain JavaScript to
check multi-hop reachability between hubs — the real engine behind the
reroute feature.
