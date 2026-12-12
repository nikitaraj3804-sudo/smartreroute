require('dotenv').config();
const { neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const { PrismaClient } = require('@prisma/client');
const ws = require('ws');

neonConfig.webSocketConstructor = ws;

const connectionString = process.env.DATABASE_URL;
const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const hubs = await prisma.hub.findMany();
  console.log(hubs);
}

main()
  .catch((error) => console.error(error))
  .finally(() => prisma.$disconnect());