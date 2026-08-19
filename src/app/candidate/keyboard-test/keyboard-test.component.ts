import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  CandidateKeyboardTest,
  CandidateOnboardingService,
  KeyboardFontOption
} from '../onboarding/candidate-onboarding.service';

const FONT_SIZES = [16, 18, 20, 22, 24, 28, 32];

@Component({
  selector: 'app-keyboard-test',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './keyboard-test.component.html',
  styleUrl: './keyboard-test.component.scss'
})
export class KeyboardTestComponent implements OnInit {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  readonly form = this.formBuilder.nonNullable.group({
    confirmed: [false, Validators.requiredTrue]
  });

  config: CandidateKeyboardTest | null = null;
  fonts: KeyboardFontOption[] = [];
  selectedFont: KeyboardFontOption | null = null;
  typedText = '';
  fontSize = 20;
  lastKey = '';
  keyboardDetected = false;
  loading = true;
  submitting = false;
  errorMessage = '';

  get characterCount(): number {
    return this.typedText.length;
  }

  get canDecreaseSize(): boolean {
    return this.fontSize > FONT_SIZES[0];
  }

  get canIncreaseSize(): boolean {
    return this.fontSize < FONT_SIZES[FONT_SIZES.length - 1];
  }

  get canConfirm(): boolean {
    return this.form.valid && (this.keyboardDetected || !!this.config?.keyboardConfirmedAt) && !this.submitting;
  }

  ngOnInit(): void {
    this.onboarding.getKeyboardTest().subscribe({
      next: (config) => {
        this.config = config;
        this.fonts = config.fonts;
        this.selectedFont = this.matchFont(config.typingFont, config.fonts);
        if (config.keyboardConfirmedAt) {
          this.form.patchValue({ confirmed: true });
        }
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        if (error.message.toLowerCase().includes('instruction')) {
          void this.router.navigate(['/candidate/instructions']);
        }
      }
    });
  }

  selectFont(fontId: string): void {
    this.selectedFont = this.fonts.find((font) => font.id === fontId) || this.selectedFont;
  }

  onKeyDown(event: KeyboardEvent): void {
    this.lastKey = event.key === ' ' ? 'Space' : event.key;
    this.keyboardDetected = true;
  }

  onTyped(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.typedText = target.value;
    if (target.value.length > 0) {
      this.keyboardDetected = true;
    }
  }

  decreaseSize(): void {
    const index = FONT_SIZES.indexOf(this.fontSize);
    if (index > 0) {
      this.fontSize = FONT_SIZES[index - 1];
    }
  }

  increaseSize(): void {
    const index = FONT_SIZES.indexOf(this.fontSize);
    if (index < FONT_SIZES.length - 1) {
      this.fontSize = FONT_SIZES[index + 1];
    }
  }

  clear(): void {
    this.typedText = '';
    this.lastKey = '';
  }

  confirm(): void {
    if (!this.canConfirm) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting = true;
    this.errorMessage = '';
    this.onboarding
      .confirmKeyboardTest({
        characterCount: this.characterCount,
        typingFont: this.selectedFont?.label || 'Hindi',
        keyboardDetected: this.keyboardDetected
      })
      .subscribe({
        next: (config) => {
          this.config = config;
          this.submitting = false;
          void this.router.navigate(['/candidate/demo']);
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
          this.submitting = false;
        }
      });
  }
  private matchFont(typingFont: string | null, fonts: KeyboardFontOption[]): KeyboardFontOption {
    const value = (typingFont || '').toLowerCase();
    if (value.includes('kruti')) {
      return fonts.find((font) => font.id === 'krutidev010') || fonts[0];
    }
    if (value.includes('mangal') || value.includes('inscript')) {
      return fonts.find((font) => font.id === 'mangal-inscript') || fonts[0];
    }
    if (value.includes('english') || value.includes('times') || value.includes('arial')) {
      return fonts.find((font) => font.id === 'english') || fonts[0];
    }
    return fonts.find((font) => font.id === 'hindi') || fonts[0];
  }
}
