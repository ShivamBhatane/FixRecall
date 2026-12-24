import { createDefaultFixesDeps } from '@/lib/fixes/defaults';
import { createFixItemHandlers, type FixRouteContext } from '@/lib/fixes/handlers';

const handlers = createFixItemHandlers(createDefaultFixesDeps());

export async function PATCH(request: Request, context: FixRouteContext): Promise<Response> {
  return handlers.update(request, context);
}

export async function DELETE(request: Request, context: FixRouteContext): Promise<Response> {
  return handlers.remove(request, context);
}
