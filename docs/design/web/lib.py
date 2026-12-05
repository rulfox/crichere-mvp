import json, os, re
BASE = os.path.dirname(os.path.abspath(__file__))
W2IDS = ("45ae0fdd326e2343b6664d990e5fbd51", "190f70aae9413751bfc42e79688cbee9", "ceda8090f66d721e1f6b863b988f2cd7")
def mkcss(ids, extra):
    s = open(os.path.join(BASE, 'W2/project/app.css'), encoding='utf-8').read()
    for a, b in zip(W2IDS, ids): s = s.replace(a, b)
    return s + '\n' + extra
HEAD = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="app.css">
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL@24,400,0..1&amp;display=block">
<style>body{{margin:0;background:{bg}}}</style>
</helmet>
'''
TAIL = '''
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
def page(title, body, w, h, bg='#f5f6f1'): return HEAD.format(title=title, bg=bg) + body + TAIL.format(w=w, h=h)
TABS = [("sports_cricket", "Dashboard"), ("groups", "My Leagues"), ("account_circle", "My Profile")]
def navbar(sel): return '<nav class="navbar" aria-label="Main">' + ''.join(f'<a class="navit{" on" if i==sel else ""}" href="#"><span class="pill"><span class="ic{" f" if i==sel else ""}">{ic}</span></span>{lb}</a>' for i,(ic,lb) in enumerate(TABS)) + '</nav>'
def _rail(sel, cls='rail'): return f'<nav class="{cls}" aria-label="Main">' + ''.join(f'<a class="navit{" on" if i==sel else ""}" href="#"><span class="pill"><span class="ic{" f" if i==sel else ""}">{ic}</span></span>{lb}</a>' for i,(ic,lb) in enumerate(TABS)) + '</nav>'
def _sidebar(sel): return '<nav class="sidebar" aria-label="Main"><p class="wordmark" style="padding:0 12px 20px">Crichere</p>' + ''.join(f'<a class="sideit{" on" if i==sel else ""}" href="#"><span class="ic{" f" if i==sel else ""}">{ic}</span>{lb}</a>' for i,(ic,lb) in enumerate(TABS)) + '</nav>'
def mnav(sel): return navbar(sel).replace('class="navbar"', 'class="navbar mnav"', 1)
def rail(sel, root=False): return _rail(sel) + (mnav(sel) if root else '')
def sidebar(sel, root=False): return _sidebar(sel) + _rail(sel, 'rail mrail') + (mnav(sel) if root else '')
def strip(items, w=1760, h=904):
    """items: list of (caption, inner-phone-html). Returns a 4-up board body."""
    cols = len(items)
    cells = ''.join(f'  <div><p class="cap">{c}</p><div class="phone" style="outline:1px solid #e2e5dc">{inner}</div></div>\n' for c, inner in items)
    return f'<div class="app" style="width:{w}px;height:{h}px;padding:0 40px;background:#ffffff;display:grid;grid-template-columns:repeat({cols},minmax(0,1fr));gap:40px">\n{cells}</div>'
def write_canvas(d, title, boards, order, notes, at):
    idx = {"v": 3, "createdOnFiles": {"v": 1, "at": at}, "title": title, "launch": {"view": "canvas"}, "pages": [],
           "boards": boards, "order": order, "notes": notes,
           "designSystems": [{"title": "Crichere", "namespace": "crichere", "artifact": "https://claude.ai/artifact/WbfSTErXHWUmfEWttQj1ZV", "version": None, "copiedAt": at}]}
    json.dump(idx, open(os.path.join(d, 'canvas.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
def check_tokens(d):
    t = json.load(open(os.path.join(BASE, '../ds/project/tokens.json'), encoding='utf-8'))
    ok = {x['value'].lower() for x in t['color']['tokens'] if x['value'].startswith('#')}
    bad = {}
    for f in os.listdir(d):
        if f.endswith('.dc.html') or f == 'app.css':
            for h in re.findall(r'#[0-9a-fA-F]{6}\b', open(os.path.join(d, f), encoding='utf-8').read()):
                if h.lower() not in ok: bad.setdefault(h.lower(), set()).add(f)
    return bad
def files_map(d):
    return {f"project/{f}": f"project/{f}" for f in sorted(os.listdir(d)) if f.endswith('.dc.html') or f == 'app.css'}
