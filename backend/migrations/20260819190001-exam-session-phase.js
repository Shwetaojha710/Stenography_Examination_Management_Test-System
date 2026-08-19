'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('exam_sessions', 'current_phase', {
      type: Sequelize.STRING(30),
      allowNull: true
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('exam_sessions', 'current_phase');
  }
};
