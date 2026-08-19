'use strict';

const bcrypt = require('bcryptjs');
const {
  Candidate,
  Batch,
  Exam,
  CandidateAcknowledgement,
  AudioFile,
  ExamSession,
  System,
  Submission
} = require('../../models');
const { HttpError } = require('../errors');
const { notifyLiveStatus } = require('./monitoring.service');
const { recordAudit } = require('./audit.service');

const DEFAULT_INSTRUCTIONS = [
  'Verify your photograph and personal details before you proceed.',
  'Dictation audio will play only on the allocated examination system.',
  'Do not refresh, close, or switch away from the examination window during the test.',
  'Use only the assigned language and typing font.',
  'Mobile phones, notes, and other electronic devices are not allowed.',
  'Any malpractice will lead to cancellation of the candidature.',
  'After dictation, complete transcription and review within the allotted time.',
  'Your answers are submitted only after the review step is completed.'
];

const CLOSED_SESSION_STATUSES = ['submitted', 'expired', 'cancelled'];

function splitInstructions(value) {
  if (!value) {
    return [...DEFAULT_INSTRUCTIONS];
  }
  const lines = String(value)
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*])\s*/, '').trim())
    .filter(Boolean);
  return lines.length ? lines : [...DEFAULT_INSTRUCTIONS];
}

function acknowledgementMap(acknowledgements) {
  const result = {
    profileConfirmedAt: null,
    instructionsConfirmedAt: null,
    keyboardConfirmedAt: null,
    demoAudioConfirmedAt: null,
    examPinConfirmedAt: null
  };
  for (const item of acknowledgements || []) {
    if (item.acknowledgementType === 'PROFILE') {
      result.profileConfirmedAt = item.confirmedAt;
    }
    if (item.acknowledgementType === 'INSTRUCTIONS') {
      result.instructionsConfirmedAt = item.confirmedAt;
    }
    if (item.acknowledgementType === 'KEYBOARD') {
      result.keyboardConfirmedAt = item.confirmedAt;
    }
    if (item.acknowledgementType === 'DEMO_AUDIO') {
      result.demoAudioConfirmedAt = item.confirmedAt;
    }
    if (item.acknowledgementType === 'EXAM_PIN') {
      result.examPinConfirmedAt = item.confirmedAt;
    }
  }
  return result;
}

function matchExamSession(sessions, examId) {
  const items = sessions || [];
  if (examId) {
    return items.find((item) => item.examId === examId) || null;
  }
  return items[0] || null;
}

function examDurationMinutes(exam) {
  if (!exam) {
    return null;
  }
  return (
    Number(exam.dictationDurationMinutes || 0) +
    Number(exam.transcriptionDurationMinutes || 0) +
    Number(exam.reviewDurationMinutes || 0)
  );
}

function examIdOf(candidate) {
  return candidate.batch?.examId || candidate.batch?.exam?.id || null;
}

function sessionOf(candidate) {
  return matchExamSession(candidate.sessions, examIdOf(candidate));
}

function auditCandidate(candidate, action, extra = {}) {
  const session = extra.session || sessionOf(candidate);
  return recordAudit(
    {
      action,
      userId: candidate.userId,
      candidateId: candidate.id,
      systemId: extra.systemId || session?.systemId || null,
      entityType: extra.entityType || 'Candidate',
      entityId: extra.entityId || extra.session?.id || candidate.id,
      details: {
        rollNumber: candidate.rollNumber,
        fullName: candidate.fullName,
        ...(extra.details || {})
      }
    },
    { transaction: extra.transaction }
  );
}

async function loadCandidate(candidateId) {
  const candidate = await Candidate.findByPk(candidateId, {
    include: [
      {
        model: Batch,
        as: 'batch',
        include: [{ model: Exam, as: 'exam' }]
      },
      {
        model: CandidateAcknowledgement,
        as: 'acknowledgements'
      },
      {
        model: ExamSession,
        as: 'sessions',
        include: [{ model: Submission, as: 'submission' }]
      }
    ]
  });

  if (!candidate || !candidate.isActive) {
    throw new HttpError(401, 'Unauthorized');
  }

  return candidate;
}

