"""첫 화면용 핵심 스타일 뽑기.

스타일 파일(static/style.css)을 규칙 단위로 읽어, 목록(djdex/critical_home.json)에 든 규칙만 원래 순서 그대로 다시 모읍니다.
홈 화면이 처음 그려질 때 필요한 것만 문서 안에 넣고, 전체 파일은 뒤에서 받아 덧씌웁니다(전체 파일에는 같은 규칙이 모두 있어서 최종 모양은 달라지지 않음).

읽는 방식은 브라우저와 같습니다: 짝 없는 '}'가 나오면 바로 다음 규칙 하나를 통째로 버립니다(그 규칙은 실제 화면에도 적용되지 않으므로 핵심 스타일에도 넣지 않음).
"""
import json
import re
from pathlib import Path

CONTAINERS = ("media", "supports", "layer", "container", "document")
ALWAYS = ("view-transition",)


def _skip_str(s, i):
    q = s[i]
    i += 1
    while i < len(s):
        if s[i] == "\\":
            i += 2
            continue
        if s[i] == q:
            return i + 1
        i += 1
    return i


def _skip_url(s, i):
    depth = 0
    while i < len(s):
        c = s[i]
        if c in "\"'":
            i = _skip_str(s, i)
            continue
        if c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return i


def _skip_block(s, i):
    """s[i] == '{' → 짝이 맞는 '}' 다음 위치"""
    depth = 0
    while i < len(s):
        c = s[i]
        if c in "\"'":
            i = _skip_str(s, i)
            continue
        if c == "u" and s.startswith("url(", i):
            i = _skip_url(s, i + 3)
            continue
        if c == "/" and s.startswith("/*", i):
            j = s.find("*/", i + 2)
            i = len(s) if j < 0 else j + 2
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return i


def parse(s, i=0, end=None, top=True):
    """규칙 목록: {'t': 'rule'|'at'|'stmt', 'head', 'start', 'end', 'name', 'children'(at), 'dropped'}"""
    end = len(s) if end is None else end
    nodes, drop_next = [], False
    while i < end:
        while i < end and s[i] in " \t\r\n":
            i += 1
        if i >= end:
            break
        if s.startswith("/*", i):
            j = s.find("*/", i + 2)
            i = end if j < 0 else j + 2
            continue
        if s[i] == "}":
            if not top:
                break
            i += 1                      # 짝 없는 '}' : 바로 다음 규칙은 버려짐
            drop_next = True
            continue
        start = i
        while i < end:
            c = s[i]
            if c in "\"'":
                i = _skip_str(s, i)
                continue
            if c == "u" and s.startswith("url(", i):
                i = _skip_url(s, i + 3)
                continue
            if c in "{;}":
                break
            i += 1
        if i >= end or s[i] == "}":
            break
        if s[i] == ";":
            nodes.append({"t": "stmt", "head": s[start:i + 1], "start": start, "end": i + 1, "name": "", "dropped": drop_next})
            drop_next = False
            i += 1
            continue
        head = s[start:i].strip()
        m = re.match(r"@([a-zA-Z-]+)", head)
        name = m.group(1) if m else ""
        close = _skip_block(s, i)
        if name in CONTAINERS:
            nodes.append({"t": "at", "head": head, "start": start, "end": close, "name": name,
                          "children": parse(s, i + 1, close - 1, top=False), "dropped": drop_next})
        else:
            nodes.append({"t": "rule", "head": head, "start": start, "end": close, "name": name, "dropped": drop_next})
        drop_next = False
        i = close
    return nodes


def _norm(t):
    return re.sub(r"\s+", "", t)


def walk(nodes, ctx=()):
    """(규칙, 문맥) — 버려지는 규칙은 건너뜀"""
    for n in nodes:
        if n["dropped"]:
            continue
        if n["t"] == "at":
            yield from walk(n["children"], ctx + (_norm(n["head"]),))
        elif n["t"] == "rule":
            yield n, ctx


def key_of(n, ctx):
    return "⟩".join(ctx + (_norm(n["head"]),))


