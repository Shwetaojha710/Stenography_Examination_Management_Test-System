'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('batches', {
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
      lab_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'labs',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      name: {
        type: Sequelize.STRING(120),
        allowNull: false
      },
      code: {
        type: Sequelize.STRING(50),
        allowNull: false,
        unique: true
      },
      scheduled_start_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      scheduled_end_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('upcoming', 'in_progress', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'upcoming'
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

    await queryInterface.addIndex('batches', ['exam_id']);
    await queryInterface.addIndex('batches', ['lab_id']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('batches');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_batches_status";');
  }
};
