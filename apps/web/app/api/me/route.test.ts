import { describe, expect, it } from 'vitest';

import { GET } from './route';

describe('GET /api/me', () => {
  it('returns the shared 401 error shape when no token is sent', async () => {
    const response = await GET(new Request('http://localhost/api/me'));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'unauthorized',
        message: expect.stringContaining('Authorization header'),
      },
    });
  });

  it('rejects a non-Bearer Authorization header', async () => {
    const response = await GET(
      new Request('http://localhost/api/me', { headers: { Authorization: 'Basic abc' } }),
    );

    expect(response.status).toBe(401);
  });
});
