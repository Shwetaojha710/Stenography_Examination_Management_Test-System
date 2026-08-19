'use strict';

require('dotenv').config();

const { sequelize } = require('../models');
const { buildApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

async function start() {
  await sequelize.authenticate();
  const app = await buildApp();

  try {
    await app.listen({ port: PORT, host: HOST });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

start();
