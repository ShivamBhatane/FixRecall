import { NextResponse } from 'next/server';

import { getSupabaseConfig, isSupabaseConfigured } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const HEALTH_TIMEOUT_MS = 5000;
const NO_STORE = { 'Cache-Control': 'no-store' };

function responseBody(
  status: 'ok' | 'degraded' | 'not_configured',
  auth: 'ok' | 'unavailable' | 'not_configured',
  database: 'ok' | 'unavailable' | 'not_configured',
) {
  return {
    status,
    auth,
    database,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Public keep-alive and uptime check. It pings Supabase Auth and PostgREST so
 * a weekly GitHub Actions job keeps a free Supabase project active without
 * exposing any server-only secret. The database probe may return 401 because
 * anonymous access is revoked by RLS; any non-5xx response proves reachability.
 */
export async function GET(): Promise<Response> {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(responseBody('not_configured', 'not_configured', 'not_configured'), {
      status: 503,
      headers: NO_STORE,
    });
  }

  const { url, publishableKey } = getSupabaseConfig();
  const signal = () => AbortSignal.timeout(HEALTH_TIMEOUT_MS);

  try {
    const [authResponse, databaseResponse] = await Promise.all([
      fetch(`${url}/auth/v1/health`, {
        headers: { apikey: publishableKey },
        cache: 'no-store',
        signal: signal(),
      }),
      fetch(`${url}/rest/v1/fixes?select=id&limit=1`, {
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
        },
        cache: 'no-store',
        signal: signal(),
      }),
    ]);

    const authOk = authResponse.ok;
    const databaseReachable = databaseResponse.status < 500;

    if (!authOk || !databaseReachable) {
      return NextResponse.json(
        responseBody(
          'degraded',
          authOk ? 'ok' : 'unavailable',
          databaseReachable ? 'ok' : 'unavailable',
        ),
        { status: 503, headers: NO_STORE },
      );
    }

    return NextResponse.json(responseBody('ok', 'ok', 'ok'), { status: 200, headers: NO_STORE });
  } catch (error) {
    console.warn('[FixRecall] Health check could not reach Supabase.', error);
    return NextResponse.json(responseBody('degraded', 'unavailable', 'unavailable'), {
      status: 503,
      headers: NO_STORE,
    });
  }
}
