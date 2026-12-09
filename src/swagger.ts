import express, {
  type Express,
  type RequestHandler,
  type Response,
} from 'express';
import { readFileSync } from 'node:fs';
import { STATUS_CODES } from 'node:http';
import path from 'node:path';
import { FrameworkError, notFound } from './http/errors';

/*
 * Swagger UI and the OpenAPI document. The files under /swagger are the exact
 * output of the original NestJS app; the UI assets come from swagger-ui-dist.
 */

// Compiled code runs from dist/src, source from src; both sit below the repo root.
const ROOT = path.resolve(
  __dirname,
  path.basename(path.dirname(__dirname)) === 'dist' ? '../..' : '..',
);
const SAVED = path.join(ROOT, 'swagger');
const UI_ASSETS = path.dirname(require.resolve('swagger-ui-dist/package.json'));

// An asset path that still climbs out of the asset folder after normalizing
// is refused rather than treated as missing.
const UP_PATH = /(?:^|[\\/])\.\.(?:[\\/]|$)/;

// Headers send() may have set before failing; the original's error response
// carries none of them.
const ASSET_HEADERS = [
  'Accept-Ranges',
  'Cache-Control',
  'Content-Length',
  'Content-Range',
  'Content-Type',
  'ETag',
  'Last-Modified',
];

/*
 * Static-serving failures (for example an unsatisfiable Range) reach the
 * original's exception filter, which answers with a JSON body
 * {"statusCode": code, "message": "<status text>"}.
 */
function toAssetError(err: unknown, res: Response): unknown {
  const e = err as { statusCode?: number; status?: number; message?: string };
  const statusCode = e?.statusCode ?? e?.status;
  if (typeof statusCode !== 'number' || statusCode < 400) return err;
  for (const header of ASSET_HEADERS) res.removeHeader(header);
  const message = e.message || STATUS_CODES[statusCode] || 'Error';
  return new FrameworkError(statusCode, message);
}

const STATIC_CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

function sendFile(type: string, file: string): RequestHandler {
  const body = readFileSync(path.join(SAVED, file));
  return (_req, res) => {
    res.setHeader('Content-Type', type);
    res.send(body);
  };
}

export function registerSwagger(app: Express) {
  const html = sendFile('text/html', 'index.html');
  const htmlForTrailingSlash = sendFile('text/html', 'index-slash.html');
  const serveHtml: RequestHandler = (req, res, next) =>
    req.originalUrl.endsWith('/')
      ? htmlForTrailingSlash(req, res, next)
      : html(req, res, next);
  const initJs = sendFile('application/javascript', 'swagger-ui-init.js');

  app.get('/api/swagger-ui-init.js', initJs);
  app.get('/api/api/swagger-ui-init.js', initJs);
  app.get('/api', serveHtml);
  app.get('/api/index.html', serveHtml);
  app.get('/api/LICENSE', () => {
    throw notFound();
  });
  app.get('/api/', serveHtml);
  app.get(
    '/api-json',
    sendFile('application/json; charset=utf-8', 'openapi.json'),
  );
  app.get('/api-yaml', sendFile('text/yaml', 'openapi.yaml'));

  const assets = express.static(UI_ASSETS, {
    index: false,
    redirect: false,
    setHeaders(res, filePath) {
      res.setHeader(
        'Content-Type',
        STATIC_CONTENT_TYPES[path.extname(filePath)] ??
          'application/octet-stream',
      );
    },
  });
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      const relative = path.normalize(
        '.' + path.sep + decodeURIComponent(req.path),
      );
      if (UP_PATH.test(relative)) {
        next(new FrameworkError(403, 'Forbidden'));
        return;
      }
      assets(req, res, (err) => {
        if (err) {
          next(toAssetError(err, res));
          return;
        }
        next();
      });
      return;
    }
    next();
  });
}
