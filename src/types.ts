export interface CloudflareResponse<T> {
  success: boolean;
  result: T;
  errors: CloudflareError[];
  messages: CloudflareMessage[];
  result_info?: ResultInfo;
}

export interface CloudflareError {
  code: number;
  message: string;
}

export interface CloudflareMessage {
  code: number;
  message: string;
}

export interface ResultInfo {
  count: number;
  page: number;
  per_page: number;
  total_count: number;
  total_pages: number;
}

export interface Zone {
  id: string;
  name: string;
  status: string;
  paused: boolean;
  type: string;
  name_servers: string[];
  original_name_servers: string[];
  modified_on: string;
  created_on: string;
  activated_on: string;
  account: {
    id: string;
    name: string;
  };
}

export interface DnsRecord {
  id: string;
  zone_id: string;
  zone_name: string;
  name: string;
  type: string;
  content: string;
  proxied: boolean;
  proxiable: boolean;
  ttl: number;
  locked: boolean;
  comment: string | null;
  tags: string[];
  created_on: string;
  modified_on: string;
  priority?: number;
  data?: Record<string, unknown>;
}

export interface DnssecStatus {
  status: string;
  flags: number | null;
  algorithm: string | null;
  key_type: string | null;
  digest_type: string | null;
  digest_algorithm: string | null;
  digest: string | null;
  ds: string | null;
  key_tag: number | null;
  public_key: string | null;
  modified_on: string;
}

export interface DnsAnalyticsReport {
  data: Array<{
    dimensions: string[];
    metrics: number[];
  }>;
  data_lag: number;
  min: Record<string, number>;
  max: Record<string, number>;
  totals: Record<string, number>;
  query: {
    dimensions: string[];
    metrics: string[];
    since: string;
    until: string;
    limit: number;
  };
}

export const DNS_RECORD_TYPES = [
  "A", "AAAA", "CAA", "CERT", "CNAME", "DNSKEY", "DS", "HTTPS",
  "LOC", "MX", "NAPTR", "NS", "OPENPGPKEY", "PTR", "SMIMEA",
  "SRV", "SSHFP", "SVCB", "TLSA", "TXT", "URI",
] as const;

export type DnsRecordType = (typeof DNS_RECORD_TYPES)[number];
