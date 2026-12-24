import { describe, expect, it } from 'vitest';

import { DELETE, PATCH } from './route';

const context = { params: Promise.resolve({ id: '00000000-0000-4000-8000-000000000001' }) };

describe('/api/fixes/[id] route', () => {
  it('rejects unauthenticated PATCH and DELETE requests', async () => {
    const patchResponse = await PATCH(
      new Request('http://localhost/api/fixes/00000000-0000-4000-8000-000000000001', {
        method: 'PATCH',
        body: '{}',
      }),
      context,
    );
    expect(patchResponse.status).toBe(401);

    const deleteResponse = await DELETE(
      new Request('http://localhost/api/fixes/00000000-0000-4000-8000-000000000001', {
        method: 'DELETE',
      }),
      context,
    );
    expect(deleteResponse.status).toBe(401);
  });
});
