import { ApiError, HandlerResult, PypiPackageRecord } from '../types';
import { fetchWithRetry } from '../utils/http';

export interface PypiPackageParams {
  name?: string;
}

export async function getPypiPackage(params: PypiPackageParams = {}): Promise<HandlerResult<PypiPackageRecord>> {
  const name = (params.name || 'fastapi').trim();
  if (!name || !/^[A-Za-z0-9._-]+$/.test(name)) {
    throw new ApiError('Invalid PyPI package name', 400);
  }

  const url = `https://pypi.org/pypi/${encodeURIComponent(name)}/json`;
  const res = await fetchWithRetry(url, {}, { accept: 'application/json', userAgent: 'USDevOssIntelAPI/1.0' });
  const json = (await res.json()) as {
    info?: {
      name?: string;
      version?: string;
      summary?: string;
      author?: string;
      author_email?: string;
      license?: string;
      requires_python?: string;
      home_page?: string;
      project_urls?: Record<string, string>;
    };
    urls?: Array<{ upload_time_iso_8601?: string }>;
  };

  const info = json.info ?? {};
  const rec: PypiPackageRecord = {
    name: info.name ?? name,
    version: info.version ?? '',
    summary: info.summary ?? '',
    author: info.author || info.author_email || null,
    license: info.license ? info.license.slice(0, 120) : null,
    requiresPython: info.requires_python ?? null,
    homePage: info.home_page || null,
    projectUrls: info.project_urls ?? {},
    releaseDate: json.urls?.[0]?.upload_time_iso_8601 ?? null,
  };

  return { source: 'pypi_json_api', data: [rec] };
}
