import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from lib import *
D = os.path.join(HERE, 'project'); os.makedirs(D, exist_ok=True)
IDS = ("4b6d0499a4e4b7d69917135a3c3f0a2b", "0ed52dc5f073000852bc36429cb08a78", "6351500633deb3bfde90742716770afa")
W3CSS = open(os.path.join(os.path.dirname(HERE), 'W3', 'w3.css'), encoding='utf-8').read()
W7CSS = '''
/* ---- W7 Account & trust: OwnProfileScreen.kt, ModerationUi.kt (BlockedPeople), DeleteAccountScreen.kt ---- */
.phead { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 18px 20px 6px; }
.pav { width: 84px; height: 84px; border-radius: 50%; background: var(--pc); color: var(--opc); display: flex; align-items: center; justify-content: center; font: 800 26px/1 "Archivo", sans-serif; position: relative; }
.pav .cam { position: absolute; right: -2px; bottom: -2px; width: 28px; height: 28px; border-radius: 50%; background: var(--primary); color: #fff; border: 2px solid var(--bg); display: flex; align-items: center; justify-content: center; }
.pav .cam .ic { font-size: 15px; }
.pname2 { margin: 12px 0 0; font: 800 22px/26px "Archivo", sans-serif; }
.card { background: #ffffff; border: 1px solid var(--ov); border-radius: 14px; overflow: hidden; }
.kv { display: flex; padding: 12px 14px; font: 400 13.5px/1.3 "Instrument Sans", sans-serif; } .kv + .kv { border-top: 1px solid var(--sv); }
.kv .k { flex: 1; color: var(--muted); } .kv .v { font-weight: 600; }
.lrow { min-height: 52px; display: flex; align-items: center; gap: 12px; padding: 0 14px; font: 500 14px/1 "Instrument Sans", sans-serif; color: var(--ink) !important; width: 100%; }
.lrow + .lrow { border-top: 1px solid var(--sv); }
.lrow .ic { font-size: 20px; color: var(--primary); } .lrow .cv { margin-left: auto; color: var(--dis); }
.lrow .cnt { margin-left: auto; font: 500 12px/1 "JetBrains Mono", monospace; color: var(--muted); }
.lrow.danger, .lrow.danger .ic { color: var(--errs) !important; }
.legal { display: flex; justify-content: center; gap: 18px; padding: 14px 0; font: 500 12.5px/1 "Instrument Sans", sans-serif; }
.legal a { color: var(--muted) !important; font-weight: 500 !important; }
.brow2 { display: flex; align-items: center; gap: 12px; padding: 12px 14px; } .brow2 + .brow2 { border-top: 1px solid var(--sv); }
.nav44 { width: 36px; height: 36px; border-radius: 50%; background: #e3e8dd; color: #8a948c; display: flex; align-items: center; justify-content: center; flex: none; }
.brow2 .t { font: 600 14px/1.2 "Instrument Sans", sans-serif; } .brow2 .s { margin-top: 2px; font: 400 12px/1.3 "Instrument Sans", sans-serif; color: var(--muted); }
.delsec { margin-top: 14px; } .delsec h3 { margin: 0 0 6px; font: 700 14px/1.2 "Archivo", sans-serif; }
.delsec ul { margin: 0; padding-left: 18px; font: 400 13.5px/22px "Instrument Sans", sans-serif; color: var(--body); }
.delname { display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; font: 600 13px/1 "Instrument Sans", sans-serif; color: #8a948c; }
.blocker { display: flex; gap: 12px; padding: 12px 14px; } .blocker + .blocker { border-top: 1px solid var(--sv); }
.blocker .t { font: 700 14px/1.2 "Archivo", sans-serif; } .blocker .s { margin-top: 3px; font: 400 12.5px/1.4 "Instrument Sans", sans-serif; color: var(--muted); }
.toggle { width: 52px; height: 32px; border-radius: 16px; background: var(--primary); position: relative; flex: none; }
.toggle::after { content: ""; position: absolute; left: 22px; top: 4px; width: 24px; height: 24px; border-radius: 50%; background: #ffffff; }
.toggle.off { background: var(--sv); border: 2px solid var(--outline); } .toggle.off::after { left: 6px; top: 6px; width: 16px; height: 16px; background: var(--outline); }
'''
open(os.path.join(D, 'app.css'), 'w', encoding='utf-8').write(mkcss(IDS, W3CSS + W7CSS))

