export type IncidentIssueType =
  | 'KEYBOARD_FAILURE'
  | 'COMPUTER_FAILURE'
  | 'NETWORK_FAILURE'
  | 'POWER_FAILURE'
  | 'OTHER';

export type IncidentStatus = 'OPEN' | 'RESOLVED' | 'CLOSED';

export interface IncidentSystem {
  id: string;
  name: string;
  systemCode: string;
  seatNumber: string | null;
  status: string;
  labId: string;
  lab?: { id: string; name: string; code: string } | null;
}

export interface IncidentCandidateOption {
  id: string;
  rollNumber: string;
  fullName: string;
  labId: string | null;
  seatNumber: string | null;
  lab: { id: string; name: string; code: string } | null;
  currentSystem: IncidentSystem | null;
}

export interface TechnicalIncident {
  id: string;
  candidateId: string;
  examId: string | null;
  examSessionId: string | null;
  currentSystemId: string | null;
  newSystemId: string | null;
  issueType: IncidentIssueType;
  issueLabel: string;
  remarks: string | null;
  status: IncidentStatus;
  reportedAt: string;
  restoredAt: string | null;
  staffUserId: string | null;
  snapshot: Record<string, unknown> | null;
  candidate: {
    id: string;
    rollNumber: string;
    fullName: string;
    labId: string | null;
    seatNumber: string | null;
  } | null;
  currentSystem: IncidentSystem | null;
  newSystem: IncidentSystem | null;
  staff: { id: string; fullName: string; email: string | null } | null;
}

export interface IncidentOptions {
  issueTypes: { id: IncidentIssueType; label: string }[];
  statuses: IncidentStatus[];
  candidates: IncidentCandidateOption[];
  systems: IncidentSystem[];
}

export interface IncidentListResponse {
  data: TechnicalIncident[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ReportIncidentPayload {
  candidateId: string;
  issueType: IncidentIssueType;
  remarks?: string | null;
  newSystemId?: string | null;
}
