import { company, nav, areas } from '../data/site.mjs';
import { icon } from './icons.mjs';
import { readFileSync } from 'node:fs';

const logo = JSON.parse(readFileSync(new URL('../data/logo.json', import.meta.url)));

export const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const abs = (p) => company.url + encodeURI(p);

let logoId = 0;
export function logoSvg(cls = 'logo') {
  const id = `lg${++logoId}`;
  return `<svg class="${cls}" viewBox="0 0 174 44" role="img" aria-label="SSLAW — юридична компанія">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--logo-g1)"/><stop offset=".55" stop-color="var(--logo-g2)"/><stop offset="1" stop-color="var(--logo-g3)"/></linearGradient></defs>
  <circle cx="22" cy="22" r="20.6" fill="none" stroke="var(--logo-ring)" stroke-width="1.3"/>
  <circle cx="22" cy="22" r="17.4" fill="none" stroke="var(--logo-ring)" stroke-opacity=".45" stroke-width=".6"/>
  <path transform="translate(13.57 28.53)" fill="url(#${id})" d="${logo.sect}"/>
  <path transform="translate(54 24)" fill="url(#${id})" d="${logo.word}"/>
  <path transform="translate(54.4 39.6)" fill="var(--logo-sub)" d="${logo.sub}"/>
</svg>`;
}

export const phoneLink = (p, cls = '') => `<a class="${cls}" href="${p.href}">${esc(p.display)}</a>`;

export function btn(label, { href, cls = 'btn', ic = 'arrow', consult = false, attrs = '' } = {}) {
  const inner = `<span>${esc(label)}</span>${ic ? icon(ic, 'i btn__i') : ''}`;
  if (consult) return `<a class="${cls}" href="/контакти/#form" data-consult ${attrs}>${inner}</a>`;
  return `<a class="${cls}" href="${href}" ${attrs}>${inner}</a>`;
}

function megaMenu() {
  return `<div class="mega" id="mega" hidden>
    <div class="mega__inner wrap">
      <div class="mega__grid">
        ${areas.map((a, i) => `<a class="mega__item" href="${a.path}">
          <span class="mega__num">${String(i + 1).padStart(2, '0')}</span>
          ${icon(a.icon, 'i mega__ic')}
          <span class="mega__txt"><strong>${esc(a.title)}</strong><small>${esc(a.short)}</small></span>
        </a>`).join('')}
      </div>
      <aside class="mega__aside">
        <p class="eyebrow">Для компаній</p>
        <a class="mega__feature" href="/abonenske_obslugovuvannya/"><strong>Абонентське обслуговування</strong><span>Ціла команда юристів за вартістю одного штатного фахівця.</span>${icon('arrow', 'i')}</a>
        <a class="mega__feature" href="/військовий-адвокат/"><strong>Військовий адвокат</strong><span>Призов, звільнення зі служби, військові пенсії.</span>${icon('arrow', 'i')}</a>
        <a class="mega__all" href="/послуги/">Усі послуги та пошук ${icon('arrow', 'i')}</a>
      </aside>
    </div>
  </div>`;
}