DETAILS = ('<div class="card"><div class="kv"><span class="k">State</span><span class="v">Kerala</span></div><div class="kv"><span class="k">District</span><span class="v">Ernakulam</span></div>'
    '<div class="kv"><span class="k">Playing role</span><span class="v">All-rounder</span></div><div class="kv"><span class="k">Batting style</span><span class="v">Right-hand bat</span></div>'
    '<div class="kv"><span class="k">Bowling style</span><span class="v">Right-arm medium</span></div></div>')
BLOCKROW = '<div class="card" style="margin-top:12px"><a class="lrow" href="#"><span class="ic">block</span>Blocked people<span class="cnt">2</span><span class="ic cv">chevron_right</span></a></div>'
NOTIFROW = '<div class="card" style="margin-top:12px"><a class="lrow" href="#"><span class="ic">notifications</span>Notifications<span class="cnt">On</span><span class="ic cv">chevron_right</span></a></div>'
ACTS = ('<div class="card" style="margin-top:12px"><a class="lrow" href="#"><span class="ic">edit</span>Edit profile<span class="ic cv">chevron_right</span></a>'
    '<button class="lrow"><span class="ic">logout</span>Log out</button><a class="lrow danger" href="#"><span class="ic">delete</span>Delete account</a></div>'
    '<div class="legal"><a href="#">Terms</a><a href="#">Privacy Policy</a></div>')
HEAD = '<div class="phead"><button class="pav" aria-label="Profile photo options">AM<span class="cam"><span class="ic">photo_camera</span></span></button><h1 class="pname2">Arjun Menon</h1></div>'
def prof(extra_rows=NOTIFROW, head=HEAD):
    return head + f'<div style="padding:10px 16px 0">{DETAILS}{BLOCKROW}{extra_rows}{ACTS}</div>'
B = {}
B['Main.dc.html'] = page('My profile · phone', f'<div class="app phone"><div style="height:48px;padding:0 19px;display:flex;align-items:center;flex:none"><h1 class="h-page">My profile</h1></div><main style="flex:1;overflow:hidden">{prof()}</main>{navbar(2)}</div>', 390, 844)
def desk(inner, sel=2, maxw=720, overlay='', root=False):
    return f'<div class="app page shell" style="min-height:100%;position:relative">{sidebar(sel, root)}<main class="content"><div class="wrap" style="max-width:{maxw}px">{inner}</div></main>{overlay}</div>'
B['profile-desktop.dc.html'] = page('My profile · desktop', desk('<h1 class="h-page">My profile</h1><div class="cols" style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start;margin-top:16px"><div class="card" style="flex:1 1 240px;max-width:280px;padding:8px 0 20px">' + HEAD + '</div><div style="flex:999 1 360px;min-width:0">' + DETAILS + BLOCKROW + NOTIFROW + ACTS + '</div></div>', maxw=980, root=True), 1280, 780)
def ph(inner, title='My profile', nav=True, back=False):
    top = f'<div class="flowbar"><button class="backbtn" aria-label="Back"><span class="ic">arrow_back</span></button><h1>{title}</h1></div>' if back else f'<div style="height:48px;padding:0 19px;display:flex;align-items:center;flex:none"><h1 class="h-page">{title}</h1></div>'
    return f'<div class="app phone">{top}<main style="flex:1;overflow:hidden;position:relative">{inner}</main>{navbar(2) if nav else ""}</div>'
