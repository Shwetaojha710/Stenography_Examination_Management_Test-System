'use strict';

const BASE = process.env.AUTH_API_URL || 'http://127.0.0.1:3000';

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function main() {
  const health = await request('/health');
  assert(health.status === 200 && health.body.status === 'ok', 'Health check failed');

  const badAdmin = await request('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@sems.local', password: 'wrong' })
  });
  assert(badAdmin.status === 401, `Expected admin 401, got ${badAdmin.status}`);

  const admin = await request('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@sems.local', password: 'Admin@123' })
  });
  assert(admin.status === 200 && admin.body.token && admin.body.user.role === 'admin', 'Admin login failed');

  const adminMe = await request('/admin/me', {
    headers: { Authorization: `Bearer ${admin.body.token}` }
  });
  assert(adminMe.status === 200 && adminMe.body.role === 'admin', 'Admin /me failed');

  const adminOnCandidate = await request('/candidate/me', {
    headers: { Authorization: `Bearer ${admin.body.token}` }
  });
  assert(adminOnCandidate.status === 403, 'Admin must not access candidate routes');

  const badCandidate = await request('/candidate/login', {
    method: 'POST',
    body: JSON.stringify({ rollNumber: 'STENO001', password: 'Candidate@123', pin: '000000' })
  });
  assert(badCandidate.status === 401, `Expected candidate 401, got ${badCandidate.status}`);

  const candidate = await request('/candidate/login', {
    method: 'POST',
    body: JSON.stringify({ rollNumber: 'STENO001', password: 'Candidate@123', pin: '101001' })
  });
  assert(
    candidate.status === 200 && candidate.body.token && candidate.body.user.role === 'candidate',
    'Candidate login failed'
  );

  const candidateMe = await request('/candidate/me', {
    headers: { Authorization: `Bearer ${candidate.body.token}` }
  });
  assert(candidateMe.status === 200 && candidateMe.body.rollNumber === 'STENO001', 'Candidate /me failed');

  const candidateOnAdmin = await request('/admin/me', {
    headers: { Authorization: `Bearer ${candidate.body.token}` }
  });
  assert(candidateOnAdmin.status === 403, 'Candidate must not access admin routes');

  console.log('Auth API tests passed');
  console.log(JSON.stringify({
    admin: { status: admin.status, role: admin.body.user.role, path: '/admin/dashboard' },
    candidate: {
      status: candidate.status,
      role: candidate.body.user.role,
      rollNumber: candidate.body.user.rollNumber,
      path: '/candidate/profile'
    }
  }, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
