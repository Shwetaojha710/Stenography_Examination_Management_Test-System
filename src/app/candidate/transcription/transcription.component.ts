import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, Subscription, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  CandidateOnboardingService,
  CandidateTranscription,
  KeyboardFontOption
} from '../onboarding/candidate-onboarding.service';
import { TranscriptionDraftService } from './transcription-draft.service';

const FONT_SIZES = [16, 18, 20, 22, 24, 28, 32, 36];
const AUTOSAVE_MS = 15000;
const CLOCK_SYNC_MS = 10000;
const DISPLAY_TICK_MS = 250;
const RECONNECT_MAX_MS = 15000;

@Component({
  selector: 'app-transcription',
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './transcription.component.html',
  styleUrl: './transcription.component.scss'
})
export class TranscriptionComponent implements OnInit, OnDestroy {
  private readonly onboarding = inject(CandidateOnboardingService);
  private readonly drafts = inject(TranscriptionDraftService);
  private readonly router = inject(Router);

  config: CandidateTranscription | null = null;
  fonts: KeyboardFontOption[] = [];
  selectedFont: KeyboardFontOption | null = null;
  typedText = '';
  fontSize = 20;
  remainingSeconds = 0;
  loading = true;
  ending = false;
  confirmSubmit = false;
  typingDisabled = false;
  errorMessage = '';
  connectionStatus: 'online' | 'offline' | 'reconnecting' = navigator.onLine ? 'online' : 'offline';
  private clockOffsetMs = 0;
  private examEndTimeMs = 0;
  private displayTimer: ReturnType<typeof setInterval> | null = null;
  private autosaveTimer: ReturnType<typeof setInterval> | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectDelayMs = 1000;
  private dirty = false;
  private lastSaved = '';
  private syncing = false;
  private awaitingExpiryConfirm = false;
  private inFlight: Subscription | null = null;

  get remainingLabel(): string {
    return this.formatTime(this.remainingSeconds);
  }

  get canDecreaseSize(): boolean {
    return this.fontSize > FONT_SIZES[0];
  }

  get canIncreaseSize(): boolean {
    return this.fontSize < FONT_SIZES[FONT_SIZES.length - 1];
  }

  get connectionLabel(): string {
    if (this.connectionStatus === 'offline') {
      return 'Offline — draft saved on this computer';
    }
    if (this.connectionStatus === 'reconnecting') {
      return 'Reconnecting — synchronizing with server';
    }
    return '';
  }

  ngOnInit(): void {
    this.onboarding
      .getTranscription()
      .pipe(
        switchMap((config) => {
          if (this.isExamOver(config)) {
            this.clearDraft(config);
            void this.router.navigate(['/candidate/review']);
            return EMPTY;
          }
          if (!config.transcriptionStartedAt && !config.examEndTime) {
            return this.onboarding.startTranscription();
          }
          return of(config);
        })
      )
      .subscribe({
        next: (config) => {
          if (this.isExamOver(config)) {
            this.clearDraft(config);
            void this.router.navigate(['/candidate/review']);
            return;
          }
          this.applyConfig(config, true);
          this.loading = false;
        },
        error: (error: Error) => {
          this.errorMessage = error.message;
          this.loading = false;
          if (error.message.toLowerCase().includes('dictation')) {
            void this.router.navigate(['/candidate/dictation']);
          }
        }
      });
  }

  ngOnDestroy(): void {
    this.clearTimers();
    this.saveLocalDraft();
    if (this.dirty && !this.typingDisabled && navigator.onLine) {
      this.onboarding.syncTranscription(this.typedText).subscribe({ error: () => undefined });
    }
  }

  @HostListener('window:online')
  onOnline(): void {
    this.connectionStatus = 'reconnecting';
    this.reconnectDelayMs = 1000;
    this.synchronize('reconnect');
  }

