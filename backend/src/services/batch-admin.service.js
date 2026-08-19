'use strict';

const { Op } = require('sequelize');
const { Batch, Exam, Lab, Candidate } = require('../../models');
const { HttpError } = require('../errors');

const BATCH_STATUSES = ['upcoming', 'in_progress', 'completed', 'cancelled', 'closed'];

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function makeCode(name) {
  const slug = String(name || 'BATCH')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase()
    .slice(0, 16) || 'BATCH';
  return `${slug}-${Date.now().toString(36).toUpperCase()}`;
}

function combineDateTime(date, time) {
  const day = emptyToNull(date);
  const clock = emptyToNull(time);
  if (!day) {
    return null;
  }
  if (!clock) {
    return new Date(`${day}T00:00:00`);
  }
  return new Date(`${day}T${clock.length === 5 ? `${clock}:00` : clock}`);
}

function timeFromDate(value) {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function serialize(batch) {
  const json = batch.toJSON();
  return {
    id: json.id,
    name: json.name,
    code: json.code,
    examId: json.examId,
    labId: json.labId,
    examDate: json.examDate,
    startTime: timeFromDate(json.scheduledStartAt),
    endTime: timeFromDate(json.scheduledEndAt),
    scheduledStartAt: json.scheduledStartAt,
    scheduledEndAt: json.scheduledEndAt,
    maxCandidates: json.maxCandidates,
    status: json.status,
    exam: json.exam || null,
    lab: json.lab || null,
    candidateCount: json.candidates ? json.candidates.length : json.candidateCount || 0,
    candidates: (json.candidates || []).map((candidate) => ({
      id: candidate.id,
      rollNumber: candidate.rollNumber,
      fullName: candidate.fullName,
      status: candidate.status
    })),
    createdAt: json.createdAt,
    updatedAt: json.updatedAt
  };
}

function includeRelations() {
  return [
    { model: Exam, as: 'exam', attributes: ['id', 'title', 'code'] },
    { model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] },
    { model: Candidate, as: 'candidates', attributes: ['id', 'rollNumber', 'fullName', 'status'] }
  ];
}

async function assertExam(examId) {
  const exam = await Exam.findByPk(examId);
  if (!exam) {
    throw new HttpError(400, 'Selected exam was not found');
  }
}

async function assertLab(labId) {
  if (!labId) {
    return;
  }
  const lab = await Lab.findByPk(labId);
  if (!lab) {
    throw new HttpError(400, 'Selected lab was not found');
  }
}

function buildPayload(body) {
  const name = emptyToNull(body.name);
  const examId = emptyToNull(body.examId);
  const examDate = emptyToNull(body.examDate);
  const startTime = emptyToNull(body.startTime);
  const endTime = emptyToNull(body.endTime);
  const maxCandidates = Number(body.maxCandidates);
  const status = emptyToNull(body.status);

  return {
    name,
    examId,
    labId: emptyToNull(body.labId),
    examDate,
    scheduledStartAt: combineDateTime(examDate, startTime),
    scheduledEndAt: combineDateTime(examDate, endTime),
    maxCandidates: Number.isFinite(maxCandidates) && maxCandidates > 0 ? maxCandidates : 30,
    status: BATCH_STATUSES.includes(status) ? status : undefined
  };
}

async function listBatches(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const where = {};

  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { code: { [Op.iLike]: `%${search}%` } }
    ];
  }
  if (emptyToNull(query.status)) {
    where.status = query.status;
  }
  if (emptyToNull(query.examId)) {
    where.examId = query.examId;
  }

  const { rows, count } = await Batch.findAndCountAll({
    where,
    include: includeRelations(),
    distinct: true,
    order: [['examDate', 'DESC'], ['name', 'ASC']],
    limit: pageSize,
    offset: (page - 1) * pageSize
  });

  return {
    data: rows.map(serialize),
    total: count,
    page,
    pageSize
  };
}

async function getBatch(id) {
  const batch = await Batch.findByPk(id, { include: includeRelations() });
  if (!batch) {
    throw new HttpError(404, 'Batch not found');
  }
  return serialize(batch);
}

async function createBatch(body) {
  const payload = buildPayload(body);
  if (!payload.name || !payload.examId) {
    throw new HttpError(400, 'Batch name and exam are required');
  }
  payload.status = payload.status || 'upcoming';
  payload.code = emptyToNull(body.code) || makeCode(payload.name);

  await assertExam(payload.examId);
  await assertLab(payload.labId);

  const batch = await Batch.create(payload);
  return getBatch(batch.id);
}

async function updateBatch(id, body) {
  const batch = await Batch.findByPk(id);
  if (!batch) {
    throw new HttpError(404, 'Batch not found');
  }
  if (batch.status === 'closed') {
    throw new HttpError(400, 'Closed batches cannot be edited');
  }

  const payload = buildPayload(body);
  if (!payload.name || !payload.examId) {
    throw new HttpError(400, 'Batch name and exam are required');
  }

  await assertExam(payload.examId);
  await assertLab(payload.labId);
  await batch.update(payload);
  return getBatch(id);
}

async function closeBatch(id) {
  const batch = await Batch.findByPk(id);
  if (!batch) {
    throw new HttpError(404, 'Batch not found');
  }
  if (batch.status === 'closed') {
    throw new HttpError(400, 'Batch is already closed');
  }
  await batch.update({ status: 'closed' });
  return getBatch(id);
}

async function assignCandidates(id, candidateIds) {
  const batch = await Batch.findByPk(id, {
    include: [{ model: Candidate, as: 'candidates' }]
  });
  if (!batch) {
    throw new HttpError(404, 'Batch not found');
  }
  if (batch.status === 'closed') {
    throw new HttpError(400, 'Cannot assign candidates to a closed batch');
  }

  const ids = Array.isArray(candidateIds) ? [...new Set(candidateIds.filter(Boolean))] : [];
  if (ids.length > batch.maxCandidates) {
    throw new HttpError(400, `Batch allows a maximum of ${batch.maxCandidates} candidates`);
  }

  const found = await Candidate.findAll({ where: { id: ids } });
  if (found.length !== ids.length) {
    throw new HttpError(400, 'One or more candidates were not found');
  }

  if (ids.length === 0) {
    await Candidate.update({ batchId: null }, { where: { batchId: batch.id } });
  } else {
    await Candidate.update(
      { batchId: null },
      { where: { batchId: batch.id, id: { [Op.notIn]: ids } } }
    );
    const assignment = { batchId: batch.id };
    if (batch.labId) {
      assignment.labId = batch.labId;
    }
    await Candidate.update(assignment, { where: { id: ids } });
  }

  return getBatch(id);
}

async function getOptions() {
  const [exams, labs, candidates] = await Promise.all([
    Exam.findAll({
      attributes: ['id', 'title', 'code'],
      where: { isActive: true },
      order: [['title', 'ASC']]
    }),
    Lab.findAll({ attributes: ['id', 'name', 'code'], order: [['name', 'ASC']] }),
    Candidate.findAll({
      attributes: ['id', 'rollNumber', 'fullName', 'batchId', 'status'],
      order: [['fullName', 'ASC']]
    })
  ]);

  return {
    exams,
    labs,
    candidates,
    statuses: BATCH_STATUSES
  };
}

module.exports = {
  listBatches,
  getBatch,
  createBatch,
  updateBatch,
  closeBatch,
  assignCandidates,
  getOptions
};
