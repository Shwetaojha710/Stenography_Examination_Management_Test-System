'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const labId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

    await queryInterface.bulkInsert('systems', [
      {
        id: 'f1000001-0001-4001-8001-000000000001',
        lab_id: labId,
        name: 'System 01',
        system_code: 'SYS-01',
        seat_number: '01',
        ip_address: '10.0.1.11',
        status: 'AVAILABLE',
        created_at: now,
        updated_at: now
      },
      {
        id: 'f1000002-0002-4002-8002-000000000002',
        lab_id: labId,
        name: 'System 02',
        system_code: 'SYS-02',
        seat_number: '02',
        ip_address: '10.0.1.12',
        status: 'AVAILABLE',
        created_at: now,
        updated_at: now
      },
      {
        id: 'f1000003-0003-4003-8003-000000000003',
        lab_id: labId,
        name: 'System 03',
        system_code: 'SYS-03',
        seat_number: '03',
        ip_address: '10.0.1.13',
        status: 'MAINTENANCE',
        created_at: now,
        updated_at: now
      }
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('systems', {
      id: [
        'f1000001-0001-4001-8001-000000000001',
        'f1000002-0002-4002-8002-000000000002',
        'f1000003-0003-4003-8003-000000000003'
      ]
    });
  }
};
