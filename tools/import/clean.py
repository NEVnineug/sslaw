"""Clean WordPress entry-content of crawled sslaw.com.ua pages into tidy semantic HTML.

usage: python3 -I clean.py <orig_dir> <out_json>
"""
import sys, re, json, html, urllib.parse, os
from html.parser import HTMLParser

ORIG, OUT = sys.argv[1], sys.argv[2]

ACRONYMS = ['SSLAW', 'ДТП', 'ФОП', 'ФО-П', 'ПДР', 'ДФС', 'КПК', 'ЄСВ', 'ІПН', 'РАГС', 'ЗАГС', 'НААУ', 'ВСУ', 'ВССУ',
            'ЄСПЛ', 'ТЗ', 'ТзОВ', 'ТОВ', 'ПП', 'ЄДР', 'КУАП', 'ЦК', 'СК', 'КЗпП', 'ЗК', 'ПК', 'ЄДРПОУ', 'UA', 'ООН']


class Node:
    def __init__(self, tag, attrs=None, parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs or {}), parent, []


VOID = {'br', 'img', 'hr', 'input', 'meta', 'link', 'source', 'wbr'}


class TreeBuilder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node('root')
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.children.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        self.cur.children.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        c = self.cur
        while c is not None and c.tag != tag:
            c = c.parent
        if c is not None and c.parent is not None:
            self.cur = c.parent

    def handle_data(self, data):
        self.cur.children.append(data)


BLOCK = {'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'div', 'ul', 'ol', 'table', 'tr', 'td', 'th',
         'tbody', 'thead', 'figure', 'figcaption', 'section', 'center', 'pre', 'dl', 'dt', 'dd'}


def fix_href(h):
    if not h:
        return None
    h = html.unescape(h).strip()
    if h.startswith('//'):
        h = 'https:' + h
    p = urllib.parse.urlparse(h)
    if 'vk.com' in p.netloc and p.path.startswith('/away'):
        q = urllib.parse.parse_qs(p.query)
        if 'to' in q:
            return fix_href(q['to'][0])
    if p.netloc in ('sslaw.com.ua', 'www.sslaw.com.ua'):
        path = urllib.parse.unquote(p.path)
        if path.startswith('/wp-content'):
            return h
        return path if path.endswith('/') else path + '/'
    return h


def inline(node, out, img_out):
    """Serialize inline content; returns list of (kind, value)."""
    for ch in node.children:
        if isinstance(ch, str):
            out.append(('t', ch))
            continue
        t = ch.tag
        if t in ('script', 'style'):
            continue
        if t == 'br':
            out.append(('br', None))
        elif t == 'img':
            img_out.append(ch.attrs)
        elif t == 'a':
            sub = []
            inline(ch, sub, img_out)
            out.append(('a', (fix_href(ch.attrs.get('href')), sub)))
        elif t in ('strong', 'b'):
            sub = []
            inline(ch, sub, img_out)
            out.append(('b', sub))
        elif t in ('em', 'i'):
            sub = []
            inline(ch, sub, img_out)
            out.append(('i', sub))
        elif t in BLOCK:
            out.append(('block', ch))
        else:
            inline(ch, out, img_out)


def text_of(items):
    s = ''
    for k, v in items:
        if k == 't':
            s += v
        elif k == 'br':
            s += '\n'
        elif k == 'a':
            s += text_of(v[1])
        elif k in ('b', 'i'):
            s += text_of(v)
    return s


def bold_len(items):
    n = 0
    for k, v in items:
        if k == 'b':
            n += len(text_of(v).strip())
        elif k == 'a':
            n += bold_len(v[1])
        elif k == 'i':
            n += bold_len(v)
    return n


def esc(s):
    return html.escape(s, quote=False)


