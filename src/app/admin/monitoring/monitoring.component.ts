import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AdminMonitoringService } from './monitoring.service';
import { LiveExamStatus, MonitoringLab, MonitoringRow } from './monitoring.models';

const DISPLAY_TICK_MS = 250;

@Component({
  selector: 'app-admin-monitoring',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './monitoring.component.html',
  styleUrl: './monitoring.component.scss'
})
export class AdminMonitoringComponent implements OnInit, OnDestroy {
  private readonly monitoring = inject(AdminMonitoringService);
  private readonly formBuilder = inject(FormBuilder);

  readonly displayedColumns = ['rollNumber', 'fullName', 'lab', 'system', 'status', 'remainingTime'];
  readonly statuses: LiveExamStatus[] = [
    'NOT_STARTED',
    'READY',
    'DICTATION',
    'TRANSCRIPTION',
    'REVIEW',
    'SUBMITTED',
    'TECHNICAL_HOLD'
  ];

  readonly filters = this.formBuilder.nonNullable.group({
    search: [''],
    status: [''],
    labId: ['']
  });

  rows: MonitoringRow[] = [];
  labs: MonitoringLab[] = [];
  loading = true;
  errorMessage = '';
  connected = false;
  private clockOffsetMs = 0;
  private displayTimer: ReturnType<typeof setInterval> | null = null;
  nowMs = Date.now();

  get visibleRows(): MonitoringRow[] {
    const { search, status, labId } = this.filters.getRawValue();
    const query = search.trim().toLowerCase();
    return this.rows.filter((row) => {
      if (status && row.status !== status) {
        return false;
      }
      if (labId && row.lab?.id !== labId) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        row.rollNumber.toLowerCase().includes(query) ||
        row.fullName.toLowerCase().includes(query) ||
        (row.lab?.name || '').toLowerCase().includes(query) ||
        (row.system?.systemCode || '').toLowerCase().includes(query)
      );
    });
  }

  get connectionLabel(): string {
    return this.connected ? 'Live' : 'Reconnecting';
  }

  ngOnInit(): void {
    this.loadSnapshot();
    this.monitoring.connect(
      (row) => this.upsert(row),
      (connected) => {
        this.connected = connected;
        if (connected) {
          this.loadSnapshot(true);
        }
      }
    );
    this.displayTimer = setInterval(() => {
      this.nowMs = Date.now();
    }, DISPLAY_TICK_MS);
  }

  ngOnDestroy(): void {
    if (this.displayTimer) {
      clearInterval(this.displayTimer);
    }
    this.monitoring.disconnect();
  }

  remainingLabel(row: MonitoringRow): string {
    const remaining = this.remainingSeconds(row);
    if (remaining === null) {
      return '—';
    }
    return this.formatTime(remaining);
  }

  statusClass(status: LiveExamStatus): string {
    return `status status--${status.toLowerCase().replaceAll('_', '-')}`;
  }

  clearFilters(): void {
    this.filters.reset({ search: '', status: '', labId: '' });
  }

  private loadSnapshot(silent = false): void {
    if (!silent) {
      this.loading = true;
    }
    this.monitoring.getSnapshot().subscribe({
      next: (snapshot) => {
        const serverNow = Date.parse(snapshot.serverNow) || Date.now();
        this.clockOffsetMs = Date.now() - serverNow;
        this.rows = snapshot.data;
        this.labs = this.uniqueLabs(snapshot.data);
        this.loading = false;
        this.errorMessage = '';
      },
      error: (error: Error) => {
        this.loading = false;
        this.errorMessage = error.message;
      }
    });
  }

  private upsert(row: MonitoringRow): void {
    if (row.serverNow) {
      this.clockOffsetMs = Date.now() - (Date.parse(row.serverNow) || Date.now());
    }
    const index = this.rows.findIndex((item) => item.candidateId === row.candidateId);
    if (index >= 0) {
      this.rows = [...this.rows.slice(0, index), row, ...this.rows.slice(index + 1)];
    } else {
      this.rows = [...this.rows, row].sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
    }
    this.labs = this.uniqueLabs(this.rows);
  }

  private remainingSeconds(row: MonitoringRow): number | null {
    if (row.endsAt) {
      const serverNowApprox = this.nowMs - this.clockOffsetMs;
      return Math.max(0, Math.floor((Date.parse(row.endsAt) - serverNowApprox) / 1000));
    }
    if (row.remainingSeconds === null || row.remainingSeconds === undefined) {
      return null;
    }
    return Math.max(0, row.remainingSeconds);
  }

  private uniqueLabs(rows: MonitoringRow[]): MonitoringLab[] {
    const map = new Map<string, MonitoringLab>();
    for (const row of rows) {
      if (row.lab) {
        map.set(row.lab.id, row.lab);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  private formatTime(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const remaining = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
  }
}
