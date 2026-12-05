import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib import *
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'project')
os.makedirs(D, exist_ok=True)
IDS = ("28093aa89cd008db2c8efa642f04f761", "8be4b37a62f20c78e2da383e8804d2e2", "b2e6a7b7828de3ad53dfdb8724638c86")
CSS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'w3.css'), encoding='utf-8').read()
open(os.path.join(D, 'app.css'), 'w', encoding='utf-8').write(mkcss(IDS, CSS))

def banner(back=True):
    bk = '<button class="bk" aria-label="Back"><span class="ic">arrow_back</span></button>' if back else ''
    return f'<div class="bannerh"><div class="img">League banner image</div>{bk}<div class="logo64"><span class="c2">KPL</span></div></div><div style="height:28px"></div>'
FACTS = '<h1 class="lgname">Kochi Premier League</h1><div class="facts"><div>Kakkanad Turf</div><div>Ernakulam, Kerala</div><div>Starts 12 January 2027 · T20 · <b>Announced</b></div></div><p class="desc" style="margin-bottom:0">Corporate and club teams from across Ernakulam. Tennis-ball T20, weekend matches.</p>'
CAPFEES = '<div class="capfees"><div><div class="l">Capacity</div><div class="v">Franchises: 8 · Players: 96</div></div><div><div class="l">Fees</div><div class="v">Franchise ₹5,000 · Player ₹500</div></div></div>'
SHARE = '<div style="display:flex;gap:8px"><button class="pl o"><span class="ic">share</span>Share</button><button class="pl o"><span class="ic">link</span>Copy watch link</button></div>'
VISITOR_ACTS = ('<a class="pl p" href="#"><span class="ic">person_add</span>Join as Player</a>'
    '<div style="display:flex;gap:8px"><a class="pl o" href="#"><span class="ic">shield</span>Claim a Franchise</a><button class="pl o"><span class="ic">notifications</span>Follow</button></div>'
    + SHARE + '<a class="pl a" href="#"><span class="ic">gavel</span>Live Auction</a>')
AWARDS = ('<h2 class="sech">Awards</h2><div class="awards">'
    '<div class="award"><span class="ic f" style="color:#b8860b">trophy</span><div class="n">Winner</div><div class="c">Cash ₹25,000</div><div class="tr">Trophy</div></div>'
    '<div class="award"><span class="ic f" style="color:#8a948c">military_tech</span><div class="n">Runner-up</div><div class="c">Cash ₹10,000</div><div class="tr">Trophy</div></div>'
    '<div class="award"><span class="ic f" style="color:#1b5e20">star</span><div class="n">Man of the Series</div><div class="c">Cash ₹2,500</div></div></div>')

def prow(ini, name, sub, kb=True, acts='', sq=False):
    k = f'<button class="kb" aria-label="More for {name}"><span class="ic">more_vert</span></button>' if kb else ''
    return f'<div class="rrow"><span class="rav{" sq" if sq else ""}">{ini}</span><div style="flex:1;min-width:0"><div class="t">{name}</div><div class="s">{sub}</div>{acts}</div>{k}</div>'

FR_V = '<h2 class="sech">Franchises</h2><div class="roster">' + prow('KT','Kochi Tuskers','Owner: Anil Kumar',sq=True) + prow('EW','Ernakulam Warriors','Owner: Joseph Mathew',sq=True) + prow('TT','Thrissur Titans','Owner: Rahul Varghese · Blocked',sq=True) + '</div>'
FR_PUB = '<h2 class="sech">Franchises</h2><div class="roster">' + prow('KT','Kochi Tuskers','Owner: Anil Kumar',kb=False,sq=True) + prow('EW','Ernakulam Warriors','Owner: Joseph Mathew',kb=False,sq=True) + '</div>'
PL_V = '<h2 class="sech">Players</h2><div class="roster">' + prow('AM','Arjun Menon','All-rounder') + prow('SK','Sanju Krishnan','Batsman') + prow('FR','Fahad Rahman','Bowler') + prow('DJ','Deepak Joseph','Wicketkeeper') + '</div>'
ENDL = '<div class="endlinks"><a href="#"><span class="ic">flag</span>Report league</a></div>'
MC_ROW = '<button class="mrow2" style="width:100%"><span class="ic">task_alt</span>Mark completed<span class="ic cv">chevron_right</span></button>'
ORGMENU = ('<div class="orgmenu"><a class="mrow2" href="#"><span class="ic">edit</span>Edit league<span class="ic cv">chevron_right</span></a>'
    '<a class="mrow2" href="#"><span class="ic">tune</span>Auction settings<span class="ic cv">chevron_right</span></a>'
    '<a class="mrow2" href="#"><span class="ic">admin_panel_settings</span>Manage co-organizers<span class="ic cv">chevron_right</span></a>' + MC_ROW + '</div>')
SHOT = '<span class="shot"><span class="ic">photo_library</span>View payment screenshot</span>'
def oacts(shot=True): return f'<div class="acts"><span style="flex:1">{SHOT if shot else ""}</span><button class="spill r">Remove</button></div>'
LEAVEACT = '<div class="acts"><span class="reqleave" style="flex:1">Requested to leave</span><button class="spill f">Approve leave</button><button class="spill o">Dismiss</button></div>'
PL_O = '<h2 class="sech">Players · 4</h2><div class="roster">' + prow('AM','Arjun Menon','All-rounder · paid ₹500',acts=oacts()) + prow('SK','Sanju Krishnan','Batsman · paid ₹500',acts=LEAVEACT) + prow('FR','Fahad Rahman','Bowler',acts=oacts(False)) + prow('DJ','Deepak Joseph','Wicketkeeper · paid ₹500',acts=oacts()) + '</div>'
FR_O = '<h2 class="sech">Franchises · 2</h2><div class="roster">' + prow('KT','Kochi Tuskers','Owner: Anil Kumar · paid ₹5,000',acts=oacts(),sq=True) + prow('EW','Ernakulam Warriors','Owner: Joseph Mathew · paid ₹5,000',acts=oacts(),sq=True) + '</div>'
def phone_scroll(inner): return f'<div class="app phone"><main style="flex:1;overflow:hidden">{inner}</main></div>'
def m(inner): return f'<main style="flex:1;overflow:hidden;position:relative">{inner}</main>'

