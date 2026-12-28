import { describe, expect, it } from 'vitest';

import { DELETE, OPTIONS, PATCH } from './route';

const context = { params: Promise.resolve({ id: '00000000-0000-4000-8000-000000000001' }) };
const extensionOrigin = 'chrome-extension://efmackldipajpehelcjhanghekbmhoel';

describe('/api/fixes/[id] route', () => {
  it('answers CORS preflight requests from the extension', async () => {
    const response = await OPTIONS(
      new Request('http://localhost:3000/api/fixes/00000000-0000-4000-8000-000000000001', {
        method: 'OPTIONS',
        headers: {
          Origin: extensionOrigin,
          'Access-Control-Request-Method': 'PATCH',
          'Access-Control-Request-Headers': 'authorization,content-type',
        },
      }),
    );

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    expect(response.headers.get('access-control-allow-methods')).toContain('PATCH');
    expect(response.headers.get('access-control-allow-methods')).toContain('DELETE');
  });

  it('rejects unauthenticated PATCH and DELETE requests', async () => {
    const patchResponse = await PATCH(
      new Request('http://localhost/api/fixes/00000000-0000-4000-8000-000000000001', {
        method: 'PATCH',
        headers: { Origin: extensionOrigin },
        body: '{}',
      }),
      context,
    );
    expect(patchResponse.status).toBe(401);
    expect(patchResponse.headers.get('access-control-allow-origin')).toBe(extensionOrigin);

    const deleteResponse = await DELETE(
      new Request('http://localhost/api/fixes/00000000-0000-4000-8000-000000000001', {
        method: 'DELETE',
        headers: { Origin: extensionOrigin },
      }),
      context,
    );
    expect(deleteResponse.status).toBe(401);
    expect(deleteResponse.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
  });
});
