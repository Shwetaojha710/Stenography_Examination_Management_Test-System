'use strict';

const { Op } = require('sequelize');
const { Lab, System, Batch } = require('../../models');
const { HttpError } = require('../errors');

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function makeCode(name) {
  const slug = String(name || 'LAB')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase()
    .slice(0, 16) || 'LAB';
  return `${slug}-${Date.now().toString(36).toUpperCase()}`;
}

function serialize(lab) {
  const json = lab.toJSON();
  return {
    id: json.id,
    name: json.name,
    code: json.code,
    location: json.location,
    capacity: json.capacity,
    isActive: json.isActive,
    systemCount: json.systems ? json.systems.length : 0,
    batchCount: json.batches ? json.batches.length : 0,
    createdAt: json.createdAt,
    updatedAt: json.updatedAt
  };
}

async function listLabs(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const where = {};

  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { code: { [Op.iLike]: `%${search}%` } },
      { location: { [Op.iLike]: `%${search}%` } }
    ];
  }
  if (query.isActive === 'true' || query.isActive === 'false') {
    where.isActive = query.isActive === 'true';
  }

  const { rows, count } = await Lab.findAndCountAll({
    where,
    include: [
      { model: System, as: 'systems', attributes: ['id'] },
      { model: Batch, as: 'batches', attributes: ['id'] }
    ],
    distinct: true,
    order: [['name', 'ASC']],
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

async function getLab(id) {
  const lab = await Lab.findByPk(id, {
    include: [
      { model: System, as: 'systems', attributes: ['id', 'name', 'systemCode', 'seatNumber', 'status'] },
      { model: Batch, as: 'batches', attributes: ['id', 'name', 'code', 'status'] }
    ]
  });
  if (!lab) {
    throw new HttpError(404, 'Lab not found');
  }
  const json = lab.toJSON();
  return {
    ...serialize(lab),
    systems: (json.systems || []).map((system) => ({
      id: system.id,
      name: system.name,
      systemCode: system.systemCode,
      systemNumber: system.systemCode,
      seatNumber: system.seatNumber,
      status: system.status
    })),
    batches: json.batches || []
  };
}

async function createLab(body) {
  const name = emptyToNull(body.name);
  if (!name) {
    throw new HttpError(400, 'Lab name is required');
  }

  const capacity = Number(body.capacity);
  const lab = await Lab.create({
    name,
    code: emptyToNull(body.code) || makeCode(name),
    location: emptyToNull(body.location),
    capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : 20,
    isActive: body.isActive !== false
  });
  return getLab(lab.id);
}

async function updateLab(id, body) {
  const lab = await Lab.findByPk(id);
  if (!lab) {
    throw new HttpError(404, 'Lab not found');
  }

  const name = emptyToNull(body.name);
  if (!name) {
    throw new HttpError(400, 'Lab name is required');
  }

  const capacity = Number(body.capacity);
  await lab.update({
    name,
    code: emptyToNull(body.code) || lab.code,
    location: emptyToNull(body.location),
    capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : lab.capacity,
    isActive: body.isActive !== false
  });
  return getLab(id);
}

module.exports = {
  listLabs,
  getLab,
  createLab,
  updateLab
};
