import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/prisma';

const app = createApp();
const token = (t: string) => ({ Authorization: `Token ${t}` });

async function register(name: string) {
  const res = await request(app)
    .post('/api/users')
    .send({
      user: { username: name, email: `${name}@test.io`, password: 'pass1234' },
    })
    .expect(200);
  return res.body.user.token as string;
}

let alice: string;
let bob: string;

beforeAll(async () => {
  await prisma.comment.deleteMany();
  await prisma.article.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.user.deleteMany();
  alice = await register('alice');
  bob = await register('bob');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('users and auth', () => {
  it('logs in and returns the user with a token', async () => {
    const res = await request(app)
      .post('/api/users/login')
      .send({ user: { email: 'alice@test.io', password: 'pass1234' } })
      .expect(200);
    expect(Object.keys(res.body.user)).toEqual([
      'username',
      'email',
      'bio',
      'image',
      'token',
    ]);
  });

  it('rejects a wrong password with 401', async () => {
    await request(app)
      .post('/api/users/login')
      .send({ user: { email: 'alice@test.io', password: 'nope' } })
      .expect(401, { message: 'Unauthorized', statusCode: 401 });
  });

  it('accepts the Token scheme case-insensitively and rejects Bearer', async () => {
    await request(app)
      .get('/api/user')
      .set('Authorization', `token ${alice}`)
      .expect(200);
    await request(app)
      .get('/api/user')
      .set('Authorization', `Bearer ${alice}`)
      .expect(401);
  });

  it('returns 500 for a duplicate username (preserved bug)', async () => {
    await request(app)
      .post('/api/users')
      .send({
        user: { username: 'alice', email: 'other@test.io', password: 'x' },
      })
      .expect(500);
  });
});

describe('articles', () => {
  it('creates, reads, lists, and favorites an article', async () => {
    const created = await request(app)
      .post('/api/articles')
      .set(token(alice))
      .send({
        article: {
          title: 'Hello World',
          description: 'd',
          body: 'b',
          tagList: ['greeting'],
        },
      })
      .expect(200);
    expect(created.body.article.slug).toBe('hello-world');
    expect(Object.keys(created.body.article)[0]).toBe('tagList');

    await request(app)
      .post('/api/articles/hello-world/favorite')
      .set(token(bob))
      .expect(200);

    const list = await request(app)
      .get('/api/articles?tag=greeting')
      .set(token(bob))
      .expect(200);
    expect(list.body.articlesCount).toBe(1);
    expect(list.body.articles[0]).toMatchObject({
      favorited: true,
      favoritesCount: 1,
    });

    const tags = await request(app).get('/api/tags').expect(200);
    expect(tags.body).toEqual({ tags: ['greeting'] });
  });

  it('returns 500 when tagList is missing but still stores the article (preserved bug)', async () => {
    await request(app)
      .post('/api/articles')
      .set(token(alice))
      .send({ article: { title: 'No Tags', description: 'd', body: 'b' } })
      .expect(500, { statusCode: 500, message: 'Internal server error' });
    await request(app).get('/api/articles/no-tags').expect(200);
  });

  it('returns Prisma text in 404 responses for unknown slugs (preserved bug)', async () => {
    const res = await request(app).get('/api/articles/missing').expect(404);
    expect(res.body.statusCode).toBe(404);
    expect(res.body.message).toContain('No record was found for a query.');
  });
});

describe('comments', () => {
  it('adds and deletes a comment', async () => {
    const res = await request(app)
      .post('/api/articles/hello-world/comments')
      .set(token(bob))
      .send({ comment: { body: 'nice' } })
      .expect(200);
    await request(app)
      .delete(`/api/articles/hello-world/comments/${res.body.comment.id}`)
      .set(token(bob))
      .expect(200, {});
  });

  it('treats an empty comment id as 0 and a non-numeric id as invalid', async () => {
    const empty = await request(app)
      .delete('/api/articles/hello-world/comments/')
      .set(token(alice))
      .expect(404);
    expect(empty.body.message).toContain('comment.findUniqueOrThrow()');
    await request(app)
      .delete('/api/articles/hello-world/comments/abc')
      .set(token(alice))
      .expect(400, {
        message: 'Validation failed (numeric string is expected)',
        error: 'Bad Request',
        statusCode: 400,
      });
  });
});

describe('framework behavior', () => {
  it('answers unknown routes like the original', async () => {
    await request(app).get('/api/nothing').expect(404, {
      message: 'Cannot GET /api/nothing',
      error: 'Not Found',
      statusCode: 404,
    });
  });

  it('allows only GET, HEAD, and POST in CORS preflights (preserved bug)', async () => {
    const res = await request(app)
      .options('/api/user')
      .set('Origin', 'http://example.com')
      .set('Access-Control-Request-Method', 'PUT')
      .expect(204);
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.headers['access-control-allow-methods']).toBe('GET,HEAD,POST');
  });

  it('serves the saved OpenAPI document', async () => {
    const res = await request(app).get('/api-json').expect(200);
    expect(res.body.openapi).toBeDefined();
    expect(Object.keys(res.body.paths)).toHaveLength(12);
  });
});
