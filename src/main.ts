import 'dotenv/config';
import { createApp } from './app';
import { clientErrorHandler } from './http/errors';
import { prisma } from './prisma';

async function bootstrap() {
  await prisma.$connect();
  const app = createApp();
  const server = app.listen(3000, '0.0.0.0', () => {
    console.log('Conduit API listening on http://0.0.0.0:3000');
  });
  server.on('clientError', clientErrorHandler);
  server.on('error', (err) => {
    console.error(err);
    process.exit(1);
  });
}
bootstrap();
