import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';
import {
  CandidateOnboardingService,
  CandidatePreview,
  KeyboardFontOption
} from '../onboarding/candidate-onboarding.service';

@Component({
  selector: 'app-preview',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule, DatePipe],
  templateUrl: './preview.component.html',
  styleUrl: './preview.component.scss'
})
export class PreviewComponent implements OnInit {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  config: CandidatePreview | null = null;
  selectedFont: KeyboardFontOption | null = null;
  loading = true;
  errorMessage = '';

  get typingFontLabel(): string {
    return this.selectedFont?.label || this.config?.candidate.typingFont || '—';
  }

  get submissionStatus(): string {
    return this.config?.submissionStatus || (this.config?.submittedAt ? 'Submitted' : 'Pending');
  }

  ngOnInit(): void {
    this.onboarding.getPreview().subscribe({
      next: (config) => {
        this.config = config;
        this.selectedFont = this.matchFont(config.candidate.typingFont, config.fonts || []);
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        if (error.message.toLowerCase().includes('submitted')) {
          void this.router.navigate(['/candidate/review']);
        }
      }
    });
  }

  exit(): void {
    this.auth.logout();
    void this.router.navigate(['/candidate/login']);
  }

  private matchFont(typingFont: string | null, fonts: KeyboardFontOption[]): KeyboardFontOption | null {
    if (!fonts.length) {
      return null;
    }
    const value = (typingFont || '').toLowerCase();
    if (value.includes('kruti')) {
      return fonts.find((font) => font.id === 'krutidev010') || fonts[0];
    }
    if (value.includes('mangal') || value.includes('inscript')) {
      return fonts.find((font) => font.id === 'mangal-inscript') || fonts[0];
    }
    if (value.includes('hindi')) {
      return fonts.find((font) => font.id === 'hindi') || fonts[0];
    }
    return fonts.find((font) => font.label.toLowerCase() === value) || fonts[0];
  }
}
