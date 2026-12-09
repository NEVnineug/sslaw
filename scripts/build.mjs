// Static site generator for the SSLAW redesign.  `npm run build` → dist/
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { company, areas, popular, merges, redirects, posts, postMeta, h1 as h1Overrides, patches } from '../src/data/site.mjs';
import { page, esc, btn, abs, crumbsHtml } from '../src/templates/layout.mjs';
import { icon } from '../src/templates/icons.mjs';
import { img, sectionHead, pageHero, ctaCard, steps, contactSection, areaIndex, faq, faqLd, orgLd } from '../src/templates/sections.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const raw = JSON.parse(readFileSync(join(ROOT, 'src/content/pages.json'), 'utf8'));
const byPath = Object.fromEntries(raw.map((p) => [p.path, p]));

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

const built = new Map(); // path -> {title}
function write(path, html) {
  const file = join(DIST, decodeURI(encodeURI(path)), 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}
function emit(opts) {
  built.set(opts.path, { title: opts.title, noindex: opts.noindex });
  write(opts.path, page(opts));
}

// ---------- helpers ----------
const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const fmtDate = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MONTHS[m - 1]} ${y}`; };
const words = (h) => h.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
const readTime = (h) => Math.max(1, Math.round(words(h) / 180));
const firstText = (h) => {
  // gather paragraph/list text until there is enough for a meaningful snippet
  let out = '';
  for (const m of h.matchAll(/<(?:p|li)>(.*?)<\/(?:p|li)>/gs)) {
    const t = m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!t) continue;
    out += (out ? (/[.!?:…]$/.test(out) ? ' ' : '. ') : '') + t;
    if (out.length >= 110) break;
  }
  return out;
};
const clip = (s, n = 158) => { s = s.replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n); return c.slice(0, c.lastIndexOf(' ')).replace(/[,.;:–—-]+$/, '') + '…'; };
const areaOf = (path) => areas.find((a) => a.services.some(([p]) => p === path));
const areaById = (id) => areas.find((a) => a.id === id);
const locative = (t) => { const [adj, n] = t.toLowerCase().split(' '); const a = adj.replace(/і$/, 'их'); return `${/^[аеєиіїоуюя]/.test(a) ? 'в' : 'у'} ${a} ${n.replace(/и$/, 'ах')}`; };
const title = (path) => h1Overrides[path] || byPath[path]?.h1 || '';

function fixLinks(html) {
  return html.replace(/href="(\/[^"]*)"/g, (m, p) => {
    const t = redirects[p] || p;
    return `href="${t}"`;
  });
}

function contentFor(path) {
  const p = byPath[path];
  let html = p.html;
  for (const [re, rep] of patches[path] || []) html = html.replace(re, rep);
  // merged duplicates → append secondary content
  for (const [from, to] of Object.entries(merges)) {
    if (to === path && byPath[from] && from !== '/абонентське-обслуговування/') html += '\n' + byPath[from].html;
  }
  // first h2 that repeats the H1 is redundant
  html = fixLinks(html);
  // wrap tables & strip ids duplicates
  const seen = new Set();
  html = html.replace(/ id="([^"]+)"/g, (m, id) => { let n = id, i = 2; while (seen.has(n)) n = `${id}-${i++}`; seen.add(n); return ` id="${n}"`; });
  return html;
}

function tocOf(html) {
  return [...html.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map((m) => [m[1], m[2].replace(/<[^>]+>/g, '')]);
}

function seo(path, fallbackTitle, html) {
  const p = byPath[path] || {};
  let t = (p.seo_title || '').replace(/\s*[–|-]\s*SSLAW.*$/i, '').trim();
  if (!t || t.length < 12) t = fallbackTitle;
  if (!/львів/i.test(t)) t += ' — Львів';
  t = `${t} | SSLAW`;
  let d = (p.desc || '').trim();
  if (d.length < 70) { const f = firstText(html); d = f.length > d.length ? f : (d || fallbackTitle); }
  return { title: t, description: clip(d, 160) };
}

const consultBtns = (label = 'Отримати консультацію') => `<div class="actions">${btn(label, { consult: true, cls: 'btn btn--gold' })}<a class="btn btn--line" href="${company.phones[0].href}">${icon('phone', 'i btn__i btn__i--l')}<span>${company.phones[0].display}</span></a></div>`;

// ---------- article layout used by service / post / content pages ----------
function articleLayout({ html, aside, toc = true, extraTop = '' }) {
  const t = toc ? tocOf(html) : [];
  return `<section class="section section--article">
  <div class="wrap article">
    <div class="article__main">
      ${extraTop}
      <div class="prose">${html}</div>
    </div>
    <aside class="article__aside">
      <div class="article__sticky">
        ${t.length >= 3 ? `<nav class="toc" aria-label="Зміст сторінки"><p class="toc__t">Зміст</p><ol>${t.map(([id, l]) => `<li><a href="#${id}">${esc(l)}</a></li>`).join('')}</ol></nav>` : ''}
        ${aside}
      </div>
    </aside>
  </div>
</section>`;
}

const areaServicesAside = (area, current) => `<nav class="sidelist" aria-label="${esc(area.title)}">
  <p class="sidelist__t"><a href="${area.path}">${icon(area.icon, 'i')}${esc(area.title)}</a></p>
  <ul>${area.services.filter(([p]) => p !== current).slice(0, 8).map(([p, l]) => `<li><a href="${p}">${esc(l)}${icon('arrow', 'i')}</a></li>`).join('')}</ul>
</nav>`;

// =====================================================================
// HOME
// =====================================================================
const HOME_FAQ = [
  ['Скільки коштують юридичні послуги?', `Вартість залежить від характеру послуги, складності завдання та обсягу роботи. Остаточну ціну ми визначаємо після аналізу ваших документів — розгляд документів і визначення обсягу роботи наші фахівці проводять безкоштовно. <a href="/юридичні-послуги-ціни/">Детальніше про ціни</a>.`],
  ['Як отримати консультацію юриста?', `Консультація надається по телефону, а також під час особистої зустрічі в Львові. Зателефонуйте за номером <a href="${company.phones[0].href}">${company.phones[0].display}</a> або <a href="${company.phones[1].href}">${company.phones[1].display}</a> чи залиште запит на сайті.`],
  ['Хто працюватиме з моєю справою?', 'Консультації та інші юридичні послуги надають лише досвідчені юристи й адвокати. Ми не допускаємо до справ юристів-новачків — це кадрова політика компанії.'],
  ['Чи працюєте ви з компаніями?', 'Так. Ми допомагаємо як фізичним, так і юридичним особам. Для малого та середнього бізнесу є <a href="/abonenske_obslugovuvannya/">абонентське юридичне обслуговування</a>: на вас працює ціла команда, а ви оплачуєте послуги одного юриста.'],
  ['Чи конфіденційна інформація, якою я поділюся?', 'Так. Сувора конфіденційність інформації — один з базових принципів нашої роботи.'],
  ['Чи можна стягнути витрати на юриста з іншої сторони?', 'У цивільних спорах витрати на правову допомогу можуть бути стягнуті з відповідача. Юрист пояснить, як врахувати це саме у вашій справі.'],
];

function home() {
  const latest = posts.slice(0, 3);
  const body = `
<section class="hero">
  <div class="hero__bg" aria-hidden="true"></div>
  <div class="hero__in wrap">
    <div class="hero__main">
      <p class="eyebrow eyebrow--light"><span class="dot"></span>Юридична компанія · Львів</p>
      <h1 class="hero__title">Оперативна та якісна <em>правова допомога</em> у&nbsp;Львові</h1>
      <p class="hero__lead">Команда досвідчених юристів і адвокатів SSLAW надає повний спектр юридичних послуг фізичним та юридичним особам — від першої консультації до представництва в суді.</p>
      ${consultBtns()}
      <div class="finder">
        <p class="finder__t">Що у вас сталося?</p>
        <ul class="finder__list">${popular.map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}<li><a class="finder__all" href="/послуги/">Усі послуги ${icon('arrow', 'i')}</a></li></ul>
      </div>
    </div>
    <div class="hero__visual">
      <div class="arch">
        ${img('parchment-quill', 1600, 1064, 'Перо, кишеньковий годинник і старовинний рукопис на пергаменті', { widths: [960, 1600], sizes: '(min-width: 1024px) 40vw, 90vw', lazy: false, fetchpriority: 'high', cls: 'arch__img' })}
      </div>
      <figure class="hero__quote">
        <blockquote>«${esc(company.quote.text)}»</blockquote>
        <figcaption>— ${esc(company.quote.author)}</figcaption>
      </figure>
    </div>
  </div>
  <div class="facts wrap">
    <dl class="facts__list">
      <div class="facts__item"><dt>9</dt><dd>напрямів практики — від сімейного до податкового права</dd></div>
      <div class="facts__item"><dt>10<sup>+</sup></dt><dd>років стажу юристів і адвокатів команди</dd></div>
      <div class="facts__item"><dt>${icon('calc', 'i')}</dt><dd>аналіз документів і визначення вартості — безкоштовно</dd></div>
      <div class="facts__item"><dt>${icon('lock', 'i')}</dt><dd>сувора конфіденційність кожного звернення</dd></div>
    </dl>
  </div>
</section>

