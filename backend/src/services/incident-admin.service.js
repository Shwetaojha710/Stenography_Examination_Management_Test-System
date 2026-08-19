'use strict';

const { Op } = require('sequelize');
const {
  sequelize,
  TechnicalIncident,
  Candidate,
  ExamSession,
  System,
  Lab,
  Batch,
  Exam,
  Submission,
  User
} = require('../../models');
const { HttpError } = require('../errors');
const { notifyLiveStatus } = require('./monitoring.service');
const { recordAudit } = require('./audit.service');

const ISSUE_TYPES = [
  { id: 'KEYBOARD_FAILURE', label: 'Keyboard failure' },
  { id: 'COMPUTER_FAILURE', label: 'Computer failure' },
  { id: 'NETWORK_FAILURE', label: 'Network failure' },
  { id: 'POWER_FAILURE', label: 'Power failure' },
  { id: 'OTHER', label: 'Other issue' }
];

const HARDWARE_ISSUES = ['KEYBOARD_FAILURE', 'COMPUTER_FAILURE', 'POWER_FAILURE'];

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function staffId(actor) {
  return actor?.sub || actor?.id || null;
}

function serializeSystem(system) {
  if (!system) {
    return null;
  }
  const json = system.toJSON ? system.toJSON() : system;
  return {
    id: json.id,
    name: json.name,
    systemCode: json.systemCode,
    seatNumber: json.seatNumber,
    status: json.status,
    labId: json.labId
  };
}

function serializeIncident(incident) {
  const json = incident.toJSON();
  return {
    id: json.id,
    candidateId: json.candidateId,
    examId: json.examId,
    examSessionId: json.examSessionId,
    currentSystemId: json.currentSystemId,
    newSystemId: json.newSystemId,
    issueType: json.issueType,
    issueLabel: ISSUE_TYPES.find((item) => item.id === json.issueType)?.label || json.issueType,
    remarks: json.remarks,
    status: json.status,
    reportedAt: json.reportedAt,
    restoredAt: json.restoredAt,
    staffUserId: json.staffUserId,
    snapshot: json.snapshot,
    candidate: json.candidate
      ? {
          id: json.candidate.id,
          rollNumber: json.candidate.rollNumber,
          fullName: json.candidate.fullName,
          labId: json.candidate.labId,
          seatNumber: json.candidate.seatNumber
        }
      : null,
    currentSystem: serializeSystem(json.currentSystem),
    newSystem: serializeSystem(json.newSystem),
    staff: json.staff
      ? { id: json.staff.id, fullName: json.staff.fullName, email: json.staff.email }
      : null,
    createdAt: json.createdAt,
    updatedAt: json.updatedAt
  };
}

function incidentIncludes() {
  return [
    { model: Candidate, as: 'candidate', attributes: ['id', 'rollNumber', 'fullName', 'labId', 'seatNumber'] },
    { model: System, as: 'currentSystem' },
    { model: System, as: 'newSystem' },
    { model: User, as: 'staff', attributes: ['id', 'fullName', 'email'] }
  ];
}

async function findIncident(id) {
  const incident = await TechnicalIncident.findByPk(id, { include: incidentIncludes() });
  if (!incident) {
    throw new HttpError(404, 'Incident not found');
  }
  return incident;
}

function matchExamSession(sessions, examId) {
  const items = sessions || [];
  if (examId) {
    return items.find((item) => item.examId === examId) || items[0] || null;
  }
  return items[0] || null;
}

async function loadCandidateContext(candidateId) {
  const candidate = await Candidate.findByPk(candidateId, {
    include: [
      { model: Lab, as: 'lab' },
      { model: Batch, as: 'batch', include: [{ model: Exam, as: 'exam' }] },
      {
        model: ExamSession,
        as: 'sessions',
        include: [
          { model: System, as: 'system' },
          { model: Submission, as: 'submission' }
        ]
      }
    ]
  });
  if (!candidate) {
    throw new HttpError(404, 'Candidate not found');
  }
  const examId = candidate.batch?.examId || candidate.batch?.exam?.id || null;
  const session = matchExamSession(candidate.sessions, examId);
  return { candidate, session, examId };
}

async function findAssignedSystem(candidate, session) {
  if (session?.system) {
    return session.system;
  }
  if (session?.systemId) {
    return System.findByPk(session.systemId);
  }
  if (candidate.labId && candidate.seatNumber) {
    return System.findOne({
      where: { labId: candidate.labId, seatNumber: candidate.seatNumber }
    });
  }
  return null;
}

