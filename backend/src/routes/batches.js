'use strict';

const {
  listBatches,
  getBatch,
  createBatch,
  updateBatch,
  closeBatch,
  assignCandidates,
  getOptions
} = require('../services/batch-admin.service');

const batchBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    examId: { type: 'string' },
    labId: { type: ['string', 'null'] },
    examDate: { type: ['string', 'null'] },
    startTime: { type: ['string', 'null'] },
    endTime: { type: ['string', 'null'] },
    maxCandidates: { type: 'integer' },
    status: { type: 'string' },
    code: { type: 'string' }
  }
};

async function batchAdminRoutes(fastify) {
  fastify.get(
    '/admin/batches/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/batches',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listBatches(request.query)
  );

  fastify.post(
    '/admin/batches',
    {
      onRequest: [fastify.requireAdmin],
      schema: { body: { ...batchBody, required: ['name', 'examId'] } }
    },
    async (request, reply) => reply.code(201).send(await createBatch(request.body))
  );

  fastify.get(
    '/admin/batches/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request) => getBatch(request.params.id)
  );

  fastify.put(
    '/admin/batches/:id',
    { onRequest: [fastify.requireAdmin], schema: { body: batchBody } },
    async (request) => updateBatch(request.params.id, request.body)
  );

  fastify.patch(
    '/admin/batches/:id/close',
    { onRequest: [fastify.requireAdmin] },
    async (request) => closeBatch(request.params.id)
  );

  fastify.put(
    '/admin/batches/:id/candidates',
    {
      onRequest: [fastify.requireAdmin],
      schema: {
        body: {
          type: 'object',
          required: ['candidateIds'],
          properties: {
            candidateIds: { type: 'array', items: { type: 'string' } }
          }
        }
      }
    },
    async (request) => assignCandidates(request.params.id, request.body.candidateIds)
  );
}

module.exports = batchAdminRoutes;
