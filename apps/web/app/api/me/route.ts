import { authenticateRequest } from '@/lib/api-auth';

export async function GET(request: Request) {
  const auth = await authenticateRequest(request);

  if (!auth.ok) {
    return auth.response;
  }

  return Response.json(
    {
      user: {
        id: auth.user.id,
        email: auth.user.email,
      },
    },
    {
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}
