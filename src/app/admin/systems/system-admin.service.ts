import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export const SYSTEM_STATUSES = ['AVAILABLE', 'ALLOCATED', 'RUNNING', 'FAILED', 'MAINTENANCE'] as const;
export type SystemStatus = (typeof SYSTEM_STATUSES)[number];

export interface AdminSystem {
  id: string;
  labId: string;
  name: string;
  systemNumber: string;
  seatNumber: string | null;
  ipAddress: string | null;
  status: SystemStatus;
  lab: { id: string; name: string; code: string } | null;
}

export interface SystemPayload {
  labId: string;
  systemNumber: string;
  seatNumber?: string | null;
  ipAddress?: string | null;
  status?: string;
  name?: string;
}

export interface ListResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class SystemAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/systems`;

  list(query: Record<string, string | number | undefined>): Observable<ListResponse<AdminSystem>> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http
      .get<ListResponse<AdminSystem>>(this.baseUrl, { params })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getById(id: string): Observable<AdminSystem> {
    return this.http.get<AdminSystem>(`${this.baseUrl}/${id}`).pipe(catchError((error) => this.handleError(error)));
  }

  create(payload: SystemPayload): Observable<AdminSystem> {
    return this.http.post<AdminSystem>(this.baseUrl, payload).pipe(catchError((error) => this.handleError(error)));
  }

  update(id: string, payload: SystemPayload): Observable<AdminSystem> {
    return this.http.put<AdminSystem>(`${this.baseUrl}/${id}`, payload).pipe(catchError((error) => this.handleError(error)));
  }

  getOptions(): Observable<{ labs: { id: string; name: string; code: string }[]; statuses: string[] }> {
    return this.http
      .get<{ labs: { id: string; name: string; code: string }[]; statuses: string[] }>(`${this.baseUrl}/options`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
