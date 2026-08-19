'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('audit_logs', 'candidate_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'candidates',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });
    await queryInterface.addColumn('audit_logs', 'system_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'systems',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });
    await queryInterface.addIndex('audit_logs', ['candidate_id']);
    await queryInterface.addIndex('audit_logs', ['system_id']);
    await queryInterface.addIndex('audit_logs', ['action']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('audit_logs', ['action']);
    await queryInterface.removeIndex('audit_logs', ['system_id']);
    await queryInterface.removeIndex('audit_logs', ['candidate_id']);
    await queryInterface.removeColumn('audit_logs', 'system_id');
    await queryInterface.removeColumn('audit_logs', 'candidate_id');
  }
};
