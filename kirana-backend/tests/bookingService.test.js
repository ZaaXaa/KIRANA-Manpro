const test = require('node:test');
const assert = require('node:assert/strict');
const models = require('../src/models');
const notificationService = require('../src/services/notificationService');
const bookingService = require('../src/services/bookingService');

function stub(obj, key, impl) {
  const original = obj[key];
  obj[key] = impl;
  return () => {
    obj[key] = original;
  };
}

test('createBooking memakai status paid, row lock, tidak menyimpan qr_data_url ke DB, dan mengirim notifikasi', async () => {
  const restore = [];
  let committed = false;
  let rolledBack = false;
  let bookingPayload = null;
  let ticketPayload = null;
  let eventFindOpts = null;
  let sumWhere = null;
  let notifArgs = null;

  const fakeTx = {
    LOCK: { UPDATE: 'UPDATE' },
    commit: async () => {
      committed = true;
    },
    rollback: async () => {
      rolledBack = true;
    },
  };

  restore.push(stub(models.sequelize, 'transaction', async () => fakeTx));
  restore.push(
    stub(models.event, 'findByPk', async (_id, opts) => {
      eventFindOpts = opts;
      return {
        id: 1,
        title: 'Festival Budaya',
        price: 50000,
        quota: 10,
        start_date: '2027-06-20T09:00:00Z',
        end_date: '2027-06-20T17:00:00Z',
        location: 'Jakarta',
      };
    })
  );
  restore.push(
    stub(models.booking, 'sum', async (_col, opts) => {
      sumWhere = opts.where;
      return 3;
    })
  );
  restore.push(
    stub(models.booking, 'create', async (payload) => {
      bookingPayload = payload;
      return { id: 99, ...payload };
    })
  );
  restore.push(
    stub(models.ticket, 'create', async (payload) => {
      ticketPayload = payload;
      return {
        id: 501,
        qr_token: 'abc-token-123',
        ...payload,
        toJSON() {
          return { id: 501, qr_token: 'abc-token-123', ...payload };
        },
      };
    })
  );
  restore.push(
    stub(notificationService, 'createNotification', async (...args) => {
      notifArgs = args;
    })
  );

  try {
    const res = await bookingService.createBooking(7, 1, 2);
    assert.equal(committed, true);
    assert.equal(rolledBack, false);
    assert.equal(eventFindOpts.lock, fakeTx.LOCK.UPDATE);
    assert.deepEqual(sumWhere, { event_id: 1, status: 'paid' });
    assert.equal(bookingPayload.status, 'paid');
    assert.equal('qr_data_url' in ticketPayload, false);
    assert.equal(res.tickets.length, 2);
    assert.match(res.tickets[0].qr_data_url, /^data:image\/png;base64,/);
    assert.equal(notifArgs[0], 7);
    assert.equal(notifArgs[2], 'success');
  } finally {
    restore.reverse().forEach((fn) => fn());
  }
});

test('getUserBookings menyertakan user, tidak meminta kolom DB qr_data_url, dan men-generate PNG QR', async () => {
  let queryOpts = null;
  const restore = stub(models.booking, 'findAll', async (opts) => {
    queryOpts = opts;
    return [
      {
        toJSON() {
          return {
            id: 10,
            quantity: 1,
            event: { id: 1, title: 'Konser' },
            user: { id: 7, name: 'Revan', email: 'revan@test.id' },
            tickets: [{ id: 1, qr_token: 'tok-xyz', is_used: false }],
          };
        },
      },
    ];
  });

  try {
    const result = await bookingService.getUserBookings(7);
    const ticketInclude = queryOpts.include.find((i) => i.as === 'tickets');
    const userInclude = queryOpts.include.find((i) => i.as === 'user');
    assert.ok(ticketInclude);
    assert.equal(ticketInclude.attributes.includes('qr_data_url'), false);
    assert.ok(userInclude);
    assert.equal(result[0].user.name, 'Revan');
    assert.match(result[0].tickets[0].qr_data_url, /^data:image\/png;base64,/);
  } finally {
    restore();
  }
});

test('checkIn mengizinkan scan pada hari event sebelum jam mulai dan menolak scan ganda', async () => {
  const laterToday = new Date();
  laterToday.setHours(23, 0, 0, 0);

  let saved = false;
  const ticketObj = {
    id: 1,
    qr_token: 'tok-valid',
    is_used: false,
    checked_in_at: null,
    booking: {
      event: {
        id: 2,
        title: 'Tari Nusantara',
        location: 'Bandung',
        start_date: laterToday.toISOString(),
        end_date: laterToday.toISOString(),
      },
    },
    save: async () => {
      saved = true;
    },
  };

  const restore = stub(models.ticket, 'findOne', async ({ where }) =>
    where.qr_token === 'tok-valid' ? ticketObj : null
  );

  try {
    const ok = await bookingService.checkIn(JSON.stringify({ token: 'tok-valid' }));
    assert.equal(saved, true);
    assert.equal(ok.ticket.is_used, true);
    assert.equal(ok.event_title, 'Tari Nusantara');

    await assert.rejects(() => bookingService.checkIn('tok-valid'), /sudah digunakan/i);
  } finally {
    restore();
  }
});