<section class="section areas" id="areas">
  <div class="wrap">
    <div class="split-head">
      ${sectionHead('01', 'Напрями практики', 'Захищаємо ваші інтереси в&nbsp;дев’яти галузях права', 'Адміністративне, господарське, житлове, земельне, кримінальне, податкове, сімейне, трудове та цивільне право — оберіть напрям, щоб побачити всі послуги.')}
      ${btn('Усі послуги', { href: '/послуги/', cls: 'btn btn--ghost' })}
    </div>
    ${areaIndex()}
    <div class="special">
      <a class="special__item reveal" href="/abonenske_obslugovuvannya/">
        ${icon('business', 'i special__ic')}
        <span><strong>Абонентське обслуговування бізнесу</strong><small>Комплексний юридичний супровід малих і середніх підприємств, установ та організацій</small></span>
        ${icon('arrow', 'i special__go')}
      </a>
      <a class="special__item reveal" href="/військовий-адвокат/">
        ${icon('military', 'i special__ic')}
        <span><strong>Військовий адвокат</strong><small>Незаконний призов, звільнення військовослужбовців, перерахунок військових пенсій</small></span>
        ${icon('arrow', 'i special__go')}
      </a>
    </div>
  </div>
</section>

<section class="section why">
  <div class="wrap why__grid">
    <div class="why__intro">
      ${sectionHead('02', 'Чому SSLAW', 'Надійна юридична компанія — це професіоналізм, чесність, ефективність і&nbsp;відкритість', 'Щоб не витрачати зайві нерви, час і гроші, працюйте з досвідченими юристами, які відстоюють інтереси клієнта як свої власні.')}
      <figure class="why__img reveal">
        ${img('lawyer-signing', 1000, 500, 'Юрист підписує документи за робочим столом', { widths: [640, 1000], sizes: '(min-width: 1024px) 38vw, 92vw' })}
      </figure>
    </div>
    <ul class="principles">
      ${[
        ['team', 'Лише досвідчені фахівці', 'Консультують і ведуть справи тільки досвідчені юристи та адвокати — «молодий» фахівець не практикуватиметься на вашій справі.'],
        ['spark', 'Індивідуальні рішення', 'Тактика захисту формується окремо для кожного випадку з урахуванням усіх тонкощів ситуації.'],
        ['bolt', 'Оперативність', 'Прагнемо досягти результату в короткі терміни — без зайвого зволікання та бюрократії.'],
        ['lock', 'Конфіденційність', 'Сувора конфіденційність інформації та чуйне ставлення до кожного довірителя.'],
        ['doc', 'Прозорий договір', '«Прозорі» й довірчі відносини, закріплені простим і зрозумілим договором на надання послуг.'],
        ['calc', 'Розумні ціни', 'Помірна вартість, яку визначаємо після безкоштовного аналізу документів і обсягу роботи.'],
      ].map(([ic, t, d], i) => `<li class="principles__item reveal" style="--d:${(i % 2) * 70}ms">${icon(ic, 'i principles__ic')}<h3>${t}</h3><p>${d}</p></li>`).join('')}
    </ul>
  </div>
</section>

<section class="section process">
  <div class="wrap">
    ${sectionHead('03', 'Як ми працюємо', 'Від першого дзвінка до рішення суду', 'Ми не даємо «порожніх» відповідей на кшталт «так», «ні» чи «можливо». На консультації ви отримуєте аналіз, стратегію та чіткий алгоритм дій.')}
    ${steps()}
  </div>
</section>

<section class="section biz">
  <div class="wrap biz__grid">
    <div class="biz__main">
      <p class="eyebrow eyebrow--light"><span class="shead__num">§ 04</span>Для бізнесу</p>
      <h2 class="biz__title">Компанія SSLAW — опора вашого бізнесу</h2>
      <p class="biz__lead">Абонентське юридичне обслуговування для малих і середніх підприємств, установ та організацій: правовий аудит, договірна робота, супровід перевірок і представництво в судах.</p>
      <ul class="biz__benefits">
        <li>${icon('team', 'i')}<span>На вас працює ціла команда, а ви оплачуєте послуги одного юриста</span></li>
        <li>${icon('calc', 'i')}<span>Без витрат на штат: робоче місце, правові бази, зарплату й податки</span></li>
        <li>${icon('clock', 'i')}<span>Ми не йдемо у відпустку, не хворіємо і не звільняємося</span></li>
        <li>${icon('lock', 'i')}<span>Гарантована конфіденційність</span></li>
      </ul>
      <div class="actions">${btn('Отримати комерційну пропозицію', { consult: true, cls: 'btn btn--gold', attrs: 'data-topic="Абонентське обслуговування бізнесу"' })}${btn('Що входить у пакет', { href: '/abonenske_obslugovuvannya/', cls: 'btn btn--line' })}</div>
    </div>
    <ul class="biz__list">
      ${[['/юридичний-супровід-підприємницької/', 'Юридичний супровід підприємницької діяльності'], ['/реєстрація-ліквідація-фізичних-і-юри/', 'Реєстрація та ліквідація підприємств'], ['/супровід-перевірок-контролюючих-орг/', 'Супровід перевірок контролюючих органів'], ['/юридичний-захист-бізнесу/', 'Захист бізнесу від тиску правоохоронних органів'], ['/супровід-великих-угод/', 'Супровід великих угод'], ['/реєстрація-торгової-марки/', 'Реєстрація торгової марки'], ['/отримання-ліцензії/', 'Отримання ліцензій']].map(([h, l], i) => `<li><a href="${h}"><span class="biz__n">${String(i + 1).padStart(2, '0')}</span>${esc(l)}${icon('arrowUp', 'i')}</a></li>`).join('')}
    </ul>
  </div>
</section>

<section class="section journal-teaser">
  <div class="wrap">
    <div class="split-head">
      ${sectionHead('05', 'Статті та новини', 'Корисне про право')}
      ${btn('Усі статті', { href: '/статті/', cls: 'btn btn--ghost' })}
    </div>
    <div class="posts">${latest.map((p) => postCard(p)).join('')}</div>
  </div>
</section>

<section class="section faq-sec">
  <div class="wrap faq-sec__grid">
    ${sectionHead('06', 'Питання та відповіді', 'Перед тим як звернутися', 'Не знайшли відповіді? Зателефонуйте — пояснимо, з чого почати.')}
    ${faq(HOME_FAQ)}
  </div>
</section>

${contactSection('07')}
`;
  emit({
    path: '/', current: '/', body,
    title: 'Юридичні послуги у Львові — адвокат і юрист, консультація | SSLAW',
    description: 'Юридична компанія SSLAW у Львові: консультації юриста та адвоката, представництво в суді, адміністративні, господарські, сімейні, кримінальні, податкові та цивільні справи.',
    jsonld: [orgLd(), faqLd(HOME_FAQ), { '@context': 'https://schema.org', '@type': 'WebSite', name: 'SSLAW', url: company.url + '/', inLanguage: 'uk' }],
  });
}

function postCard(path) {
  const p = byPath[path];
  const m = postMeta[path];
  const area = areaById(m.area);
  return `<article class="pcard reveal">
  <a class="pcard__link" href="${path}">
    <div class="pcard__top"><span class="tag">${esc(area.title)}</span><time datetime="${p.date}">${fmtDate(p.date)}</time></div>
    <h3 class="pcard__t">${esc(m.title)}</h3>
    <p class="pcard__d">${esc(clip(firstText(contentFor(path)) || p.desc || '', 140))}</p>
    <span class="pcard__more">Читати ${icon('arrow', 'i')}</span>
  </a>