function captureSnapshot(session, system) {
  const submission = session?.submission || null;
  return {
    currentPhase: session?.currentPhase || null,
    examStatus: session?.examStatus || null,
    sessionStatus: session?.status || null,
    technicalHold: Boolean(session?.technicalHold),
    examStartTime: session?.examStartTime || null,
    examEndTime: session?.examEndTime || null,
    dictationStartedAt: session?.dictationStartedAt || null,
    dictationEndedAt: session?.dictationEndedAt || null,
    transcriptionStartedAt: session?.transcriptionStartedAt || null,
    transcriptionEndedAt: session?.transcriptionEndedAt || null,
    reviewStartedAt: session?.reviewStartedAt || null,
    reviewEndTime: session?.reviewEndTime || null,
    transcription: submission?.content || '',
    wordCount: submission?.wordCount || 0,
    systemId: system?.id || session?.systemId || null,
    systemCode: system?.systemCode || null
  };
}

async function saveTranscriptionSnapshot(session, transaction) {
  if (!session) {
    return null;
  }
  const [submission] = await Submission.findOrCreate({
    where: { examSessionId: session.id },
    defaults: {
      candidateId: session.candidateId,
      examId: session.examId,
      content: '',
      wordCount: 0,
      isFinal: false
    },
    transaction
  });
  await session.reload({ include: [{ model: Submission, as: 'submission' }], transaction });
  return session.submission || submission;
}

async function audit(actor, action, incident, extra = {}, transaction) {
  await recordAudit(
    {
      actor,
      userId: staffId(actor),
      action,
      candidateId: incident.candidateId,
      systemId: extra.newSystemId || incident.newSystemId || incident.currentSystemId || null,
      entityType: 'TechnicalIncident',
      entityId: incident.id,
      details: {
        incidentId: incident.id,
        candidateId: incident.candidateId,
        examSessionId: incident.examSessionId,
        issueType: incident.issueType,
        currentSystemId: incident.currentSystemId,
        newSystemId: incident.newSystemId,
        status: incident.status,
        ...extra
      }
    },
    { transaction }
  );
}

async function listAvailableSystems(labId, excludeId) {
  const where = { status: 'AVAILABLE' };
  if (labId) {
    where.labId = labId;
  }
  if (excludeId) {
    where.id = { [Op.ne]: excludeId };
  }
  return System.findAll({
    where,
    include: [{ model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] }],
    order: [['systemCode', 'ASC']]
  });
}

async function getOptions() {
  const candidates = await Candidate.findAll({
    where: { isActive: true },
    include: [
      { model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] },
      { model: Batch, as: 'batch', attributes: ['id', 'examId'] },
      {
        model: ExamSession,
        as: 'sessions',
        include: [{ model: System, as: 'system' }]
      }
    ],
    order: [['rollNumber', 'ASC']]
  });

  const allSystems = await System.findAll();
  const systemBySeat = new Map(
    allSystems
      .filter((system) => system.labId && system.seatNumber)
      .map((system) => [`${system.labId}:${system.seatNumber}`, system])
  );
  const available = await listAvailableSystems();

  return {
    issueTypes: ISSUE_TYPES,
    statuses: TechnicalIncident.STATUSES,
    candidates: candidates.map((candidate) => {
      const session =
        (candidate.sessions || []).find((item) => item.status === 'in_progress') ||
        (candidate.sessions || [])[0] ||
        null;
      const system =
        session?.system ||
        (candidate.labId && candidate.seatNumber
          ? systemBySeat.get(`${candidate.labId}:${candidate.seatNumber}`) || null
          : null);
      return {
        id: candidate.id,
        rollNumber: candidate.rollNumber,
        fullName: candidate.fullName,
        labId: candidate.labId,
        seatNumber: candidate.seatNumber,
        lab: candidate.lab,
        currentSystem: serializeSystem(system)
      };
    }),
    systems: available.map((system) => ({
      ...serializeSystem(system),
      lab: system.lab || null
    }))
  };
}

