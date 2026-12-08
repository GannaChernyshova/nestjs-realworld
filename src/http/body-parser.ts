import type { Request, RequestHandler } from 'express';
import { parse as parseQueryString } from 'fast-querystring';
import { parse as secureJsonParse } from 'secure-json-parse';
import { FrameworkError } from './errors';

/*
 * Request body handling that reproduces the original Fastify server:
 * - only DELETE, OPTIONS, PATCH, PUT and POST bodies are read;
 * - JSON, text/plain and urlencoded bodies are parsed, up to 1 MiB;
 * - any other content type gets 415, but only on routes that exist
 *   (unknown routes still answer 404), which is why the 415 is raised later
 *   by `route()` rather than here.
 */

const BODY_LIMIT = 1024 * 1024;
const METHODS_WITH_BODY = new Set([
  'DELETE',
  'OPTIONS',
  'PATCH',
  'PUT',
  'POST',
]);

const TOO_LARGE = 'Request body is too large';
const LENGTH_MISMATCH = 'Request body size did not match Content-Length';
const EMPTY_JSON =
  "Body cannot be empty when content-type is set to 'application/json'";
const INVALID_JSON =
  "Body is not valid JSON but content-type is set to 'application/json'";
export const UNSUPPORTED_MEDIA_TYPE = 'Unsupported Media Type';

interface Parser {
  asString: boolean;
  parse(body: string | Buffer): unknown;
}

const parsers = new Map<string, Parser>([
  [
    'application/json',
    {
      asString: false,
      parse(body) {
        if (body.length === 0) throw new FrameworkError(400, EMPTY_JSON);
        try {
          return secureJsonParse(body as Buffer, {
            protoAction: 'error',
            constructorAction: 'error',
          });
        } catch {
          throw new FrameworkError(400, INVALID_JSON);
        }
      },
    },
  ],
  ['text/plain', { asString: true, parse: (body) => body }],
  [
    'application/x-www-form-urlencoded',
    { asString: false, parse: (body) => parseQueryString(body.toString()) },
  ],
]);

const typeNameReg = /^[\w!#$%&'*+.^`|~-]+$/;
const subtypeNameReg = /^[\w!#$%&'*+.^`|~-]+\s*$/;

/** Lower-cased `type/subtype`, or undefined when the header is malformed. */
function mediaTypeOf(header: string): string | undefined {
  if (header === '' || header === 'undefined') return undefined;
  let type: string;
  let subtype: string;
  const paramsIdx = header.indexOf(';');
  if (paramsIdx === -1) {
    const slash = header.indexOf('/');
    if (slash === -1) return undefined;
    type = header.slice(0, slash).trimStart().toLowerCase();
    subtype = header
      .slice(slash + 1)
      .trimEnd()
      .toLowerCase();
  } else {
    const mediaType = header.slice(0, paramsIdx).toLowerCase();
    const slash = mediaType.indexOf('/');
    if (slash === -1) return undefined;
    type = mediaType.slice(0, slash).trimStart();
    subtype = mediaType.slice(slash + 1).trimEnd();
  }
  if (!typeNameReg.test(type) || !subtypeNameReg.test(subtype)) {
    return undefined;
  }
  return `${type}/${subtype}`;
}

const kUnsupportedMediaType = Symbol('unsupportedMediaType');

export function hasUnsupportedMediaType(req: Request): boolean {
  return (
    (req as unknown as Record<symbol, boolean>)[kUnsupportedMediaType] === true
  );
}

export const bodyParser: RequestHandler = (req, res, next) => {
  const contentLength = req.headers['content-length'];

  // Clients often send this header on DELETE requests without a body; treat
  // those requests as having no body at all.
  if (
    req.headers['content-type'] === 'application/json' &&
    (!contentLength || contentLength === '0')
  ) {
    delete req.headers['content-type'];
  }

  if (!METHODS_WITH_BODY.has(req.method)) {
    next();
    return;
  }

  const contentType = req.headers['content-type'];
  let parser: Parser | undefined;
  if (contentType === undefined) {
    const isEmptyBody =
      req.headers['transfer-encoding'] === undefined &&
      (contentLength === undefined || contentLength === '0');
    if (isEmptyBody) {
      next();
      return;
    }
  } else {
    const mediaType = mediaTypeOf(contentType);
    if (mediaType === undefined) {
      next(new FrameworkError(415, UNSUPPORTED_MEDIA_TYPE));
      return;
    }
    parser = parsers.get(mediaType);
  }

  if (!parser) {
    (req as unknown as Record<symbol, boolean>)[kUnsupportedMediaType] = true;
    next();
    return;
  }

  const selected = parser;
  readBody(req, selected.asString, (err, body) => {
    if (err) {
      // The client may still be sending data we will not read.
      res.setHeader('Connection', 'close');
      next(err);
      return;
    }
    try {
      req.body = selected.parse(body as string | Buffer);
    } catch (parseError) {
      res.setHeader('Connection', 'close');
      next(parseError);
      return;
    }
    next();
  });
};

function readBody(
  req: Request,
  asString: boolean,
  done: (err: Error | null, body?: string | Buffer) => void,
) {
  const contentLength = Number(req.headers['content-length']);
  if (contentLength > BODY_LIMIT) {
    done(new FrameworkError(413, TOO_LARGE));
    return;
  }

  let received = 0;
  let text = '';
  const chunks: Buffer[] = [];
  if (asString) req.setEncoding('utf8');

  const cleanup = () => {
    req.removeListener('data', onData);
    req.removeListener('end', onEnd);
    req.removeListener('error', onEnd);
  };

  function onData(chunk: string | Buffer) {
    received +=
      typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length;
    if (received > BODY_LIMIT) {
      cleanup();
      done(new FrameworkError(413, TOO_LARGE));
      return;
    }
    if (typeof chunk === 'string') text += chunk;
    else chunks.push(chunk);
  }

  function onEnd(err?: Error & { statusCode?: number }) {
    cleanup();
    if (err) {
      const status =
        typeof err.statusCode === 'number' && err.statusCode >= 400
          ? err.statusCode
          : 400;
      done(new FrameworkError(status, err.message));
      return;
    }
    if (!Number.isNaN(contentLength) && received !== contentLength) {
      done(new FrameworkError(400, LENGTH_MISMATCH));
      return;
    }
    done(null, asString ? text : Buffer.concat(chunks));
  }

  req.on('data', onData);
  req.on('end', onEnd);
  req.on('error', onEnd);
  req.resume();
}
