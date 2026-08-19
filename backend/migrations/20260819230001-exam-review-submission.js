'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('exam_sessions', 'review_started_at', {
      type: Sequelize.DATE,
      allowNull: true
    });
    await queryInterface.addColumn('exam_sessions', 'review_end_time', {
      type: Sequelize.DATE,
      allowNull: true
    });
    await queryInterface.addColumn('exam_sessions', 'review_ended_at', {
      type: Sequelize.DATE,
      allowNull: true
    });
    await queryInterface.addColumn('submissions', 'submission_type', {
      type: Sequelize.STRING(30),
      allowNull: true
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('submissions', 'submission_type');
    await queryInterface.removeColumn('exam_sessions', 'review_ended_at');
    await queryInterface.removeColumn('exam_sessions', 'review_end_time');
    await queryInterface.removeColumn('exam_sessions', 'review_started_at');
  }
};
