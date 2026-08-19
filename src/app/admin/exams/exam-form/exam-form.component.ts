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
import { ExamAdminService, ExamOptions } from '../exam-admin.service';

@Component({
  selector: 'app-exam-form',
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
  templateUrl: './exam-form.component.html',
  styleUrl: './exam-form.component.scss'
})
export class ExamFormComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly examService = inject(ExamAdminService);
  private readonly snackBar = inject(MatSnackBar);

  readonly form = this.formBuilder.nonNullable.group({
    name: ['', Validators.required],
    examDate: [null as Date | null],
    language: ['English', Validators.required],
    typingFont: ['Times New Roman', Validators.required],
    dictationSpeedWpm: [80, [Validators.required, Validators.min(1)]],
    dictationDurationMinutes: [5, [Validators.required, Validators.min(1)]],
    transcriptionDurationMinutes: [40, [Validators.required, Validators.min(1)]],
    reviewDurationMinutes: [2, [Validators.required, Validators.min(1)]],
    status: ['active' as 'active' | 'inactive']
  });

  options: ExamOptions | null = null;
  isEdit = false;
  examId: string | null = null;
  saving = false;
  errorMessage = '';

  ngOnInit(): void {
    this.examId = this.route.snapshot.paramMap.get('id');
    this.isEdit = this.router.url.includes('/edit/');
    this.examService.getOptions().subscribe({
      next: (options) => {
        this.options = options;
        if (!this.isEdit) {
          this.form.patchValue({
            language: options.defaults.language,
            typingFont: options.defaults.typingFont,
            dictationSpeedWpm: options.defaults.dictationSpeedWpm,
            dictationDurationMinutes: options.defaults.dictationDurationMinutes,
            transcriptionDurationMinutes: options.defaults.transcriptionDurationMinutes,
            reviewDurationMinutes: options.defaults.reviewDurationMinutes
          });
        }
      }
    });

    if (this.isEdit && this.examId) {
      this.examService.getById(this.examId).subscribe({
        next: (exam) => this.form.patchValue({
          name: exam.name,
          examDate: this.parseDate(exam.examDate),
          language: exam.language,
          typingFont: exam.typingFont,
          dictationSpeedWpm: exam.dictationSpeedWpm,
          dictationDurationMinutes: exam.dictationDurationMinutes,
          transcriptionDurationMinutes: exam.transcriptionDurationMinutes,
          reviewDurationMinutes: exam.reviewDurationMinutes,
          status: exam.status
        }),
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
      examDate: this.formatDate(value.examDate),
      language: value.language,
      typingFont: value.typingFont,
      dictationSpeedWpm: Number(value.dictationSpeedWpm),
      dictationDurationMinutes: Number(value.dictationDurationMinutes),
      transcriptionDurationMinutes: Number(value.transcriptionDurationMinutes),
      reviewDurationMinutes: Number(value.reviewDurationMinutes),
      status: value.status
    };
    const request$ = this.isEdit && this.examId
      ? this.examService.update(this.examId, payload)
      : this.examService.create(payload);
    request$.subscribe({
      next: (exam) => {
        this.snackBar.open(this.isEdit ? 'Exam updated.' : 'Exam created.', 'Dismiss', { duration: 3000 });
        void this.router.navigate(['/admin/exams', exam.id]);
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
