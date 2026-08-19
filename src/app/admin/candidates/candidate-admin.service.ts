import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  AdminCandidate,
  CandidateListQuery,
  CandidateListResponse,
  CandidateOptions,
  CandidatePayload
} from './candidate.models';

@Injectable({
  providedIn: 'root'
})
export class CandidateAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/candidates`;

  list(query: CandidateListQuery): Observable<CandidateListResponse> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });

    return this.http
      .get<CandidateListResponse>(this.baseUrl, { params })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getById(id: string): Observable<AdminCandidate> {
    return this.http
      .get<AdminCandidate>(`${this.baseUrl}/${id}`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  create(payload: CandidatePayload): Observable<AdminCandidate> {
    return this.http
      .post<AdminCandidate>(this.baseUrl, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  update(id: string, payload: CandidatePayload): Observable<AdminCandidate> {
    return this.http
      .put<AdminCandidate>(`${this.baseUrl}/${id}`, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  deactivate(id: string): Observable<AdminCandidate> {
    return this.http
      .patch<AdminCandidate>(`${this.baseUrl}/${id}/deactivate`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  uploadPhoto(id: string, file: File): Observable<AdminCandidate> {
    const formData = new FormData();
    formData.append('photo', file);

    return this.http
      .post<AdminCandidate>(`${this.baseUrl}/${id}/photo`, formData)
      .pipe(catchError((error) => this.handleError(error)));
  }

  getOptions(): Observable<CandidateOptions> {
    return this.http
      .get<CandidateOptions>(`${this.baseUrl}/options`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    const message =
      error.error?.message ||
      (error.status === 0 ? 'Unable to reach the server.' : 'Request failed.');
    return throwError(() => new Error(message));
  }
}
