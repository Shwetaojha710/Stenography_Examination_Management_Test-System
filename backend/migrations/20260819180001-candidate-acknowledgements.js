'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('candidate_acknowledgements', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        allowNull: false,
        primaryKey: true
      },
      candidate_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'candidates',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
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
      acknowledgement_type: {
        type: Sequelize.STRING(30),
        allowNull: false
      },
      confirmed_at: {
        type: Sequelize.DATE,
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

    await queryInterface.addIndex('candidate_acknowledgements', ['candidate_id', 'acknowledgement_type'], {
      unique: true,
      name: 'candidate_acknowledgements_candidate_type_unique'
    });

    const instructions = [
      'Verify your photograph and personal details before you proceed.',
      'Dictation audio will play only on the allocated examination system.',
      'Do not refresh, close, or switch away from the examination window during the test.',
      'Use only the assigned language and typing font.',
      'Mobile phones, notes, and other electronic devices are not allowed.',
      'Any malpractice will lead to cancellation of the candidature.',
      'After dictation, complete transcription and review within the allotted time.',
      'Your answers are submitted only after the review step is completed.'
    ].join('\n');

    await queryInterface.sequelize.query(
      `UPDATE exams
       SET instructions = :instructions
       WHERE instructions IS NULL
          OR instructions = 'Placeholder examination. Dictation and transcription logic will be added later.';`,
      { replacements: { instructions } }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('candidate_acknowledgements');
  }
};
