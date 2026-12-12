require('dotenv').config();
const { neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const { PrismaClient } = require('@prisma/client');
const ws = require('ws');

neonConfig.webSocketConstructor = ws;
const connectionString = process.env.DATABASE_URL;
const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });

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

  const order = await prisma.order.findUnique({
    where: { id: orderId }
  });

  const request = await prisma.rerouteRequest.findFirst({
    where: { ordersId: orderId }
  });

  const targetHub = await prisma.hub.findFirst({
    where: { city: { equals: request.newAddress, mode: 'insensitive' } }
  });

  const path = findPath(adjacencyList, order.currentHubId, targetHub.id);

  if (path) {
    return { possible: true, path: path };
  } else {
    return { possible: false, path: null };
  }
}
async function main() {
  const result = await checkReroute(2);
  console.log(result);
}

main()
  .catch((error) => console.error(error))
  .finally(() => prisma.$disconnect());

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
