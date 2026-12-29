import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function listSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.(js|jsx|css)$/.test(entry.name) ? [full] : [];
  });
}

test('aset brand SVG KIRANA tersedia dan valid', () => {
  for (const filename of ['kirana-icon.svg', 'kirana-logo.svg']) {
    const fullPath = path.join(rootDir, 'public', 'brand', filename);
    assert.equal(fs.existsSync(fullPath), true, `${filename} harus ada`);
    const content = fs.readFileSync(fullPath, 'utf8');
    assert.match(content, /<svg[\s>]/i);
    assert.match(content, /<\/svg>/i);
  }
});

test('tidak ada teks Kabupaten ABC tersisa di kirana-frontend/src/', () => {
  const files = listSourceFiles(path.join(rootDir, 'src'));
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(content, /Kabupaten ABC/i, `Ditemukan di ${file}`);
  }
});

test('App.jsx menerapkan lazy loading DashboardPage dan proteksi /my-bookings', () => {
  const appCode = fs.readFileSync(path.join(rootDir, 'src', 'App.jsx'), 'utf8');
  assert.match(appCode, /lazy\(\(\)\s*=>\s*import\(['"]\.\/pages\/DashboardPage['"]\)\)/);
  assert.match(appCode, /path="\/my-bookings"/);
  assert.match(appCode, /<ProtectedRoute>/);
  assert.match(appCode, /<ProtectedAdminRoute>/);
});

test('RegisterPage memuat persetujuan UU PDP dan api.js menangani auto-logout 401', () => {
  const registerCode = fs.readFileSync(
    path.join(rootDir, 'src', 'pages', 'RegisterPage.jsx'),
    'utf8'
  );
  assert.match(registerCode, /consentPdp/);
  assert.match(registerCode, /UU No\. 27 Tahun 2022/);

  const apiCode = fs.readFileSync(path.join(rootDir, 'src', 'services', 'api.js'), 'utf8');
  assert.match(apiCode, /status === 401/);
  assert.match(apiCode, /removeItem\(['"]kirana_token['"]\)/);
  assert.match(apiCode, /\/events\/venues/);
});
