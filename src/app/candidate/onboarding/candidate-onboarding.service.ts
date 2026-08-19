import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface CandidateExamRef {
  id: string;
  name: string;
  code: string;
}

export type ExamPhase = 'dictation' | 'transcription' | 'review' | 'preview';

export interface CandidateExamProfile {
  id: string;
  rollNumber: string;
  fullName: string;
  fatherName: string | null;
  dateOfBirth: string | null;
  photoPath: string | null;
  language: string | null;
  typingFont: string | null;
  exam: CandidateExamRef | null;
  profileConfirmedAt: string | null;
  instructionsConfirmedAt: string | null;
  keyboardConfirmedAt: string | null;
  demoAudioConfirmedAt: string | null;
  examPinConfirmedAt: string | null;
  examStartedAt: string | null;
  examPhase: ExamPhase | null;
  examSessionStatus: string | null;
  examStartTime: string | null;
  examEndTime: string | null;
  examStatus: string | null;
  dictationStartedAt: string | null;
  dictationEndedAt: string | null;
  transcriptionStartedAt: string | null;
  transcriptionEndedAt: string | null;
  reviewStartedAt: string | null;
  reviewEndTime: string | null;
  reviewEndedAt: string | null;
  submittedAt: string | null;
  submissionType: string | null;
}

export interface CandidateInstructions {
  examName: string | null;
  instructions: string;
  instructionItems: string[];
  dictationDurationMinutes: number | null;
  transcriptionDurationMinutes: number | null;
  reviewDurationMinutes: number | null;
  profileConfirmedAt: string | null;
  instructionsConfirmedAt: string | null;
}

export interface KeyboardFontOption {
  id: string;
  label: string;
  fontFamily: string;
}

export interface CandidateKeyboardTest {
  language: string | null;
  typingFont: string | null;
  fonts: KeyboardFontOption[];
  profileConfirmedAt: string | null;
  instructionsConfirmedAt: string | null;
  keyboardConfirmedAt: string | null;
}

export interface CandidateDemoAudioFile {
  id: string;
  originalFilename: string;
  filePath: string;
  mimeType: string;
}

export interface CandidateDemoAudio {
  candidate: {
    id: string;
    rollNumber: string;
    fullName: string;
    fatherName: string | null;
    photoPath: string | null;
    language: string | null;
    typingFont: string | null;
    exam: CandidateExamRef | null;
  };
  audio: CandidateDemoAudioFile | null;
  profileConfirmedAt: string | null;
  instructionsConfirmedAt: string | null;
  keyboardConfirmedAt: string | null;
  demoAudioConfirmedAt: string | null;
}

export interface CandidateExamPin {
  rollNumber: string;
  fullName: string;
  language: string | null;
  examName: string | null;
  dictationDurationMinutes: number | null;
  transcriptionDurationMinutes: number | null;
  reviewDurationMinutes: number | null;
  examDurationMinutes: number | null;
  profileConfirmedAt: string | null;
  instructionsConfirmedAt: string | null;
  keyboardConfirmedAt: string | null;
  demoAudioConfirmedAt: string | null;
  examPinConfirmedAt: string | null;
  examStartedAt: string | null;
  examPhase: ExamPhase | null;
  examSessionStatus: string | null;
  sessionId?: string;
  nextRoute?: string;
}

export interface CandidateDictation {
  candidate: {
    id: string;
    rollNumber: string;
    fullName: string;
    exam: CandidateExamRef | null;
  };
  audio: CandidateDemoAudioFile | null;
  dictationSpeedWpm: number;
  dictationDurationMinutes: number;
  dictationStartedAt: string | null;
  dictationEndedAt: string | null;
  remainingSeconds: number;
  serverNow: string;
  examPhase: ExamPhase | null;
  examSessionStatus: string | null;
  nextRoute: string | null;
}

export interface CandidateTranscription {
  candidate: {
    id: string;
    rollNumber: string;
    fullName: string;
    fatherName: string | null;
    photoPath: string | null;
    language: string | null;
    typingFont: string | null;
    exam: CandidateExamRef | null;
  };
  fonts: KeyboardFontOption[];
  content: string;
  wordCount: number;
  transcriptionDurationMinutes: number;
  transcriptionStartedAt: string | null;
  transcriptionEndedAt: string | null;
  examStartTime: string | null;
  examEndTime: string | null;
  examStatus: string | null;
  sessionId: string | null;
  remainingSeconds: number;
  serverNow: string;
  examPhase: ExamPhase | null;
  nextRoute: string | null;
}

export interface CandidateReview {
  candidate: {
    id: string;
    rollNumber: string;
    fullName: string;
    fatherName: string | null;
    photoPath: string | null;
    language: string | null;
    typingFont: string | null;
    exam: CandidateExamRef | null;
  };
  fonts: KeyboardFontOption[];
  content: string;
  wordCount: number;
  reviewDurationMinutes: number;
  reviewStartedAt: string | null;
  reviewEndTime: string | null;
  reviewEndedAt: string | null;
  examStartTime: string | null;
  examEndTime: string | null;
  examStatus: string | null;
  sessionId: string | null;
  examId: string | null;
  candidateId: string | null;
  submittedAt: string | null;
  submissionType: string | null;
  remainingSeconds: number;
  serverNow: string;
  examPhase: ExamPhase | null;
  nextRoute: string | null;
}

