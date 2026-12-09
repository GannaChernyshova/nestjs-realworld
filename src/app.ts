import express, { type Express } from 'express';
import { parse as parseQueryString } from 'fast-querystring';
import { registerArticleRoutes } from './articles/articles.routes';
import { ArticlesService } from './articles/articles.service';
import { registerCommentRoutes } from './articles/comments/comments.routes';
import { CommentsService } from './articles/comments/comments.service';
import { AuthService } from './auth/auth.service';
import { configurePassport } from './auth/passport';
import { PrismaClient } from './generated/prisma/client';
import { bodyParser } from './http/body-parser';
import { cors } from './http/cors';
import { errorHandler, notFoundHandler } from './http/errors';
import { normalizeUrl } from './http/url';
import { prisma as defaultPrisma } from './prisma';
import { registerProfileRoutes } from './profiles/profiles.routes';
import { ProfilesService } from './profiles/profiles.service';
import { registerSwagger } from './swagger';
import { registerTagRoutes } from './tags/tags.routes';
import { TagsService } from './tags/tags.service';
import { registerUserRoutes } from './user/user.routes';
import { UserService } from './user/user.service';
import { registerUsersRoutes } from './users/users.routes';
import { UsersService } from './users/users.service';

export function createApp(prisma: PrismaClient = defaultPrisma): Express {
  const auth = new AuthService(prisma);
  configurePassport(auth, prisma);

  const app = express();
  // Routing and response settings that match the original Fastify server.
  app.disable('x-powered-by');
  app.set('etag', false);
  app.set('strict routing', true);
  app.set('case sensitive routing', true);
  app.set('query parser', (query: string) => parseQueryString(query));

  app.use(normalizeUrl);
  app.use(cors);
  app.use(bodyParser);

  registerTagRoutes(app, new TagsService(prisma));
  registerArticleRoutes(app, new ArticlesService(prisma));
  registerCommentRoutes(app, new CommentsService(prisma));
  registerProfileRoutes(app, new ProfilesService(prisma));
  registerUserRoutes(app, new UserService(prisma), auth);
  registerUsersRoutes(app, new UsersService(prisma), auth);
  registerSwagger(app);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
