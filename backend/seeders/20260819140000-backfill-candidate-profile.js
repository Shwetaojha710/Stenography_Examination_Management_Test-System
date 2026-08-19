'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const [candidates] = await queryInterface.sequelize.query(
      `SELECT id, roll_number FROM candidates ORDER BY roll_number;`
    );

    for (let index = 0; index < candidates.length; index += 1) {
      const candidate = candidates[index];
      await queryInterface.bulkUpdate(
        'candidates',
        {
          registration_number: `REG-${candidate.roll_number}`,
          father_name: 'Not specified',
          language: 'English',
          typing_font: 'Times New Roman',
          seat_number: String(index + 1).padStart(2, '0'),
          status: 'active',
          updated_at: now
        },
        { id: candidate.id }
      );
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkUpdate(
      'candidates',
      {
        registration_number: null,
        father_name: null,
        language: null,
        typing_font: null,
        seat_number: null
      },
      {}
    );
  }
};