def build(s, nodes, keys):
    """keys 에 든 규칙만 원래 순서대로 모음. @font-face·@view-transition·@page 는 항상 넣고,
    @keyframes 는 남긴 글에서 이름이 쓰일 때만 넣음. 안이 비는 @media 는 통째로 뺌."""
    kept_keyframes = []

    def rec(nodes, ctx):
        out = []
        for n in nodes:
            if n["dropped"]:
                continue
            if n["t"] == "at":
                inner = rec(n["children"], ctx + (_norm(n["head"]),))
                if inner:
                    out.append((n, inner))
            elif n["t"] == "stmt":
                out.append(s[n["start"]:n["end"]])
            elif n["name"] in ALWAYS or key_of(n, ctx) in keys:
                out.append(s[n["start"]:n["end"]])
            elif n["name"] in ("keyframes", "-webkit-keyframes"):
                kept_keyframes.append(n)
        return out

    def flat(items):
        return "".join(it if isinstance(it, str) else it[0]["head"] + "{" + flat(it[1]) + "}" for it in items)

    tree = rec(nodes, ())
    body = flat(tree)
    extra = []
    for n in kept_keyframes:   # 남긴 규칙이 이름으로 쓰는 애니메이션만
        nm = re.match(r"@(?:-webkit-)?keyframes\s+([^\s{]+)", n["head"])
        if nm and re.search(r"(?<![\w-])" + re.escape(nm.group(1)) + r"(?![\w-])", body):
            extra.append(s[n["start"]:n["end"]])
    return body + "".join(extra)


def load_keys(path):
    return set(json.loads(Path(path).read_text(encoding="utf-8"))["keys"])


def critical_css(source_css, keys):
    return build(source_css, parse(source_css), keys)


# ---------------------------------------------------------------------------------------------
# 자동 고르기: 빌드 때마다 '이 화면의 문서와 스크립트에 나오는 이름'만으로 필요한 규칙을 고릅니다.
# 규칙의 선택자에 든 클래스(.x)·아이디(#x)·태그·속성이 모두 이름 모음에 있으면 남깁니다(넉넉하게 남기는 쪽: 모자라면 화면이 깨지고, 남으면 조금 커질 뿐).
# ---------------------------------------------------------------------------------------------
_ALWAYS_TAGS = {"html", "body", "*", "head"}


def _split_top(sel, sep=","):
    out, depth, cur, i, q = [], 0, [], 0, None
    while i < len(sel):
        c = sel[i]
        if q:
            cur.append(c)
            if c == "\\":
                i += 1
                cur.append(sel[i] if i < len(sel) else "")
            elif c == q:
                q = None
        elif c in "\"'":
            q = c
            cur.append(c)
        elif c in "([":
            depth += 1
            cur.append(c)
        elif c in ")]":
            depth -= 1
            cur.append(c)
        elif c == sep and depth == 0:
            out.append("".join(cur))
            cur = []
        else:
            cur.append(c)
        i += 1
    out.append("".join(cur))
    return [x.strip() for x in out if x.strip()]


def _strip_functional(sel):
    """:not(...)·:is(...)·:where(...)·:has(...) 같은 괄호 묶음은 '있어야 하는 것'이 아니므로 안을 비움(중첩 괄호 처리)."""
    res, i = [], 0
    while i < len(sel):
        m = re.match(r":(not|is|where|has|matches|-webkit-any|nth-child|nth-of-type|nth-last-child|lang|dir)\(", sel[i:])
        if m:
            j, depth = i + m.end(), 1
            while j < len(sel) and depth:
                if sel[j] == "(":
                    depth += 1
                elif sel[j] == ")":
                    depth -= 1
                j += 1
            res.append(":" + m.group(1))
            i = j
        else:
            res.append(sel[i])
            i += 1
    return "".join(res)


_ESC = re.compile(r"\\(?:[0-9a-fA-F]{1,6}\s?|.)")


