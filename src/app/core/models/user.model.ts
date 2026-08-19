export type UserRole = 'candidate' | 'admin';

export interface User {
  id: string;
  name: string;
  email?: string;
  rollNumber?: string;
  role: UserRole;
}