p1 = ph(prof()) .replace('</main>', '</main><div class="scrimd" style="padding:0;align-items:flex-end"></div><section class="sheetb" style="z-index:6;bottom:80px" role="dialog" aria-labelledby="po"><div class="handle"></div><h2 id="po">Profile photo</h2><p class="shint" style="margin:-6px 18px 8px;font:400 12.5px/1.4 \'Instrument Sans\',sans-serif;color:#5a665d">Visible to organizers and franchises</p><button class="lrow"><span class="ic">visibility</span>View photo</button><button class="lrow"><span class="ic">photo_library</span>Choose new photo</button><p class="disc" style="margin:8px 18px 0">A photo is required for a complete profile, so it can be replaced but not removed.</p></section>', 1)
p2 = ph(prof(head='<div class="phead"><button class="pav" aria-label="Add a photo" style="background:#d7ebd2">AM<span class="cam"><span class="ic">add_a_photo</span></span></button><h1 class="pname2">Arjun Menon</h1><p class="disc" style="margin:6px 0 0">Add a photo so organizers recognise you</p></div>'))
p3 = ph('<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 40px 60px"><span class="ic" style="font-size:40px;color:#9fae9a">cloud_off</span><h2 style="margin:14px 0 0;font:700 17px/22px Archivo,sans-serif">Couldn\'t load your profile</h2><p class="lead" style="margin-top:8px">Check your connection and try again.</p><button class="pill42 o" style="margin-top:18px">Retry</button></div>')
p4 = ph(prof()).replace('</main>', '</main><div class="scrimd"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="lo"><h2 id="lo">Log out of Crichere?</h2><p>You\'ll need an SMS code to sign back in.</p><div class="acts"><button>Cancel</button><button>Log out</button></div></section></div>', 1)
B['profile-states.dc.html'] = page('My profile states · phone', strip([("Photo options (N2)", p1), ("No photo · initials (N3)", p2), ("Couldn't load (N5)", p3), ("Log out · confirm", p4)]), 1760, 904, '#ffffff')

# Blocked people + notifications
BL = ('<div style="padding:4px 16px 0"><div class="card"><div class="brow2"><span class="nav44"><span class="ic" style="font-size:20px">person</span></span><div style="flex:1"><div class="t">Joseph Mathew</div><div class="s">Blocked 2 Dec</div></div><button class="spill o">Unblock</button></div>'
    '<div class="brow2"><span class="nav44"><span class="ic" style="font-size:20px">person</span></span><div style="flex:1"><div class="t">Rahul Varghese</div><div class="s">Blocked 18 Nov</div></div><button class="spill o">Unblock</button></div></div>'
    '<p class="disc" style="margin:12px 4px 0">Their photo and uploads are hidden from you. They aren\'t told, and their names still appear in leagues you share.</p></div>')
b1 = ph(BL, 'Blocked people', nav=False, back=True)
b2 = ph('<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 40px 80px"><span class="ic" style="font-size:44px;color:#9fae9a">block</span><h2 style="margin:14px 0 0;font:700 18px/22px Archivo,sans-serif">No one is blocked</h2><p class="lead" style="margin-top:8px">To block someone, open ⋮ on their row in any league roster.</p></div>', 'Blocked people', nav=False, back=True)
b3 = ph(BL.replace('<button class="spill o">Unblock</button>', '<span class="spin g" style="width:18px;height:18px"></span>', 1), 'Blocked people', nav=False, back=True).replace('</main>', '</main><div class="snack" role="status" style="position:absolute;left:12px;right:12px;bottom:24px">Joseph Mathew unblocked<b>Undo</b></div>', 1)
NOTIF = ('<div style="padding:4px 16px 0"><div class="card"><div class="brow2"><span class="ic" style="color:#1b5e20">notifications_active</span><div style="flex:1"><div class="t">Notifications on this browser</div><div class="s">Auctions starting in leagues you follow, outbids and league updates.</div></div><span class="toggle" role="switch" aria-checked="true" aria-label="Notifications on this browser"></span></div></div>'
    '<p class="disc" style="margin:12px 4px 0">Each browser and phone has its own setting. Turning this off doesn\'t change the Crichere app.</p></div>')
