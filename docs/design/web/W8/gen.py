import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from lib import *
D = os.path.join(HERE, 'project'); os.makedirs(D, exist_ok=True)
IDS = ("75d98bac90376a37517e90ba2e1c831a", "a88e20fcfa1eb85b3e14b7aa40d7b5ba", "1b948e97a6483e9fc5573f248d6a7504")
W3CSS = open(os.path.join(os.path.dirname(HERE), 'W3', 'w3.css'), encoding='utf-8').read()
W8CSS = '''
/* ---- W8 States (web only): offline, 404, server error, unsupported browser, keyboard focus ---- */
.offbar { display: flex; align-items: center; gap: 10px; padding: 10px 16px; background: var(--warnc); color: var(--onwarn); font: 500 13px/1.4 "Instrument Sans", sans-serif; flex: none; }
.offbar .ic { font-size: 20px; }
.empty2 { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 32px 40px; }
.empty2 .big { font: 800 64px/1 "Archivo", sans-serif; color: var(--pc); letter-spacing: -2px; }
.empty2 h1 { margin: 14px 0 0; font: 700 20px/26px "Archivo", sans-serif; } .empty2 p { margin: 8px 0 0; max-width: 360px; font: 400 14px/20px "Instrument Sans", sans-serif; color: var(--muted); }
.empty2 .code { margin-top: 10px; font: 500 12px/1 "JetBrains Mono", monospace; color: var(--muted); }
.foc { outline: 2px solid var(--primary) !important; outline-offset: 2px; }
.keycap { display: inline-flex; align-items: center; height: 22px; padding: 0 7px; border-radius: 6px; border: 1px solid var(--outline); background: #ffffff; font: 600 11.5px/1 "JetBrains Mono", monospace; }
.skip { position: absolute; left: 16px; top: 12px; z-index: 5; height: 40px; padding: 0 16px; border-radius: 20px; background: var(--ink) !important; color: #ffffff !important; display: inline-flex; align-items: center; font: 600 13.5px/1 "Instrument Sans", sans-serif !important; }
.stepn { width: 22px; height: 22px; border-radius: 50%; background: var(--primary); color: #fff; display: inline-flex; align-items: center; justify-content: center; font: 700 11px/1 "JetBrains Mono", monospace; flex: none; }
'''
open(os.path.join(D, 'app.css'), 'w', encoding='utf-8').write(mkcss(IDS, W3CSS + W8CSS))

CARDS = ''.join(f'<div class="lcard"><span class="llogo {c}">{k}</span><span style="flex:1;min-width:0"><span class="lname" style="display:block">{n}</span><span class="lmeta" style="display:block">{m}</span></span></div>' for c, k, n, m in [
    ('c2','KPL','Kochi Premier League','Kakkanad Turf · Ernakulam'), ('c1','MCL','Malabar Cricket League','Calicut Beach Ground · Kozhikode'), ('c4','TCT','Thrissur Champions Trophy','Thekkinkadu Maidan · Thrissur')])
OFFBAR = '<div class="offbar" role="status"><span class="ic">cloud_off</span><span>You\'re offline. Showing what was loaded last; changes are paused.</span></div>'
def phone_with(inner, nav=0, top=''):
    return f'<div class="app phone">{top}<div style="height:48px;padding:0 19px;display:flex;align-items:center;flex:none"><h1 class="h-page">Leagues</h1></div><main style="flex:1;overflow:hidden;padding:4px 15px 0;display:flex;flex-direction:column;gap:10px">{inner}</main>{navbar(nav) if nav is not None else ""}</div>'