B = {}
vis = banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:10px 19px 0">{CAPFEES}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px">{VISITOR_ACTS}</div><div style="padding:0 19px">{AWARDS}{FR_V}{PL_V}{ENDL}</div>'
B['Main.dc.html'] = page('League detail · visitor · phone', phone_scroll(vis), 390, 844)

def desk_detail(left_extra, right, public=False, overlay=''):
    top = ('<header style="max-width:1160px;margin:0 auto;padding:16px 32px;display:flex;align-items:center;gap:12px;flex-wrap:wrap"><p class="wordmark" style="flex:1">Crichere</p>'
           '<a class="btn out" href="#" style="width:auto;height:40px;padding:0 18px;font-size:14px !important">Sign in</a>'
           '<a class="btn pri" href="#" style="width:auto;height:40px;padding:0 18px;font-size:14px !important">Get the app</a></header>') if public else ''
    back = '' if public else '<a class="txtact" href="#" style="margin-bottom:12px"><span class="ic">arrow_back</span>Leagues</a>'
    body = (f'<div class="wrap" style="padding-top:{16 if public else 24}px">{back}'
        '<div class="bannerh"><div class="img" style="height:200px;border-radius:16px">League banner image</div><div class="logo64" style="left:24px;bottom:-32px;width:80px;height:80px;border-radius:20px"><span class="c2" style="border-radius:16px;font-size:22px">KPL</span></div></div>'
        '<div style="height:44px"></div><div class="cols" style="display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start">'
        f'<div style="flex:1 1 360px;min-width:0;display:flex;flex-direction:column;gap:10px;max-width:440px">{FACTS}<div style="height:4px"></div>{CAPFEES}{left_extra}</div>'
        f'<div style="flex:999 1 400px;min-width:0">{right}</div></div></div>')
    inner = (top + body) if public else f'<div class="shell" style="min-height:100%">{sidebar(0)}<main class="content">{body}</main></div>'
    return f'<div class="app page" style="min-height:100%;position:relative">{inner}{overlay}</div>'

B['detail-desktop.dc.html'] = page('League detail · visitor · desktop', desk_detail(VISITOR_ACTS, f'<div style="margin-top:-14px">{AWARDS}{FR_V}{PL_V}{ENDL}</div>'), 1280, 1240)
pub_acts = ('<a class="pl p" href="#"><span class="ic">person_add</span>Join as Player</a>'
    '<div style="display:flex;gap:8px"><a class="pl o" href="#"><span class="ic">shield</span>Claim a Franchise</a><a class="pl o" href="#"><span class="ic">notifications</span>Follow</a></div>'
    '<p class="disc" style="margin:0">You\'ll sign in with your phone number first.</p>' + SHARE + '<a class="pl a" href="#"><span class="ic">gavel</span>Watch the auction</a>')
right_pub = f'<div style="margin-top:-14px">{AWARDS}{FR_PUB}<h2 class="sech">Players</h2><p class="disc" style="margin:0">Player names and photos show after you sign in.</p></div>'
B['detail-tablet.dc.html'] = page('League detail · signed out · tablet', desk_detail(pub_acts, right_pub, public=True), 834, 1500)

org_acts = ORGMENU + SHARE + '<a class="pl a" href="#"><span class="ic">gavel</span>Live Auction</a>'
orgp = banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:10px 19px 0">{CAPFEES}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px">{org_acts}</div><div style="padding:0 19px">{PL_O}{FR_O}</div>'
B['organizer-phone.dc.html'] = page('League detail · organizer · phone', phone_scroll(orgp), 390, 844)
B['organizer-desktop.dc.html'] = page('League detail · organizer · desktop', desk_detail(org_acts, f'<div style="margin-top:-14px">{AWARDS}{PL_O}{FR_O}</div>'), 1280, 1240)

member = (banner() + f'<div style="padding:8px 19px 0">{FACTS}</div>'
    '<div style="padding:12px 19px 0;display:flex;flex-direction:column;gap:13px"><div class="regcard"><span class="ic f">check_circle</span><div><div class="t">You\'re registered</div><div class="s">Paid ₹500 · proof sent 26 Sep</div></div></div><button class="pl d"><span class="ic">logout</span>Request to leave</button></div>'
    f'<div style="padding:10px 19px 0">{CAPFEES}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px"><button class="pl o"><span class="ic f">notifications_active</span>Following</button>{SHARE}</div>')
done = (banner() + '<div style="padding:8px 19px 0">' + FACTS.replace('<b>Announced</b>','<b>Completed</b>') + f'</div><div style="padding:10px 19px 0">{CAPFEES}</div>'
    f'<div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px"><p class="lead" style="margin:0;font-size:13px">League completed. Rosters and awards stay visible.</p>{SHARE}<a class="pl a" href="#"><span class="ic">leaderboard</span>Auction results</a></div><div style="padding:0 19px">{AWARDS}</div>')
NA = '<div class="mrow2 na" tabindex="0"><span class="ic">task_alt</span><div><div class="t1">Mark completed</div><div class="t2">Available once the auction has ended</div></div></div>'
live = (banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px">' + ORGMENU.replace(MC_ROW, NA)
    + SHARE + '<a class="pl a" href="#"><span class="dot"></span>Live Auction · in progress</a></div>')
err = ('<div class="flowbar"><button class="backbtn" aria-label="Back"><span class="ic">arrow_back</span></button></div>'
    '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 40px 80px"><span class="ic" style="font-size:40px;color:#9fae9a">cloud_off</span>'
    '<h2 style="margin:14px 0 0;font:700 17px/22px Archivo,sans-serif">Couldn\'t load this league</h2><p class="lead" style="margin-top:8px">Check your connection and try again.</p><button class="pill42 o" style="margin-top:18px">Retry</button></div>')