function serializeProfile(candidate) {
  const json = candidate.toJSON();
  const exam = json.batch?.exam || null;
  const acknowledgements = acknowledgementMap(json.acknowledgements);
  const session = matchExamSession(json.sessions, exam?.id);

  return {
    id: json.id,
    rollNumber: json.rollNumber,
    fullName: json.fullName,
    fatherName: json.fatherName,
    dateOfBirth: json.dateOfBirth,
    photoPath: json.photoPath,
    language: json.language || exam?.language || null,
    typingFont: json.typingFont || exam?.typingFont || null,
    exam: exam
      ? {
          id: exam.id,
          name: exam.title,
          code: exam.code
        }
      : null,
    profileConfirmedAt: acknowledgements.profileConfirmedAt,
    instructionsConfirmedAt: acknowledgements.instructionsConfirmedAt,
    keyboardConfirmedAt: acknowledgements.keyboardConfirmedAt,
    demoAudioConfirmedAt: acknowledgements.demoAudioConfirmedAt,
    examPinConfirmedAt: acknowledgements.examPinConfirmedAt,
    examStartedAt: session?.startedAt || session?.examStartTime || null,
    examPhase: session?.currentPhase || null,
    examSessionStatus: session?.status || null,
    examStartTime: session?.examStartTime || session?.startedAt || null,
    examEndTime: session?.examEndTime || null,
    examStatus: session?.examStatus || null,
    dictationStartedAt: session?.dictationStartedAt || null,
    dictationEndedAt: session?.dictationEndedAt || null,
    transcriptionStartedAt: session?.transcriptionStartedAt || null,
    transcriptionEndedAt: session?.transcriptionEndedAt || null,
    reviewStartedAt: session?.reviewStartedAt || null,
    reviewEndTime: session?.reviewEndTime || null,
    reviewEndedAt: session?.reviewEndedAt || null,
    submittedAt: session?.submittedAt || session?.submission?.submittedAt || null,
    submissionType: session?.submission?.submissionType || null
  };
}

function serializeExamPin(candidate) {
  const profile = serializeProfile(candidate);
  const exam = candidate.batch?.exam || null;
  return {
    rollNumber: profile.rollNumber,
    fullName: profile.fullName,
    language: profile.language,
    examName: profile.exam?.name || null,
    dictationDurationMinutes: exam?.dictationDurationMinutes || null,
    transcriptionDurationMinutes: exam?.transcriptionDurationMinutes || null,
    reviewDurationMinutes: exam?.reviewDurationMinutes || null,
    examDurationMinutes: examDurationMinutes(exam),
    profileConfirmedAt: profile.profileConfirmedAt,
    instructionsConfirmedAt: profile.instructionsConfirmedAt,
    keyboardConfirmedAt: profile.keyboardConfirmedAt,
    demoAudioConfirmedAt: profile.demoAudioConfirmedAt,
    examPinConfirmedAt: profile.examPinConfirmedAt,
    examStartedAt: profile.examStartedAt,
    examPhase: profile.examPhase,
    examSessionStatus: profile.examSessionStatus
  };
}

async function getProfile(candidateId) {
  const candidate = await loadCandidate(candidateId);
  return serializeProfile(candidate);
}

async function getInstructions(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  if (!profile.profileConfirmedAt) {
    throw new HttpError(403, 'Confirm your profile before viewing instructions');
  }

  const exam = candidate.batch?.exam || null;
  const items = splitInstructions(exam?.instructions);
  return {
    examName: exam?.title || null,
    instructions: items.join('\n'),
    instructionItems: items,
    dictationDurationMinutes: exam?.dictationDurationMinutes || null,
    transcriptionDurationMinutes: exam?.transcriptionDurationMinutes || null,
    reviewDurationMinutes: exam?.reviewDurationMinutes || null,
    profileConfirmedAt: profile.profileConfirmedAt,
    instructionsConfirmedAt: profile.instructionsConfirmedAt,
    keyboardConfirmedAt: profile.keyboardConfirmedAt,
    demoAudioConfirmedAt: profile.demoAudioConfirmedAt
  };
}

const KEYBOARD_FONTS = [
  {
    id: 'english',
    label: 'English',
    fontFamily: "'Times New Roman', 'Arial', serif"
  },
  {
    id: 'hindi',
    label: 'Hindi',
    fontFamily: "'Nirmala UI', 'Mangal', 'Noto Sans Devanagari', sans-serif"
  },
  {
    id: 'krutidev010',
    label: 'Kruti Dev 010',
    fontFamily: "'Kruti Dev 010', 'Kruti Dev', KrutiDev, sans-serif"
  },
  {
    id: 'mangal-inscript',
    label: 'Mangal / Inscript',
    fontFamily: "'Mangal', 'Nirmala UI', 'Noto Sans Devanagari', sans-serif"
  }
];

async function getKeyboardTest(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  if (!profile.instructionsConfirmedAt) {
    throw new HttpError(403, 'Read the instructions before the keyboard test');
  }

  return {
    language: profile.language,
    typingFont: profile.typingFont,
    fonts: KEYBOARD_FONTS,
    profileConfirmedAt: profile.profileConfirmedAt,
    instructionsConfirmedAt: profile.instructionsConfirmedAt,
    keyboardConfirmedAt: profile.keyboardConfirmedAt,
    demoAudioConfirmedAt: profile.demoAudioConfirmedAt
  };
}

