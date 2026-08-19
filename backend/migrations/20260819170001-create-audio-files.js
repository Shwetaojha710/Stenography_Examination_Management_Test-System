'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('audio_files', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        allowNull: false,
        primaryKey: true
      },
      exam_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'exams',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      audio_type: {
        type: Sequelize.STRING(20),
        allowNull: false
      },
      original_filename: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      stored_filename: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      file_path: {
        type: Sequelize.STRING(500),
        allowNull: false
      },
      mime_type: {
        type: Sequelize.STRING(100),
        allowNull: false
      },
      file_size_bytes: {
        type: Sequelize.INTEGER,
        allowNull: false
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

    await queryInterface.addIndex('audio_files', ['exam_id']);
    await queryInterface.addIndex('audio_files', ['audio_type']);
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS audio_files_exam_id_audio_type_unique
      ON audio_files (exam_id, audio_type)
      WHERE exam_id IS NOT NULL;
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('audio_files');
  }
};
