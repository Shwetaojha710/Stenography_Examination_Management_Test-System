import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { CandidateDemoAudio, CandidateOnboardingService } from '../onboarding/candidate-onboarding.service';

const SEEK_TOLERANCE_SECONDS = 0.4;

@Component({
  selector: 'app-candidate-demo',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
    MatProgressBarModule
  ],
  templateUrl: './demo.component.html',
  styleUrl: './demo.component.scss'
})
export class CandidateDemoComponent implements OnInit, OnDestroy {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  readonly form = this.formBuilder.nonNullable.group({
    confirmed: [{ value: false, disabled: true }, Validators.requiredTrue]
  });

  demo: CandidateDemoAudio | null = null;
  loading = true;
  submitting = false;
  errorMessage = '';
  playing = false;
  currentTime = 0;
  duration = 0;
  listenedCompletely = false;
  private maxHeard = 0;
  private player: HTMLAudioElement | null = null;

  get progressPercent(): number {
    if (!this.duration) {
      return 0;
    }
    return Math.min(100, (this.currentTime / this.duration) * 100);
  }

  get currentTimeLabel(): string {
    return this.formatTime(this.currentTime);
  }

  get durationLabel(): string {
    return this.formatTime(this.duration);
  }

  get canConfirmAudio(): boolean {
    return this.listenedCompletely || !!this.demo?.demoAudioConfirmedAt;
  }

  get canContinue(): boolean {
    if (this.submitting || !this.demo?.audio) {
      return false;
    }
    if (this.demo.demoAudioConfirmedAt) {
      return true;
    }
    return this.listenedCompletely && this.form.controls.confirmed.value === true;
  }

  ngOnInit(): void {
    this.onboarding.getDemoAudio().subscribe({
      next: (demo) => {
        this.applyDemo(demo);
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        if (error.message.toLowerCase().includes('keyboard')) {
          void this.router.navigate(['/candidate/keyboard-test']);
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.player?.pause();
  }

  togglePlayback(player: HTMLAudioElement): void {
    this.player = player;
    if (player.paused) {
      void player.play();
    } else {
      player.pause();
    }
  }

  onLoadedMetadata(player: HTMLAudioElement): void {
    this.player = player;
    this.duration = Number.isFinite(player.duration) ? player.duration : 0;
  }

  onTimeUpdate(player: HTMLAudioElement): void {
    if (player.currentTime > this.maxHeard + SEEK_TOLERANCE_SECONDS) {
      player.currentTime = this.maxHeard;
      return;
    }
    this.maxHeard = Math.max(this.maxHeard, player.currentTime);
    this.currentTime = player.currentTime;
    if (this.duration && this.maxHeard >= this.duration - 0.35) {
      this.markListened();
    }
  }

  onSeeking(player: HTMLAudioElement): void {
    if (player.currentTime > this.maxHeard + SEEK_TOLERANCE_SECONDS) {
      player.currentTime = this.maxHeard;
    }
  }

  onEnded(): void {
    this.playing = false;
    this.currentTime = this.duration;
    this.markListened();
  }

  onPlay(): void {
    this.playing = true;
  }

  onPause(): void {
    this.playing = false;
  }

  continue(): void {
    if (!this.canContinue || !this.demo?.audio) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.demo.demoAudioConfirmedAt) {
      void this.router.navigate(['/candidate/exam-pin']);
      return;
    }

    this.submitting = true;
    this.errorMessage = '';
    this.onboarding
      .confirmDemoAudio({
        audioId: this.demo.audio.id,
        listenedCompletely: true,
        durationSeconds: this.duration || undefined
      })
      .subscribe({
        next: (demo) => {
          this.applyDemo(demo);
          this.submitting = false;
          void this.router.navigate(['/candidate/exam-pin']);
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
          this.submitting = false;
        }
      });
  }

  private applyDemo(demo: CandidateDemoAudio): void {
    this.demo = demo;
    if (demo.demoAudioConfirmedAt) {
      this.markListened();
      this.form.patchValue({ confirmed: true });
    }
  }

  private markListened(): void {
    this.listenedCompletely = true;
    this.form.controls.confirmed.enable({ emitEvent: false });
  }

  private formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return '00:00';
    }
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const remaining = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
  }
}
