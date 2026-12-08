import type { RequestHandler } from 'express';

/*
 * URL handling of the original Fastify router (find-my-way): the path is
 * decoded with decodeURI before routing, except for reserved characters such
 * as %2F, which stay encoded until a path parameter is decoded. A path that
 * cannot be decoded is rejected with a bare 400 before any other processing
 * (so the response carries no CORS headers).
 */

// Characters where decodeURIComponent(x) !== decodeURI(x): # $ & + , / : ; = ? @ and %.
function isReservedEscape(high: number, low: number): boolean {
  if (high === 50)
    return [53, 51, 52, 54, 66, 98, 67, 99, 70, 102].includes(low);
  if (high === 51) return [65, 97, 66, 98, 68, 100, 70, 102].includes(low);
  return high === 52 && low === 48;
}

/** Returns the routable path and the raw query string. Throws on bad escapes. */
export function decodeRequestPath(url: string): {
  path: string;
  query: string;
} {
  let path = url;
  let shouldDecode = false;
  let query = '';

  for (let i = 1; i < path.length; i++) {
    const charCode = path.charCodeAt(i);
    if (charCode === 37) {
      const high = path.charCodeAt(i + 1);
      const low = path.charCodeAt(i + 2);
      if (!isReservedEscape(high, low)) {
        shouldDecode = true;
      } else {
        // Keep an encoded "%" encoded through decodeURI.
        if (high === 50 && low === 53) {
          shouldDecode = true;
          path = path.slice(0, i + 1) + '25' + path.slice(i + 1);
          i += 2;
        }
        i += 2;
      }
    } else if (charCode === 63 || charCode === 35) {
      query = path.slice(i + 1);
      path = path.slice(0, i);
      break;
    }
  }

  return { path: shouldDecode ? decodeURI(path) : path, query };
}

export const normalizeUrl: RequestHandler = (req, res, next) => {
  let decoded: { path: string; query: string };
  try {
    decoded = decodeRequestPath(req.url);
  } catch {
    const path = req.url.split(/[?#]/, 1)[0];
    const body = JSON.stringify({
      error: 'Bad Request',
      code: 'FST_ERR_BAD_URL',
      message: `'${path}' is not a valid url component`,
      statusCode: 400,
    });
    res.writeHead(400, {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
    return;
  }
  // req.originalUrl keeps the raw URL for error messages.
  req.url = decoded.query ? `${decoded.path}?${decoded.query}` : decoded.path;
  next();
};
