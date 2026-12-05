import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from lib import *
D = os.path.join(HERE, 'project'); os.makedirs(D, exist_ok=True)
IDS = ("4fd8be8a10d6d15e32d8d146eacda4d3", "b637be0552fd0279ac3d8fb6f9bef60a", "9f135bb0f401dcf8ee2f676480752d07")
W3CSS = open(os.path.join(os.path.dirname(HERE), 'W3', 'w3.css'), encoding='utf-8').read()
W5CSS = '''
/* ---- W5 Management: AuctionSettingsScreen.kt, BidStepsSection.kt, ManageRolesScreen.kt ---- */
.sh { margin: 18px 0 6px; font: 700 15px/15px "Archivo", sans-serif; }
.hint2 { margin: 4px 0 0 4px; font: 400 12px/16px "Instrument Sans", sans-serif; color: var(--muted); }
.fld.form .box { height: 52px; background: #ffffff; } .fld.form .lb { background: var(--bg); }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 10px; }
.seg { margin-top: 6px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border: 1px solid var(--outline); border-radius: 22px; overflow: hidden; }
.seg button { height: 42px; font: 600 13px/1 "Instrument Sans", sans-serif; color: var(--ink); display: flex; align-items: center; justify-content: center; gap: 6px; }
.seg button + button { border-left: 1px solid var(--outline); } .seg button.on { background: var(--pc); color: var(--opc); }
.seg .ic { font-size: 18px; }
.range { margin-top: 8px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 10px 12px; background: #ffffff; border: 1px solid var(--ov); border-radius: 12px; font: 500 13.5px/1 "Instrument Sans", sans-serif; }
.range .in { height: 40px; min-width: 84px; padding: 0 10px; border: 1px solid var(--outline); border-radius: 10px; display: inline-flex; align-items: center; font: 600 14px/1 "JetBrains Mono", monospace; }
.range .in.err { border: 2px solid var(--err); background: var(--errf); }
.range .x { margin-left: auto; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; color: var(--muted); }
.addr { margin-top: 10px; font: 600 13.5px/1 "Instrument Sans", sans-serif; color: var(--primary); min-height: 40px; display: inline-flex; align-items: center; }
.ex { margin-top: 8px; font: 400 12px/17px "Instrument Sans", sans-serif; color: var(--muted); }
.ladder { margin-top: 12px; padding: 14px; border-radius: 14px; background: var(--sv); display: flex; flex-direction: column; gap: 6px; }
.ladder .l { font: 400 12.5px/17px "Instrument Sans", sans-serif; color: var(--muted); }
.ladder .v { font: 400 13px/20px "JetBrains Mono", monospace; color: var(--ink); white-space: nowrap; overflow: hidden; }
.ladder .row { display: flex; align-items: center; gap: 8px; } .ladder .row .v { font-size: 12.5px; flex: 1; min-width: 0; }
.ladder .stp { width: 64px; flex: none; } .ladder .stp span { display: inline-block; padding: 0 8px; border-radius: 10px; background: var(--pc); color: var(--opc); font: 700 11px/20px "JetBrains Mono", monospace; }
.ladder.ph { background: none; border: 1px dashed var(--outline); }
.summary { background: #ffffff; border: 1px solid var(--ov); border-radius: 14px; overflow: hidden; }
.summary .r { display: flex; gap: 12px; padding: 12px 14px; font: 400 13px/1.3 "Instrument Sans", sans-serif; } .summary .r + .r { border-top: 1px solid var(--sv); }
.summary .r .k { width: 150px; color: var(--muted); flex: none; } .summary .r .v { font-weight: 600; }
.roles .r { display: flex; align-items: center; gap: 12px; padding: 12px 14px; } .roles .r + .r { border-top: 1px solid var(--sv); }
.roles .t { font: 600 14px/1.2 "Instrument Sans", sans-serif; } .roles .s { margin-top: 2px; font: 400 12px/1.3 "JetBrains Mono", monospace; color: var(--muted); }
.found { margin-top: 10px; display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; background: var(--pc); }
.found .t { font: 600 14px/1.2 "Instrument Sans", sans-serif; color: var(--opc); flex: 1; }
'''
open(os.path.join(D, 'app.css'), 'w', encoding='utf-8').write(mkcss(IDS, W3CSS + W5CSS))