def _unesc(x):
    return _ESC.sub(lambda m: (chr(int(m.group(0)[1:].strip(), 16)) if re.match(r"\\[0-9a-fA-F]", m.group(0)) else m.group(0)[1:]), x)


def selector_needs(alt):
    """한 선택자(쉼표 없음) → (클래스 집합, 아이디 집합, 태그 집합, 속성 이름 집합)"""
    a = _strip_functional(alt)
    a = re.sub(r"\[[^\]]*\]", lambda m: " [" + re.match(r"\[\s*([^\s=~|^$*\]]+)", m.group(0)).group(1) + "] " if re.match(r"\[\s*([^\s=~|^$*\]]+)", m.group(0)) else " ", a)
    a = re.sub(r"::?[-\w]+", " ", a)
    cls = {_unesc(x) for x in re.findall(r"\.((?:\\.|[-\w])+)", a)}
    ids = {_unesc(x) for x in re.findall(r"#((?:\\.|[-\w])+)", a)}
    attrs = set(re.findall(r"\[([^\]\s]+)\]", a))
    t = re.sub(r"\.((?:\\.|[-\w])+)|#((?:\\.|[-\w])+)|\[[^\]]*\]", " ", a)
    tags = {x.lower() for x in re.findall(r"(?<![-\w])([a-zA-Z][-\w]*)", t)}
    return cls, ids, tags, attrs


class Names:
    """문서·스크립트에서 모은 이름 모음"""
    def __init__(self, html, js_texts=()):
        self.classes, self.ids, self.tags, self.attrs = set(), set(), set(), set()
        for m in re.finditer(r"<([a-zA-Z][-\w]*)([^>]*)>", html):
            self.tags.add(m.group(1).lower())
            attrs = m.group(2)
            for am in re.finditer(r"([^\s=\"'<>/]+)(?:\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+))?", attrs):
                self.attrs.add(am.group(1).lower())
                v = (am.group(2) or "").strip("\"'")
                if am.group(1).lower() == "class":
                    self.classes.update(v.split())
                elif am.group(1).lower() == "id":
                    self.ids.add(v)
        words = set()
        for t in list(js_texts) + [re.sub(r"<[^>]+>", " ", html)]:
            words.update(re.findall(r"[-\w]+", t))
        self.words = words
        self.prefixes = {w for w in words if w.endswith(("-", "_")) and len(w) >= 2}
        for t in js_texts:   # 스크립트가 만드는 태그·속성
            self.tags.update(x.lower() for x in re.findall(r"createElement\(\s*[\"']([a-zA-Z][-\w]*)[\"']", t))
            self.tags.update(x.lower() for x in re.findall(r"\bel\(\s*[\"']([a-zA-Z][-\w]*)[\"']", t))
            self.tags.update(x.lower() for x in re.findall(r"<([a-zA-Z][-\w]*)[\s>/]", t))
            self.attrs.update(w.lower() for w in re.findall(r"[\"']([a-z][-a-z0-9]*)[\"']", t))

    def has_class(self, c):
        return c in self.classes or c in self.words or any(c.startswith(p) for p in self.prefixes)

    def has_id(self, i):
        return i in self.ids or i in self.words

    def has_attr(self, a):
        return a.lower() in self.attrs or a in self.words

    def has_tag(self, t):
        return t in _ALWAYS_TAGS or t in self.tags or t in ("root", "host")


def alt_possible(alt, names):
    cls, ids, tags, attrs = selector_needs(alt)
    return (all(names.has_class(c) for c in cls) and all(names.has_id(i) for i in ids)
            and all(names.has_tag(t) for t in tags) and all(names.has_attr(a) for a in attrs))


def rule_possible(head, names):
    if head.startswith("@"):
        return False
    return any(alt_possible(a, names) for a in _split_top(head))


def select_keys(source_css, names, skip_contexts=("@mediaprint",)):
    keys = set()
    for n, ctx in walk(parse(source_css)):
        if n["name"] in ("keyframes", "-webkit-keyframes", "font-face", "page", "view-transition"):
            continue
        if any(c.startswith(skip_contexts) for c in ctx):
            continue
        if rule_possible(n["head"], names):
            keys.add(key_of(n, ctx))
    return keys


