import type { Instrumentation } from 'next';

/**
 * Server-side error tracking: one structured JSON line per failed render or
 * route, which the log pipeline (Docker / Loki / any collector) can alert on.
 * The digest matches the one shown on the error page.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const error = err as Error & { digest?: string };
  console.error(
    JSON.stringify({
      level: 'error',
      msg: 'request error',
      digest: error.digest,
      error: error.message,
      method: request.method,
      path: request.path.split('?')[0],
      route: context.routePath,
      routeType: context.routeType,
      requestId: request.headers['x-request-id'],
      time: new Date().toISOString(),
    }),
  );
};
