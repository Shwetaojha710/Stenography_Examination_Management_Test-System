import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { provideNativeDateAdapter } from '@angular/material/core';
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
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { AuditLogAdminService } from './audit-log-admin.service';
import { AuditActionOption, AuditLogRow } from './audit-log.models';

@Component({
  selector: 'app-admin-audit-logs',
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
    MatProgressSpinnerModule,
    MatDatepickerModule
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './audit-logs.component.html',
  styleUrl: './audit-logs.component.scss'
})
export class AdminAuditLogsComponent implements OnInit {
  private readonly auditLogs = inject(AuditLogAdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);

  readonly displayedColumns = ['date', 'user', 'candidate', 'action', 'ip', 'system', 'timestamp'];

  readonly filters = this.formBuilder.nonNullable.group({
    search: [''],
    action: [''],
    dateFrom: [null as Date | null],
    dateTo: [null as Date | null]
  });

  actions: AuditActionOption[] = [];
  rows: AuditLogRow[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  loading = false;

  ngOnInit(): void {
    this.auditLogs.getOptions().subscribe({
      next: (options) => {
        this.actions = options.actions;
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
    this.auditLogs.list(this.queryParams()).subscribe({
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
    this.filters.reset({
      search: '',
      action: '',
      dateFrom: null,
      dateTo: null
    });
  }

  private queryParams(): Record<string, string | number | undefined> {
    const value = this.filters.getRawValue();
    return {
      search: value.search,
      action: value.action,
      dateFrom: this.toDateParam(value.dateFrom),
      dateTo: this.toDateParam(value.dateTo),
      page: this.page,
      pageSize: this.pageSize
    };
  }

  private toDateParam(value: Date | null): string {
    if (!value) {
      return '';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
