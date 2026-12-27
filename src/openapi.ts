export function buildOpenApiSpec(origin: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'US Dev, Cybersecurity & OSS Registry Intel API',
      version: '1.0.0',
      description:
        'Live, zero-API-key NIST NVD CVEs, npm & PyPI package intelligence, Crates.io Rust crates, and Docker Hub repository search via REST & Streamable HTTP MCP.',
    },
    servers: [{ url: origin }],
    paths: {
      '/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },
      '/v1/nvd/cves': {
        get: {
          summary: 'Search NIST NVD CVE 2.0 vulnerabilities',
          parameters: [
            { name: 'keyword', in: 'query', schema: { type: 'string', default: 'openssl' } },
            { name: 'cveId', in: 'query', schema: { type: 'string' } },
            { name: 'cvssV3Severity', in: 'query', schema: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, minimum: 1, maximum: 25 } },
          ],
          responses: { '200': { description: 'CVE records' } },
        },
      },
      '/v1/npm/package': {
        get: {
          summary: 'Get npm package metadata & weekly/monthly downloads',
          parameters: [{ name: 'name', in: 'query', schema: { type: 'string', default: 'express' } }],
          responses: { '200': { description: 'npm package record' } },
        },
      },
      '/v1/pypi/package': {
        get: {
          summary: 'Get PyPI Python package metadata',
          parameters: [{ name: 'name', in: 'query', schema: { type: 'string', default: 'fastapi' } }],
          responses: { '200': { description: 'PyPI package record' } },
        },
      },
      '/v1/crates/search': {
        get: {
          summary: 'Search Crates.io Rust packages',
          parameters: [
            { name: 'query', in: 'query', schema: { type: 'string', default: 'tokio' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, minimum: 1, maximum: 50 } },
          ],
          responses: { '200': { description: 'Crates list' } },
        },
      },
      '/v1/dockerhub/search': {
        get: {
          summary: 'Search public Docker Hub container repositories',
          parameters: [
            { name: 'query', in: 'query', schema: { type: 'string', default: 'nginx' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, minimum: 1, maximum: 50 } },
          ],
          responses: { '200': { description: 'Docker Hub repositories' } },
        },
      },
    },
  };
}
