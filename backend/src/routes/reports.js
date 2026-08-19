'use strict';

const { getOptions, listReport, exportReport } = require('../services/report-admin.service');

function actorOf(request) {
  return request.user || {};
}

async function reportAdminRoutes(fastify) {
  fastify.get(
    '/admin/reports/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/reports/:type/export',
    { onRequest: [fastify.requireAdmin] },
    async (request, reply) => {
      const file = await exportReport(request.params.type, request.query || {}, actorOf(request), {
        ip: request.ip,
        userAgent: request.headers['user-agent']
      });
      reply.header('Content-Disposition', `attachment; filename="${file.filename}"`);
      return reply.type(file.contentType).send(file.body);
    }
  );

  fastify.get(
    '/admin/reports/:type',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listReport(request.params.type, request.query || {})
  );
}

module.exports = reportAdminRoutes;
