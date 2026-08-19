import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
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
import { CandidateAdminService } from './candidate-admin.service';
import { AdminCandidate, CandidateOptions } from './candidate.models';
import { ConfirmDialogComponent } from './confirm-dialog.component';

@Component({
  selector: 'app-admin-candidates',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TitleCasePipe,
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
  templateUrl: './candidates.component.html',
  styleUrl: './candidates.component.scss'
})
export class AdminCandidatesComponent implements OnInit {
  private readonly candidateService = inject(CandidateAdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly displayedColumns = [
    'photo',
    'rollNumber',
    'fullName',
    'batch',
    'lab',
    'seatNumber',
    'language',
    'status',
    'actions'
  ];

  readonly filters = this.formBuilder.nonNullable.group({
    search: [''],
    status: [''],
    batchId: [''],
    labId: [''],
    language: ['']
  });

  options: CandidateOptions | null = null;
  candidates: AdminCandidate[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  loading = false;

  ngOnInit(): void {
    this.candidateService.getOptions().subscribe({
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
    this.candidateService
      .list({
        ...this.filters.getRawValue(),
        page: this.page,
        pageSize: this.pageSize
      })
      .subscribe({
        next: (response) => {
          this.candidates = response.data;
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
      status: '',
      batchId: '',
      labId: '',
      language: ''
    });
  }

  deactivate(candidate: AdminCandidate): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: 'Deactivate candidate',
          message: `Deactivate ${candidate.fullName} (${candidate.rollNumber})? They will not be able to log in.`,
          confirmLabel: 'Deactivate'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.candidateService.deactivate(candidate.id).subscribe({
          next: () => {
            this.snackBar.open('Candidate deactivated.', 'Dismiss', { duration: 3000 });
            this.load();
          },
          error: (error: Error) => {
            this.snackBar.open(error.message, 'Dismiss', { duration: 4000 });
          }
        });
      });
  }
}