export function header(current) {
  const isCur = (href) => current && (current === href || (href === '/послуги/' && current.startsWith('area:')));
  return `<a class="skip" href="#main">Перейти до змісту</a>
<header class="hdr" data-hdr>
  <div class="hdr__bar wrap">
    <a class="hdr__logo" href="/" aria-label="SSLAW — на головну">${logoSvg('logo')}</a>
    <nav class="hdr__nav" aria-label="Головне меню">
      <ul>
        ${nav.map((n) => n.mega
          ? `<li class="has-mega"><a href="${n.href}" class="nav-link${isCur(n.href) ? ' is-current' : ''}" ${isCur(n.href) ? 'aria-current="page"' : ''} aria-haspopup="true" aria-expanded="false" aria-controls="mega" data-mega-trigger>${esc(n.label)}${icon('chevron', 'i nav-link__chev')}</a></li>`
          : `<li><a href="${n.href}" class="nav-link${isCur(n.href) ? ' is-current' : ''}" ${isCur(n.href) ? 'aria-current="page"' : ''}>${esc(n.label)}</a></li>`).join('')}
      </ul>
    </nav>
    <div class="hdr__cta">
      <a class="hdr__phone" href="${company.phones[0].href}">${icon('phone', 'i')}<span>${company.phones[0].display}</span></a>
      ${btn('Консультація', { consult: true, cls: 'btn btn--gold btn--sm hdr__btn', ic: null })}
      <button class="burger" type="button" aria-label="Відкрити меню" aria-expanded="false" aria-controls="drawer" data-burger><span></span><span></span><span></span></button>
    </div>
  </div>
  ${megaMenu()}
</header>
<div class="drawer" id="drawer" hidden data-drawer>
  <nav class="drawer__nav wrap" aria-label="Мобільне меню">
    <details class="drawer__group">
      <summary>Послуги ${icon('chevron', 'i')}</summary>
      <ul>
        ${areas.map((a) => `<li><a href="${a.path}">${icon(a.icon, 'i')}${esc(a.title)}</a></li>`).join('')}
        <li><a href="/військовий-адвокат/">${icon('military', 'i')}Військовий адвокат</a></li>
        <li><a href="/послуги/" class="drawer__all">Усі послуги ${icon('arrow', 'i')}</a></li>
      </ul>
    </details>
    <ul class="drawer__links">
      ${nav.filter((n) => !n.mega).map((n) => `<li><a href="${n.href}">${esc(n.label)}</a></li>`).join('')}
      <li><a href="/відгуки/">Відгуки</a></li>
    </ul>
    <div class="drawer__contact">
      ${company.phones.map((p) => `<a href="${p.href}">${icon('phone', 'i')}${p.display}</a>`).join('')}
      <a href="mailto:${company.email}">${icon('mail', 'i')}${company.email}</a>
    </div>
    ${btn('Отримати консультацію', { consult: true, cls: 'btn btn--gold btn--block' })}
  </nav>
</div>`;
}

export function footer() {
  const col = (title, links) => `<div class="ftr__col"><h2 class="ftr__h">${title}</h2><ul>${links.map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ul></div>`;
  return `<footer class="ftr">
  <div class="ftr__cta wrap">
    <p class="ftr__quote"><span aria-hidden="true">§</span> Своєчасне звернення до юриста значно збільшує ймовірність позитивного результату.</p>
    <div class="ftr__cta-actions">
      ${btn('Отримати консультацію', { consult: true, cls: 'btn btn--gold' })}
      <a class="btn btn--line" href="${company.phones[1].href}">${icon('phone', 'i btn__i btn__i--l')}<span>${company.phones[1].display}</span></a>
    </div>
  </div>
  <div class="ftr__main wrap">
    <div class="ftr__brand">
      <a href="/" aria-label="SSLAW — на головну">${logoSvg('logo logo--ftr')}</a>
      <p>Юридичні послуги для фізичних та юридичних осіб у Львові: консультації, складання документів, представництво в судах і державних органах, абонентське обслуговування бізнесу.</p>
      <address class="ftr__contacts">
        ${company.phones.map((p) => `<a href="${p.href}">${icon('phone', 'i')}${p.display}</a>`).join('')}
        <a href="mailto:${company.email}">${icon('mail', 'i')}${company.email}</a>
        <a href="/контакти/">${icon('pin', 'i')}${company.address.full}</a>
      </address>
    </div>
    ${col('Напрями практики', areas.map((a) => [a.path, a.title]))}
    ${col('Популярне', [
      ['/юрист-розлучення/', 'Розлучення'], ['/юрист-аліменти-львів/', 'Аліменти'], ['/юрист-спадщина/', 'Спадщина'],
      ['/адвокат-при-дтп-львів/', 'Адвокат при ДТП'], ['/адвокат-кримінальні-справи/', 'Адвокат у кримінальних справах'],
      ['/юрист-нерухомість/', 'Юрист з нерухомості'], ['/юрист-реєстрація/', 'Реєстрація бізнесу'], ['/військовий-адвокат/', 'Військовий адвокат'],
    ])}
    ${col('Компанія', [
      ['/про-компанію/', 'Про компанію'], ['/консультації/', 'Консультації'], ['/abonenske_obslugovuvannya/', 'Абонентське обслуговування'],
      ['/юридичні-послуги-ціни/', 'Ціни'], ['/відгуки/', 'Відгуки'], ['/статті/', 'Статті та новини'], ['/контакти/', 'Контакти'],
    ])}
  </div>
  <div class="ftr__legal wrap">
    <p>© ${new Date().getFullYear()} ${company.legal}. Юридичні послуги у Львові.</p>
    <p>Інформація на сайті має довідковий характер і не є юридичною консультацією.</p>
  </div>
</footer>
<div class="mbar" data-mbar>
  <a class="mbar__call" href="${company.phones[0].href}">${icon('phone', 'i')}<span>Зателефонувати</span></a>
  <a class="mbar__consult" href="/контакти/#form" data-consult>${icon('chat', 'i')}<span>Консультація</span></a>
</div>`;
}

