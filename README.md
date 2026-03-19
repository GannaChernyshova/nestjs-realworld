# Conduit API

NestJS + Express backend implementing the [RealWorld](https://github.com/gothinkster/realworld) "Conduit" spec — a Medium-style blogging platform with users, articles, comments, tags, and profiles.

## Architecture

The app follows NestJS conventions with a modular structure:

- **Modules** — each feature (`articles`, `users`, `profiles`, `auth`, `tags`) is a self-contained NestJS module with its own controller, service, and DTOs
- **ORM** — TypeORM with PostgreSQL. Models use decorators (`@Entity`, `@Column`, `@ManyToMany`) and repositories are injected via `@InjectRepository()`
- **Auth** — Passport.js with `express-session` middleware for session-based auth. JWT is only used for the API token response field, not for request authentication
- **Validation** — `class-validator` decorators on DTOs, enforced by NestJS `ValidationPipe`
- **Error handling** — custom `ExceptionFilter` catches Prisma/TypeORM errors and maps them to RealWorld-compatible JSON error responses

### Key files

| Path | Purpose |
|------|---------|
| `src/app.module.ts` | Root module — imports all feature modules |
| `src/auth/` | Auth module with Passport local strategy + session guard |
| `src/articles/` | Articles CRUD + favorites + feed |
| `src/profiles/` | User profiles + follow/unfollow |
| `src/config/` | TypeORM database configuration |
| `src/middleware/auth.middleware.ts` | Express middleware that extracts user from session |

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 14+ (or use Docker: `docker-compose up -d`)

### Install and run

```sh
npm install
cp .env.example .env          # configure your PostgreSQL connection string
npm run typeorm:migrate        # run database migrations
npm run seed                   # populate with sample data
npm run start:dev              # starts on http://localhost:3000
```

### Environment variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://conduit:conduit@localhost:5432/conduit` |
| `SESSION_SECRET` | Express session signing key | `keyboard-cat` |
| `JWT_SECRET` | Secret for generating API tokens | `secret-key` |
| `PORT` | Server port | `3000` |

### API documentation

Swagger docs available at `http://localhost:3000/docs` after starting the server.

## Testing

```sh
npm run test           # unit tests
npm run test:e2e       # end-to-end tests against running server
npm run test:cov       # coverage report
```
