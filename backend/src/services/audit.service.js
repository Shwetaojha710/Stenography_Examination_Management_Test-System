'use strict';

const { AsyncLocalStorage } = require('node:async_hooks');
const { Op } = require('sequelize');
const { AuditLog, User, Candidate, System } = require('../../models');

const auditContext = new AsyncLocalStorage();

const ACTION_LABELS = {
  'admin.login': 'Login',
  'candidate.login': 'Login',
  'candidate.profile.confirm': 'Profile confirmation',
  'candidate.instructions.confirm': 'Instructions confirmation',
  'candidate.keyboard.confirm': 'Keyboard test',
  'candidate.demo-audio.confirm': 'Audio verification',
  'candidate.pin.validate': 'PIN validation',
  'candidate.exam.start': 'Exam start',
  'candidate.dictation.start': 'Dictation start',
  'candidate.dictation.complete': 'Dictation end',
  'candidate.dictation.end': 'Dictation end',
  'candidate.transcription.start': 'Transcription start',
  'candidate.transcription.end': 'Transcription end',
  'candidate.transcription.expire': 'Transcription auto end',
  'candidate.exam.submit': 'Submission',
  'candidate.exam.auto_submit': 'Auto submission',
  'incident.report': 'Technical issue',
  'incident.replace_system': 'System replacement',
  'incident.restore_session': 'Session restore',
  'incident.close': 'Incident closed',
  'report.export': 'Report export',
  'admin.candidate.create': 'Candidate created',
  'admin.candidate.update': 'Candidate updated',
  'admin.candidate.deactivate': 'Candidate deactivated',
  'admin.candidate.photo': 'Candidate photo uploaded',
  'admin.batch.create': 'Batch created',
  'admin.batch.update': 'Batch updated',
  'admin.batch.close': 'Batch closed',
  'admin.batch.assign': 'Batch candidates assigned',
  'admin.lab.create': 'Lab created',
  'admin.lab.update': 'Lab updated',
  'admin.system.create': 'System created',
  'admin.system.update': 'System updated',
  'admin.exam.create': 'Exam created',
  'admin.exam.update': 'Exam updated',
  'admin.exam.activate': 'Exam activated',
  'admin.exam.deactivate': 'Exam deactivated',
  'admin.audio.create': 'Audio uploaded',
  'admin.audio.replace': 'Audio replaced',
  'admin.audio.assign': 'Audio assigned',
  'admin.audio.delete': 'Audio deleted'
};

const ADMIN_ROUTE_ACTIONS = {
  'POST /admin/candidates': 'admin.candidate.create',
  'PUT /admin/candidates/:id': 'admin.candidate.update',
  'PATCH /admin/candidates/:id/deactivate': 'admin.candidate.deactivate',
  'POST /admin/candidates/:id/photo': 'admin.candidate.photo',
  'POST /admin/batches': 'admin.batch.create',
  'PUT /admin/batches/:id': 'admin.batch.update',
  'PATCH /admin/batches/:id/close': 'admin.batch.close',
  'PUT /admin/batches/:id/candidates': 'admin.batch.assign',
  'POST /admin/labs': 'admin.lab.create',
  'PUT /admin/labs/:id': 'admin.lab.update',
  'POST /admin/systems': 'admin.system.create',
  'PUT /admin/systems/:id': 'admin.system.update',
  'POST /admin/exams': 'admin.exam.create',
  'PUT /admin/exams/:id': 'admin.exam.update',
  'PATCH /admin/exams/:id/activate': 'admin.exam.activate',
  'PATCH /admin/exams/:id/deactivate': 'admin.exam.deactivate',
  'POST /admin/audio': 'admin.audio.create',
  'PUT /admin/audio/:id/file': 'admin.audio.replace',
  'PUT /admin/audio/:id': 'admin.audio.assign',
  'DELETE /admin/audio/:id': 'admin.audio.delete'
};

const SKIP_ADMIN_AUDIT_PREFIXES = [
  '/admin/login',
  '/admin/me',
  '/admin/incidents',
  '/admin/reports',
  '/admin/audit-logs',
  '/admin/monitoring'
];

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function actionLabel(action) {
  return ACTION_LABELS[action] || action;
}

function runWithAuditContext(meta, done) {
  auditContext.run({ ...(meta || {}) }, done);
}

function enrichAuditContext(extra = {}) {
  const store = auditContext.getStore();
  if (store) {
    Object.assign(store, extra);
  }
}

function getAuditContext() {
  return auditContext.getStore() || {};
}

function actorUserId(actor) {
  if (!actor) {
    return null;
  }
  if (actor.role === 'candidate') {
    return actor.userId || null;
  }
  return actor.sub || actor.id || null;
}

function actorCandidateId(actor) {
  if (!actor || actor.role !== 'candidate') {
    return null;
  }
  return actor.sub || actor.id || null;
}

async function recordAudit(payload = {}, options = {}) {
  const ctx = getAuditContext();
  const actor = payload.actor || ctx.actor || null;
  const details = payload.details && typeof payload.details === 'object' ? payload.details : {};
  const userId = payload.userId || actorUserId(actor) || ctx.userId || null;
  const candidateId =
    payload.candidateId ||
    details.candidateId ||
    actorCandidateId(actor) ||
    ctx.candidateId ||
    null;
  const systemId = payload.systemId || details.systemId || details.newSystemId || ctx.systemId || null;

  return AuditLog.create(
    {
      userId,
      candidateId,
      systemId,
      action: payload.action,
      entityType: payload.entityType || null,
      entityId: payload.entityId || null,
      details,
      ipAddress: payload.ip || ctx.ip || null,
      userAgent: String(payload.userAgent || ctx.userAgent || '').slice(0, 255) || null
    },
    options.transaction ? { transaction: options.transaction } : undefined
  );
}

