/* SSLAW — progressive enhancement. Everything works without JS; this adds comfort. */
(function () {
  'use strict';
  var d = document, w = window, root = d.documentElement, body = d.body;
  root.classList.add('js');
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var desktop = w.matchMedia('(min-width: 1024px)');

  /* ---------- header shadow + mobile action bar ---------- */
  var hdr = $('[data-hdr]'), mbar = $('[data-mbar]');
  var onScroll = function () {
    var y = w.scrollY || 0;
    if (hdr) hdr.classList.toggle('is-scrolled', y > 8);
    if (mbar) mbar.classList.toggle('is-on', y > 480);
  };
  w.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- mega menu ---------- */
  var trigger = $('[data-mega-trigger]'), mega = $('#mega'), megaTimer;
  function setMega(open) {
    if (!mega || !trigger) return;
    clearTimeout(megaTimer);
    mega.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
  }
  if (trigger && mega) {
    var li = trigger.parentElement;
    trigger.addEventListener('click', function (e) {
      if (!desktop.matches) return;
      e.preventDefault();
      setMega(mega.hidden);
      if (!mega.hidden) { var f = $('a', mega); if (f && e.detail === 0) f.focus(); }
    });
    var enter = function () { if (desktop.matches && w.matchMedia('(hover: hover)').matches) { clearTimeout(megaTimer); megaTimer = setTimeout(function () { setMega(true); }, 90); } };
    var leave = function () { clearTimeout(megaTimer); megaTimer = setTimeout(function () { setMega(false); }, 220); };
    li.addEventListener('mouseenter', enter); li.addEventListener('mouseleave', leave);
    mega.addEventListener('mouseenter', function () { clearTimeout(megaTimer); });
    mega.addEventListener('mouseleave', leave);
    d.addEventListener('click', function (e) { if (!mega.hidden && !mega.contains(e.target) && e.target !== trigger && !trigger.contains(e.target)) setMega(false); });
    mega.addEventListener('focusout', function (e) { if (!mega.contains(e.relatedTarget) && e.relatedTarget !== trigger) setMega(false); });
  }

  /* ---------- mobile drawer ---------- */
  var burger = $('[data-burger]'), drawer = $('[data-drawer]');
  function setDrawer(open) {
    if (!burger || !drawer) return;
    drawer.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
    body.classList.toggle('is-locked', open);
  }
  if (burger) burger.addEventListener('click', function () { setDrawer(drawer.hidden); });
  if (drawer) drawer.addEventListener('click', function (e) { if (e.target.closest('a')) setDrawer(false); });
  desktop.addEventListener && desktop.addEventListener('change', function () { setDrawer(false); setMega(false); });

  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (mega && !mega.hidden) { setMega(false); trigger.focus(); }
    if (drawer && !drawer.hidden) { setDrawer(false); burger.focus(); }
  });

  /* ---------- consultation dialog ---------- */
  var dlg = $('#consult');
  var canDialog = dlg && typeof dlg.showModal === 'function';
  $$('[data-consult]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!canDialog) return;
      e.preventDefault();
      setDrawer(false);
      var topic = a.getAttribute('data-topic');
      var sel = $('select[name="topic"]', dlg);
      if (sel && topic) sel.value = topic;
      dlg.showModal();
      body.classList.add('is-locked');
      setTimeout(function () { var i = $('input[name="name"]', dlg); if (i) i.focus(); }, 60);
    });
  });
  if (canDialog) {
    dlg.addEventListener('close', function () { body.classList.remove('is-locked'); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  }

  /* ---------- forms ---------- */
  var endpoint = body.getAttribute('data-endpoint') || '';
  var email = body.getAttribute('data-email');
  $$('[data-form]').forEach(function (form) {
    var fields = { name: form.elements.name, phone: form.elements.phone };
    function check(el) {
      var ok = true;
      if (el.name === 'name') ok = el.value.trim().length >= 2;
      if (el.name === 'phone') ok = el.value.replace(/\D/g, '').length >= 9;
      var f = el.closest('.field'), err = f && $('.field__err', f);
      if (f) f.classList.toggle('is-invalid', !ok);
      if (err) err.hidden = ok;
      el.setAttribute('aria-invalid', String(!ok));
      if (err) el.setAttribute('aria-describedby', err.id);
      return ok;
    }
    Object.keys(fields).forEach(function (k) {
      var el = fields[k];
      if (!el) return;
      el.addEventListener('blur', function () { if (el.value) check(el); });
      el.addEventListener('input', function () { if (el.closest('.field').classList.contains('is-invalid')) check(el); });
    });
    if (fields.phone) fields.phone.addEventListener('input', function () { this.value = this.value.replace(/[^\d+()\-\s]/g, ''); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var okName = check(fields.name), okPhone = check(fields.phone);
      if (!okName || !okPhone) { (okName ? fields.phone : fields.name).focus(); return; }
      var data = {
        name: fields.name.value.trim(), phone: fields.phone.value.trim(),
        topic: form.elements.topic ? form.elements.topic.value : '', message: form.elements.message ? form.elements.message.value.trim() : '',
        page: location.href,
      };
      var done = function (txt) {
        var box = $('.form__done', form);
        if (txt) $('[data-done-text]', box).innerHTML = txt;
        box.hidden = false; form.classList.add('is-sent'); box.focus();
        if (w.gtag) w.gtag('event', 'generate_lead', { form_id: form.id });
      };
      var btn = $('button[type="submit"]', form);
      if (endpoint) {
        btn.disabled = true;
        fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
          .then(function (r) { if (!r.ok) throw new Error(r.status); done(); })
          .catch(function () { mailto(data); })
          .then(function () { btn.disabled = false; });
      } else mailto(data);
      function mailto(x) {
        var subj = 'Запит на консультацію — ' + x.name;
        var lines = ['Ім’я: ' + x.name, 'Телефон: ' + x.phone, x.topic ? 'Напрям: ' + x.topic : '', x.message ? '\nСитуація:\n' + x.message : '', '\nСторінка: ' + x.page].filter(Boolean);
        w.location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(lines.join('\n'));
        done('Ми підготували лист із вашим запитом у поштовому застосунку — надішліть його, і юрист зв’яжеться з вами. Якщо лист не відкрився або питання термінове, телефонуйте: <a href="tel:+380972482476">097 248 2 476</a>, <a href="tel:+380985007064">098 500 70 64</a>.');
      }
    });
  });

  /* ---------- reveal on scroll ---------- */
  var rv = $$('.reveal');
  if ('IntersectionObserver' in w && rv.length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('is-in'); });
  w.addEventListener('beforeprint', function () { rv.forEach(function (el) { el.classList.add('is-in'); }); });

  /* ---------- services search ---------- */
  var search = $('[data-search]');
  if (search) {
    var items = $$('[data-item]'), groups = $$('[data-area]'), count = $('[data-search-count]'), empty = $('[data-search-empty]');
    var norm = function (s) { return s.toLowerCase().replace(/[’'ʼ`]/g, '').replace(/ё/g, 'е'); };
    items.forEach(function (li) { li._t = norm(li.textContent); li._el = li.firstElementChild; li._h = li._el.innerHTML; });
    var run = function () {
      var q = norm(search.value.trim()), shown = 0;
      // crude Ukrainian stemming so «аліменти» finds «аліментів», «спадщина» — «спадщини»
      var stems = q.split(/\s+/).filter(Boolean).map(function (w) { return w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w; });
      items.forEach(function (li) {
        var hit = !q || stems.every(function (s) { return li._t.indexOf(s) > -1; });
        li.hidden = !hit; if (hit) shown++;
        li._el.innerHTML = li._h;
        if (q && hit && li._el.firstChild && li._el.firstChild.nodeType === 3) {
          var t = li._el.firstChild.nodeValue, i = norm(t).indexOf(stems[0]);
          if (i > -1) {
            var m = d.createElement('mark'); m.textContent = t.substr(i, stems[0].length);
            var rest = d.createTextNode(t.substr(i + stems[0].length));
            li._el.firstChild.nodeValue = t.substr(0, i);
            li._el.insertBefore(rest, li._el.firstChild.nextSibling);
            li._el.insertBefore(m, rest);
          }
        }
      });
      groups.forEach(function (g) { g.hidden = q && !$$('[data-item]:not([hidden])', g).length; });
      if (count) count.textContent = q ? shown + ' знайдено' : '';
      if (empty) empty.hidden = !q || shown > 0;
    };
    search.addEventListener('input', run);
    var qs = new URLSearchParams(location.search).get('q'); if (qs) { search.value = qs; run(); }
  }

  /* ---------- journal filters ---------- */
  var filters = $$('[data-filter]');
  filters.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-filter');
      filters.forEach(function (x) { var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', String(on)); });
      $$('[data-posts] .pcard').forEach(function (c) { c.classList.toggle('is-hidden', f !== 'all' && c.getAttribute('data-area') !== f); c.classList.add('is-in'); });
    });
  });

  /* ---------- table of contents highlight ---------- */
  var tocLinks = $$('.toc a');
  if (tocLinks.length && 'IntersectionObserver' in w) {
    var map = {}; tocLinks.forEach(function (a) { map[decodeURIComponent(a.hash.slice(1))] = a; });
    var tio = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { tocLinks.forEach(function (a) { a.classList.remove('is-active'); }); var a = map[en.target.id]; if (a) a.classList.add('is-active'); } });
    }, { rootMargin: '-20% 0px -70% 0px' });
    $$('.prose h2[id]').forEach(function (h) { tio.observe(h); });
  }

  /* ---------- map facade (loads Google Maps only on request) ---------- */
  $$('[data-map]').forEach(function (m) {
    var b = $('[data-map-load]', m);
    if (b) b.addEventListener('click', function () {
      var f = d.createElement('iframe');
      f.src = m.getAttribute('data-src'); f.title = 'Карта: офіс SSLAW у Львові'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
      m.innerHTML = ''; m.appendChild(f);
    });
  });

  /* ---------- analytics (production domain only, after load) ---------- */
  var ga = body.getAttribute('data-ga');
  if (ga && /(^|\.)sslaw\.com\.ua$/.test(location.hostname)) {
    w.addEventListener('load', function () {
      var go = function () {
        var s = d.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ga; d.head.appendChild(s);
        w.dataLayer = w.dataLayer || []; w.gtag = function () { w.dataLayer.push(arguments); }; w.gtag('js', new Date()); w.gtag('config', ga);
      };
      'requestIdleCallback' in w ? w.requestIdleCallback(go) : setTimeout(go, 1500);
    });
  }
})();