def fld(label, val='', extra='', cls='form'):
    if val: return f'<div class="fld {cls}"><label class="lb">{label}</label><div class="box"><span class="v">{val}</span>{extra}</div></div>'
    return f'<div class="fld {cls}"><div class="box"><span class="ph">{label}</span>{extra}</div></div>'
def bar(title, save='<button class="savep" style="height:36px;border-radius:18px;padding:0 16px;background:#1b5e20;color:#ffffff;font:600 13.5px/1 \'Instrument Sans\',sans-serif">Save</button>'):
    return f'<div class="flowbar" style="padding-right:12px"><button class="backbtn" aria-label="Back"><span class="ic">arrow_back</span></button><h1 style="flex:1">{title}</h1>{save}</div>'
WHEN = ('<h2 class="sh">When</h2>' + fld('Auction date &amp; time', 'Sat, 9 Jan · 6:00 pm', '<span class="ic tr">event</span>')
    + '<p class="hint2">Optional. Uses your phone’s time zone. <span class="mono">GMT+05:30</span></p>')
FR = ('<h2 class="sh">Franchises</h2><div class="two">' + fld('Min players', '11') + fld('Max players', '14') + '</div><p class="hint2">How many players each franchise buys.</p><div style="height:7px"></div>' + fld('Budget per franchise (₹)', '1,00,000'))
def bidding(mode='ranges', err=False):
    seg = ('<div class="seg" role="radiogroup" aria-label="How bids go up"><button class="' + ('on' if mode == 'same' else '') + '" role="radio">Same amount always</button>'
           '<button class="' + ('on' if mode == 'ranges' else '') + '" role="radio">Changes with price</button></div>')
    out = '<h2 class="sh">Bidding</h2>' + fld('Starting price (₹)', '1,000') + '<p class="hint2">Every player’s bidding opens at this price.</p><div class="sh" style="font-size:13.5px;margin-top:14px">How bids go up</div>' + seg
    if mode == 'same':
        out += '<div style="height:7px"></div>' + fld('Each bid adds (₹)', '500') + '<div class="ladder"><div class="l">Bids will be</div><div class="v">1,000 → 1,500 → 2,000 → 2,500 → 3,000 …</div></div>'
    else:
        out += ('<p class="ex">Bids go up by bigger amounts as the price rises. Example: +₹250 till ₹1,000, then +₹500 till ₹3,000, then +₹1,000.</p>'
            '<div class="range">₹1,000 to <span class="in">10,000</span> add <span class="in">500</span><button class="x" aria-label="Remove range from ₹1,000"><span class="ic">close</span></button></div>'
            '<div class="range">₹10,000 to <span class="in">25,000</span> add <span class="in' + (' err' if err else '') + '">' + ('1,200' if err else '1,000') + '</span><button class="x" aria-label="Remove range from ₹10,000"><span class="ic">close</span></button></div>'
            + ('<p class="errtxt" style="margin-left:4px">Check this amount. Try ₹1,000 ₹1,250</p>' if err else '') +
            '<div class="range">Above ₹25,000 add <span class="in">2,500</span></div><button class="addr">+ Add another price range</button>'
            + ('<div class="ladder ph"><div class="l">Fix the highlighted rows to see how bids will go.</div></div>' if err else
               '<div class="ladder"><div class="l">Bids will be</div>'
               '<div class="row"><span class="stp"><span>+500</span></span><span class="v">1,000 → 1,500 → 2,000 … 10,000</span></div>'
               '<div class="row"><span class="stp"><span>+1,000</span></span><span class="v">11,000 → 12,000 → 13,000 … 25,000</span></div>'
               '<div class="row"><span class="stp"><span>+2,500</span></span><span class="v">27,500 → 30,000 → 32,500 …</span></div></div>'))
    return out
def phone(body, title='Auction Settings', save=None):
    return f'<div class="app phone">{bar(title) if save is None else bar(title, save)}<main style="flex:1;overflow:hidden;padding:0 20px 20px">{body}</main></div>'
B = {}
B['Main.dc.html'] = page('Auction settings · phone', phone(WHEN + FR + bidding('ranges')), 390, 844)
B['settings-phone-same.dc.html'] = page('Auction settings · same amount · phone', phone(bidding('same') + '<div style="height:12px"></div>'), 390, 844)
def desk(body, side, title, crumb='Kochi Premier League', overlay=''):
    return (f'<div class="app page shell" style="min-height:100%;position:relative">{sidebar(0)}<main class="content"><div class="wrap" style="max-width:1100px">'
        f'<div class="actbar" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><a class="txtact" href="#"><span class="ic">arrow_back</span>{crumb}</a><span class="gap" style="flex:1"></span>{side}</div>'
        f'<h1 class="h-screen" style="margin-top:12px">{title}</h1>{body}</div></main>{overlay}</div>')