</article>`;
}

// =====================================================================
// SERVICES HUB
// =====================================================================
function servicesHub() {
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/послуги/', 'Послуги']],
    eyebrow: 'Послуги',
    title: 'Юридичні послуги для людей і бізнесу',
    lead: 'Надаємо фахову правову допомогу з різних юридичних питань: консультації, складання документів, представництво у судах та державних органах, абонентське обслуговування.',
    aside: `<label class="search" for="svc-search">${icon('search', 'i')}<input id="svc-search" type="search" placeholder="Пошук: розлучення, ДТП, спадщина…" aria-label="Пошук послуги" autocomplete="off" data-search><span class="search__count" data-search-count aria-live="polite"></span></label>`,
  })}
<section class="section formats">
  <div class="wrap">
    <ul class="formats__list">
      ${[['chat', 'Юридичні консультації', 'По телефону або на особистій зустрічі', '/консультації/'], ['doc', 'Складання документів', 'Позови, заяви, договори, скарги, клопотання', '/складення-усіх-видів-адміністративн/'], ['scale', 'Представництво', 'У судах усіх інстанцій та державних органах', '/2-представництво-фізичних-та-юридични/'], ['business', 'Абонентське обслуговування', 'Постійний юридичний супровід компаній', '/abonenske_obslugovuvannya/']]
        .map(([ic, t, d, h]) => `<li><a href="${h}">${icon(ic, 'i')}<strong>${t}</strong><span>${d}</span></a></li>`).join('')}
    </ul>
  </div>
</section>
<section class="section catalog" data-catalog>
  <div class="wrap">
    ${areas.map((a, i) => `<div class="catalog__area" data-area>
      <div class="catalog__head">
        <span class="catalog__num">${String(i + 1).padStart(2, '0')}</span>
        <h2 class="catalog__t"><a href="${a.path}">${icon(a.icon, 'i')}${esc(a.title)}</a></h2>
        <p class="catalog__d">${esc(a.short)}</p>
      </div>
      <ul class="catalog__list">
        ${a.services.map(([p, l]) => `<li data-item><a href="${p}">${esc(l)}${icon('arrow', 'i')}</a></li>`).join('')}
        ${(a.extra || []).map((l) => `<li data-item class="catalog__extra"><span>${esc(l)}</span></li>`).join('')}
      </ul>
    </div>`).join('')}
    <p class="catalog__empty" data-search-empty hidden>Нічого не знайдено. Опишіть ситуацію юристу — ми підкажемо, чи зможемо допомогти. ${btn('Запитати юриста', { consult: true, cls: 'btn btn--gold btn--sm' })}</p>
  </div>
</section>
<section class="section section--alt">
  <div class="wrap article article--wide">
    <div class="article__main prose">
      <h2>Чому варто звертатися до юриста вчасно</h2>
      <p>Незважаючи на затребуваність юридичних послуг, дехто вважає за краще справлятися власними силами, що часто погіршує ситуацію. Особливо це стосується судових процесів: невміння розробити стратегію поведінки може призвести до програшу, тоді як своєчасне звернення до юриста дало б справі інший хід — на вашу користь.</p>
      <p>Не варто боятися зайвий раз звернутися за консультацією до адвоката. Запущена проблема вимагає більш ретельної і трудомісткої роботи, а отже, і вартість юридичної допомоги зростає. Звернення на початковій стадії дозволяє заощадити гроші й час. Але й у складних випадках не опускайте руки: адвокат володіє комплексом знань, стежить за змінами в законодавстві та знайде шляхи вирішення.</p>
      <p>Якщо щодо вас порушено кримінальну справу, подано цивільний позов або на вас чекає розгляд у господарському суді — наша компанія готова допомогти. Досвід роботи в органах внутрішніх справ дозволяє нам не упустити жодної деталі кримінальної справи та ефективно вибудувати захист на досудовому слідстві й у суді.</p>
    </div>
    <aside class="guarantee">
      <p class="guarantee__t">Ми гарантуємо</p>
      <ul>
        <li>${icon('check', 'i')}Відстоювання інтересів довірителя як своїх</li>
        <li>${icon('check', 'i')}Уважне вивчення матеріалів справи та ретельну підготовку</li>
        <li>${icon('check', 'i')}Чуйне ставлення до наших клієнтів</li>
        <li>${icon('check', 'i')}Конфіденційність інформації</li>
      </ul>
      ${btn('Обговорити справу', { consult: true, cls: 'btn btn--gold btn--block' })}
    </aside>
  </div>
</section>
${contactSection('01', 'Не знайшли свою ситуацію?')}`;
  emit({
    path: '/послуги/', current: '/послуги/', body,
    title: 'Юридичні послуги у Львові: усі напрями та послуги | SSLAW',
    description: 'Юридичні послуги SSLAW у Львові: консультації, документи, представництво в суді — дев’ять галузей права, від сімейних і житлових до податкових справ.',
    crumbs: [['/', 'Головна'], ['/послуги/', 'Послуги']],
  });
}

// =====================================================================
// AREA PAGES
// =====================================================================
function areaPage(a, idx) {
  let html = contentFor(a.path);
  // remove the original leading list(s) of links (rendered as a structured grid instead)
  html = html.replace(/^(?:\s*<ul>[\s\S]*?<\/ul>\s*|\s*<h2[^>]*>Органах виконавчої служби[^<]*<\/h2>\s*)+/, '');
  const others = areas.filter((x) => x !== a);
  const s = seo(a.path, a.title, html);
  if (s.description.length < 70) s.description = clip(`${a.title} у Львові — ${a.short[0].toLowerCase() + a.short.slice(1).replace(/\.$/, '')}. Послуги юристів SSLAW: ${a.services.slice(0, 4).map(([, l]) => (/^.[a-zа-яіїєґ’]/.test(l) ? l[0].toLowerCase() + l.slice(1) : l)).join(', ')}.`, 160);
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/послуги/', 'Послуги'], [a.path, a.title]],
    eyebrow: `Напрям практики · ${String(idx + 1).padStart(2, '0')}`,
    title: esc(a.title),
    lead: esc(a.short),
    meta: consultBtns(),
    aside: `<div class="phero__icon">${icon(a.icon, 'i')}</div>`,
  })}
<section class="section svc">
  <div class="wrap">
    ${sectionHead('01', 'Послуги напряму', `Чим допоможемо ${locative(a.title)}`)}
    <ul class="svcgrid">
      ${a.services.map(([p, l], i) => `<li class="reveal" style="--d:${(i % 3) * 50}ms"><a href="${p}"><span class="svcgrid__n">${String(i + 1).padStart(2, '0')}</span><span class="svcgrid__t">${esc(l)}</span>${icon('arrowUp', 'i')}</a></li>`).join('')}
    </ul>
    ${a.extra ? `<div class="also"><p class="also__t">Також допомагаємо з питаннями:</p><ul>${a.extra.map((e) => `<li>${icon('check', 'i')}${esc(e)}</li>`).join('')}</ul></div>` : ''}
  </div>
</section>
${html.trim() ? articleLayout({ html: `<h2 class="prose__kicker">Про напрям</h2>` + html, aside: ctaCard() }) : ''}
<section class="section section--alt">
  <div class="wrap">
    ${sectionHead('02', 'Як ми працюємо', 'Чотири кроки до результату')}
    ${steps(true)}
  </div>
</section>
<section class="section">
  <div class="wrap">
    ${sectionHead('03', 'Інші напрями', 'Інші галузі права')}
    <ul class="chips">${others.map((o) => `<li><a href="${o.path}">${icon(o.icon, 'i')}${esc(o.title)}</a></li>`).join('')}</ul>
  </div>
</section>
${contactSection('04')}`;
  emit({ path: a.path, current: 'area:' + a.id, body, ...s, crumbs: [['/', 'Головна'], ['/послуги/', 'Послуги'], [a.path, a.title]] });
}

// =====================================================================
// SERVICE PAGES (imported content)
// =====================================================================
function servicePage(path) {
  const area = areaOf(path);
  const h = title(path);
  const html = contentFor(path);
  const s = seo(path, h, html);
  const crumbs = [['/', 'Головна'], ['/послуги/', 'Послуги'], ...(area ? [[area.path, area.title]] : []), [path, h]];
  const body = `
${pageHero({
    crumbs, tone: 'light',
    eyebrow: area ? `<a href="${area.path}">${icon(area.icon, 'i')}${esc(area.title)}</a>` : 'Послуга',
    title: esc(h),
    meta: `<p class="phero__meta">${icon('clock', 'i')}${readTime(html)} хв читання</p>${consultBtns('Обговорити мою ситуацію')}`,
  })}
${articleLayout({ html, aside: ctaCard() + (area ? areaServicesAside(area, path) : '') })}
<section class="section section--alt">
  <div class="wrap">
    ${sectionHead('§', 'Як ми працюємо', 'Що буде після звернення')}
    ${steps(true)}
  </div>
</section>
${contactSection('§')}`;
  emit({
    path, current: area ? 'area:' + area.id : '', body, ...s, crumbs,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Service', name: h, serviceType: area ? area.title : 'Юридичні послуги', provider: { '@id': company.url + '/#org' }, areaServed: 'Львів', url: abs(path) }],
  });
}

// =====================================================================
// POSTS
// =====================================================================
function postPage(path) {
  const p = byPath[path];
  const m = postMeta[path];
  const area = areaById(m.area);
  let html = contentFor(path);
  const figure = m.image ? `<figure class="figure${m.float ? ' figure--float' : ''}">${img(m.image, m.w, m.h, m.title, { sizes: `(min-width: 900px) ${m.w}px, 92vw` })}${m.credit ? `<figcaption>${esc(m.credit)}</figcaption>` : ''}</figure>` : '';
  const crumbs = [['/', 'Головна'], ['/статті/', 'Статті'], [path, m.title]];
  const s = seo(path, m.title, html || m.title);
  const related = posts.filter((x) => x !== path).slice(0, 3);
  const body = `
${pageHero({
    crumbs, tone: 'light',
    eyebrow: `<span class="tag">${esc(area.title)}</span>`,
    title: esc(m.title),
    meta: `<p class="phero__meta"><time datetime="${p.date}">${fmtDate(p.date)}</time><span aria-hidden="true">·</span>${icon('clock', 'i')}${readTime(html + ' x'.repeat(120))} хв читання</p>`,
  })}
${articleLayout({ html: figure + html, aside: ctaCard({ title: 'Потрібна допомога юриста?', text: `Розберемо вашу ситуацію у сфері «${area.title.toLowerCase()}» та підкажемо, як діяти.` }), toc: false })}
<section class="section section--alt">
  <div class="wrap">
    <div class="split-head">${sectionHead('§', 'Читайте також', 'Інші статті')}${btn('Усі статті', { href: '/статті/', cls: 'btn btn--ghost' })}</div>
    <div class="posts">${related.map(postCard).join('')}</div>
  </div>
</section>`;
  emit({
    path, current: '/статті/', body, ...s, ogType: 'article', crumbs,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: m.title, datePublished: p.date, author: { '@type': 'Organization', name: 'SSLAW' }, publisher: { '@id': company.url + '/#org' }, mainEntityOfPage: abs(path), inLanguage: 'uk' }],
  });
}

function journal() {
  const usedAreas = [...new Set(posts.map((p) => postMeta[p].area))];
  const guides = [['/трудові-гарантії-про-які-варто-знати/', 'labor'], ['/боргова-розписка/', 'civil'], ['/арешт-майна-у-кримінальному-провадже/', 'criminal']];
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/статті/', 'Статті']],
    eyebrow: 'Журнал',
    title: 'Статті та новини',
    lead: 'Роз’яснення законодавства, судова практика та корисні матеріали від юристів SSLAW.',
  })}
<section class="section">
  <div class="wrap">
    <div class="filters" role="group" aria-label="Фільтр за темою">
      <button type="button" class="filter is-active" data-filter="all" aria-pressed="true">Усі</button>
      ${usedAreas.map((id) => `<button type="button" class="filter" data-filter="${id}" aria-pressed="false">${esc(areaById(id).title)}</button>`).join('')}
    </div>
    <div class="posts posts--grid" data-posts>${posts.map((p) => postCard(p).replace('<article class="pcard', `<article data-area="${postMeta[p].area}" class="pcard`)).join('')}</div>
  </div>
