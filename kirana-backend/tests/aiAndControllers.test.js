const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Op } = require('sequelize');

// Inject stubbed ../src/models ke require.cache sebelum memuat service/controller
const modelsPath = require.resolve(path.join(__dirname, '..', 'src', 'models', 'index.js'));

const state = {
  eventFindAllCalls: [],
  eventFindAllHandler: async () => [],
  bookingFindAllHandler: async () => [],
  userFindOneHandler: async () => null,
};

const mockEvent = {
  findAll: async (opts) => {
    state.eventFindAllCalls.push(opts);
    return state.eventFindAllHandler(opts);
  },
};

const mockBooking = {
  findAll: async (opts) => state.bookingFindAllHandler(opts),
};

const mockUser = {
  findOne: async (opts) => state.userFindOneHandler(opts),
};

const mockSequelize = {
  fn: (name, col) => ({ fn: name, col }),
  col: (name) => ({ col: name }),
};

require.cache[modelsPath] = {
  id: modelsPath,
  filename: modelsPath,
  loaded: true,
  exports: {
    sequelize: mockSequelize,
    User: mockUser,
    Event: mockEvent,
    Booking: mockBooking,
    Ticket: {},
    user: mockUser,
    event: mockEvent,
    booking: mockBooking,
    ticket: {},
  },
};

const aiService = require('../src/services/aiService');
const userController = require('../src/controllers/userController');
const eventController = require('../src/controllers/eventController');
const eventService = require('../src/services/eventService');

function createMockRes() {
  return {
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
}

test('smartSearch mengembalikan [] untuk query kosong tanpa query DB', async () => {
  state.eventFindAllCalls = [];
  assert.deepEqual(await aiService.smartSearch(''), []);
  assert.deepEqual(await aiService.smartSearch('   '), []);
  assert.equal(state.eventFindAllCalls.length, 0);
});

test('smartSearch membentuk kondisi Op.and antar token dan Op.or lintas 4 kolom', async () => {
  state.eventFindAllCalls = [];
  state.eventFindAllHandler = async () => [{ id: 1, title: 'Tari Nusantara' }];

  const result = await aiService.smartSearch('Tari Jakarta');
  assert.equal(result.length, 1);
  assert.equal(state.eventFindAllCalls.length, 1);

  const opts = state.eventFindAllCalls[0];
  assert.deepEqual(opts.order, [['start_date', 'ASC']]);
  assert.equal(opts.where[Op.and].length, 2);
  assert.equal(opts.where[Op.and][0][Op.or].length, 4);
  assert.deepEqual(opts.where[Op.and][0][Op.or][0], { title: { [Op.like]: '%tari%' } });
  assert.deepEqual(opts.where[Op.and][1][Op.or][2], { location: { [Op.like]: '%jakarta%' } });
});

test('getRecommendations memprioritaskan kategori favorit dari riwayat booking dan mengecualikan event yang sudah dipesan', async () => {
  state.eventFindAllCalls = [];
  state.bookingFindAllHandler = async () => [
    { event_id: 10, quantity: 1, event: { id: 10, category: 'Musik & Konser' } },
    { event_id: 11, quantity: 3, event: { id: 11, category: 'Olahraga' } },
  ];
  state.eventFindAllHandler = async (opts) => {
    if (opts.where.category) {
      return [{ id: 20, title: 'Fun Run 10K', category: 'Olahraga' }];
    }
    return [{ id: 21, title: 'Festival Kuliner', category: 'Festival Kuliner' }];
  };

  const result = await aiService.getRecommendations([], 3, 99);
  assert.equal(result.meta.source, 'history');
  assert.deepEqual(result.meta.categories, ['Olahraga', 'Musik & Konser']);
  assert.equal(result.events.length, 2);
  assert.equal(result.events[0].id, 20);
  assert.deepEqual(state.eventFindAllCalls[0].where.id, { [Op.notIn]: [10, 11] });
});

test('getRecommendations dengan kategori eksplisit memakai source preference', async () => {
  state.eventFindAllCalls = [];
  state.bookingFindAllHandler = async () => [];
  state.eventFindAllHandler = async (opts) => {
    if (opts.where.category) {
      return [{ id: 30, title: 'Pesta Kopi', category: 'Festival Kuliner' }];
    }
    return [];
  };

  const result = await aiService.getRecommendations(['Festival Kuliner'], 2, null);
  assert.equal(result.meta.source, 'preference');
  assert.deepEqual(result.meta.categories, ['Festival Kuliner']);
  assert.equal(result.events[0].id, 30);
});

test('getParticipantClusters mengelompokkan event dan peserta secara proporsional tanpa PII', async () => {
  state.eventFindAllHandler = async () => [
    { category: 'Budaya & Seni', total: 2 },
    { category: null, total: 1 },
  ];
  state.bookingFindAllHandler = async () => [
    { user_id: 1, quantity: 3, event: { category: 'Budaya & Seni' } },
    { user_id: 2, quantity: 1, event: { category: 'Budaya & Seni' } },
    { user_id: 2, quantity: 2, event: { category: null } },
  ];

  const clusters = await aiService.getParticipantClusters();
  assert.equal(clusters.length, 2);

  assert.equal(clusters[0].category, 'Budaya & Seni');
  assert.equal(clusters[0].count, 4);
  assert.equal(clusters[0].uniqueUsers, 2);
  assert.equal(clusters[0].eventCount, 2);
  assert.equal(clusters[0].share, 67);

  assert.equal(clusters[1].category, 'Lainnya');
  assert.equal(clusters[1].count, 2);
  assert.equal(clusters[1].uniqueUsers, 1);
  assert.equal(clusters[1].share, 33);
  assert.equal('email' in clusters[0], false);
  assert.equal('phone' in clusters[0], false);
});

test('getParticipantClusters menangani dataset kosong dengan aman', async () => {
  state.eventFindAllHandler = async () => [];
  state.bookingFindAllHandler = async () => [];

  const clusters = await aiService.getParticipantClusters();
  assert.deepEqual(clusters, []);
});

test('eventController.getVenues mengagregasi venue dari daftar event', async () => {
  const origGetAll = eventService.getAll;
  eventService.getAll = async () => [
    { id: 1, location: 'Alun-Alun Nusantara', quota: 300, registered: 120, category: 'Budaya & Seni' },
    { id: 2, location: 'Alun-Alun Nusantara', quota: 500, registered: 200, category: 'Olahraga' },
    { id: 3, location: 'Gedung Kesenian', quota: 250, registered: 50, category: 'Musik & Konser' },
  ];
  try {
    const res = createMockRes();
    await eventController.getVenues({}, res, (err) => { throw err; });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.data[0].name, 'Alun-Alun Nusantara');
    assert.equal(res.body.data[0].eventCount, 2);
    assert.equal(res.body.data[0].capacity, 500);
    assert.equal(res.body.data[0].registered, 320);
    assert.deepEqual(res.body.data[0].categories.sort(), ['Budaya & Seni', 'Olahraga']);
  } finally {
    eventService.getAll = origGetAll;
  }
});

