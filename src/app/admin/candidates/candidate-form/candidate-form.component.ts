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
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { CandidateAdminService } from '../candidate-admin.service';
import { CandidateOptions, CandidatePayload } from '../candidate.models';

@Component({
  selector: 'app-candidate-form',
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
    MatIconModule,
    MatSnackBarModule
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './candidate-form.component.html',
  styleUrl: './candidate-form.component.scss'
})
export class CandidateFormComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly candidateService = inject(CandidateAdminService);
  private readonly snackBar = inject(MatSnackBar);

  readonly form = this.formBuilder.nonNullable.group({
    rollNumber: ['', Validators.required],
    registrationNumber: ['', Validators.required],
    fullName: ['', Validators.required],
    fatherName: [''],
    dateOfBirth: [null as Date | null],
    language: [''],
    typingFont: [''],
    batchId: [''],
    labId: [''],
    seatNumber: [''],
    status: ['active']
  });

  options: CandidateOptions | null = null;
  isEdit = false;
  candidateId: string | null = null;
  photoPreview: string | null = null;
  selectedPhoto: File | null = null;
  saving = false;
  errorMessage = '';

  ngOnInit(): void {
    this.candidateId = this.route.snapshot.paramMap.get('id');
    this.isEdit = this.router.url.includes('/edit/');

    this.candidateService.getOptions().subscribe({
      next: (options) => {
        this.options = options;
      }
    });

    if (this.isEdit && this.candidateId) {
      this.candidateService.getById(this.candidateId).subscribe({
        next: (candidate) => {
          this.form.patchValue({
            rollNumber: candidate.rollNumber,
            registrationNumber: candidate.registrationNumber || '',
            fullName: candidate.fullName,
            fatherName: candidate.fatherName || '',
            dateOfBirth: this.parseDate(candidate.dateOfBirth),
            language: candidate.language || '',
            typingFont: candidate.typingFont || '',
            batchId: candidate.batchId || '',
            labId: candidate.labId || '',
            seatNumber: candidate.seatNumber || '',
            status: candidate.status
          });
          this.photoPreview = candidate.photoPath;
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
        }
      });
    }
  }

  onBatchChange(batchId: string): void {
    const batch = this.options?.batches.find((item) => item.id === batchId);
    if (batch?.labId && !this.form.controls.labId.value) {
      this.form.patchValue({ labId: batch.labId });
    }
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.selectedPhoto = file;
    this.photoPreview = URL.createObjectURL(file);
  }

  submit(): void {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    const payload = this.toPayload();
    const request$ =
      this.isEdit && this.candidateId
        ? this.candidateService.update(this.candidateId, payload)
        : this.candidateService.create(payload);

    request$
      .pipe(
        switchMap((candidate) => {
          if (!this.selectedPhoto) {
            return of(candidate);
          }
          return this.candidateService.uploadPhoto(candidate.id, this.selectedPhoto);
        })
      )
      .subscribe({
        next: (candidate) => {
          this.snackBar.open(this.isEdit ? 'Candidate updated.' : 'Candidate added.', 'Dismiss', {
            duration: 3000
          });
          void this.router.navigate(['/admin/candidates', candidate.id]);
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
          this.saving = false;
        }
      });
  }

  private toPayload(): CandidatePayload {
    const value = this.form.getRawValue();
    return {
      rollNumber: value.rollNumber.trim(),
      registrationNumber: value.registrationNumber.trim(),
      fullName: value.fullName.trim(),
      fatherName: value.fatherName.trim() || null,
      dateOfBirth: this.formatDate(value.dateOfBirth),
      language: value.language || null,
      typingFont: value.typingFont || null,
      batchId: value.batchId || null,
      labId: value.labId || null,
      seatNumber: value.seatNumber.trim() || null,
      status: value.status === 'inactive' ? 'inactive' : 'active'
    };
  }

  private parseDate(value: string | null): Date | null {
    if (!value) {
      return null;
    }
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) {
      return null;
    }
    return new Date(year, month - 1, day);
  }

  private formatDate(value: Date | null): string | null {
    if (!value) {
      return null;
    }
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