</section>
<section class="section section--alt">
  <div class="wrap">
    ${sectionHead('§', 'Корисні матеріали', 'Путівники юристів')}
    <ul class="guides">${guides.map(([p, a]) => `<li><a href="${p}">${icon(areaById(a).icon, 'i')}<span><small>${esc(areaById(a).title)}</small><strong>${esc(title(p))}</strong></span>${icon('arrow', 'i')}</a></li>`).join('')}</ul>
    <p class="journal-topics__t">Популярні теми</p>
    <ul class="chips chips--plain">${[['/юрист-приватизіція/', 'Приватизація землі, будинку, квартири'], ['/адвокат-кримінальні-справи/', 'Адвокат у кримінальних справах'], ['/адвокат-при-дтп-львів/', 'Адвокат по ДТП'], ['/юрист-аліменти-львів/', 'Аліменти'], ['/юрист-розлучення/', 'Розлучення'], ['/юрист-спадщина/', 'Спадщина'], ['/юрист-поділ-майна/', 'Поділ майна'], ['/юрист-нерухомість/', 'Нерухомість'], ['/юрист-реєстрація/', 'Реєстрація бізнесу'], ['/юрист-звільнення/', 'Звільнення з роботи'], ['/оспорювання-заповіту/', 'Оспорювання заповіту'], ['/послуги-юриста-з-кредитиними-спілкам/', 'Кредитні спілки'], ['/реєстрація-ліквідація-фізичних-і-юри/', 'Реєстрація та ліквідація'], ['/витребування-документів-апостиль-до/', 'Апостиль і документи'], ['/юридичний-захист-бізнесу/', 'Захист бізнесу'], ['/супровід-великих-угод/', 'Супровід великих угод'], ['/відновлення-кордонів-земельної-діля/', 'Відновлення меж ділянки'], ['/супровід-перевірок-контролюючих-орг/', 'Супровід перевірок'], ['/відшкодування-матеріальної-та-морал/', 'Відшкодування шкоди'], ['/закриття-фоп-після-смерті-субєкта-спа/', 'Закриття ФОП після смерті'], ['/рішення-спадкових-спорів-в-судовому-п/', 'Спадкові спори'], ['/страхове-відшкодування-після-дтп/', 'Страхове відшкодування після ДТП'], ['/скасування-стягнення-аліментів-з-бат/', 'Скасування аліментів']].map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ul>
  </div>
</section>`;
  emit({ path: '/статті/', current: '/статті/', body, title: 'Статті та новини юристів — SSLAW, Львів', description: 'Статті юридичної компанії SSLAW: роз’яснення законодавства, судова практика, податки, сімейне, трудове, кримінальне та цивільне право.', crumbs: [['/', 'Головна'], ['/статті/', 'Статті']] });
}

// =====================================================================
// STATIC PAGES
// =====================================================================
function about() {
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/про-компанію/', 'Про компанію']],
    eyebrow: 'Про компанію',
    title: 'Юридична компанія <em>SSLAW</em>',
    lead: 'Надаємо всі види правової допомоги фізичним та юридичним особам у Львові та області. Високий професіоналізм, ефективні індивідуальні рішення, оперативність, сувора конфіденційність і розумні ціни.',
    meta: consultBtns(),
  })}
<section class="section">
  <div class="wrap about">
    <div class="about__text prose prose--lg">
      <p>Сьогодні юридичні послуги у Львові надає велика кількість фахівців, однак знайти надійного, грамотного юриста вдається не завжди: не всі вони демонструють однаковий рівень компетенції.</p>
      <p>Наша команда складається з юристів та адвокатів — фахівців у різних галузях законодавства зі стажем роботи понад 10 років на ринку юридичних послуг. Ми надаємо широкий спектр послуг у галузях адміністративного, господарського, житлового, земельного, кримінального, сімейного, трудового, фінансового (податкового) та цивільного права.</p>
      <p>До сфери нашої діяльності входять реєстрація та ліквідація підприємств усіх форм власності, представлення інтересів клієнтів у судах і державних інстанціях, стягнення боргів, супровід бізнесу та інші юридичні послуги будь-якої складності.</p>
      <p>Адвокат — це не лише необхідна правова підтримка у складній ситуації, а й гарантія захищеності бізнес-процесів. Юридична фірма в місті з розвиненою комерційною галуззю повинна забезпечувати максимальну надійність і безпеку роботи. Компанія SSLAW — це опора вашого бізнесу.</p>
    </div>
    <figure class="about__img">
      ${img('gavel-scales', 960, 720, 'Суддівський молоток і терези', { widths: [640, 960], sizes: '(min-width: 1024px) 34vw, 92vw' })}
    </figure>
  </div>
</section>
<section class="section manifesto">
  <div class="manifesto__bg" aria-hidden="true">${img('parchment-quill', 2400, 1596, '', { widths: [960, 1600, 2400], sizes: '100vw' })}</div>
  <figure class="manifesto__in wrap">
    <blockquote>«${esc(company.quote.text)}»</blockquote>
    <figcaption>${esc(company.quote.author)}</figcaption>
  </figure>
</section>
<section class="section">
  <div class="wrap">
    ${sectionHead('01', 'Принципи', 'Головні критерії надійної юридичної компанії')}
    <ul class="values">
      ${[['Професіоналізм', 'Справи ведуть лише досвідчені юристи й адвокати з позитивними відгуками клієнтів.'], ['Чесність', '«Прозорі» й довірчі відносини та простий договір на надання послуг.'], ['Ефективність', 'Досягнення результату в короткі терміни за вигідною ціною.'], ['Відкритість', 'Пояснюємо стратегію та алгоритм дій зрозумілою мовою.']].map(([t, d], i) => `<li class="reveal" style="--d:${i * 60}ms"><span>0${i + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}
    </ul>
  </div>
</section>
<section class="section section--alt">
  <div class="wrap about2">
    <div>
      ${sectionHead('02', 'Досвід', 'Досвід роботи в органах внутрішніх справ')}
      <p class="lead-p">Наш досвід дозволяє не упустити жодної деталі кримінальної справи та ефективно вибудувати захист на досудовому слідстві й під час розгляду справи в суді.</p>
      ${btn('Кримінальні справи', { href: '/кримінальні-справи/', cls: 'btn btn--ghost' })}
    </div>
    <div class="guarantee guarantee--light">
      <p class="guarantee__t">Ми гарантуємо</p>
      <ul>
        <li>${icon('check', 'i')}Відстоювання інтересів довірителя як своїх</li>
        <li>${icon('check', 'i')}Уважне вивчення матеріалів справи та ретельну підготовку</li>
        <li>${icon('check', 'i')}Чуйне ставлення до наших клієнтів</li>
        <li>${icon('check', 'i')}Конфіденційність інформації</li>
      </ul>
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap">
    ${sectionHead('03', 'Напрями практики', 'Дев’ять галузей права')}
    ${areaIndex()}
  </div>
</section>
${contactSection('04')}`;
  emit({ path: '/про-компанію/', current: '/про-компанію/', body, title: 'Про компанію SSLAW — юристи та адвокати у Львові', description: 'Юридична компанія SSLAW у Львові: команда юристів і адвокатів зі стажем понад 10 років. Професіоналізм, чесність, ефективність, конфіденційність і розумні ціни.', crumbs: [['/', 'Головна'], ['/про-компанію/', 'Про компанію']], jsonld: [orgLd()] });
}

function consultations() {
  const topics = [
    ['housing', 'Нерухомість', 'Перевірка договорів і супровід угод з нерухомістю. Як придбати нерухомість без ризику?', '/юрист-нерухомість/'],
    ['land', 'Земля', 'Супровід угод, спори щодо меж, оформлення землі у власність, спори між спадкоємцями земельних ділянок.', '/земельні-справи/'],
    ['business', 'Пайове будівництво', 'Що робити, якщо забудовник не здає будинок вчасно, новобудова з браком або недоотримано метри? Як розірвати договір пайової участі?', '/юридичний-супровід-угод-з-нерухоміст/'],
  ];
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/консультації/', 'Консультації']],
    eyebrow: 'Консультації юристів',
    title: 'Консультація юриста у Львові',
    lead: 'Наші юристи — досвідчені професіонали. На консультації ви самі визначите, як захищати свої права, а ми дамо аналіз, стратегію та чіткий план дій.',
    meta: consultBtns('Записатися на консультацію'),
  })}
<section class="section">
  <div class="wrap">
    ${sectionHead('01', 'Формат допомоги', 'Ви обираєте рівень нашої участі')}
    <ol class="levels">
      ${[['Самостійно', 'Ви отримуєте консультацію та захищаєте свої права самостійно, знаючи, що робити.'], ['З частковою допомогою', 'Юрист готує документи чи супроводжує окремі етапи, решту ви робите самі.'], ['З повною підтримкою', 'Коли проблема не рядового рівня — юрист повністю веде вашу справу.']].map(([t, d], i) => `<li class="reveal" style="--d:${i * 80}ms"><span class="levels__n">${['I', 'II', 'III'][i]}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}
    </ol>
  </div>
