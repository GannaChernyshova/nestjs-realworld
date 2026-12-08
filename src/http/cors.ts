import type { RequestHandler } from 'express';

// Same policy as the original: any origin, and preflights only allow GET,
// HEAD and POST (so browsers on other origins cannot send PUT or DELETE).
const ALLOWED_METHODS = 'GET,HEAD,POST';

export const cors: RequestHandler = (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (req.method !== 'OPTIONS') {
    next();
    return;
  }

  if (!req.headers.origin || !req.headers['access-control-request-method']) {
    res.status(400).setHeader('Content-Type', 'text/plain');
    res.end('Invalid Preflight Request');
    return;
  }

  res.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS);
  res.setHeader('Vary', 'Access-Control-Request-Headers');
  const requestHeaders = req.headers['access-control-request-headers'];
  if (requestHeaders !== undefined) {
    res.setHeader('Access-Control-Allow-Headers', requestHeaders);
  }
  res.status(204).setHeader('Content-Length', '0');
  res.end();
};
