import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { CandidateOnboardingService, ExamPhase } from '../onboarding/candidate-onboarding.service';

export const profileConfirmationGuard: CanActivateFn = () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) =>
      profile.profileConfirmedAt ? true : router.createUrlTree(['/candidate/profile'])
    ),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};

export const instructionsConfirmationGuard: CanActivateFn = () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) => {
      if (!profile.profileConfirmedAt) {
        return router.createUrlTree(['/candidate/profile']);
      }
      if (!profile.instructionsConfirmedAt) {
        return router.createUrlTree(['/candidate/instructions']);
      }
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};

export const keyboardConfirmationGuard: CanActivateFn = () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) => {
      if (!profile.profileConfirmedAt) {
        return router.createUrlTree(['/candidate/profile']);
      }
      if (!profile.instructionsConfirmedAt) {
        return router.createUrlTree(['/candidate/instructions']);
      }
      if (!profile.keyboardConfirmedAt) {
        return router.createUrlTree(['/candidate/keyboard-test']);
      }
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};

export const demoAudioConfirmationGuard: CanActivateFn = () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) => {
      if (!profile.profileConfirmedAt) {
        return router.createUrlTree(['/candidate/profile']);
      }
      if (!profile.instructionsConfirmedAt) {
        return router.createUrlTree(['/candidate/instructions']);
      }
      if (!profile.keyboardConfirmedAt) {
        return router.createUrlTree(['/candidate/keyboard-test']);
      }
      if (!profile.demoAudioConfirmedAt) {
        return router.createUrlTree(['/candidate/demo']);
      }
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};

const EXAM_PHASE_ORDER: ExamPhase[] = ['dictation', 'transcription', 'review', 'preview'];

function redirectIncompleteOnboarding(profile: {
  profileConfirmedAt: string | null;
  instructionsConfirmedAt: string | null;
  keyboardConfirmedAt: string | null;
  demoAudioConfirmedAt: string | null;
  examStartedAt: string | null;
  examPinConfirmedAt: string | null;
}, router: Router) {
  if (!profile.profileConfirmedAt) {
    return router.createUrlTree(['/candidate/profile']);
  }
  if (!profile.instructionsConfirmedAt) {
    return router.createUrlTree(['/candidate/instructions']);
  }
  if (!profile.keyboardConfirmedAt) {
    return router.createUrlTree(['/candidate/keyboard-test']);
  }
  if (!profile.demoAudioConfirmedAt) {
    return router.createUrlTree(['/candidate/demo']);
  }
  if (!profile.examStartedAt && !profile.examPinConfirmedAt) {
    return router.createUrlTree(['/candidate/exam-pin']);
  }
  return true;
}

export const examStartedGuard: CanActivateFn = () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) => redirectIncompleteOnboarding(profile, router)),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};

export const dictationGuard: CanActivateFn = () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) => {
      const onboardingRedirect = redirectIncompleteOnboarding(profile, router);
      if (onboardingRedirect !== true) {
        return onboardingRedirect;
      }
      if (profile.dictationEndedAt || (profile.examPhase && EXAM_PHASE_ORDER.indexOf(profile.examPhase) > 0)) {
        return router.createUrlTree(['/candidate/transcription']);
      }
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};

export const transcriptionGuard: CanActivateFn = () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) => {
      const onboardingRedirect = redirectIncompleteOnboarding(profile, router);
      if (onboardingRedirect !== true) {
        return onboardingRedirect;
      }
      const current = profile.examPhase || 'dictation';
      if (!profile.dictationEndedAt && current === 'dictation') {
        return router.createUrlTree(['/candidate/dictation']);
      }
      if (
        profile.transcriptionEndedAt ||
        EXAM_PHASE_ORDER.indexOf(current) > EXAM_PHASE_ORDER.indexOf('transcription')
      ) {
        if (profile.submittedAt || current === 'preview') {
          return router.createUrlTree(['/candidate/preview']);
        }
        return router.createUrlTree(['/candidate/review']);
      }
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};

export const examPhaseGuard = (requiredPhase: ExamPhase): CanActivateFn => () => {
  const onboarding = inject(CandidateOnboardingService);
  const router = inject(Router);

  return onboarding.getProfile().pipe(
    map((profile) => {
      const onboardingRedirect = redirectIncompleteOnboarding(profile, router);
      if (onboardingRedirect !== true) {
        return onboardingRedirect;
      }
      const current = profile.examPhase || 'dictation';
      const currentIndex = EXAM_PHASE_ORDER.indexOf(current);
      const requiredIndex = EXAM_PHASE_ORDER.indexOf(requiredPhase);
      if (currentIndex < requiredIndex) {
        return router.createUrlTree([`/candidate/${current}`]);
      }
      if (currentIndex > requiredIndex) {
        return router.createUrlTree([`/candidate/${current}`]);
      }
      return true;
    }),
    catchError(() => of(router.createUrlTree(['/candidate/profile'])))
  );
};