def bare(inner): return f'<div class="app phone"><div style="padding:16px 20px;flex:none"><p class="wordmark">Crichere</p></div>{inner}</div>'
s1 = phone_with(CARDS, top=OFFBAR)
s2 = bare('<div class="empty2"><div class="big">404</div><h1>This page isn\'t here</h1><p>The link may be old, or the league was removed. Leagues you joined are still in My leagues.</p><a class="pill42 f" href="#" style="margin-top:18px">Go to Leagues</a></div>')
s3 = bare('<div class="empty2"><span class="ic" style="font-size:44px;color:#9fae9a">cloud_off</span><h1>Something went wrong on our side</h1><p>Nothing you did. Your leagues and bids are safe. Try again in a moment.</p><button class="pill42 o" style="margin-top:18px">Try again</button><div class="code">Error 503</div></div>')
s4 = bare('<div class="empty2"><span class="ic" style="font-size:44px;color:#9fae9a">browser_updated</span><h1>Update your browser to use Crichere</h1><p>This browser is too old for the live auction and sign-in. Update it, or use the Crichere app.</p><a class="pill42 f" href="#" style="margin-top:18px">Get the app</a></div>')
B = {}
B['Main.dc.html'] = page('States · phone', strip([("Offline · cached list, actions paused", s1), ("404 · page or league gone", s2), ("Server error", s3), ("Unsupported browser", s4)]), 1760, 904, '#ffffff')
DESK = f'<div class="app page shell" style="min-height:100%;position:relative">{{nav}}<main class="content" style="display:flex;flex-direction:column">{{top}}<div class="wrap" style="width:100%">{{body}}</div></main>{{over}}</div>'
B['offline-desktop.dc.html'] = page('Offline · desktop', DESK.format(nav=sidebar(0, True), top=OFFBAR, body=f'<h1 class="h-page">Leagues</h1><div class="cards" style="margin-top:16px">{CARDS}</div>', over=''), 1280, 700)
B['notfound-desktop.dc.html'] = page('404 · desktop', DESK.format(nav=sidebar(0), top='', body='<div class="empty2" style="min-height:560px"><div class="big" style="font-size:96px">404</div><h1>This page isn\'t here</h1><p>The link may be old, or the league was removed. Leagues you joined are still in My leagues.</p><a class="pill42 f" href="#" style="margin-top:18px">Go to Leagues</a></div>', over=''), 1280, 700)
FOCUS = ('<a class="skip foc" href="#main">Skip to content</a><h1 class="h-page" style="margin-top:48px">Create a league</h1>'
    '<div style="max-width:560px;margin-top:12px"><div class="fld act"><label class="lb">League name</label><div class="box" style="background:#ffffff"><span class="v">Kochi Premier League</span></div></div>'
    '<div style="height:10px"></div><button class="btn out foc" style="width:auto;padding:0 18px">Choose banner</button><div style="height:10px"></div><button class="btn pri foc" style="width:auto;min-width:160px">Save</button></div>'
    '<div class="card" style="margin-top:24px;max-width:560px;background:#ffffff;border:1px solid #e2e5dc;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px">'
    '<div style="font:600 14px/1.3 \'Instrument Sans\',sans-serif">Keyboard on the web</div>'
    '<div class="disc" style="display:flex;gap:10px;align-items:flex-start"><span class="stepn">1</span><span style="flex:1;min-width:0"><span class="keycap">Tab</span> moves through links, fields and buttons in reading order; a 2px green ring shows where you are.</span></div>'
    '<div class="disc" style="display:flex;gap:10px;align-items:flex-start"><span class="stepn">2</span><span style="flex:1;min-width:0"><span class="keycap">Enter</span> submits a form or places a bid; <span class="keycap">Space</span> ticks a checkbox or switch.</span></div>'
    '<div class="disc" style="display:flex;gap:10px;align-items:flex-start"><span class="stepn">3</span><span style="flex:1;min-width:0"><span class="keycap">Esc</span> closes a dialog, sheet or menu and puts focus back where it was.</span></div>'
    '<div class="disc" style="display:flex;gap:10px;align-items:flex-start"><span class="stepn">4</span><span style="flex:1;min-width:0">The first <span class="keycap">Tab</span> on any page shows "Skip to content".</span></div></div>')
B['focus-desktop.dc.html'] = page('Keyboard focus · desktop', DESK.format(nav=sidebar(0), top='', body=FOCUS, over=''), 1280, 820)

for k, v in B.items(): open(os.path.join(D, k), 'w', encoding='utf-8').write(v)
boards = {
 "Main.dc.html": {"x":0,"y":0,"w":1760,"h":904,"title":"Offline, 404, server error, unsupported browser · phone"},
 "offline-desktop.dc.html": {"x":0,"y":1284,"w":1280,"h":700,"title":"Offline · desktop 1280","expand":"fill"},
 "notfound-desktop.dc.html": {"x":1360,"y":1284,"w":1280,"h":700,"title":"404 · desktop 1280","expand":"fill"},
 "focus-desktop.dc.html": {"x":0,"y":2364,"w":1280,"h":820,"title":"Keyboard focus walk-through · desktop 1280","expand":"fill"},
}
notes = {
 "t1": {"x":0,"y":-260,"text":"Web-only states","kind":"title1","maxW":2640},
 "t2": {"x":0,"y":1024,"text":"Desktop","kind":"title1","maxW":2640},
 "t3": {"x":0,"y":2104,"text":"Keyboard","kind":"title1","maxW":1280},
 "s1": {"x":1840,"y":0,"w":440,"fill":"orange","text":"These states have no Android board; the wording is mine and needs review.\n\n• Offline: the last loaded list stays, a warning bar says changes are paused (never queued silently).\n• 404 and server error keep the app frame and give one way forward.\n• Unsupported browser: shown when the browser can't run the live auction or sign-in.\n• Keyboard: green 2px focus ring (primary), Skip to content, Esc closes overlays."}
}
write_canvas(D, "Crichere Web · W8 States", boards, list(boards), notes, "2026-12-05T16:00:00Z")
print(check_tokens(D) or 'all tokens'); print(len(B))