SAVEBTNS = '<button class="btn out" style="width:auto;height:44px;padding:0 18px">Cancel</button><button class="btn pri" style="width:auto;min-width:160px;height:44px">Save</button>'
SUM = ('<aside style="flex:1 1 300px;max-width:380px;position:sticky;top:16px"><div class="eyeb" style="font:600 10.5px/1 \'JetBrains Mono\',monospace;letter-spacing:.08em;color:#5a665d;margin:22px 0 10px">SUMMARY</div><div class="summary">'
    '<div class="r"><span class="k">When</span><span class="v">Sat, 9 Jan · 6:00 pm</span></div><div class="r"><span class="k">Franchises</span><span class="v">8</span></div>'
    '<div class="r"><span class="k">Players per franchise</span><span class="v">11–14</span></div><div class="r"><span class="k">Budget per franchise</span><span class="v mono">₹1,00,000</span></div>'
    '<div class="r"><span class="k">Starting price</span><span class="v mono">₹1,000</span></div><div class="r"><span class="k">How bids go up</span><span class="v">Changes with price</span></div></div></aside>')
B['settings-desktop.dc.html'] = page('Auction settings · desktop', desk(f'<div class="cols" style="display:flex;flex-wrap:wrap;gap:32px;align-items:flex-start"><div style="flex:999 1 480px;max-width:640px">{WHEN}{FR}{bidding("ranges")}</div>{SUM}</div>', SAVEBTNS, 'Auction settings'), 1280, 1180)
lock = phone('<div class="notice warn" style="margin-top:6px"><span class="ic">lock</span><div class="nb" style="margin:0;font-size:13px">The auction has started. These settings can’t be changed now.</div></div>' + WHEN.replace('class="fld form"', 'class="fld form dis"') + FR.replace('class="fld form"', 'class="fld form dis"'), save='')
err = phone('<div class="notice err" style="margin-top:6px"><span class="ic">cloud_off</span><div><div class="nt">Couldn’t save auction settings</div><div class="nb">Check your connection and try again.</div></div></div>' + bidding('ranges', err=True))
saved = phone(WHEN.replace('Sat, 9 Jan · 6:00 pm', '').replace('<label class="lb">Auction date &amp; time</label>', '').replace('<span class="v"></span>', '<span class="ph">Auction date &amp; time</span>') + FR) .replace('</main></div>', '</main><div class="snack" role="status" style="position:absolute;left:12px;right:12px;bottom:24px">Auction time cleared<b>Undo</b></div></div>')
past = phone('<h2 class="sh">When</h2><div class="fld form err"><label class="lb">Auction date &amp; time</label><div class="box"><span class="v">Mon, 4 Jan · 6:00 pm</span><span class="ic" style="color:#b3261e">error</span></div><div class="sup">This time has passed. Pick a new one or clear it.</div></div>' + FR)
B['settings-states.dc.html'] = page('Auction settings states · phone', strip([("Bid range amount not a step · save failed (J5, Bid Steps)", err), ("Auction time passed (J9)", past), ("Time cleared · Undo", saved), ("Auction started · locked", lock)]), 1760, 904, '#ffffff')

# co-organizers
ROLES = ('<p class="lead" style="margin:4px 0 0">A co-organizer can do everything you can do for this league.</p>'
    '<div class="two" style="grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-top:12px;align-items:end">' + fld('Phone number', '98470 12345') + '<button class="btn out" style="width:auto;height:52px;padding:0 18px">Look up</button></div>'
    '<div class="found"><span class="rav">MJ</span><span class="t">Found: Meera Joseph</span><button class="spill f">Grant</button></div>'
    '<h2 class="sh">Current co-organizers</h2><div class="summary roles"><div class="r"><span class="rav">AK</span><div style="flex:1"><div class="t">Anil Kumar</div><div class="s">+91 98••• ••321</div></div><button class="spill r">Revoke</button></div>'
    '<div class="r"><span class="rav">RV</span><div style="flex:1"><div class="t">Rahul Varghese</div><div class="s">+91 94••• ••870</div></div><button class="spill r">Revoke</button></div></div>')