</section>
<section class="section section--alt">
  <div class="wrap cons">
    <div>
      ${sectionHead('02', 'Що ви отримаєте', 'Консультація — це не «так, ні, можливо»')}
      <p class="lead-p">Ми не даємо марних консультацій по телефону. Звертаючись до нас, ви гарантовано отримуєте:</p>
      <ul class="ticks">
        <li>${icon('check', 'i')}<span>Правовий аналіз ситуації та оцінку перспектив з урахуванням чинного законодавства</span></li>
        <li>${icon('check', 'i')}<span>Стратегію вирішення проблеми в досудовому, а якщо знадобиться — у судовому порядку</span></li>
        <li>${icon('check', 'i')}<span>Алгоритм необхідних дій для досягнення результату</span></li>
      </ul>
    </div>
    <div class="rules">
      <p class="rules__t">Правила надання консультацій</p>
      <ol>
        <li><strong>Телефоном або при зустрічі.</strong> Консультація юриста надається по телефону, а також під час особистої зустрічі.</li>
        <li><strong>Лише досвідчені фахівці.</strong> Усі консультації та інші юридичні послуги надають тільки досвідчені юристи й адвокати. Ми не співпрацюємо з юристами-новачками — вас консультують ті, хто вже успішно допоміг багатьом людям.</li>
      </ol>
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap">
    ${sectionHead('03', 'Часті теми', 'З чим до нас звертаються')}
    <ul class="topics">${topics.map(([ic, t, d, h]) => `<li class="reveal"><a href="${h}">${icon(ic, 'i')}<h3>${t}</h3><p>${d}</p><span class="more">Детальніше ${icon('arrow', 'i')}</span></a></li>`).join('')}</ul>
    <p class="topics__all">Також консультуємо з адміністративних, кримінальних, податкових, сімейних, трудових і цивільних питань. ${btn('Усі послуги', { href: '/послуги/', cls: 'link-arrow', ic: 'arrow' })}</p>
  </div>
</section>
${contactSection('04', 'Щоб отримати консультацію — телефонуйте або залиште запит')}`;
  emit({ path: '/консультації/', current: '/консультації/', body, title: 'Консультація юриста у Львові — по телефону та особисто | SSLAW', description: 'Консультація юриста й адвоката у Львові по телефону або при зустрічі. Правовий аналіз ситуації, стратегія та алгоритм дій. Консультують лише досвідчені фахівці.', crumbs: [['/', 'Головна'], ['/консультації/', 'Консультації']] });
}

function prices() {
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/юридичні-послуги-ціни/', 'Ціни']],
    eyebrow: 'Вартість послуг',
    title: 'Ціни на юридичні послуги',
    lead: 'Вартість залежить від характеру послуги, складності завдання та масштабу роботи. Розгляд документів і визначення обсягу роботи — безкоштовно.',
    meta: consultBtns('Розрахувати вартість'),
  })}
<section class="section">
  <div class="wrap">
    ${sectionHead('01', 'Як формується ціна', 'Точну вартість ви дізнаєтесь до початку роботи')}
    <ol class="pricesteps">
      <li class="reveal"><span>01</span><h3>Звернення</h3><p>Ви телефонуєте або залишаєте запит і коротко описуєте ситуацію.</p></li>
      <li class="reveal" style="--d:80ms"><span>02</span><h3>Безкоштовний аналіз</h3><p>Наші фахівці розглядають документи та визначають обсяг роботи — безкоштовно.</p></li>
      <li class="reveal" style="--d:160ms"><span>03</span><h3>Індивідуальна ціна</h3><p>Ви отримуєте точну вартість з урахуванням складності завдання й масштабу роботи.</p></li>
    </ol>
  </div>
</section>
<section class="section section--alt">
  <div class="wrap cons">
    <div>
      ${sectionHead('02', 'Що впливає на вартість', 'Від чого залежить ціна')}
      <ul class="ticks">
        <li>${icon('doc', 'i')}<span><strong>Характер послуги.</strong> Консультація, підготовка документів чи повний супровід — це різний обсяг роботи.</span></li>
        <li>${icon('scale', 'i')}<span><strong>Складність завдання.</strong> Кількість обставин, доказів та інстанцій, які потрібно пройти.</span></li>
        <li>${icon('calc', 'i')}<span><strong>Масштаб роботи.</strong> Тривалість справи, кількість засідань і процесуальних документів.</span></li>
      </ul>
      <p class="lead-p">Наші послуги охоплюють як консультаційну допомогу, так і повний супровід: реєстрацію організацій, участь у торгах, судочинство, операції з нерухомістю та інші питання.</p>
    </div>
    <aside class="note">
      ${icon('spark', 'i note__ic')}
      <p class="note__t">Порада при виборі юриста</p>
      <p>Ціна на послуги дійсно кваліфікованих юристів у Львові не може бути дуже низькою. Якщо вам пропонують невиправдано занижені тарифи — задумайтеся ще раз про ступінь довіри до такої компанії.</p>
      <p>Обираючи юридичну компанію, зважайте на її досвід, відгуки клієнтів і репутацію.</p>
    </aside>
  </div>
</section>
<section class="section">
  <div class="wrap"><div class="pricebiz">
    <div>
      <p class="eyebrow">Для бізнесу</p>
      <h2 class="h2">Абонентське обслуговування</h2>
      <p>Вартість визначається за домовленістю сторін з урахуванням обсягу та складності роботи. На вас працює ціла команда, а ви оплачуєте послуги одного юриста.</p>
    </div>
    ${btn('Детальніше', { href: '/abonenske_obslugovuvannya/', cls: 'btn btn--ghost' })}
  </div></div>
</section>
${contactSection('03', 'Дізнайтеся вартість для вашої ситуації')}`;
  emit({ path: '/юридичні-послуги-ціни/', current: '/юридичні-послуги-ціни/', body, title: 'Ціни на юридичні послуги у Львові | SSLAW', description: 'Від чого залежить вартість юридичних послуг SSLAW у Львові. Розгляд документів і визначення обсягу роботи — безкоштовно, точна ціна до початку роботи.', crumbs: [['/', 'Головна'], ['/юридичні-послуги-ціни/', 'Ціни']] });
}

function abonent() {
  const groups = [
    ['chat', 'Консультації та аудит', ['Усні та письмові юридичні консультації, роз’яснення, висновки', 'Постійне консультування з питань цивільного, податкового, трудового та інших галузей права', 'Правовий аудит: перевірка договірної роботи, установчих документів, аналіз ризиків і пропозиції щодо їх усунення', 'Добірка законодавчих і нормативно-методичних документів з питань, що цікавлять']],
    ['doc', 'Документи та договори', ['Договірна робота: написання й аналіз договорів, супровід укладення, зміни, розірвання, контроль виконання, претензійна робота', 'Розробка бази типових договорів для поточної діяльності', 'Експертиза та складення внутрішніх документів: накази, розпорядження, положення, статути, трудові договори (контракти)', 'Листи, заяви, претензії, скарги, відповіді на запити']],
    ['business', 'Корпоративні питання', ['Створення (реєстрація, перереєстрація, ліквідація) юридичної особи', 'Розробка та внесення змін до статуту, зміна найменування та керівництва', 'Реєстрація торговельних марок, фірмових найменувань, винаходів', 'Правовий супровід угод клієнта']],
    ['scale', 'Представництво', ['Переговори з контрагентами', 'Відносини з виконавчою службою, податковими та іншими контролюючими органами, участь у ревізіях і перевірках', 'Представництво в суді: позовні заяви, відзиви, заперечення, участь у засіданнях', 'Представництво та захист у кримінальних справах']],
  ];
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/abonenske_obslugovuvannya/', 'Абонентське обслуговування']],
    eyebrow: 'Для бізнесу · Комерційна пропозиція',
    title: 'Абонентське юридичне обслуговування',
    lead: 'Комплексне юридичне обслуговування малих і середніх підприємств, установ та організацій різного профілю діяльності — юридично грамотне ведення господарської та фінансової діяльності.',
    meta: `<div class="actions">${btn('Отримати комерційну пропозицію', { consult: true, cls: 'btn btn--gold', attrs: 'data-topic="Абонентське обслуговування бізнесу"' })}<a class="btn btn--line" href="${company.phones[0].href}">${icon('phone', 'i btn__i btn__i--l')}<span>${company.phones[0].display}</span></a></div>`,
  })}
<section class="section">
  <div class="wrap">
    ${sectionHead('01', 'Чому це вигідно', 'Юридичний відділ без витрат на штат')}
    <ul class="benefits">
      ${[['team', 'Ціла команда за ціною одного юриста', 'На вас працюють юристи та адвокати зі стажем понад 10 років у різних галузях права.'], ['chat', 'Відповідь на будь-яке питання', 'Кваліфіковані фахівці завжди нададуть відповідь на ваші запитання.'], ['calc', 'Мінімум витрат', 'Без витрат на робоче місце, правову базу, зарплату, податки — і без шкоди функціональності.'], ['clock', 'Безперервність', 'Ми не йдемо у відпустку, не хворіємо і не звільняємося заради кар’єри.'], ['lock', 'Конфіденційність', 'Гарантуємо збереження комерційної інформації.']].map(([ic, t, d], i) => `<li class="reveal" style="--d:${(i % 3) * 60}ms">${icon(ic, 'i')}<h3>${t}</h3><p>${d}</p></li>`).join('')}
    </ul>
  </div>
