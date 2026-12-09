import type { Request, RequestHandler } from 'express';
import passport from 'passport';
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt';
import { Strategy as LocalStrategy } from 'passport-local';
import { PrismaClient, User } from '../generated/prisma/client';
import { unauthorized } from '../http/errors';
import { AuthService } from './auth.service';

export function configurePassport(auth: AuthService, prisma: PrismaClient) {
  passport.use(
    'jwt',
    new JwtStrategy(
      {
        jwtFromRequest: ExtractJwt.fromAuthHeaderWithScheme('Token'),
        ignoreExpiration: false,
        secretOrKey: process.env.JWT_SECRET ?? 'defaultSecret',
      },
      (payload: { sub: number }, done) => {
        prisma.user.findUnique({ where: { id: payload.sub } }).then(
          (user) => done(null, user),
          (err) => done(err, false),
        );
      },
    ),
  );

  passport.use(
    'local',
    new LocalStrategy(
      { usernameField: 'user[email]', passwordField: 'user[password]' },
      (email, password, done) => {
        auth
          .validateUser(email, password)
          .then((user) => {
            if (!user) throw unauthorized();
            done(null, user);
          })
          .catch((err) => done(err, false));
      },
    ),
  );
}

function authenticate(strategy: string, optional: boolean): RequestHandler {
  return (req, res, next) => {
    passport.authenticate(
      strategy,
      { session: false },
      (err: unknown, user: User | false) => {
        if (optional) {
          req.user = user || undefined;
          next();
          return;
        }
        if (err || !user) {
          next(err || unauthorized());
          return;
        }
        req.user = user;
        next();
      },
    )(req, res, next);
  };
}

/** Requires a valid `Authorization: Token <jwt>` header. */
export const requireAuth = authenticate('jwt', false);

/** Uses the token when it is valid; otherwise continues as a guest. */
export const optionalAuth = authenticate('jwt', true);

/** Checks `user.email` and `user.password` from the request body. */
export const loginAuth = authenticate('local', false);

export function currentUser(req: Request): User {
  return req.user as User;
}

export function currentUserOrNull(req: Request): User | null {
  return (req.user as User | undefined) ?? null;
}
