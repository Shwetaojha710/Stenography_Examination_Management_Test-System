import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface NamedRef {
  id: string;
  name?: string;
  title?: string;
  code: string;
}

export interface BatchCandidate {
  id: string;
  rollNumber: string;
  fullName: string;
  batchId?: string | null;
  status?: string;
}

export interface AdminBatch {
  id: string;
  name: string;
  code: string;
  examId: string;
  labId: string | null;
  examDate: string | null;
  startTime: string | null;
  endTime: string | null;
  maxCandidates: number;
  status: string;
  exam: NamedRef | null;
  lab: NamedRef | null;
  candidateCount: number;
  candidates: BatchCandidate[];
}

export interface BatchPayload {
  name: string;
  examId: string;
  examDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  maxCandidates?: number;
  status?: string;
}

export interface ListResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class BatchAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/batches`;

  list(query: Record<string, string | number | undefined>): Observable<ListResponse<AdminBatch>> {
    return this.http
      .get<ListResponse<AdminBatch>>(this.baseUrl, { params: this.params(query) })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getById(id: string): Observable<AdminBatch> {
    return this.http.get<AdminBatch>(`${this.baseUrl}/${id}`).pipe(catchError((error) => this.handleError(error)));
  }

  create(payload: BatchPayload): Observable<AdminBatch> {
    return this.http.post<AdminBatch>(this.baseUrl, payload).pipe(catchError((error) => this.handleError(error)));
  }

  update(id: string, payload: BatchPayload): Observable<AdminBatch> {
    return this.http.put<AdminBatch>(`${this.baseUrl}/${id}`, payload).pipe(catchError((error) => this.handleError(error)));
  }

  close(id: string): Observable<AdminBatch> {
    return this.http.patch<AdminBatch>(`${this.baseUrl}/${id}/close`, {}).pipe(catchError((error) => this.handleError(error)));
  }

  assignCandidates(id: string, candidateIds: string[]): Observable<AdminBatch> {
    return this.http
      .put<AdminBatch>(`${this.baseUrl}/${id}/candidates`, { candidateIds })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getOptions(): Observable<{ exams: NamedRef[]; labs: NamedRef[]; candidates: BatchCandidate[]; statuses: string[] }> {
    return this.http
      .get<{ exams: NamedRef[]; labs: NamedRef[]; candidates: BatchCandidate[]; statuses: string[] }>(
        `${this.baseUrl}/options`
      )
      .pipe(catchError((error) => this.handleError(error)));
  }

  private params(query: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
