'use strict';

const {
  getOptions,
  listIncidents,
  getIncident,
  reportIncident,
  replaceSystem,
  restoreSession,
  closeIncident
} = require('../services/incident-admin.service');

const incidentBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    candidateId: { type: 'string' },
    issueType: { type: 'string' },
    remarks: { type: ['string', 'null'] },
    newSystemId: { type: ['string', 'null'] }
  }
};

function actorOf(request) {
  return request.user || {};
}

async function incidentAdminRoutes(fastify) {
  fastify.get(
    '/admin/incidents/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/incidents',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listIncidents(request.query)
  );

  fastify.post(
    '/admin/incidents',
    {
      onRequest: [fastify.requireAdmin],
      schema: {
        body: {
          ...incidentBody,
          required: ['candidateId', 'issueType']
        }
      }
    },
    async (request, reply) => reply.code(201).send(await reportIncident(request.body, actorOf(request)))
  );

  fastify.get(
    '/admin/incidents/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request) => getIncident(request.params.id)
  );

  fastify.post(
    '/admin/incidents/:id/replace',
    {
      onRequest: [fastify.requireAdmin],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['newSystemId'],
          properties: {
            newSystemId: { type: 'string' },
            remarks: { type: ['string', 'null'] }
          }
        }
      }
    },
    async (request) => replaceSystem(request.params.id, request.body || {}, actorOf(request))
  );

  fastify.post(
    '/admin/incidents/:id/restore',
    {
      onRequest: [fastify.requireAdmin],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            remarks: { type: ['string', 'null'] }
          }
        }
      }
    },
    async (request) => restoreSession(request.params.id, request.body || {}, actorOf(request))
  );

  fastify.post(
    '/admin/incidents/:id/close',
    {
      onRequest: [fastify.requireAdmin],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            remarks: { type: ['string', 'null'] }
          }
        }
      }
    },
    async (request) => closeIncident(request.params.id, request.body || {}, actorOf(request))
  );
}

module.exports = incidentAdminRoutes;
