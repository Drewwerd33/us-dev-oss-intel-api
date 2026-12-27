import { CrateRecord, HandlerResult } from '../types';
import { clampLimit, fetchWithRetry } from '../utils/http';

export interface CratesSearchParams {
  query?: string;
  limit?: number | string;
}

export async function searchCrates(params: CratesSearchParams = {}): Promise<HandlerResult<CrateRecord>> {
  const query = (params.query || 'tokio').trim();
  const limit = clampLimit(params.limit, 10, 50);

  const qs = new URLSearchParams({ q: query, per_page: String(limit) });
  const url = `https://crates.io/api/v1/crates?${qs.toString()}`;
  const res = await fetchWithRetry(
    url,
    {},
    {
      accept: 'application/json',
      userAgent: 'USDevOssIntelAPI/1.0 (https://us-dev-oss-intel-api.usb2bintel.workers.dev; contact@usb2bintel.workers.dev)',
    },
  );
  const json = (await res.json()) as {
    crates?: Array<{
      name?: string;
      newest_version?: string;
      max_version?: string;
      downloads?: number;
      recent_downloads?: number | null;
      description?: string;
      repository?: string | null;
      homepage?: string | null;
      updated_at?: string | null;
    }>;
  };

  const data: CrateRecord[] = (json.crates ?? []).map((c) => ({
    name: c.name ?? '',
    newestVersion: c.newest_version ?? c.max_version ?? '',
    downloads: typeof c.downloads === 'number' ? c.downloads : 0,
    recentDownloads: typeof c.recent_downloads === 'number' ? c.recent_downloads : null,
    description: (c.description ?? '').trim(),
    repository: c.repository ?? null,
    homepage: c.homepage ?? null,
    updatedAt: c.updated_at ?? null,
  }));

  return { source: 'crates_io_api_v1', data };
}
