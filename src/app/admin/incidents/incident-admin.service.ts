import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  IncidentListResponse,
  IncidentOptions,
  ReportIncidentPayload,
  TechnicalIncident
} from './incident.models';

@Injectable({ providedIn: 'root' })
export class IncidentAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/incidents`;

  getOptions(): Observable<IncidentOptions> {
    return this.http
      .get<IncidentOptions>(`${this.baseUrl}/options`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  list(query: Record<string, string | number | undefined>): Observable<IncidentListResponse> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http
      .get<IncidentListResponse>(this.baseUrl, { params })
      .pipe(catchError((error) => this.handleError(error)));
  }

  report(payload: ReportIncidentPayload): Observable<TechnicalIncident> {
    return this.http
      .post<TechnicalIncident>(this.baseUrl, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  replace(id: string, payload: { newSystemId: string; remarks?: string | null }): Observable<TechnicalIncident> {
    return this.http
      .post<TechnicalIncident>(`${this.baseUrl}/${id}/replace`, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  restore(id: string, remarks?: string | null): Observable<TechnicalIncident> {
    return this.http
      .post<TechnicalIncident>(`${this.baseUrl}/${id}/restore`, { remarks })
      .pipe(catchError((error) => this.handleError(error)));
  }

  close(id: string, remarks?: string | null): Observable<TechnicalIncident> {
    return this.http
      .post<TechnicalIncident>(`${this.baseUrl}/${id}/close`, { remarks })
      .pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
