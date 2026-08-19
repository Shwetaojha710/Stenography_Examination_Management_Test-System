import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  CandidateOnboardingService,
  CandidateReview,
  KeyboardFontOption
} from '../onboarding/candidate-onboarding.service';

const CLOCK_SYNC_MS = 10000;
const DISPLAY_TICK_MS = 250;
const RECONNECT_MAX_MS = 15000;

@Component({
  selector: 'app-review',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './review.component.html',
  styleUrl: './review.component.scss'
})
export class ReviewComponent implements OnInit, OnDestroy {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly router = inject(Router);

  config: CandidateReview | null = null;
  fonts: KeyboardFontOption[] = [];
  selectedFont: KeyboardFontOption | null = null;
  remainingSeconds = 0;
  loading = true;
  submitting = false;
  errorMessage = '';
  connectionStatus: 'online' | 'offline' | 'reconnecting' = navigator.onLine ? 'online' : 'offline';
  private clockOffsetMs = 0;
  private reviewEndTimeMs = 0;
  private displayTimer: ReturnType<typeof setInterval> | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectDelayMs = 1000;
  private syncing = false;
  private awaitingExpiryConfirm = false;
  private inFlight: Subscription | null = null;

  get remainingLabel(): string {
    return this.formatTime(this.remainingSeconds);
  }

  get connectionLabel(): string {
    if (this.connectionStatus === 'offline') {
      return 'Offline — reconnecting to submit';
    }
    if (this.connectionStatus === 'reconnecting') {
      return 'Reconnecting — synchronizing with server';
    }
    return '';
  }

  ngOnInit(): void {
    this.onboarding.getReview().subscribe({
      next: (config) => {
        if (this.isSubmitted(config)) {
          void this.router.navigate(['/candidate/preview']);
          return;
        }
        this.applyConfig(config);
        this.loading = false;
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        this.loading = false;
        if (error.message.toLowerCase().includes('transcription')) {
          void this.router.navigate(['/candidate/transcription']);
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.clearTimers();
  }

  @HostListener('window:online')
  onOnline(): void {
    this.connectionStatus = 'reconnecting';
    this.reconnectDelayMs = 1000;
    this.synchronize();
  }

  @HostListener('window:offline')
  onOffline(): void {
    this.connectionStatus = 'offline';
    this.clearReconnectTimer();
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.visibilityState === 'visible' && navigator.onLine && !this.loading) {
      this.synchronize();
    }
  }

  private applyConfig(config: CandidateReview): void {
    this.config = config;
    this.fonts = config.fonts || [];
    this.selectedFont = this.matchFont(config.candidate.typingFont, this.fonts);
    this.applyClock(config);
    if (this.isSubmitted(config) || this.remainingSeconds <= 0) {
      void this.submitNow();
      return;
    }
    this.startTimers();
  }

  private applyClock(config: CandidateReview): void {
    this.config = config;
    const serverNowMs = Date.parse(config.serverNow) || Date.now();
    this.clockOffsetMs = Date.now() - serverNowMs;
    if (config.reviewEndTime) {
      this.reviewEndTimeMs = Date.parse(config.reviewEndTime);
    } else {
      this.reviewEndTimeMs = serverNowMs + Math.max(0, config.remainingSeconds) * 1000;
    }
    this.remainingSeconds = this.computeRemaining();
  }

  private startTimers(): void {
    this.clearTimers();
    this.displayTimer = setInterval(() => this.tickDisplay(), DISPLAY_TICK_MS);
    this.clockTimer = setInterval(() => this.synchronize(), CLOCK_SYNC_MS);
  }

  private tickDisplay(): void {
    this.remainingSeconds = this.computeRemaining();
    if (this.remainingSeconds > 0 || this.submitting || this.awaitingExpiryConfirm) {
      return;
    }
    this.awaitingExpiryConfirm = true;
    this.synchronize();
  }

  private computeRemaining(): number {
    if (this.isSubmitted(this.config)) {
      return 0;
    }
    const serverNowApprox = Date.now() - this.clockOffsetMs;
    return Math.max(0, Math.floor((this.reviewEndTimeMs - serverNowApprox) / 1000));
  }

  private synchronize(): void {
    if (this.submitting) {
      return;
    }
    if (!navigator.onLine) {
      this.connectionStatus = 'offline';
      if (this.remainingSeconds <= 0) {
        this.scheduleReconnect();
      }
      return;
    }
    if (this.syncing) {
      return;
    }

    this.syncing = true;
    this.inFlight?.unsubscribe();
    this.inFlight = this.onboarding.getReviewClock().subscribe({
      next: (config) => {
        this.syncing = false;
        this.connectionStatus = 'online';
        this.reconnectDelayMs = 1000;
        this.clearReconnectTimer();
        this.applyClock(config);
        if (this.isSubmitted(config) || config.remainingSeconds <= 0) {
          this.awaitingExpiryConfirm = false;
          void this.submitNow();
          return;
        }
        this.awaitingExpiryConfirm = false;
        if (!this.displayTimer) {
          this.startTimers();
        }
      },
      error: () => {
        this.syncing = false;
        this.connectionStatus = navigator.onLine ? 'reconnecting' : 'offline';
        this.scheduleReconnect();
      }
    });
  }

  private async submitNow(): Promise<void> {
    if (this.submitting) {
      return;
    }
    this.submitting = true;
    this.clearTimers();
    try {
      const config = await new Promise<CandidateReview>((resolve, reject) => {
        this.onboarding.submitExam().subscribe({
          next: (result) => resolve(result),
          error: (error: Error) => reject(error)
        });
      });
      if (this.isSubmitted(config) || config.nextRoute === '/candidate/preview') {
        void this.router.navigate(['/candidate/preview']);
        return;
      }
      this.submitting = false;
      this.awaitingExpiryConfirm = false;
      this.applyConfig(config);
    } catch {
      this.submitting = false;
      this.connectionStatus = navigator.onLine ? 'reconnecting' : 'offline';
      this.errorMessage = 'Unable to submit. Retrying automatically.';
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    this.connectionStatus = navigator.onLine ? 'reconnecting' : 'offline';
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelayMs = Math.min(this.reconnectDelayMs * 2, RECONNECT_MAX_MS);
      if (this.remainingSeconds <= 0) {
        void this.submitNow();
        return;
      }
      this.synchronize();
    }, this.reconnectDelayMs);
  }

  private isSubmitted(config: CandidateReview | null): boolean {
    if (!config) {
      return false;
    }
    return Boolean(
      config.submittedAt ||
        config.examStatus === 'SUBMITTED' ||
        config.examPhase === 'preview' ||
        config.nextRoute === '/candidate/preview'
    );
  }

  private clearTimers(): void {
    if (this.displayTimer) {
      clearInterval(this.displayTimer);
      this.displayTimer = null;
    }
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
    this.clearReconnectTimer();
    this.inFlight?.unsubscribe();
    this.inFlight = null;
    this.syncing = false;
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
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
    return fonts.find((font) => font.id === 'hindi') || fonts[0];
  }

  private formatTime(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const remaining = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
  }
}