# ---------------------------------------------------------------------------------------------
# 문서에 끼워 넣기
# ---------------------------------------------------------------------------------------------
LINK = re.compile(r'<link rel="stylesheet" href="((?:[^"?]*/)?)static/style\.css\?v=([^"]+)">')


def inline_critical(html, source_css, static_dir, pinned_path, minify):
    """홈 문서의 스타일 링크를 '핵심 스타일 + 뒤늦게 받는 전체 스타일'로 바꿉니다.
    실패하거나 링크를 못 찾으면 문서를 그대로 돌려줍니다(빌드를 막지 않음).
    전체 스타일에는 모든 규칙이 그대로 있어서, 다 받은 뒤의 모양은 바뀌지 않습니다."""
    m = LINK.search(html)
    if not m:
        return html
    try:
        static_dir = Path(static_dir)
        srcs = dict.fromkeys(re.findall(r'<script[^>]*\ssrc="(?:[^"?]*/)?static/([^"?/]+\.js)', html))
        js = [(static_dir / f).read_text(encoding="utf-8") for f in srcs if (static_dir / f).is_file()]
        names = Names(html, js)
        keys = select_keys(source_css, names)
        if Path(pinned_path).is_file():
            keys |= load_keys(pinned_path)
        crit = critical_css(source_css, keys)
        prefix = m.group(1)
        fonts = "".join(x.group(0) for x in re.finditer(r"@font-face\s*\{[^}]*\}", source_css)).replace("url(fonts/", f"url({prefix}static/fonts/")
        text = minify(fonts + crit)
        if "</style" in text.lower() or len(text) < 5000:
            return html
        link = m.group(0)
        swap = link.replace(">", ' media="print" onload="this.media=\'all\'">', 1)
        return html[:m.start()] + "<style>" + text + "</style>" + swap + "<noscript>" + link + "</noscript>" + html[m.end():]
    except Exception:
        return html


# ---------------------------------------------------------------------------------------------
# 같은 모양의 문서가 아주 많은 화면(단지 상세 1만 장 넘게)용: 문서마다 넣으면 한 장이 커져 사이트 용량이 한도에 가까워집니다.
# 핵심 스타일을 파일 하나(static/critical-apt.css)로 만들어 모든 문서가 같이 쓰고, 브라우저는 한 번만 받습니다.
# ---------------------------------------------------------------------------------------------
def shared_critical(source_css, pinned_path, minify):
    """고정 목록(pinned_path)에 든 규칙 + 글꼴 선언을 모은 파일 내용. 목록이 없거나 너무 작으면 None(= 적용 안 함)."""
    try:
        if not Path(pinned_path).is_file():
            return None
        crit = minify(critical_css(source_css, load_keys(pinned_path)))
        if len(crit) < 5000:          # 글꼴 선언을 빼고 규칙만으로 너무 작으면(목록이 비었거나 망가짐) 적용 안 함
            return None
        fonts = "".join(x.group(0) for x in re.finditer(r"@font-face\s*\{[^}]*\}", source_css))
        text = minify(fonts + critical_css(source_css, load_keys(pinned_path)))
        if "</style" in text.lower():
            return None
        return text
    except Exception:
        return None


def link_shared(html, shared_name, version):
    """문서의 스타일 링크를 '작은 핵심 파일(막힘) + 뒤늦게 받는 전체 파일 + noscript' 로 바꿈. 링크를 못 찾으면 그대로."""
    m = LINK.search(html)
    if not m:
        return html
    link = m.group(0)
    swap = link.replace(">", ' media="print" onload="this.media=\'all\'">', 1)
    small = '<link rel="stylesheet" href="' + m.group(1) + "static/" + shared_name + "?v=" + version + '">'
    return html[:m.start()] + small + swap + "<noscript>" + link + "</noscript>" + html[m.end():]
