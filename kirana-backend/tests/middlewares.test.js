const test = require('node:test');
const assert = require('node:assert/strict');

const { response } = require('../src/utils/response');
const { authorize } = require('../src/middlewares/roleMiddleware');
const { validateRequest } = require('../src/middlewares/validateRequest');
const { errorHandler } = require('../src/middlewares/errorHandler');
const { checkInSchema } = require('../src/validators/bookingValidator');

function createMockRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('response helper menyusun payload konsisten dan menyembunyikan data/meta null', () => {
  const res1 = createMockRes();
  response(res1, 200, true, 'OK');
  assert.equal(res1.statusCode, 200);
  assert.deepEqual(res1.body, { success: true, message: 'OK' });

  const res2 = createMockRes();
  response(res2, 201, true, 'Created', { id: 1 }, { total: 1 });
  assert.equal(res2.statusCode, 201);
  assert.deepEqual(res2.body, {
    success: true,
    message: 'Created',
    data: { id: 1 },
    meta: { total: 1 },
  });
});

test('authorize middleware menegakkan autentikasi (401) dan RBAC (403)', () => {
  const guard = authorize('admin', 'penyelenggara');

  const res401 = createMockRes();
  let called = false;
  guard({}, res401, () => {
    called = true;
  });
  assert.equal(res401.statusCode, 401);
  assert.equal(called, false);

  const res403 = createMockRes();
  guard({ user: { id: 1, role: 'peserta' } }, res403, () => {
    called = true;
  });
  assert.equal(res403.statusCode, 403);
  assert.equal(called, false);

  const resOk = createMockRes();
  guard({ user: { id: 2, role: 'admin' } }, resOk, () => {
    called = true;
  });
  assert.equal(called, true);
  assert.equal(resOk.statusCode, null);
});

test('validateRequest menolak body tidak valid (400) dan meloloskan body valid', () => {
  const mw = validateRequest(checkInSchema);

  const resFail = createMockRes();
  let passed = false;
  mw({ body: {} }, resFail, () => {
    passed = true;
  });
  assert.equal(resFail.statusCode, 400);
  assert.equal(resFail.body.success, false);
  assert.equal(passed, false);

  const resOk = createMockRes();
  mw({ body: { qr_token: 'uuid-token' } }, resOk, () => {
    passed = true;
  });
  assert.equal(passed, true);
});

test('errorHandler memetakan error Sequelize dan error tak terduga tanpa membocorkan detail internal', () => {
  const origConsoleError = console.error;
  console.error = () => {};
  try {
    const dbErr = Object.assign(new Error('ECONNREFUSED secret_host'), {
      name: 'SequelizeConnectionError',
    });
    const resDb = createMockRes();
    errorHandler(dbErr, {}, resDb, () => {});
    assert.equal(resDb.statusCode, 500);
    assert.equal(resDb.body.message, 'Gagal terhubung ke database');
    assert.doesNotMatch(resDb.body.message, /secret_host/);

    const uniqErr = Object.assign(new Error('Duplicate entry foo@bar.id for key users.email'), {
      name: 'SequelizeUniqueConstraintError',
    });
    const resUniq = createMockRes();
    errorHandler(uniqErr, {}, resUniq, () => {});
    assert.equal(resUniq.statusCode, 400);
    assert.equal(resUniq.body.message, 'Data sudah terdaftar');

    const valErr = Object.assign(new Error('raw sequelize detail'), {
      name: 'SequelizeValidationError',
    });
    const resVal = createMockRes();
    errorHandler(valErr, {}, resVal, () => {});
    assert.equal(resVal.statusCode, 400);
    assert.equal(resVal.body.message, 'Data yang dikirim tidak valid');

    const jwtErr = Object.assign(new Error('jwt expired'), { name: 'TokenExpiredError' });
    const resJwt = createMockRes();
    errorHandler(jwtErr, {}, resJwt, () => {});
    assert.equal(resJwt.statusCode, 401);

    const bizErr = new Error('Kuota tidak cukup. Tersisa: 2');
    const resBiz = createMockRes();
    errorHandler(bizErr, {}, resBiz, () => {});
    assert.equal(resBiz.statusCode, 400);
    assert.equal(resBiz.body.message, 'Kuota tidak cukup. Tersisa: 2');

    const unexpected = new TypeError('Cannot read properties of undefined (reading secret)');
    const resType = createMockRes();
    errorHandler(unexpected, {}, resType, () => {});
    assert.equal(resType.statusCode, 500);
    assert.equal(resType.body.message, 'Terjadi kesalahan pada server');
    assert.doesNotMatch(resType.body.message, /secret/);
  } finally {
    console.error = origConsoleError;
  }
});
