import { describe, expect, it } from 'vitest';

import { DELETE as deleteAccount } from './account/route';
import { GET as exportFixes } from './export/route';
import { PATCH as patchFix, DELETE as deleteFix } from './fixes/[id]/route';
import { GET as listFixes, POST as createFix } from './fixes/route';
import { GET as getMe } from './me/route';
import { POST as search } from './search/route';
import { POST as trackClick } from './search/click/route';

const fixId = '00000000-0000-4000-8000-000000000001';
const searchId = '00000000-0000-4000-8000-000000000099';
const fixContext = { params: Promise.resolve({ id: fixId }) };

interface RouteCase {
  name: string;
  call: (request: Request) => Promise<Response>;
  method: string;
  path: string;
  body?: Record<string, unknown>;
}

const routeCases: RouteCase[] = [
  { name: 'GET /api/me', call: getMe, method: 'GET', path: '/api/me' },
  { name: 'GET /api/fixes', call: listFixes, method: 'GET', path: '/api/fixes' },
  {
    name: 'POST /api/fixes',
    call: createFix,
    method: 'POST',
    path: '/api/fixes',
    body: { title: 'Auth test', errorText: 'Boom', solutionText: '', tags: [] },
  },
  {
    name: 'PATCH /api/fixes/[id]',
    call: (request) => patchFix(request, fixContext),
    method: 'PATCH',
    path: `/api/fixes/${fixId}`,
    body: { title: 'Updated' },
  },
  {
    name: 'DELETE /api/fixes/[id]',
    call: (request) => deleteFix(request, fixContext),
    method: 'DELETE',
    path: `/api/fixes/${fixId}`,
  },
  {
    name: 'POST /api/search',
    call: search,
    method: 'POST',
    path: '/api/search',
    body: { query: 'cors error' },
  },
  {
    name: 'POST /api/search/click',
    call: trackClick,
    method: 'POST',
    path: '/api/search/click',
    body: { searchId, clickedId: fixId },
  },
  { name: 'GET /api/export', call: exportFixes, method: 'GET', path: '/api/export' },
  { name: 'DELETE /api/account', call: deleteAccount, method: 'DELETE', path: '/api/account' },
];

function routeRequest(testCase: RouteCase, authorization?: string): Request {
  const headers = new Headers();
  if (authorization) headers.set('Authorization', authorization);
  if (testCase.body) headers.set('Content-Type', 'application/json');

  return new Request(`http://localhost${testCase.path}`, {
    method: testCase.method,
    headers,
    body: testCase.body ? JSON.stringify(testCase.body) : undefined,
  });
}

describe('protected API routes require a bearer token', () => {
  for (const testCase of routeCases) {
    it(`${testCase.name} rejects a missing Authorization header with 401`, async () => {
      const response = await testCase.call(routeRequest(testCase));

      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toMatchObject({
        error: {
          code: 'unauthorized',
          message: expect.stringContaining('Authorization header'),
        },
      });
    });

    it(`${testCase.name} rejects a non-Bearer Authorization header with 401`, async () => {
      const response = await testCase.call(routeRequest(testCase, 'Basic dXNlcjpwYXNz'));

      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: 'unauthorized' },
      });
    });
  }
});