  @HostListener('window:offline')
  onOffline(): void {
    this.connectionStatus = 'offline';
    this.saveLocalDraft();
    this.clearReconnectTimer();
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.visibilityState === 'visible' && navigator.onLine && !this.loading) {
      this.synchronize('clock');
    }
  }

  @HostListener('window:beforeunload')
  onBeforeUnload(): void {
    this.saveLocalDraft();
  }

  selectFont(fontId: string): void {
    this.selectedFont = this.fonts.find((font) => font.id === fontId) || this.selectedFont;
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

  onTyped(event: Event): void {
    if (this.typingDisabled) {
      return;
    }
    const target = event.target as HTMLTextAreaElement;
    this.typedText = target.value;
    this.dirty = this.typedText !== this.lastSaved;
    this.saveLocalDraft();
  }

  endTypingTest(): void {
    if (this.ending || this.remainingSeconds <= 0) {
      return;
    }
    this.confirmSubmit = true;
  }

  confirmSubmitNo(): void {
    if (this.ending) {
      return;
    }
    this.confirmSubmit = false;
  }

  confirmSubmitYes(): void {
    this.confirmSubmit = false;
    void this.finish('manual');
  }

  private applyConfig(config: CandidateTranscription, restoreDraft: boolean): void {
    this.config = config;
    this.fonts = config.fonts;
    this.selectedFont = this.matchFont(config.candidate.typingFont, config.fonts);
    this.applyClock(config);

    if (restoreDraft) {
      const merged = this.mergeDraft(config);
      this.typedText = merged;
      this.dirty = merged !== (config.content || '');
      this.lastSaved = config.content || '';
      this.saveLocalDraft();
      if (this.dirty && navigator.onLine) {
        this.synchronize('sync');
      }
    }

    if (this.isExamOver(config) || this.remainingSeconds <= 0) {
      this.typingDisabled = true;
      void this.finish('expired');
      return;
    }

    this.typingDisabled = false;
    this.startTimers();
  }

  private applyClock(config: CandidateTranscription): void {
    this.config = {
      ...(this.config || config),
      ...config,
      content: this.dirty ? this.typedText : config.content
    };
    const serverNowMs = Date.parse(config.serverNow) || Date.now();
    this.clockOffsetMs = Date.now() - serverNowMs;
    if (config.examEndTime) {
      this.examEndTimeMs = Date.parse(config.examEndTime);
    } else {
      this.examEndTimeMs = serverNowMs + Math.max(0, config.remainingSeconds) * 1000;
    }
    this.remainingSeconds = this.computeRemaining();
  }

  private mergeDraft(config: CandidateTranscription): string {
    const serverContent = config.content || '';
    const draft = this.drafts.read(config.candidate.id);
    if (!draft?.content) {
      return serverContent;
    }
    if (draft.sessionId && config.sessionId && draft.sessionId !== config.sessionId) {
      return serverContent;
    }
    if (draft.content === serverContent) {
      return serverContent;
    }
    return draft.content;
  }

  private startTimers(): void {
    this.clearTimers();
    this.displayTimer = setInterval(() => this.tickDisplay(), DISPLAY_TICK_MS);
    this.autosaveTimer = setInterval(() => this.saveDraft(), AUTOSAVE_MS);
    this.clockTimer = setInterval(() => this.synchronize(this.dirty ? 'sync' : 'clock'), CLOCK_SYNC_MS);
  }

  private tickDisplay(): void {
    this.remainingSeconds = this.computeRemaining();
    if (this.remainingSeconds > 0 || this.ending || this.awaitingExpiryConfirm) {
      return;
    }
    this.typingDisabled = true;
    this.confirmSubmit = false;
    this.saveLocalDraft();
    this.awaitingExpiryConfirm = true;
    this.synchronize('expire');
  }

  private computeRemaining(): number {
    if (this.isExamOver(this.config)) {
      return 0;
    }
    const serverNowApprox = Date.now() - this.clockOffsetMs;
    return Math.max(0, Math.floor((this.examEndTimeMs - serverNowApprox) / 1000));
  }

  private saveDraft(): void {
    this.saveLocalDraft();
    if (!this.dirty || this.typingDisabled || this.ending || !navigator.onLine) {
      return;
    }
    this.synchronize('sync');
  }

  private synchronize(reason: 'clock' | 'sync' | 'reconnect' | 'expire'): void {
    if (this.ending && reason !== 'expire' && reason !== 'reconnect') {
      return;
    }
    if (!navigator.onLine) {
      this.connectionStatus = 'offline';
      this.saveLocalDraft();
      if (reason === 'expire') {
        this.scheduleReconnect();
      }
      return;
    }
    if (this.syncing) {
      if (reason === 'expire' || reason === 'reconnect') {
        this.scheduleReconnect();
      }
      return;
    }

    this.syncing = true;
    const content = this.typedText;
    const request$ =
      reason === 'clock' && !this.dirty
        ? this.onboarding.getTranscriptionClock()
        : this.onboarding.syncTranscription(content);

    this.inFlight?.unsubscribe();
    this.inFlight = request$.subscribe({
      next: (config) => {
        this.syncing = false;
        this.connectionStatus = 'online';
        this.reconnectDelayMs = 1000;
        this.clearReconnectTimer();
        this.lastSaved = content;
        this.dirty = this.typedText !== this.lastSaved;
        this.applyClock(config);

        if (this.isExamOver(config) || config.remainingSeconds <= 0) {
          this.awaitingExpiryConfirm = false;
          void this.finish('expired');
          return;
        }

        this.awaitingExpiryConfirm = false;
        this.ending = false;
        this.typingDisabled = false;
        if (!this.displayTimer) {
          this.startTimers();
        }
      },
      error: () => {
        this.syncing = false;
        this.connectionStatus = navigator.onLine ? 'reconnecting' : 'offline';
        this.saveLocalDraft();
        this.scheduleReconnect();
      }
    });
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    this.connectionStatus = navigator.onLine ? 'reconnecting' : 'offline';
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelayMs = Math.min(this.reconnectDelayMs * 2, RECONNECT_MAX_MS);
      this.synchronize(this.remainingSeconds <= 0 || this.ending ? 'expire' : 'reconnect');
    }, this.reconnectDelayMs);
  }

  private async finish(reason: 'manual' | 'expired'): Promise<void> {
    if (this.ending && reason === 'manual') {
      return;
    }
    this.ending = true;
    this.typingDisabled = true;
    this.confirmSubmit = false;
    this.clearTimers();
    this.saveLocalDraft();

    try {
      const config = await new Promise<CandidateTranscription>((resolve, reject) => {
        this.onboarding.endTranscription(this.typedText).subscribe({
          next: (result) => resolve(result),
          error: (error: Error) => reject(error)
        });
      });
      this.clearDraft(config);
      void this.router.navigate(['/candidate/review']);
    } catch {
      this.connectionStatus = navigator.onLine ? 'reconnecting' : 'offline';
      if (reason === 'manual') {
        this.ending = false;
        this.errorMessage = 'Unable to submit. Your draft is saved on this computer.';
        if (this.remainingSeconds > 0) {
          this.typingDisabled = false;
          this.startTimers();
        }
      }
      this.scheduleReconnect();
    }
  }

  private isExamOver(config: CandidateTranscription | null): boolean {
    if (!config) {
      return false;
    }
    return Boolean(
      config.transcriptionEndedAt ||
        config.examStatus === 'TIME_EXPIRED' ||
        config.examStatus === 'COMPLETED' ||
        config.nextRoute === '/candidate/review'
    );
  }

  private saveLocalDraft(): void {
    const candidateId = this.config?.candidate.id;
    if (!candidateId) {
      return;
    }
    this.drafts.write(candidateId, {
      content: this.typedText,
      updatedAt: Date.now(),
      sessionId: this.config?.sessionId
    });
  }

  private clearDraft(config?: CandidateTranscription | null): void {
    const candidateId = config?.candidate.id || this.config?.candidate.id;
    if (candidateId) {
      this.drafts.clear(candidateId);
    }
  }

  private clearTimers(): void {
    if (this.displayTimer) {
      clearInterval(this.displayTimer);
      this.displayTimer = null;
    }
    if (this.autosaveTimer) {
      clearInterval(this.autosaveTimer);
      this.autosaveTimer = null;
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

  private matchFont(typingFont: string | null, fonts: KeyboardFontOption[]): KeyboardFontOption {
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
