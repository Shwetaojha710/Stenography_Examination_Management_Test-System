'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('exam_sessions', 'transcription_started_at', {
      type: Sequelize.DATE,
      allowNull: true
    });
    await queryInterface.addColumn('exam_sessions', 'transcription_ended_at', {
      type: Sequelize.DATE,
      allowNull: true
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('exam_sessions', 'transcription_ended_at');
    await queryInterface.removeColumn('exam_sessions', 'transcription_started_at');
  }
};
