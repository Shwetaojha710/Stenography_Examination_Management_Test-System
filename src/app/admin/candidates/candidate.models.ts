export type CandidateStatus = 'active' | 'inactive';

export interface CandidateAssignment {
  id: string;
  name: string;
  code: string;
  labId?: string;
}

export interface AdminCandidate {
  id: string;
  rollNumber: string;
  registrationNumber: string | null;
  fullName: string;
  fatherName: string | null;
  dateOfBirth: string | null;
  photoPath: string | null;
  language: string | null;
  typingFont: string | null;
  batchId: string | null;
  labId: string | null;
  seatNumber: string | null;
  status: CandidateStatus;
  isActive: boolean;
  batch: CandidateAssignment | null;
  lab: CandidateAssignment | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CandidatePayload {
  rollNumber: string;
  registrationNumber: string;
  fullName: string;
  fatherName?: string | null;
  dateOfBirth?: string | null;
  language?: string | null;
  typingFont?: string | null;
  batchId?: string | null;
  labId?: string | null;
  seatNumber?: string | null;
  status?: CandidateStatus;
}

export interface CandidateListResponse {
  data: AdminCandidate[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CandidateListQuery {
  search?: string;
  status?: string;
  batchId?: string;
  labId?: string;
  language?: string;
  page?: number;
  pageSize?: number;
}

export interface CandidateOptions {
  batches: CandidateAssignment[];
  labs: CandidateAssignment[];
  languages: string[];
  typingFonts: string[];
}
