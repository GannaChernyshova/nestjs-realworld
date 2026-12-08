import type { Express, Request, RequestHandler } from 'express';
import { hasUnsupportedMediaType, UNSUPPORTED_MEDIA_TYPE } from './body-parser';
import { badRequest, FrameworkError } from './errors';

// The original router treats a decoded path parameter longer than this as "no route".
const MAX_PARAM_LENGTH = 100;

type Method = 'get' | 'post' | 'put' | 'delete';

export type ApiRequest = Request<Record<string, string>>;

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Registers an API route with the original server's routing rules: exact,
 * case-sensitive paths, and `:name` parameters that may be empty
 * (`GET /api/articles/` reads the article whose slug is "").
 */
export function route(
  app: Express,
  method: Method,
  path: string,
  ...handlers: RequestHandler[]
) {
  const names: string[] = [];
  const pattern = path
    .split('/')
    .map((segment) => {
      if (!segment.startsWith(':')) return escapeRegExp(segment);
      names.push(segment.slice(1));
      return '([^/]*)';
    })
    .join('/');
  const regex = new RegExp(`^${pattern}$`);

  const gate: RequestHandler = (req, _res, next) => {
    if (names.length > 0) {
      const match = regex.exec(req.path) as RegExpExecArray;
      const params: Record<string, string> = {};
      names.forEach((name, i) => {
        params[name] = decodeURIComponent(match[i + 1]);
      });
      if (Object.values(params).some((v) => v.length > MAX_PARAM_LENGTH)) {
        next('route');
        return;
      }
      req.params = params;
    }
    if (hasUnsupportedMediaType(req)) {
      next(new FrameworkError(415, UNSUPPORTED_MEDIA_TYPE));
      return;
    }
    next();
  };

  app[method](regex, gate, ...handlers);
}

/** Sends the handler's result as a 200 JSON response. */
export function json(
  handler: (req: ApiRequest) => Promise<unknown>,
): RequestHandler {
  return async (req, res) => {
    res.status(200).json(await handler(req as ApiRequest));
  };
}

/**
 * Same rules as the original's integer parameter check. The original first
 * coerced the raw text with unary plus (so "" became 0 and " 7" became 7)
 * and only then tested the resulting number.
 */
export function parseIntParam(raw: string): number {
  const value = +raw;
  const isNumeric = /^-?\d+$/.test(String(value)) && isFinite(value);
  if (!isNumeric) {
    throw badRequest('Validation failed (numeric string is expected)');
  }
  return parseInt(String(value), 10);
}
