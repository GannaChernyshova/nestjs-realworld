import type { Express } from 'express';
import {
  currentUser,
  currentUserOrNull,
  optionalAuth,
  requireAuth,
} from '../../auth/passport';
import { json, parseIntParam, route } from '../../http/route';
import { MultipleCommentsResponse, SingleCommentResponse } from './comment.dto';
import { CommentsService } from './comments.service';

export function registerCommentRoutes(app: Express, comments: CommentsService) {
  route(
    app,
    'get',
    '/api/articles/:slug/comments',
    optionalAuth,
    json(
      async (req): Promise<MultipleCommentsResponse> => ({
        comments: await comments.list(req.params.slug, currentUserOrNull(req)),
      }),
    ),
  );

  route(
    app,
    'post',
    '/api/articles/:slug/comments',
    requireAuth,
    json(
      async (req): Promise<SingleCommentResponse> => ({
        comment: await comments.create(
          req.params.slug,
          req.body.comment,
          currentUser(req),
        ),
      }),
    ),
  );

  route(
    app,
    'delete',
    '/api/articles/:slug/comments/:commentId',
    requireAuth,
    json(async (req) => ({
      comment: await comments.delete(
        req.params.slug,
        parseIntParam(req.params.commentId),
        currentUser(req),
      ),
    })),
  );
}