b4 = ph(NOTIF, 'Notifications', nav=False, back=True)
B['blocked-notif-states.dc.html'] = page('Blocked people and notifications · phone', strip([("Blocked people (P11)", b1), ("No one blocked", b2), ("Unblocking · Undo", b3), ("Web: notification settings", b4)]), 1760, 904, '#ffffff')

# Delete account
DEL_CAN = ('<div style="padding:4px 20px 0"><h1 class="h-screen">Delete your account</h1><p class="lead" style="margin-top:8px">You\'ll be signed out on all your devices straight away.</p>'
    '<div class="notice warn" style="margin-top:12px"><span class="ic">schedule</span><div class="nb" style="margin:0;font-size:13px">Nothing is erased until 19 Dec 2026. Sign in again before then and the deletion is cancelled.</div></div>'
    '<div class="delsec"><h3>Erased after 14 days</h3><ul><li>Your phone number</li><li>Your profile and photo</li><li>Payment screenshots you uploaded</li><li>Leagues you follow</li></ul></div>'
    '<div class="delsec"><h3>Kept</h3><p class="lead" style="margin:0">Auction results and rosters of leagues that already ran. Your name shows as:</p><span class="delname"><span class="nav44" style="width:24px;height:24px"><span class="ic" style="font-size:16px">person</span></span>Deleted user</span></div>'
    '<div class="delsec"><h3>Leagues you organize</h3><p class="lead" style="margin:0 0 8px">When your account is erased, the earliest co-organizer becomes the organizer.</p><div class="card"><div class="brow2"><span class="llogo s40 c2">KPL</span><div><div class="t">Kochi Premier League</div><div class="s">Passes to Anil Kumar</div></div></div></div></div></div>')
def delph(inner, bar='<button class="btn pri" style="background:#b3261e !important">Delete account</button>'):
    return f'<div class="app phone"><div class="flowbar"><button class="backbtn" aria-label="Back"><span class="ic">arrow_back</span></button><h1>Delete account</h1></div><main style="flex:1;overflow:hidden">{inner}</main><div class="savebar">{bar}</div></div>'
