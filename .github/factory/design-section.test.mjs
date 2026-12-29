// Tests of design-section.mjs. Run: node --test .github/factory/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedImages, designSection } from './design-section.mjs';

const opts = { repo: 'owner/shortee' };
const at = (commit, file) => `https://github.com/owner/shortee/blob/${commit}/memento/${file}?raw=true`;

test('no changed image gives no section', () => {
  assert.equal(designSection({ spec: 'memento/app.plain', resources: [{ file: 'resources/a.md', kind: 'new' }] }, 'b', 'a', opts), '');
  assert.equal(designSection({ spec: 'memento/app.plain' }, 'b', 'a', opts), '');
});

test('changed, new and deleted mockups are shown before and after', () => {
  const text = designSection({
    spec: 'memento/app.plain',
    resources: [
      { file: 'resources/design/home.png', kind: 'changed', image: 'png' },
      { file: 'resources/design/about.png', kind: 'new', image: 'png' },
      { file: 'resources/design/old.png', kind: 'deleted' },
      { file: 'resources/notes.md', kind: 'changed' },
    ],
  }, 'b111', 'a222', opts);
  assert.match(text, /^3 mockups of the memento changed\./);
  const rows = text.split('\n').filter((l) => l.startsWith('| `'));
  assert.deepEqual(rows.map((r) => r.slice(0, r.indexOf('<br>'))), ['| `about`', '| `home`', '| `old`']);
  assert.ok(rows[0].includes('| (none) |') && rows[0].includes(at('a222', 'resources/design/about.png')));
  assert.ok(rows[1].includes(at('b111', 'resources/design/home.png')) && rows[1].includes(at('a222', 'resources/design/home.png')));
  assert.ok(rows[2].includes(at('b111', 'resources/design/old.png')) && rows[2].includes('(deleted)'));
});

test('the images of a git diff, as resources of the memento folder', () => {
  const diff = ['M\tmemento/resources/design/home.png', 'A\tmemento/resources/design/new.jpg', 'D\tmemento/resources/design/old.png',
    'M\tmemento/shortee.plain', 'M\tmementoX/a.png', ''].join('\n');
  const check = changedImages(diff, 'memento/');
  assert.deepEqual(check.resources, [
    { file: 'resources/design/home.png', kind: 'changed', image: 'png' },
    { file: 'resources/design/new.jpg', kind: 'new', image: 'jpeg' },
    { file: 'resources/design/old.png', kind: 'deleted', image: 'png' },
  ]);
  assert.ok(designSection(check, 'b', 'a', opts).includes(at('a', 'resources/design/new.jpg')));
});
