const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/darshanease_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_change_me_123456';

const connectDB = require('../config/db');
const { app } = require('../server');

let server;
let baseUrl;
let devoteeToken;

test.before(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /api/health returns healthy status', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.status, 'healthy');
  assert.equal(body.data.database.ping, true);
});

test('GET /api/temples returns 200 and temples array', async () => {
  const res = await fetch(`${baseUrl}/api/temples`);
  const body = await res.json();

  assert.equal(res.status, 200);
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.data.temples));
});

test('POST /api/auth/register blocks public admin registration with 403', async () => {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Blocked Admin',
      email: 'blocked-admin@example.com',
      password: 'Password@123',
      role: 'admin',
    }),
  });

  assert.equal(res.status, 403);
});

test('Devotee can register, fetch profile, and is blocked from admin routes', async () => {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Devotee',
      email: 'devotee-test@example.com',
      password: 'Password@123',
      role: 'devotee',
    }),
  });
  const regBody = await regRes.json();

  assert.equal(regRes.status, 201);
  assert.ok(regBody.data.token);
  assert.equal(regBody.data.user.password, undefined);
  devoteeToken = regBody.data.token;

  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${devoteeToken}` },
  });
  assert.equal(meRes.status, 200);

  const devoteeCheck = await fetch(`${baseUrl}/api/auth/role-check/devotee`, {
    headers: { Authorization: `Bearer ${devoteeToken}` },
  });
  assert.equal(devoteeCheck.status, 200);

  const adminRes = await fetch(`${baseUrl}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${devoteeToken}` },
  });
  assert.equal(adminRes.status, 403);
});