def render(items, keep_bold=False):
    s = ''
    for k, v in items:
        if k == 't':
            s += esc(v)
        elif k == 'br':
            s += '<br>'
        elif k == 'a':
            href, sub = v
            inner = render(sub, keep_bold)
            if not href or not inner.strip():
                s += inner
            elif href.startswith(('mailto:', 'tel:')):
                s += f'<a href="{html.escape(href)}">{inner}</a>'
            elif href.startswith('/'):
                s += f'<a href="{esc(href)}">{inner}</a>'
            else:
                s += f'<a href="{html.escape(href)}" target="_blank" rel="noopener nofollow">{inner}</a>'
        elif k == 'b':
            inner = render(v, keep_bold)
            s += f'<strong>{inner}</strong>' if keep_bold and inner.strip() else inner
        elif k == 'i':
            inner = render(v, keep_bold)
            s += f'<em>{inner}</em>' if inner.strip() else inner
    return s


def norm_space(s):
    s = s.replace('\xa0', ' ')
    s = re.sub(r'[ \t\r\f\v]+', ' ', s)
    s = re.sub(r' *<br> *', '<br>', s)
    s = re.sub(r'(<br>)+$', '', s.strip())
    s = re.sub(r'^(<br>)+', '', s)
    s = re.sub(r'\s+([,.;:!?])', r'\1', s)
    return s.strip()


def fix_words(s):
    U = r'[A-ZА-ЯІЇЄҐ]{2,}|[А-ЯІЇЄҐA-Z](?=\s+[A-ZА-ЯІЇЄҐ]{2,})'
    def run_rep(m):
        run = m.group(0)
        words = re.findall(r'[A-ZА-ЯІЇЄҐ]+', run)
        if len(words) < 2:
            w = run
            return w if (w in ACRONYMS or len(w) < 5) else w.lower()
        return re.sub(r'[A-ZА-ЯІЇЄҐ]+', lambda x: x.group(0) if x.group(0) in ACRONYMS else x.group(0).lower(), run)
    s = re.sub(r'(?<![\w&#])[A-ZА-ЯІЇЄҐ]+(?:[\s,–\-]+[A-ZА-ЯІЇЄҐ]+)*(?![\w;])', run_rep, s)
    s = re.sub(r'([.!?]\s+)([a-zа-яіїєґ])', lambda m: m.group(1) + m.group(2).upper(), s)
    return s


def fix_case(s):
    letters = [c for c in s if c.isalpha()]
    if not letters:
        return s
    up = sum(1 for c in letters if c.isupper()) / len(letters)
    if up < 0.6:
        return s
    low = s.lower()
    low = re.sub(r'^(\W*)(\w)', lambda m: m.group(1) + m.group(2).upper(), low)
    low = re.sub(r'([.!?]\s+)(\w)', lambda m: m.group(1) + m.group(2).upper(), low)
    for a in ACRONYMS:
        low = re.sub(r'(?<!\w)' + re.escape(a.lower()) + r'(?!\w)', a, low)
    low = re.sub(r'(?<!\w)львів', 'Львів', low)
    low = re.sub(r'(?<!\w)україн', 'Україн', low)
    return low


BRAND_RE = [(r'«\s*Сслав\s*»?|«Сслав|“Sslaw\s*”|“SSLAW\s*”|«SSLaw»|«ССЛАВ»|"Sslaw"|“Sslaw”', '«SSLAW»'),
            (r'\bSslaw\b|\bSSLaw\b|\bSslaw\b', 'SSLAW'), (r'(?<!\w)Сслав(?!\w)', 'SSLAW'), (r'(?<!\w)ССЛАВ(?!\w)', 'SSLAW')]


def brand(s):
    for a, b in BRAND_RE:
        s = re.sub(a, b, s)
    s = s.replace('«SSLAW»»', '«SSLAW»')
    return s


LIST_RE = re.compile(r'^\s*(?:[–—\-•¨·▪●]|&#8211;)\s*')
OL_RE = re.compile(r'^\s*(\d{1,2})[).]\s+')
STEP_RE = re.compile(r'^\s*(Крок\s+\d+\.)')


