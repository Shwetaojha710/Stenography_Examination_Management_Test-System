export interface AuditActionOption {
  id: string;
  label: string;
}

export interface AuditLogRow {
  id: string;
  date: string;
  timestamp: string;
  action: string;
  actionLabel: string;
  user: string;
  candidate: { id: string | null; rollNumber: string; fullName: string | null } | null;
  candidateLabel: string;
  ip: string;
  system: string;
  createdAt: string;
}

export interface AuditLogListResponse {
  data: AuditLogRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditLogOptions {
  actions: AuditActionOption[];
}
