'use strict';

const bcrypt = require('bcryptjs');

const IDS = {
  roleAdmin: '11111111-1111-4111-8111-111111111111',
  roleCandidate: '22222222-2222-4222-8222-222222222222',
  userAdmin: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  exam: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  lab: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  batch: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  candidates: [
    'e1000001-0001-4001-8001-000000000001',
    'e1000002-0002-4002-8002-000000000002',
    'e1000003-0003-4003-8003-000000000003',
    'e1000004-0004-4004-8004-000000000004',
    'e1000005-0005-4005-8005-000000000005'
  ]
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const passwordHash = bcrypt.hashSync('Admin@123', 10);

    await queryInterface.bulkInsert('roles', [
      {
        id: IDS.roleAdmin,
        name: 'admin',
        description: 'Administrator with full access to the control panel',
        created_at: now,
        updated_at: now
      },
      {
        id: IDS.roleCandidate,
        name: 'candidate',
        description: 'Examination candidate',
        created_at: now,
        updated_at: now
      }
    ]);

    await queryInterface.bulkInsert('users', [
      {
        id: IDS.userAdmin,
        role_id: IDS.roleAdmin,
        username: 'admin',
        email: 'admin@sems.local',
        password_hash: passwordHash,
        full_name: 'System Administrator',
        is_active: true,
        last_login_at: null,
        created_at: now,
        updated_at: now
      }
    ]);

    await queryInterface.bulkInsert('exams', [
      {
        id: IDS.exam,
        title: 'Stenographer Skill Test 2026',
        code: 'STENO-2026-01',
        language: 'English',
        typing_font: 'Times New Roman',
        exam_date: '2026-09-15',
        dictation_speed_wpm: 80,
        dictation_duration_minutes: 5,
        transcription_duration_minutes: 40,
        review_duration_minutes: 2,
        status: 'scheduled',
        is_active: true,
        instructions: [
          'Verify your photograph and personal details before you proceed.',
          'Dictation audio will play only on the allocated examination system.',
          'Do not refresh, close, or switch away from the examination window during the test.',
          'Use only the assigned language and typing font.',
          'Mobile phones, notes, and other electronic devices are not allowed.',
          'Any malpractice will lead to cancellation of the candidature.',
          'After dictation, complete transcription and review within the allotted time.',
          'Your answers are submitted only after the review step is completed.'
        ].join('\n'),
        created_at: now,
        updated_at: now
      }
    ]);

    await queryInterface.bulkInsert('labs', [
      {
        id: IDS.lab,
        name: 'Lab 1',
        code: 'LAB-01',
        location: 'Examination Centre A',
        capacity: 30,
        is_active: true,
        created_at: now,
        updated_at: now
      }
    ]);

    await queryInterface.bulkInsert('batches', [
      {
        id: IDS.batch,
        exam_id: IDS.exam,
        lab_id: IDS.lab,
        name: 'Batch A',
        code: 'BATCH-A',
        scheduled_start_at: new Date('2026-09-15T09:00:00.000Z'),
        scheduled_end_at: new Date('2026-09-15T12:00:00.000Z'),
        status: 'upcoming',
        created_at: now,
        updated_at: now
      }
    ]);

    const candidatePasswordHash = bcrypt.hashSync('Candidate@123', 10);
    const sampleCandidates = [
      { roll: 'STENO001', name: 'Anita Sharma', email: 'anita.sharma@sems.local', phone: '9876543210', pin: '101001' },
      { roll: 'STENO002', name: 'Rahul Verma', email: 'rahul.verma@sems.local', phone: '9876543211', pin: '101002' },
      { roll: 'STENO003', name: 'Priya Nair', email: 'priya.nair@sems.local', phone: '9876543212', pin: '101003' },
      { roll: 'STENO004', name: 'Arjun Singh', email: 'arjun.singh@sems.local', phone: '9876543213', pin: '101004' },
      { roll: 'STENO005', name: 'Meera Iyer', email: 'meera.iyer@sems.local', phone: '9876543214', pin: '101005' }
    ];

    await queryInterface.bulkInsert(
      'candidates',
      sampleCandidates.map((candidate, index) => ({
        id: IDS.candidates[index],
        user_id: null,
        batch_id: IDS.batch,
        roll_number: candidate.roll,
        full_name: candidate.name,
        email: candidate.email,
        phone: candidate.phone,
        date_of_birth: null,
        password_hash: candidatePasswordHash,
        pin_hash: bcrypt.hashSync(candidate.pin, 10),
        is_active: true,
        created_at: now,
        updated_at: now
      }))
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('candidates', { id: IDS.candidates });
    await queryInterface.bulkDelete('batches', { id: IDS.batch });
    await queryInterface.bulkDelete('labs', { id: IDS.lab });
    await queryInterface.bulkDelete('exams', { id: IDS.exam });
    await queryInterface.bulkDelete('users', { id: IDS.userAdmin });
    await queryInterface.bulkDelete('roles', { id: [IDS.roleAdmin, IDS.roleCandidate] });
  }
};