B['roles-phone.dc.html'] = page('Manage co-organizers · phone', phone(ROLES, title='Manage Co-Organizers', save=''), 390, 844)
B['roles-desktop.dc.html'] = page('Manage co-organizers · desktop', desk(f'<div style="max-width:640px">{ROLES}</div>', '', 'Manage co-organizers'), 1280, 760)
def rphone(body): return phone(body, title='Manage Co-Organizers', save='')
r1 = rphone(ROLES.replace('<div class="found"><span class="rav">MJ</span><span class="t">Found: Meera Joseph</span><button class="spill f">Grant</button></div>', '').replace('<button class="btn out" style="width:auto;height:52px;padding:0 18px">Look up</button>', '<button class="btn out" style="width:auto;height:52px;padding:0 14px" disabled><span class="spin g" style="width:16px;height:16px"></span>Looking up…</button>'))
r2 = rphone(ROLES).replace('</main></div>', '</main><div class="scrimd"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="gr"><h2 id="gr">Grant co-organizer access?</h2><p>Meera Joseph will be able to do everything you can do for Kochi Premier League.</p><div class="acts"><button>Cancel</button><button>Grant</button></div></section></div></div>')
r3 = rphone(ROLES).replace('</main></div>', '</main><div class="scrimd"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="rv"><h2 id="rv">Revoke Anil Kumar?</h2><p>They\'ll lose co-organizer access to this league right away.</p><div class="acts"><button>Cancel</button><button class="danger">Revoke</button></div></section></div></div>')
r4 = rphone('<p class="lead" style="margin:4px 0 0">A co-organizer can do everything you can do for this league.</p><h2 class="sh">Current co-organizers</h2><p class="lead" style="margin:0">No co-organizers yet.</p>' + '<div class="notice err" style="margin-top:14px"><span class="ic">error</span><div class="nb" style="margin:0">Couldn\'t grant access. Check your connection and try again.</div></div>')
B['roles-states.dc.html'] = page('Co-organizer states · phone', strip([("Looking up… (K6)", r1), ("Grant · confirm (K7)", r2), ("Revoke · confirm (K5)", r3), ("None yet · grant failed (K8)", r4)]), 1760, 904, '#ffffff')

for k, v in B.items(): open(os.path.join(D, k), 'w', encoding='utf-8').write(v)
boards = {
 "Main.dc.html": {"x":0,"y":0,"w":390,"h":844,"title":"Auction settings · changes with price · phone"},
 "settings-phone-same.dc.html": {"x":470,"y":0,"w":390,"h":844,"title":"Auction settings · same amount always · phone"},
 "settings-desktop.dc.html": {"x":940,"y":0,"w":1280,"h":1180,"title":"Auction settings · desktop 1280 · summary beside","expand":"fill"},
 "settings-states.dc.html": {"x":0,"y":1560,"w":1760,"h":904,"title":"Auction settings · errors, past time, cleared, locked · phone"},
 "roles-phone.dc.html": {"x":0,"y":2844,"w":390,"h":844,"title":"Manage co-organizers · phone"},
 "roles-desktop.dc.html": {"x":470,"y":2844,"w":1280,"h":760,"title":"Manage co-organizers · desktop 1280","expand":"fill"},
 "roles-states.dc.html": {"x":1830,"y":2844,"w":1760,"h":904,"title":"Co-organizers · looking up, grant, revoke, none · phone"},
}
notes = {
 "t1": {"x":0,"y":-260,"text":"Auction settings","kind":"title1","maxW":2220},
 "t2": {"x":0,"y":1300,"text":"Auction settings states","kind":"title1","maxW":1760},
 "t3": {"x":0,"y":2584,"text":"Co-organizers","kind":"title1","maxW":3590},
 "s1": {"x":2300,"y":0,"w":440,"fill":"orange","text":"Phone boards follow AuctionSettingsScreen, BidStepsSection (Auction Settings Redesign, Bid Steps Design) and ManageRolesScreen.\n\nWeb additions to review:\n• Desktop: a read-only summary beside the form; Cancel and Save at the top.\n• Date and time: one field that opens the browser's date-time picker; the time zone is the browser's.\n• 'Couldn't save auction settings', the grant failure line and the grant dialog body are my wording; check against J5/K8.\n• Co-organizer phone numbers are masked in the list."}
}
write_canvas(D, "Crichere Web · W5 Management", boards, list(boards), notes, "2026-12-05T14:00:00Z")
print(check_tokens(D) or 'all tokens'); print(len(B))
