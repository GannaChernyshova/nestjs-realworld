import type { Express } from 'express';
import {
  currentUser,
  currentUserOrNull,
  optionalAuth,
  requireAuth,
} from '../auth/passport';
import { json, route } from '../http/route';
import { toPagedQuery } from '../pagination';
import { MultipleArticlesResponse, SingleArticleResponse } from './article.dto';
import { ArticlesService } from './articles.service';

export function registerArticleRoutes(app: Express, articles: ArticlesService) {
  route(
    app,
    'get',
    '/api/articles',
    optionalAuth,
    json(async (req): Promise<MultipleArticlesResponse> => {
      const [items, count] = await articles.list(
        toPagedQuery(req.query),
        currentUserOrNull(req),
      );
      return { articles: items, articlesCount: count };
    }),
  );

  // Registered before /api/articles/:slug so "feed" is never read as a slug.
  route(
    app,
    'get',
    '/api/articles/feed',
    requireAuth,
    json(async (req): Promise<MultipleArticlesResponse> => {
      const [items, count] = await articles.feed(
        toPagedQuery(req.query),
        currentUser(req),
      );
      return { articles: items, articlesCount: count };
    }),
  );

  route(
    app,
    'get',
    '/api/articles/:slug',
    optionalAuth,
    json(
      async (req): Promise<SingleArticleResponse> => ({
        article: await articles.get(req.params.slug, currentUserOrNull(req)),
      }),
    ),
  );

  route(
    app,
    'post',
    '/api/articles',
    requireAuth,
    json(
      async (req): Promise<SingleArticleResponse> => ({
        article: await articles.create(req.body.article, currentUser(req)),
      }),
    ),
  );

  route(
    app,
    'put',
    '/api/articles/:slug',
    requireAuth,
    json(
      async (req): Promise<SingleArticleResponse> => ({
        article: await articles.update(
          req.params.slug,
          req.body.article,
          currentUser(req),
        ),
      }),
    ),
  );

  route(
    app,
    'delete',
    '/api/articles/:slug',
    requireAuth,
    json(async (req) => ({
      article: await articles.delete(req.params.slug, currentUser(req)),
    })),
  );

  route(
    app,
    'post',
    '/api/articles/:slug/favorite',
    requireAuth,
    json(
      async (req): Promise<SingleArticleResponse> => ({
        article: await articles.favorite(
          req.params.slug,
          true,
          currentUser(req),
        ),
      }),
    ),
  );

  route(
    app,
    'delete',
    '/api/articles/:slug/favorite',
    requireAuth,
    json(
      async (req): Promise<SingleArticleResponse> => ({
        article: await articles.favorite(
          req.params.slug,
          false,
          currentUser(req),
        ),
      }),
    ),
  );
}
