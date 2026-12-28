import { describe, expect, it } from 'vitest';

import { GET } from './route';

describe('/api/export route', () => {
  it('rejects unauthenticated GET requests with the shared error shape', async () => {
    const response = await GET(new Request('http://localhost/api/export'));

    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'unauthorized' },
    });
  });
});
