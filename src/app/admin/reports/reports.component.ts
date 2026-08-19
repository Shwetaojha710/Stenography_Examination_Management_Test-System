import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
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
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatMenuModule } from '@angular/material/menu';
import { ReportAdminService } from './report-admin.service';
import { ReportColumn, ReportOptions, ReportSummaryItem, ReportTypeOption } from './report.models';

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [
    ReactiveFormsModule,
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
    MatDatepickerModule,
    MatButtonToggleModule,
    MatMenuModule
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss'
})
export class AdminReportsComponent implements OnInit {
  private readonly reports = inject(ReportAdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);

  readonly filters = this.formBuilder.nonNullable.group({
    type: ['candidates'],
    search: [''],
    status: [''],
    batchId: [''],
    labId: [''],
    dateFrom: [null as Date | null],
    dateTo: [null as Date | null]
  });

  options: ReportOptions | null = null;
  title = 'Candidate report';
  description = 'Registered candidates with batch, lab, and seat assignment.';
  columns: ReportColumn[] = [];
  displayedColumns: string[] = [];
  rows: Array<Record<string, string | number | null>> = [];
  summary: ReportSummaryItem[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  loading = false;
  exporting = false;

  get reportTypes(): ReportTypeOption[] {
    return this.options?.reports || [];
  }

  get selectedReport(): ReportTypeOption | undefined {
    return this.reportTypes.find((item) => item.id === this.filters.controls.type.value);
  }

  ngOnInit(): void {
    this.reports.getOptions().subscribe({
      next: (options) => {
        this.options = options;
      },
      error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
    });
    this.filters.valueChanges.pipe(debounceTime(300)).subscribe(() => {
      this.page = 1;
      this.load();
    });
    this.load();
  }

  load(): void {
    const type = this.filters.controls.type.value;
    this.loading = true;
    this.reports.list(type, this.queryParams()).subscribe({
      next: (response) => {
        this.title = response.title;
        this.description = response.description;
        this.columns = response.columns;
        this.displayedColumns = response.columns.map((column) => column.key);
        this.rows = response.data;
        this.summary = response.summary || [];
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

  selectType(type: string): void {
    this.filters.patchValue({ type, status: '' });
  }

  clearFilters(): void {
    this.filters.patchValue({
      search: '',
      status: '',
      batchId: '',
      labId: '',
      dateFrom: null,
      dateTo: null
    });
  }

  export(format: 'csv' | 'excel'): void {
    const type = this.filters.controls.type.value;
    this.exporting = true;
    this.reports.export(type, format, this.queryParams()).subscribe({
      next: (response) => {
        this.exporting = false;
        const blob = response.body;
        if (!blob) {
          this.snackBar.open('Export failed.', 'Dismiss', { duration: 4000 });
          return;
        }
        const filename = this.filenameFrom(response.headers.get('content-disposition'), `${type}-report.${format === 'excel' ? 'xls' : 'csv'}`);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (error: Error) => {
        this.exporting = false;
        this.snackBar.open(error.message, 'Dismiss', { duration: 4000 });
      }
    });
  }

  private queryParams(): Record<string, string | number | undefined> {
    const value = this.filters.getRawValue();
    return {
      search: value.search,
      status: value.status,
      batchId: value.batchId,
      labId: value.labId,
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

  private filenameFrom(header: string | null, fallback: string): string {
    if (!header) {
      return fallback;
    }
    const match = /filename="?([^"]+)"?/i.exec(header);
    return match?.[1] || fallback;
  }
}
