'use strict';

const bcrypt = require('bcryptjs');

const CANDIDATES = [
  { roll: 'STENO001', pin: '101001' },
  { roll: 'STENO002', pin: '101002' },
  { roll: 'STENO003', pin: '101003' },
  { roll: 'STENO004', pin: '101004' },
  { roll: 'STENO005', pin: '101005' }
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const passwordHash = bcrypt.hashSync('Candidate@123', 10);

    for (const candidate of CANDIDATES) {
      await queryInterface.bulkUpdate(
        'candidates',
        {
          password_hash: passwordHash,
          pin_hash: bcrypt.hashSync(candidate.pin, 10),
          updated_at: now
        },
        { roll_number: candidate.roll }
      );
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkUpdate(
      'candidates',
      { password_hash: null, pin_hash: null },
      { roll_number: CANDIDATES.map((item) => item.roll) }
    );
  }
};
