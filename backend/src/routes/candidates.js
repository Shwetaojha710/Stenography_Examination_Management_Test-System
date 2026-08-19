'use strict';

const {
  listCandidates,
  getCandidate,
  createCandidate,
  updateCandidate,
  deactivateCandidate,
  uploadCandidatePhoto,
  getOptions
} = require('../services/candidate-admin.service');

const candidateBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    rollNumber: { type: 'string' },
    registrationNumber: { type: 'string' },
    fullName: { type: 'string' },
    fatherName: { type: ['string', 'null'] },
    dateOfBirth: { type: ['string', 'null'] },
    language: { type: ['string', 'null'] },
    typingFont: { type: ['string', 'null'] },
    batchId: { type: ['string', 'null'] },
    labId: { type: ['string', 'null'] },
    seatNumber: { type: ['string', 'null'] },
    status: { type: 'string', enum: ['active', 'inactive'] }
  }
};

async function candidateAdminRoutes(fastify) {
  fastify.get(
    '/admin/candidates/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/candidates',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listCandidates(request.query)
  );

  fastify.post(
    '/admin/candidates',
    {
      onRequest: [fastify.requireAdmin],
      schema: {
        body: {
          ...candidateBody,
          required: ['rollNumber', 'registrationNumber', 'fullName']
        }
      }
    },
    async (request, reply) => {
      const candidate = await createCandidate(request.body);
      return reply.code(201).send(candidate);
    }
  );

  fastify.get(
    '/admin/candidates/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request) => getCandidate(request.params.id)
  );

  fastify.put(
    '/admin/candidates/:id',
    {
      onRequest: [fastify.requireAdmin],
      schema: { body: candidateBody }
    },
    async (request) => updateCandidate(request.params.id, request.body)
  );

  fastify.patch(
    '/admin/candidates/:id/deactivate',
    { onRequest: [fastify.requireAdmin] },
    async (request) => deactivateCandidate(request.params.id)
  );

  fastify.post(
    '/admin/candidates/:id/photo',
    { onRequest: [fastify.requireAdmin] },
    async (request) => {
      const file = await request.file();
      return uploadCandidatePhoto(request.params.id, file);
    }
  );
}

module.exports = candidateAdminRoutes;
