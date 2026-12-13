# SmartReroute

Change a delivery address **after** an order has shipped, if the package can still get there at a reasonable cost.

**Live demo:** https://smartreroute.vercel.app
**API:** https://smartreroute-api.onrender.com
**Code:** https://github.com/nikitaraj3804-sudo/smartreroute

> The demo runs on free hosting. If the page looks empty, wait about a minute and refresh. The servers go to sleep when idle and need time to wake up.

---

## The problem

Many online shopping platforms lock the delivery address once an order is dispatched. But people's plans change. I ordered something while I was in Agartala, then had to travel to Patna, and the parcel kept moving toward Agartala.

A package doesn't travel in a straight line. It passes through a fixed chain of logistics hubs. So the real question isn't "can the address be changed?" but:

1. **Is it still possible?** Is there a route from the hub where the package is right now to the new destination? If the package has already passed the hub where the routes split, the answer is no.
2. **Is it worth it?** Even when a route exists, it may be much longer than the original one, which costs the courier money.

SmartReroute answers both questions for each request.

## How it works

1. The hub network is stored as a graph in PostgreSQL: hubs are nodes, and connections (with distance and transit time) are edges.
2. When a customer requests a new address, the backend loads the graph and runs **breadth-first search (BFS)** from the order's current hub to the hub serving the new address.
3. If no path exists, the request is **rejected**.
4. If a path exists, the backend compares the distance of the new route with the distance of the original route:

| Extra distance vs. the original route | Decision |
|---|---|
| 0 km or less | `approved`, no fee |
| Up to 1000 km more | `approved_with_fee`, Rs 2 per extra km |
| More than 1000 km more | `rejected` |

The 1000 km limit and the Rs 2 per km fee are assumed values, set as constants at the top of `server.js`.

### Example

A package sits at Kolkata, heading to Patna. The customer wants Agartala instead.
New route: Kolkata, Guwahati, Agartala = 1570 km. Original: Kolkata to Patna = 582 km. Extra = 988 km, so the result is **approved with a fee of Rs 1976**.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | PostgreSQL on Neon |
| ORM | Prisma |
| Hosting | Vercel (frontend), Render (backend) |

The backend talks to Neon through Neon's serverless driver over WebSockets. My network blocked the standard Postgres port (5432), so the standard connection failed, and this driver was the fix.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/hubs` | List all hubs |
| GET | `/orders` | List all orders with their current hub |
| POST | `/reroute-request` | Save a reroute request. Body: `{ "orderId": 1, "newAddress": "Patna" }` |
| GET | `/check-reroute/:orderId` | Run the feasibility and cost check for an order's latest request |

## Database

Four tables: `hubs`, `hubs_connections`, `orders`, `reroute_requests`. The full schema and sample data are in [`smartreroute_schema.sql`](smartreroute_schema.sql).

## Run it locally

You need Node.js and a PostgreSQL database (a free Neon project works).

```bash
git clone https://github.com/nikitaraj3804-sudo/smartreroute.git
cd smartreroute
npm install
```

1. Run `smartreroute_schema.sql` in your database to create the tables and sample data.
2. Create a `.env` file in the project root:
   ```
   DATABASE_URL="your-postgres-connection-string"
   ```
3. Generate the Prisma client and start the API:
   ```bash
   npx prisma generate
   node server.js
   ```
4. In a second terminal, start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

The frontend opens at `http://localhost:5173` and calls the API at `http://localhost:3000`.

## Limitations

This is a learning project, and I want to be clear about what it is not.

- The hub network (7 Indian cities) and all orders are simulated data. There is no real courier integration.
- BFS finds the route with the **fewest hops**, not necessarily the **shortest distance**. Using Dijkstra's algorithm would fix that, and it is the first improvement I would make.
- Routes are one-way, and a new address is matched to a hub by city name only.
- There is no user login. Anyone can request a reroute for any order.
- The fee and the distance limit are assumed numbers, not real courier pricing.

## What I learned

SQL design and joins, graph search, building a REST API with Express, connecting a backend to a cloud database through an ORM, debugging a blocked network port, and deploying a full-stack app.
