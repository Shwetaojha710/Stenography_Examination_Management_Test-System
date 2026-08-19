export type LiveExamStatus =
  | 'NOT_STARTED'
  | 'READY'
  | 'DICTATION'
  | 'TRANSCRIPTION'
  | 'REVIEW'
  | 'SUBMITTED'
  | 'TECHNICAL_HOLD';

export interface MonitoringLab {
  id: string;
  name: string;
  code: string;
}

export interface MonitoringSystem {
  id: string;
  name: string;
  systemCode: string;
}

export interface MonitoringRow {
  candidateId: string;
  rollNumber: string;
  fullName: string;
  lab: MonitoringLab | null;
  system: MonitoringSystem | null;
  status: LiveExamStatus;
  remainingSeconds: number | null;
  endsAt: string | null;
  examId: string | null;
  examName: string | null;
  sessionId: string | null;
  serverNow: string;
}

export interface MonitoringSnapshot {
  data: MonitoringRow[];
  statuses: LiveExamStatus[];
  serverNow: string;
}
