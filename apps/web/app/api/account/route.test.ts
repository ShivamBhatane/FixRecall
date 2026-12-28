import { describe, expect, it } from 'vitest';

import { DELETE } from './route';

describe('/api/account route', () => {
  it('rejects unauthenticated DELETE requests with the shared error shape', async () => {
    const response = await DELETE(
      new Request('http://localhost/api/account', { method: 'DELETE' }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'unauthorized' },
    });
  });
});
