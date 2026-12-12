require('dotenv').config();
const { neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const { PrismaClient } = require('@prisma/client');
const ws = require('ws');
const express = require('express');
const cors = require('cors');

neonConfig.webSocketConstructor = ws;
const connectionString = process.env.DATABASE_URL;
const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });

const app = express();
app.use(cors());
app.use(express.json());

// Settings for the cost comparison (assumed values, change them if you like)
const FEE_PER_EXTRA_KM = 2;   // rupees charged per extra km
const MAX_EXTRA_KM = 1000;    // reject if the new route is this much longer

function findPath(adjacencyList, startHub, targetHub) {
  let queue = [startHub];
  let visited = new Set([startHub]);
  let cameFrom = {};

  while (queue.length > 0) {
    const current = queue.shift();

    if (current === targetHub) {
      let path = [current];
      while (cameFrom[path[0]] !== undefined) {
        path.unshift(cameFrom[path[0]]);
      }
      return path;
    }

    const neighbors = adjacencyList[current] || [];

    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        cameFrom[neighbor] = current;
        queue.push(neighbor);
      }
    }
  }

  return null;
}

function getPathDistance(path, connections) {
  const distanceMap = {};
  for (const c of connections) {
    distanceMap[`${c.fromHubId}-${c.toHubId}`] = c.distanceKm;
  }

  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += distanceMap[`${path[i]}-${path[i + 1]}`];
  }
  return total;
}

async function checkReroute(orderId) {
  const connections = await prisma.hubsConnection.findMany();

  const adjacencyList = {};
  for (const connection of connections) {
    const from = connection.fromHubId;
    const to = connection.toHubId;
    if (!adjacencyList[from]) {
      adjacencyList[from] = [];
    }
    adjacencyList[from].push(to);
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    return { possible: false, path: null, error: 'Order not found' };
  }

  const request = await prisma.rerouteRequest.findFirst({
    where: { ordersId: orderId },
    orderBy: { id: 'desc' }
  });
  if (!request) {
    return { possible: false, path: null, error: 'No reroute request for this order' };
  }

  const targetHub = await prisma.hub.findFirst({
    where: { city: { equals: request.newAddress, mode: 'insensitive' } }
  });
  if (!targetHub) {
    return { possible: false, path: null, error: 'No hub serves that address' };
  }

  const newPath = findPath(adjacencyList, order.currentHubId, targetHub.id);
  if (!newPath) {
    return { possible: false, path: null, decision: 'rejected', reason: 'No route exists from the current hub' };
  }
  const newDistanceKm = getPathDistance(newPath, connections);

  const originalHub = await prisma.hub.findFirst({
    where: { city: { equals: order.destinationAddress, mode: 'insensitive' } }
  });
  const originalPath = originalHub
    ? findPath(adjacencyList, order.currentHubId, originalHub.id)
    : null;

  if (!originalPath) {
    return {
      possible: true,
      path: newPath,
      newDistanceKm,
      decision: 'approved',
      fee: 0,
      reason: 'Original route unknown, so no cost comparison was made'
    };
  }
  const originalDistanceKm = getPathDistance(originalPath, connections);

  const extraKm = newDistanceKm - originalDistanceKm;
  let decision, fee, reason;

  if (extraKm <= 0) {
    decision = 'approved';
    fee = 0;
    reason = 'New route is not longer than the original';
  } else if (extraKm <= MAX_EXTRA_KM) {
    decision = 'approved_with_fee';
    fee = extraKm * FEE_PER_EXTRA_KM;
    reason = `New route is ${extraKm} km longer, so a fee applies`;
  } else {
    decision = 'rejected';
    fee = null;
    reason = `New route is ${extraKm} km longer, above the ${MAX_EXTRA_KM} km limit`;
  }

  return {
    possible: true,
    path: newPath,
    originalPath,
    newDistanceKm,
    originalDistanceKm,
    extraKm,
    decision,
    fee,
    reason
  };
}

app.get('/', (req, res) => {
  res.send('SmartReroute API is running');
});

app.get('/check-reroute/:orderId', async (req, res) => {
  try {
    const orderId = parseInt(req.params.orderId);
    const result = await checkReroute(orderId);
    res.json(result);
  } catch (error) {
    console.error('Error in /check-reroute:', error);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

app.get('/hubs', async (req, res) => {
  const hubs = await prisma.hub.findMany();
  res.json(hubs);
});

app.get('/orders', async (req, res) => {
  const orders = await prisma.order.findMany({
    include: { currentHub: true }
  });
  res.json(orders);
});

app.post('/reroute-request', async (req, res) => {
  try {
    console.log('POST /reroute-request received:', req.body);
    const { orderId, newAddress } = req.body;

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const targetHub = await prisma.hub.findFirst({
      where: { city: { equals: newAddress, mode: 'insensitive' } }
    });
    if (!targetHub) {
      return res.status(400).json({ error: 'No hub serves that address' });
    }

    const request = await prisma.rerouteRequest.create({
      data: { ordersId: orderId, newAddress: newAddress, requestsStatus: 'pending' }
    });

    console.log('Saved request:', request);
    res.status(201).json(request);
  } catch (error) {
    console.error('Error in /reroute-request:', error);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});