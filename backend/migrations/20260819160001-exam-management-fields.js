'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('exams', 'typing_font', {
      type: Sequelize.STRING(80),
      allowNull: false,
      defaultValue: 'Times New Roman'
    });
    await queryInterface.addColumn('exams', 'dictation_speed_wpm', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 80
    });
    await queryInterface.addColumn('exams', 'review_duration_minutes', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 2
    });
    await queryInterface.addColumn('exams', 'is_active', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE exams ALTER COLUMN dictation_duration_minutes SET DEFAULT 5;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE exams ALTER COLUMN transcription_duration_minutes SET DEFAULT 40;
    `);
    await queryInterface.sequelize.query(`
      UPDATE exams
      SET is_active = CASE WHEN status = 'cancelled' THEN false ELSE true END
      WHERE is_active IS DISTINCT FROM (status <> 'cancelled');
    `);
    await queryInterface.sequelize.query(`
      UPDATE exams
      SET dictation_duration_minutes = 5,
          transcription_duration_minutes = 40
      WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE exams ALTER COLUMN dictation_duration_minutes SET DEFAULT 10;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE exams ALTER COLUMN transcription_duration_minutes SET DEFAULT 50;
    `);
    await queryInterface.removeColumn('exams', 'is_active');
    await queryInterface.removeColumn('exams', 'review_duration_minutes');
    await queryInterface.removeColumn('exams', 'dictation_speed_wpm');
    await queryInterface.removeColumn('exams', 'typing_font');
  }
};
