import assert from 'node:assert/strict';

const BASE_URL = (process.env.BASE_URL || 'https://us-dev-oss-intel-api.usb2bintel.workers.dev').replace(/\/$/, '');

async function run() {
  console.log(`Testing ${BASE_URL}`);

  const healthRes = await fetch(`${BASE_URL}/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.version, '1.0.0');
  assert.equal(health.endpoints.length, 5);
  console.log('PASS: Health (v1.0.0, 5 endpoints)');

  const docsRes = await fetch(`${BASE_URL}/docs`);
  assert.equal(docsRes.status, 200);
  const docsHtml = await docsRes.text();
  assert.ok(docsHtml.includes('Try It Live Explorer'));
  assert.ok(docsHtml.includes('Connect via MCP'));
  console.log('PASS: /docs Try It Live + MCP copy');

  const oaRes = await fetch(`${BASE_URL}/openapi.json`);
  assert.equal(oaRes.status, 200);
  const oa = await oaRes.json();
  assert.equal(oa.openapi, '3.1.0');
  console.log('PASS: OpenAPI 3.1.0');

  const cardRes = await fetch(`${BASE_URL}/.well-known/mcp/server-card.json`);
  assert.equal(cardRes.status, 200);
  const card = await cardRes.json();
  assert.equal(card.tools.length, 5);
  console.log('PASS: /.well-known/mcp/server-card.json (5 tools)');

  const initRes = await fetch(`${BASE_URL}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  });
  assert.equal(initRes.status, 200);
  assert.equal((await initRes.json()).result.serverInfo.name, 'us-dev-oss-intel-api');
  console.log('PASS: MCP initialize');

  const listRes = await fetch(`${BASE_URL}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
  });
  assert.equal(listRes.status, 200);
  assert.equal((await listRes.json()).result.tools.length, 5);
  console.log('PASS: MCP tools/list (5 tools)');

  const restCases = [
    ['/v1/nvd/cves?keyword=openssl&limit=2', (j) => j.count === 2 && j.data[0].cveId.startsWith('CVE-')],
    ['/v1/npm/package?name=express', (j) => j.count === 1 && j.data[0].name === 'express' && j.data[0].downloadsLastWeek > 0],
    ['/v1/pypi/package?name=fastapi', (j) => j.count === 1 && j.data[0].name.toLowerCase() === 'fastapi' && Boolean(j.data[0].version)],
    ['/v1/crates/search?query=tokio&limit=3', (j) => j.count === 3 && j.data[0].downloads > 0],
    ['/v1/dockerhub/search?query=nginx&limit=3', (j) => j.count === 3 && j.data[0].pullCount > 0],
  ];
  for (const [path, check] of restCases) {
    const r = await fetch(`${BASE_URL}${path}`);
    assert.equal(r.status, 200, `Expected 200 for ${path}, got ${r.status}`);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.ok(check(j), `Validation failed for ${path}`);
    console.log(`PASS: GET ${path} (source=${j.source}, count=${j.count}, X-Cache=${r.headers.get('X-Cache')})`);
  }

  const cacheUrl = `${BASE_URL}/v1/npm/package?name=express`;
  const hitRes = await fetch(cacheUrl);
  assert.equal(hitRes.status, 200);
  assert.equal(hitRes.headers.get('X-Cache'), 'HIT');
  console.log('PASS: Edge Cache X-Cache=HIT');

  const callRes = await fetch(`${BASE_URL}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_pypi_package', arguments: { name: 'pydantic' } },
    }),
  });
  assert.equal(callRes.status, 200);
  const callJson = await callRes.json();
  assert.ok(!callJson.result.isError);
  assert.equal(callJson.result.structuredContent.count, 1);
  console.log('PASS: MCP tools/call (get_pypi_package pydantic)');

  console.log('\nALL LIVE TESTS PASSED!');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
