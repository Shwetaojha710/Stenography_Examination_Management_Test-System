require('dotenv').config();

const base = {
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'stenography_exam',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  dialect: process.env.DB_DIALECT || 'postgres',
  seederStorage: 'sequelize',
  define: {
    underscored: true,
    timestamps: true
  }
};

module.exports = {
  development: {
    ...base,
    logging: console.log
  },
  test: {
    ...base,
    database: process.env.DB_NAME_TEST || 'stenography_exam_test',
    logging: false
  },
  production: {
    ...base,
    logging: false
  }
};