async function findExamAudio(audioType, examId) {
  if (examId) {
    const assigned = await AudioFile.findOne({
      where: { audioType, examId },
      order: [['createdAt', 'DESC']]
    });
    if (assigned) {
      return assigned;
    }
  }

  return AudioFile.findOne({
    where: { audioType },
    order: [['createdAt', 'DESC']]
  });
}

async function findDemoAudio(examId) {
  return findExamAudio('DEMO', examId);
}

function serializeAudio(audio) {
  if (!audio) {
    return null;
  }
  const json = audio.toJSON ? audio.toJSON() : audio;
  return {
    id: json.id,
    originalFilename: json.originalFilename,
    filePath: json.filePath,
    mimeType: json.mimeType
  };
}

function serializeDemoAudio(audio) {
  return serializeAudio(audio);
}

async function getDemoAudio(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  if (!profile.keyboardConfirmedAt) {
    throw new HttpError(403, 'Complete the keyboard test before the demo audio');
  }

  const examId = examIdOf(candidate);
  const audio = await findDemoAudio(examId);

  return {
    candidate: {
      id: profile.id,
      rollNumber: profile.rollNumber,
      fullName: profile.fullName,
      fatherName: profile.fatherName,
      photoPath: profile.photoPath,
      language: profile.language,
      typingFont: profile.typingFont,
      exam: profile.exam
    },
    audio: serializeDemoAudio(audio),
    profileConfirmedAt: profile.profileConfirmedAt,
    instructionsConfirmedAt: profile.instructionsConfirmedAt,
    keyboardConfirmedAt: profile.keyboardConfirmedAt,
    demoAudioConfirmedAt: profile.demoAudioConfirmedAt
  };
}

async function requireOnboardingComplete(profile, stepMessage) {
  if (!profile.profileConfirmedAt || !profile.instructionsConfirmedAt || !profile.keyboardConfirmedAt) {
    throw new HttpError(403, 'Complete the previous examination steps first');
  }
  if (!profile.demoAudioConfirmedAt) {
    throw new HttpError(403, stepMessage || 'Complete the demo audio before continuing');
  }
}

async function getExamPin(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  await requireOnboardingComplete(profile);
  return serializeExamPin(candidate);
}

async function pinMatches(candidateId, pin) {
  const candidate = await Candidate.unscoped().findByPk(candidateId);
  if (!candidate?.pinHash) {
    throw new HttpError(400, 'Exam PIN is not configured for this candidate');
  }
  return bcrypt.compare(String(pin || ''), candidate.pinHash);
}

async function validateExamPin(candidateId, pin) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  await requireOnboardingComplete(profile);
  const matches = await pinMatches(candidateId, pin);
  if (!matches) {
    throw new HttpError(401, 'Invalid exam PIN');
  }
  const session = sessionOf(candidate);
  await auditCandidate(candidate, 'candidate.pin.validate', {
    session,
    details: { examId: examIdOf(candidate), valid: true }
  });
  return { valid: true };
}

async function findCandidateSystem(candidate) {
  if (!candidate.labId || !candidate.seatNumber) {
    return null;
  }
  return System.findOne({
    where: { labId: candidate.labId, seatNumber: candidate.seatNumber }
  });
}

