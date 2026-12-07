// Reusable page sections.
import { company, areas } from '../data/site.mjs';
import { icon } from './icons.mjs';
import { esc, btn, consultForm, phoneLink, crumbsHtml } from './layout.mjs';

export const plural = (n, one, few, many) => { const m10 = n % 10, m100 = n % 100; return `${n} ${m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many}`; };

export const img = (name, w, h, alt, { sizes = '100vw', widths, cls = '', lazy = true, fetchpriority } = {}) => {
  const ws = widths || [w];
  const srcset = (ext) => ws.map((x) => `/assets/img/${name}-${x}.${ext} ${x}w`).join(', ');
  return `<picture class="${cls}">
  <source type="image/webp" srcset="${srcset('webp')}" sizes="${sizes}">
  <img src="/assets/img/${name}-${ws[ws.length - 1]}.jpg" srcset="${srcset('jpg')}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" ${lazy ? 'loading="lazy"' : ''} decoding="async" ${fetchpriority ? `fetchpriority="${fetchpriority}"` : ''}>
</picture>`;
};

export const sectionHead = (num, eyebrow, title, lead = '', cls = '') => `<header class="shead ${cls}">
  <p class="shead__eyebrow"><span class="shead__num">${num === '§' ? '§' : `§ ${num}`}</span>${esc(eyebrow)}</p>
  <h2 class="shead__title">${title}</h2>
  ${lead ? `<p class="shead__lead">${lead}</p>` : ''}
</header>`;

export const pageHero = ({ crumbs, eyebrow, title, lead, aside = '', tone = 'dark', meta = '' }) => `<section class="phero phero--${tone}">
  <div class="phero__in wrap">
    <div class="phero__main">
      ${crumbs ? crumbsHtml(crumbs) : ''}
      ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
      <h1 class="phero__title">${title}</h1>
      ${lead ? `<p class="phero__lead">${lead}</p>` : ''}
      ${meta}
    </div>
    ${aside ? `<div class="phero__aside">${aside}</div>` : ''}
  </div>
  <span class="phero__mark" aria-hidden="true">§</span>
</section>`;

export const ctaCard = ({ title = 'Обговоримо вашу ситуацію', text = 'Розкажіть, що сталося — юрист проаналізує документи, оцінить перспективи та запропонує план дій.' } = {}) => `<div class="ctacard">
  <p class="ctacard__t">${esc(title)}</p>
  <p class="ctacard__d">${esc(text)}</p>
  ${btn('Отримати консультацію', { consult: true, cls: 'btn btn--gold btn--block' })}
  <div class="ctacard__phones">${company.phones.map((p) => `<a href="${p.href}">${icon('phone', 'i')}${p.display}</a>`).join('')}</div>
  <ul class="ctacard__facts">
    <li>${icon('check', 'i')}Телефоном або при особистій зустрічі</li>
    <li>${icon('check', 'i')}Аналіз документів і розрахунок вартості — безкоштовно</li>
    <li>${icon('check', 'i')}Сувора конфіденційність</li>
  </ul>
</div>`;

export const steps = (compact = false) => {
  const s = [
    ['Консультація', 'Телефоном або на особистій зустрічі. Проводимо правовий аналіз ситуації та оцінюємо перспективи з урахуванням чинного законодавства.'],
    ['Стратегія', 'Розробляємо стратегію вирішення проблеми — у досудовому, а якщо знадобиться, у судовому порядку — та пояснюємо алгоритм дій.'],
    ['Документи й докази', 'Складаємо претензії, позови, клопотання та інші процесуальні документи, за потреби збираємо додаткову доказову базу.'],
    ['Представництво', 'Представляємо ваші інтереси в судах першої, апеляційної та касаційної інстанцій, державних органах і на переговорах.'],
  ];
  return `<ol class="steps${compact ? ' steps--compact' : ''}">${s.map(([t, d], i) => `<li class="steps__item reveal" style="--d:${i * 80}ms">
    <span class="steps__n">0${i + 1}</span>
    <h3 class="steps__t">${t}</h3>
    <p class="steps__d">${d}</p>
  </li>`).join('')}</ol>`;
};

export const contactSection = (num = '06', title = 'Почніть з консультації') => `<section class="section contact" id="contact">
  <div class="wrap contact__grid">
    <div class="contact__info">
      ${sectionHead(num, 'Контакти', title, 'Залиште запит або зателефонуйте — розповімо, як діяти у вашій ситуації, та визначимо вартість після аналізу документів.')}
      <ul class="contact__list">
        <li>${icon('phone', 'i')}<div><span>Телефони</span>${company.phones.map((p) => phoneLink(p)).join('<br>')}</div></li>
        <li>${icon('mail', 'i')}<div><span>E-mail</span><a href="mailto:${company.email}">${company.email}</a></div></li>
        <li>${icon('pin', 'i')}<div><span>Адреса</span><a href="/контакти/">${company.address.full}</a></div></li>
      </ul>
    </div>
    <div class="contact__form" id="form">
      ${consultForm({ id: 'cf' })}
    </div>
  </div>
</section>`;

export const areaIndex = (all) => `<ol class="aindex">${areas.map((a, i) => `<li class="aindex__item reveal" style="--d:${(i % 3) * 60}ms">
  <a href="${a.path}" class="aindex__link">
    <span class="aindex__num">${String(i + 1).padStart(2, '0')}</span>
    <span class="aindex__ic">${icon(a.icon, 'i')}</span>
    <span class="aindex__body">
      <span class="aindex__t">${esc(a.title)}</span>
      <span class="aindex__d">${esc(a.short)}</span>
    </span>
    <span class="aindex__count">${plural(a.services.length + (a.extra ? a.extra.length : 0), 'послуга', 'послуги', 'послуг')}</span>
    <span class="aindex__go">${icon('arrowUp', 'i')}</span>
  </a>
</li>`).join('')}</ol>`;

export const faq = (items) => `<div class="faq">${items.map(([q, a], i) => `<details class="faq__item reveal"${i === 0 ? ' open' : ''}>
  <summary><span>${esc(q)}</span><span class="faq__ic" aria-hidden="true">${icon('plus', 'i')}</span></summary>
  <div class="faq__a">${a}</div>
</details>`).join('')}</div>`;

export const faqLd = (items) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })),
});

export const orgLd = () => ({
  '@context': 'https://schema.org', '@type': 'LegalService', '@id': company.url + '/#org',
  name: 'SSLAW — юридична компанія', url: company.url + '/', logo: company.url + '/assets/img/logo.png', image: company.url + '/assets/img/og.jpg',
  email: company.email, telephone: company.phones.map((p) => p.intl),
  address: { '@type': 'PostalAddress', streetAddress: company.address.street, addressLocality: company.address.city, postalCode: company.address.zip, addressCountry: 'UA' },
  areaServed: { '@type': 'City', name: 'Львів' },
  knowsAbout: areas.map((a) => a.title),
});
