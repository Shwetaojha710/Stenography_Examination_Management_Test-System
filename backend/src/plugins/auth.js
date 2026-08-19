'use strict';

const fp = require('fastify-plugin');

async function authPlugin(fastify) {
  fastify.decorate('authenticate', async function authenticate(request, reply) {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ message: 'Unauthorized' });
    }
  });

  fastify.decorate('requireAdmin', async function requireAdmin(request, reply) {
    await fastify.authenticate(request, reply);
    if (reply.sent) {
      return;
    }

    if (request.user?.role !== 'admin') {
      return reply.code(403).send({ message: 'Admin access required' });
    }
  });

  fastify.decorate('requireCandidate', async function requireCandidate(request, reply) {
    await fastify.authenticate(request, reply);
    if (reply.sent) {
      return;
    }

    if (request.user?.role !== 'candidate') {
      return reply.code(403).send({ message: 'Candidate access required' });
    }
  });
}

module.exports = fp(authPlugin, {
  name: 'auth-guards'
});
