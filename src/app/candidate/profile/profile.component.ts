import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CandidateExamProfile, CandidateOnboardingService } from '../onboarding/candidate-onboarding.service';

@Component({
  selector: 'app-candidate-profile',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    MatCardModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class CandidateProfileComponent implements OnInit {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  readonly form = this.formBuilder.nonNullable.group({
    confirmed: [false, Validators.requiredTrue]
  });

  profile: CandidateExamProfile | null = null;
  loading = true;
  submitting = false;
  errorMessage = '';

  ngOnInit(): void {
    this.onboarding.getProfile().subscribe({
      next: (profile) => {
        this.profile = profile;
        if (profile.profileConfirmedAt) {
          this.form.patchValue({ confirmed: true });
        }
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }

  proceed(): void {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting = true;
    this.errorMessage = '';
    this.onboarding.confirmProfile().subscribe({
      next: () => {
        void this.router.navigate(['/candidate/instructions']);
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.submitting = false;
      }
    });
  }
}