B['detail-states.dc.html'] = page('League detail states · phone', strip([
    ("Member · registered, request to leave (E1)", m(member)),
    ("Completed · read-only (E5, U4 E13)", m(done)),
    ("Organizer · auction live, Mark completed waits (U5 E14)", m(live)),
    ("Couldn't load", err)]), 1760, 904, '#ffffff')

LSUM = '<div class="lsum"><span class="llogo s40 c2">KPL</span><div><div class="n">Kochi Premier League</div><div class="s">Starts 12 Jan · T20</div></div></div>'
PAY = ('<div class="fcard"><div class="h">Player fee: ₹500</div><div class="payto"><div><div class="l">Pay to</div><div class="u">kplkochi@okaxis</div></div><span class="a">₹500</span></div>'
    '<div class="payrow"><a class="pl p" href="#" style="flex:1"><span class="ic">open_in_new</span>Pay via UPI</a><button class="copyc" aria-label="Copy UPI ID"><span class="ic">content_copy</span></button></div></div>')
PROOF = '<div class="fcard"><div class="h">Payment screenshot</div><button class="drop" style="width:100%"><span class="ic">add_photo_alternate</span><span class="t">Choose screenshot</span><span class="s">Amount, UPI ID and reference no. should be visible</span></button></div>'
DISC = '<p class="disc" style="margin:0">Crichere doesn\'t process payment or handle refunds/disputes — that\'s between you and the organizer directly.</p>'
ASCARD = ('<div class="fcard"><div style="font:500 12px/1.3 \'Instrument Sans\',sans-serif;color:#5a665d">Joining as</div><div style="margin-top:8px;display:flex;align-items:center;gap:10px"><span class="rav">AM</span>'
    '<div><div style="font:600 14px/1.2 \'Instrument Sans\',sans-serif">Arjun Menon</div><div class="disc" style="margin-top:2px">Role: All-rounder · Right-hand · Right-arm medium</div></div></div></div>')
def flow(title, body, bar, dark=False):
    return (f'<div class="app phone"><div class="flowbar"><button class="backbtn" aria-label="Close"><span class="ic">close</span></button><h1>{title}</h1></div>'
            f'<main style="flex:1;overflow:hidden;padding:6px 19px 20px;display:flex;flex-direction:column;gap:12px">{body}</main><div class="savebar">{bar}</div></div>')
B['join-phone.dc.html'] = page('Join as player · phone', flow('Join as player', LSUM + PAY + PROOF + DISC + ASCARD, '<button class="btn pri dis" disabled>Join</button>'), 390, 844)
QRBITS = '1110111100100110111011001010101101001010110111000101'
QR = '<div class="qr" role="img" aria-label="UPI QR code for kplkochi@okaxis">' + ''.join('<i class="w"></i>' if c == '0' else '<i></i>' for c in QRBITS[:49]) + '</div>'
PAYDESK = ('<div class="fcard"><div class="h">Player fee: ₹500</div><div style="margin-top:12px;display:flex;gap:16px;align-items:center;flex-wrap:wrap">' + QR +
    '<div style="flex:1;min-width:200px"><div class="payto" style="margin-top:0"><div><div class="l">Pay to</div><div class="u">kplkochi@okaxis</div></div><span class="a">₹500</span></div>'
    '<p class="disc" style="margin:10px 0 0">Scan with any UPI app on your phone, or copy the UPI ID.</p>'
    '<button class="btn out" style="margin-top:10px;height:40px;width:auto;padding:0 16px;font-size:13.5px !important"><span class="ic" style="font-size:18px">content_copy</span>Copy UPI ID</button></div></div></div>')
PROOFDESK = PROOF.replace('Choose screenshot</span>', 'Choose screenshot or drop it here</span>')
joind = (f'<div class="app page shell" style="min-height:100%">{sidebar(0)}<main class="content"><div class="wrap" style="max-width:960px"><a class="txtact" href="#"><span class="ic">arrow_back</span>Kochi Premier League</a>'
    '<h1 class="h-screen" style="margin-top:12px">Join as player</h1><div style="margin-top:16px;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">'
    f'<div style="flex:1 1 380px;display:flex;flex-direction:column;gap:12px">{LSUM}{PAYDESK}{DISC}</div>'
    f'<div style="flex:1 1 340px;display:flex;flex-direction:column;gap:12px">{PROOFDESK}{ASCARD}<div style="display:flex;justify-content:flex-end"><button class="btn pri dis" style="width:auto;min-width:200px" disabled>Join</button></div></div></div></div></main></div>')
B['join-desktop.dc.html'] = page('Join as player · desktop', joind, 1280, 860)

nofee = flow('Join as player', LSUM + '<div class="regcard"><span class="ic">celebration</span><div><div class="t">No entry fee</div><div class="s">You\'ll be added straight to the player pool.</div></div></div>' + ASCARD, '<button class="btn pri">Join</button>')
prev = ('<div class="app phone" style="background:#15201a"><div class="flowbar"><button class="backbtn" style="color:#ffffff" aria-label="Back"><span class="ic">arrow_back</span></button>'
    '<div><h1 style="color:#ffffff">Preview</h1><div style="font:400 12px/1.3 \'Instrument Sans\',sans-serif;color:#8a948c;margin-top:2px">Payment screenshot · sent to the organizer as-is</div></div></div>'
    '<div style="flex:1;display:flex;align-items:center;justify-content:center"><div class="receipt" style="width:200px;padding:16px"><i style="width:60%"></i><i></i><i style="width:80%"></i><i style="width:40%"></i><i></i></div></div>'
    '<div style="background:#ffffff;border-radius:28px 28px 0 0;padding:18px"><div style="font:600 14px/1.3 \'Instrument Sans\',sans-serif">Tick what you can see in the screenshot</div>'
    '<div class="terms" style="min-height:40px"><span class="cb on"><span class="ic">check</span></span>Amount</div><div class="terms" style="min-height:40px"><span class="cb on"><span class="ic">check</span></span>UPI ID</div>'
    '<div class="terms" style="min-height:40px"><span class="cb"></span>Reference / UTR no.</div><div style="display:flex;gap:8px;margin-top:8px"><button class="btn out" style="flex:1">Choose another</button><button class="btn pri dis" style="flex:1" disabled>Use this</button></div></div></div>')