async function startExam(candidateId, { pin, declared } = {}) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  await requireOnboardingComplete(profile);

  const examId = examIdOf(candidate);
  if (!examId || !candidate.batchId) {
    throw new HttpError(400, 'Candidate is not assigned to an examination batch');
  }

  const existingSession = matchExamSession(candidate.sessions, examId);
  if (existingSession && CLOSED_SESSION_STATUSES.includes(existingSession.status)) {
    throw new HttpError(403, 'This examination session cannot be started');
  }

  const alreadyStarted = Boolean(existingSession?.startedAt);
  if (!alreadyStarted) {
    if (!declared) {
      throw new HttpError(400, 'Accept the declaration before starting the examination');
    }
    const matches = await pinMatches(candidateId, pin);
    if (!matches) {
      throw new HttpError(401, 'Invalid exam PIN');
    }
    await auditCandidate(candidate, 'candidate.pin.validate', {
      session: existingSession,
      systemId: existingSession?.systemId || null,
      details: { examId, valid: true, source: 'exam-start' }
    });
  }

  const now = new Date();
  const system = await findCandidateSystem(candidate);
  let session = existingSession;

  if (!session) {
    session = await ExamSession.create({
      examId,
      batchId: candidate.batchId,
      candidateId: candidate.id,
      systemId: system?.id || null,
      status: 'in_progress',
      currentPhase: 'dictation',
      startedAt: now,
      examStartTime: now,
      examStatus: 'IN_PROGRESS'
    });
  } else {
    const updates = {};
    if (session.status !== 'in_progress') {
      updates.status = 'in_progress';
    }
    if (!session.startedAt) {
      updates.startedAt = now;
    }
    if (!session.examStartTime) {
      updates.examStartTime = session.startedAt || now;
    }
    if (!session.examStatus) {
      updates.examStatus = 'IN_PROGRESS';
    }
    if (!session.currentPhase) {
      updates.currentPhase = 'dictation';
    }
    if (system?.id && !session.systemId) {
      updates.systemId = system.id;
    }
    if (Object.keys(updates).length) {
      await session.update(updates);
    }
  }

  const hasPinAck = (candidate.acknowledgements || []).some(
    (item) => item.acknowledgementType === 'EXAM_PIN'
  );
  if (!hasPinAck) {
    await CandidateAcknowledgement.create({
      candidateId: candidate.id,
      examId,
      acknowledgementType: 'EXAM_PIN',
      confirmedAt: now
    });
  }

  if (!alreadyStarted) {
    await auditCandidate(candidate, 'candidate.exam.start', {
      session,
      systemId: system?.id || session?.systemId || null,
      entityType: 'ExamSession',
      entityId: session.id,
      details: {
        examId,
        declared: Boolean(declared),
        systemCode: system?.systemCode || null
      }
    });
  }

  const refreshed = await loadCandidate(candidateId);
  notifyLiveStatus(candidateId);
  return {
    ...serializeExamPin(refreshed),
    sessionId: session.id,
    nextRoute: '/candidate/dictation'
  };
}

async function confirmAcknowledgement(candidateId, type, details = {}) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);

  if (type === 'INSTRUCTIONS' && !profile.profileConfirmedAt) {
    throw new HttpError(403, 'Confirm your profile before continuing');
  }
  if (type === 'KEYBOARD' && !profile.instructionsConfirmedAt) {
    throw new HttpError(403, 'Read the instructions before the keyboard test');
  }
  if (type === 'DEMO_AUDIO' && !profile.demoAudioConfirmedAt) {
    if (!profile.keyboardConfirmedAt) {
      throw new HttpError(403, 'Complete the keyboard test before the demo audio');
    }
    if (!details.listenedCompletely) {
      throw new HttpError(400, 'Listen to the complete demo audio before confirming');
    }
    const examId = examIdOf(candidate);
    const audio = await findDemoAudio(examId);
    if (!audio) {
      throw new HttpError(404, 'Demo audio has not been uploaded for this examination');
    }
    if (details.audioId && details.audioId !== audio.id) {
      throw new HttpError(400, 'Invalid demo audio');
    }
  }

  const existing = (candidate.acknowledgements || []).find(
    (item) => item.acknowledgementType === type
  );
  if (!existing) {
    await CandidateAcknowledgement.create({
      candidateId: candidate.id,
      examId: examIdOf(candidate),
      acknowledgementType: type,
      confirmedAt: new Date()
    });

    const actionByType = {
      PROFILE: 'candidate.profile.confirm',
      INSTRUCTIONS: 'candidate.instructions.confirm',
      KEYBOARD: 'candidate.keyboard.confirm',
      DEMO_AUDIO: 'candidate.demo-audio.confirm'
    };

    await auditCandidate(candidate, actionByType[type] || 'candidate.acknowledgement', {
      details: {
        type,
        ...details
      }
    });
  }

  if (type === 'INSTRUCTIONS') {
    return getInstructions(candidateId);
  }
  if (type === 'KEYBOARD') {
    return getKeyboardTest(candidateId);
  }
  if (type === 'DEMO_AUDIO') {
    return getDemoAudio(candidateId);
  }
  return getProfile(candidateId);
}

function requireExamStarted(profile) {
  if (!profile.examStartedAt && !profile.examPinConfirmedAt) {
    throw new HttpError(403, 'Enter the exam PIN before dictation');
  }
}

function requireSession(candidate, profile, { allowSubmitted = false } = {}) {
  requireExamStarted(profile);
  const examId = examIdOf(candidate);
  const session = matchExamSession(candidate.sessions, examId);
  if (!session) {
    throw new HttpError(403, 'Examination session has not been started');
  }
  if (CLOSED_SESSION_STATUSES.includes(session.status)) {
    if (allowSubmitted && session.status === 'submitted') {
      return session;
    }
    throw new HttpError(403, 'This examination session is no longer active');
  }
  return session;
}

function requireActiveSession(candidate, profile) {
  return requireSession(candidate, profile, { allowSubmitted: false });
}

