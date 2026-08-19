'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('technical_incidents', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        allowNull: false,
        primaryKey: true
      },
      candidate_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'candidates', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      exam_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'exams', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      exam_session_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'exam_sessions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      current_system_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'systems', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      new_system_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'systems', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      issue_type: {
        type: Sequelize.STRING(40),
        allowNull: false
      },
      remarks: {
        type: Sequelize.TEXT,
        allowNull: true
      },
      status: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'OPEN'
      },
      reported_at: {
        type: Sequelize.DATE,
        allowNull: false
      },
      restored_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      staff_user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      snapshot: {
        type: Sequelize.JSONB,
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

    await queryInterface.addIndex('technical_incidents', ['candidate_id']);
    await queryInterface.addIndex('technical_incidents', ['status']);
    await queryInterface.addIndex('technical_incidents', ['reported_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('technical_incidents');
  }
};
