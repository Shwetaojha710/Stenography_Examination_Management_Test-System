'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('exams', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        allowNull: false,
        primaryKey: true
      },
      title: {
        type: Sequelize.STRING(200),
        allowNull: false
      },
      code: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },
      language: {
        type: Sequelize.STRING(50),
        allowNull: false,
        defaultValue: 'English'
      },
      exam_date: {
        type: Sequelize.DATEONLY,
        allowNull: true
      },
      dictation_duration_minutes: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 10
      },
      transcription_duration_minutes: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 50
      },
      status: {
        type: Sequelize.ENUM('draft', 'scheduled', 'active', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'draft'
      },
      instructions: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('exams');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_exams_status";');
  }
};
