import { ApiError, HandlerResult, NpmPackageRecord } from '../types';
import { fetchWithRetry } from '../utils/http';

export interface NpmPackageParams {
  name?: string;
}

export async function getNpmPackage(params: NpmPackageParams = {}): Promise<HandlerResult<NpmPackageRecord>> {
  const name = (params.name || 'express').trim();
  if (!name || name.length > 214) {
    throw new ApiError('Invalid npm package name', 400);
  }
  const enc = encodeURIComponent(name);

  const [metaRes, weekRes, monthRes] = await Promise.all([
    fetchWithRetry(`https://registry.npmjs.org/${enc}/latest`, {}, { accept: 'application/json', userAgent: 'USDevOssIntelAPI/1.0' }),
    fetch(`https://api.npmjs.org/downloads/point/last-week/${enc}`).catch(() => null),
    fetch(`https://api.npmjs.org/downloads/point/last-month/${enc}`).catch(() => null),
  ]);

  const meta = (await metaRes.json()) as {
    name?: string;
    version?: string;
    description?: string;
    license?: string | { type?: string };
    homepage?: string;
    repository?: string | { url?: string };
    keywords?: string[];
  };
  const weekJson = weekRes && weekRes.ok ? ((await weekRes.json()) as { downloads?: number }) : null;
  const monthJson = monthRes && monthRes.ok ? ((await monthRes.json()) as { downloads?: number }) : null;

  const repoUrl =
    typeof meta.repository === 'string'
      ? meta.repository
      : typeof meta.repository?.url === 'string'
        ? meta.repository.url.replace(/^git+/, '')
        : null;
  const license =
    typeof meta.license === 'string'
      ? meta.license
      : typeof meta.license?.type === 'string'
        ? meta.license.type
        : null;

  const rec: NpmPackageRecord = {
    name: meta.name ?? name,
    version: meta.version ?? '',
    description: meta.description ?? '',
    license,
    homepage: meta.homepage ?? null,
    repository: repoUrl,
    downloadsLastWeek: typeof weekJson?.downloads === 'number' ? weekJson.downloads : null,
    downloadsLastMonth: typeof monthJson?.downloads === 'number' ? monthJson.downloads : null,
    keywords: Array.isArray(meta.keywords) ? meta.keywords.slice(0, 12) : [],
  };

  return { source: 'npm_registry_and_downloads', data: [rec] };
}
