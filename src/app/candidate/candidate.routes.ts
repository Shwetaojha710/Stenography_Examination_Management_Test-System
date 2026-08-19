import { Routes } from '@angular/router';
import { CandidateAuthGuard } from '../core/guards/candidate-auth.guard';
import { CandidateLayoutComponent } from '../layouts/candidate-layout/candidate-layout.component';
import {
  demoAudioConfirmationGuard,
  dictationGuard,
  examPhaseGuard,
  transcriptionGuard,
  instructionsConfirmationGuard,
  keyboardConfirmationGuard,
  profileConfirmationGuard
} from './onboarding/onboarding.guards';

export const CANDIDATE_ROUTES: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./auth/login/candidate-login.component').then((m) => m.CandidateLoginComponent)
  },
  {
    path: '',
    component: CandidateLayoutComponent,
    canActivate: [CandidateAuthGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'profile' },
      {
        path: 'profile',
        loadComponent: () =>
          import('./profile/profile.component').then((m) => m.CandidateProfileComponent)
      },
      {
        path: 'instructions',
        canActivate: [profileConfirmationGuard],
        loadComponent: () =>
          import('./instructions/instructions.component').then(
            (m) => m.CandidateInstructionsComponent
          )
      },
      {
        path: 'keyboard-test',
        canActivate: [instructionsConfirmationGuard],
        loadComponent: () =>
          import('./keyboard-test/keyboard-test.component').then((m) => m.KeyboardTestComponent)
      },
      {
        path: 'demo',
        canActivate: [keyboardConfirmationGuard],
        loadComponent: () =>
          import('./demo/demo.component').then((m) => m.CandidateDemoComponent)
      },
      {
        path: 'exam-pin',
        canActivate: [demoAudioConfirmationGuard],
        loadComponent: () =>
          import('./exam-pin/exam-pin.component').then((m) => m.ExamPinComponent)
      },
      {
        path: 'dictation',
        canActivate: [dictationGuard],
        loadComponent: () =>
          import('./dictation/dictation.component').then((m) => m.DictationComponent)
      },
      {
        path: 'transcription',
        canActivate: [transcriptionGuard],
        loadComponent: () =>
          import('./transcription/transcription.component').then((m) => m.TranscriptionComponent)
      },
      {
        path: 'review',
        canActivate: [examPhaseGuard('review')],
        loadComponent: () =>
          import('./review/review.component').then((m) => m.ReviewComponent)
      },
      {
        path: 'preview',
        canActivate: [examPhaseGuard('preview')],
        loadComponent: () =>
          import('./preview/preview.component').then((m) => m.PreviewComponent)
      }
    ]
  }
];
