import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export const AUDIO_TYPES = ['DEMO', 'ACTUAL'] as const;
export type AudioType = (typeof AUDIO_TYPES)[number];

export interface AdminAudio {
  id: string;
  examId: string | null;
  audioType: AudioType;
  originalFilename: string;
  filePath: string;
  mimeType: string;
  fileSizeBytes: number;
  exam: { id: string; name: string; code: string } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AudioOptions {
  exams: { id: string; name: string; code: string }[];
  audioTypes: AudioType[];
  maxFileSizeBytes: number;
  allowedExtensions: string[];
}

export interface ListResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class AudioAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/audio`;

  list(query: Record<string, string | number | undefined>): Observable<ListResponse<AdminAudio>> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http
      .get<ListResponse<AdminAudio>>(this.baseUrl, { params })
      .pipe(catchError((error) => this.handleError(error)));
  }

  upload(file: File, audioType: AudioType, examId?: string | null): Observable<AdminAudio> {
    const formData = new FormData();
    formData.append('audioType', audioType);
    if (examId) {
      formData.append('examId', examId);
    }
    formData.append('file', file);
    return this.http.post<AdminAudio>(this.baseUrl, formData).pipe(catchError((error) => this.handleError(error)));
  }

  replace(id: string, file: File): Observable<AdminAudio> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http
      .put<AdminAudio>(`${this.baseUrl}/${id}/file`, formData)
      .pipe(catchError((error) => this.handleError(error)));
  }

  assign(id: string, payload: { examId: string | null; audioType?: AudioType }): Observable<AdminAudio> {
    return this.http
      .put<AdminAudio>(`${this.baseUrl}/${id}`, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(catchError((error) => this.handleError(error)));
  }

  getOptions(): Observable<AudioOptions> {
    return this.http.get<AudioOptions>(`${this.baseUrl}/options`).pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