ATT = ('<div class="fcard"><div class="h">Payment screenshot</div><div class="thumbrow"><span class="thumb"><i style="top:12px"></i><i style="top:24px"></i><i style="top:36px"></i></span>'
    '<div><div style="font:600 13px/1.3 \'Instrument Sans\',sans-serif;color:#1b5e20;display:flex;align-items:center;gap:4px"><span class="ic f" style="font-size:18px">check_circle</span>Attached</div>'
    '<div style="margin-top:8px;display:flex;gap:14px;font:600 12.5px/1 \'Instrument Sans\',sans-serif"><button style="color:#1b5e20">Replace</button><button style="color:#5a665d">Remove</button></div></div></div></div>')
upl = flow('Join as player', LSUM + PAY + ATT + DISC, '<button class="btn pri">Join</button>')
noupi = flow('Join as player', LSUM + '<div class="fcard"><div class="h">Player fee: ₹500</div><div class="notice warn" style="margin-top:10px;border-radius:12px;padding:12px"><span class="ic" style="font-size:18px">info</span><div><div class="nt" style="font-size:12.5px">The organizer hasn\'t added a UPI ID yet.</div><div class="nb" style="font-size:12px">Pay them directly, then attach the payment screenshot.</div></div></div></div>' + PROOF + DISC, '<button class="btn pri dis" disabled>Join</button>')
B['join-states.dc.html'] = page('Join states · phone', strip([("Free league · no fee", nofee), ("Screenshot preview · checklist (F3, F4)", prev), ("Screenshot attached (F5)", upl), ("Organizer has no UPI ID (F9)", noupi)]), 1760, 904, '#ffffff')

LOGO = ('<div class="fcard"><div class="h">Logo</div><div style="margin-top:10px;display:flex;align-items:center;gap:14px"><button class="drop" style="width:76px;height:76px;margin:0;border-radius:16px;padding:0"><span class="ic" style="font-size:26px">add_photo_alternate</span></button>'
    '<div><div class="pt">Franchise logo</div><div class="ps">Optional · square, shown on rosters and the auction</div></div></div></div>')
NAME = '<div class="fld"><div class="box" style="background:#ffffff"><span class="ph">Franchise name</span></div></div>'
CPAY = PAY.replace('Player fee: ₹500', 'Franchise fee: ₹5,000').replace('<span class="a">₹500</span>', '<span class="a">₹5,000</span>')
B['claim-phone.dc.html'] = page('Claim a franchise · phone', flow('Claim a franchise', LSUM + NAME + LOGO + CPAY + PROOF, '<button class="btn pri dis" disabled>Claim Franchise</button>'), 390, 844)
cprev = ('<div class="app phone" style="background:#15201a"><div class="flowbar"><button class="backbtn" style="color:#ffffff" aria-label="Back"><span class="ic">arrow_back</span></button>'
    '<div><h1 style="color:#ffffff">Preview</h1><div style="font:400 12px/1.3 \'Instrument Sans\',sans-serif;color:#8a948c;margin-top:2px">Franchise logo · drag to reposition</div></div></div>'
    '<div style="flex:1;display:flex;align-items:center;justify-content:center"><div style="width:260px;height:260px;border-radius:28px;border:2px solid #ffffff;background:#2b5fb5;display:flex;align-items:center;justify-content:center;color:#ffffff;font:800 56px/1 Archivo,sans-serif">KT</div></div>'
    '<div style="padding:18px;display:flex;gap:8px"><button class="btn out" style="flex:1;color:#ffffff !important;border-color:#8a948c !important">Choose another</button><button class="btn pri" style="flex:1">Use logo</button></div></div>')
LOGO_SET = LOGO.replace('<button class="drop" style="width:76px;height:76px;margin:0;border-radius:16px;padding:0"><span class="ic" style="font-size:26px">add_photo_alternate</span></button>', '<span class="llogo c2" style="width:76px;height:76px;border-radius:16px;font-size:20px">KT</span>').replace('<div class="pt">Franchise logo</div>', '<div class="pt">Change logo</div>')
cfree = flow('Claim a franchise', LSUM + '<div class="fld"><label class="lb">Franchise name</label><div class="box" style="background:#ffffff"><span class="v">Kochi Tuskers</span></div></div>' + LOGO_SET + '<div class="regcard"><span class="ic">celebration</span><div><div class="t">No franchise fee</div><div class="s">Your franchise is added as soon as you claim it.</div></div></div>', '<button class="btn pri">Claim Franchise</button>')
cbusy = flow('Claim a franchise', LSUM + '<div class="fld dis"><label class="lb">Franchise name</label><div class="box"><span class="v">Kochi Tuskers</span></div></div>' + CPAY, '<button class="btn pri busy" disabled><span class="spin"></span>Claiming…</button>')
FAILED = ('<div class="fcard" style="border-color:#f0c7c0"><div class="h">Payment screenshot</div><div class="thumbrow"><span class="thumb"></span><div><div style="font:600 13px/1.3 \'Instrument Sans\',sans-serif;color:#8c1d12">Upload failed</div><div class="disc">Check your connection.</div>'
    '<div style="margin-top:8px;display:flex;gap:14px;font:600 12.5px/1 \'Instrument Sans\',sans-serif"><button style="color:#1b5e20">Retry</button><button style="color:#5a665d">Remove</button></div></div></div></div>')
cerr = flow('Claim a franchise', LSUM + '<div class="fld err"><label class="lb">Franchise name</label><div class="box"><span class="v"></span><span class="ic" style="color:#b3261e">error</span></div><div class="sup">Enter a franchise name</div></div>' + CPAY + FAILED, '<button class="btn pri">Claim Franchise</button>')
B['claim-states.dc.html'] = page('Claim states · phone', strip([("Logo preview · square (G2)", cprev), ("Free franchise (G4)", cfree), ("Claiming… · form locked (G5)", cbusy), ("Name missing · upload failed (G6)", cerr)]), 1760, 904, '#ffffff')

