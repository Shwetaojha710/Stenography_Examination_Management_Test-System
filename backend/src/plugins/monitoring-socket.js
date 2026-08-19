'use strict';

const fp = require('fastify-plugin');
const { Server } = require('socket.io');
const { attachIo } = require('../services/monitoring-hub');

async function monitoringSocketPlugin(fastify) {
  const io = new Server(fastify.server, {
    cors: {
      origin: true,
      credentials: true
    },
    path: '/socket.io'
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      return next(new Error('Unauthorized'));
    }
    try {
      const user = await fastify.jwt.verify(token);
      if (user?.role !== 'admin') {
        return next(new Error('Admin access required'));
      }
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('monitoring');
  });

  attachIo(io);
  fastify.decorate('io', io);
  fastify.addHook('onClose', async () => {
    io.close();
  });
}

module.exports = fp(monitoringSocketPlugin, {
  name: 'monitoring-socket'
});
