import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
import { MatTooltipModule } from '@angular/material/tooltip';
import { AdminSystem, SYSTEM_STATUSES, SystemAdminService } from './system-admin.service';

@Component({
  selector: 'app-admin-systems',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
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
    MatTooltipModule
  ],
  templateUrl: './systems.component.html',
  styleUrl: './systems.component.scss'
})
export class AdminSystemsComponent implements OnInit {
  private readonly systemService = inject(SystemAdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);

  readonly displayedColumns = ['systemNumber', 'seatNumber', 'ipAddress', 'lab', 'status', 'actions'];
  readonly statuses = SYSTEM_STATUSES;
  readonly filters = this.formBuilder.nonNullable.group({
    search: [''],
    labId: [''],
    status: ['']
  });

  labs: { id: string; name: string; code: string }[] = [];
  systems: AdminSystem[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  loading = false;

  ngOnInit(): void {
    this.systemService.getOptions().subscribe({
      next: (options) => {
        this.labs = options.labs;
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
    this.systemService.list({ ...this.filters.getRawValue(), page: this.page, pageSize: this.pageSize }).subscribe({
      next: (response) => {
        this.systems = response.data;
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
}