</section>
<section class="section section--dark">
  <div class="wrap">
    ${sectionHead('02', 'Пакет послуг', 'Що входить в обслуговування', '', 'shead--light')}
    <div class="package">
      ${groups.map(([ic, t, items]) => `<div class="package__g reveal"><h3>${icon(ic, 'i')}${t}</h3><ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}
    </div>
    <p class="package__more">А також інші послуги, необхідні для правового забезпечення бізнесу.</p>
  </div>
</section>
<section class="section">
  <div class="wrap"><div class="pricebiz">
    <div>
      <p class="eyebrow">Вартість</p>
      <h2 class="h2">Визначається за домовленістю сторін</h2>
      <p>З урахуванням обсягу та складності роботи. Професіоналізм та ефективність роботи гарантуємо!</p>
    </div>
    ${btn('Запросити пропозицію', { consult: true, cls: 'btn btn--gold', attrs: 'data-topic="Абонентське обслуговування бізнесу"' })}
  </div></div>
</section>
${contactSection('03', 'Обговоримо обслуговування вашої компанії')}`;
  emit({ path: '/abonenske_obslugovuvannya/', current: '/abonenske_obslugovuvannya/', body, title: 'Абонентське юридичне обслуговування підприємств у Львові | SSLAW', description: 'Абонентське юридичне обслуговування підприємств, установ та організацій у Львові: аудит, договори, перевірки, суди. Ціла команда юристів за вартістю одного фахівця.', crumbs: [['/', 'Головна'], ['/abonenske_obslugovuvannya/', 'Абонентське обслуговування']] });
}

function reviews() {
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/відгуки/', 'Відгуки']],
    eyebrow: 'Відгуки',
    title: 'Відгуки про адвокатів і юристів',
    lead: 'Звертаючись до компанії, яка давно працює на ринку і має солідний досвід, ви мінімізуєте ризик. Ось на що варто зважати, читаючи відгуки.',
  })}
<section class="section">
  <div class="wrap cons">
    <div class="prose">
      <p>У складних життєвих ситуаціях усе більше людей звертаються до адвокатів і юристів — у кримінальних, цивільних справах, податкових спорах. Компаніям юристи допомагають з юридичним супроводом, арбітражем, податковими та митними питаннями.</p>
      <h2>Досвід має значення</h2>
      <p>Нерідко молодий адвокат відкриває офіс і пропонує послуги, не маючи відповідного досвіду. Якість таких послуг помітно відрізняється від заявленої, а відгуки про них — далеко не найкращі: витрачено час, гроші й нерви.</p>
      <h2>Ризики дрібних консультацій</h2>
      <p>За відгуками про роботу приватних адвокатів, юристів і дрібних юридичних консультацій, зіткнутися з корупційними «підводними каменями» там доводиться набагато частіше, ніж у роботі з колегіями адвокатів або перевіреними юридичними компаніями.</p>
      <h2>Наша порада</h2>
      <p>Звертайтеся до професіоналів, які мають позитивні відгуки клієнтів і будують роботу на принципах компетентності, ефективності, сумлінності та чесності. У нас ви отримаєте професійну юридичну консультацію — як для фізичних осіб, так і для комерційних компаній.</p>
    </div>
    <aside>
      <div class="guarantee guarantee--light">
        <p class="guarantee__t">Чому клієнти обирають нас</p>
        <ul>
          <li>${icon('check', 'i')}Нас рекомендують друзі та знайомі, про нас пишуть в інтернеті</li>
          <li>${icon('check', 'i')}«Прозорі» й довірчі відносини та простий договір</li>
          <li>${icon('check', 'i')}На вашій справі не практикуватиметься «молодий» фахівець</li>
          <li>${icon('check', 'i')}Сувора конфіденційність</li>
        </ul>
      </div>
      <div class="share">
        ${icon('chat', 'i share__ic')}
        <p class="share__t">Працювали з нами?</p>
        <p>Поділіться враженнями — ваш відгук допоможе іншим зробити правильний вибір.</p>
        <a class="btn btn--ghost btn--block" href="mailto:${company.email}?subject=${encodeURIComponent('Відгук про роботу SSLAW')}">${icon('mail', 'i btn__i btn__i--l')}<span>Написати відгук</span></a>
      </div>
    </aside>
  </div>
</section>
${contactSection('§')}`;
  emit({ path: '/відгуки/', current: '/відгуки/', body, title: 'Відгуки про адвокатів і юристів Львова | SSLAW', description: 'Як обрати адвоката у Львові та на що зважати у відгуках. Чому клієнти обирають юридичну компанію SSLAW і як поділитися своїм відгуком.', crumbs: [['/', 'Головна'], ['/відгуки/', 'Відгуки']] });
}

function contacts() {
  const q = encodeURIComponent(company.mapQuery);
  const body = `
${pageHero({
    crumbs: [['/', 'Головна'], ['/контакти/', 'Контакти']],
    eyebrow: 'Контакти',
    title: 'Зв’яжіться з нами',
    lead: 'Телефонуйте, пишіть або залиште запит — допоможемо розібратися у вашій ситуації.',
  })}
<section class="section">
  <div class="wrap ccards">
    ${company.phones.map((p, i) => `<a class="ccard reveal" href="${p.href}" style="--d:${i * 60}ms">${icon('phone', 'i')}<span class="ccard__l">Телефон</span><span class="ccard__v">${p.display}</span></a>`).join('')}
    <a class="ccard reveal" href="mailto:${company.email}" style="--d:120ms">${icon('mail', 'i')}<span class="ccard__l">E-mail</span><span class="ccard__v">${company.email}</span></a>
    <a class="ccard reveal" href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener" style="--d:180ms">${icon('pin', 'i')}<span class="ccard__l">Адреса</span><span class="ccard__v">${company.address.street}<br>${company.address.zip}, м. ${company.address.city}</span></a>
  </div>
</section>
<section class="section section--flush">
  <div class="wrap">
    <div class="map" data-map data-src="https://www.google.com/maps?q=${q}&amp;output=embed">
      <div class="map__ph">
        <span class="map__pin">${icon('pin', 'i')}</span>
        <p class="map__addr">${company.address.full}</p>
        <button type="button" class="btn btn--ghost btn--sm" data-map-load>Показати карту</button>
      </div>
    </div>
  </div>
</section>
${contactSection('01', 'Залиште запит на консультацію')}`;
  emit({ path: '/контакти/', current: '/контакти/', body, title: 'Контакти юридичної компанії SSLAW — Львів, пр. Чорновола, 56', description: `Контакти SSLAW у Львові: телефони ${company.phones.map((p) => p.display).join(', ')}, e-mail ${company.email}, адреса ${company.address.full}.`, crumbs: [['/', 'Головна'], ['/контакти/', 'Контакти']], jsonld: [orgLd()] });
}

function military() {
  const path = '/військовий-адвокат/';
  const issues = ['Незаконний призов', 'Ухилення від призову', 'Незаконне звільнення військовослужбовців', 'Дезертирство', 'Невиконання наказу командира', 'Самовільне залишення частини', 'Перерахунок військових пенсій'];
  const crumbs = [['/', 'Головна'], ['/послуги/', 'Послуги'], ['/кримінальні-справи/', 'Кримінальні справи'], [path, 'Військовий адвокат']];
  const body = `
${pageHero({
    crumbs,
    eyebrow: `${icon('military', 'i')} Військові справи`,
    title: 'Військовий адвокат у Львові',
    lead: 'У нашій компанії працює військовий адвокат, який допоможе у питаннях призову, проходження та звільнення з військової служби, а також перерахунку військових пенсій.',
    meta: consultBtns(),
  })}
<section class="section">
  <div class="wrap cons">
    <div>
      ${sectionHead('01', 'З чим допомагаємо', 'Питання, з якими звертаються до військового адвоката')}
      <ul class="issues">${issues.map((x, i) => `<li class="reveal" style="--d:${(i % 2) * 60}ms"><span>${String(i + 1).padStart(2, '0')}</span>${esc(x)}</li>`).join('')}</ul>
    </div>
    <aside>${ctaCard({ title: 'Ситуація не терпить зволікання?', text: 'Зателефонуйте — військовий адвокат оцінить обставини та підкаже, як діяти саме зараз.' })}</aside>
  </div>
</section>
<section class="section section--alt">
  <div class="wrap">
    ${sectionHead('02', 'Як ми працюємо', 'Що буде після звернення')}
    ${steps(true)}
  </div>
</section>
${contactSection('03')}`;
  emit({ path, current: 'area:criminal', body, title: 'Військовий адвокат у Львові — призов, звільнення, пенсії | SSLAW', description: 'Військовий адвокат SSLAW у Львові: незаконний призов, ухилення від призову, незаконне звільнення військовослужбовців, дезертирство, СЗЧ, перерахунок військових пенсій.', crumbs });
}

function notFound() {
  const links = [
    ['/послуги/', 'Усі послуги'],
    ['/консультації/', 'Консультації'],
    ['/юридичні-послуги-ціни/', 'Ціни'],
    ['/abonenske_obslugovuvannya/', 'Для бізнесу'],
    ['/сімейні-справи/', 'Сімейні справи'],
    ['/кримінальні-справи/', 'Кримінальні справи'],
    ['/статті/', 'Статті'],
    ['/контакти/', 'Контакти'],
  ];
  const ph = company.phones[0];
  const body = `
