'use strict';

const { Op } = require('sequelize');
const { Exam, Batch } = require('../../models');
const { HttpError } = require('../errors');

const LANGUAGES = ['English', 'Hindi'];
const TYPING_FONTS = ['Times New Roman', 'Arial', 'Mangal', 'Kruti Dev', 'Unicode'];
const EXAM_DEFAULTS = Exam.DEFAULTS;

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function makeCode(name) {
  const slug = String(name || 'EXAM')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase()
    .slice(0, 16) || 'EXAM';
  return `${slug}-${Date.now().toString(36).toUpperCase()}`;
}

function positiveInt(value, fallback) {
  const parsed = Number(value);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.round(parsed);
  }
  return fallback;
}

function serialize(exam) {
  const json = exam.toJSON();
  return {
    id: json.id,
    name: json.title,
    title: json.title,
    code: json.code,
    examDate: json.examDate,
    language: json.language,
    typingFont: json.typingFont,
    dictationSpeedWpm: json.dictationSpeedWpm,
    dictationDurationMinutes: json.dictationDurationMinutes,
    transcriptionDurationMinutes: json.transcriptionDurationMinutes,
    reviewDurationMinutes: json.reviewDurationMinutes,
    isActive: json.isActive,
    status: json.isActive ? 'active' : 'inactive',
    batchCount: json.batches ? json.batches.length : json.batchCount || 0,
    createdAt: json.createdAt,
    updatedAt: json.updatedAt
  };
}

function mapConstraintError(error) {
  if (error.name !== 'SequelizeUniqueConstraintError') {
    return null;
  }
  return new HttpError(409, 'An exam with this code already exists');
}

function buildPayload(body, existing) {
  const name = emptyToNull(body.name) || emptyToNull(body.title);
  const language = emptyToNull(body.language) || existing?.language || EXAM_DEFAULTS.language;
  const typingFont = emptyToNull(body.typingFont) || existing?.typingFont || EXAM_DEFAULTS.typingFont;
  const status = emptyToNull(body.status);
  const isActive = body.isActive !== undefined
    ? body.isActive !== false && body.isActive !== 'false'
    : status
      ? status !== 'inactive'
      : existing
        ? existing.isActive
        : true;

  return {
    title: name,
    examDate: emptyToNull(body.examDate),
    language,
    typingFont,
    dictationSpeedWpm: positiveInt(body.dictationSpeedWpm, existing?.dictationSpeedWpm || EXAM_DEFAULTS.dictationSpeedWpm),
    dictationDurationMinutes: positiveInt(
      body.dictationDurationMinutes,
      existing?.dictationDurationMinutes || EXAM_DEFAULTS.dictationDurationMinutes
    ),
    transcriptionDurationMinutes: positiveInt(
      body.transcriptionDurationMinutes,
      existing?.transcriptionDurationMinutes || EXAM_DEFAULTS.transcriptionDurationMinutes
    ),
    reviewDurationMinutes: positiveInt(
      body.reviewDurationMinutes,
      existing?.reviewDurationMinutes || EXAM_DEFAULTS.reviewDurationMinutes
    ),
    isActive,
    status: isActive
      ? (existing?.status === 'cancelled' ? 'scheduled' : existing?.status || 'scheduled')
      : (existing?.status || 'draft')
  };
}

async function listExams(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const where = {};

  if (search) {
    where[Op.or] = [
      { title: { [Op.iLike]: `%${search}%` } },
      { code: { [Op.iLike]: `%${search}%` } }
    ];
  }
  if (emptyToNull(query.language)) {
    where.language = query.language;
  }
  if (query.isActive === 'true' || query.status === 'active') {
    where.isActive = true;
  } else if (query.isActive === 'false' || query.status === 'inactive') {
    where.isActive = false;
  }

  const { rows, count } = await Exam.findAndCountAll({
    where,
    include: [{ model: Batch, as: 'batches', attributes: ['id'] }],
    distinct: true,
    order: [['examDate', 'DESC'], ['title', 'ASC']],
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

async function getExam(id) {
  const exam = await Exam.findByPk(id, {
    include: [{ model: Batch, as: 'batches', attributes: ['id', 'name', 'code', 'status'] }]
  });
  if (!exam) {
    throw new HttpError(404, 'Exam not found');
  }
  const json = exam.toJSON();
  return {
    ...serialize(exam),
    batches: json.batches || []
  };
}

async function createExam(body) {
  const payload = buildPayload(body);
  if (!payload.title) {
    throw new HttpError(400, 'Exam name is required');
  }
  payload.code = emptyToNull(body.code) || makeCode(payload.title);
  payload.status = payload.examDate ? 'scheduled' : 'draft';
  if (!payload.isActive) {
    payload.status = 'draft';
  }

  try {
    const exam = await Exam.create(payload);
    return getExam(exam.id);
  } catch (error) {
    throw mapConstraintError(error) || error;
  }
}

async function updateExam(id, body) {
  const exam = await Exam.findByPk(id);
  if (!exam) {
    throw new HttpError(404, 'Exam not found');
  }

  const payload = buildPayload(body, exam);
  if (!payload.title) {
    throw new HttpError(400, 'Exam name is required');
  }
  if (emptyToNull(body.code)) {
    payload.code = emptyToNull(body.code);
  }

  try {
    await exam.update(payload);
    return getExam(id);
  } catch (error) {
    throw mapConstraintError(error) || error;
  }
}

async function setExamActive(id, isActive) {
  const exam = await Exam.findByPk(id);
  if (!exam) {
    throw new HttpError(404, 'Exam not found');
  }
  if (exam.isActive === isActive) {
    throw new HttpError(400, isActive ? 'Exam is already active' : 'Exam is already inactive');
  }

  const nextStatus = isActive
    ? (exam.status === 'cancelled' ? 'scheduled' : exam.status)
    : exam.status;

  await exam.update({ isActive, status: nextStatus });
  return getExam(id);
}

async function getOptions() {
  return {
    languages: LANGUAGES,
    typingFonts: TYPING_FONTS,
    statuses: ['active', 'inactive'],
    defaults: { ...EXAM_DEFAULTS }
  };
}

module.exports = {
  listExams,
  getExam,
  createExam,
  updateExam,
  setExamActive,
  getOptions,
  EXAM_DEFAULTS
};
