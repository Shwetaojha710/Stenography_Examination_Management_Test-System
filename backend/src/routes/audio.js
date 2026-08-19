'use strict';

const {
  listAudio,
  getAudio,
  createAudio,
  replaceAudio,
  assignAudio,
  deleteAudio,
  getOptions
} = require('../services/audio-admin.service');

async function audioAdminRoutes(fastify) {
  fastify.get(
    '/admin/audio/options',
    { onRequest: [fastify.requireAdmin] },
    async () => getOptions()
  );

  fastify.get(
    '/admin/audio',
    { onRequest: [fastify.requireAdmin] },
    async (request) => listAudio(request.query)
  );

  fastify.post(
    '/admin/audio',
    { onRequest: [fastify.requireAdmin] },
    async (request, reply) => {
      const file = await request.file();
      return reply.code(201).send(await createAudio(file, file?.fields || {}));
    }
  );

  fastify.get(
    '/admin/audio/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request) => getAudio(request.params.id)
  );

  fastify.put(
    '/admin/audio/:id/file',
    { onRequest: [fastify.requireAdmin] },
    async (request) => {
      const file = await request.file();
      return replaceAudio(request.params.id, file);
    }
  );

  fastify.put(
    '/admin/audio/:id',
    {
      onRequest: [fastify.requireAdmin],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            examId: { type: ['string', 'null'] },
            audioType: { type: 'string' }
          }
        }
      }
    },
    async (request) => assignAudio(request.params.id, request.body)
  );

  fastify.delete(
    '/admin/audio/:id',
    { onRequest: [fastify.requireAdmin] },
    async (request, reply) => {
      await deleteAudio(request.params.id);
      return reply.code(204).send();
    }
  );
}

module.exports = audioAdminRoutes;
