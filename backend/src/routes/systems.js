'use strict';

const {
  listSystems,
  getSystem,
  createSystem,
  updateSystem,
  getOptions
} = require('../services/system-admin.service');

const systemBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    labId: { type: 'string' },
    name: { type: 'string' },
    systemNumber: { type: 'string' },
    systemCode: { type: 'string' },
    seatNumber: { type: ['string', 'null'] },
    ipAddress: { type: ['string', 'null'] },
    status: { type: 'string' }
  }
};

async function systemAdminRoutes(fastify) {
  fastify.get(
    '/admin/systems/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/systems',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listSystems(request.query)
  );

  fastify.post(
    '/admin/systems',
    {
      onRequest: [fastify.requireAdmin],
      schema: { body: { ...systemBody, required: ['labId', 'systemNumber'] } }
    },
    async (request, reply) => reply.code(201).send(await createSystem(request.body))
  );

  fastify.get(
    '/admin/systems/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request) => getSystem(request.params.id)
  );

  fastify.put(
    '/admin/systems/:id',
    { onRequest: [fastify.requireAdmin], schema: { body: systemBody } },
    async (request) => updateSystem(request.params.id, request.body)
  );
}

module.exports = systemAdminRoutes;
