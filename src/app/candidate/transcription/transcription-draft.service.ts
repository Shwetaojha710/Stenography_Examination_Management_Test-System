import { Injectable } from '@angular/core';

export interface TranscriptionDraft {
  content: string;
  updatedAt: number;
  sessionId?: string | null;
}

const STORAGE_PREFIX = 'sems.transcription.draft.';

@Injectable({ providedIn: 'root' })
export class TranscriptionDraftService {
  read(candidateId: string): TranscriptionDraft | null {
    if (!candidateId || typeof localStorage === 'undefined') {
      return null;
    }
    try {
      const raw = localStorage.getItem(this.key(candidateId));
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as TranscriptionDraft;
      if (!parsed || typeof parsed.content !== 'string') {
        return null;
      }
      return {
        content: parsed.content,
        updatedAt: Number(parsed.updatedAt) || 0,
        sessionId: parsed.sessionId || null
      };
    } catch {
      return null;
    }
  }

  write(candidateId: string, draft: TranscriptionDraft): void {
    if (!candidateId || typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.setItem(this.key(candidateId), JSON.stringify(draft));
    } catch {
      return;
    }
  }

  clear(candidateId: string): void {
    if (!candidateId || typeof localStorage === 'undefined') {
      return;
    }
    try {
      localStorage.removeItem(this.key(candidateId));
    } catch {
      return;
    }
  }

  private key(candidateId: string): string {
    return `${STORAGE_PREFIX}${candidateId}`;
  }
}
