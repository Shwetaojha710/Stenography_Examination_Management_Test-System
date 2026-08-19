'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('systems', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        allowNull: false,
        primaryKey: true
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
      system_code: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      ip_address: {
        type: Sequelize.STRING(45),
        allowNull: true
      },
      mac_address: {
        type: Sequelize.STRING(32),
        allowNull: true
      },
      status: {
        type: Sequelize.ENUM('available', 'assigned', 'maintenance', 'offline'),
        allowNull: false,
        defaultValue: 'available'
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

    await queryInterface.addIndex('systems', ['lab_id', 'system_code'], {
      unique: true,
      name: 'systems_lab_id_system_code_unique'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('systems');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_systems_status";');
  }
};
