import type { Express } from 'express';
import { AuthService } from '../auth/auth.service';
import { currentUser, requireAuth } from '../auth/passport';
import { json, route } from '../http/route';
import { UserResponse } from './user.dto';
import { UserService } from './user.service';

export function registerUserRoutes(
  app: Express,
  users: UserService,
  auth: AuthService,
) {
  route(
    app,
    'get',
    '/api/user',
    requireAuth,
    json(
      async (req): Promise<UserResponse> => ({
        user: await auth.getUserWithToken(currentUser(req)),
      }),
    ),
  );

  route(
    app,
    'put',
    '/api/user',
    requireAuth,
    json(
      async (req): Promise<UserResponse> => ({
        user: await auth.getUserWithToken(
          await users.update(req.body.user, currentUser(req)),
        ),
      }),
    ),
  );
}