LIGHT = ('<div class="lightbox" role="dialog" aria-label="Payment screenshot"><div class="top"><button aria-label="Close"><span class="ic">close</span></button>Payment screenshot · Arjun Menon<span style="flex:1"></span>'
    '<button aria-label="Zoom out"><span class="ic">zoom_out</span></button><button aria-label="Zoom in"><span class="ic">zoom_in</span></button></div>'
    '<div style="flex:1;display:flex;align-items:center;justify-content:center"><div class="receipt"><i style="width:50%"></i><i></i><i style="width:70%"></i><i></i><i style="width:40%"></i><i></i><i style="width:60%"></i></div></div></div>')
B['viewer-desktop.dc.html'] = page('Payment screenshot · lightbox · desktop', desk_detail(org_acts, f'<div style="margin-top:-14px">{PL_O}</div>', overlay=LIGHT), 1280, 900)

base_phone = banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:0 19px">{FR_V}</div>'
m1 = m(base_phone + '<div class="menuc" style="right:19px;top:520px"><div class="hd">Joseph Mathew</div><div class="it"><span class="ic">flag</span>Report</div><div class="it r"><span class="ic">block</span>Block</div></div>')
reasons = ['Inappropriate photo or logo', 'Hate or harassment', 'Pretending to be someone else', 'Under 18', 'Spam or misleading', 'Betting or gambling', 'Something else']
radios = ''.join(f'<div class="radio{" on" if i == 1 else ""}"><span class="ic">{"radio_button_checked" if i == 1 else "radio_button_unchecked"}</span>{r}</div>' for i, r in enumerate(reasons))
m2 = m(base_phone) + f'<div class="scrimd" style="padding:0"></div><section class="sheetb" style="z-index:6" role="dialog" aria-labelledby="rp"><div class="handle"></div><div class="eyebrow" style="padding-top:14px">REPORT A PERSON</div><h2 id="rp">What\'s the problem?</h2>{radios}<div style="padding:8px 18px 0"><button class="btn pri">Next</button></div></section>'
m3 = m(base_phone) + ('<div class="scrimd"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="bl"><h2 id="bl">Block Joseph Mathew?</h2>'
    '<p>Their photo and uploads are hidden from you.<br>Leagues they organize leave your dashboard, unless you\'ve joined them.<br>Their name still appears in leagues you share, so results stay correct.<br>They aren\'t told.</p>'
    '<p style="font-size:12.5px">You can both still join the same leagues. Unblock any time from My Profile.</p>'
    '<div class="acts"><button class="focus">Cancel</button><button style="background:#b3261e;color:#ffffff;border-radius:20px;padding:0 16px">Block</button></div></section></div>')
m4 = m(member) + ('<div class="scrimd"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="lv"><h2 id="lv">Request to leave?</h2>'
    '<p>The organizer can approve or dismiss it. Any refund is between you and the organizer; Crichere doesn\'t handle payments.</p><div class="acts"><button>Cancel</button><button>Send request</button></div></section></div>')
B['moderation-states.dc.html'] = page('Report, block and leave · phone', strip([("Row ⋮ menu (P11 R1)", m1), ("Report · reason (P11)", m2), ("Block · confirm (P11)", m3), ("Request to leave", m4)]), 1760, 904, '#ffffff')
mc = m(orgp) + ('<div class="scrimd"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="mc"><h2 id="mc">Mark Kochi Premier League as completed?</h2>'
    '<p>This can\'t be undone. Rosters, auction results and awards stay visible to everyone. Nobody can join, edit the league or run the auction again.</p><div class="acts"><button>Cancel</button><button>Mark completed</button></div></section></div>')
sh = m(vis) + '<div class="snack" role="status" style="position:absolute;left:12px;right:12px;bottom:24px;z-index:6">Watch link copied</div>'
B['dialog-states.dc.html'] = page('Mark completed and share · phone', strip([("Mark completed · confirm (U4 E10)", mc), ("Copy watch link · web share falls back to copy", sh)], w=900), 900, 904, '#ffffff')

# ---- W3b: states the app has that the first W3 pass left out (WEB-W3 D22) ----
BACKBAR = '<div class="flowbar"><button class="backbtn" aria-label="Back"><span class="ic">arrow_back</span></button></div>'
BLKNOTE = ('<div class="blknote"><h2>You blocked this league\'s organizer</h2>'
    '<p>Vivek Nair organizes this league. While they\'re blocked, its details stay hidden from you. They haven\'t been told.</p>'
    '<button class="ub">Unblock Vivek Nair</button><button class="hm">Go to Home</button></div>')
blk1 = BACKBAR + BLKNOTE
NEUTRAL_BANNER = '<div class="bannerh"><div class="img" style="background:#e3e8dd"></div><button class="bk" aria-label="Back"><span class="ic">arrow_back</span></button><div class="logo64"><span style="background:#e3e8dd"><span class="ic" style="font-size:30px;color:#8a948c;width:auto;height:auto;background:none">shield</span></span></div></div><div style="height:28px"></div>'
FACTS_NODESC = FACTS.split('<p class="desc"')[0]
BLKBAN = '<div class="blkban"><div class="tx">You blocked Vivek Nair, who organizes this league. Their logo, banner and description are hidden.</div><button>Unblock</button></div>'
REG = '<div class="regcard"><span class="ic f">check_circle</span><div><div class="t">You\'re registered</div><div class="s">Paid ₹500 · proof sent 26 Sep</div></div></div><button class="pl d"><span class="ic">logout</span>Request to leave</button>'
blk2 = (NEUTRAL_BANNER + f'<div style="padding:8px 19px 0">{FACTS_NODESC}</div><div style="padding:12px 19px 0">{BLKBAN}</div>'
    f'<div style="padding:12px 19px 0;display:flex;flex-direction:column;gap:13px">{REG}</div><div style="padding:10px 19px 0">{CAPFEES}</div>')
