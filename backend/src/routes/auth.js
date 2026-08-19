'use strict';

const { loginAdmin, loginCandidate, getAdminProfile, getCandidateProfile } = require('../services/auth.service');

async function authRoutes(fastify) {
  fastify.post(
    '/admin/login',
    {
      schema: {
        body: {
          type: 'object',
          required: ['email', 'password'],
          additionalProperties: false,
          properties: {
            email: { type: 'string', minLength: 3 },
            password: { type: 'string', minLength: 1 }
          }
        }
      }
    },
    async (request, reply) => {
      const result = await loginAdmin(fastify, request.body);
      return reply.send(result);
    }
  );

  fastify.post(
    '/candidate/login',
    {
      schema: {
        body: {
          type: 'object',
          required: ['rollNumber', 'password', 'pin'],
          additionalProperties: false,
          properties: {
            rollNumber: { type: 'string', minLength: 1 },
            password: { type: 'string', minLength: 1 },
            pin: { type: 'string', minLength: 1 }
          }
        }
      }
    },
    async (request, reply) => {
      const result = await loginCandidate(fastify, request.body);
      return reply.send(result);
    }
  );

  fastify.get(
    '/admin/me',
    { onRequest: [fastify.requireAdmin] },
    async (request) => {
      return getAdminProfile(request.user.sub || request.user.id);
    }
  );

  fastify.get(
    '/candidate/me',
    { onRequest: [fastify.requireCandidate] },
    async (request) => {
      return getCandidateProfile(request.user.sub || request.user.id);
    }
  );
}

module.exports = authRoutes;
