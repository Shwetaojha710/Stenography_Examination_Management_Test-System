'use strict';

const { Candidate, Lab, Batch, Exam, ExamSession, System } = require('../../models');
const { emitMonitoringUpdate } = require('./monitoring-hub');

const LIVE_STATUSES = [
  'NOT_STARTED',
  'READY',
  'DICTATION',
  'TRANSCRIPTION',
  'REVIEW',
  'SUBMITTED',
  'TECHNICAL_HOLD'
];

function matchExamSession(sessions, examId) {
  const items = sessions || [];
  if (examId) {
    return items.find((item) => item.examId === examId) || items[0] || null;
  }
  return items[0] || null;
}

function floorRemaining(endTime, now) {
  if (!endTime) {
    return null;
  }
  return Math.max(0, Math.floor((new Date(endTime).getTime() - now.getTime()) / 1000));
}

function liveStatus(session) {
  if (!session) {
    return 'NOT_STARTED';
  }
  if (session.technicalHold) {
    return 'TECHNICAL_HOLD';
  }
  if (
    session.submittedAt ||
    session.status === 'submitted' ||
    session.currentPhase === 'preview' ||
    session.examStatus === 'SUBMITTED'
  ) {
    return 'SUBMITTED';
  }
  if (session.transcriptionEndedAt || session.currentPhase === 'review') {
    return 'REVIEW';
  }
  if (
    session.dictationEndedAt ||
    session.transcriptionStartedAt ||
    session.currentPhase === 'transcription'
  ) {
    return 'TRANSCRIPTION';
  }
  if (session.dictationStartedAt && !session.dictationEndedAt) {
    return 'DICTATION';
  }
  if (session.startedAt || session.examStartTime || session.currentPhase === 'dictation') {
    return 'READY';
  }
  return 'NOT_STARTED';
}

function remainingClock(status, session, exam, now) {
  if (!session) {
    return { remainingSeconds: null, endsAt: null };
  }
  if (status === 'DICTATION') {
    const minutes = Math.max(1, Number(exam?.dictationDurationMinutes || 5));
    if (!session.dictationStartedAt) {
      return { remainingSeconds: minutes * 60, endsAt: null };
    }
    const endsAt = new Date(new Date(session.dictationStartedAt).getTime() + minutes * 60 * 1000);
    return { remainingSeconds: floorRemaining(endsAt, now), endsAt: endsAt.toISOString() };
  }
  if (status === 'TRANSCRIPTION') {
    const minutes = Math.max(1, Number(exam?.transcriptionDurationMinutes || 40));
    const endsAt = session.examEndTime
      ? new Date(session.examEndTime)
      : session.transcriptionStartedAt
        ? new Date(new Date(session.transcriptionStartedAt).getTime() + minutes * 60 * 1000)
        : null;
    return {
      remainingSeconds: endsAt ? floorRemaining(endsAt, now) : minutes * 60,
      endsAt: endsAt ? endsAt.toISOString() : null
    };
  }
  if (status === 'REVIEW') {
    const minutes = Math.max(1, Number(exam?.reviewDurationMinutes || 2));
    const start = session.reviewStartedAt || session.transcriptionEndedAt;
    const endsAt = session.reviewEndTime
      ? new Date(session.reviewEndTime)
      : start
        ? new Date(new Date(start).getTime() + minutes * 60 * 1000)
        : null;
    return {
      remainingSeconds: endsAt ? floorRemaining(endsAt, now) : minutes * 60,
      endsAt: endsAt ? endsAt.toISOString() : null
    };
  }
  return { remainingSeconds: null, endsAt: null };
}

function serializeRow(candidate, now = new Date()) {
  const exam = candidate.batch?.exam || null;
  const session = matchExamSession(candidate.sessions, exam?.id);
  const status = liveStatus(session);
  const clock = remainingClock(status, session, exam || session?.exam, now);
  const system = session?.system || null;

  return {
    candidateId: candidate.id,
    rollNumber: candidate.rollNumber,
    fullName: candidate.fullName,
    lab: candidate.lab
      ? { id: candidate.lab.id, name: candidate.lab.name, code: candidate.lab.code }
      : null,
    system: system
      ? {
          id: system.id,
          name: system.name,
          systemCode: system.systemCode
        }
      : null,
    status,
    remainingSeconds: clock.remainingSeconds,
    endsAt: clock.endsAt,
    examId: exam?.id || session?.examId || null,
    examName: exam?.title || session?.exam?.title || null,
    sessionId: session?.id || null,
    serverNow: now.toISOString()
  };
}

function monitoringIncludes() {
  return [
    { model: Lab, as: 'lab' },
    {
      model: Batch,
      as: 'batch',
      include: [{ model: Exam, as: 'exam' }]
    },
    {
      model: ExamSession,
      as: 'sessions',
      include: [
        { model: System, as: 'system' },
        { model: Exam, as: 'exam' }
      ]
    }
  ];
}

async function listMonitoring({ examId, batchId, labId, status, search } = {}) {
  const where = { isActive: true };
  if (batchId) {
    where.batchId = batchId;
  }
  if (labId) {
    where.labId = labId;
  }
  if (search) {
    const { Op } = require('sequelize');
    where[Op.or] = [
      { rollNumber: { [Op.iLike]: `%${search}%` } },
      { fullName: { [Op.iLike]: `%${search}%` } }
    ];
  }

  const candidates = await Candidate.findAll({
    where,
    include: monitoringIncludes(),
    order: [['rollNumber', 'ASC']]
  });

  const now = new Date();
  let rows = candidates.map((candidate) => serializeRow(candidate, now));
  if (examId) {
    rows = rows.filter((row) => row.examId === examId);
  }
  if (status) {
    rows = rows.filter((row) => row.status === status);
  }

  return {
    data: rows,
    statuses: LIVE_STATUSES,
    serverNow: now.toISOString()
  };
}

async function publishCandidateStatus(candidateId) {
  if (!candidateId) {
    return null;
  }
  const candidate = await Candidate.findByPk(candidateId, {
    include: monitoringIncludes()
  });
  if (!candidate) {
    return null;
  }
  const row = serializeRow(candidate);
  emitMonitoringUpdate(row);
  return row;
}

function notifyLiveStatus(candidateId) {
  void publishCandidateStatus(candidateId).catch(() => undefined);
}

module.exports = {
  LIVE_STATUSES,
  listMonitoring,
  publishCandidateStatus,
  notifyLiveStatus,
  liveStatus
};
