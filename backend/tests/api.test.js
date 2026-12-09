const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_aegisfim_2026';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/file_integrity_test_db';

const app = require('../app');
const connectDB = require('../config/db');
const User = require('../models/User');
const File = require('../models/File');
const SystemSettings = require('../models/SystemSettings');

let server;
let baseUrl;
let analystToken;
let adminToken;
let uploadedFileId;
let uploadedFilePath;
let alertIdToResolve;

test.before(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  await SystemSettings.getGlobal();

  // Create an admin directly in DB (public registration must not create admins)
  await User.create({
    name: 'Test Admin',
    email: 'admin@test.local',
    password: 'Password@123',
    role: 'admin',
  });

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
    fs.unlinkSync(uploadedFilePath);
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('1. Protected route blocks unauthenticated requests', async () => {
  const res = await fetch(`${baseUrl}/dashboard/stats`);
  assert.equal(res.status, 401);
});

test('2. Public registration creates non-admin analyst even if admin role requested', async () => {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Analyst User',
      email: 'analyst@test.local',
      password: 'Password@123',
      confirmPassword: 'Password@123',
      role: 'admin',
    }),
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.user.role, 'analyst');
  assert.ok(data.token);
  analystToken = data.token;
});

test('3. Admin login succeeds and non-admin cannot access /api/users', async () => {
  const denied = await fetch(`${baseUrl}/users`, {
    headers: { Authorization: `Bearer ${analystToken}` },
  });
  assert.equal(denied.status, 403);

  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@test.local', password: 'Password@123' }),
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  adminToken = loginData.token;

  const allowed = await fetch(`${baseUrl}/users`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(allowed.status, 200);
  const usersData = await allowed.json();
  assert.equal(usersData.users.length, 2);
});

test('4. Upload file computes genuine SHA-256 baseline and stores in MongoDB', async () => {
  const form = new FormData();
  form.append('file', new Blob(['Original immutable content v1'], { type: 'text/plain' }), 'baseline.txt');
  form.append('description', 'Unit test file');

  const res = await fetch(`${baseUrl}/files/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: form,
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.file.status, 'VERIFIED');
  assert.equal(data.file.originalHash.length, 64);
  uploadedFileId = data.file._id;
  uploadedFilePath = data.file.filePath;
});

test('5. Verification confirms VERIFIED for identical file and MODIFIED for tampered file', async () => {
  // Identical upload comparison
  const matchForm = new FormData();
  matchForm.append('fileId', uploadedFileId);
  matchForm.append('file', new Blob(['Original immutable content v1'], { type: 'text/plain' }), 'baseline.txt');

  const matchRes = await fetch(`${baseUrl}/verification/verify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: matchForm,
  });
  assert.equal(matchRes.status, 200);
  const matchData = await matchRes.json();
  assert.equal(matchData.result.status, 'VERIFIED');
  assert.equal(matchData.result.originalHash, matchData.result.currentHash);

  // Tampered upload comparison
  const modForm = new FormData();
  modForm.append('fileId', uploadedFileId);
  modForm.append('file', new Blob(['Tampered content v2!'], { type: 'text/plain' }), 'baseline.txt');

  const modRes = await fetch(`${baseUrl}/verification/verify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${analystToken}` },
    body: modForm,
  });
  assert.equal(modRes.status, 200);
  const modData = await modRes.json();
  assert.equal(modData.result.status, 'MODIFIED');
  assert.notEqual(modData.result.originalHash, modData.result.currentHash);
});

test('6. Monitoring scan detects on-disk tampering and generates security alert', async () => {
  // Tamper stored file directly on disk
  fs.appendFileSync(uploadedFilePath, '\nTAMPERED_BYTE');

  const scanRes = await fetch(`${baseUrl}/monitoring/scan`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(scanRes.status, 200);
  const scanData = await scanRes.json();
  assert.equal(scanData.scan.modifiedCount, 1);

  const alertsRes = await fetch(`${baseUrl}/alerts?riskLevel=HIGH`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(alertsRes.status, 200);
  const alertsData = await alertsRes.json();
  assert.ok(alertsData.alerts.length >= 1);
  alertIdToResolve = alertsData.alerts[0]._id;
});

test('7. Resolve alert, run AI analysis, export PDF report, and delete file', async () => {
  // Resolve alert
  const resolveRes = await fetch(`${baseUrl}/alerts/${alertIdToResolve}/resolve`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ resolutionNote: 'Verified during automated test' }),
  });
  assert.equal(resolveRes.status, 200);
  const resolveData = await resolveRes.json();
  assert.equal(resolveData.alert.isResolved, true);

  // AI analysis
  const aiRes = await fetch(`${baseUrl}/ai/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ windowHours: 24 }),
  });
  assert.equal(aiRes.status, 201);
  const aiData = await aiRes.json();
  assert.ok(['LOW', 'MEDIUM', 'HIGH'].includes(aiData.analysis.riskLevel));
  assert.ok(aiData.analysis.confirmedMismatchesCount >= 1);

  // PDF Report export
  const pdfRes = await fetch(`${baseUrl}/reports/export?period=weekly&type=comprehensive`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(pdfRes.status, 200);
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
  assert.equal(pdfBuf.subarray(0, 5).toString('utf8'), '%PDF-');

  // Dashboard stats
  const statsRes = await fetch(`${baseUrl}/dashboard/stats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(statsRes.status, 200);
  const statsData = await statsRes.json();
  assert.equal(statsData.stats.totalFiles, 1);

  // Delete file & keep deletion audit record
  const delRes = await fetch(`${baseUrl}/files/${uploadedFileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(delRes.status, 200);

  const deletedFileDoc = await File.findById(uploadedFileId);
  assert.equal(deletedFileDoc.isDeleted, true);
  assert.equal(deletedFileDoc.status, 'DELETED');
});
