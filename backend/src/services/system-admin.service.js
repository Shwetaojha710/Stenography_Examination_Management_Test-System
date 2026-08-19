'use strict';

const { Op } = require('sequelize');
const { System, Lab } = require('../../models');
const { HttpError } = require('../errors');

const SYSTEM_STATUSES = ['AVAILABLE', 'ALLOCATED', 'RUNNING', 'FAILED', 'MAINTENANCE'];

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function serialize(system) {
  const json = system.toJSON();
  return {
    id: json.id,
    labId: json.labId,
    name: json.name,
    systemNumber: json.systemCode,
    systemCode: json.systemCode,
    seatNumber: json.seatNumber,
    ipAddress: json.ipAddress,
    status: json.status,
    lab: json.lab || null,
    createdAt: json.createdAt,
    updatedAt: json.updatedAt
  };
}

function mapConstraintError(error) {
  if (error.name !== 'SequelizeUniqueConstraintError') {
    return null;
  }
  const constraint = String(error.parent?.constraint || '');
  if (constraint.includes('system_code')) {
    return new HttpError(409, 'System number already exists in this lab');
  }
  if (constraint.includes('seat_number')) {
    return new HttpError(409, 'Seat number already exists in this lab');
  }
  return new HttpError(409, 'A system with these details already exists');
}

async function listSystems(query) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const where = {};

  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { systemCode: { [Op.iLike]: `%${search}%` } },
      { seatNumber: { [Op.iLike]: `%${search}%` } },
      { ipAddress: { [Op.iLike]: `%${search}%` } }
    ];
  }
  if (emptyToNull(query.status)) {
    where.status = String(query.status).toUpperCase();
  }
  if (emptyToNull(query.labId)) {
    where.labId = query.labId;
  }

  const { rows, count } = await System.findAndCountAll({
    where,
    include: [{ model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] }],
    order: [['systemCode', 'ASC']],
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

async function getSystem(id) {
  const system = await System.findByPk(id, {
    include: [{ model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] }]
  });
  if (!system) {
    throw new HttpError(404, 'System not found');
  }
  return serialize(system);
}

async function createSystem(body) {
  const labId = emptyToNull(body.labId);
  const systemNumber = emptyToNull(body.systemNumber) || emptyToNull(body.systemCode);
  if (!labId || !systemNumber) {
    throw new HttpError(400, 'Lab and system number are required');
  }

  const lab = await Lab.findByPk(labId);
  if (!lab) {
    throw new HttpError(400, 'Selected lab was not found');
  }

  const status = String(emptyToNull(body.status) || 'AVAILABLE').toUpperCase();
  if (!SYSTEM_STATUSES.includes(status)) {
    throw new HttpError(400, 'Invalid system status');
  }

  try {
    const system = await System.create({
      labId,
      name: emptyToNull(body.name) || `System ${systemNumber}`,
      systemCode: systemNumber.toUpperCase(),
      seatNumber: emptyToNull(body.seatNumber),
      ipAddress: emptyToNull(body.ipAddress),
      status
    });
    return getSystem(system.id);
  } catch (error) {
    throw mapConstraintError(error) || error;
  }
}

async function updateSystem(id, body) {
  const system = await System.findByPk(id);
  if (!system) {
    throw new HttpError(404, 'System not found');
  }

  const labId = emptyToNull(body.labId) || system.labId;
  const systemNumber = emptyToNull(body.systemNumber) || emptyToNull(body.systemCode);
  if (!systemNumber) {
    throw new HttpError(400, 'System number is required');
  }

  const lab = await Lab.findByPk(labId);
  if (!lab) {
    throw new HttpError(400, 'Selected lab was not found');
  }

  const status = String(emptyToNull(body.status) || system.status).toUpperCase();
  if (!SYSTEM_STATUSES.includes(status)) {
    throw new HttpError(400, 'Invalid system status');
  }

  try {
    await system.update({
      labId,
      name: emptyToNull(body.name) || `System ${systemNumber}`,
      systemCode: systemNumber.toUpperCase(),
      seatNumber: emptyToNull(body.seatNumber),
      ipAddress: emptyToNull(body.ipAddress),
      status
    });
    return getSystem(id);
  } catch (error) {
    throw mapConstraintError(error) || error;
  }
}

async function getOptions() {
  const labs = await Lab.findAll({
    attributes: ['id', 'name', 'code'],
    where: { isActive: true },
    order: [['name', 'ASC']]
  });
  return { labs, statuses: SYSTEM_STATUSES };
}

module.exports = {
  listSystems,
  getSystem,
  createSystem,
  updateSystem,
  getOptions,
  SYSTEM_STATUSES
};