def blocks_from(node, out, imgs):
    """Recursively produce flat block list: (type, html, text, meta)."""
    items = []

    def flush(tag):
        nonlocal items
        if items:
            if any(k != 't' or v.strip() for k, v in items):
                out.append((tag, items))
            items = []

    tag = node.tag
    btag = tag if tag in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote') else 'p'
    for ch in node.children:
        if isinstance(ch, str):
            items.append(('t', ch))
            continue
        if ch.tag in ('script', 'style'):
            continue
        if ch.tag in BLOCK:
            flush(btag)
            if ch.tag in ('ul', 'ol'):
                out.append(('list-start', ch.tag))
                blocks_from(ch, out, imgs)
                out.append(('list-end', ch.tag))
            elif ch.tag == 'table':
                out.append(('table', ch))
            else:
                blocks_from(ch, out, imgs)
        elif ch.tag == 'img':
            flush(btag)
            imgs.append(ch.attrs)
            out.append(('img', ch.attrs))
        else:
            sub = []
            inline(Node('x', parent=None) if False else ch_wrap(ch), sub, imgs)
            # inline() may emit nested blocks
            for k, v in sub:
                if k == 'block':
                    flush(btag)
                    blocks_from(v, out, imgs)
                else:
                    items.append((k, v))
    flush(btag)


def ch_wrap(ch):
    w = Node('wrap')
    w.children = [ch]
    return w


def table_html(t):
    rows = []

    def walk(n):
        for c in n.children:
            if isinstance(c, str):
                continue
            if c.tag == 'tr':
                cells = []
                for td in c.children:
                    if isinstance(td, str) or td.tag not in ('td', 'th'):
                        continue
                    sub = []
                    inline(td, sub, [])
                    flat = []
                    for k, v in sub:
                        if k == 'block':
                            s2 = []
                            inline(v, s2, [])
                            flat += s2 + [('br', None)]
                        else:
                            flat.append((k, v))
                    cells.append(norm_space(brand(render(flat))))
                rows.append(cells)
            else:
                walk(c)
    walk(t)
    rows = [r for r in rows if any(x.strip() for x in r)]
    if not rows:
        return ''
    h = '<div class="table-wrap"><table>'
    for i, r in enumerate(rows):
        h += '<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>'
    return h + '</table></div>'