async function listIncidents(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const where = {};

  if (emptyToNull(query.status)) {
    where.status = String(query.status).toUpperCase();
  }
  if (emptyToNull(query.issueType)) {
    where.issueType = String(query.issueType).toUpperCase();
  }
  if (emptyToNull(query.candidateId)) {
    where.candidateId = query.candidateId;
  }

  const includes = incidentIncludes();
  if (search) {
    includes[0] = {
      model: Candidate,
      as: 'candidate',
      attributes: ['id', 'rollNumber', 'fullName', 'labId', 'seatNumber'],
      where: {
        [Op.or]: [
          { rollNumber: { [Op.iLike]: `%${search}%` } },
          { fullName: { [Op.iLike]: `%${search}%` } }
        ]
      }
    };
  }

  const { rows, count } = await TechnicalIncident.findAndCountAll({
    where,
    include: includes,
    order: [['reportedAt', 'DESC']],
    limit: pageSize,
    offset: (page - 1) * pageSize,
    distinct: true
  });

  return {
    data: rows.map(serializeIncident),
    total: count,
    page,
    pageSize
  };
}

async function getIncident(id) {
  return serializeIncident(await findIncident(id));
}

async function reportIncident(body, actor) {
  const candidateId = emptyToNull(body.candidateId);
  const issueType = String(emptyToNull(body.issueType) || '').toUpperCase();
  const remarks = emptyToNull(body.remarks);
  const newSystemId = emptyToNull(body.newSystemId);

  if (!candidateId) {
    throw new HttpError(400, 'Candidate is required');
  }
  if (!ISSUE_TYPES.some((item) => item.id === issueType)) {
    throw new HttpError(400, 'Select a valid issue type');
  }

  const { candidate, session, examId } = await loadCandidateContext(candidateId);
  if (session?.status === 'submitted' || session?.submittedAt) {
    throw new HttpError(400, 'This candidate has already submitted the examination');
  }

  const incident = await sequelize.transaction(async (transaction) => {
    if (session) {
      await saveTranscriptionSnapshot(session, transaction);
      await session.reload({ include: [{ model: Submission, as: 'submission' }], transaction });
      await session.update({ technicalHold: true }, { transaction });
    }

    const currentSystem = await findAssignedSystem(candidate, session);
    if (currentSystem && HARDWARE_ISSUES.includes(issueType)) {
      await currentSystem.update({ status: 'FAILED' }, { transaction });
    }

    const created = await TechnicalIncident.create(
      {
        candidateId: candidate.id,
        examId,
        examSessionId: session?.id || null,
        currentSystemId: currentSystem?.id || null,
        issueType,
        remarks,
        status: 'OPEN',
        reportedAt: new Date(),
        staffUserId: staffId(actor),
        snapshot: captureSnapshot(session, currentSystem)
      },
      { transaction }
    );

    await audit(
      actor,
      'incident.report',
      created,
      {
        remarks,
        examState: created.snapshot,
        transcriptionSaved: Boolean(session?.submission?.content)
      },
      transaction
    );

    return created;
  });

  notifyLiveStatus(candidateId);

  if (newSystemId) {
    return replaceSystem(incident.id, { newSystemId, remarks }, actor);
  }

  return serializeIncident(await findIncident(incident.id));
}

