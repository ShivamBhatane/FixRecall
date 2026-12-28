import { preflightResponse } from '@/lib/api/cors';
import { runApiRoute } from '@/lib/api/route';
import { createDefaultSearchDeps } from '@/lib/search/defaults';
import { createSearchHandlers } from '@/lib/search/handlers';

const handlers = createSearchHandlers(createDefaultSearchDeps());

export async function OPTIONS(request: Request): Promise<Response> {
  return preflightResponse(request);
}

export async function POST(request: Request): Promise<Response> {
  return runApiRoute(request, () => handlers.search(request));
}
