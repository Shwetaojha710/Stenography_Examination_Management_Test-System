import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AdminLoginRequest, AuthResponse, CandidateLoginRequest } from '../models/auth.model';
import { User, UserRole } from '../models/user.model';

const USER_STORAGE_KEY = 'sems.auth.user';
const TOKEN_STORAGE_KEY = 'sems.auth.token';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly currentUserSubject = new BehaviorSubject<User | null>(this.readStoredUser());
  readonly currentUser$ = this.currentUserSubject.asObservable();

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  getToken(): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  isAuthenticated(): boolean {
    return this.currentUser !== null && !!this.getToken();
  }

  isCandidate(): boolean {
    return this.isAuthenticated() && this.currentUser?.role === 'candidate';
  }

  isAdmin(): boolean {
    return this.isAuthenticated() && this.currentUser?.role === 'admin';
  }

  hasRole(role: UserRole): boolean {
    return this.isAuthenticated() && this.currentUser?.role === role;
  }

  loginAdmin(request: AdminLoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/admin/login`, request).pipe(
      tap((response) => this.persistSession(response)),
      catchError((error) => this.handleLoginError(error))
    );
  }

  loginCandidate(request: CandidateLoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/candidate/login`, request).pipe(
      tap((response) => this.persistSession(response)),
      catchError((error) => this.handleLoginError(error))
    );
  }

  logout(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    this.currentUserSubject.next(null);
  }

  private persistSession(response: AuthResponse): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TOKEN_STORAGE_KEY, response.token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(response.user));
    }
    this.currentUserSubject.next(response.user);
  }

  private readStoredUser(): User | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !raw) {
      this.clearStorage();
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as User;
      if (parsed?.role === 'candidate' || parsed?.role === 'admin') {
        return parsed;
      }
      this.clearStorage();
      return null;
    } catch {
      this.clearStorage();
      return null;
    }
  }

  private clearStorage(): void {
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }

  private handleLoginError(error: HttpErrorResponse) {
    const message =
      error.error?.message ||
      (error.status === 0 ? 'Unable to reach the authentication server.' : 'Login failed.');
    return throwError(() => new Error(message));
  }
}
