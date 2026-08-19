'use strict';

const fs = require('fs');
const path = require('path');
const { pipeline } = require('node:stream/promises');
const { randomUUID } = require('node:crypto');
const { Op } = require('sequelize');
const { Candidate, Batch, Lab } = require('../../models');
const { HttpError } = require('../errors');

const LANGUAGES = ['English', 'Hindi'];
const TYPING_FONTS = ['Times New Roman', 'Arial', 'Mangal', 'Kruti Dev', 'Unicode'];
const ALLOWED_PHOTO_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp']
]);
const PHOTO_DIR = path.join(__dirname, '..', '..', 'uploads', 'candidates');

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function includeAssignments() {
  return [
    { model: Batch, as: 'batch', attributes: ['id', 'name', 'code', 'labId'] },
    { model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] }
  ];
}

function serialize(candidate) {
  const json = candidate.toJSON();
  return {
    id: json.id,
    rollNumber: json.rollNumber,
    registrationNumber: json.registrationNumber,
    fullName: json.fullName,
    fatherName: json.fatherName,
    dateOfBirth: json.dateOfBirth,
    photoPath: json.photoPath,
    language: json.language,
    typingFont: json.typingFont,
    batchId: json.batchId,
    labId: json.labId,
    seatNumber: json.seatNumber,
    status: json.status,
    isActive: json.isActive,
    batch: json.batch || null,
    lab: json.lab || null,
    createdAt: json.createdAt,
    updatedAt: json.updatedAt
  };
}

function mapConstraintError(error) {
  if (error.name !== 'SequelizeUniqueConstraintError') {
    return null;
  }

  const field = error.errors?.[0]?.path;
  if (field === 'roll_number' || field === 'rollNumber') {
    return new HttpError(409, 'Roll number already exists');
  }
  if (field === 'registration_number' || field === 'registrationNumber') {
    return new HttpError(409, 'Registration number already exists');
  }
  if (String(error.parent?.constraint || '').includes('lab_id_seat_number')) {
    return new HttpError(409, 'Seat number is already assigned in this lab');
  }
  return new HttpError(409, 'A candidate with these details already exists');
}

