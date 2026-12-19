// Every Armenian string the business screens pass to t() must have an
// English and a Russian entry, or it shows in Armenian in those languages.
const fs = require('fs');
const path = require('path');
const { PHRASES } = require('../src/locales/phrases');

const ARMENIAN = /[Ա-֏]/;
const ROOT = path.join(__dirname, '../src/screens/app/business');

const sources = dir =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });

// t('…') with a plain single-quoted literal; JS escapes like \n are decoded.
const literals = text =>
  [...text.matchAll(/\bt\('((?:[^'\\\n]|\\.)*)'\)/g)].map(match =>
    JSON.parse(`"${match[1].replace(/"/g, '\\"').replace(/\\'/g, "'")}"`),
  );

// label="…", title="…" and the like: the shared components translate these.
const props = text =>
  [...text.matchAll(/\b(?:label|title|placeholder|emptyTitle|message)="([^"]*)"/g)].map(
    match => match[1],
  );

describe('business screen phrases', () => {
  const missing = [];
  let checked = 0;
  sources(ROOT).forEach(file => {
    const text = fs.readFileSync(file, 'utf8');
    [...literals(text), ...props(text)]
      .filter(value => ARMENIAN.test(value))
      .forEach(value => {
        checked += 1;
        const entry = PHRASES[value];
        if (!entry?.en || !entry?.ru) missing.push(`${path.relative(ROOT, file)}: ${value}`);
      });
  });

  it('finds the strings', () => {
    expect(checked).toBeGreaterThan(100);
  });

  it('has English and Russian for every t() string', () => {
    expect(missing).toEqual([]);
  });
});
