import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuditLogListResponse, AuditLogOptions } from './audit-log.models';

@Injectable({ providedIn: 'root' })
export class AuditLogAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/audit-logs`;

  getOptions(): Observable<AuditLogOptions> {
    return this.http
      .get<AuditLogOptions>(`${this.baseUrl}/options`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  list(query: Record<string, string | number | undefined>): Observable<AuditLogListResponse> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http
      .get<AuditLogListResponse>(this.baseUrl, { params })
      .pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
