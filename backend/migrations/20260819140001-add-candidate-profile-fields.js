'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('candidates', 'registration_number', {
      type: Sequelize.STRING(50),
      allowNull: true,
      unique: true
    });
    await queryInterface.addColumn('candidates', 'father_name', {
      type: Sequelize.STRING(150),
      allowNull: true
    });
    await queryInterface.addColumn('candidates', 'photo_path', {
      type: Sequelize.STRING(255),
      allowNull: true
    });
    await queryInterface.addColumn('candidates', 'language', {
      type: Sequelize.STRING(50),
      allowNull: true
    });
    await queryInterface.addColumn('candidates', 'typing_font', {
      type: Sequelize.STRING(80),
      allowNull: true
    });
    await queryInterface.addColumn('candidates', 'lab_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'labs',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    });
    await queryInterface.addColumn('candidates', 'seat_number', {
      type: Sequelize.STRING(20),
      allowNull: true
    });
    await queryInterface.addColumn('candidates', 'status', {
      type: Sequelize.ENUM('active', 'inactive'),
      allowNull: false,
      defaultValue: 'active'
    });

    await queryInterface.addIndex('candidates', ['lab_id']);
    await queryInterface.addIndex('candidates', ['status']);
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS candidates_lab_id_seat_number_unique
      ON candidates (lab_id, seat_number)
      WHERE lab_id IS NOT NULL AND seat_number IS NOT NULL AND seat_number <> '';
    `);

    await queryInterface.sequelize.query(`
      UPDATE candidates AS c
      SET lab_id = b.lab_id
      FROM batches AS b
      WHERE c.batch_id = b.id AND c.lab_id IS NULL;
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'DROP INDEX IF EXISTS candidates_lab_id_seat_number_unique;'
    );
    await queryInterface.removeIndex('candidates', ['status']);
    await queryInterface.removeIndex('candidates', ['lab_id']);
    await queryInterface.removeColumn('candidates', 'status');
    await queryInterface.removeColumn('candidates', 'seat_number');
    await queryInterface.removeColumn('candidates', 'lab_id');
    await queryInterface.removeColumn('candidates', 'typing_font');
    await queryInterface.removeColumn('candidates', 'language');
    await queryInterface.removeColumn('candidates', 'photo_path');
    await queryInterface.removeColumn('candidates', 'father_name');
    await queryInterface.removeColumn('candidates', 'registration_number');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_candidates_status";');
  }
};
