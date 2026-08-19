import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { MonitoringRow, MonitoringSnapshot } from './monitoring.models';

@Injectable({ providedIn: 'root' })
export class AdminMonitoringService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly baseUrl = `${environment.apiUrl}/admin/monitoring`;
  private socket: Socket | null = null;

  getSnapshot(): Observable<MonitoringSnapshot> {
    return this.http
      .get<MonitoringSnapshot>(this.baseUrl)
      .pipe(catchError((error) => this.handleError(error)));
  }

  connect(onUpdate: (row: MonitoringRow) => void, onStatus: (connected: boolean) => void): void {
    this.disconnect();
    const token = this.auth.getToken();
    this.socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000
    });
    this.socket.on('connect', () => onStatus(true));
    this.socket.on('disconnect', () => onStatus(false));
    this.socket.on('connect_error', () => onStatus(false));
    this.socket.on('monitoring:update', (row: MonitoringRow) => onUpdate(row));
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
