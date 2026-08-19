'use strict';

const fp = require('fastify-plugin');
const { runWithAuditContext, enrichAuditContext, recordAdminRequest } = require('../services/audit.service');

async function auditPlugin(fastify) {
  fastify.addHook('onRequest', (request, _reply, done) => {
    runWithAuditContext(
      {
        ip: request.ip,
        userAgent: request.headers['user-agent']
      },
      done
    );
  });

  fastify.addHook('preHandler', async (request) => {
    enrichAuditContext({
      actor: request.user || null,
      ip: request.ip,
      userAgent: request.headers['user-agent']
    });
  });

  fastify.addHook('onResponse', async (request, reply) => {
    try {
      await recordAdminRequest(request, reply);
    } catch (error) {
      request.log.warn({ err: error }, 'Failed to record admin audit log');
    }
  });
}

module.exports = fp(auditPlugin, {
  name: 'audit-context'
});
