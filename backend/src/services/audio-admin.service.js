'use strict';

const fs = require('fs');
const path = require('path');
const { pipeline } = require('node:stream/promises');
const { randomUUID } = require('node:crypto');
const { Op } = require('sequelize');
const { AudioFile, Exam } = require('../../models');
const { HttpError } = require('../errors');

const AUDIO_TYPES = ['DEMO', 'ACTUAL'];
const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
const AUDIO_DIR = path.join(__dirname, '..', '..', 'uploads', 'audio');
const ALLOWED_AUDIO_TYPES = new Map([
  ['audio/mpeg', '.mp3'],
  ['audio/mp3', '.mp3'],
  ['audio/wav', '.wav'],
  ['audio/x-wav', '.wav'],
  ['audio/wave', '.wav'],
  ['audio/ogg', '.ogg'],
  ['audio/webm', '.webm'],
  ['audio/mp4', '.m4a'],
  ['audio/aac', '.aac'],
  ['audio/x-m4a', '.m4a'],
  ['audio/flac', '.flac']
]);
const ALLOWED_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.webm', '.m4a', '.aac', '.flac'];

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function fieldValue(fields, name) {
  const field = fields?.[name];
  if (!field) {
    return null;
  }
  const part = Array.isArray(field) ? field[0] : field;
  return emptyToNull(part?.value);
}

function extensionFromName(filename) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  return ALLOWED_EXTENSIONS.includes(ext) ? ext : null;
}

function serialize(audio) {
  const json = audio.toJSON();
  return {
    id: json.id,
    examId: json.examId,
    audioType: json.audioType,
    originalFilename: json.originalFilename,
    filePath: json.filePath,
    mimeType: json.mimeType,
    fileSizeBytes: json.fileSizeBytes,
    exam: json.exam
      ? { id: json.exam.id, name: json.exam.title || json.exam.name, code: json.exam.code }
      : null,
    createdAt: json.createdAt,
    updatedAt: json.updatedAt
  };
}

