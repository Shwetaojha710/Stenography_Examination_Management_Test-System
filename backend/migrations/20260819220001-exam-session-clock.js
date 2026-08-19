'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('exam_sessions', 'exam_start_time', {
      type: Sequelize.DATE,
      allowNull: true
    });
    await queryInterface.addColumn('exam_sessions', 'exam_end_time', {
      type: Sequelize.DATE,
      allowNull: true
    });
    await queryInterface.addColumn('exam_sessions', 'exam_status', {
      type: Sequelize.STRING(30),
      allowNull: true
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('exam_sessions', 'exam_status');
    await queryInterface.removeColumn('exam_sessions', 'exam_end_time');
    await queryInterface.removeColumn('exam_sessions', 'exam_start_time');
  }
};