function remainingDictationSeconds(session, durationMinutes, now = new Date()) {
  if (session?.dictationEndedAt) {
    return 0;
  }
  const total = Math.max(1, Number(durationMinutes || 5)) * 60;
  if (!session?.dictationStartedAt) {
    return total;
  }
  const elapsed = (now.getTime() - new Date(session.dictationStartedAt).getTime()) / 1000;
  return Math.max(0, Math.ceil(total - elapsed));
}

async function serializeDictation(candidate) {
  const profile = serializeProfile(candidate);
  const exam = candidate.batch?.exam || null;
  const examId = examIdOf(candidate);
  const session = matchExamSession(candidate.sessions, examId);
  const audio = await findExamAudio('ACTUAL', examId);
  const durationMinutes = exam?.dictationDurationMinutes || 5;
  const speedWpm = exam?.dictationSpeedWpm || 80;
  const now = new Date();

  return {
    candidate: {
      id: profile.id,
      rollNumber: profile.rollNumber,
      fullName: profile.fullName,
      exam: profile.exam
    },
    audio: serializeAudio(audio),
    dictationSpeedWpm: speedWpm,
    dictationDurationMinutes: durationMinutes,
    dictationStartedAt: session?.dictationStartedAt || null,
    dictationEndedAt: session?.dictationEndedAt || null,
    remainingSeconds: remainingDictationSeconds(session, durationMinutes, now),
    serverNow: now.toISOString(),
    examPhase: session?.currentPhase || profile.examPhase,
    examSessionStatus: session?.status || null,
    nextRoute: session?.dictationEndedAt ? '/candidate/transcription' : null
  };
}

async function getDictation(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  requireActiveSession(candidate, profile);
  return serializeDictation(candidate);
}

async function startDictation(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireActiveSession(candidate, profile);
  const examId = examIdOf(candidate);
  const audio = await findExamAudio('ACTUAL', examId);
  if (!audio) {
    throw new HttpError(404, 'Dictation audio has not been uploaded for this examination');
  }

  if (session.dictationEndedAt) {
    return serializeDictation(candidate);
  }

  if (!session.dictationStartedAt) {
    const now = new Date();
    await session.update({
      dictationStartedAt: now,
      currentPhase: 'dictation',
      status: 'in_progress'
    });
    await auditCandidate(candidate, 'candidate.dictation.start', {
      session,
      entityType: 'ExamSession',
      entityId: session.id,
      details: {
        examId,
        audioId: audio.id
      }
    });
  }

  notifyLiveStatus(candidateId);
  return serializeDictation(await loadCandidate(candidateId));
}

async function completeDictation(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireActiveSession(candidate, profile);

  if (!session.dictationStartedAt) {
    throw new HttpError(400, 'Dictation has not started');
  }

  if (!session.dictationEndedAt) {
    const now = new Date();
    await session.update({
      dictationEndedAt: now,
      currentPhase: 'transcription'
    });
    await auditCandidate(candidate, 'candidate.dictation.end', {
      session,
      entityType: 'ExamSession',
      entityId: session.id,
      details: {
        examId: examIdOf(candidate),
        startedAt: session.dictationStartedAt,
        endedAt: now
      }
    });
  }

  const result = await serializeDictation(await loadCandidate(candidateId));
  notifyLiveStatus(candidateId);
  return {
    ...result,
    nextRoute: '/candidate/transcription'
  };
}

function wordCount(text) {
  const value = String(text || '').trim();
  if (!value) {
    return 0;
  }
  return value.split(/\s+/).filter(Boolean).length;
}

function requireDictationComplete(session) {
  if (!session.dictationEndedAt) {
    throw new HttpError(403, 'Complete dictation before transcription');
  }
}

function remainingTranscriptionSeconds(session, durationMinutes, now = new Date()) {
  if (session?.transcriptionEndedAt || session?.examStatus === 'TIME_EXPIRED' || session?.examStatus === 'COMPLETED') {
    return 0;
  }
  if (session?.examEndTime) {
    return Math.max(0, Math.floor((new Date(session.examEndTime).getTime() - now.getTime()) / 1000));
  }
  const total = Math.max(1, Number(durationMinutes || 40)) * 60;
  if (!session?.transcriptionStartedAt) {
    return total;
  }
  const elapsed = (now.getTime() - new Date(session.transcriptionStartedAt).getTime()) / 1000;
  return Math.max(0, Math.floor(total - elapsed));
}

function isTranscriptionExpired(session, durationMinutes, now = new Date()) {
  if (!session || session.transcriptionEndedAt) {
    return false;
  }
  return remainingTranscriptionSeconds(session, durationMinutes, now) <= 0 && Boolean(session.examEndTime || session.transcriptionStartedAt);
}