HANDOVER = ('<div class="dnote"><span class="ic">admin_panel_settings</span><div class="tx">The previous organizer deleted their account. You\'re now the organizer of Kochi Premier League.</div>'
    '<button class="x" aria-label="Dismiss"><span class="ic">close</span></button></div>')
blk3 = banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:10px 19px 0">{CAPFEES}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px">{HANDOVER}{ORGMENU}{SHARE}<a class="pl a" href="#"><span class="ic">gavel</span>Live Auction</a></div>'
LEAVECARD = ('<div class="notice warn"><span class="ic">hourglass_top</span><div><div class="nt">Requested to leave</div>'
    '<div class="nb">You stay listed until the organizer approves or dismisses it.</div></div></div>')
blk4 = (banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:12px 19px 0">{LEAVECARD}</div><div style="padding:10px 19px 0">{CAPFEES}</div>'
    f'<div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px"><button class="pl o"><span class="ic f">notifications_active</span>Following</button>{SHARE}<a class="pl a" href="#"><span class="ic">gavel</span>Live Auction</a></div>')
B['blocked-states.dc.html'] = page('Blocked organizer, handover, leave requested · phone', strip([
    ("Blocked organizer, not a member (R9a)", blk1), ("Blocked organizer, you're a member (R9b)", m(blk2)),
    ("Organizer · handover notice (D9)", m(blk3)), ("Member · leave requested (E3)", m(blk4))]), 1760, 904, '#ffffff')

blkd = (f'<div class="app page shell" style="min-height:100%">{sidebar(0)}<main class="content"><div class="wrap" style="max-width:560px;padding-top:24px;min-height:100%;display:flex;flex-direction:column">'
    '<a class="txtact" href="#"><span class="ic">arrow_back</span>Leagues</a><div style="flex:1;display:flex;flex-direction:column;justify-content:center;padding:80px 0">'
    + BLKNOTE.replace('class="blknote"', 'class="blknote" style="padding:0"') + '</div></div></main></div>')
B['blocked-desktop.dc.html'] = page('Blocked organizer · desktop', blkd, 1280, 860)

full_acts = ('<button class="pl x" disabled><span class="ic">person_off</span>Registration full</button>'
    '<div style="display:flex;gap:8px"><button class="pl o"><span class="ic">notifications</span>Follow for updates</button></div>' + SHARE + '<a class="pl a" href="#"><span class="ic">gavel</span>Live Auction</a>')
full = banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:10px 19px 0">{CAPFEES.replace("Franchises: 8 · Players: 96", "Franchises: 2 · Players: 4")}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px">{full_acts}</div>'
empty = (banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px">{ORGMENU}{SHARE}</div>'
    '<div style="padding:0 19px"><h2 class="sech">Players · 0</h2><p class="emptyr">No players yet.</p><h2 class="sech">Franchises · 0</h2><p class="emptyr">No franchises yet.</p></div>')
orgerr = (banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:10px 19px 0;display:flex;flex-direction:column;gap:10px">{ORGMENU}'
    '<p class="orgerr">The auction has started, so the rosters can\'t change now.</p>' + SHARE + f'</div><div style="padding:0 19px">{PL_O}</div>')
ENDL2 = '<div class="endlinks2"><a href="#"><span class="ic">flag</span>Report league</a><a href="#"><span class="ic">block</span>Block organizer</a></div>'
ends = f'<div style="padding:0 19px">{FR_V}{PL_V}{ENDL2}</div>'
B['roster-states.dc.html'] = page('Full league, empty rosters, organizer error, end links · phone', strip([
    ("Full league · visitor (E1)", m(full)), ("Organizer · no one yet", m(empty)),
    ("Organizer · action refused", m(orgerr)), ("End of page · Report league, Block organizer", m(ends))]), 1760, 904, '#ffffff')

lreasons = ['Inappropriate image or text', 'Hate or harassment', 'Betting or gambling', 'Fake or scam league', 'Something else']
lradios = ''.join(f'<div class="radio{" on" if i == 3 else ""}"><span class="ic">{"radio_button_checked" if i == 3 else "radio_button_unchecked"}</span>{r}</div>' for i, r in enumerate(lreasons))
def sheet(inner, base=base_phone): return m(base) + f'<div class="scrimd" style="padding:0"></div><section class="sheetb" style="z-index:6" role="dialog"><div class="handle"></div>{inner}</section>'
r1 = sheet(f'<div class="eyebrow" style="padding-top:14px">REPORT A LEAGUE</div><h2>What\'s the problem?</h2>{lradios}<div style="padding:8px 18px 0"><button class="btn pri">Next</button></div>')
def details(req, failed=False, text=''):
    ph = 'Describe the problem in a sentence or two.' if req else 'What should our team look at?'
    area = text or f'<span class="ph">{ph}</span>'
    helper = 'Needed so the team knows what to check.' if req else 'Helps the team find it faster.'
    return ('<div class="rsheet" style="padding-top:10px"><div class="rhd"><button aria-label="Back"><span class="ic">arrow_back</span></button><h2>Report Joseph Mathew</h2></div>'
        f'<span class="rchip">{"Something else" if req else "Hate or harassment"}</span>'
        f'<div class="rlab"><span>{"Tell us what&#39;s wrong" if req else "Add details"}</span><span>{"Required" if req else "Optional"}</span></div>'
        f'<div class="rarea">{area}</div><div class="rhelp"><span>{helper}</span><span>{len(text)} / 500</span></div>'
        '<div class="rblock"><span class="cb"></span><div><div class="t">Also block this person</div><div class="s">Hides their photo and uploads from you. They aren\'t told.</div></div></div>'
        + ('<div class="rerr">Your report didn\'t send. Your text is still here.</div>' if failed else '')
        + f'<div class="rsend"><button class="btn pri">{"Retry" if failed else "Send report"}</button></div></div>')
r2 = sheet(details(False))
WROTE = 'He keeps posting abuse in the league group after matches.'
r3 = sheet(details(True, True, WROTE))
OUT = ('<div class="rsheet" style="padding-top:18px"><div class="rout"><span class="ci"><span class="ic">check</span></span><h2>Thanks. Our team will review this.</h2>'
    '<p>Joseph won\'t be told who reported them. If something breaks our rules, we\'ll remove it.</p></div><div class="rsend" style="margin-top:18px"><button class="btn pri">Done</button></div></div>')
