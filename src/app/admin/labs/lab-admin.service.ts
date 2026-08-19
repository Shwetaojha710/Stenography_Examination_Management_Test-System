import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface AdminLab {
  id: string;
  name: string;
  code: string;
  location: string | null;
  capacity: number;
  isActive: boolean;
  systemCount: number;
  batchCount: number;
  systems?: { id: string; name: string; systemCode: string; seatNumber: string | null; status: string }[];
  batches?: { id: string; name: string; code: string; status: string }[];
}

export interface LabPayload {
  name: string;
  code?: string;
  location?: string | null;
  capacity?: number;
  isActive?: boolean;
}

export interface ListResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class LabAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/labs`;

  list(query: Record<string, string | number | undefined>): Observable<ListResponse<AdminLab>> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.http
      .get<ListResponse<AdminLab>>(this.baseUrl, { params })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getById(id: string): Observable<AdminLab> {
    return this.http.get<AdminLab>(`${this.baseUrl}/${id}`).pipe(catchError((error) => this.handleError(error)));
  }

  create(payload: LabPayload): Observable<AdminLab> {
    return this.http.post<AdminLab>(this.baseUrl, payload).pipe(catchError((error) => this.handleError(error)));
  }

  update(id: string, payload: LabPayload): Observable<AdminLab> {
    return this.http.put<AdminLab>(`${this.baseUrl}/${id}`, payload).pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
