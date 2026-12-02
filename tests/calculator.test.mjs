import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const Evaluator = require(path.join(root, 'js', 'evaluator.js'));
const Formatter = require(path.join(root, 'js', 'formatter.js'));
const Storage = require(path.join(root, 'js', 'storage.js'));

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('basic arithmetic and operator precedence', () => {
  assert.equal(Evaluator.evaluate('2 + 3 * 4'), 14);
  assert.equal(Evaluator.evaluate('(2 + 3) * 4'), 20);
  assert.equal(Evaluator.evaluate('10 − 3 × 2 ÷ 4'), 8.5);
  assert.equal(Evaluator.evaluate('10 % 3'), 1);
  assert.equal(Formatter.roundAccurately(Evaluator.evaluate('0.1 + 0.2')), 0.3);
});

test('unary operators and right-associative exponentiation', () => {
  assert.equal(Evaluator.evaluate('-5 + 12'), 7);
  assert.equal(Evaluator.evaluate('--5'), 5);
  assert.equal(Evaluator.evaluate('-2^2'), -4);
  assert.equal(Evaluator.evaluate('(-2)^2'), 4);
  assert.equal(Evaluator.evaluate('2^-2'), 0.25);
  assert.equal(Evaluator.evaluate('2^3^2'), 512);
});

test('implicit multiplication and constants', () => {
  assert.equal(Evaluator.evaluate('2(3 + 4)'), 14);
  assert.equal(Evaluator.evaluate('(1 + 2)(3 + 4)'), 21);
  assert.ok(Math.abs(Evaluator.evaluate('2π') - 2 * Math.PI) < 1e-12);
  assert.ok(Math.abs(Evaluator.evaluate('2e') - 2 * Math.E) < 1e-12);
  assert.equal(Evaluator.evaluate('3sin(30)', { angleUnit: 'DEG' }), 1.5);
});

test('scientific functions in DEG and RAD modes', () => {
  assert.equal(Evaluator.evaluate('sin(30)', { angleUnit: 'DEG' }), 0.5);
  assert.equal(Evaluator.evaluate('cos(90)', { angleUnit: 'DEG' }), 0);
  assert.equal(Evaluator.evaluate('tan(45)', { angleUnit: 'DEG' }), 1);
  assert.equal(Evaluator.evaluate('asin(0.5)', { angleUnit: 'DEG' }), 30);
  assert.equal(Evaluator.evaluate('acos(0.5)', { angleUnit: 'DEG' }), 60);
  assert.equal(Evaluator.evaluate('atan(1)', { angleUnit: 'DEG' }), 45);

  assert.equal(Evaluator.evaluate('sin(pi / 2)', { angleUnit: 'RAD' }), 1);
  assert.equal(Evaluator.evaluate('cos(pi)', { angleUnit: 'RAD' }), -1);
  assert.ok(Math.abs(Evaluator.evaluate('asin(1)', { angleUnit: 'RAD' }) - Math.PI / 2) < 1e-12);
});

test('logarithms, roots, powers, hyperbolic functions, and factorial', () => {
  assert.equal(Evaluator.evaluate('sqrt(144)'), 12);
  assert.equal(Evaluator.evaluate('√(81)'), 9);
  assert.equal(Evaluator.evaluate('cbrt(27)'), 3);
  assert.equal(Evaluator.evaluate('log(1000)'), 3);
  assert.equal(Evaluator.evaluate('ln(e)'), 1);
  assert.equal(Evaluator.evaluate('exp(0)'), 1);
  assert.equal(Evaluator.evaluate('pow10(3)'), 1000);
  assert.equal(Evaluator.evaluate('abs(-42.5)'), 42.5);
  assert.equal(Evaluator.evaluate('sinh(0)'), 0);
  assert.equal(Evaluator.evaluate('cosh(0)'), 1);
  assert.equal(Evaluator.evaluate('tanh(0)'), 0);
  assert.equal(Evaluator.evaluate('0!'), 1);
  assert.equal(Evaluator.evaluate('5!'), 120);
  assert.equal(Evaluator.evaluate('-3!'), -6);
  assert.equal(Evaluator.balanceParentheses('sin(30'), 'sin(30)');
});