function requestPath(request) {
  return (request.routeOptions?.url || request.url || '').split('?')[0];
}

function shouldSkipAdminAudit(url) {
  return SKIP_ADMIN_AUDIT_PREFIXES.some((prefix) => url === prefix || url.startsWith(`${prefix}/`));
}

async function recordAdminRequest(request, reply) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    return;
  }
  if (reply.statusCode >= 400) {
    return;
  }
  const url = requestPath(request);
  if (!url.startsWith('/admin') || shouldSkipAdminAudit(url)) {
    return;
  }

  const key = `${request.method} ${url}`;
  const action = ADMIN_ROUTE_ACTIONS[key] || `admin.${request.method.toLowerCase()}`;
  const params = request.params || {};
  const candidateId = url.includes('/candidates') ? params.id || null : null;
  const systemId = url.includes('/systems') ? params.id || null : null;

  await recordAudit({
    action,
    actor: request.user || null,
    candidateId,
    systemId,
    entityType: 'Admin',
    entityId: params.id || null,
    details: {
      method: request.method,
      path: url,
      params
    },
    ip: request.ip,
    userAgent: request.headers['user-agent']
  });
}

function dateRange(query) {
  const fromDate = emptyToNull(query.dateFrom);
  const toDate = emptyToNull(query.dateTo);
  const where = {};
  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) {
      where.createdAt[Op.gte] = new Date(`${fromDate}T00:00:00`);
    }
    if (toDate) {
      where.createdAt[Op.lte] = new Date(`${toDate}T23:59:59.999`);
    }
  }
  return where;
}

function serializeAudit(row) {
  const json = row.toJSON ? row.toJSON() : row;
  const details = json.details || {};
  const candidate = json.candidate
    ? {
        id: json.candidate.id,
        rollNumber: json.candidate.rollNumber,
        fullName: json.candidate.fullName
      }
    : details.rollNumber
      ? { id: json.candidateId || details.candidateId || null, rollNumber: details.rollNumber, fullName: details.fullName || null }
      : null;
  const user = json.user
    ? { id: json.user.id, fullName: json.user.fullName, email: json.user.email }
    : null;
  const system = json.system
    ? { id: json.system.id, systemCode: json.system.systemCode, name: json.system.name }
    : details.systemCode
      ? { id: json.systemId, systemCode: details.systemCode, name: details.systemName || null }
      : null;

  return {
    id: json.id,
    date: json.createdAt,
    timestamp: json.createdAt,
    action: json.action,
    actionLabel: actionLabel(json.action),
    user: user ? user.fullName : candidate?.fullName || candidate?.rollNumber || 'System',
    userRecord: user,
    candidate,
    candidateLabel: candidate ? `${candidate.rollNumber}${candidate.fullName ? ` — ${candidate.fullName}` : ''}` : '',
    ip: json.ipAddress || '',
    system: system?.systemCode || '',
    systemRecord: system,
    entityType: json.entityType,
    entityId: json.entityId,
    details,
    createdAt: json.createdAt
  };
}

async function getOptions() {
  const actions = Object.entries(ACTION_LABELS)
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return { actions };
}

async function listAuditLogs(query = {}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100);
  const search = emptyToNull(query.search);
  const action = emptyToNull(query.action);
  const where = {
    ...dateRange(query)
  };

  if (action) {
    where.action = action;
  }
  if (emptyToNull(query.candidateId)) {
    where.candidateId = query.candidateId;
  }
  if (emptyToNull(query.userId)) {
    where.userId = query.userId;
  }

  const candidateInclude = {
    model: Candidate,
    as: 'candidate',
    attributes: ['id', 'rollNumber', 'fullName'],
    required: false
  };
  const userInclude = {
    model: User,
    as: 'user',
    attributes: ['id', 'fullName', 'email'],
    required: false
  };

  if (search) {
    where[Op.or] = [
      { action: { [Op.iLike]: `%${search}%` } },
      { ipAddress: { [Op.iLike]: `%${search}%` } },
      { '$user.full_name$': { [Op.iLike]: `%${search}%` } },
      { '$user.email$': { [Op.iLike]: `%${search}%` } },
      { '$candidate.roll_number$': { [Op.iLike]: `%${search}%` } },
      { '$candidate.full_name$': { [Op.iLike]: `%${search}%` } },
      { '$system.system_code$': { [Op.iLike]: `%${search}%` } }
    ];
  }

  const { rows, count } = await AuditLog.findAndCountAll({
    where,
    include: [
      userInclude,
      candidateInclude,
      {
        model: System,
        as: 'system',
        attributes: ['id', 'systemCode', 'name'],
        required: false
      }
    ],
    order: [['createdAt', 'DESC']],
    limit: pageSize,
    offset: (page - 1) * pageSize,
    distinct: true,
    subQuery: false
  });

  return {
    data: rows.map(serializeAudit),
    total: count,
    page,
    pageSize
  };
}

module.exports = {
  ACTION_LABELS,
  actionLabel,
  runWithAuditContext,
  enrichAuditContext,
  getAuditContext,
  recordAudit,
  recordAdminRequest,
  getOptions,
  listAuditLogs
};
