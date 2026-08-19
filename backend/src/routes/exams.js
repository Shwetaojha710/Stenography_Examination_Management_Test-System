'use strict';

const {
  listExams,
  getExam,
  createExam,
  updateExam,
  setExamActive,
  getOptions
} = require('../services/exam-admin.service');

const examBody = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    title: { type: 'string' },
    code: { type: 'string' },
    examDate: { type: ['string', 'null'] },
    language: { type: 'string' },
    typingFont: { type: 'string' },
    dictationSpeedWpm: { type: 'integer' },
    dictationDurationMinutes: { type: 'integer' },
    transcriptionDurationMinutes: { type: 'integer' },
    reviewDurationMinutes: { type: 'integer' },
    status: { type: 'string', enum: ['active', 'inactive'] },
    isActive: { type: 'boolean' }
  }
};

async function examAdminRoutes(fastify) {
  fastify.get(
    '/admin/exams/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/exams',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listExams(request.query)
  );

  fastify.post(
    '/admin/exams',
    {
      onRequest: [fastify.requireAdmin],
      schema: { body: { ...examBody, required: ['name'] } }
    },
    async (request, reply) => reply.code(201).send(await createExam(request.body))
  );

  fastify.get(
    '/admin/exams/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request) => getExam(request.params.id)
  );

  fastify.put(
    '/admin/exams/:id',
    { onRequest: [fastify.requireAdmin], schema: { body: examBody } },
    async (request) => updateExam(request.params.id, request.body)
  );

  fastify.patch(
    '/admin/exams/:id/activate',
    { onRequest: [fastify.requireAdmin] },
    async (request) => setExamActive(request.params.id, true)
  );

  fastify.patch(
    '/admin/exams/:id/deactivate',
    { onRequest: [fastify.requireAdmin] },
    async (request) => setExamActive(request.params.id, false)
  );
}

module.exports = examAdminRoutes;
