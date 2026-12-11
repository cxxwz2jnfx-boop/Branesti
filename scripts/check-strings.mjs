import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIACRITIC_REGEX = /[\u0102\u0103\u00C2\u00E2\u00CE\u00EE\u0218\u0219\u021A\u021B\u015E\u015F\u0162\u0163]/g;

// Obvious English UI phrases that should never leak into Romanian string values
const FORBIDDEN_ENGLISH_PHRASES = [
  /\bNew Game\b/,
  /\bContinue Game\b/,
  /\bMain Menu\b/,
  /\bGame Over\b/,
  /\bPress E to\b/i,
  /\bSave to Desktop\b/i,
  /\bBack to Game\b/i,
  /\bResume Game\b/i,
  /\bQuit to Desktop\b/i,
  /\bPhoto Gallery\b/i,
  /\bNight Vision\b/,
  /\bSafe House\b/,
  /\bYou Died\b/i,
  /\bClick to continue\b/i,
  /\bLoading\.\.\./,
];

const SCAN_DIRS = ['src', 'electron'];
const SCAN_FILES = ['index.html'];
const EXTENSIONS = new Set(['.ts', '.js', '.cjs', '.mjs', '.html', '.css']);

function walk(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'data' || entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, results);
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      results.push(full);
    }
  }
  return results;
}

const files = [
  ...SCAN_FILES.map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
  ...SCAN_DIRS.flatMap((d) => walk(path.join(ROOT, d))),
];

const errors = [];

for (const file of files) {
  const rel = path.relative(ROOT, file);
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const found = line.match(DIACRITIC_REGEX);
    if (found) {
      errors.push(
        `${rel}:${idx + 1} - Found diacritic character(s) (${found.join(', ')}). Use plain ASCII Romanian without diacritics.`
      );
    }
  });

  if (rel.replace(/\\/g, '/') === 'src/config/Strings_RO.ts' || rel === 'index.html') {
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
      for (const re of FORBIDDEN_ENGLISH_PHRASES) {
        if (re.test(line)) {
          errors.push(`${rel}:${idx + 1} — Obvious English UI leftover matched ${re}: ${trimmed}`);
        }
      }
    });
  }
}

if (errors.length > 0) {
  console.error('check-strings FAILED:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}

console.log(`check-strings OK (${files.length} files verified, 0 diacritic chars, 0 English UI leaks).`);
