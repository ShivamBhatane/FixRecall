import { createAccountHandlers } from '@/lib/account/handlers';
import { createDefaultAccountDeps } from '@/lib/account/defaults';
import { runApiRoute } from '@/lib/api/route';

const handlers = createAccountHandlers(createDefaultAccountDeps());

export async function DELETE(request: Request): Promise<Response> {
  return runApiRoute(request, () => handlers.deleteAccount(request));
}