export function consultForm({ id = 'cf', title = true, compact = false } = {}) {
  return `<form class="form${compact ? ' form--compact' : ''}" id="${id}" data-form novalidate action="mailto:${company.email}" method="post">
  ${title ? `<p class="form__lead">Опишіть ситуацію — юрист зв’яжеться з вами, проаналізує документи та підкаже подальші кроки.</p>` : ''}
  <div class="form__row">
    <div class="field">
      <label for="${id}-name">Ваше ім’я</label>
      <input id="${id}-name" name="name" type="text" autocomplete="name" required placeholder="Ім’я та прізвище">
      <p class="field__err" id="${id}-name-err" hidden>Вкажіть, як до вас звертатися</p>
    </div>
    <div class="field">
      <label for="${id}-phone">Телефон</label>
      <input id="${id}-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required placeholder="+380 __ ___ __ __">
      <p class="field__err" id="${id}-phone-err" hidden>Вкажіть номер телефону для зв’язку</p>
    </div>
  </div>
  <div class="field">
    <label for="${id}-topic">Напрям питання <span class="field__opt">(необов’язково)</span></label>
    <div class="select">
      <select id="${id}-topic" name="topic">
        <option value="">Оберіть напрям</option>
        ${areas.map((a) => `<option>${esc(a.title)}</option>`).join('')}
        <option>Військові питання</option>
        <option>Абонентське обслуговування бізнесу</option>
        <option>Інше / не знаю</option>
      </select>${icon('chevron', 'i')}
    </div>
  </div>
  <div class="field">
    <label for="${id}-msg">Коротко про ситуацію</label>
    <textarea id="${id}-msg" name="message" rows="${compact ? 3 : 4}" placeholder="Що сталося і що ви хочете отримати в результаті?"></textarea>
  </div>
  <label class="check"><input type="checkbox" name="consent" required checked><span>Погоджуюся на обробку персональних даних для зв’язку зі мною. Інформація залишиться конфіденційною.</span></label>
  <button class="btn btn--gold btn--block" type="submit"><span>Надіслати запит</span>${icon('arrow', 'i btn__i')}</button>
  <p class="form__alt">Або зателефонуйте: ${company.phones.map((p) => phoneLink(p)).join(' · ')}</p>
  <div class="form__done" hidden role="status" tabindex="-1">
    ${icon('check', 'i form__done-ic')}
    <p class="form__done-t">Дякуємо! Запит сформовано.</p>
    <p class="form__done-d" data-done-text>Ми зв’яжемося з вами найближчим часом. Якщо питання термінове — телефонуйте: ${company.phones.map((p) => phoneLink(p)).join(', ')}.</p>
  </div>
</form>`;
}

function consultDialog() {
  return `<dialog class="dlg" id="consult" aria-labelledby="consult-t">
  <div class="dlg__box">
    <button class="dlg__x" type="button" data-close aria-label="Закрити">${icon('close', 'i')}</button>
    <p class="eyebrow">Консультація юриста</p>
    <h2 class="dlg__t" id="consult-t">Розкажіть про вашу ситуацію</h2>
    ${consultForm({ id: 'dlg', title: false, compact: true })}
  </div>
</dialog>`;
}

export function page({ path, title, description, body, current, jsonld = [], ogType = 'website', noindex = false, crumbs }) {
  const canonical = abs(path);
  const ld = [...jsonld];
  if (crumbs && crumbs.length) {
    ld.push({
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([h, l], i) => ({ '@type': 'ListItem', position: i + 1, name: l, item: abs(h) })),
    });
  }
  return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex, follow">' : ''}
<meta name="theme-color" content="#100F0D">
<meta property="og:locale" content="uk_UA">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="SSLAW — юридична компанія">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${company.url}/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/fonts/manrope-cyrillic-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/cormorant-garamond-cyrillic-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/main.css?v=__V__">
<script src="/assets/js/main.js?v=__V__" defer></script>
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body data-ga="${company.gaId}" data-endpoint="${esc(company.formEndpoint)}" data-email="${company.email}">
${header(current)}
<main id="main" tabindex="-1">
${body}
</main>
${footer()}
${consultDialog()}
</body>
</html>`;
}

export function crumbsHtml(crumbs) {
  return `<nav class="crumbs" aria-label="Навігаційний ланцюжок"><ol>${crumbs.map(([h, l], i) => i === crumbs.length - 1
    ? `<li><span aria-current="page">${esc(l)}</span></li>`
    : `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ol></nav>`;
}