r4 = sheet(OUT)
B['report-states.dc.html'] = page('Report: league reasons, details, failed, sent · phone', strip([
    ("Report league · reason", r1), ("Report a person · details (optional)", r2),
    ("Something else · required, didn't send", r3), ("Sent", r4)]), 1760, 904, '#ffffff')

ALREADY = ('<div class="rsheet" style="padding-top:18px"><div class="rout"><span class="ci"><span class="ic">hourglass_top</span></span><h2>You\'ve already reported this. Our team will review it.</h2>'
    f'<p>Your earlier report is still open, so this one wasn\'t sent again.</p></div><div class="rwrote">WHAT YOU WROTE</div><p>{WROTE}</p>'
    '<div class="rsend" style="margin-top:18px"><button class="btn pri">Done</button></div></div>')
s1 = sheet(ALREADY)
bfail = m(base_phone) + ('<div class="scrimd"><section class="dlg" role="dialog" aria-modal="true"><h2>Block Joseph Mathew?</h2>'
    '<p>Their photo and uploads are hidden from you.<br>Leagues they organize leave your dashboard, unless you\'ve joined them.<br>Their name still appears in leagues you share, so results stay correct.<br>They aren\'t told.</p>'
    '<p style="font-size:12.5px">You can both still join the same leagues. Unblock any time from My Profile.</p>'
    '<p style="color:#b3261e">Couldn\'t block Joseph. Check your connection and try again. Nothing has changed yet.</p>'
    '<div class="acts"><button>Cancel</button><button style="background:#b3261e;color:#ffffff;border-radius:20px;padding:0 16px">Try again</button></div></section></div>')
FR_BLK = FR_V.replace('Owner: Joseph Mathew<', 'Owner: Joseph Mathew · Blocked<')
bsnack = m(banner() + f'<div style="padding:8px 19px 0">{FACTS}</div><div style="padding:0 19px">{FR_BLK}</div>') + '<div class="snack" role="status" style="position:absolute;left:12px;right:12px;bottom:24px;z-index:6">Joseph Mathew blocked<b>Undo</b></div>'
UPLOADING = ('<div class="fcard"><div class="h">Payment screenshot</div><div class="thumbrow"><span class="thumb"><i style="top:12px"></i><i style="top:24px"></i><i style="top:36px"></i><span class="pct2"><span>42%</span></span></span>'
    '<div style="flex:1;min-width:0"><div style="font:600 13.5px/1.3 \'Instrument Sans\',sans-serif;color:#15201a">Uploading…</div><div class="upbar"><i style="width:42%"></i></div>'
    '<div class="upcap">payment-proof.jpg · 412 KB</div><div style="margin-top:8px;font:600 12.5px/1 \'Instrument Sans\',sans-serif"><button style="color:#5a665d">Cancel</button></div></div></div></div>')
upl2 = flow('Join as player', LSUM + PAY + UPLOADING + DISC, '<button class="btn pri dis" disabled>Join</button>')
B['moderation-states2.dc.html'] = page('Already reported, block failed, blocked + Undo, uploading · phone', strip([
    ("Already reported", s1), ("Block · couldn't block", bfail), ("Blocked · Undo (6 s)", bsnack), ("Screenshot uploading", upl2)]), 1760, 904, '#ffffff')

rdesk = desk_detail(VISITOR_ACTS, f'<div style="margin-top:-14px">{AWARDS}{FR_V}{PL_V}{ENDL2}</div>',
    overlay='<div class="scrimd"><section class="rdlg" role="dialog" aria-modal="true">' + details(False) + '</section></div>')
B['report-desktop.dc.html'] = page('Report a person · dialog · desktop', rdesk, 1280, 1240)

CNAME = '<div class="fld"><label class="lb">Franchise name</label><div class="box" style="background:#ffffff"><span class="v">Kochi Tuskers</span></div></div>'
CPAYDESK = PAYDESK.replace('Player fee: ₹500', 'Franchise fee: ₹5,000').replace('<span class="a">₹500</span>', '<span class="a">₹5,000</span>')
claimd = (f'<div class="app page shell" style="min-height:100%">{sidebar(0)}<main class="content"><div class="wrap" style="max-width:960px"><a class="txtact" href="#"><span class="ic">arrow_back</span>Kochi Premier League</a>'
    '<h1 class="h-screen" style="margin-top:12px">Claim a franchise</h1><div style="margin-top:16px;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">'
    f'<div style="flex:1 1 380px;display:flex;flex-direction:column;gap:12px">{LSUM}{CNAME}{LOGO_SET}</div>'
    f'<div style="flex:1 1 340px;display:flex;flex-direction:column;gap:12px">{CPAYDESK}{PROOFDESK}{DISC}<div style="display:flex;justify-content:flex-end"><button class="btn pri dis" style="width:auto;min-width:200px" disabled>Claim Franchise</button></div></div></div></div></main></div>')
B['claim-desktop.dc.html'] = page('Claim a franchise · desktop', claimd, 1280, 860)

LBERR = ('<div class="lightbox" role="dialog" aria-label="Payment screenshot"><div class="top"><button aria-label="Close"><span class="ic">close</span></button>Payment screenshot · Deepak Joseph<span style="flex:1"></span>'
    '<button aria-label="Zoom out" style="opacity:.38"><span class="ic">zoom_out</span></button><button aria-label="Zoom in" style="opacity:.38"><span class="ic">zoom_in</span></button></div>'
    '<div class="lberr"><div class="t">Couldn\'t load this screenshot.</div><div class="s">Check your connection and try again.</div><button class="r">Retry</button></div></div>')
B['viewer-error.dc.html'] = page('Payment screenshot · couldn\'t load · desktop', desk_detail(org_acts, f'<div style="margin-top:-14px">{PL_O}</div>', overlay=LBERR), 1280, 900)

for k, v in B.items():
    open(os.path.join(D, k), 'w', encoding='utf-8').write(v)
