import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CandidateDictation, CandidateOnboardingService } from '../onboarding/candidate-onboarding.service';

const SEEK_TOLERANCE_SECONDS = 0.35;

@Component({
  selector: 'app-dictation',
  standalone: true,
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './dictation.component.html',
  styleUrl: './dictation.component.scss'
})
export class DictationComponent implements OnInit, OnDestroy {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly router = inject(Router);

  config: CandidateDictation | null = null;
  loading = true;
  errorMessage = '';
  audioStatus = 'Waiting';
  remainingSeconds = 0;
  needsUserStart = false;
  private player: HTMLAudioElement | null = null;
  private maxHeard = 0;
  private endsAtMs = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private completing = false;
  private restoring = false;

  get remainingLabel(): string {
    return this.formatTime(this.remainingSeconds);
  }

  ngOnInit(): void {
    this.onboarding
      .getDictation()
      .pipe(
        switchMap((config) => {
          if (config.dictationEndedAt) {
            void this.router.navigate(['/candidate/transcription']);
            return EMPTY;
          }
          if (!config.dictationStartedAt && config.audio) {
            return this.onboarding.startDictation();
          }
          return of(config);
        })
      )
      .subscribe({
        next: (config) => {
          this.applyConfig(config);
          this.loading = false;
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
          this.loading = false;
          if (error.message.toLowerCase().includes('pin')) {
            void this.router.navigate(['/candidate/exam-pin']);
          }
        }
      });
  }

  ngOnDestroy(): void {
    this.clearTimer();
    this.player?.pause();
  }

  beginPlayback(player: HTMLAudioElement): void {
    this.needsUserStart = false;
    this.lockAndPlay(player);
  }

  onLoadedMetadata(player: HTMLAudioElement): void {
    this.player = player;
    this.lockPlayer(player);
    this.restorePosition(player);
    void this.tryPlay(player);
  }

  onTimeUpdate(player: HTMLAudioElement): void {
    if (this.restoring) {
      return;
    }
    const expected = this.elapsedSeconds();
    if (player.currentTime > this.maxHeard + SEEK_TOLERANCE_SECONDS) {
      player.currentTime = this.maxHeard;
      return;
    }
    if (player.currentTime + SEEK_TOLERANCE_SECONDS < Math.min(expected, player.duration || expected)) {
      player.currentTime = Math.min(expected, player.duration || expected);
      return;
    }
    this.maxHeard = Math.max(this.maxHeard, player.currentTime);
  }

  onSeeking(player: HTMLAudioElement): void {
    if (this.restoring) {
      return;
    }
    const expected = this.elapsedSeconds();
    if (player.currentTime > this.maxHeard + SEEK_TOLERANCE_SECONDS) {
      player.currentTime = this.maxHeard;
    } else if (player.currentTime + SEEK_TOLERANCE_SECONDS < expected) {
      player.currentTime = Math.min(expected, player.duration || expected);
    }
  }

  onRateChange(player: HTMLAudioElement): void {
    if (player.playbackRate !== 1) {
      player.playbackRate = 1;
    }
  }

  onPlay(): void {
    this.audioStatus = 'Playing';
    this.needsUserStart = false;
  }

  onPause(player: HTMLAudioElement): void {
    if (this.completing || this.remainingSeconds <= 0) {
      this.audioStatus = 'Stopped';
      return;
    }
    this.audioStatus = 'Playing';
    void player.play().catch(() => {
      this.needsUserStart = true;
      this.audioStatus = 'Waiting to start';
    });
  }

  onEnded(): void {
    this.audioStatus = this.remainingSeconds > 0 ? 'Audio finished' : 'Stopped';
  }

  preventMenu(event: Event): void {
    event.preventDefault();
  }

  private applyConfig(config: CandidateDictation): void {
    this.config = config;
    this.remainingSeconds = config.remainingSeconds;
    this.endsAtMs = Date.now() + config.remainingSeconds * 1000;
    if (config.dictationEndedAt || config.remainingSeconds <= 0) {
      void this.finish();
      return;
    }
    if (!config.audio) {
      this.audioStatus = 'Unavailable';
      return;
    }
    this.audioStatus = 'Starting';
    this.startTimer();
  }

  private startTimer(): void {
    this.clearTimer();
    this.timer = setInterval(() => {
      this.remainingSeconds = Math.max(0, Math.ceil((this.endsAtMs - Date.now()) / 1000));
      if (this.remainingSeconds <= 0) {
        void this.finish();
      }
    }, 250);
  }

  private async tryPlay(player: HTMLAudioElement): Promise<void> {
    this.lockPlayer(player);
    try {
      await player.play();
      this.needsUserStart = false;
      this.audioStatus = 'Playing';
    } catch {
      this.needsUserStart = true;
      this.audioStatus = 'Waiting to start';
    }
  }

  private lockAndPlay(player: HTMLAudioElement): void {
    this.player = player;
    this.lockPlayer(player);
    this.restorePosition(player);
    void this.tryPlay(player);
  }

  private lockPlayer(player: HTMLAudioElement): void {
    player.playbackRate = 1;
    player.preload = 'auto';
    player.controls = false;
    player.setAttribute('controlsList', 'nodownload noplaybackrate noremoteplayback');
    player.setAttribute('disablePictureInPicture', 'true');
  }

  private restorePosition(player: HTMLAudioElement): void {
    const elapsed = this.elapsedSeconds();
    const duration = Number.isFinite(player.duration) ? player.duration : elapsed;
    this.restoring = true;
    player.currentTime = Math.min(elapsed, duration);
    this.maxHeard = player.currentTime;
    this.restoring = false;
  }

  private elapsedSeconds(): number {
    const total = (this.config?.dictationDurationMinutes || 5) * 60;
    return Math.max(0, total - this.remainingSeconds);
  }

  private async finish(): Promise<void> {
    if (this.completing) {
      return;
    }
    this.completing = true;
    this.clearTimer();
    this.remainingSeconds = 0;
    this.audioStatus = 'Stopped';
    this.player?.pause();
    try {
      await new Promise<void>((resolve, reject) => {
        this.onboarding.completeDictation().subscribe({
          next: () => resolve(),
          error: (error: Error) => reject(error)
        });
      });
      void this.router.navigate(['/candidate/transcription']);
    } catch (error) {
      this.completing = false;
      this.errorMessage = error instanceof Error ? error.message : 'Unable to complete dictation.';
    }
  }

  private clearTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private formatTime(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const remaining = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
  }
}
