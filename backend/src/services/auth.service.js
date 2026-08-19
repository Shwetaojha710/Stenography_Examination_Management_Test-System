'use strict';

const bcrypt = require('bcryptjs');
const { User, Role, Candidate } = require('../../models');
const { HttpError } = require('../errors');
const { recordAudit } = require('./audit.service');

function publicAdminUser(user) {
  return {
    id: user.id,
    name: user.fullName,
    email: user.email,
    role: 'admin'
  };
}

function publicCandidate(candidate) {
  return {
    id: candidate.id,
    name: candidate.fullName,
    email: candidate.email || undefined,
    rollNumber: candidate.rollNumber,
    role: 'candidate'
  };
}

async function loginAdmin(fastify, { email, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.unscoped().findOne({
    where: { email: normalizedEmail },
    include: [{ model: Role, as: 'role' }]
  });

  if (!user || !user.isActive || user.role?.name !== 'admin') {
    throw new HttpError(401, 'Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new HttpError(401, 'Invalid email or password');
  }

  await user.update({ lastLoginAt: new Date() });
  await recordAudit({
    userId: user.id,
    action: 'admin.login',
    entityType: 'User',
    entityId: user.id,
    details: { email: user.email }
  });

  const profile = publicAdminUser(user);
  const token = await fastify.jwt.sign({ ...profile, sub: user.id });
  return { token, user: profile };
}

async function loginCandidate(fastify, { rollNumber, password, pin }) {
  const normalizedRoll = String(rollNumber || '').trim().toUpperCase();
  const candidate = await Candidate.unscoped().findOne({
    where: { rollNumber: normalizedRoll }
  });

  if (!candidate || !candidate.isActive || !candidate.passwordHash || !candidate.pinHash) {
    throw new HttpError(401, 'Invalid roll number, password, or PIN');
  }

  const passwordMatches = await bcrypt.compare(password, candidate.passwordHash);
  const pinMatches = await bcrypt.compare(String(pin), candidate.pinHash);

  if (!passwordMatches || !pinMatches) {
    throw new HttpError(401, 'Invalid roll number, password, or PIN');
  }

  await recordAudit({
    userId: candidate.userId,
    candidateId: candidate.id,
    action: 'candidate.login',
    entityType: 'Candidate',
    entityId: candidate.id,
    details: { rollNumber: candidate.rollNumber, fullName: candidate.fullName }
  });

  const profile = publicCandidate(candidate);
  const token = await fastify.jwt.sign({ ...profile, sub: candidate.id });
  return { token, user: profile };
}

async function getAdminProfile(userId) {
  const user = await User.findByPk(userId, {
    include: [{ model: Role, as: 'role' }]
  });

  if (!user || !user.isActive || user.role?.name !== 'admin') {
    throw new HttpError(401, 'Unauthorized');
  }

  return publicAdminUser(user);
}

async function getCandidateProfile(candidateId) {
  const candidate = await Candidate.findByPk(candidateId);

  if (!candidate || !candidate.isActive) {
    throw new HttpError(401, 'Unauthorized');
  }

  return publicCandidate(candidate);
}

module.exports = {
  loginAdmin,
  loginCandidate,
  getAdminProfile,
  getCandidateProfile
};
