-- ============================================================
-- SmartReroute Project — Database Schema & Core Queries
-- Built incrementally while learning SQL, Postgres (Neon)
-- ============================================================

-- ------------------------------------------------------------
-- 1. HUBS TABLE
-- Represents physical logistics hubs (nodes in the route graph)
-- ------------------------------------------------------------
DROP TABLE IF EXISTS hubs CASCADE;

CREATE TABLE hubs (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100),
  city VARCHAR(100),
  latitude FLOAT,
  longitude FLOAT
);

INSERT INTO hubs (name, city, latitude, longitude) VALUES
('Surat Hub', 'Surat', 21.17, 72.83),
('Ahmedabad Hub', 'Ahmedabad', 23.02, 72.58),
('Nagpur Hub', 'Nagpur', 21.14, 79.08),
('Kolkata Hub', 'Kolkata', 22.57, 88.36),
('Patna Hub', 'Patna', 25.59, 85.13),
('Guwahati Hub', 'Guwahati', 26.14, 91.73),
('Agartala Hub', 'Agartala', 23.83, 91.28);

-- id map: 1=Surat, 2=Ahmedabad, 3=Nagpur, 4=Kolkata, 5=Patna, 6=Guwahati, 7=Agartala

SELECT * FROM hubs;


-- ------------------------------------------------------------
-- 2. HUBS_CONNECTIONS TABLE
-- Represents the "edges" of the graph — routes between hubs,
-- with both time cost (transit_hours) and distance cost (distance_km)
-- ------------------------------------------------------------
DROP TABLE IF EXISTS hubs_connections CASCADE;

CREATE TABLE hubs_connections (
  id SERIAL PRIMARY KEY,
  from_hub_id INTEGER REFERENCES hubs(id),
  to_hub_id INTEGER REFERENCES hubs(id),
  transit_hours INTEGER
);

INSERT INTO hubs_connections (from_hub_id, to_hub_id, transit_hours) VALUES
(1, 2, 4),   -- Surat -> Ahmedabad
(2, 3, 15),  -- Ahmedabad -> Nagpur
(3, 4, 23),  -- Nagpur -> Kolkata
(4, 5, 11),  -- Kolkata -> Patna
(4, 6, 22),  -- Kolkata -> Guwahati
(6, 7, 15);  -- Guwahati -> Agartala

SELECT * FROM hubs_connections;

-- Readable version: JOIN hubs twice (aliased) to show city names instead of ids
SELECT
  h1.name AS starting_point,
  h2.name AS destination_point,
  hubs_connections.transit_hours
FROM hubs_connections
JOIN hubs AS h1 ON hubs_connections.from_hub_id = h1.id
JOIN hubs AS h2 ON hubs_connections.to_hub_id = h2.id;


-- ------------------------------------------------------------
-- 3. ORDERS TABLE
-- Each order tracks its destination and current hub location
-- ------------------------------------------------------------
DROP TABLE IF EXISTS orders CASCADE;

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  destination_address VARCHAR(100),
  current_hub_id INTEGER REFERENCES hubs(id),
  status VARCHAR(50)
);

INSERT INTO orders (destination_address, current_hub_id, status) VALUES
('Agartala', 1, 'Placed'),   -- order 1: brand new, sitting at Surat
('Agartala', 4, 'Shipped');  -- order 2: already moved to Kolkata

SELECT * FROM orders;

-- Readable version: show current hub name instead of raw id
SELECT
  orders.id,
  orders.destination_address,
  orders.status,
  hubs.name
FROM orders
JOIN hubs ON orders.current_hub_id = hubs.id;


-- ------------------------------------------------------------
-- 4. REROUTE_REQUESTS TABLE
-- Logs a customer's request to redirect a specific order
-- ------------------------------------------------------------
DROP TABLE IF EXISTS reroute_requests CASCADE;

CREATE TABLE reroute_requests (
  id SERIAL PRIMARY KEY,
  orders_id INTEGER REFERENCES orders(id),
  new_address VARCHAR(100),
  requests_status VARCHAR(50)
);

INSERT INTO reroute_requests (orders_id, new_address, requests_status) VALUES
(2, 'PATNA', 'pending');  -- order 2 (at Kolkata) wants to redirect to Patna

SELECT * FROM reroute_requests;


-- ------------------------------------------------------------
-- 5. REACHABILITY QUERIES
-- The core logic behind the reroute feature: can a package still
-- reach a new destination from its current hub?
-- ------------------------------------------------------------

-- Direct (1-hop) check: Kolkata(4) -> Patna(5)
-- Returns 1 row -> feasible directly
SELECT * FROM hubs_connections
WHERE from_hub_id = 4 AND to_hub_id = 5;

-- Direct (1-hop) check: Kolkata(4) -> Agartala(7)
-- Returns 0 rows -> no direct path
SELECT * FROM hubs_connections
WHERE from_hub_id = 4 AND to_hub_id = 7;

-- Indirect (2-hop) check via self-join: Kolkata(4) -> ? -> Agartala(7)
-- leg1.to_hub_id = leg2.from_hub_id is what "chains" the two legs together
-- Result: Kolkata -> Guwahati(6) -> Agartala, proving a 2-hop path exists
SELECT
  leg1.from_hub_id,
  leg1.to_hub_id AS via_hub,
  leg2.to_hub_id
FROM hubs_connections AS leg1
JOIN hubs_connections AS leg2 ON leg1.to_hub_id = leg2.from_hub_id
WHERE leg1.from_hub_id = 4 AND leg2.to_hub_id = 7;


-- ------------------------------------------------------------
-- 6. COST COLUMN — for comparing route costs later
-- Adds a distance_km field to each connection so the reroute
-- algorithm can weigh "is this new path meaningfully more expensive?"
-- ------------------------------------------------------------
ALTER TABLE hubs_connections
ADD COLUMN distance_km FLOAT;

UPDATE hubs_connections SET distance_km = 246  WHERE from_hub_id = 1 AND to_hub_id = 2; -- Surat -> Ahmedabad
UPDATE hubs_connections SET distance_km = 861  WHERE id = 2; -- Ahmedabad -> Nagpur
UPDATE hubs_connections SET distance_km = 1119 WHERE id = 3; -- Nagpur -> Kolkata
UPDATE hubs_connections SET distance_km = 582  WHERE id = 4; -- Kolkata -> Patna
UPDATE hubs_connections SET distance_km = 1035 WHERE id = 5; -- Kolkata -> Guwahati
UPDATE hubs_connections SET distance_km = 535  WHERE id = 6; -- Guwahati -> Agartala

SELECT * FROM hubs_connections;

-- ============================================================
-- END OF DAY 1-2: SQL FOUNDATIONS COMPLETE
-- Next: Node.js + Prisma to connect this database to real
-- backend code, and rewrite reachability logic as a proper
-- graph traversal function (BFS/Dijkstra).
-- ============================================================
