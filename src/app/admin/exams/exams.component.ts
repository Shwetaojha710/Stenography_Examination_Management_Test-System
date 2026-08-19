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
import { AdminExam, ExamAdminService, ExamOptions } from './exam-admin.service';
import { ConfirmDialogComponent } from '../candidates/confirm-dialog.component';

@Component({
  selector: 'app-admin-exams',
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
  templateUrl: './exams.component.html',
  styleUrl: './exams.component.scss'
})
export class AdminExamsComponent implements OnInit {
  private readonly examService = inject(ExamAdminService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly displayedColumns = [
    'name',
    'examDate',
    'language',
    'typingFont',
    'dictationSpeedWpm',
    'durations',
    'status',
    'actions'
  ];
  readonly filters = this.formBuilder.nonNullable.group({
    search: [''],
    language: [''],
    status: ['']
  });

  options: ExamOptions | null = null;
  exams: AdminExam[] = [];
  total = 0;
  page = 1;
  pageSize = 10;
  loading = false;

  ngOnInit(): void {
    this.examService.getOptions().subscribe({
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
    this.examService.list({ ...this.filters.getRawValue(), page: this.page, pageSize: this.pageSize }).subscribe({
      next: (response) => {
        this.exams = response.data;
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

  toggleActive(exam: AdminExam): void {
    const activating = !exam.isActive;
    this.dialog
      .open(ConfirmDialogComponent, {
        data: {
          title: activating ? 'Activate exam' : 'Deactivate exam',
          message: activating
            ? `Activate ${exam.name}? It will be available for new batches.`
            : `Deactivate ${exam.name}? It will no longer be available for new batches.`,
          confirmLabel: activating ? 'Activate' : 'Deactivate'
        }
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        const request$ = activating ? this.examService.activate(exam.id) : this.examService.deactivate(exam.id);
        request$.subscribe({
          next: () => {
            this.snackBar.open(activating ? 'Exam activated.' : 'Exam deactivated.', 'Dismiss', { duration: 3000 });
            this.load();
          },
          error: (error: Error) => this.snackBar.open(error.message, 'Dismiss', { duration: 4000 })
        });
      });
  }
}
