import { DockerRepoRecord, HandlerResult } from '../types';
import { clampLimit, fetchWithRetry } from '../utils/http';

export interface DockerHubParams {
  query?: string;
  limit?: number | string;
}

export async function searchDockerHub(params: DockerHubParams = {}): Promise<HandlerResult<DockerRepoRecord>> {
  const query = (params.query || 'nginx').trim();
  const limit = clampLimit(params.limit, 10, 50);

  const qs = new URLSearchParams({ query, page_size: String(limit) });
  const url = `https://hub.docker.com/v2/search/repositories/?${qs.toString()}`;
  const res = await fetchWithRetry(url, {}, { accept: 'application/json', userAgent: 'USDevOssIntelAPI/1.0' });
  const json = (await res.json()) as {
    results?: Array<{
      repo_name?: string;
      short_description?: string;
      star_count?: number;
      pull_count?: number;
      is_official?: boolean;
      is_automated?: boolean;
    }>;
  };

  const data: DockerRepoRecord[] = (json.results ?? []).map((r) => ({
    repoName: r.repo_name ?? '',
    shortDescription: r.short_description ?? '',
    starCount: typeof r.star_count === 'number' ? r.star_count : 0,
    pullCount: typeof r.pull_count === 'number' ? r.pull_count : 0,
    isOfficial: Boolean(r.is_official),
    isAutomated: Boolean(r.is_automated),
  }));

  return { source: 'docker_hub_search_v2', data };
}
