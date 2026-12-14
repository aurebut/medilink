import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

// Preserve the original homepage and public assets; validate the requested persona briefs separately.
const reference = '60c8e06';
const base = (process.argv[2] || 'http://localhost:3100').replace(/\/$/, '');
const pages = { '/': 'landing.html', '/remplacement-medical': 'landing-medecin.html', '/trouver-medecin-remplacant': 'landing-etablissement.html' };
const originalAssets = new Set();
const normalize = html => html.replaceAll('\r\n', '\n').replaceAll('/landing-medecin.html', '/remplacement-medical').replaceAll('/landing-etablissement.html', '/trouver-medecin-remplacant').replaceAll('/landing.html', '/').trim();
function normalizeRequestedHomeCopy(html, updated) {
  html = html.replace(/<span class="title-accent">([^<]+)<\/span>/g, '$1');
  const missionClosing = /^ *<p class="ml-continuity-connection">[^\n]*?<\/p>\r?\n/gm;
  assert.equal([...html.matchAll(missionClosing)].length, updated ? 0 : 1, 'requested removal of the repeated mission sentence and its icon');
  html = html.replace(missionClosing, '');
  const processNote = /^ *<p class="ml-process-note">[^\n]*?<\/p>\r?\n/gm;
  assert.equal([...html.matchAll(processNote)].length, updated ? 0 : 1, 'requested removal of the process closing note');
  html = html.replace(processNote, '');
  const contributorsNote = /^ *<p class="ml-testimonials-note">[^\n]*?<\/p>\r?\n/gm;
  assert.equal([...html.matchAll(contributorsNote)].length, updated ? 0 : 1, 'requested removal of the contributors placeholder note');
  html = html.replace(contributorsNote, '');
  const heroPath = /^ *<ol class="hero-path"[^>]*>[\s\S]*?<\/ol>\r?\n/gm;
  assert.equal([...html.matchAll(heroPath)].length, updated ? 0 : 1, 'requested removal of the three links below the hero photo');
  html = html.replace(heroPath, '');
  const heroCaption = /^ *<figcaption class="hero-photo-caption"><span>Dates, conditions, transmissions\.<\/span><strong>Un remplacement se prépare dans les détails\.<\/strong><\/figcaption>\r?\n/gm;
  assert.equal([...html.matchAll(heroCaption)].length, updated ? 0 : 1, 'requested removal of both texts over the hero photo');
  html = html.replace(heroCaption, '');
  // Approved copy, including the actual mission-step UI replacing the fictional clinical report.
  const replacements = [
    [
      "Le suivi du remplacement en temps réel",
      "Le suivi du remplacement"
    ],
    [
      "Consultations réalisées, résultats attendus, situations à suivre : le compte rendu évolue en temps réel. Médecin remplaçant ou remplacé, consultez les informations de la mission au moment où vous en avez besoin.",
      "Dates confirmées, avancement, documents et rétrocession : retrouvez les étapes de votre remplacement et les informations utiles au même endroit."
    ],
    [
      "<h3>L’activité du remplacement</h3><p>Consultez les consultations réalisées au fil de la mission.</p>",
      "<h3>Les moments clés</h3><p>De la mission confirmée à la rétrocession, gardez le fil.</p>"
    ],
    [
      "<h3>Les points à reprendre</h3><p>Repérez les résultats attendus et les situations qui nécessitent un suivi.</p>",
      "<h3>La prochaine étape</h3><p>Repérez ce qui est en cours et ce qui reste à finaliser.</p>"
    ],
    [
      "<h3>Les informations à transmettre</h3><p>Consultez les consignes et les éléments partagés au fil du remplacement.</p>",
      "<h3>Les informations utiles</h3><p>Consultez le brief, les contacts et les conditions convenues.</p>"
    ],
    [
      "Des médecins ont participé <em>aux choix du produit.</em>",
      "Des médecins ont participé <em>au développement de la plateforme.</em>"
    ],
    [
      "<h2 id=\"ml-workspace-title\">Quels horaires avez-vous convenus ?<br><em>Où est le dernier document envoyé ?</em></h2>",
      "<h2 id=\"ml-workspace-title\">Retrouvez les échanges et les points à finaliser avant le premier jour.</h2>"
    ],
    [
      "<p>Chaque remplacement possède son dossier : messages, documents et conditions confirmées. Vous retrouvez ce qui a été échangé et ce qui reste à régler avant le premier jour.</p>",
      "<p>Chaque remplacement possède son dossier : messages, documents et conditions confirmées.</p>"
    ],
    [
      '<h2 id="continuity-title">Pendant le remplacement, savoir où en est la mission.<br><em>Quand vous en avez besoin.</em></h2>',
      '<h2 id="continuity-title">Pendant le remplacement, savoir où en est la mission.</h2>'
    ]
  ];
  for (const [before, after] of replacements) {
    const expected = updated ? after : before;
    assert.equal(html.split(expected).length - 1, 1, `requested copy: ${expected}`);
    if (updated) html = html.replace(after, before);
  }
  // Empty replacement cells preserve the original copy, compared verbatim below.
  if (updated) {
    assert.ok(html.includes('<h1 id="hero-title"><span>La plateforme de remplacement</span> <em>conçue avec et pour <span class="hero-title-audience">les médecins généralistes</span></em></h1>'), 'requested hero title preserves its complete copy and groups the audience on its own line');
    assert.ok(html.includes('<h2 id="ml-process-title">Gérez chaque mission au même endroit, sans vous éparpiller, avant, pendant et après le remplacement.</h2>'), 'requested process title');
  }
  html = html.replace(/<h1 id="hero-title">[^\n]*?<\/h1>/, '<h1 id="hero-title">REQUESTED_HERO</h1>');
  const processHeading = /<h2 id="ml-process-title">[^\n]*?<\/h2>/;
  if (!updated) {
    html = html.replace(/(<h2 id="ml-process-title">[^\n]*?<\/h2>)\r?\n *<p>[^\n]*?<\/p>/, '$1');
  }
  return html.replace(processHeading, '<h2 id="ml-process-title">REQUESTED_PROCESS</h2>');
}
function normalizeProcessFigures(html, updated) {
  for (const key of ['criteria', 'matching', 'report']) {
    const className = updated ? `ml-process-art ml-process-art--${key} ml-process-art--v2` : `ml-stage ml-human-stage ml-human-stage--${key}`;
    const pattern = new RegExp(`<figure class="${className}">[\\s\\S]*?<\\/figure>`, 'g');
    const figures = [...html.matchAll(pattern)];
    assert.equal(figures.length, 1, `${key}: exactly one process illustration`);
    if (updated) {
      assert.match(figures[0][0], new RegExp(`aria-labelledby="ml-art-${key}-title ml-art-${key}-desc"`), `${key}: accessible diagram`);
      assert.match(figures[0][0], /<figcaption class="ml-art-caption">/, `${key}: visible caption`);
      assert.match(figures[0][0], /<svg class="ml-art-diagram"[^>]*fill="none"/, `${key}: never default to opaque black shapes if CSS is unavailable`);
      assert.doesNotMatch(figures[0][0], /<img|ml-float/, `${key}: replaces the old photograph and UI preview`);
    }
    html = html.replace(pattern, `<!-- process illustration: ${key} -->`);
  }
  return html;
}
function normalizeFirstStepCopy(html, updated) {
  const label = updated ? 'Matchez' : 'Précisez vos attentes';
  assert.ok(html.includes(`<span class="ml-tab-text">${label}</span>`), 'first step label');
  html = html.replace(`<span class="ml-tab-text">${label}</span>`, '<span class="ml-tab-text">FIRST_STEP</span>');
  const copy = /(<div class="ml-process-panel" id="ml-panel-criteria"[^>]*>)\s*<div class="ml-process-copy(?: ml-match-copy)?">[\s\S]*?<\/div>\s*(?=<!-- process illustration: criteria -->)/g;
  assert.equal([...html.matchAll(copy)].length, 1, 'only the first step copy is replaced');
  return html.replace(copy, '$1<!-- first step copy -->');
}
function normalizePilotCopy(html, updated) {
  const label = updated ? 'Pilotez' : 'Comparez les possibilités';
  assert.ok(html.includes(`<span class="ml-tab-text">${label}</span>`), 'second step label');
  html = html.replace(`<span class="ml-tab-text">${label}</span>`, '<span class="ml-tab-text">SECOND_STEP</span>');
  const copy = /(<div class="ml-process-panel" id="ml-panel-matching"[^>]*>)\s*<div class="ml-process-copy(?: ml-pilot-copy-panel)?">[\s\S]*?<\/div>\s*(?=<!-- process illustration: matching -->)/g;
  assert.equal([...html.matchAll(copy)].length, 1, 'only the second step copy is replaced');
  return html.replace(copy, '$1<!-- second step copy -->');
}
function normalizeConclusionCopy(html, updated) {
  const label = updated ? 'Concluez' : 'Suivez le remplacement';
  assert.ok(html.includes(`<span class="ml-tab-text">${label}</span>`), 'third step label');
  html = html.replace(`<span class="ml-tab-text">${label}</span>`, '<span class="ml-tab-text">THIRD_STEP</span>');
  const copy = /(<div class="ml-process-panel" id="ml-panel-report"[^>]*>)\s*<div class="ml-process-copy(?: ml-close-copy-panel)?">[\s\S]*?<\/div>\s*(?=<!-- process illustration: report -->)/g;
  assert.equal([...html.matchAll(copy)].length, 1, 'only the third step copy is replaced');
  return html.replace(copy, '$1<!-- third step copy -->');
}
function normalizeEditorialPreviews(html, updated) {
  const previews = [
    { section: 'ml-workspace', id: 'communication', title: 'ml-workspace-title', tag: 'div', preview: 'ml-dossier' },
    { section: 'ml-continuity', id: 'continuite', title: 'continuity-title', tag: 'figure', preview: 'ml-continuity-preview' },
  ];
  for (const { section, id, title, tag, preview } of previews) {
    const originalSection = `<section class="${section}" id="${id}" aria-labelledby="${title}">`;
    const openingSection = updated ? originalSection.replace(`class="${section}"`, `class="${section} ${section}--editorial"`) : originalSection;
    assert.equal(html.split(openingSection).length - 1, 1, `${id}: exactly one section with its original anchor and accessible heading`);
    html = html.replace(openingSection, originalSection);

    const opening = new RegExp(`<${tag}\\b[^>]*\\bclass="${preview}(?: [^"]+)?"[^>]*>`, 'g');
    const matches = [...html.matchAll(opening)];
    assert.equal(matches.length, 1, `${id}: exactly one requested interface preview`);
    const start = matches[0].index;
    // The dossier contains nested divs; counting matching tags keeps the surrounding copy in the comparison.
    const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, 'g');
    tags.lastIndex = start;
    let depth = 0;
    let end = -1;
    for (let token; (token = tags.exec(html));) {
      depth += token[0].startsWith('</') ? -1 : 1;
      if (depth === 0) {
        end = tags.lastIndex;
        break;
      }
    }
    assert.ok(end > start, `${id}: preview has a matching closing tag`);
    const markup = html.slice(start, end);
    if (updated) {
      assert.doesNotMatch(markup, /<figcaption\b|Interface Mely · Données de démonstration/, `${id}: requested preview captions removed`);
      assert.match(markup, /<figure\b[^>]*aria-label="[^"]+"/, `${id}: preview retains its accessible name`);
      if (tag === 'figure') assert.match(matches[0][0], /aria-label="L’avancement de votre mission"/, `${id}: mission preview keeps its accessible name`);
      else assert.match(matches[0][0], /aria-label="Exemple du dossier partagé d’un remplacement"/, `${id}: shared dossier retains its accessible label`);
    }
    html = html.slice(0, start) + `<!-- requested interface preview: ${id} -->` + html.slice(end);
  }
  return html;
}
function normalizeContributorsPosition(html) {
  const carousel = '<div class="ml-testimonials-grid" role="region" aria-label="Médecins contributeurs" tabindex="0">';
  assert.equal(html.split(carousel).length - 1, 1, 'contributors: accessible scrollable mobile carousel');
  html = html.replace(carousel, '<div class="ml-testimonials-grid">');
  const section = /    <section class="ml-testimonials" id="temoignages"[^>]*>(?:(?!<\/?section\b)[\s\S])*?<\/section>\r?\n\r?\n/g;
  const matches = [...html.matchAll(section)];
  assert.equal(matches.length, 1, 'contributors: exactly one section');
  const [{ 0: markup, index: start }] = matches;
  const precedingSections = [...html.slice(0, start).matchAll(/<section\b[^>]*>/g)];
  assert.equal(precedingSections.length, 2, 'contributors: immediately after the first two sections');
  assert.match(precedingSections[0][0], /class="hero hero--structured"/, 'hero remains first');
  assert.match(html.slice(0, start), /<section class="ml-process" id="matching"[^>]*>(?:(?!<\/?section\b)[\s\S])*?<\/section>\s*$/, 'contributors: directly follows the complete process section');
  assert.match(html.slice(start + markup.length), /^ {4}<section class="ml-workspace ml-workspace--editorial" id="communication"/, 'contributors: precedes the workspace section');
  // Restore the original position for the remaining exact markup comparison.
  const target = '    <section class="audiences" id="audiences"';
  assert.ok(html.includes(target), 'contributors: original following section exists');
  return html.replace(markup, '').replace(target, markup + target);
}
function normalizePreviewOrder(html) {
  const pair = /(<section class="ml-continuity ml-continuity--editorial"[^>]*>[\s\S]*?<\/section>)(\s+)(<section class="ml-workspace ml-workspace--editorial"[^>]*>[\s\S]*?<\/section>)/g;
  assert.equal([...html.matchAll(pair)].length, 1, 'mission overview directly precedes the shared conversation');
  return html.replace(pair, '$3$2$1');
}
function normalizePreviewLayouts(html, updated) {
  for (const [name, id] of [['workspace', 'communication'], ['continuity', 'continuite']]) {
    const pattern = new RegExp(`<section class="ml-${name}"[^>]*>[\\s\\S]*?<\\/section>`, 'g');
    assert.equal([...html.matchAll(pattern)].length, 1, `${id}: one section to compare`);
    html = html.replace(pattern, markup => {
      const opening = markup.match(/^<section[^>]*>/)[0];
      const header = markup.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
      const benefits = markup.match(name === 'workspace'
        ? /<div class="ml-workspace-benefits">[\s\S]*?<\/div>/
        : /<ol class="ml-continuity-benefits">[\s\S]*?<\/ol>/)?.[0];
      const preview = `<!-- requested interface preview: ${id} -->`;
      assert.ok(header && benefits && markup.includes(preview), `${id}: heading, benefits and preview retained`);
      if (updated) {
        assert.ok(markup.indexOf(header) < markup.indexOf(preview), `${id}: heading precedes the preview`);
        assert.equal(markup.indexOf(benefits) < markup.indexOf(preview), name === 'workspace', `${id}: requested content structure`);
        if (name === 'workspace') assert.match(markup, /<div class="ml-workspace-copy">/, 'conversation copy grouped beside its preview');
      }
      const parts = [header, benefits, preview];
      let remainder = markup;
      for (const part of parts) remainder = remainder.replace(part, '');
      assert.equal(remainder.replace(/<[^>]*>/g, '').trim(), '', `${id}: no unaccounted visible copy`);
      // Compare all retained content verbatim, allowing only wrapper/indentation changes.
      return opening + '\n' + parts.map(part => part.replace(/^ +/gm, '')).join('\n') + '\n</section>';
    });
  }
  return html;
}
function normalizeDocumentsSection(html) {
  assert.equal([...html.matchAll(/\bid="documents"/g)].length, 1, 'documents: exactly one section anchor');
  const section = /<section class="ml-documents" id="documents" aria-labelledby="ml-documents-title">(?:(?!<\/?section\b)[\s\S])*?<\/section>/g;
  const matches = [...html.matchAll(section)];
  assert.equal(matches.length, 1, 'documents: exactly one self-contained section with its accessible heading');
  const [{ 0: markup, index: start }] = matches;
  const end = start + markup.length;
  assert.match(html.slice(0, start), /<section\b[^>]*\bid="continuite"[^>]*>(?:(?!<\/?section\b)[\s\S])*?<\/section>\s*$/, 'documents: directly follows the continuity section');
  const separator = /^\r?\n\r?\n {4}(?=<section class="ml-testimonials" id="temoignages")/;
  assert.match(html.slice(end), separator, 'documents: directly precedes testimonials');

  assert.equal([...markup.matchAll(/\bid="ml-documents-title"/g)].length, 1, 'documents: heading ID is unique');
  const heading = markup.match(/<h2\b[^>]*\bid="ml-documents-title"[^>]*>([\s\S]*?)<\/h2>/)?.[1];
  assert.ok(heading && heading.replace(/<[^>]+>/g, '').trim().length > 10, 'documents: meaningful visible section heading');
  const figures = [...markup.matchAll(/<figure class="ml-documents-preview ml-interface-preview ml-interface-preview--documents" aria-label="Le dossier du remplacement"(?: style="--ml-documents-preview-ratio:\d+\/\d+")?>[\s\S]*?<\/figure>/g)];
  assert.equal(figures.length, 1, 'documents: exactly one accessible interface preview');
  assert.doesNotMatch(figures[0][0], /<figcaption\b|Interface Mely · Données de démonstration/, 'documents: requested preview caption removed');

  // Remove only the new section and its added separator; all surrounding markup remains compared verbatim.
  return html.slice(0, start) + html.slice(end).replace(separator, '');
}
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
for (const [path, file] of Object.entries(pages)) {
  const original = execFileSync('git', ['show', `${reference}:medilink-frontend-v2-polished/public/${file}`], { encoding: 'utf8' });
  const response = await fetch(base + path, { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, path);
  const actual = await response.text();
  if (path === '/') {
    assert.doesNotMatch(actual, /(?:href|src)="\/landing-process\.js(?:\?|"|&)/, 'use the bundled scene controller without a second legacy autoplay timer');
    const compiledStyles = [...actual.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^\"]+)"[^>]*>/g)]
      .map(match => match[1].replaceAll('&amp;', '&')).filter(href => href.startsWith('/_next/static/css/'));
    assert.ok(compiledStyles.length, 'homepage styles use versioned Next.js assets');
    const compiledContents = await Promise.all(compiledStyles.map(async href => {
      const css = await fetch(new URL(href, base), { signal: AbortSignal.timeout(20000) });
      assert.equal(css.status, 200, href);
      return css.text();
    }));
    const artStyles = compiledContents.find(css => css.includes('.ml-process-art.ml-process-art--v2'));
    assert.ok(artStyles, 'versioned stylesheet includes the process illustration styles');
    assert.match(artStyles, /prefers-reduced-motion:\s*no-preference/, 'illustration animations respect reduced motion');
    assert.match(artStyles, /max-width:\s*360px/, 'illustrations cover narrow mobile screens');
    const compiledCss = compiledContents.join('\n');
    for (const section of ['workspace', 'continuity']) {
      assert.ok(compiledCss.includes(`.ml-${section}--editorial`), `${section}: requested interface styles use versioned Next.js assets`);
    }
    assert.match(compiledCss, /\.ml-documents(?:\s|[{:,.>])/, 'documents: section styles use versioned Next.js assets');
  }
  if (path !== '/') assertPersonaBrief(actual, path);
  for (const tag of ['nav', 'main', 'footer']) {
    const pattern = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`);
    let rendered = actual.match(pattern)?.[1] || '';
    // Keep the historical comparison strict, applying the rebrand only to the baseline.
    let expected = (original.match(pattern)?.[1] || '')
      .replaceAll('Médi<em>Link</em>', 'Me<em>ly</em>')
      .replaceAll('MédiLink', 'Mely');
    if (tag === 'nav') {
      if (path === '/') {
        const removedLinks = /<a\b[^>]*href="#(?:matching|faq)"[^>]*>[\s\S]*?<\/a>/g;
        assert.equal([...expected.matchAll(removedLinks)].length, 4, 'original desktop and mobile process/FAQ links');
        assert.equal([...rendered.matchAll(removedLinks)].length, 0, 'requested removal of process/FAQ header links');
        expected = expected.replace(/^ *<a\b[^>]*href="#(?:matching|faq)"[^>]*>[^\n]*?<\/a>\r?\n/gm, '');
        const pricingLinks = [...rendered.matchAll(/^ *<a\b[^>]*data-pricing-link="(desktop|mobile)"[^>]*>[^\n]*?<\/a>\r?\n/gm)];
        assert.deepEqual(pricingLinks.map(match => match[1]), ['desktop', 'mobile'], 'homepage: desktop and mobile pricing links');
        assert.equal([...rendered.matchAll(/<a\b[^>]*href="\/tarifs"/g)].length, 2, 'homepage: exactly two pricing links');
        const desktopNavigation = rendered.match(/<div class="nav-links">([\s\S]*?)<\/div>/)?.[1] || '';
        const mobileNavigation = rendered.match(/<div class="nav-mobile-panel" id="mobileNavigation">([\s\S]*?)<div class="nav-mobile-actions">/)?.[1] || '';
        for (const [link, location] of pricingLinks) {
          assert.match(link, /href="\/tarifs"/, `homepage: ${location} pricing destination`);
          assert.equal(visibleText(link), 'Tarifs', `homepage: ${location} pricing label`);
          assert.ok((location === 'desktop' ? desktopNavigation : mobileNavigation).includes(link), `homepage: pricing link belongs to the ${location} menu`);
          rendered = rendered.replace(link, '');
        }
      }
      const guideLinks = [...rendered.matchAll(/<a\b[^>]*data-guides-link="(desktop|mobile)"[^>]*>[\s\S]*?<\/a>/g)];
      assert.deepEqual(guideLinks.map(match => match[1]), ['desktop', 'mobile'], `${path}: desktop and mobile guide links`);
      for (const [link] of guideLinks) {
        assert.match(link, /href="\/guides"/, `${path}: guide link destination`);
        assert.match(link, />Guides pratiques(?: |<\/a>)/, `${path}: guide link label`);
        rendered = rendered.replace(link, '');
      }
    }
    if (path === '/' && tag === 'main') {
      rendered = normalizePreviewOrder(rendered);
      rendered = normalizeContributorsPosition(rendered);
      rendered = normalizeRequestedHomeCopy(rendered, true);
      expected = normalizeRequestedHomeCopy(expected, false);
      rendered = normalizeProcessFigures(rendered, true);
      expected = normalizeProcessFigures(expected, false);
      rendered = normalizeFirstStepCopy(rendered, true);
      expected = normalizeFirstStepCopy(expected, false);
      rendered = normalizePilotCopy(rendered, true);
      expected = normalizePilotCopy(expected, false);
      rendered = normalizeConclusionCopy(rendered, true);
      expected = normalizeConclusionCopy(expected, false);
      rendered = normalizeEditorialPreviews(rendered, true);
      expected = normalizeEditorialPreviews(expected, false);
      rendered = normalizePreviewLayouts(rendered, true);
      expected = normalizePreviewLayouts(expected, false);
      rendered = normalizeDocumentsSection(rendered);
    }
    if (path === '/') {
      assert.equal(normalize(rendered), normalize(expected), `${path}: original ${tag} preserved outside the Mely rebrand, requested header links, process illustrations, interface previews and documents section`);
    }
  }
  const styles = html => [...html.matchAll(/<link\b[^>]*>/g)].map(match => match[0]).filter(tag => /rel="stylesheet"/.test(tag)).flatMap(tag => tag.match(/href="(\/landing-[^"]+\.css)"/)?.[1] || []);
  assert.deepEqual(styles(actual), styles(original), `${path}: original stylesheet order`);
  styles(original).forEach(asset => originalAssets.add(asset));
  [...original.matchAll(/<script src="(\/landing-[^"]+\.js)"/g)].forEach(match => originalAssets.add(match[1]));
  assert.doesNotMatch(actual, /seo-launch-note|seo-resources|href="\/landing-seo\.css"/, `${path}: no SEO layout additions`);
  assert.match(actual, /href="\/landing-special\.js" as="script"/, `${path}: original reveal script queued by Next.js`);
  console.log(path === '/'
    ? `PASS ${path}: original landing matches ${reference} outside the Mely rebrand, requested header links, homepage illustrations, interface previews and documents section`
    : `PASS ${path}: requested sections, demo actions, preserved photograph, responsive native screenshots with mobile phones and FAQ verified`);
}
for (const asset of originalAssets) {
  const original = execFileSync('git', ['show', `${reference}:medilink-frontend-v2-polished/public${asset}`], { encoding: 'utf8' });
  const response = await fetch(base + asset, { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, asset);
  const rendered = (await response.text()).replaceAll('\r\n', '\n');
  assert.equal(rendered.trimEnd(), original.replaceAll('\r\n', '\n').trimEnd(), `${asset}: unchanged from original`);
}
console.log(`PASS ${originalAssets.size} original stylesheets and scripts preserved; process art and interface stylesheets versioned with the page`);
