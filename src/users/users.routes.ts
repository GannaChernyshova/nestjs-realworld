import type { Express } from 'express';
import { AuthService } from '../auth/auth.service';
import { currentUser, loginAuth } from '../auth/passport';
import { json, route } from '../http/route';
import { UserResponse } from '../user/user.dto';
import { UsersService } from './users.service';

export function registerUsersRoutes(
  app: Express,
  users: UsersService,
  auth: AuthService,
) {
  route(
    app,
    'post',
    '/api/users',
    json(
      async (req): Promise<UserResponse> => ({
        user: await auth.getUserWithToken(await users.register(req.body.user)),
      }),
    ),
  );

  route(
    app,
    'post',
    '/api/users/login',
    loginAuth,
    json(
      async (req): Promise<UserResponse> => ({
        user: await auth.getUserWithToken(currentUser(req)),
      }),
    ),
  );
}