async function replaceSystem(id, body, actor) {
  const newSystemId = emptyToNull(body.newSystemId);
  const remarks = emptyToNull(body.remarks);
  if (!newSystemId) {
    throw new HttpError(400, 'Select a replacement system');
  }

  const incident = await findIncident(id);
  if (incident.status === 'CLOSED') {
    throw new HttpError(400, 'This incident is already closed');
  }

  const { candidate, session } = await loadCandidateContext(incident.candidateId);
  const activeSession = session || (incident.examSessionId ? await ExamSession.findByPk(incident.examSessionId) : null);
  if (activeSession?.status === 'submitted' || activeSession?.submittedAt) {
    throw new HttpError(400, 'This candidate has already submitted the examination');
  }

  await sequelize.transaction(async (transaction) => {
    if (activeSession) {
      await saveTranscriptionSnapshot(activeSession, transaction);
      await activeSession.reload({ include: [{ model: Submission, as: 'submission' }], transaction });
    }

    const newSystem = await System.findByPk(newSystemId, { transaction });
    if (!newSystem) {
      throw new HttpError(404, 'Replacement system not found');
    }
    if (newSystem.id === (incident.currentSystemId || activeSession?.systemId)) {
      throw new HttpError(400, 'Choose a different system');
    }

    const occupiedWhere = {
      systemId: newSystem.id,
      status: 'in_progress'
    };
    if (activeSession?.id) {
      occupiedWhere.id = { [Op.ne]: activeSession.id };
    }
    const occupied = await ExamSession.findOne({
      where: occupiedWhere,
      transaction
    });
    if (occupied) {
      throw new HttpError(409, 'That system is already in use');
    }

    const currentSystem =
      (incident.currentSystemId && (await System.findByPk(incident.currentSystemId, { transaction }))) ||
      (await findAssignedSystem(candidate, activeSession));
    if (currentSystem && currentSystem.status !== 'FAILED') {
      await currentSystem.update({ status: 'FAILED' }, { transaction });
    }

    await newSystem.update({ status: 'ALLOCATED' }, { transaction });

    if (newSystem.seatNumber) {
      const occupant = await Candidate.findOne({
        where: {
          labId: newSystem.labId || candidate.labId,
          seatNumber: newSystem.seatNumber,
          id: { [Op.ne]: candidate.id }
        },
        transaction
      });
      if (!occupant) {
        const candidateUpdates = { seatNumber: newSystem.seatNumber };
        if (newSystem.labId && candidate.labId !== newSystem.labId) {
          candidateUpdates.labId = newSystem.labId;
        }
        await candidate.update(candidateUpdates, { transaction });
      }
    }

    if (activeSession) {
      await activeSession.update(
        {
          systemId: newSystem.id,
          technicalHold: false
        },
        { transaction }
      );
    }

    const snapshot = captureSnapshot(activeSession, newSystem);
    const now = new Date();
    await incident.update(
      {
        newSystemId: newSystem.id,
        currentSystemId: incident.currentSystemId || currentSystem?.id || null,
        status: 'RESOLVED',
        restoredAt: now,
        remarks: remarks || incident.remarks,
        snapshot: { ...incident.snapshot, restored: snapshot },
        staffUserId: incident.staffUserId || staffId(actor)
      },
      { transaction }
    );

    await audit(
      actor,
      'incident.replace_system',
      incident,
      {
        previousSystemId: currentSystem?.id || incident.currentSystemId,
        newSystemId: newSystem.id,
        remarks,
        examEndTime: activeSession?.examEndTime || null,
        reviewEndTime: activeSession?.reviewEndTime || null,
        transcriptionSaved: true,
        sessionRestored: true
      },
      transaction
    );
    await audit(
      actor,
      'incident.restore_session',
      incident,
      {
        currentPhase: activeSession?.currentPhase || null,
        examEndTime: activeSession?.examEndTime || null,
        systemId: newSystem.id
      },
      transaction
    );
  });

  notifyLiveStatus(incident.candidateId);
  return serializeIncident(await findIncident(id));
}

async function restoreSession(id, body, actor) {
  const remarks = emptyToNull(body.remarks);
  const incident = await findIncident(id);
  if (incident.status === 'CLOSED') {
    throw new HttpError(400, 'This incident is already closed');
  }

  const { candidate, session } = await loadCandidateContext(incident.candidateId);
  const activeSession = session || (incident.examSessionId ? await ExamSession.findByPk(incident.examSessionId) : null);

  await sequelize.transaction(async (transaction) => {
    if (activeSession) {
      await saveTranscriptionSnapshot(activeSession, transaction);
      await activeSession.update({ technicalHold: false }, { transaction });
    }
    const now = new Date();
    await incident.update(
      {
        status: 'RESOLVED',
        restoredAt: incident.restoredAt || now,
        remarks: remarks || incident.remarks,
        snapshot: {
          ...incident.snapshot,
          restored: captureSnapshot(activeSession, activeSession?.system)
        }
      },
      { transaction }
    );
    await audit(
      actor,
      'incident.restore_session',
      incident,
      {
        remarks,
        candidateId: candidate.id,
        examEndTime: activeSession?.examEndTime || null,
        currentPhase: activeSession?.currentPhase || null
      },
      transaction
    );
  });

  notifyLiveStatus(incident.candidateId);
  return serializeIncident(await findIncident(id));
}

async function closeIncident(id, body, actor) {
  const remarks = emptyToNull(body.remarks);
  const incident = await findIncident(id);
  if (incident.status === 'OPEN') {
    throw new HttpError(400, 'Restore or replace the system before closing this incident');
  }
  await incident.update({
    status: 'CLOSED',
    remarks: remarks || incident.remarks
  });
  await audit(actor, 'incident.close', incident, { remarks });
  return serializeIncident(await findIncident(id));
}

module.exports = {
  ISSUE_TYPES,
  getOptions,
  listIncidents,
  getIncident,
  reportIncident,
  replaceSystem,
  restoreSession,
  closeIncident
};
