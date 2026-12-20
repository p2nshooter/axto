// Hadith reader voices (owner, 18 Dec 2026): the Arabic voice lives on the device, so the reader must recognise it however the
// engine writes the language, and say how to get one when it is missing. Indonesian stays strictly Indonesian (never Malay).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const APP = readFileSync(new URL('../../../mahakarya/kanvas-hadits/app.js', import.meta.url), 'utf8');
const blok = APP.split('// <suara-arab>')[1]?.split('// </suara-arab>')[0];
assert.ok(blok, 'the voice helpers must stay between the <suara-arab> markers');
const { pilihSuara, jenisPerangkat } = new Function(`${blok}\nreturn { pilihSuara, jenisPerangkat };`)();
const v = (name, lang, localService = true) => ({ name, lang, localService });

test('an Arabic voice is found however the engine writes the language', () => {
  for (const lang of ['ar', 'ar-SA', 'ar_EG', 'ar-XA', 'AR-ae', 'ara-SAU', 'ara_SA']) {
    assert.equal(pilihSuara([v('x', 'en-US'), v('arabic', lang)], 'ar-SA')?.name, 'arabic', lang);
  }
  assert.equal(pilihSuara([v('a', 'en-US'), v('b', 'id-ID')], 'ar-SA'), null);
  assert.equal(pilihSuara([], 'ar-SA'), null);
});

test('the best Arabic voice wins: exact ar-SA, then Google/natural, then on-device', () => {
  const eg = v('Arabic Egypt', 'ar-EG'), sa = v('Arabic Saudi', 'ar-SA'), gg = v('Google العربية', 'ar-XA', false);
  assert.equal(pilihSuara([eg, gg, sa], 'ar-SA').name, 'Arabic Saudi');
  assert.equal(pilihSuara([eg, gg], 'ar-SA').name, 'Google العربية');
  assert.equal(pilihSuara([v('Plain', 'ar-EG', false), v('Plain local', 'ar-EG', true)], 'ar-SA').name, 'Plain local');
});

test('Indonesian stays Indonesian: three-letter and legacy codes count, Malay never does', () => {
  for (const lang of ['id-ID', 'id', 'in_ID', 'ind-IDN', 'ind_ID']) assert.ok(pilihSuara([v('x', lang)], 'id-ID'), lang);
  for (const lang of ['ms-MY', 'zlm-MYS', 'msa', 'ms']) assert.equal(pilihSuara([v('x', lang)], 'id-ID'), null, lang);
});

test('the device type decides which steps are shown', () => {
  assert.equal(jenisPerangkat('Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36'), 'android');
  assert.equal(jenisPerangkat('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'), 'ios');
  assert.equal(jenisPerangkat('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124'), 'lain');
});

test('a missing Arabic voice is explained in both languages, and the notice can be closed', () => {
  for (const kunci of ['bantuJudul', 'bantuAndroid', 'bantuIos', 'bantuLain', 'bantuToko']) {
    assert.equal(APP.split(`${kunci}:`).length - 1, 2, `${kunci} is missing in one of the two languages`);
  }
  assert.match(APP, /function bantuanSuaraArab\(/);
  assert.match(APP, /if \(lang === 'ar' && adaTts\(\)\) bantuanSuaraArab\(\);/);
  assert.match(APP, /el\.querySelector\('button'\)\.addEventListener\('click', \(\) => el\.remove\(\)\)/);
});
