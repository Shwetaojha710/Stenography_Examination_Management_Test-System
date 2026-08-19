'use strict';

const { listMonitoring } = require('../services/monitoring.service');

async function monitoringRoutes(fastify) {
  fastify.get(
    '/admin/monitoring',
    { onRequest: [fastify.requireAdmin] },
    async (request) =>
      listMonitoring({
        examId: request.query.examId,
        batchId: request.query.batchId,
        labId: request.query.labId,
        status: request.query.status,
        search: request.query.search
      })
  );
}

module.exports = monitoringRoutes;