test('userController.promoteOrganizer memvalidasi email, proteksi admin, dan promosi peserta', async () => {
  const resBad = createMockRes();
  await userController.promoteOrganizer({ body: { email: '  ' } }, resBad, (err) => { throw err; });
  assert.equal(resBad.statusCode, 400);

  state.userFindOneHandler = async () => null;
  const res404 = createMockRes();
  await userController.promoteOrganizer({ body: { email: 'tidak@ada.id' } }, res404, (err) => { throw err; });
  assert.equal(res404.statusCode, 404);

  state.userFindOneHandler = async () => ({
    id: 1,
    name: 'Admin',
    email: 'admin@kirana.id',
    role: 'admin',
    save: async () => {},
  });
  const resAdmin = createMockRes();
  await userController.promoteOrganizer({ body: { email: 'admin@kirana.id' } }, resAdmin, (err) => { throw err; });
  assert.equal(resAdmin.statusCode, 400);

  let saved = false;
  const participant = {
    id: 2,
    name: 'Panitia Baru',
    email: 'panitia@kirana.id',
    role: 'peserta',
    save: async () => { saved = true; },
  };
  state.userFindOneHandler = async () => participant;
  const resOk = createMockRes();
  await userController.promoteOrganizer({ body: { email: 'PANITIA@KIRANA.ID' } }, resOk, (err) => { throw err; });
  assert.equal(resOk.statusCode, 200);
  assert.equal(participant.role, 'penyelenggara');
  assert.equal(saved, true);
  assert.equal(resOk.body.data.role, 'penyelenggara');
});
