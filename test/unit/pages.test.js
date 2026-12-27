import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { COMPANY } from '../../src/editions/en/company.js';
import { EDITIONS } from '../../src/editions/index.js';
import en from '../../public/js/texts/en.js';
import pl from '../../public/js/texts/pl.js';

const HOST = 'https://asystent.helban.dev';
const PATHS = { pl: '/', en: '/en/' };
const read = (file) => readFileSync(new URL(`../../public/${file}`, import.meta.url), 'utf8');
const PAGES = { pl: read('index.html'), en: read('en/index.html') };

const keysOf = (texts) => Object.entries(texts).flatMap(([key, text]) => (typeof text === 'string' || Array.isArray(text) ? [key] : keysOf(text).map((inner) => `${key}.${inner}`)));

test('both languages have the same texts, none of them empty', () => {
  assert.deepEqual(keysOf(en).toSorted(), keysOf(pl).toSorted());
  for (const texts of [pl, en]) for (const text of [...Object.values(texts), ...Object.values(texts.errors)]) assert.ok(text.length > 0 || typeof text === 'object');
});

test('every text is used by the page', () => {
  const scripts = readdirSync(new URL('../../public/js/', import.meta.url)).filter((file) => file.endsWith('.js')).map((file) => read(`js/${file}`)).join('\n');
  for (const key of Object.keys(pl)) assert.match(scripts, new RegExp(`TEXTS\\.${key}\\b`), key);
});

test('the two pages are built alike', () => {
  const skeletonOf = (html) => [...html.slice(html.indexOf('<body>')).replace(/<svg.*?<\/svg>/gs, '').matchAll(/<(\/?\w+)((?: (?:id|class|type|name|for|data-question|maxlength|required)(?:="[^"]*")?)*)/g)].map(([tag]) => tag);
  assert.deepEqual(skeletonOf(PAGES.en), skeletonOf(PAGES.pl));
});

test('each page names itself and the other one the way search engines expect', () => {
  const sitemap = read('sitemap.xml');
  for (const [language, html] of Object.entries(PAGES)) {
    assert.match(html, new RegExp(`<html lang="${language}">`));
    assert.ok(html.includes(`<link rel="canonical" href="${HOST}${PATHS[language]}">`));
    assert.ok(html.includes(`<meta property="og:url" content="${HOST}${PATHS[language]}">`));
    const entry = sitemap.split('<url>').find((part) => part.includes(`<loc>${HOST}${PATHS[language]}</loc>`));
    for (const [hreflang, path] of [...Object.entries(PATHS), ['x-default', '/en/']]) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${hreflang}" href="${HOST}${path}">`), `${language}: ${hreflang}`);
      assert.ok(entry.includes(`hreflang="${hreflang}" href="${HOST}${path}"/>`), `sitemap, ${language}: ${hreflang}`);
    }
    const [, description] = html.match(/<meta name="description" content="([^"]+)">/);
    const [, title] = html.match(/<title>(.+)<\/title>/);
    assert.ok(title.length <= 60 && description.length <= 160, `${language}: ${title.length} and ${description.length} characters`);
  }
  assert.match(PAGES.pl, /<a class="language" href="\/en\/" hreflang="en"/);
  assert.match(PAGES.en, /<a class="language" href="\/" hreflang="pl"/);
});

test('a page tells the true number of documents, and the English one the name of the company', () => {
  for (const [language, html] of Object.entries(PAGES)) assert.match(html, new RegExp(`\\b${EDITIONS[language].documents.length} (?:dokumentów|documents)`));
  assert.ok(PAGES.en.includes(`<p class="company">${COMPANY}</p>`));
});

test('a page loads up front every module it needs', () => {
  const importsOf = (file) => [...read(file).matchAll(/from '\.\/(.+?)'/g)].map(([, path]) => `${file.slice(0, file.lastIndexOf('/') + 1)}${path}`);
  const needed = new Set();
  const follow = (file) => importsOf(file).filter((path) => !needed.has(path)).forEach((path) => { needed.add(path); follow(path); });
  follow('js/app.js');
  for (const html of Object.values(PAGES)) assert.deepEqual([...html.matchAll(/rel="modulepreload" href="\/(.+?)"/g)].map(([, path]) => path).toSorted(), [...needed].toSorted());
});
