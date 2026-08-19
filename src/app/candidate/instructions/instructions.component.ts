import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CandidateInstructions, CandidateOnboardingService } from '../onboarding/candidate-onboarding.service';

@Component({
  selector: 'app-candidate-instructions',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatCheckboxModule,
    MatButtonModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './instructions.component.html',
  styleUrl: './instructions.component.scss'
})
export class CandidateInstructionsComponent implements OnInit {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  readonly form = this.formBuilder.nonNullable.group({
    confirmed: [false, Validators.requiredTrue]
  });

  content: CandidateInstructions | null = null;
  loading = true;
  submitting = false;
  errorMessage = '';

  ngOnInit(): void {
    this.onboarding.getInstructions().subscribe({
      next: (content) => {
        this.content = content;
        if (content.instructionsConfirmedAt) {
          this.form.patchValue({ confirmed: true });
        }
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        if (error.message.toLowerCase().includes('profile')) {
          void this.router.navigate(['/candidate/profile']);
        }
      }
    });
  }

  continue(): void {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting = true;
    this.errorMessage = '';
    this.onboarding.confirmInstructions().subscribe({
      next: () => {
        void this.router.navigate(['/candidate/keyboard-test']);
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.submitting = false;
      }
    });
  }
}
