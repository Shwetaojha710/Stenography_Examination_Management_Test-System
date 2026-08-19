export interface NamedRef {
  id: string;
  name: string;
  code?: string;
  labId?: string | null;
  examDate?: string | null;
}

export interface ReportTypeOption {
  id: string;
  label: string;
  description: string;
  statusOptions: Array<{ id: string; label: string }>;
}

export interface ReportOptions {
  reports: ReportTypeOption[];
  batches: NamedRef[];
  labs: NamedRef[];
}

export interface ReportColumn {
  key: string;
  label: string;
}

export interface ReportSummaryItem {
  label: string;
  value: number;
}

export interface ReportResponse {
  type: string;
  title: string;
  description: string;
  columns: ReportColumn[];
  data: Array<Record<string, string | number | null>>;
  summary: ReportSummaryItem[];
  total: number;
  page: number;
  pageSize: number;
}
