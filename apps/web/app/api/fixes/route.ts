import { createDefaultFixesDeps } from '@/lib/fixes/defaults';
import { createFixesHandlers } from '@/lib/fixes/handlers';

const handlers = createFixesHandlers(createDefaultFixesDeps());

export async function GET(request: Request): Promise<Response> {
  return handlers.list(request);
}

export async function POST(request: Request): Promise<Response> {
  return handlers.create(request);
}
