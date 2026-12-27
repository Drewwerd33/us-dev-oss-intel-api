import { ApiError, ApiErrorResponse, ApiSuccessResponse, Env, HandlerResult } from './types';
import { checkAuth } from './middleware/auth';
import { searchNvdCves } from './handlers/nvdCves';
import { getNpmPackage } from './handlers/npmPackage';
import { getPypiPackage } from './handlers/pypiPackage';
import { searchCrates } from './handlers/cratesSearch';
import { searchDockerHub } from './handlers/dockerHub';
import { buildOpenApiSpec } from './openapi';
import { renderLandingHtml } from './landing';
import { buildServerCard, handleMcpRequest } from './mcp';

const EDGE_CACHE_TTL_SECONDS = 300;
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-RapidAPI-Proxy-Secret, Mcp-Session-Id',
  'Access-Control-Expose-Headers': 'X-Cache, X-Latency-Ms',
};

function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...extraHeaders },
  });
}

function errorJson(message: string, status = 500): Response {
  const body: ApiErrorResponse = { ok: false, error: message, status };
  return jsonResponse(body, status);
}

function getParam(url: URL, key: string): string | undefined {
  const v = url.searchParams.get(key);
  return v !== null && v.trim() !== '' ? v.trim() : undefined;
}

async function runDataEndpoint<T>(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  handler: () => Promise<HandlerResult<T>>,
): Promise<Response> {
  const auth = checkAuth(request, env);
  if (!auth.authorized) return errorJson(auth.reason ?? 'Unauthorized', 401);

  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) {
    const hitHeaders = new Headers(cached.headers);
    hitHeaders.set('X-Cache', 'HIT');
    return new Response(cached.body, { status: cached.status, headers: hitHeaders });
  }

  const started = Date.now();
  try {
    const result = await handler();
    const latencyMs = Date.now() - started;
    const body: ApiSuccessResponse<T> = { ok: true, source: result.source, count: result.data.length, latencyMs, data: result.data };
    const resp = jsonResponse(body, 200, {
      'Cache-Control': `public, max-age=${EDGE_CACHE_TTL_SECONDS}, s-maxage=${EDGE_CACHE_TTL_SECONDS}`,
      'X-Cache': 'MISS',
      'X-Latency-Ms': String(latencyMs),
    });
    ctx.waitUntil(cache.put(cacheKey, resp.clone()));
    return resp;
  } catch (err) {
    if (err instanceof ApiError) return errorJson(err.message, err.status);
    return errorJson(err instanceof Error ? err.message : 'Internal server error', 500);
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    const url = new URL(request.url);
    const { pathname, origin } = url;

    if (pathname === '/' || pathname === '/docs') {
      return new Response(renderLandingHtml(origin), {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', ...CORS_HEADERS },
      });
    }
    if (pathname === '/health') {
      return jsonResponse({
        ok: true,
        service: 'us-dev-oss-intel-api',
        version: env.APP_VERSION ?? '1.0.0',
        authEnabled: (env.AUTH_ENABLED ?? 'false').toLowerCase() === 'true',
        cacheTtlSeconds: EDGE_CACHE_TTL_SECONDS,
        endpoints: [
          '/v1/nvd/cves',
          '/v1/npm/package',
          '/v1/pypi/package',
          '/v1/crates/search',
          '/v1/dockerhub/search',
        ],
        mcp: '/mcp',
        openapi: '/openapi.json',
      });
    }
    if (pathname === '/openapi.json') return jsonResponse(buildOpenApiSpec(origin));
    if (pathname === '/.well-known/mcp/server-card.json') return jsonResponse(buildServerCard(origin));
    if (pathname === '/mcp') {
      const auth = checkAuth(request, env);
      if (!auth.authorized) return errorJson(auth.reason ?? 'Unauthorized', 401);
      return handleMcpRequest(request, origin, CORS_HEADERS);
    }
    if (request.method !== 'GET') return errorJson('Method not allowed', 405);

    if (pathname === '/v1/nvd/cves') {
      return runDataEndpoint(request, env, ctx, () =>
        searchNvdCves({
          keyword: getParam(url, 'keyword'),
          cveId: getParam(url, 'cveId') ?? getParam(url, 'cve_id'),
          cvssV3Severity: getParam(url, 'cvssV3Severity') ?? getParam(url, 'severity'),
          limit: getParam(url, 'limit'),
        }),
      );
    }
    if (pathname === '/v1/npm/package') {
      return runDataEndpoint(request, env, ctx, () => getNpmPackage({ name: getParam(url, 'name') }));
    }
    if (pathname === '/v1/pypi/package') {
      return runDataEndpoint(request, env, ctx, () => getPypiPackage({ name: getParam(url, 'name') }));
    }
    if (pathname === '/v1/crates/search') {
      return runDataEndpoint(request, env, ctx, () =>
        searchCrates({ query: getParam(url, 'query') ?? getParam(url, 'q'), limit: getParam(url, 'limit') }),
      );
    }
    if (pathname === '/v1/dockerhub/search') {
      return runDataEndpoint(request, env, ctx, () =>
        searchDockerHub({ query: getParam(url, 'query') ?? getParam(url, 'q'), limit: getParam(url, 'limit') }),
      );
    }
    return errorJson(`Route not found: ${pathname}`, 404);
  },
};
