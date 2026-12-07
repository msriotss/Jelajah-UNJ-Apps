import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  entities: Record<string, unknown>;
  firestore: Record<string, { schema: { $ref: string }; description: string }>;
};

test('firestore.rules mengaktifkan rules_version 2 dan default deny global', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);
});

test('setiap koleksi di firebase-blueprint.json memiliki match block di firestore.rules', () => {
  const collections = Object.keys(blueprint.firestore);
  for (const colPath of collections) {
    const matchTarget = colPath.replace(/\{[^}]+\}/g, (m) => m);
    assert.ok(
      rulesText.includes(`match ${matchTarget}`),
      `Koleksi ${colPath} belum memiliki match block di firestore.rules`,
    );
  }
});

test('Dirty Dozen guards: isValidId, isEmailVerified, hasOnly, request.time, PII isolation, dan anti-self-admin aktif', () => {
  // 1 & 2: Email verification + signed-in check
  assert.match(rulesText, /function isEmailVerified\(\)\s*\{[\s\S]*request\.auth\.token\.email_verified == true/);
  // 3: Identity integrity on komasan create + immutable authorUid
  assert.match(rulesText, /data\.authorUid == request\.auth\.uid/);
  assert.match(rulesText, /incoming\(\)\.authorUid == existing\(\)\.authorUid/);
  // 4: Initial state locking on komasan create
  assert.match(rulesText, /data\.status == 'baru'/);
  assert.match(rulesText, /data\.catatanAdmin == null/);
  // 5: Shadow field protection (hasAll + hasOnly + affectedKeys().hasOnly)
  assert.match(rulesText, /data\.keys\(\)\.hasAll/);
  assert.match(rulesText, /data\.keys\(\)\.hasOnly/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly/);
  // 6: Server timestamp enforcement
  assert.match(rulesText, /data\.createdAt == request\.time/);
  assert.match(rulesText, /data\.updatedAt == request\.time/);
  // 7: PII isolation on komasan get & list
  assert.match(rulesText, /allow get:[\s\S]*?isAdmin\(\) \|\| existing\(\)\.authorUid == request\.auth\.uid/);
  assert.match(rulesText, /allow list:[\s\S]*?isAdmin\(\) \|\| existing\(\)\.authorUid == request\.auth\.uid/);
  // 8-10: Admin-only updates/writes for campus data and komasan moderation
  assert.match(rulesText, /match \/calibrated_locations\/\{lokasiId\}[\s\S]*isAdmin\(\)/);
  assert.match(rulesText, /match \/bubbleNotes\/\{lokasiId\}[\s\S]*isAdmin\(\)/);
  assert.match(rulesText, /match \/config\/\{configId\}[\s\S]*isAdmin\(\)/);
  assert.match(rulesText, /match \/konfigurasi\/\{configId\}[\s\S]*isAdmin\(\)/);
  // 11: Self-assigned admin blocked
  assert.match(rulesText, /match \/admins\/\{uid\}[\s\S]*allow list, create, update, delete:\s*if false;/);
  // 12: ID poisoning guard & string size bounds
  assert.match(rulesText, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  assert.match(rulesText, /data\.pesan\.size\(\) >= 10 &&[\s\S]*data\.pesan\.size\(\) <= 500/);
});
