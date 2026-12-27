export interface Env {
  AUTH_ENABLED?: string;
  APP_VERSION?: string;
  API_KEYS?: string;
  RAPIDAPI_PROXY_SECRET?: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiSuccessResponse<T> {
  ok: true;
  source: string;
  count: number;
  latencyMs: number;
  data: T[];
}

export interface ApiErrorResponse {
  ok: false;
  error: string;
  status: number;
}

export interface HandlerResult<T> {
  source: string;
  data: T[];
}

export interface NvdCveRecord {
  cveId: string;
  published: string | null;
  lastModified: string | null;
  vulnStatus: string | null;
  severity: string | null;
  cvssScore: number | null;
  description: string;
  references: string[];
}

export interface NpmPackageRecord {
  name: string;
  version: string;
  description: string;
  license: string | null;
  homepage: string | null;
  repository: string | null;
  downloadsLastWeek: number | null;
  downloadsLastMonth: number | null;
  keywords: string[];
}

export interface PypiPackageRecord {
  name: string;
  version: string;
  summary: string;
  author: string | null;
  license: string | null;
  requiresPython: string | null;
  homePage: string | null;
  projectUrls: Record<string, string>;
  releaseDate: string | null;
}

export interface CrateRecord {
  name: string;
  newestVersion: string;
  downloads: number;
  recentDownloads: number | null;
  description: string;
  repository: string | null;
  homepage: string | null;
  updatedAt: string | null;
}

export interface DockerRepoRecord {
  repoName: string;
  shortDescription: string;
  starCount: number;
  pullCount: number;
  isOfficial: boolean;
  isAutomated: boolean;
}
