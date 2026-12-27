# US Dev, Cybersecurity & OSS Registry Intel API (`us-dev-oss-intel-api`)

Live, zero-API-key **REST + Streamable HTTP MCP** API on Cloudflare Workers for cybersecurity vulnerability feeds and open-source package registries.

- **Live Base URL:** https://us-dev-oss-intel-api.usb2bintel.workers.dev
- **Interactive Docs:** https://us-dev-oss-intel-api.usb2bintel.workers.dev/docs
- **Streamable HTTP MCP:** https://us-dev-oss-intel-api.usb2bintel.workers.dev/mcp
- **OpenAPI 3.1:** https://us-dev-oss-intel-api.usb2bintel.workers.dev/openapi.json
- **MCP Server Card:** https://us-dev-oss-intel-api.usb2bintel.workers.dev/.well-known/mcp/server-card.json

## 5 Live Endpoints & 5 MCP Tools
- `GET /v1/nvd/cves` (`search_nvd_cves`) — NIST NVD CVE 2.0 vulnerabilities
- `GET /v1/npm/package` (`get_npm_package`) — npm registry metadata & weekly/monthly downloads
- `GET /v1/pypi/package` (`get_pypi_package`) — PyPI JSON package metadata
- `GET /v1/crates/search` (`search_crates`) — Crates.io Rust crate search & downloads
- `GET /v1/dockerhub/search` (`search_dockerhub`) — Docker Hub public repository search
