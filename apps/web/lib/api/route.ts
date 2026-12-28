import { apiError } from './errors';
import { withCors } from './cors';

/**
 * Runs an API route handler and guarantees CORS headers on both normal
 * responses and unexpected thrown errors. Without this, a thrown error turns
 * into a CORS failure in the extension instead of a readable error envelope.
 */
export async function runApiRoute(
  request: Request,
  handler: () => Promise<Response>,
): Promise<Response> {
  try {
    return withCors(request, await handler());
  } catch (error) {
    console.error('[FixRecall] Unhandled error in an API route.', error);
    return withCors(
      request,
      apiError(
        500,
        'internal_error',
        'Something went wrong while handling the request. Please try again.',
      ),
    );
  }
}