async function ensureSubmission(session, candidate) {
  const examId = examIdOf(candidate);
  const [submission] = await Submission.findOrCreate({
    where: { examSessionId: session.id },
    defaults: {
      candidateId: candidate.id,
      examId,
      content: '',
      wordCount: 0,
      isFinal: false
    }
  });
  return submission;
}

async function serializeTranscription(candidate) {
  const profile = serializeProfile(candidate);
  const exam = candidate.batch?.exam || null;
  const examId = examIdOf(candidate);
  const session = matchExamSession(candidate.sessions, examId);
  const submission = session?.submission || null;
  const durationMinutes = exam?.transcriptionDurationMinutes || 40;
  const now = new Date();

  return {
    candidate: {
      id: profile.id,
      rollNumber: profile.rollNumber,
      fullName: profile.fullName,
      fatherName: profile.fatherName,
      photoPath: profile.photoPath,
      language: profile.language,
      typingFont: profile.typingFont,
      exam: profile.exam
    },
    fonts: KEYBOARD_FONTS,
    content: submission?.content || '',
    wordCount: submission?.wordCount || 0,
    transcriptionDurationMinutes: durationMinutes,
    transcriptionStartedAt: session?.transcriptionStartedAt || null,
    transcriptionEndedAt: session?.transcriptionEndedAt || null,
    examStartTime: session?.examStartTime || session?.startedAt || null,
    examEndTime: session?.examEndTime || null,
    examStatus: session?.examStatus || null,
    sessionId: session?.id || null,
    remainingSeconds: remainingTranscriptionSeconds(session, durationMinutes, now),
    serverNow: now.toISOString(),
    examPhase: session?.currentPhase || profile.examPhase,
    nextRoute: session?.transcriptionEndedAt ? '/candidate/review' : null
  };
}

async function getTranscription(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireActiveSession(candidate, profile);
  requireDictationComplete(session);
  const exam = candidate.batch?.exam || null;
  if (isTranscriptionExpired(session, exam?.transcriptionDurationMinutes || 40)) {
    return endTranscription(candidateId, { content: session.submission?.content, expired: true });
  }
  return serializeTranscription(candidate);
}

async function startTranscription(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireActiveSession(candidate, profile);
  requireDictationComplete(session);

  if (session.transcriptionEndedAt) {
    return serializeTranscription(candidate);
  }

  const exam = candidate.batch?.exam || null;
  const durationMinutes = exam?.transcriptionDurationMinutes || 40;
  await ensureSubmission(session, candidate);

  if (isTranscriptionExpired(session, durationMinutes)) {
    return endTranscription(candidateId, { content: session.submission?.content, expired: true });
  }

  if (!session.transcriptionStartedAt || !session.examEndTime) {
    const now = new Date();
    const wasNewStart = !session.transcriptionStartedAt;
    const updates = {
      transcriptionStartedAt: session.transcriptionStartedAt || now,
      currentPhase: 'transcription',
      status: 'in_progress',
      examStatus: session.examStatus || 'IN_PROGRESS'
    };
    if (!session.examStartTime) {
      updates.examStartTime = session.startedAt || now;
    }
    if (!session.examEndTime) {
      const startedAt = session.transcriptionStartedAt ? new Date(session.transcriptionStartedAt) : now;
      updates.examEndTime = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);
    }
    await session.update(updates);
    if (wasNewStart) {
      await auditCandidate(candidate, 'candidate.transcription.start', {
        session,
        entityType: 'ExamSession',
        entityId: session.id,
        details: {
          examId: examIdOf(candidate),
          examStartTime: updates.examStartTime || session.examStartTime,
          examEndTime: updates.examEndTime || session.examEndTime
        }
      });
    }
  }

  notifyLiveStatus(candidateId);
  return serializeTranscription(await loadCandidate(candidateId));
}

async function saveTranscription(candidateId, { content } = {}) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireActiveSession(candidate, profile);
  requireDictationComplete(session);

  if (session.transcriptionEndedAt) {
    return serializeTranscription(candidate);
  }
  if (!session.transcriptionStartedAt) {
    throw new HttpError(400, 'Transcription has not started');
  }

  const exam = candidate.batch?.exam || null;
  const text = String(content || '');
  if (isTranscriptionExpired(session, exam?.transcriptionDurationMinutes || 40)) {
    return endTranscription(candidateId, { content: text, expired: true });
  }

  const submission = await ensureSubmission(session, candidate);
  await submission.update({
    content: text,
    wordCount: wordCount(text)
  });

  return serializeTranscription(await loadCandidate(candidateId));
}

async function syncTranscription(candidateId, { content } = {}) {
  return saveTranscription(candidateId, { content });
}

