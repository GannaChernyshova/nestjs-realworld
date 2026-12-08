import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './generated/prisma/client';

function createPrismaClient() {
  const dbPath = (process.env.DATABASE_URL || 'file:./dev.db').replace(
    'file:',
    '',
  );
  const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
  return new PrismaClient({ adapter });
}

export const prisma = createPrismaClient();