B['delete-phone.dc.html'] = page('Delete account · phone', delph(DEL_CAN), 390, 844)
B['delete-desktop.dc.html'] = page('Delete account · desktop', desk('<a class="txtact" href="#"><span class="ic">arrow_back</span>My profile</a>' + DEL_CAN.replace('padding:4px 20px 0', 'padding:12px 0 0') + '<div style="margin-top:20px;display:flex;justify-content:flex-end;gap:10px"><button class="btn out" style="width:auto;padding:0 18px">Cancel</button><button class="btn pri" style="width:auto;padding:0 18px;background:#b3261e !important">Delete account</button></div>'), 1280, 1000)
d1 = delph('<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px"><span class="spin g" style="width:34px;height:34px;border-width:3px"></span><p class="lead" style="margin:0">Checking your leagues…</p></div>', '<button class="btn pri dis" disabled>Delete account</button>')
d2 = delph('<div style="padding:4px 20px 0"><h1 class="h-screen">You can\'t delete your account yet</h1><p class="lead" style="margin-top:8px">These leagues need you first. Sort them out, then come back and try again.</p><div class="card" style="margin-top:14px"><div class="blocker"><span class="llogo s40 c2">KPL</span><div><div class="t">Kochi Premier League</div><div class="s">Auction is live. Wait for it to end.</div></div></div><div class="blocker"><span class="llogo s40 c4">TCT</span><div><div class="t">Thrissur Champions Trophy</div><div class="s">Add a co-organizer or mark the league completed.</div></div></div></div><p class="disc" style="margin-top:12px">Nothing has changed on your account.</p></div>', '<button class="btn out">Check again</button>')
d3 = delph(DEL_CAN, '<button class="btn pri" style="background:#b3261e !important">Delete account</button>').replace('</main>', '</main><div class="scrimd" style="z-index:7"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="dd"><h2 id="dd">Delete your account?</h2><p>You\'ll be signed out on all your devices. Your account is erased on 19 Dec 2026 unless you sign in before then.</p><div class="fld" style="margin-top:14px"><label class="lb" style="background:#f1f4ee">Type DELETE to confirm</label><div class="box" style="background:#ffffff"><span class="v mono">DELETE</span></div><div class="sup">Type it in capital letters: DELETE</div></div><div class="acts"><button>Cancel</button><button class="danger">Delete account</button></div></section></div>', 1)
d4 = delph('<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 40px"><span class="ic" style="font-size:40px;color:#9fae9a">cloud_off</span><h2 style="margin:14px 0 0;font:700 17px/22px Archivo,sans-serif">Couldn\'t check your account</h2><p class="lead" style="margin-top:8px">Check your connection and try again. Nothing has been deleted.</p></div>', '<button class="btn out">Retry</button>')
B['delete-states.dc.html'] = page('Delete account states · phone', strip([("Checking (AD D2)", d1), ("Blocked by leagues (AD D4)", d2), ("Confirm · typed DELETE (AD D6c)", d3), ("Check failed (AD D5)", d4)]), 1760, 904, '#ffffff')

for k, v in B.items(): open(os.path.join(D, k), 'w', encoding='utf-8').write(v)
boards = {
 "Main.dc.html": {"x":0,"y":0,"w":390,"h":844,"title":"My profile · phone"},
 "profile-desktop.dc.html": {"x":470,"y":0,"w":1280,"h":780,"title":"My profile · desktop 1280","expand":"fill"},
 "profile-states.dc.html": {"x":0,"y":1224,"w":1760,"h":904,"title":"My profile · photo options, no photo, error, log out · phone"},
 "blocked-notif-states.dc.html": {"x":0,"y":2508,"w":1760,"h":904,"title":"Blocked people and notification settings · phone"},
 "delete-phone.dc.html": {"x":0,"y":3792,"w":390,"h":844,"title":"Delete account · can delete · phone"},
 "delete-desktop.dc.html": {"x":470,"y":3792,"w":1280,"h":1000,"title":"Delete account · desktop 1280","expand":"fill"},
 "delete-states.dc.html": {"x":1830,"y":3792,"w":1760,"h":904,"title":"Delete account · checking, blocked, confirm, error · phone"},
}
notes = {
 "t1": {"x":0,"y":-260,"text":"My profile","kind":"title1","maxW":1750},
 "t2": {"x":0,"y":964,"text":"Profile states","kind":"title1","maxW":1760},
 "t3": {"x":0,"y":2248,"text":"Blocked people and notifications","kind":"title1","maxW":1760},
 "t4": {"x":0,"y":3532,"text":"Delete account","kind":"title1","maxW":3590},
 "s1": {"x":1830,"y":0,"w":440,"fill":"orange","text":"Phone boards copy OwnProfileScreen (N1–N5), BlockedPeopleScreen (P11) and DeleteAccountScreen / dialog (AD D1–D10).\n\nWeb additions to review:\n• 'Notifications' row on My profile and its settings page: per-browser Web Push on/off (wording mine).\n• Desktop: photo and name on the left, details and actions on the right; delete account as a page with Cancel / Delete at the bottom.\n• The app's Blocked people row shows the count; here 2."}
}
write_canvas(D, "Crichere Web · W7 Account & trust", boards, list(boards), notes, "2026-12-05T15:00:00Z")
print(check_tokens(D) or 'all tokens'); print(len(B))
