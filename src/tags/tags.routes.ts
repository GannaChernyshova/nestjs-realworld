import type { Express } from 'express';
import { json, route } from '../http/route';
import { TagsService } from './tags.service';

export interface TagsResponse {
  tags: string[];
}

export function registerTagRoutes(app: Express, tags: TagsService) {
  route(
    app,
    'get',
    '/api/tags',
    json(async (): Promise<TagsResponse> => ({ tags: await tags.list() })),
  );
}
