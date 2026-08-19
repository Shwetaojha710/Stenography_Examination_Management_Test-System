'use strict';

const fs = require('fs');
const path = require('path');

const AUDIO_ID = 'f2000002-0002-4002-8002-000000000002';
const EXAM_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const STORED_FILENAME = `${AUDIO_ID}.wav`;
const AUDIO_DIR = path.join(__dirname, '..', 'uploads', 'audio');
const FILE_PATH = path.join(AUDIO_DIR, STORED_FILENAME);

function writeToneWav(filePath, durationSeconds = 12, frequency = 392) {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const envelope = Math.min(1, t / 0.08, (durationSeconds - t) / 0.08);
    const sample = Math.sin(2 * Math.PI * frequency * t) * envelope * 0.32;
    buffer.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sample * 32767))), 44 + i * 2);
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buffer);
  return buffer.length;
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const fileSizeBytes = writeToneWav(FILE_PATH);

    await queryInterface.bulkInsert('audio_files', [
      {
        id: AUDIO_ID,
        exam_id: EXAM_ID,
        audio_type: 'ACTUAL',
        original_filename: 'dictation-80wpm.wav',
        stored_filename: STORED_FILENAME,
        file_path: `/uploads/audio/${STORED_FILENAME}`,
        mime_type: 'audio/wav',
        file_size_bytes: fileSizeBytes,
        created_at: now,
        updated_at: now
      }
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('audio_files', { id: AUDIO_ID });
    if (fs.existsSync(FILE_PATH)) {
      fs.unlinkSync(FILE_PATH);
    }
  }
};
