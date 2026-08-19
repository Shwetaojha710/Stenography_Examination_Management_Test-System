'use strict';

const path = require('path');
const Fastify = require('fastify');
const cors = require('@fastify/cors');
const jwt = require('@fastify/jwt');
const multipart = require('@fastify/multipart');
const staticFiles = require('@fastify/static');
const authPlugin = require('./plugins/auth');
const auditPlugin = require('./plugins/audit-context');
const authRoutes = require('./routes/auth');
const candidateAdminRoutes = require('./routes/candidates');
const batchAdminRoutes = require('./routes/batches');
const labAdminRoutes = require('./routes/labs');
const systemAdminRoutes = require('./routes/systems');
const examAdminRoutes = require('./routes/exams');
const audioAdminRoutes = require('./routes/audio');
const candidateOnboardingRoutes = require('./routes/candidate-onboarding');
const monitoringRoutes = require('./routes/monitoring');
const incidentAdminRoutes = require('./routes/incidents');
const reportAdminRoutes = require('./routes/reports');
const auditLogRoutes = require('./routes/audit-logs');
const monitoringSocketPlugin = require('./plugins/monitoring-socket');
const { HttpError } = require('./errors');

async function buildApp() {
  const app = Fastify({
    logger: true,
    bodyLimit: 51 * 1024 * 1024
  });

  await app.register(cors, {
    origin: true,
    credentials: true
  });

  await app.register(jwt, {
    secret: process.env.JWT_SECRET || 'change-this-dev-secret',
    sign: {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    }
  });

  await app.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024
    }
  });

  await app.register(staticFiles, {
    root: path.join(__dirname, '..', 'uploads'),
    prefix: '/uploads/'
  });

  await app.register(authPlugin);
  await app.register(auditPlugin);
  await app.register(authRoutes);
  await app.register(candidateAdminRoutes);
  await app.register(batchAdminRoutes);
  await app.register(labAdminRoutes);
  await app.register(systemAdminRoutes);
  await app.register(examAdminRoutes);
  await app.register(audioAdminRoutes);
  await app.register(candidateOnboardingRoutes);
  await app.register(monitoringRoutes);
  await app.register(incidentAdminRoutes);
  await app.register(reportAdminRoutes);
  await app.register(auditLogRoutes);
  await app.register(monitoringSocketPlugin);

  app.get('/health', async () => ({ status: 'ok' }));

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({ message: error.message });
    }

    if (error.name === 'SequelizeUniqueConstraintError') {
      return reply.code(409).send({ message: error.errors?.[0]?.message || 'A related record already exists' });
    }

    if (error.code === 'FST_REQ_FILE_TOO_LARGE' || error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return reply.code(400).send({ message: 'File is too large' });
    }

    if (error.validation) {
      return reply.code(400).send({ message: 'Invalid request' });
    }

    request.log.error(error);
    const statusCode = error.statusCode || 500;
    return reply.code(statusCode).send({
      message: statusCode < 500 ? error.message : 'Internal server error'
    });
  });

  return app;
}

module.exports = { buildApp };