async function endTranscription(candidateId, { content, expired } = {}) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireActiveSession(candidate, profile);
  requireDictationComplete(session);

  if (!session.transcriptionStartedAt && !session.examEndTime) {
    throw new HttpError(400, 'Transcription has not started');
  }

  const submission = await ensureSubmission(session, candidate);
  const text = content === undefined ? submission.content || '' : String(content || '');
  const now = new Date();

  await submission.update({
    content: text,
    wordCount: wordCount(text)
  });

  if (!session.transcriptionEndedAt) {
    const examStatus = expired || isTranscriptionExpired(session, candidate.batch?.exam?.transcriptionDurationMinutes || 40, now)
      ? 'TIME_EXPIRED'
      : 'COMPLETED';
    const reviewMinutes = reviewDurationMinutesOf(candidate);
    const updates = {
      transcriptionEndedAt: now,
      currentPhase: 'review',
      examStatus,
      reviewStartedAt: session.reviewStartedAt || now
    };
    if (!session.reviewEndTime) {
      updates.reviewEndTime = new Date(now.getTime() + reviewMinutes * 60 * 1000);
    }
    await session.update(updates);
    await auditCandidate(candidate, expired ? 'candidate.transcription.expire' : 'candidate.transcription.end', {
      session,
      entityType: 'ExamSession',
      entityId: session.id,
      details: {
        examId: examIdOf(candidate),
        wordCount: wordCount(text),
        examStartTime: session.examStartTime,
        examEndTime: session.examEndTime,
        examStatus,
        reviewStartedAt: updates.reviewStartedAt,
        reviewEndTime: updates.reviewEndTime || session.reviewEndTime,
        startedAt: session.transcriptionStartedAt,
        endedAt: now
      }
    });
  } else {
    await startReviewClock(session, candidate);
  }

  const result = await serializeTranscription(await loadCandidate(candidateId));
  notifyLiveStatus(candidateId);
  return {
    ...result,
    nextRoute: '/candidate/review'
  };
}

function reviewDurationMinutesOf(candidate) {
  return Math.max(1, Number(candidate.batch?.exam?.reviewDurationMinutes || 2));
}

function isSubmitted(session) {
  return Boolean(
    session?.submittedAt ||
      session?.status === 'submitted' ||
      session?.currentPhase === 'preview' ||
      session?.examStatus === 'SUBMITTED' ||
      session?.submission?.isFinal ||
      session?.submission?.submittedAt
  );
}

function remainingReviewSeconds(session, durationMinutes, now = new Date()) {
  if (isSubmitted(session) || session?.reviewEndedAt) {
    return 0;
  }
  if (session?.reviewEndTime) {
    return Math.max(0, Math.floor((new Date(session.reviewEndTime).getTime() - now.getTime()) / 1000));
  }
  const total = Math.max(1, Number(durationMinutes || 2)) * 60;
  const startedAt = session?.reviewStartedAt || session?.transcriptionEndedAt;
  if (!startedAt) {
    return total;
  }
  const elapsed = (now.getTime() - new Date(startedAt).getTime()) / 1000;
  return Math.max(0, Math.floor(total - elapsed));
}

function isReviewExpired(session, durationMinutes, now = new Date()) {
  if (!session || isSubmitted(session) || !session.transcriptionEndedAt) {
    return false;
  }
  return remainingReviewSeconds(session, durationMinutes, now) <= 0 && Boolean(session.reviewEndTime || session.reviewStartedAt || session.transcriptionEndedAt);
}

async function startReviewClock(session, candidate) {
  if (!session || isSubmitted(session)) {
    return session;
  }
  if (session.reviewStartedAt && session.reviewEndTime) {
    return session;
  }
  const now = new Date();
  const durationMinutes = reviewDurationMinutesOf(candidate);
  const start = session.reviewStartedAt || session.transcriptionEndedAt || now;
  const updates = {};
  if (!session.reviewStartedAt) {
    updates.reviewStartedAt = start;
  }
  if (!session.reviewEndTime) {
    updates.reviewEndTime = new Date(new Date(start).getTime() + durationMinutes * 60 * 1000);
  }
  if (session.currentPhase !== 'review' && session.currentPhase !== 'preview') {
    updates.currentPhase = 'review';
  }
  if (Object.keys(updates).length) {
    await session.update(updates);
  }
  return session;
}

function serializeCandidateCard(profile) {
  return {
    id: profile.id,
    rollNumber: profile.rollNumber,
    fullName: profile.fullName,
    fatherName: profile.fatherName,
    photoPath: profile.photoPath,
    language: profile.language,
    typingFont: profile.typingFont,
    exam: profile.exam
  };
}