function diskPathFromUrl(filePath) {
  return path.join(__dirname, '..', '..', String(filePath || '').replace(/^\//, ''));
}

function removeStoredFile(filePath) {
  if (!filePath) {
    return;
  }
  fs.unlink(diskPathFromUrl(filePath), () => undefined);
}

async function assertExam(examId) {
  if (!examId) {
    return;
  }
  const exam = await Exam.findByPk(examId);
  if (!exam) {
    throw new HttpError(400, 'Selected exam was not found');
  }
}

function mapConstraintError(error) {
  if (error.name !== 'SequelizeUniqueConstraintError') {
    return null;
  }
  return new HttpError(409, 'This exam already has audio of that type');
}

async function unassignSameType(examId, audioType, exceptId) {
  if (!examId) {
    return;
  }
  const where = { examId, audioType };
  if (exceptId) {
    where.id = { [Op.ne]: exceptId };
  }
  await AudioFile.update({ examId: null }, { where });
}

async function saveAudioFile(file) {
  if (!file) {
    throw new HttpError(400, 'Audio file is required');
  }

  const originalFilename = emptyToNull(file.filename) || 'audio';
  const extension = ALLOWED_AUDIO_TYPES.get(file.mimetype) || extensionFromName(originalFilename);
  if (!extension) {
    throw new HttpError(400, 'Audio must be MP3, WAV, OGG, WEBM, M4A, AAC, or FLAC');
  }

  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const storedFilename = `${randomUUID()}${extension}`;
  const destination = path.join(AUDIO_DIR, storedFilename);
  await pipeline(file.file, fs.createWriteStream(destination));

  if (file.file.truncated) {
    fs.unlink(destination, () => undefined);
    throw new HttpError(400, 'Audio file must be 50 MB or smaller');
  }

  const { size } = fs.statSync(destination);
  if (size > MAX_AUDIO_BYTES) {
    fs.unlink(destination, () => undefined);
    throw new HttpError(400, 'Audio file must be 50 MB or smaller');
  }
  if (size === 0) {
    fs.unlink(destination, () => undefined);
    throw new HttpError(400, 'Audio file is empty');
  }

  return {
    originalFilename,
    storedFilename,
    filePath: `/uploads/audio/${storedFilename}`,
    mimeType: file.mimetype || `audio/${extension.slice(1)}`,
    fileSizeBytes: size
  };
}

async function listAudio(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const where = {};

  if (search) {
    where.originalFilename = { [Op.iLike]: `%${search}%` };
  }
  if (emptyToNull(query.audioType)) {
    where.audioType = String(query.audioType).toUpperCase();
  }
  if (emptyToNull(query.examId)) {
    where.examId = query.examId;
  }
  if (query.unassigned === 'true') {
    where.examId = null;
  }

  const { rows, count } = await AudioFile.findAndCountAll({
    where,
    include: [{ model: Exam, as: 'exam', attributes: ['id', 'title', 'code'] }],
    order: [['createdAt', 'DESC']],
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

async function getAudio(id) {
  const audio = await AudioFile.findByPk(id, {
    include: [{ model: Exam, as: 'exam', attributes: ['id', 'title', 'code'] }]
  });
  if (!audio) {
    throw new HttpError(404, 'Audio file not found');
  }
  return serialize(audio);
}

async function createAudio(file, fields) {
  const audioType = String(fieldValue(fields, 'audioType') || '').toUpperCase();
  if (!AUDIO_TYPES.includes(audioType)) {
    throw new HttpError(400, 'Audio type must be DEMO or ACTUAL');
  }

  const examId = fieldValue(fields, 'examId');
  await assertExam(examId);
  const stored = await saveAudioFile(file);
  try {
    await unassignSameType(examId, audioType);
    const audio = await AudioFile.create({
      examId,
      audioType,
      ...stored
    });
    return getAudio(audio.id);
  } catch (error) {
    removeStoredFile(stored.filePath);
    throw mapConstraintError(error) || error;
  }
}

async function replaceAudio(id, file) {
  const audio = await AudioFile.findByPk(id);
  if (!audio) {
    throw new HttpError(404, 'Audio file not found');
  }

  const stored = await saveAudioFile(file);
  const previousPath = audio.filePath;
  await audio.update(stored);
  removeStoredFile(previousPath);
  return getAudio(id);
}

async function assignAudio(id, body) {
  const audio = await AudioFile.findByPk(id);
  if (!audio) {
    throw new HttpError(404, 'Audio file not found');
  }

  const examId = emptyToNull(body.examId);
  const audioType = emptyToNull(body.audioType)
    ? String(body.audioType).toUpperCase()
    : audio.audioType;

  if (!AUDIO_TYPES.includes(audioType)) {
    throw new HttpError(400, 'Audio type must be DEMO or ACTUAL');
  }

  await assertExam(examId);
  try {
    await unassignSameType(examId, audioType, audio.id);
    await audio.update({ examId, audioType });
    return getAudio(id);
  } catch (error) {
    throw mapConstraintError(error) || error;
  }
}

async function deleteAudio(id) {
  const audio = await AudioFile.findByPk(id);
  if (!audio) {
    throw new HttpError(404, 'Audio file not found');
  }

  const previousPath = audio.filePath;
  await audio.destroy();
  removeStoredFile(previousPath);
  return { message: 'Audio file deleted' };
}

async function getOptions() {
  const exams = await Exam.findAll({
    attributes: ['id', 'title', 'code'],
    where: { isActive: true },
    order: [['title', 'ASC']]
  });

  return {
    exams: exams.map((exam) => ({
      id: exam.id,
      name: exam.title,
      code: exam.code
    })),
    audioTypes: AUDIO_TYPES,
    maxFileSizeBytes: MAX_AUDIO_BYTES,
    allowedExtensions: ALLOWED_EXTENSIONS
  };
}

module.exports = {
  listAudio,
  getAudio,
  createAudio,
  replaceAudio,
  assignAudio,
  deleteAudio,
  getOptions,
  AUDIO_TYPES,
  MAX_AUDIO_BYTES
};
