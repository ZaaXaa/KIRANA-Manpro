import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CATEGORIES,
  VENUES,
  MOCK_EVENTS,
  formatRupiah,
  formatDateID,
} from '../src/data/mockData.js';

test('formatRupiah memformat nilai 0/kosong sebagai Gratis dan angka positif ke IDR', () => {
  assert.equal(formatRupiah(0), 'Gratis');
  assert.equal(formatRupiah(null), 'Gratis');
  assert.equal(formatRupiah(undefined), 'Gratis');

  const formatted = formatRupiah(25000);
  assert.match(formatted, /Rp/);
  assert.match(formatted, /25\.000/);
});

test('formatDateID memformat tanggal ISO valid ke Bahasa Indonesia dan menjaga string invalid', () => {
  const valid = formatDateID('2027-04-12');
  assert.match(valid, /2027/);
  assert.match(valid, /April/i);

  assert.equal(formatDateID('tanggal-tidak-valid'), 'tanggal-tidak-valid');
});

test('CATEGORIES diawali Semua, unik, dan bebas label lama Kabupaten ABC', () => {
  assert.equal(CATEGORIES[0], 'Semua');
  assert.equal(new Set(CATEGORIES).size, CATEGORIES.length);
  for (const cat of CATEGORIES) {
    assert.doesNotMatch(cat, /Kabupaten ABC/i);
  }
});

test('VENUES dan MOCK_EVENTS memiliki integritas dasar dan bebas label Kabupaten ABC', () => {
  assert.ok(VENUES.length > 0);
  assert.ok(MOCK_EVENTS.length > 0);

  for (const v of VENUES) {
    assert.ok(v.id);
    assert.ok(v.name);
    assert.ok(v.capacity > 0);
    assert.doesNotMatch(JSON.stringify(v), /Kabupaten ABC/i);
  }

  for (const ev of MOCK_EVENTS) {
    assert.ok(ev.id);
    assert.ok(ev.title);
    assert.ok(ev.price >= 0);
    assert.ok(ev.quota > 0);
    assert.doesNotMatch(JSON.stringify(ev), /Kabupaten ABC/i);
  }
});
