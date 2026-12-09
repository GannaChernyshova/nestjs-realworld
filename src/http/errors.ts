import type { ErrorRequestHandler, RequestHandler } from 'express';
import { STATUS_CODES } from 'node:http';
import type { Duplex } from 'node:stream';
import { Prisma } from '../generated/prisma/client';

/** Errors raised by application code. The body is sent as-is. */
export class HttpException extends Error {
  constructor(
    readonly status: number,
    readonly body: Record<string, unknown>,
  ) {
    super(String(body.message));
  }
}

export const badRequest = (message: string) =>
  new HttpException(400, { message, error: 'Bad Request', statusCode: 400 });

export const unauthorized = () =>
  new HttpException(401, { message: 'Unauthorized', statusCode: 401 });

export const notFound = () =>
  new HttpException(404, { message: 'Not Found', statusCode: 404 });

/** Errors raised by the HTTP layer itself, such as body parsing. */
export class FrameworkError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

/*
 * Handles request-level protocol errors (oversized headers, parse failures,
 * timeouts) exactly like the original server: a JSON body written straight
 * to the socket, then the socket is closed.
 */
export function clientErrorHandler(
  err: NodeJS.ErrnoException & { statusCode?: number },
  socket: Duplex,
) {
  if (err.code === 'ECONNRESET' || socket.destroyed) {
    return;
  }

  let statusCode: number;
  let message: string;
  if (err.code === 'ERR_HTTP_REQUEST_TIMEOUT') {
    statusCode = 408;
    message = 'Client Timeout';
  } else if (err.code === 'HPE_HEADER_OVERFLOW') {
    statusCode = 431;
    message = 'Exceeded maximum allowed HTTP header size';
  } else {
    statusCode = 400;
    message = 'Client Error';
  }

  const body = `{"error":"${STATUS_CODES[statusCode]}","message":"${message}","statusCode":${statusCode}}`;
  if (socket.writable) {
    socket.write(
      `HTTP/1.1 ${statusCode} ${STATUS_CODES[statusCode]}\r\n` +
        `Content-Length: ${body.length}\r\n` +
        'Content-Type: application/json\r\n' +
        `\r\n${body}`,
    );
  }
  socket.destroy(err);
}
export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    message: `Cannot ${req.method} ${req.originalUrl}`,
    error: 'Not Found',
    statusCode: 404,
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof HttpException) {
    res.status(err.status).json(err.body);
    return;
  }

  if (err instanceof FrameworkError) {
    res
      .status(err.statusCode)
      .json({ statusCode: err.statusCode, message: err.message });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // "Record not found" (findUniqueOrThrow, update/delete of a missing row).
    if (err.code === 'P2025') {
      res.status(404).json({ statusCode: 404, message: err.message });
      return;
    }
    console.error(err);
    res.status(500).json({
      statusCode: 500,
      code: err.code,
      error: 'Internal Server Error',
      message: err.message,
    });
    return;
  }

  console.error(err);
  res.status(500).json({ statusCode: 500, message: 'Internal server error' });
};
