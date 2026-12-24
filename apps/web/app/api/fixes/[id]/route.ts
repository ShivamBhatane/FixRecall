import { preflightResponse } from '@/lib/api/cors';
import { runApiRoute } from '@/lib/api/route';
import { createDefaultFixesDeps } from '@/lib/fixes/defaults';
import { createFixItemHandlers, type FixRouteContext } from '@/lib/fixes/handlers';

const handlers = createFixItemHandlers(createDefaultFixesDeps());

export async function OPTIONS(request: Request): Promise<Response> {
  return preflightResponse(request);
}

export async function PATCH(request: Request, context: FixRouteContext): Promise<Response> {
  return runApiRoute(request, () => handlers.update(request, context));
}

export async function DELETE(request: Request, context: FixRouteContext): Promise<Response> {
  return runApiRoute(request, () => handlers.remove(request, context));
}
