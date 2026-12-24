import { describe, expect, it } from 'vitest';

import { GET, OPTIONS, POST } from './route';

const extensionOrigin = 'chrome-extension://efmackldipajpehelcjhanghekbmhoel';

describe('/api/fixes route', () => {
  it('answers CORS preflight requests from the extension', async () => {
    const response = await OPTIONS(
      new Request('http://localhost:3000/api/fixes', {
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

  it('rejects unauthenticated GET and POST requests', async () => {
    const getResponse = await GET(
      new Request('http://localhost/api/fixes', {
        headers: { Origin: extensionOrigin },
      }),
    );
    expect(getResponse.status).toBe(401);
    expect(getResponse.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    await expect(getResponse.json()).resolves.toMatchObject({
      error: { code: 'unauthorized' },
    });

    const postResponse = await POST(
      new Request('http://localhost/api/fixes', {
        method: 'POST',
        headers: { Origin: extensionOrigin },
        body: '{}',
      }),
    );
    expect(postResponse.status).toBe(401);
    expect(postResponse.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
  });
});