async function serializeReview(candidate) {
  const profile = serializeProfile(candidate);
  const examId = examIdOf(candidate);
  const session = matchExamSession(candidate.sessions, examId);
  const submission = session?.submission || null;
  const durationMinutes = reviewDurationMinutesOf(candidate);
  const now = new Date();
  const submitted = isSubmitted(session);

  return {
    candidate: serializeCandidateCard(profile),
    fonts: KEYBOARD_FONTS,
    content: submission?.content || '',
    wordCount: submission?.wordCount || 0,
    reviewDurationMinutes: durationMinutes,
    reviewStartedAt: session?.reviewStartedAt || null,
    reviewEndTime: session?.reviewEndTime || null,
    reviewEndedAt: session?.reviewEndedAt || null,
    examStartTime: session?.examStartTime || session?.startedAt || null,
    examEndTime: session?.examEndTime || null,
    examStatus: session?.examStatus || null,
    sessionId: session?.id || null,
    examId: examId,
    candidateId: profile.id,
    submittedAt: session?.submittedAt || submission?.submittedAt || null,
    submissionType: submission?.submissionType || null,
    remainingSeconds: remainingReviewSeconds(session, durationMinutes, now),
    serverNow: now.toISOString(),
    examPhase: session?.currentPhase || profile.examPhase,
    nextRoute: submitted ? '/candidate/preview' : null
  };
}

async function serializePreview(candidate) {
  const review = await serializeReview(candidate);
  const submitted = Boolean(review.submittedAt);
  return {
    ...review,
    submissionStatus: submitted ? 'Submitted' : 'Pending',
    nextRoute: null
  };
}

async function getReview(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireSession(candidate, profile, { allowSubmitted: true });

  if (isSubmitted(session)) {
    return {
      ...(await serializeReview(candidate)),
      remainingSeconds: 0,
      nextRoute: '/candidate/preview'
    };
  }
  if (!session.transcriptionEndedAt) {
    throw new HttpError(403, 'Complete transcription before review');
  }

  await startReviewClock(session, candidate);
  const latest = await loadCandidate(candidateId);
  const latestSession = matchExamSession(latest.sessions, examIdOf(latest));
  if (isReviewExpired(latestSession, reviewDurationMinutesOf(latest))) {
    return submitExam(candidateId, { submissionType: 'AUTO_REVIEW' });
  }
  return serializeReview(latest);
}

async function submitExam(candidateId, { submissionType } = {}) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireSession(candidate, profile, { allowSubmitted: true });

  if (isSubmitted(session)) {
    return {
      ...(await serializePreview(candidate)),
      nextRoute: '/candidate/preview'
    };
  }
  if (!session.transcriptionEndedAt) {
    throw new HttpError(403, 'Complete transcription before submitting');
  }

  await startReviewClock(session, candidate);
  const now = new Date();
  const latest = await loadCandidate(candidateId);
  const latestSession = matchExamSession(latest.sessions, examIdOf(latest));
  if (!isReviewExpired(latestSession, reviewDurationMinutesOf(latest), now)) {
    return serializeReview(latest);
  }

  const type = submissionType || 'AUTO_REVIEW';
  const isAuto = String(type).toUpperCase().startsWith('AUTO');
  const submission = await ensureSubmission(latestSession, latest);

  await submission.update({
    submittedAt: now,
    isFinal: true,
    submissionType: type,
    wordCount: wordCount(submission.content || '')
  });

  await session.update({
    submittedAt: now,
    reviewEndedAt: session.reviewEndedAt || now,
    currentPhase: 'preview',
    status: 'submitted',
    examStatus: 'SUBMITTED'
  });

  await auditCandidate(candidate, isAuto ? 'candidate.exam.auto_submit' : 'candidate.exam.submit', {
    session,
    entityType: 'ExamSession',
    entityId: session.id,
    details: {
      examId: examIdOf(candidate),
      sessionId: session.id,
      submissionId: submission.id,
      submittedAt: now,
      submissionType: type,
      wordCount: wordCount(submission.content || '')
    }
  });

  notifyLiveStatus(candidateId);
  return {
    ...(await serializePreview(await loadCandidate(candidateId))),
    nextRoute: '/candidate/preview'
  };
}

async function getPreview(candidateId) {
  const candidate = await loadCandidate(candidateId);
  const profile = serializeProfile(candidate);
  const session = requireSession(candidate, profile, { allowSubmitted: true });
  if (!isSubmitted(session)) {
    throw new HttpError(403, 'Examination has not been submitted');
  }
  return serializePreview(candidate);
}

module.exports = {
  getProfile,
  getInstructions,
  getKeyboardTest,
  getDemoAudio,
  getExamPin,
  validateExamPin,
  startExam,
  getDictation,
  startDictation,
  completeDictation,
  getTranscription,
  startTranscription,
  saveTranscription,
  syncTranscription,
  endTranscription,
  getReview,
  submitExam,
  getPreview,
  confirmAcknowledgement
};
