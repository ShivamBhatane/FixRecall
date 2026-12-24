import { preflightResponse } from '@/lib/api/cors';
import { runApiRoute } from '@/lib/api/route';
import { createDefaultFixesDeps } from '@/lib/fixes/defaults';
import { createFixesHandlers } from '@/lib/fixes/handlers';

const handlers = createFixesHandlers(createDefaultFixesDeps());

export async function OPTIONS(request: Request): Promise<Response> {
  return preflightResponse(request);
}

export async function GET(request: Request): Promise<Response> {
  return runApiRoute(request, () => handlers.list(request));
}

export async function POST(request: Request): Promise<Response> {
  return runApiRoute(request, () => handlers.create(request));
}
