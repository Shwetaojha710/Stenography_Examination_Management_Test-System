import { User, UserRole } from './user.model';

export interface AdminLoginRequest {
  email: string;
  password: string;
}

export interface CandidateLoginRequest {
  rollNumber: string;
  password: string;
  pin: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface AuthSession {
  token: string;
  role: UserRole;
}
