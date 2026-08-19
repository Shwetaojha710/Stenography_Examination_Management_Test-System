import { Component, DestroyRef, OnDestroy, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CandidateExamPin, CandidateOnboardingService } from '../onboarding/candidate-onboarding.service';

@Component({
  selector: 'app-exam-pin',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './exam-pin.component.html',
  styleUrl: './exam-pin.component.scss'
})
export class ExamPinComponent implements OnInit, OnDestroy {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private pinTimer: ReturnType<typeof setTimeout> | null = null;
  private pinRequest = 0;

  readonly form = this.formBuilder.nonNullable.group({
    pin: ['', [Validators.required, Validators.minLength(4)]],
    declared: [false, Validators.requiredTrue]
  });

  config: CandidateExamPin | null = null;
  loading = true;
  submitting = false;
  validating = false;
  pinVerified = false;
  pinError = '';
  errorMessage = '';

  get alreadyStarted(): boolean {
    return Boolean(this.config?.examStartedAt || this.config?.examPinConfirmedAt);
  }

  get durationLabel(): string {
    const minutes = this.config?.examDurationMinutes;
    if (!minutes) {
      return '—';
    }
    const parts = [
      this.config?.dictationDurationMinutes ? `Dictation ${this.config.dictationDurationMinutes} min` : null,
      this.config?.transcriptionDurationMinutes
        ? `Transcription ${this.config.transcriptionDurationMinutes} min`
        : null,
      this.config?.reviewDurationMinutes ? `Review ${this.config.reviewDurationMinutes} min` : null
    ].filter(Boolean);
    return parts.length ? `${minutes} minutes (${parts.join(' · ')})` : `${minutes} minutes`;
  }

  get canStart(): boolean {
    if (this.submitting || !this.config) {
      return false;
    }
    if (!this.form.controls.declared.value) {
      return false;
    }
    return this.alreadyStarted || this.pinVerified;
  }

  ngOnInit(): void {
    this.onboarding.getExamPin().subscribe({
      next: (config) => {
        this.applyConfig(config);
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        if (error.message.toLowerCase().includes('demo')) {
          void this.router.navigate(['/candidate/demo']);
        }
      }
    });

    this.form.controls.pin.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((pin) => {
      this.pinVerified = false;
      this.pinError = '';
      if (this.pinTimer) {
        clearTimeout(this.pinTimer);
      }
      const value = String(pin || '').trim();
      if (value.length < 4) {
        return;
      }
      this.pinTimer = setTimeout(() => this.validatePin(value), 400);
    });
  }

  ngOnDestroy(): void {
    if (this.pinTimer) {
      clearTimeout(this.pinTimer);
    }
  }

  start(): void {
    if (!this.canStart) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.alreadyStarted) {
      void this.router.navigate(['/candidate/dictation']);
      return;
    }

    this.submitting = true;
    this.errorMessage = '';
    this.onboarding
      .startExam({
        pin: this.form.controls.pin.value.trim(),
        declared: true
      })
      .subscribe({
        next: (config) => {
          this.applyConfig(config);
          this.submitting = false;
          void this.router.navigate([config.nextRoute || '/candidate/dictation']);
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
          this.pinVerified = false;
          if (error.message.toLowerCase().includes('pin')) {
            this.pinError = error.message;
          }
          this.submitting = false;
        }
      });
  }

  private validatePin(pin: string): void {
    const requestId = ++this.pinRequest;
    this.validating = true;
    this.onboarding.validateExamPin(pin).subscribe({
      next: () => {
        if (requestId !== this.pinRequest) {
          return;
        }
        this.pinVerified = true;
        this.pinError = '';
        this.validating = false;
      },
      error: (error: Error) => {
        if (requestId !== this.pinRequest) {
          return;
        }
        this.pinVerified = false;
        this.pinError = error.message;
        this.validating = false;
      }
    });
  }

  private applyConfig(config: CandidateExamPin): void {
    this.config = config;
    if (config.examStartedAt || config.examPinConfirmedAt) {
      this.pinVerified = true;
      this.form.patchValue({ declared: true });
    }
  }
}