test('invalid expressions and domain errors are rejected safely', () => {
  const invalidCases = [
    ['', /Empty/],
    ['   ', /Empty/],
    ['5 / 0', /divide by zero/i],
    ['5 % 0', /divide by zero/i],
    ['tan(90)', /Undefined tangent/i],
    ['sqrt(-1)', /negative/i],
    ['ln(0)', /positive/i],
    ['ln(-4)', /positive/i],
    ['log(0)', /positive/i],
    ['asin(1.5)', /domain/i],
    ['acos(-2)', /domain/i],
    ['(-3)!', /non-negative integer/i],
    ['2.5!', /non-negative integer/i],
    ['171!', /out of range/i],
    ['(2 + 3', /Mismatched/i],
    ['2 + 3)', /Mismatched/i],
    ['2 + * 3', /Invalid operator/i],
    ['2 +', /Invalid expression/i],
    ['foo(10)', /Unknown identifier/i],
    ['2 $ 3', /Unexpected character/i],
    ['1.2.3', /Invalid number/i],
  ];

  for (const [expr, pattern] of invalidCases) {
    assert.throws(
      () => Evaluator.evaluate(expr, { angleUnit: 'DEG' }),
      pattern,
      `Expected error for expression: ${expr}`
    );
  }
});

test('formatter handles rounding, commas, scientific notation, and errors', () => {
  assert.equal(Formatter.roundAccurately(0.1 + 0.2), 0.3);
  assert.equal(Formatter.roundAccurately(-1e-15), 0);
  assert.equal(Formatter.roundAccurately(NaN), 'Error');
  assert.equal(Formatter.roundAccurately(Infinity), 'Error');

  assert.equal(Formatter.formatNumber('1234567.89'), '1,234,567.89');
  assert.equal(Formatter.formatNumber('-10000'), '-10,000');
  assert.equal(Formatter.formatNumber('12.'), '12.');
  assert.equal(Formatter.formatNumber('Error'), 'Error');
  assert.match(Formatter.formatNumber('1.5e+20'), /^1\.5e\+20$/i);
  assert.equal(Formatter.formatExpressionForDisplay('2*pi+sqrt(9)/3'), '2×π+√(9)÷3');
});

test('storage safely persists, loads, and clears history and settings', () => {
  const mockStore = createMemoryStorage();
  let list = Storage.loadHistory(mockStore);
  assert.deepEqual(list, []);

  list = Storage.addHistoryEntry(list, { expression: '2 + 3', result: '5', rawResult: '5' }, mockStore);
  list = Storage.addHistoryEntry(list, { expression: '6 × 7', result: '42', rawResult: '42' }, mockStore);
  assert.equal(list.length, 2);
  assert.equal(Storage.loadHistory(mockStore)[0].result, '42');

  list = Storage.clearHistory(mockStore);
  assert.deepEqual(list, []);
  assert.deepEqual(Storage.loadHistory(mockStore), []);

  // Corrupted JSON falls back cleanly
  const badStore = createMemoryStorage({ [Storage.KEYS.HISTORY]: '{not-valid-json' });
  assert.deepEqual(Storage.loadHistory(badStore), []);

  // Theme / angle settings
  Storage.saveSetting(Storage.KEYS.THEME, 'light', mockStore);
  assert.equal(Storage.loadSetting(Storage.KEYS.THEME, 'dark', ['dark', 'light'], mockStore), 'light');
  assert.equal(Storage.loadSetting('missing', 'DEG', ['DEG', 'RAD'], mockStore), 'DEG');
});

test('scientific notation E vs Euler constant e', () => {
  assert.equal(Evaluator.evaluate('2E3'), 2000);
  assert.equal(Evaluator.evaluate('2E-4'), 0.0002);
  assert.equal(Evaluator.evaluate('1.5e+2'), 150);
  assert.ok(Math.abs(Evaluator.evaluate('2*e*3') - 6 * Math.E) < 1e-12);
  assert.ok(Math.abs(Evaluator.evaluate('2×e×3') - 6 * Math.E) < 1e-12);
  assert.throws(() => Evaluator.evaluate('2E'), /Incomplete scientific exponent/i);
  assert.throws(() => Evaluator.evaluate('2E+'), /Incomplete scientific exponent/i);
});

test('no eval() or Function() constructor is used anywhere in the codebase', () => {
  const files = [
    'index.html',
    'script.js',
    'app.py',
    path.join('js', 'evaluator.js'),
    path.join('js', 'formatter.js'),
    path.join('js', 'storage.js'),
  ];
  for (const rel of files) {
    const raw = readFileSync(path.join(root, rel), 'utf8');
    // Strip JS/Python comments & docstrings before checking for eval() / new Function()
    const codeOnly = raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/"""[\s\S]*?"""/g, '')
      .replace(/^\s*#.*$/gm, '');
    assert.doesNotMatch(codeOnly, /\beval\s*\(/, `${rel} must not call eval()`);
    assert.doesNotMatch(codeOnly, /\bnew\s+Function\s*\(/, `${rel} must not use new Function()`);
  }
});
