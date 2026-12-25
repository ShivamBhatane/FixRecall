import { describe, expect, it } from 'vitest';

import { OPTIONS, POST } from './route';

const extensionOrigin = 'chrome-extension://efmackldipajpehelcjhanghekbmhoel';

describe('/api/search/click route', () => {
  it('answers CORS preflight requests from the extension', async () => {
    const response = await OPTIONS(
      new Request('http://localhost:3000/api/search/click', {
        method: 'OPTIONS',
        headers: {
          Origin: extensionOrigin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'authorization,content-type',
        },
      }),
    );

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    expect(response.headers.get('access-control-allow-methods')).toContain('POST');
    expect(response.headers.get('access-control-allow-headers')).toContain('Authorization');
  });

  it('rejects unauthenticated POST requests with CORS headers and the shared error shape', async () => {
    const response = await POST(
      new Request('http://localhost/api/search/click', {
        method: 'POST',
        headers: { Origin: extensionOrigin, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          searchId: '00000000-0000-4000-8000-000000000099',
          clickedId: '00000000-0000-4000-8000-000000000001',
        }),
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'unauthorized' },
    });
  });
});
