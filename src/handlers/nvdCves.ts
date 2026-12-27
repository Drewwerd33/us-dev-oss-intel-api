import { HandlerResult, NvdCveRecord } from '../types';
import { clampLimit, fetchWithRetry } from '../utils/http';

export interface NvdCveParams {
  keyword?: string;
  cveId?: string;
  cvssV3Severity?: string;
  limit?: number | string;
}

interface RawNvdResp {
  vulnerabilities?: Array<{
    cve?: {
      id?: string;
      published?: string;
      lastModified?: string;
      vulnStatus?: string;
      descriptions?: Array<{ lang?: string; value?: string }>;
      metrics?: {
        cvssMetricV31?: Array<{ cvssData?: { baseScore?: number; baseSeverity?: string } }>;
        cvssMetricV30?: Array<{ cvssData?: { baseScore?: number; baseSeverity?: string } }>;
        cvssMetricV2?: Array<{ baseSeverity?: string; cvssData?: { baseScore?: number } }>;
      };
      references?: Array<{ url?: string }>;
    };
  }>;
}

export async function searchNvdCves(params: NvdCveParams = {}): Promise<HandlerResult<NvdCveRecord>> {
  const limit = clampLimit(params.limit, 10, 25);
  const qs = new URLSearchParams({ resultsPerPage: String(limit) });

  if (params.cveId?.trim()) {
    qs.set('cveId', params.cveId.trim().toUpperCase());
  } else {
    qs.set('keywordSearch', (params.keyword || 'openssl').trim());
    if (params.cvssV3Severity?.trim()) {
      const sev = params.cvssV3Severity.trim().toUpperCase();
      if (['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(sev)) {
        qs.set('cvssV3Severity', sev);
      }
    }
  }

  const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?${qs.toString()}`;
  const res = await fetchWithRetry(url, {}, { accept: 'application/json', userAgent: 'USDevOssIntelAPI/1.0', timeoutMs: 20_000 });
  const json = (await res.json()) as RawNvdResp;

  const data: NvdCveRecord[] = (json.vulnerabilities ?? []).map((v) => {
    const c = v.cve ?? {};
    const enDesc = (c.descriptions ?? []).find((d) => d.lang === 'en')?.value ?? c.descriptions?.[0]?.value ?? '';
    const m31 = c.metrics?.cvssMetricV31?.[0]?.cvssData;
    const m30 = c.metrics?.cvssMetricV30?.[0]?.cvssData;
    const m2 = c.metrics?.cvssMetricV2?.[0];
    return {
      cveId: c.id ?? '',
      published: c.published ?? null,
      lastModified: c.lastModified ?? null,
      vulnStatus: c.vulnStatus ?? null,
      severity: m31?.baseSeverity ?? m30?.baseSeverity ?? m2?.baseSeverity ?? null,
      cvssScore: m31?.baseScore ?? m30?.baseScore ?? m2?.cvssData?.baseScore ?? null,
      description: enDesc.slice(0, 500),
      references: (c.references ?? []).map((r) => r.url ?? '').filter(Boolean).slice(0, 5),
    };
  });

  return { source: 'nist_nvd_cve_v2', data };
}
