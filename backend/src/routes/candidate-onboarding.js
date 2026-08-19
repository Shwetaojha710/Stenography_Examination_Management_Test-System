'use strict';

const {
  getProfile,
  getInstructions,
  getKeyboardTest,
  getDemoAudio,
  getExamPin,
  validateExamPin,
  startExam,
  getDictation,
  startDictation,
  completeDictation,
  getTranscription,
  startTranscription,
  saveTranscription,
  syncTranscription,
  endTranscription,
  getReview,
  submitExam,
  getPreview,
  confirmAcknowledgement
} = require('../services/candidate-onboarding.service');

async function candidateOnboardingRoutes(fastify) {
  fastify.get(
    '/candidate/profile',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getProfile(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/profile/confirm',
    { onRequest: [fastify.requireCandidate] },
    async (request) => confirmAcknowledgement(request.user.sub || request.user.id, 'PROFILE')
  );

  fastify.get(
    '/candidate/instructions',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getInstructions(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/instructions/confirm',
    { onRequest: [fastify.requireCandidate] },
    async (request) => confirmAcknowledgement(request.user.sub || request.user.id, 'INSTRUCTIONS')
  );

  fastify.get(
    '/candidate/keyboard-test',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getKeyboardTest(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/keyboard-test/confirm',
    {
      onRequest: [fastify.requireCandidate],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            characterCount: { type: 'integer' },
            typingFont: { type: 'string' },
            keyboardDetected: { type: 'boolean' }
          }
        }
      }
    },
    async (request) =>
      confirmAcknowledgement(request.user.sub || request.user.id, 'KEYBOARD', request.body || {})
  );

  fastify.get(
    '/candidate/demo',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getDemoAudio(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/demo/confirm',
    {
      onRequest: [fastify.requireCandidate],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['audioId', 'listenedCompletely'],
          properties: {
            audioId: { type: 'string', minLength: 1 },
            listenedCompletely: { type: 'boolean' },
            durationSeconds: { type: 'number' }
          }
        }
      }
    },
    async (request) =>
      confirmAcknowledgement(request.user.sub || request.user.id, 'DEMO_AUDIO', request.body || {})
  );

  fastify.get(
    '/candidate/exam-pin',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getExamPin(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/exam-pin/validate',
    {
      onRequest: [fastify.requireCandidate],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['pin'],
          properties: {
            pin: { type: 'string', minLength: 1, maxLength: 20 }
          }
        }
      }
    },
    async (request) => validateExamPin(request.user.sub || request.user.id, request.body.pin)
  );

  fastify.post(
    '/candidate/exam-pin/start',
    {
      onRequest: [fastify.requireCandidate],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['pin', 'declared'],
          properties: {
            pin: { type: 'string', minLength: 1, maxLength: 20 },
            declared: { type: 'boolean' }
          }
        }
      }
    },
    async (request) => startExam(request.user.sub || request.user.id, request.body || {})
  );

  fastify.get(
    '/candidate/dictation',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getDictation(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/dictation/start',
    { onRequest: [fastify.requireCandidate] },
    async (request) => startDictation(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/dictation/complete',
    { onRequest: [fastify.requireCandidate] },
    async (request) => completeDictation(request.user.sub || request.user.id)
  );

  fastify.get(
    '/candidate/transcription',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getTranscription(request.user.sub || request.user.id)
  );

  fastify.get(
    '/candidate/transcription/clock',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getTranscription(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/transcription/start',
    { onRequest: [fastify.requireCandidate] },
    async (request) => startTranscription(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/transcription/sync',
    {
      onRequest: [fastify.requireCandidate],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            content: { type: 'string' }
          }
        }
      }
    },
    async (request) => syncTranscription(request.user.sub || request.user.id, request.body || {})
  );

  fastify.post(
    '/candidate/transcription/save',
    {
      onRequest: [fastify.requireCandidate],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            content: { type: 'string' }
          }
        }
      }
    },
    async (request) => saveTranscription(request.user.sub || request.user.id, request.body || {})
  );

  fastify.post(
    '/candidate/transcription/end',
    {
      onRequest: [fastify.requireCandidate],
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          properties: {
            content: { type: 'string' }
          }
        }
      }
    },
    async (request) => endTranscription(request.user.sub || request.user.id, request.body || {})
  );

  fastify.get(
    '/candidate/review',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getReview(request.user.sub || request.user.id)
  );

  fastify.get(
    '/candidate/review/clock',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getReview(request.user.sub || request.user.id)
  );

  fastify.post(
    '/candidate/review/submit',
    { onRequest: [fastify.requireCandidate] },
    async (request) => submitExam(request.user.sub || request.user.id, { submissionType: 'AUTO_REVIEW' })
  );

  fastify.get(
    '/candidate/preview',
    { onRequest: [fastify.requireCandidate] },
    async (request) => getPreview(request.user.sub || request.user.id)
  );
}

module.exports = candidateOnboardingRoutes;
