import { searchNvdCves } from './handlers/nvdCves';
import { getNpmPackage } from './handlers/npmPackage';
import { getPypiPackage } from './handlers/pypiPackage';
import { searchCrates } from './handlers/cratesSearch';
import { searchDockerHub } from './handlers/dockerHub';

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'search_nvd_cves',
    description: 'Search NIST NVD CVE 2.0 security vulnerabilities by keyword, CVE ID, or CVSS v3 severity (LOW, MEDIUM, HIGH, CRITICAL).',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: { type: 'string', default: 'openssl', description: 'Keyword search (ignored if cve_id provided)' },
        cve_id: { type: 'string', description: 'Exact CVE ID (e.g. CVE-2024-3094)' },
        severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], description: 'Optional CVSS v3 severity filter' },
        limit: { type: 'integer', minimum: 1, maximum: 25, default: 10 },
      },
    },
  },
  {
    name: 'get_npm_package',
    description: 'Fetch latest npm registry metadata plus last-week and last-month download counts for an npm package.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', default: 'express', description: 'npm package name (e.g. express, react, @types/node)' },
      },
    },
  },
  {
    name: 'get_pypi_package',
    description: 'Fetch PyPI Python package metadata including latest version, summary, author, license, requires_python, project URLs, and release date.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', default: 'fastapi', description: 'PyPI package name (e.g. fastapi, pydantic, torch)' },
      },
    },
  },
  {
    name: 'search_crates',
    description: 'Search Rust crates on Crates.io for newest version, total/recent downloads, description, and repository URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', default: 'tokio', description: 'Crate search query' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
      },
    },
  },
  {
    name: 'search_dockerhub',
    description: 'Search public Docker Hub container repositories for pull counts, star counts, official status, and descriptions.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', default: 'nginx', description: 'Docker Hub search query' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
      },
    },
  },
];

export function buildServerCard(origin: string) {
  return {
    serverInfo: {
      name: 'us-dev-oss-intel-api',
      title: 'US Dev, Cybersecurity & OSS Registry Intel API',
      version: '1.0.0',
      description: 'Live NIST NVD CVEs, npm & PyPI package stats, Crates.io Rust crates & Docker Hub search via REST & MCP.',
    },
    transport: { type: 'streamable-http', endpoint: `${origin}/mcp` },
    capabilities: { tools: {} },
    tools: MCP_TOOLS,
  };
}

function sArg(args: Record<string, unknown>, k: string): string | undefined {
  const v = args[k];
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
}
function nArg(args: Record<string, unknown>, k: string): number | undefined {
  const v = args[k];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

async function executeTool(name: string, args: Record<string, unknown>) {
  switch (name) {
    case 'search_nvd_cves':
      return searchNvdCves({
        keyword: sArg(args, 'keyword'),
        cveId: sArg(args, 'cve_id'),
        cvssV3Severity: sArg(args, 'severity'),
        limit: nArg(args, 'limit'),
      });
    case 'get_npm_package':
      return getNpmPackage({ name: sArg(args, 'name') });
    case 'get_pypi_package':
      return getPypiPackage({ name: sArg(args, 'name') });
    case 'search_crates':
      return searchCrates({ query: sArg(args, 'query'), limit: nArg(args, 'limit') });
    case 'search_dockerhub':
      return searchDockerHub({ query: sArg(args, 'query'), limit: nArg(args, 'limit') });
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function handleMcpRequest(request: Request, origin: string, corsHeaders: Record<string, string>): Promise<Response> {
  if (request.method === 'GET') {
    return new Response(
      JSON.stringify({
        ok: true,
        protocol: 'mcp-streamable-http',
        serverInfo: buildServerCard(origin).serverInfo,
        endpoint: `${origin}/mcp`,
        tools: MCP_TOOLS.map((t) => t.name),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders } },
    );
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
  let body: { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response(
      JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }),
      { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } },
    );
  }

  // A JSON body of `null`, an array, or a primitive parses fine but is not a JSON-RPC request object.
  // Reject it with -32600 instead of dereferencing it (which threw and surfaced as a Cloudflare 1101 / HTTP 500).
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return new Response(
      JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: body must be a single JSON-RPC request object' } }),
      { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders } },
    );
  }
  const id = body.id ?? null;
  const method = body.method ?? '';
  const reply = (result: unknown) =>
    new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders },
    });
  const rpcError = (code: number, message: string) =>
    new Response(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders },
    });

  if (method === 'initialize') {
    return reply({
      protocolVersion: '2025-03-26',
      capabilities: { tools: {} },
      serverInfo: { name: 'us-dev-oss-intel-api', version: '1.0.0' },
    });
  }
  if (method === 'notifications/initialized') return new Response(null, { status: 202, headers: corsHeaders });
  if (method === 'ping') return reply({});
  if (method === 'tools/list') return reply({ tools: MCP_TOOLS });
  if (method === 'tools/call') {
    const params = body.params ?? {};
    const toolName = typeof params.name === 'string' ? params.name : '';
    const toolArgs = (typeof params.arguments === 'object' && params.arguments !== null
      ? params.arguments
      : {}) as Record<string, unknown>;
    try {
      const started = Date.now();
      const result = await executeTool(toolName, toolArgs);
      const payload = { ok: true, source: result.source, count: result.data.length, latencyMs: Date.now() - started, data: result.data };
      return reply({ content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], structuredContent: payload });
    } catch (err) {
      return reply({
        isError: true,
        content: [{ type: 'text', text: `Error executing ${toolName}: ${err instanceof Error ? err.message : String(err)}` }],
      });
    }
  }
  return rpcError(-32601, `Method not found: ${method}`);
}