boards = {
 "Main.dc.html": {"x":0,"y":0,"w":390,"h":844,"title":"League detail · visitor · phone"},
 "detail-tablet.dc.html": {"x":470,"y":0,"w":834,"h":1500,"title":"League detail · signed out (public link) · tablet 834","expand":"fill"},
 "detail-desktop.dc.html": {"x":1384,"y":0,"w":1280,"h":1240,"title":"League detail · visitor · desktop 1280","expand":"fill"},
 "organizer-phone.dc.html": {"x":0,"y":1880,"w":390,"h":844,"title":"League detail · organizer · phone"},
 "organizer-desktop.dc.html": {"x":470,"y":1880,"w":1280,"h":1240,"title":"League detail · organizer · desktop 1280","expand":"fill"},
 "dialog-states.dc.html": {"x":1830,"y":1880,"w":900,"h":904,"title":"Mark completed, copy watch link · phone"},
 "detail-states.dc.html": {"x":0,"y":3500,"w":1760,"h":904,"title":"League detail · member, completed, auction live, couldn't load · phone"},
 "moderation-states.dc.html": {"x":1840,"y":3500,"w":1760,"h":904,"title":"Report, block, request to leave · phone"},
 "join-phone.dc.html": {"x":0,"y":4784,"w":390,"h":844,"title":"Join as player · phone"},
 "join-desktop.dc.html": {"x":470,"y":4784,"w":1280,"h":860,"title":"Join as player · desktop 1280 · UPI QR","expand":"fill"},
 "join-states.dc.html": {"x":1830,"y":4784,"w":1760,"h":904,"title":"Join · free, preview, attached, no UPI ID · phone"},
 "claim-phone.dc.html": {"x":0,"y":6068,"w":390,"h":844,"title":"Claim a franchise · phone"},
 "claim-states.dc.html": {"x":470,"y":6068,"w":1760,"h":904,"title":"Claim · logo, free, claiming, errors · phone"},
 "viewer-desktop.dc.html": {"x":2310,"y":6068,"w":1280,"h":900,"title":"Payment screenshot · lightbox · desktop 1280","expand":"fill"},
 "blocked-states.dc.html": {"x":0,"y":7492,"w":1760,"h":904,"title":"W3b · blocked organizer, handover, leave requested · phone"},
 "blocked-desktop.dc.html": {"x":1840,"y":7492,"w":1280,"h":860,"title":"W3b · blocked organizer · desktop 1280","expand":"fill"},
 "roster-states.dc.html": {"x":0,"y":8576,"w":1760,"h":904,"title":"W3b · full league, empty rosters, organizer error, end links · phone"},
 "report-desktop.dc.html": {"x":1840,"y":8576,"w":1280,"h":1240,"title":"W3b · report a person · dialog · desktop 1280","expand":"fill"},
 "report-states.dc.html": {"x":0,"y":9660,"w":1760,"h":904,"title":"W3b · report: league reasons, details, failed, sent · phone"},
 "claim-desktop.dc.html": {"x":1840,"y":9996,"w":1280,"h":860,"title":"W3b · claim a franchise · desktop 1280","expand":"fill"},
 "moderation-states2.dc.html": {"x":0,"y":10744,"w":1760,"h":904,"title":"W3b · already reported, block failed, Undo, uploading · phone"},
 "viewer-error.dc.html": {"x":1840,"y":11036,"w":1280,"h":900,"title":"W3b · screenshot couldn't load · desktop 1280","expand":"fill"},
}
notes = {
 "t1": {"x":0,"y":-260,"text":"League detail","kind":"title1","maxW":2664},
 "t2": {"x":0,"y":1620,"text":"Organizer","kind":"title1","maxW":2730},
 "t3": {"x":0,"y":3240,"text":"States, report and block","kind":"title1","maxW":3600},
 "t4": {"x":0,"y":4524,"text":"Join as player","kind":"title1","maxW":3590},
 "t5": {"x":0,"y":5808,"text":"Claim a franchise and screenshot viewer","kind":"title1","maxW":3590},
 "t6": {"x":0,"y":7232,"text":"W3b · states the app has (D22)","kind":"title1","maxW":3120},
 "s2": {"x":3200,"y":7492,"w":440,"fill":"orange","text":"W3b adds the states the first pass left out (WEB-W3 D22). Phone boards copy the Android composables: BlockedOrganizerNotice / Banner (R9a, R9b), the handover DismissibleNotice (D9), the E3 leave notice, Registration full, EmptyRosterText, LeagueEndLinks, ReportSheet steps (details, sent, already reported), BlockDialog failure, BlockSnackbar and the uploading proof row.\n\nWeb-only to review:\n• Report and Block organizer as a centred dialog from 600px (sheet on phones).\n• Claim a franchise on desktop: the join-desktop layout (form left, fee + QR + screenshot right).\n• Blocked organizer on desktop: the notice in a narrow column under the Leagues back link.\n• Lightbox couldn't load: gold Retry as the app viewer.\n• Dialogs keep the approved W3 look (plain buttons, red Block pill) rather than the app's square red button."},
 "s1": {"x":2744,"y":0,"w":440,"fill":"orange","text":"Phone boards copy LeagueDetailScreen, JoinLeagueScreen, ClaimFranchiseScreen, PaymentProof and the P11 report/block flow.\n\nWeb additions to review:\n• Desktop: banner across the top; info and actions on the left; awards and rosters on the right.\n• Signed-out public link (tablet board): the same page with Sign in / Get the app; Join, Claim and Follow ask for sign-in first; player names wait for sign-in.\n• Desktop join: a UPI QR code to scan with a phone, plus Copy UPI ID (a laptop has no UPI app).\n• Screenshot: drop a file or choose one; the viewer opens as a lightbox.\n• The app writes 'refunds/disputes -- that's between…' with two hyphens; the web uses an em dash."}
}
write_canvas(D, "Crichere Web · W3 League detail & joining", boards, list(boards), notes, "2026-12-05T11:00:00Z")
print(check_tokens(D) or 'all tokens'); print(len(B))
