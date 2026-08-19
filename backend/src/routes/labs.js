'use strict';

const { listLabs, getLab, createLab, updateLab } = require('../services/lab-admin.service');

const labBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    code: { type: 'string' },
    location: { type: ['string', 'null'] },
    capacity: { type: 'integer' },
    isActive: { type: 'boolean' }
  }
};

async function labAdminRoutes(fastify) {
  fastify.get(
    '/admin/labs',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listLabs(request.query)
  );

  fastify.post(
    '/admin/labs',
    {
      onRequest: [fastify.requireAdmin],
      schema: { body: { ...labBody, required: ['name'] } }
    },
    async (request, reply) => reply.code(201).send(await createLab(request.body))
  );

  fastify.get(
    '/admin/labs/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request) => getLab(request.params.id)
  );

  fastify.put(
    '/admin/labs/:id',
    { onRequest: [fastify.requireAdmin], schema: { body: labBody } },
    async (request) => updateLab(request.params.id, request.body)
  );
}

module.exports = labAdminRoutes;
