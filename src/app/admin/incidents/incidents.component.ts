import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { debounceTime } from 'rxjs/operators';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IncidentAdminService } from './incident-admin.service';
import { IncidentOptions, TechnicalIncident } from './incident.models';
import { ReportIncidentDialogComponent } from './report-incident-dialog.component';
import { ReplaceSystemDialogComponent } from './replace-system-dialog.component';
import { ConfirmDialogComponent } from '../candidates/confirm-dialog.component';

@Component({
  selector: 'app-admin-incidents',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatSnackBarModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ],
  templateUrl: './incidents.component.html',
  styleUrl: './incidents.component.scss'
})
export class AdminIncidentsComponent implements OnInit {
  private readonly incidents = inject(IncidentAdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly displayedColumns = [
    'reportedAt',
    'candidate',
    'issue',
    'currentSystem',
    'newSystem',
    'staff',
    'status',
    'remarks',
    'actions'
  ];

  readonly filters = this.formBuilder.nonNullable.group({
    search: [''],
    status: [''],
    issueType: ['']
  });

  options: IncidentOptions | null = null;
  rows: TechnicalIncident[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  loading = false;

  ngOnInit(): void {
    this.incidents.getOptions().subscribe({
      next: (options) => {
        this.options = options;
      }
    });
    this.filters.valueChanges.pipe(debounceTime(300)).subscribe(() => {
      this.page = 1;
      this.load();
    });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.incidents
      .list({
        ...this.filters.getRawValue(),
        page: this.page,
        pageSize: this.pageSize
      })
      .subscribe({
        next: (response) => {
          this.rows = response.data;
          this.total = response.total;
          this.page = response.page;
          this.pageSize = response.pageSize;
          this.loading = false;
        },
        error: (error: Error) => {
          this.loading = false;
          this.snackBar.open(error.message, 'Dismiss', { duration: 4000 });
        }
      });
  }

  onPage(event: PageEvent): void {
    this.page = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.load();
  }

  clearFilters(): void {
    this.filters.reset({ search: '', status: '', issueType: '' });
  }

  report(): void {
    if (!this.options) {
      return;
    }
    this.dialog
      .open(ReportIncidentDialogComponent, { data: this.options, width: '480px' })
      .afterClosed()
      .subscribe((payload) => {
        if (!payload) {
          return;
        }
        this.incidents.report(payload).subscribe({
          next: () => {
            this.snackBar.open('Incident reported. Exam state and transcription were saved.', 'Dismiss', {
              duration: 4000
            });
            this.refreshOptions();
            this.load();
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  replace(row: TechnicalIncident): void {
    const systems = (this.options?.systems || []).filter((system) => system.id !== row.currentSystemId);
    this.dialog
      .open(ReplaceSystemDialogComponent, {
        width: '460px',
        data: { incident: row, systems }
      })
      .afterClosed()
      .subscribe((payload) => {
        if (!payload) {
          return;
        }
        this.incidents.replace(row.id, payload).subscribe({
          next: () => {
            this.snackBar.open('System replaced. Candidate session restored with original remaining time.', 'Dismiss', {
              duration: 4500
            });
            this.refreshOptions();
            this.load();
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  restore(row: TechnicalIncident): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Restore session',
          message: `Resume ${row.candidate?.fullName || 'this candidate'} on the current system without extra exam time?`,
          confirmLabel: 'Restore'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        this.incidents.restore(row.id).subscribe({
          next: () => {
            this.snackBar.open('Candidate session restored.', 'Dismiss', { duration: 3000 });
            this.load();
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  closeIncident(row: TechnicalIncident): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Close incident',
          message: 'Mark this incident as closed?',
          confirmLabel: 'Close'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        this.incidents.close(row.id).subscribe({
          next: () => {
            this.snackBar.open('Incident closed.', 'Dismiss', { duration: 3000 });
            this.load();
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }

  private refreshOptions(): void {
    this.incidents.getOptions().subscribe({
      next: (options) => {
        this.options = options;
      }
    });
  }
}
