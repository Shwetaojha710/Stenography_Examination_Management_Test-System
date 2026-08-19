import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ReportOptions, ReportResponse } from './report.models';

@Injectable({ providedIn: 'root' })
export class ReportAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/reports`;

  getOptions(): Observable<ReportOptions> {
    return this.http
      .get<ReportOptions>(`${this.baseUrl}/options`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  list(type: string, query: Record<string, string | number | undefined>): Observable<ReportResponse> {
    return this.http
      .get<ReportResponse>(`${this.baseUrl}/${type}`, { params: this.toParams(query) })
      .pipe(catchError((error) => this.handleError(error)));
  }

  export(
    type: string,
    format: 'csv' | 'excel',
    query: Record<string, string | number | undefined>
  ): Observable<HttpResponse<Blob>> {
    return this.http
      .get(`${this.baseUrl}/${type}/export`, {
        params: this.toParams({ ...query, format }),
        responseType: 'blob',
        observe: 'response'
      })
      .pipe(catchError((error) => this.handleError(error)));
  }

  private toParams(query: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }

  private handleError(error: HttpErrorResponse) {
    if (error.error instanceof Blob) {
      return new Observable<never>((subscriber) => {
        error.error
          .text()
          .then((text: string) => {
            try {
              const parsed = JSON.parse(text) as { message?: string };
              subscriber.error(new Error(parsed.message || 'Request failed.'));
            } catch {
              subscriber.error(new Error('Request failed.'));
            }
          })
          .catch(() => subscriber.error(new Error('Request failed.')));
      });
    }
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
