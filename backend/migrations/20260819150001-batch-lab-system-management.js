'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('batches', 'exam_date', {
      type: Sequelize.DATEONLY,
      allowNull: true
    });
    await queryInterface.addColumn('batches', 'max_candidates', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 30
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE batches ALTER COLUMN lab_id DROP NOT NULL;
    `);
    await queryInterface.sequelize.query(`
      ALTER TYPE "enum_batches_status" ADD VALUE IF NOT EXISTS 'closed';
    `);
    await queryInterface.sequelize.query(`
      UPDATE batches
      SET exam_date = scheduled_start_at::date
      WHERE exam_date IS NULL AND scheduled_start_at IS NOT NULL;
    `);

    await queryInterface.addColumn('systems', 'seat_number', {
      type: Sequelize.STRING(20),
      allowNull: true
    });
    await queryInterface.sequelize.query(`
      ALTER TABLE systems ALTER COLUMN status DROP DEFAULT;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE systems
      ALTER COLUMN status TYPE VARCHAR(20)
      USING (
        CASE status::text
          WHEN 'available' THEN 'AVAILABLE'
          WHEN 'assigned' THEN 'ALLOCATED'
          WHEN 'maintenance' THEN 'MAINTENANCE'
          WHEN 'offline' THEN 'FAILED'
          ELSE upper(status::text)
        END
      );
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE systems ALTER COLUMN status SET DEFAULT 'AVAILABLE';
    `);
    await queryInterface.sequelize.query(`
      DROP TYPE IF EXISTS "enum_systems_status";
    `);
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS systems_lab_id_seat_number_unique
      ON systems (lab_id, seat_number)
      WHERE seat_number IS NOT NULL AND seat_number <> '';
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(
      'DROP INDEX IF EXISTS systems_lab_id_seat_number_unique;'
    );
    await queryInterface.sequelize.query(`
      CREATE TYPE "enum_systems_status" AS ENUM ('available', 'assigned', 'maintenance', 'offline');
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE systems ALTER COLUMN status DROP DEFAULT;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE systems
      ALTER COLUMN status TYPE "enum_systems_status"
      USING (
        CASE status
          WHEN 'AVAILABLE' THEN 'available'::enum_systems_status
          WHEN 'ALLOCATED' THEN 'assigned'::enum_systems_status
          WHEN 'MAINTENANCE' THEN 'maintenance'::enum_systems_status
          WHEN 'FAILED' THEN 'offline'::enum_systems_status
          ELSE 'available'::enum_systems_status
        END
      );
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE systems ALTER COLUMN status SET DEFAULT 'available';
    `);
    await queryInterface.removeColumn('systems', 'seat_number');
    await queryInterface.removeColumn('batches', 'max_candidates');
    await queryInterface.removeColumn('batches', 'exam_date');
  }
};
