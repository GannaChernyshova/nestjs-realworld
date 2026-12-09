import type { Express } from 'express';
import {
  currentUser,
  currentUserOrNull,
  optionalAuth,
  requireAuth,
} from '../auth/passport';
import { json, route } from '../http/route';
import { ProfileResponse } from './profile.dto';
import { ProfilesService } from './profiles.service';

export function registerProfileRoutes(app: Express, profiles: ProfilesService) {
  route(
    app,
    'get',
    '/api/profiles/:username',
    optionalAuth,
    json(
      async (req): Promise<ProfileResponse> => ({
        profile: await profiles.get(
          req.params.username,
          currentUserOrNull(req),
        ),
      }),
    ),
  );

  route(
    app,
    'post',
    '/api/profiles/:username/follow',
    requireAuth,
    json(
      async (req): Promise<ProfileResponse> => ({
        profile: await profiles.follow(
          req.params.username,
          true,
          currentUser(req),
        ),
      }),
    ),
  );

  route(
    app,
    'delete',
    '/api/profiles/:username/follow',
    requireAuth,
    json(
      async (req): Promise<ProfileResponse> => ({
        profile: await profiles.follow(
          req.params.username,
          false,
          currentUser(req),
        ),
      }),
    ),
  );
}
