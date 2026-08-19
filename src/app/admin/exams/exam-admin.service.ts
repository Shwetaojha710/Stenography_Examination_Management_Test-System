import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface AdminExam {
  id: string;
  name: string;
  title: string;
  code: string;
  examDate: string | null;
  language: string;
  typingFont: string;
  dictationSpeedWpm: number;
  dictationDurationMinutes: number;
  transcriptionDurationMinutes: number;
  reviewDurationMinutes: number;
  isActive: boolean;
  status: 'active' | 'inactive';
  batchCount: number;
  batches?: { id: string; name: string; code: string; status: string }[];
}

export interface ExamPayload {
  name: string;
  examDate?: string | null;
  language?: string;
  typingFont?: string;
  dictationSpeedWpm?: number;
  dictationDurationMinutes?: number;
  transcriptionDurationMinutes?: number;
  reviewDurationMinutes?: number;
  status?: 'active' | 'inactive';
}

export interface ExamDefaults {
  language: string;
  typingFont: string;
  dictationSpeedWpm: number;
  dictationDurationMinutes: number;
  transcriptionDurationMinutes: number;
  reviewDurationMinutes: number;
}

export interface ExamOptions {
  languages: string[];
  typingFonts: string[];
  statuses: string[];
  defaults: ExamDefaults;
}

export interface ListResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class ExamAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/exams`;

  list(query: Record<string, string | number | undefined>): Observable<ListResponse<AdminExam>> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http
      .get<ListResponse<AdminExam>>(this.baseUrl, { params })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getById(id: string): Observable<AdminExam> {
    return this.http.get<AdminExam>(`${this.baseUrl}/${id}`).pipe(catchError((error) => this.handleError(error)));
  }

  create(payload: ExamPayload): Observable<AdminExam> {
    return this.http.post<AdminExam>(this.baseUrl, payload).pipe(catchError((error) => this.handleError(error)));
  }

  update(id: string, payload: ExamPayload): Observable<AdminExam> {
    return this.http.put<AdminExam>(`${this.baseUrl}/${id}`, payload).pipe(catchError((error) => this.handleError(error)));
  }

  activate(id: string): Observable<AdminExam> {
    return this.http
      .patch<AdminExam>(`${this.baseUrl}/${id}/activate`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  deactivate(id: string): Observable<AdminExam> {
    return this.http
      .patch<AdminExam>(`${this.baseUrl}/${id}/deactivate`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  getOptions(): Observable<ExamOptions> {
    return this.http.get<ExamOptions>(`${this.baseUrl}/options`).pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