async function assertBatch(batchId) {
  if (!batchId) {
    return;
  }
  const batch = await Batch.findByPk(batchId);
  if (!batch) {
    throw new HttpError(400, 'Selected batch was not found');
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

function buildPayload(body, { partial = false } = {}) {
  const payload = {};
  const assign = (key, value) => {
    if (!partial || value !== undefined) {
      payload[key] = value;
    }
  };

  assign('rollNumber', emptyToNull(body.rollNumber)?.toUpperCase());
  assign('registrationNumber', emptyToNull(body.registrationNumber)?.toUpperCase());
  assign('fullName', emptyToNull(body.fullName));
  assign('fatherName', emptyToNull(body.fatherName));
  assign('dateOfBirth', emptyToNull(body.dateOfBirth));
  assign('language', emptyToNull(body.language));
  assign('typingFont', emptyToNull(body.typingFont));
  assign('batchId', emptyToNull(body.batchId));
  assign('labId', emptyToNull(body.labId));
  assign('seatNumber', emptyToNull(body.seatNumber));

  if (body.status !== undefined) {
    payload.status = body.status === 'inactive' ? 'inactive' : 'active';
    payload.isActive = payload.status === 'active';
  }

  return payload;
}

async function listCandidates(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const where = {};

  if (search) {
    where[Op.or] = [
      { rollNumber: { [Op.iLike]: `%${search}%` } },
      { registrationNumber: { [Op.iLike]: `%${search}%` } },
      { fullName: { [Op.iLike]: `%${search}%` } },
      { fatherName: { [Op.iLike]: `%${search}%` } }
    ];
  }

  if (emptyToNull(query.status)) {
    where.status = query.status;
  }
  if (emptyToNull(query.batchId)) {
    where.batchId = query.batchId;
  }
  if (emptyToNull(query.labId)) {
    where.labId = query.labId;
  }
  if (emptyToNull(query.language)) {
    where.language = query.language;
  }

  const { rows, count } = await Candidate.findAndCountAll({
    where,
    include: includeAssignments(),
    order: [
      ['fullName', 'ASC'],
      ['rollNumber', 'ASC']
    ],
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

async function getCandidate(id) {
  const candidate = await Candidate.findByPk(id, { include: includeAssignments() });
  if (!candidate) {
    throw new HttpError(404, 'Candidate not found');
  }
  return serialize(candidate);
}

async function createCandidate(body) {
  const payload = buildPayload(body);
  if (!payload.rollNumber || !payload.registrationNumber || !payload.fullName) {
    throw new HttpError(400, 'Roll number, registration number, and candidate name are required');
  }

  payload.status = payload.status || 'active';
  payload.isActive = payload.status === 'active';

  await assertBatch(payload.batchId);
  await assertLab(payload.labId);

  try {
    const candidate = await Candidate.create(payload);
    return getCandidate(candidate.id);
  } catch (error) {
    throw mapConstraintError(error) || error;
  }
}

async function updateCandidate(id, body) {
  const candidate = await Candidate.findByPk(id);
  if (!candidate) {
    throw new HttpError(404, 'Candidate not found');
  }

  const payload = buildPayload(body, { partial: true });
  if (payload.rollNumber === null || payload.registrationNumber === null || payload.fullName === null) {
    throw new HttpError(400, 'Roll number, registration number, and candidate name are required');
  }

  await assertBatch(payload.batchId);
  await assertLab(payload.labId);

  try {
    await candidate.update(payload);
    return getCandidate(id);
  } catch (error) {
    throw mapConstraintError(error) || error;
  }
}

async function deactivateCandidate(id) {
  const candidate = await Candidate.findByPk(id);
  if (!candidate) {
    throw new HttpError(404, 'Candidate not found');
  }
  if (candidate.status === 'inactive') {
    throw new HttpError(400, 'Candidate is already inactive');
  }

  await candidate.update({ status: 'inactive', isActive: false });
  return getCandidate(id);
}

async function uploadCandidatePhoto(id, file) {
  const candidate = await Candidate.findByPk(id);
  if (!candidate) {
    throw new HttpError(404, 'Candidate not found');
  }
  if (!file) {
    throw new HttpError(400, 'Photo file is required');
  }

  const extension = ALLOWED_PHOTO_TYPES.get(file.mimetype);
  if (!extension) {
    throw new HttpError(400, 'Photo must be a JPG, PNG, or WEBP image');
  }

  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  const filename = `${randomUUID()}${extension}`;
  const destination = path.join(PHOTO_DIR, filename);
  await pipeline(file.file, fs.createWriteStream(destination));

  if (file.file.truncated) {
    fs.unlink(destination, () => undefined);
    throw new HttpError(400, 'Photo must be 2 MB or smaller');
  }

  const { size } = fs.statSync(destination);
  if (size > 2 * 1024 * 1024) {
    fs.unlink(destination, () => undefined);
    throw new HttpError(400, 'Photo must be 2 MB or smaller');
  }

  if (candidate.photoPath) {
    const previous = path.join(__dirname, '..', '..', candidate.photoPath.replace(/^\//, ''));
    fs.unlink(previous, () => undefined);
  }

  const photoPath = `/uploads/candidates/${filename}`;
  await candidate.update({ photoPath });
  return getCandidate(id);
}

async function getOptions() {
  const [batches, labs] = await Promise.all([
    Batch.findAll({
      attributes: ['id', 'name', 'code', 'labId'],
      order: [['name', 'ASC']]
    }),
    Lab.findAll({
      attributes: ['id', 'name', 'code'],
      where: { isActive: true },
      order: [['name', 'ASC']]
    })
  ]);

  return {
    batches,
    labs,
    languages: LANGUAGES,
    typingFonts: TYPING_FONTS
  };
}

module.exports = {
  listCandidates,
  getCandidate,
  createCandidate,
  updateCandidate,
  deactivateCandidate,
  uploadCandidatePhoto,
  getOptions
};
