'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('exam_sessions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        allowNull: false,
        primaryKey: true
      },
      exam_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'exams',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      batch_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'batches',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      candidate_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'candidates',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      system_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'systems',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      exam_pin: {
        type: Sequelize.STRING(20),
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('pending', 'in_progress', 'submitted', 'expired', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending'
      },
      started_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      submitted_at: {
        type: Sequelize.DATE,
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

    await queryInterface.addIndex('exam_sessions', ['exam_id', 'candidate_id'], {
      unique: true,
      name: 'exam_sessions_exam_id_candidate_id_unique'
    });
    await queryInterface.addIndex('exam_sessions', ['batch_id']);
    await queryInterface.addIndex('exam_sessions', ['system_id']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('exam_sessions');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_exam_sessions_status";');
  }
};