<style>
.sl404{position:relative;background:var(--ink);color:var(--on-dark);overflow:hidden;isolation:isolate;padding-block:clamp(3.5rem,7vw,7rem)}
.sl404::before{content:"";position:absolute;inset:-20% -10% auto auto;width:min(70vw,900px);aspect-ratio:1;background:radial-gradient(closest-side,rgba(184,145,58,.16),transparent 70%);z-index:-1;pointer-events:none}
.sl404__in{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:clamp(2.5rem,5vw,5rem);align-items:center}
.sl404__code{display:inline-flex;align-items:center;gap:.6rem;font:600 .75rem/1.2 var(--ff-body);letter-spacing:.16em;text-transform:uppercase;color:var(--gold-pale);margin-bottom:1.25rem}
.sl404__code b{font:italic 500 1.6rem/1 var(--ff-display);letter-spacing:0;color:var(--gold-lt);text-transform:none}
.sl404__t{font:600 var(--fs-h1)/1.05 var(--ff-display);color:#FBF6EC;letter-spacing:-.01em}
.sl404__t em{font-style:italic;font-weight:500;color:var(--gold-pale)}
.sl404__d{margin-top:1.25rem;max-width:36rem;color:#CFC7BA;font-size:var(--fs-lead)}
.sl404 .actions{margin-top:1.75rem}
.sl404__form{display:flex;gap:.6rem;margin-top:2rem;max-width:36rem}
.sl404__form .search{flex:1;min-width:0}
.sl404__form .btn{flex:none}
.sl404__phone{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin-top:1.5rem;color:var(--on-dark-muted);font-size:.95rem}
.sl404__phone .i{color:var(--gold);width:1.1rem}
.sl404__phone a{color:#FBF6EC;font-weight:600;text-decoration:none;border-bottom:1px solid rgba(216,188,126,.45)}
.sl404__phone a:hover{border-color:var(--gold)}
/* illustration */
.sl404__art{position:relative;width:100%;max-width:580px;justify-self:center}
.sl404__art svg{width:100%;height:auto;overflow:visible}
.sl404__sheet{filter:drop-shadow(0 18px 30px rgba(0,0,0,.45))}
.sl404__disp{font-family:var(--ff-display)}
.sl404__ui{font-family:var(--ff-body)}
.sl404__stamp{transform-box:fill-box;transform-origin:center;animation:sl404Stamp 1s cubic-bezier(.3,1.4,.5,1) .5s both}
.sl404__lens{animation:sl404Search 7s ease-in-out infinite}
.sl404__sign{stroke-dasharray:420;stroke-dashoffset:420;animation:sl404Sign 2.2s ease-out 1.4s forwards}
.sl404__blank{animation:sl404Blink 2.4s ease-in-out infinite}
.sl404__note{position:absolute;left:-1.5rem;top:-2.5rem;max-width:15.5rem;padding:1rem 1.1rem;background:var(--ink-3);border:1px solid var(--line-dark);border-left:2px solid var(--gold);box-shadow:0 18px 40px -16px rgba(0,0,0,.7);font-size:.85rem;line-height:1.5;color:#CFC7BA;animation:sl404Float 7s ease-in-out infinite}
.sl404__note strong{display:block;margin-bottom:.35rem;font:600 .7rem/1.2 var(--ff-body);letter-spacing:.16em;text-transform:uppercase;color:var(--gold-pale)}
@keyframes sl404Stamp{0%{opacity:0;transform:scale(1.7) rotate(-4deg)}60%{opacity:.95;transform:scale(.96) rotate(-14deg)}100%{opacity:.9;transform:scale(1) rotate(-12deg)}}
@keyframes sl404Search{0%,100%{transform:translate(0,0)}30%{transform:translate(-54px,-118px)}55%{transform:translate(40px,-60px)}80%{transform:translate(-12px,6px)}}
@keyframes sl404Sign{to{stroke-dashoffset:0}}
@keyframes sl404Blink{0%,100%{opacity:.35}50%{opacity:.9}}
@keyframes sl404Float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@media (max-width:960px){
  .sl404__in{grid-template-columns:1fr}
  .sl404__art{order:-1;max-width:420px}
  .sl404__note{left:auto;right:-.5rem;top:-2rem}
}
@media (max-width:560px){
  .sl404__art{max-width:320px}
  .sl404__note{display:none}
  .sl404__form{flex-direction:column}
  .sl404 .actions .btn{flex:1 1 100%}
}
@media (prefers-reduced-motion:reduce){
  .sl404 *{animation:none!important}
  .sl404__sign{stroke-dashoffset:0}
  .sl404__stamp{opacity:.9;transform:rotate(-12deg)}
}
</style>
<section class="sl404" aria-labelledby="sl404-t">
  <div class="wrap sl404__in">
    <div class="sl404__text">
      <p class="sl404__code"><b aria-hidden="true">§ 404</b>Помилка · сторінку не знайдено</p>
      <h1 class="sl404__t" id="sl404-t">Цієї сторінки <em>немає в матеріалах справи</em></h1>
      <p class="sl404__d">Ми уважно переглянули опис документів, але за цією адресою нічого не знайшли. Можливо, сторінку перенесли під час оновлення сайту або в посиланні є помилка. Підкажемо, куди звернутися далі.</p>
      <div class="actions">${btn('На головну', { href: '/', cls: 'btn btn--gold' })}${btn('Отримати консультацію', { consult: true, cls: 'btn btn--line', ic: null })}</div>
      <form class="sl404__form" action="/послуги/" method="get" role="search">
        <label class="search">${icon('search', 'i')}<input type="search" name="q" placeholder="Пошук: розлучення, ДТП, спадщина…" aria-label="Пошук послуги" autocomplete="off"></label>
        <button class="btn btn--line" type="submit">Знайти</button>
      </form>
      <nav class="finder" aria-label="Основні розділи сайту">
        <p class="finder__t">Основні розділи</p>
        <ul class="finder__list">${links.map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ul>
      </nav>
      <p class="sl404__phone">${icon('phone', 'i')}Або опишіть ситуацію юристу: <a href="${ph.href}">${esc(ph.display)}</a></p>
    </div>
    <div class="sl404__art" aria-hidden="true">
      <svg viewBox="0 0 540 560" focusable="false">
        <defs>
          <linearGradient id="sl404Gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EAD49A"/><stop offset=".55" stop-color="#C9A24F"/><stop offset="1" stop-color="#8E6B27"/></linearGradient>
          <linearGradient id="sl404Folder" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#D9C39A"/><stop offset="1" stop-color="#B99A62"/></linearGradient>
          <radialGradient id="sl404Glass" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#FBF8F2" stop-opacity=".06"/></radialGradient>
          <path id="sl404Ring" d="M0 -47 A47 47 0 1 1 -.01 -47"/>
        </defs>
        <!-- folder -->
        <g transform="rotate(-5 270 300)">
          <path d="M70 120 h120 l18 -24 h120 l14 24 h128 v360 a6 6 0 0 1 -6 6 h-388 a6 6 0 0 1 -6 -6z" fill="url(#sl404Folder)"/>
          <text class="sl404__ui" x="214" y="114" font-size="11" font-weight="700" letter-spacing="2" fill="#5E4A22">СПРАВА № 404</text>
          <path d="M70 140 h400" stroke="#8A6A24" stroke-opacity=".35"/>
        </g>
        <!-- sheet: inventory of case documents -->
        <g class="sl404__sheet" transform="rotate(2.5 270 300)">
          <rect x="108" y="88" width="320" height="410" rx="3" fill="#FBF8F2"/>
          <rect x="120" y="100" width="296" height="386" fill="none" stroke="#E1CCB6"/>
          <g transform="translate(140 132)">
            <circle r="13" fill="none" stroke="#9B948A" stroke-width="1.2"/>
            <text class="sl404__disp" y="7" text-anchor="middle" font-size="20" font-weight="600" fill="#8A6A24">§</text>
          </g>
          <text class="sl404__ui" x="162" y="128" font-size="10" font-weight="700" letter-spacing="2.4" fill="#5E5850">ОПИС ДОКУМЕНТІВ</text>
          <text class="sl404__disp" x="162" y="148" font-size="22" font-style="italic" font-weight="500" fill="#1F1D1A">Справа № 404</text>
          <path d="M136 168 H400" stroke="#1F1D1A" stroke-opacity=".7"/>
          <g class="sl404__ui" font-size="12.5" fill="#1F1D1A">
            <text x="138" y="200" fill="#7A5C1E" font-weight="700">1</text><text x="160" y="200">Головна сторінка</text><text x="364" y="200" text-anchor="end" fill="#5E5850">арк. 1</text>
            <text x="138" y="236" fill="#7A5C1E" font-weight="700">2</text><text x="160" y="236">Послуги</text><text x="364" y="236" text-anchor="end" fill="#5E5850">арк. 2</text>
            <text x="138" y="272" fill="#7A5C1E" font-weight="700">3</text><text x="160" y="272">Консультації</text><text x="364" y="272" text-anchor="end" fill="#5E5850">арк. 3</text>
            <text x="138" y="308" fill="#7A5C1E" font-weight="700">4</text><text x="160" y="308">Контакти</text><text x="364" y="308" text-anchor="end" fill="#5E5850">арк. 4</text>
          </g>
          <g stroke="#1F1D1A" stroke-opacity=".25" stroke-dasharray="1 4"><path d="M260 200 H322M218 236 H322M246 272 H322M232 308 H322"/></g>
          <g fill="none" stroke="#B8913A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M378 195 l5 5 l9 -10M378 231 l5 5 l9 -10M378 267 l5 5 l9 -10M378 303 l5 5 l9 -10"/></g>
          <!-- the missing entry -->
          <rect class="sl404__blank" x="132" y="326" width="272" height="34" rx="2" fill="#F3ECE1" stroke="#B8913A" stroke-dasharray="5 4"/>
          <g class="sl404__ui" font-size="12.5"><text x="138" y="348" fill="#7A5C1E" font-weight="700">404</text><text x="168" y="348" fill="#1F1D1A" font-weight="600">Ця сторінка</text><text x="364" y="348" text-anchor="end" fill="#5E5850">—</text><text x="392" y="349" text-anchor="middle" fill="#7A5C1E" font-weight="700" font-size="15">?</text></g>
          <g stroke="#1F1D1A" stroke-opacity=".12"><path d="M136 392 H400M136 416 H330"/></g>
          <!-- signature -->
          <text class="sl404__ui" x="138" y="466" font-size="9.5" letter-spacing="1.6" fill="#5E5850">ПІДПИС</text>
          <path d="M190 468 H300" stroke="#1F1D1A" stroke-opacity=".35"/>
          <path class="sl404__sign" d="M196 462 c8 -22 14 -24 14 -8 s6 10 14 -6 c6 -12 10 -8 10 2 s8 6 16 -8 c4 -6 8 -2 6 6 c-2 8 18 2 40 -6" fill="none" stroke="#24221E" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <!-- stamp -->
        <g transform="translate(372 438)">
          <g class="sl404__stamp">
            <g fill="none" stroke="#7A5C1E" style="mix-blend-mode:multiply">
              <circle r="58" stroke-width="3"/>
              <circle r="38" stroke-width="1.4"/>
            </g>
            <text class="sl404__ui" font-size="9.6" font-weight="700" letter-spacing="2.2" fill="#7A5C1E"><textPath href="#sl404Ring">SSLAW · ЮРИДИЧНА КОМПАНІЯ · ЛЬВІВ ·</textPath></text>
            <text class="sl404__ui" y="-4" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="1.4" fill="#7A5C1E">НЕ</text>
            <text class="sl404__ui" y="11" text-anchor="middle" font-size="11" font-weight="700" letter-spacing=".6" fill="#7A5C1E">ЗНАЙДЕНО</text>
          </g>
        </g>
        <!-- fountain pen -->
        <g transform="translate(18 470) rotate(-28)">
          <rect x="0" y="-9" width="150" height="18" rx="9" fill="#24221E" stroke="#3A3731"/>
          <rect x="102" y="-9" width="8" height="18" fill="url(#sl404Gold)"/>
          <rect x="18" y="-11" width="62" height="4" rx="2" fill="url(#sl404Gold)"/>
          <path d="M150 -8 L188 0 L150 8 Z" fill="url(#sl404Gold)"/>
          <path d="M156 0 H186" stroke="#5E4A22" stroke-width="1"/>
          <circle cx="164" cy="0" r="1.8" fill="#5E4A22"/>
        </g>
        <!-- magnifier -->
        <g class="sl404__lens">
          <g transform="translate(268 344)">
            <circle r="46" fill="url(#sl404Glass)" stroke="url(#sl404Gold)" stroke-width="8"/>
            <circle r="46" fill="none" stroke="#5E4A22" stroke-opacity=".5" stroke-width="1"/>
            <path d="M-24 -22 a32 32 0 0 1 20 -10" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>
            <path d="M33 33 L44 44" stroke="url(#sl404Gold)" stroke-width="10"/>
            <rect x="44" y="38" width="62" height="16" rx="8" transform="rotate(45 44 46)" fill="#24221E" stroke="#3A3731"/>
          </g>
        </g>
      </svg>
      <div class="sl404__note"><strong>Резолюція</strong>Сторінку визнано відсутньою. Рекомендовано повернутися на головну або скористатися пошуком послуг.</div>
    </div>
  </div>
</section>`;
  built.set('/404/', { noindex: true });
  writeFileSync(join(DIST, '404.html'), page({ path: '/404.html', title: 'Сторінку не знайдено | SSLAW', description: 'Сторінку не знайдено.', body, noindex: true }));
}

function redirectPages() {
  for (const [from, to] of Object.entries(redirects)) {
    write(from, `<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><title>Сторінку перенесено — SSLAW</title><meta name="robots" content="noindex"><link rel="canonical" href="${abs(to)}"><meta http-equiv="refresh" content="0; url=${encodeURI(to)}"></head><body><p>Сторінку перенесено: <a href="${encodeURI(to)}">${esc(to)}</a></p></body></html>`);
  }
  // Apache 301s (the original site ran on Apache/WordPress)
  const lines = ['# 301 redirects for merged / retired URLs of the previous WordPress site', 'Options -Indexes', 'ErrorDocument 404 /404.html', 'AddDefaultCharset utf-8', '<IfModule mod_rewrite.c>', 'RewriteEngine On'];
  for (const [from, to] of Object.entries(redirects)) lines.push(`RewriteRule ^${from.slice(1).replace(/\/$/, '')}/?$ ${encodeURI(to)} [R=301,L,NE]`);
  lines.push('RewriteRule ^(.+)/(?:[^/]+)/attachment/.*$ /$1/ [R=301,L]', '</IfModule>',
    '<IfModule mod_expires.c>', 'ExpiresActive On', 'ExpiresByType text/css "access plus 1 year"', 'ExpiresByType application/javascript "access plus 1 year"', 'ExpiresByType font/woff2 "access plus 1 year"', 'ExpiresByType image/webp "access plus 6 months"', 'ExpiresByType image/jpeg "access plus 6 months"', 'ExpiresByType image/svg+xml "access plus 6 months"', '</IfModule>',
    '<IfModule mod_deflate.c>', 'AddOutputFilterByType DEFLATE text/html text/css application/javascript image/svg+xml application/json', '</IfModule>');
  writeFileSync(join(DIST, '.htaccess'), lines.join('\n') + '\n');
}

function sitemapRobots() {
  const urls = [...built.entries()].filter(([p, v]) => !v.noindex && p !== '/404/').map(([p]) => p);
  const prio = (p) => (p === '/' ? '1.0' : areas.some((a) => a.path === p) || p === '/послуги/' ? '0.8' : '0.6');
  writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `<url><loc>${abs(p)}</loc><priority>${prio(p)}</priority></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${company.url}/sitemap.xml\n`);
}

// ---------- run ----------
home();
servicesHub();
areas.forEach(areaPage);
const servicePaths = new Set(areas.flatMap((a) => a.services.map(([p]) => p)).filter((p) => byPath[p] && !areas.some((a) => a.path === p) && p !== '/abonenske_obslugovuvannya/'));
servicePaths.forEach(servicePage);
posts.forEach(postPage);
journal();
about();
consultations();
prices();
abonent();
reviews();
contacts();
military();
notFound();
redirectPages();

// any imported page not yet placed? (safety net — keeps every original URL alive)
const skip = new Set(['/', '/послуги/', '/статті/', '/контакти/', '/консультації/', '/юридичні-послуги-ціни/', '/відгуки/', ...Object.keys(redirects)]);
for (const p of raw) {
  if (!built.has(p.path) && !skip.has(p.path)) { console.warn('unplaced page → rendered as service:', p.path); servicePage(p.path); }
}
sitemapRobots();

// assets
cpSync(join(ROOT, 'src/assets'), join(DIST, 'assets'), { recursive: true, filter: (s) => !s.includes('/img/src') });
for (const f of readdirSync(join(ROOT, 'src/public'))) cpSync(join(ROOT, 'src/public', f), join(DIST, f), { recursive: true });
// cache-busting version from asset contents
const v = createHash('md5').update(readFileSync(join(ROOT, 'src/assets/css/main.css')) + readFileSync(join(ROOT, 'src/assets/js/main.js'))).digest('hex').slice(0, 8);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.html') ? [join(d, e.name)] : []));
// Make every internal URL relative to the page, so the site works from any location:
// the real domain root, a GitHub Pages project path (…github.io/sslaw/), a sub-folder (/dist/) or a local server.
const relPrefix = (file) => { const depth = relative(DIST, dirname(file)).split(sep).filter(Boolean).length; return depth ? '../'.repeat(depth) : './'; };
const relUrl = (u, pre) => (u.startsWith('/') && !u.startsWith('//') ? pre + u.slice(1) : u);
for (const f of walk(DIST)) {
  const pre = relPrefix(f);
  let h = readFileSync(f, 'utf8').replace(/__V__/g, v);
  h = h.replace(/(\s(?:href|src|action|data-src)=")([^"]*)"/g, (m, a, u) => `${a}${relUrl(u, pre)}"`)
    .replace(/(\ssrcset=")([^"]*)"/g, (m, a, list) => `${a}${list.split(',').map((x) => x.trim().replace(/^\S+/, (u) => relUrl(u, pre))).join(', ')}"`)
    .replace(/(http-equiv="refresh" content="0; url=)([^"]*)"/g, (m, a, u) => `${a}${relUrl(u, pre)}"`);
  if (f === join(DIST, '404.html')) {
    // GitHub Pages serves 404.html for a missing URL at any depth: point relative links at the site root
    h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<script>(function(){var p=location.pathname,b='/',i=p.indexOf('/dist/');if(i>-1)b=p.slice(0,i+6);else if(/\\.github\\.io$/.test(location.hostname)){var s=p.split('/')[1];if(s)b='/'+s+'/';}var e=document.createElement('base');e.href=b;document.head.appendChild(e);})();</script>`);
  }
  writeFileSync(f, h);
}
const cssFile = join(DIST, 'assets/css/main.css');
writeFileSync(cssFile, readFileSync(cssFile, 'utf8').replace(/url\(\/assets\//g, 'url(../'));
const mf = join(DIST, 'site.webmanifest');
writeFileSync(mf, readFileSync(mf, 'utf8').replace(/"\/([^"]*)"/g, '"./$1"'));
writeFileSync(join(DIST, '.nojekyll'), '');
console.log(`built ${built.size} pages + ${Object.keys(redirects).length} redirects → dist/`);