export interface CandidatePreview extends CandidateReview {
  submissionStatus: string | null;
}

@Injectable({ providedIn: 'root' })
export class CandidateOnboardingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  getProfile(): Observable<CandidateExamProfile> {
    return this.http
      .get<CandidateExamProfile>(`${this.baseUrl}/candidate/profile`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  confirmProfile(): Observable<CandidateExamProfile> {
    return this.http
      .post<CandidateExamProfile>(`${this.baseUrl}/candidate/profile/confirm`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  getInstructions(): Observable<CandidateInstructions> {
    return this.http
      .get<CandidateInstructions>(`${this.baseUrl}/candidate/instructions`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  confirmInstructions(): Observable<CandidateInstructions> {
    return this.http
      .post<CandidateInstructions>(`${this.baseUrl}/candidate/instructions/confirm`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  getKeyboardTest(): Observable<CandidateKeyboardTest> {
    return this.http
      .get<CandidateKeyboardTest>(`${this.baseUrl}/candidate/keyboard-test`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  confirmKeyboardTest(payload: {
    characterCount: number;
    typingFont: string;
    keyboardDetected: boolean;
  }): Observable<CandidateKeyboardTest> {
    return this.http
      .post<CandidateKeyboardTest>(`${this.baseUrl}/candidate/keyboard-test/confirm`, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  getDemoAudio(): Observable<CandidateDemoAudio> {
    return this.http
      .get<CandidateDemoAudio>(`${this.baseUrl}/candidate/demo`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  confirmDemoAudio(payload: {
    audioId: string;
    listenedCompletely: boolean;
    durationSeconds?: number;
  }): Observable<CandidateDemoAudio> {
    return this.http
      .post<CandidateDemoAudio>(`${this.baseUrl}/candidate/demo/confirm`, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  getExamPin(): Observable<CandidateExamPin> {
    return this.http
      .get<CandidateExamPin>(`${this.baseUrl}/candidate/exam-pin`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  validateExamPin(pin: string): Observable<{ valid: boolean }> {
    return this.http
      .post<{ valid: boolean }>(`${this.baseUrl}/candidate/exam-pin/validate`, { pin })
      .pipe(catchError((error) => this.handleError(error)));
  }

  startExam(payload: { pin: string; declared: boolean }): Observable<CandidateExamPin> {
    return this.http
      .post<CandidateExamPin>(`${this.baseUrl}/candidate/exam-pin/start`, payload)
      .pipe(catchError((error) => this.handleError(error)));
  }

  getDictation(): Observable<CandidateDictation> {
    return this.http
      .get<CandidateDictation>(`${this.baseUrl}/candidate/dictation`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  startDictation(): Observable<CandidateDictation> {
    return this.http
      .post<CandidateDictation>(`${this.baseUrl}/candidate/dictation/start`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  completeDictation(): Observable<CandidateDictation> {
    return this.http
      .post<CandidateDictation>(`${this.baseUrl}/candidate/dictation/complete`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  getTranscription(): Observable<CandidateTranscription> {
    return this.http
      .get<CandidateTranscription>(`${this.baseUrl}/candidate/transcription`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  startTranscription(): Observable<CandidateTranscription> {
    return this.http
      .post<CandidateTranscription>(`${this.baseUrl}/candidate/transcription/start`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  saveTranscription(content: string): Observable<CandidateTranscription> {
    return this.http
      .post<CandidateTranscription>(`${this.baseUrl}/candidate/transcription/save`, { content })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getTranscriptionClock(): Observable<CandidateTranscription> {
    return this.http
      .get<CandidateTranscription>(`${this.baseUrl}/candidate/transcription/clock`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  syncTranscription(content: string): Observable<CandidateTranscription> {
    return this.http
      .post<CandidateTranscription>(`${this.baseUrl}/candidate/transcription/sync`, { content })
      .pipe(catchError((error) => this.handleError(error)));
  }

  endTranscription(content: string): Observable<CandidateTranscription> {
    return this.http
      .post<CandidateTranscription>(`${this.baseUrl}/candidate/transcription/end`, { content })
      .pipe(catchError((error) => this.handleError(error)));
  }

  getReview(): Observable<CandidateReview> {
    return this.http
      .get<CandidateReview>(`${this.baseUrl}/candidate/review`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  getReviewClock(): Observable<CandidateReview> {
    return this.http
      .get<CandidateReview>(`${this.baseUrl}/candidate/review/clock`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  submitExam(): Observable<CandidateReview> {
    return this.http
      .post<CandidateReview>(`${this.baseUrl}/candidate/review/submit`, {})
      .pipe(catchError((error) => this.handleError(error)));
  }

  getPreview(): Observable<CandidatePreview> {
    return this.http
      .get<CandidatePreview>(`${this.baseUrl}/candidate/preview`)
      .pipe(catchError((error) => this.handleError(error)));
  }

  private handleError(error: HttpErrorResponse) {
    return throwError(() => new Error(error.error?.message || 'Request failed.'));
  }
}
