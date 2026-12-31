const test = require('node:test');
const assert = require('node:assert/strict');

const { registerSchema, loginSchema } = require('../src/validators/authValidator');
const { createEventSchema } = require('../src/validators/eventValidator');
const { createBookingSchema, checkInSchema } = require('../src/validators/bookingValidator');

test('registerSchema menerima payload valid dengan consent_pdp true', () => {
  const { error, value } = registerSchema.validate({
    name: 'Siti Aminah',
    email: 'siti@kirana.id',
    password: 'password123',
    consent_pdp: true,
  });
  assert.equal(error, undefined);
  assert.equal(value.role, 'peserta');
});

test('registerSchema menolak jika consent_pdp false atau tidak dikirim', () => {
  const resFalse = registerSchema.validate({
    name: 'Siti Aminah',
    email: 'siti@kirana.id',
    password: 'password123',
    consent_pdp: false,
  });
  assert.ok(resFalse.error);
  assert.match(resFalse.error.message, /UU PDP/i);

  const resMissing = registerSchema.validate({
    name: 'Siti Aminah',
    email: 'siti@kirana.id',
    password: 'password123',
  });
  assert.ok(resMissing.error);
});

test('registerSchema menolak registrasi role admin/penyelenggara dan password pendek', () => {
  const adminAttempt = registerSchema.validate({
    name: 'Hacker',
    email: 'admin@kirana.id',
    password: 'password123',
    role: 'admin',
    consent_pdp: true,
  });
  assert.ok(adminAttempt.error);

  const organizerAttempt = registerSchema.validate({
    name: 'Self Organizer',
    email: 'org@kirana.id',
    password: 'password123',
    role: 'penyelenggara',
    consent_pdp: true,
  });
  assert.ok(organizerAttempt.error);

  const shortPass = registerSchema.validate({
    name: 'Budi',
    email: 'budi@kirana.id',
    password: '123',
    consent_pdp: true,
  });
  assert.ok(shortPass.error);
});

test('loginSchema memvalidasi email dan password wajib', () => {
  assert.equal(loginSchema.validate({ email: 'a@b.id', password: 'secret' }).error, undefined);
  assert.ok(loginSchema.validate({ email: 'bukan-email', password: 'secret' }).error);
  assert.ok(loginSchema.validate({ email: 'a@b.id' }).error);
});

test('createEventSchema memvalidasi rentang tanggal, harga, dan kuota', () => {
  const valid = createEventSchema.validate({
    title: 'Festival Tari Nusantara',
    location: 'Jakarta',
    start_date: '2027-05-01T09:00:00Z',
    end_date: '2027-05-01T17:00:00Z',
    price: 0,
    quota: 100,
  });
  assert.equal(valid.error, undefined);

  const badDates = createEventSchema.validate({
    title: 'Festival Tari Nusantara',
    location: 'Jakarta',
    start_date: '2027-05-05T09:00:00Z',
    end_date: '2027-05-01T17:00:00Z',
    quota: 100,
  });
  assert.ok(badDates.error);

  const badQuota = createEventSchema.validate({
    title: 'Festival Tari Nusantara',
    location: 'Jakarta',
    start_date: '2027-05-01T09:00:00Z',
    end_date: '2027-05-02T17:00:00Z',
    quota: 0,
  });
  assert.ok(badQuota.error);

  const negativePrice = createEventSchema.validate({
    title: 'Festival Tari Nusantara',
    location: 'Jakarta',
    start_date: '2027-05-01T09:00:00Z',
    end_date: '2027-05-02T17:00:00Z',
    price: -5000,
    quota: 10,
  });
  assert.ok(negativePrice.error);
});

test('createBookingSchema membatasi quantity 1..10 bilangan bulat', () => {
  assert.equal(createBookingSchema.validate({ event_id: 1, quantity: 1 }).error, undefined);
  assert.equal(createBookingSchema.validate({ event_id: 1, quantity: 10 }).error, undefined);
  assert.ok(createBookingSchema.validate({ event_id: 1, quantity: 0 }).error);
  assert.ok(createBookingSchema.validate({ event_id: 1, quantity: 11 }).error);
  assert.ok(createBookingSchema.validate({ event_id: 1, quantity: 2.5 }).error);
});

test('checkInSchema mewajibkan qr_token tidak kosong', () => {
  assert.equal(checkInSchema.validate({ qr_token: 'abc-123' }).error, undefined);
  assert.ok(checkInSchema.validate({ qr_token: '' }).error);
  assert.ok(checkInSchema.validate({}).error);
});