def clean_page(raw):
    m = re.search(r'<div class="entry-content">(.*?)</div><!-- \.entry-content -->', raw, re.S)
    if not m:
        return None
    tb = TreeBuilder()
    tb.feed(m.group(1))
    out, imgs = [], []
    blocks_from(tb.root, out, imgs)

    # Normalize to final blocks
    final = []  # dicts: {t:'h'|'p'|'li'|'img'|'table'|'quote', ...}
    list_stack = []
    for typ, val in out:
        if typ == 'list-start':
            list_stack.append(val)
            continue
        if typ == 'list-end':
            if list_stack:
                list_stack.pop()
            final.append({'t': 'break'})
            continue
        if typ == 'img':
            final.append({'t': 'img', 'attrs': val})
            continue
        if typ == 'table':
            th = table_html(val)
            if th:
                final.append({'t': 'table', 'html': th})
            continue
        items = val
        txt = norm_space(text_of(items))
        if not txt:
            continue
        # split paragraphs that contain <br> separated list lines
        level = int(typ[1]) if typ[0] == 'h' and len(typ) == 2 else None
        if typ == 'li':
            final.append({'t': 'li', 'ordered': (list_stack[-1] == 'ol') if list_stack else False,
                          'html': render(items), 'text': txt})
            continue
        if level:
            final.append({'t': 'h', 'level': level, 'html': render(items), 'text': txt})
            continue
        if typ == 'blockquote':
            final.append({'t': 'quote', 'html': render(items, True), 'text': txt})
            continue
        # paragraph
        rendered = render(items)
        parts = [p for p in re.split(r'<br>', norm_space(rendered)) if p.strip()]
        allbold = bold_len(items) >= 0.85 * len(txt.replace(' ', '')) * 0.9 and len(txt) < 160
        if allbold and len(parts) == 1 and not LIST_RE.match(txt):
            final.append({'t': 'h', 'level': 7, 'html': rendered, 'text': txt})
            continue
        if len(parts) > 1 and sum(1 for p in parts if LIST_RE.match(html.unescape(re.sub('<[^>]+>', '', p)))) >= max(2, len(parts) - 1):
            for p in parts:
                final.append({'t': 'p', 'html': p, 'text': re.sub('<[^>]+>', '', p)})
            continue
        final.append({'t': 'p', 'html': rendered, 'text': txt})

    # Determine heading levels -> h2/h3
    exp = []
    for b in final:
        if b['t'] == 'p' and '<br>' in norm_space(b['html']):
            for part in norm_space(b['html']).split('<br>'):
                if re.sub('<[^>]+>', '', part).strip():
                    exp.append({'t': 'p', 'html': part, 'text': html.unescape(re.sub('<[^>]+>', '', part))})
        else:
            exp.append(b)
    final = exp
    # paragraphs ending with ';' in a run -> list items
    i = 0
    while i < len(final):
        if final[i]['t'] == 'p' and final[i]['text'].rstrip().endswith(';'):
            j = i
            while j < len(final) and final[j]['t'] == 'p' and final[j]['text'].rstrip().endswith(';') and len(final[j]['text']) < 400:
                j += 1
            if j < len(final) and final[j]['t'] == 'p' and len(final[j]['text']) < 120 and j - i >= 1:
                j += 1
            if j - i >= 2:
                for k in range(i, j):
                    final[k] = {'t': 'li', 'ordered': False, 'html': final[k]['html'], 'text': final[k]['text']}
                final.insert(j, {'t': 'break'})
                i = j + 1
                continue
        i += 1
    hl = sorted({b['level'] for b in final if b['t'] == 'h'})
    # map: smallest existing level -> 2, everything else -> 3 ; bold-paragraph pseudo headings (7) -> 3 (or 2 if only)
    real = [l for l in hl if l != 7]
    lvl_map = {}
    if real:
        lvl_map[real[0]] = 2
        for l in real[1:]:
            lvl_map[l] = 3
        lvl_map[7] = 3
    else:
        lvl_map[7] = 2

    html_out = []
    in_list = None
    toc = []

    def close():
        nonlocal in_list
        if in_list:
            html_out.append(f'</{in_list}>')
            in_list = None

    def open_list(kind):
        nonlocal in_list
        if in_list != kind:
            close()
            html_out.append(f'<{kind}>')
            in_list = kind

    images = []
    for b in final:
        t = b['t']
        if t == 'break':
            close()
            continue
        if t == 'img':
            images.append(b['attrs'])
            continue
        if t == 'table':
            close()
            html_out.append(b['html'])
            continue
        h = norm_space(brand(b.get('html', '')))
        if t != 'table':
            h = re.sub(r'>([^<]+)<', lambda m: '>' + fix_words(m.group(1)) + '<', '>' + h + '<')[1:-1]
            h = cap(h)
        text = norm_space(brand(b.get('text', '')))
        if t == 'li':
            h = LIST_RE.sub('', h)
            h = re.sub(r'^(<a [^>]*>)\s*(?:[–—\-•¨·]\s*)?', r'\1', h)
            h = re.sub(r'\s*[;,.]\s*$', '', h) if len(h) < 400 else re.sub(r'\s*[;,]\s*$', '', h)
            h = re.sub(r'(</a>)\s*[;,.]$', r'\1', h)
            open_list('ol' if b['ordered'] else 'ul')
            html_out.append(f'<li>{cap(h)}</li>')
            continue
        if t == 'h':
            close()
            lv = lvl_map[b['level']]
            h = fix_case(re.sub('<[^>]+>', '', h)).rstrip(':').strip()
            h = re.sub(r'\s*[.;]$', '', h)
            if len(h) > 220:
                html_out.append(f'<p>{h}</p>')
                continue
            hid = slugify(h)
            if lv == 2:
                toc.append((hid, h))
            html_out.append(f'<h{lv} id="{hid}">{h}</h{lv}>')
            continue
        if t == 'quote':
            close()
            html_out.append(f'<blockquote><p>{h}</p></blockquote>')
            continue
        # paragraph
        plain = html.unescape(re.sub('<[^>]+>', '', h))
        if LIST_RE.match(plain):
            open_list('ul')
            item = re.sub(r'^\s*(?:[–—\-•¨·▪●]|&#8211;)\s*', '', h)
            item = re.sub(r'[;,]\s*$', '', item)
            html_out.append(f'<li>{cap(item)}</li>')
            continue
        mo = OL_RE.match(plain)
        if mo and len(plain) < 600:
            open_list('ol')
            html_out.append(f'<li>{cap(OL_RE.sub("", h))}</li>')
            continue
        close()
        if fix_case(plain) != plain and len(plain) < 200:
            html_out.append(f'<h3 id="{slugify(plain)}">{fix_case(plain).rstrip(":")}</h3>')
            continue
        html_out.append(f'<p>{h}</p>')
    close()
    # drop inline contact call-outs (handled by the new design's CTA blocks)
    PH = re.compile(r'(\(?0\d{2}\)?[\s-]?\d{3}[\s-]?\d[\s-]?\d{2}[\s-]?\d{1,3}|\d{10}|sslaw@ukr\.net|^\s*Телефонуйте\s*$|за телефонами вказаними)', re.I)
    kept = []
    for line in html_out:
        txt = html.unescape(re.sub('<[^>]+>', '', line)).strip()
        if line.startswith(('<p', '<h')) and txt and len(txt) < 260 and PH.search(txt) and not line.startswith('<li'):
            continue
        kept.append(line)
    # remove headings that have no content after them
    while kept and re.match(r'<h[23]', kept[-1]):
        kept.pop()
    out2 = []
    for i, line in enumerate(kept):
        if re.match(r'<h[23]', line) and i + 1 < len(kept) and re.match(r'<h2', kept[i + 1]) and line.startswith('<h3'):
            continue
        out2.append(line)
    html_out = out2
    toc = [t for t in toc if any(f'id="{t[0]}"' in l for l in html_out)]
    body = '\n'.join(html_out)
    body = re.sub(r'<(p|li|h2|h3)>\s*</\1>', '', body)
    return body, toc, images


