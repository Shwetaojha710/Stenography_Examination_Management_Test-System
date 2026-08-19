import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { BatchAdminService, NamedRef } from '../batch-admin.service';

@Component({
  selector: 'app-batch-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatSnackBarModule
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './batch-form.component.html',
  styleUrl: './batch-form.component.scss'
})
export class BatchFormComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly batchService = inject(BatchAdminService);
  private readonly snackBar = inject(MatSnackBar);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    examId: ['', Validators.required],
    examDate: [null as Date | null],
    startTime: [''],
    endTime: [''],
    maxCandidates: [30, [Validators.required, Validators.min(1)]],
    status: ['upcoming']
  });

  exams: NamedRef[] = [];
  statuses: string[] = [];
  isEdit = false;
  batchId: string | null = null;
  saving = false;
  errorMessage = '';

  ngOnInit(): void {
    this.batchId = this.route.snapshot.paramMap.get('id');
    this.isEdit = this.router.url.includes('/edit/');
    this.batchService.getOptions().subscribe({
      next: (options) => {
        this.exams = options.exams;
        this.statuses = options.statuses;
      }
    });

    if (this.isEdit && this.batchId) {
      this.batchService.getById(this.batchId).subscribe({
        next: (batch) => {
          if (batch.status === 'closed') {
            this.errorMessage = 'Closed batches cannot be edited.';
            this.form.disable();
            return;
          }
          this.form.patchValue({
            name: batch.name,
            examId: batch.examId,
            examDate: this.parseDate(batch.examDate),
            startTime: batch.startTime || '',
            endTime: batch.endTime || '',
            maxCandidates: batch.maxCandidates,
            status: batch.status
          });
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
        }
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    const value = this.form.getRawValue();
    const payload = {
      name: value.name.trim(),
      examId: value.examId,
      examDate: this.formatDate(value.examDate),
      startTime: value.startTime || null,
      endTime: value.endTime || null,
      maxCandidates: Number(value.maxCandidates),
      status: value.status
    };
    const request$ =
      this.isEdit && this.batchId
        ? this.batchService.update(this.batchId, payload)
        : this.batchService.create(payload);

    request$.subscribe({
      next: (batch) => {
        this.snackBar.open(this.isEdit ? 'Batch updated.' : 'Batch created.', 'Dismiss', { duration: 3000 });
        void this.router.navigate(['/admin/batches', batch.id]);
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.saving = false;
      }
    });
  }

  private parseDate(value: string | null): Date | null {
    if (!value) {
      return null;
    }
    const [year, month, day] = value.split('-').map(Number);
    return year && month && day ? new Date(year, month - 1, day) : null;
  }

  private formatDate(value: Date | null): string | null {
    if (!value) {
      return null;
    }
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${value.getFullYear()}-${month}-${day}`;
  }
}
