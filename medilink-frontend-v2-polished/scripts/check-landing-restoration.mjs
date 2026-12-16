import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Signature is shared by the homepage and persona pages. Keep the underlying static assets intact.
const reference = '60c8e06';
const base = (process.argv[2] || 'http://localhost:3100').replace(/\/$/, '');
const pages = { '/': 'landing.html', '/remplacement-medical': 'landing-medecin.html', '/trouver-medecin-remplacant': 'landing-etablissement.html' };
const originalAssets = new Set();
const visibleText = html => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
function sectionMarkup(html, id, path) {
  const opening = new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>`, 'g');
  const matches = [...html.matchAll(opening)];
  assert.equal(matches.length, 1, `${path}: exactly one ${id} section`);
  const start = matches[0].index;
  const tags = /<\/?section\b[^>]*>/g;
  tags.lastIndex = start;
  let depth = 0;
  for (let token; (token = tags.exec(html));) {
    depth += token[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(start, tags.lastIndex);
  }
  assert.fail(`${path}: ${id} section has a matching closing tag`);
}
function assertPersonaBrief(html, path) {
  const candidate = path === '/remplacement-medical';
  const requiredSections = candidate
    ? ['parcours', 'echanges', 'documents', 'faq']
    : ['vivier', 'activite', 'documents', 'paiement', 'tarifs', 'faq'];
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  const navigation = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(main && navigation, `${path}: navigation and main content are present`);
  assert.equal([...html.matchAll(/<h1\b/g)].length, 1, `${path}: exactly one page heading`);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, `${path}: unique HTML IDs`);
  const sectionIds = [...main.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(sectionIds.filter(id => id !== 'hero'), requiredSections, `${path}: requested section order`);
  for (const id of requiredSections) {
    assert.match(sectionMarkup(main, id, path), /<h2\b[^>]*>[\s\S]+?<\/h2>/, `${path}: ${id} has a visible heading`);
  }
  for (const [, id] of html.matchAll(/<a\b[^>]*\bhref="#([^"]+)"/g)) {
    assert.ok(ids.includes(id), `${path}: local link #${id} targets an existing element`);
  }
  for (const [name, markup] of [['navigation', navigation], ['main', main]]) {
    const primaryLinks = [...markup.matchAll(/<a\b[^>]*\bclass="[^"]*\bbtn-(?:primary|teal)\b[^"]*"[^>]*>[\s\S]*?<\/a>/g)];
    assert.ok(primaryLinks.length, `${path}: ${name} has a primary demo action`);
    for (const [link] of primaryLinks) assert.match(link, /\bhref="\/demo"/, `${path}: ${name} primary actions lead to the demo`);
    if (name === 'navigation') {
      for (const [link] of primaryLinks) assert.match(visibleText(link), /^Demander une démo\b/, `${path}: menu demo label`);
    }
  }
  const hero = main.slice(0, main.indexOf('</section>') + '</section>'.length);
  assert.match(hero, /<h1\b/, `${path}: heading remains in the first hero section`);
  assert.match(hero, /<a\b[^>]*\bhref="\/demo"[^>]*>[\s\S]*?Demander une démo[\s\S]*?<\/a>/, `${path}: hero demo action`);

  const previews = [...main.matchAll(/<figure\b[^>]*data-interface-preview="([^"]+)"[^>]*>[\s\S]*?<\/figure>/g)];
  assert.deepEqual(previews.map(match => match[1]), candidate ? ['search', 'offer', 'messages', 'documents'] : ['candidates', 'report', 'documents'], `${path}: all native screenshots retained in their original order`);
  for (const [preview] of previews) {
    assert.match(preview, /persona-interface-capture ml-interface-preview/, `${path}: native screenshot with responsive phone presentation`);
    assert.equal([...preview.matchAll(/<picture\b/g)].length, 1, `${path}: one responsive picture per screenshot`);
    assert.equal([...preview.matchAll(/<img\b/g)].length, 1, `${path}: no duplicated screenshot image`);
    assert.match(preview, /<picture\b[^>]*tabindex="0"[^>]*role="group"[^>]*aria-label="[^"]*aperçu défilable sur mobile"/, `${path}: mobile screenshot supports keyboard scrolling`);
    for (const decoration of ['screen', 'status', 'island', 'home', 'buttons']) {
      assert.equal([...preview.matchAll(new RegExp(`class="ml-device-${decoration}"`, 'g'))].length, 1, `${path}: one mobile phone ${decoration}`);
    }
    assert.match(preview, /<source\b[^>]*\bsrcset="\/landing-assets\/(?:persona-)?interface\/[^"\s]+-mobile\.webp(?:\?[^"\s]*)?/, `${path}: native mobile WebP capture`);
    assert.match(preview, /<img\b[^>]*\bsrc="\/landing-assets\/(?:persona-)?interface\/[^"\s]+-desktop\.webp(?:\?[^"\s]*)?/, `${path}: native desktop WebP capture`);
    assert.match(preview, /\balt="[^"]+"/, `${path}: accessible screenshot`);
    assert.match(preview, /ficti(?:f|ve)|illustrati(?:f|ve|on)/i, `${path}: fictional data disclosed`);
  }
  assert.doesNotMatch(main, /ml-device-(?:camera|base)|ml-macos-/, `${path}: no laptop decoration`);
  assert.match(hero, /<div class="persona-photo-frame"><img src="\/landing-assets\/hero-medecin\.png"[^>]*alt="[^"]+"/, `${path}: hero photograph and accessible description retained`);
  const faq = sectionMarkup(main, 'faq', path);
  assert.ok([...faq.matchAll(/<details\b/g)].length >= 3, `${path}: useful expandable FAQ`);
  if (!candidate) {
    const payment = visibleText(sectionMarkup(main, 'paiement', path));
    assert.match(payment, /prélèvement automatique/i, `${path}: requested automatic debit topic`);
    const pricing = visibleText(sectionMarkup(main, 'tarifs', path));
    assert.match(pricing, /\b39,99\s*€/, `${path}: approved success price`);
    assert.match(pricing, /\b99\s*€/, `${path}: approved monthly price`);
    assert.match(pricing, /réussite/i, `${path}: success plan`);
    assert.match(pricing, /illimité/i, `${path}: unlimited plan`);
    assert.match(pricing, /mois/i, `${path}: monthly subscription period`);
  }
}
function assertHomepage(html) {
  assert.match(html, /<body class="signature">/);
  assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/);
  assert.doesNotMatch(html, /(?:href|src)="\/(?:signature|landing-process\.js|landing-special\.js)"/);
  assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
  assert.equal(visibleText(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] || ''), 'La plateforme de remplacement conçue avec et pour les médecins généralistes');
  assert.match(html, /<img\b[^>]*class="consultation"[^>]*src="[^"]*hero-medecin\.[^"]+\.png[^"]*"/);
  const hero = html.match(/<section class="cover-story"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(hero);
  assert.ok(visibleText(hero).includes('Conçu avec des médecins généralistes'));
  assert.doesNotMatch(hero, /class="booking"|Cabinet des Tilleuls|Remplacement confirmé/i);
  const links = [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
  for (const href of ['/', '/demo', '/guides', '/tarifs', '/login', '/remplacement-medical', '/trouver-medecin-remplacant', '#fonctionnement']) {
    assert.ok(links.includes(href), `homepage link to ${href}`);
  }
  assert.match(html, /id="matching"/, 'legacy pricing footer links still reach the process');
  const process = sectionMarkup(html, 'fonctionnement', '/');
  assert.equal([...process.matchAll(/role="tab"/g)].length, 3);
  assert.equal([...process.matchAll(/role="tabpanel"/g)].length, 3);
  const criteria = process.slice(process.indexOf('id="ml-panel-criteria"'), process.indexOf('id="ml-panel-matching"'));
  assert.deepEqual([...criteria.matchAll(/data-frame="([^"]+)"/g)].map(match => match[1]),
    ['Disponibilités et secteur', 'Conditions d’exercice', 'Carte', 'Contrat'],
    'Matchez compares both profiles before revealing the map and the conversation');
  const pairs = [...criteria.matchAll(/<div class="criteria-pair"[^>]*>([\s\S]*?)<\/div>/g)];
  assert.equal(pairs.length, 6);
  for (const [, pair] of pairs) {
    assert.match(pair, /<b>[^<]+<\/b>\s*<span class="tick"[\s\S]*?<\/span>\s*<b>[^<]+<\/b>/, 'each match connects the doctor and practice values');
  }
  const matchText = visibleText(criteria);
  for (const point of ['Remplaçant', 'Cabinet', 'Secteur', 'Spécialité', 'Logiciel', 'Horaires', 'Patientèle', 'Cadre', 'rétrocession', 'sous 7 jours', 'Contrat partagé']) {
    assert.ok(matchText.includes(point), `Matchez explains ${point}`);
  }
  for (const point of ['Si nécessaire', 'Secrétariat', 'Règlement enregistré', '90 consultations', 'Transmissions réunies']) {
    assert.ok(visibleText(process).includes(point), `Mission example includes ${point}`);
  }
  const walkthrough = sectionMarkup(html, 'plateforme', '/');
  assert.doesNotMatch(walkthrough, /mobile-tour|phone-switch|<button\b/);
  const directory = new URL('../public/landing-assets/interface/', import.meta.url);
  const { assets } = JSON.parse(readFileSync(new URL('manifest.json', directory), 'utf8'));
  const sections = { continuite: 'mission', communication: 'messages', dossier: 'documents' };
  const ids = [...walkthrough.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids, ['plateforme', ...Object.keys(sections)]);
  for (const [id, view] of Object.entries(sections)) {
    const section = sectionMarkup(walkthrough, id, '/');
    assert.match(section, /<h2\b[^>]*>.+?<\/h2><p>.+?<\/p>/);
    assert.equal([...section.matchAll(/<li>/g)].length, 3);
    assert.match(section, /<source media="\(max-width: 600px\)"/);
    const desktop = assets.find(asset => asset.name === view && asset.device === 'desktop');
    assert.equal(desktop.sourceScale, 2);
    assert.equal(desktop.crop.clippedBottom, false);
    const digest = createHash('sha256').update(readFileSync(new URL(desktop.files[1], directory))).digest('hex');
    assert.equal(digest, desktop.sha256);
    for (const file of desktop.files) assert.ok(section.includes(`/landing-assets/interface/${file}?v=${digest.slice(0, 12)}`));
    assert.ok(section.includes(`/landing-assets/walkthrough/${view}-mobile@2x.webp`));
  }
  assert.ok([...sectionMarkup(html, 'faq', '/').matchAll(/<details\b/g)].length >= 3);
  assert.match(html, /© 2026 Mely/);
}

for (const [path, file] of Object.entries(pages)) {
  const original = execFileSync('git', ['show', `${reference}:medilink-frontend-v2-polished/public/${file}`], { encoding: 'utf8' });
  const response = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, path);
  const actual = await response.text();
  const styles = html => [...html.matchAll(/<link\b[^>]*>/g)].map(match => match[0]).filter(tag => /rel="stylesheet"/.test(tag)).flatMap(tag => tag.match(/href="(\/landing-[^"]+\.css)"/)?.[1] || []);
  styles(original).forEach(asset => originalAssets.add(asset));
  [...original.matchAll(/<script src="(\/landing-[^"]+\.js)"/g)].forEach(match => originalAssets.add(match[1]));
  if (path === '/') {
    assertHomepage(actual);
    console.log('PASS /: Mely Signature homepage, links, three animated stages, device previews and FAQ');
    continue;
  }
  assertPersonaBrief(actual, path);
  const guideLinks = [...actual.matchAll(/<a\b[^>]*data-guides-link="(desktop|mobile)"[^>]*>[\s\S]*?<\/a>/g)];
  assert.deepEqual(guideLinks.map(match => match[1]), ['desktop', 'mobile'], `${path}: desktop and mobile guide links`);
  for (const [link] of guideLinks) {
    assert.match(link, /href="\/guides"/, `${path}: guide link destination`);
    assert.match(link, />Guides pratiques(?: |<\/a>)/, `${path}: guide link label`);
  }
  assert.deepEqual(styles(actual), styles(original), `${path}: original stylesheet order`);
  assert.doesNotMatch(actual, /seo-launch-note|seo-resources|href="\/landing-seo\.css"/, `${path}: no SEO layout additions`);
  assert.match(actual, /href="\/landing-special\.js" as="script"/, `${path}: original reveal script queued by Next.js`);
  console.log(`PASS ${path}: requested sections, demo actions, preserved photograph, responsive native screenshots with mobile phones and FAQ verified`);
}
for (const asset of originalAssets) {
  const original = execFileSync('git', ['show', `${reference}:medilink-frontend-v2-polished/public${asset}`], { encoding: 'utf8' });
  const response = await fetch(base + asset, { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, asset);
  const rendered = (await response.text()).replaceAll('\r\n', '\n');
  assert.equal(rendered.trimEnd(), original.replaceAll('\r\n', '\n').trimEnd(), `${asset}: unchanged from original`);
}
console.log(`PASS ${originalAssets.size} original stylesheets and scripts preserved`);