def cap(s):
    m = re.match(r'^(\s*(?:<[^>]+>)*\s*)(\w)', s)
    if m:
        return m.group(1) + m.group(2).upper() + s[m.end():]
    return s


def slugify(s):
    s = re.sub(r'<[^>]+>', '', s).lower()
    s = re.sub(r'[^\w\s-]', '', s)
    s = re.sub(r'\s+', '-', s.strip())
    return s[:60].strip('-') or 'section'


pages = []
for f in sorted(os.listdir(os.path.join(ORIG, 'pages'))):
    if not f.endswith('.html'):
        continue
    raw = open(os.path.join(ORIG, 'pages', f), encoding='utf-8', errors='ignore').read()
    url = open(os.path.join(ORIG, 'pages', f + '.url')).read().strip()
    path = urllib.parse.unquote(urllib.parse.urlparse(url).path)
    body_class = (re.search(r'<body class="([^"]*)"', raw) or [None, ''])[1]
    kind = 'post' if 'single-post' in body_class else ('page' if re.search(r'\bpage\b', body_class) and 'attachment' not in body_class else 'other')
    if kind == 'other':
        continue
    title = re.search(r'<title>(.*?)</title>', raw, re.S)
    title = html.unescape(title.group(1).strip()) if title else ''
    title = re.sub(r'\s*\|\s*SSLAW.*$', '', title)
    h1 = re.search(r'<h1 class="entry-title">(.*?)</h1>', raw, re.S)
    h1 = html.unescape(re.sub('<[^>]+>', '', h1.group(1))).strip() if h1 else title
    desc = re.search(r'<meta name="description"\s+content="([^"]*)"', raw)
    desc = html.unescape(desc.group(1)).strip() if desc else ''
    date = re.search(r'<time class="entry-date" datetime="([^"]+)"', raw)
    date = date.group(1)[:10] if date else ''
    cats = re.findall(r'rel="category tag">([^<]+)<', raw)
    res = clean_page(raw)
    if not res:
        print('NO CONTENT', f, path)
        continue
    body, toc, imgs = res
    pages.append(dict(file=f, path=path, kind=kind, seo_title=brand(title), h1=brand(fix_case(h1)), desc=brand(desc),
                      date=date, cats=cats, html=body, toc=toc,
                      images=[{'src': fix_href(i.get('src')), 'alt': i.get('alt') or ''} for i in imgs]))

json.dump(pages, open(OUT, 'w'), ensure_ascii=False, indent=1)
print(len(pages), 'pages')
