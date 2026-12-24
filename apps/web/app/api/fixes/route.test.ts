import { describe, expect, it } from 'vitest';

import { GET, POST } from './route';

describe('/api/fixes route', () => {
  it('rejects unauthenticated GET and POST requests', async () => {
    const getResponse = await GET(new Request('http://localhost/api/fixes'));
    expect(getResponse.status).toBe(401);
    await expect(getResponse.json()).resolves.toMatchObject({
      error: { code: 'unauthorized' },
    });

    const postResponse = await POST(
      new Request('http://localhost/api/fixes', { method: 'POST', body: '{}' }),
    );
    expect(postResponse.status).toBe(401);
  });
});
