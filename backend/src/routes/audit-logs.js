'use strict';

const { getOptions, listAuditLogs } = require('../services/audit.service');

async function auditLogRoutes(fastify) {
  fastify.get(
    '/admin/audit-logs/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/audit-logs',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listAuditLogs(request.query || {})
  );
}

module.exports = auditLogRoutes;
