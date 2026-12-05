import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from lib import *
D = os.path.join(HERE, 'project'); os.makedirs(D, exist_ok=True)
IDS = ("ad9266fb61fccda218c73b230054e97c", "1a25c008cdd0e45a66a18364f357b11a", "9d0e294c0212a731ca7468516763e08e")
W3CSS = open(os.path.join(os.path.dirname(HERE), 'W3', 'w3.css'), encoding='utf-8').read()
W4CSS = '''
/* ---- W4 League creation: LeagueCreationScreen.kt, GroundMapPicker.kt, PhotoCropSheet.kt ---- */
.cbar { height: 51px; padding: 3px 12px 0 5px; display: flex; align-items: center; gap: 4px; flex: none; }
.cbar h1 { margin: 0; flex: 1; font: 600 17px/1 "Instrument Sans", sans-serif; }
.savep { height: 36px; border-radius: 18px; padding: 0 16px; background: var(--primary) !important; color: #fff !important; font: 600 13.5px/1 "Instrument Sans", sans-serif !important; display: inline-flex; align-items: center; gap: 8px; }
.savep.dis { background: var(--disc) !important; color: var(--subtle) !important; }
.savep .spin { width: 19px; height: 19px; }
.eyeb { font: 600 10.5px/10.5px "JetBrains Mono", monospace; letter-spacing: .08em; color: var(--muted); margin: 3px 0 10px; }
.prevcard { background: #ffffff; border: 1px solid var(--ov); border-radius: 16px; padding: 1px; overflow: hidden; }
.prevcard .bn { aspect-ratio: 16 / 9; border-radius: 15px 15px 0 0; background: #fafbf8; border-bottom: 1px dashed #b9c6b3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; color: var(--primary); font: 600 13px/1 "Instrument Sans", sans-serif; }
.prevcard .bn.set { background: var(--pc); border: 0; color: var(--opc); font-weight: 500; font-size: 11px; }
.prevcard .bn .ic { font-size: 26px; }
.prevcard .row { display: flex; gap: 12px; align-items: center; padding: 12px; }
.prevcard .lg { width: 56px; height: 56px; border-radius: 12px; background: #fafbf8; border: 2px dashed #b9c6b3; display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--primary); font: 600 10.5px/1 "Instrument Sans", sans-serif; flex: none; margin-top: -30px; }
.prevcard .lg.set { border: 3px solid #ffffff; background: #2b5fb5; color: #fff; font: 800 15px/1 "Archivo", sans-serif; }
.prevcard .nm { font: 700 15px/17px "Archivo", sans-serif; } .prevcard .nm.ph { color: var(--subtle); } .prevcard .sb { margin-top: 3px; font: 400 12px/1.3 "Instrument Sans", sans-serif; color: var(--muted); }
.imgacts { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 8px; font: 600 12.5px/1 "Instrument Sans", sans-serif; }
.imgacts button { color: var(--primary); min-height: 32px; } .imgacts button.rm { color: var(--muted); }
.sh { margin: 16px 0 5px; font: 700 15px/15px "Archivo", sans-serif; color: var(--ink); }
.shint { margin: 0 0 4px; font: 400 12px/16px "Instrument Sans", sans-serif; color: var(--muted); }
.fld.form .box { height: 52px; background: #ffffff; }
.fld.form .lb { background: var(--bg); }
.fld.area .box { height: 96px; align-items: flex-start; padding-top: 15px; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 10px; }
.groundsel { margin-top: 7px; display: flex; align-items: center; gap: 12px; padding: 12px 14px; background: var(--pc); border-radius: 12px; }
.groundsel .ic { color: var(--primary); font-size: 22px; } .groundsel .t { font: 600 14px/1.2 "Instrument Sans", sans-serif; color: var(--opc); } .groundsel .s { margin-top: 2px; font: 400 12px/1.3 "Instrument Sans", sans-serif; color: #2e4a31; }
.groundsel .a { margin-left: auto; display: flex; gap: 12px; font: 600 12.5px/1 "Instrument Sans", sans-serif; } .groundsel .a button { color: var(--primary); }
.gsearch { margin-top: 7px; height: 52px; border-radius: 12px; border: 2px solid var(--primary); background: #ffffff; display: flex; align-items: center; gap: 8px; padding: 0 12px; font: 400 14px/1 "Instrument Sans", sans-serif; }
.gsearch .ic { color: var(--muted); font-size: 20px; }
.gres { margin-top: 4px; background: #ffffff; border: 1px solid var(--ov); border-radius: 12px; overflow: hidden; }
.gres .r { min-height: 52px; display: flex; align-items: center; gap: 12px; padding: 8px 14px; } .gres .r + .r { border-top: 1px solid var(--sv); }
.gres .r .ic { color: var(--primary); font-size: 20px; } .gres .r .t { font: 600 13.5px/1.2 "Instrument Sans", sans-serif; } .gres .r .s { margin-top: 2px; font: 400 12px/1.3 "Instrument Sans", sans-serif; color: var(--muted); }
.gres .add { color: var(--primary); font: 600 13.5px/1 "Instrument Sans", sans-serif; }
.award2 { margin-top: 8px; padding: 12px; background: #ffffff; border: 1px solid var(--ov); border-radius: 14px; }
.award2 .tg { margin-top: 6px; display: flex; align-items: center; gap: 10px; font: 500 13.5px/1 "Instrument Sans", sans-serif; }
.award2 .tg .rm { margin-left: auto; color: var(--errs); font-weight: 600; font-size: 12.5px; }
.addaw { margin-top: 10px; height: 40px; border-radius: 20px; border: 1px solid var(--outline) !important; color: var(--primary) !important; padding: 0 16px; display: inline-flex; align-items: center; gap: 6px; font: 600 13.5px/1 "Instrument Sans", sans-serif !important; }
.swl { width: 52px; height: 32px; border-radius: 16px; background: var(--sv); border: 2px solid var(--outline); position: relative; flex: none; }
.swl::after { content: ""; position: absolute; left: 6px; top: 6px; width: 16px; height: 16px; border-radius: 50%; background: var(--outline); }
.swl.on { background: var(--primary); border-color: var(--primary); } .swl.on::after { left: 22px; top: 2px; width: 24px; height: 24px; background: #ffffff; }
.map { position: relative; background: var(--sv); overflow: hidden; }
.map .road { position: absolute; background: #ffffff; }
.map .blk { position: absolute; background: #e2e5dc; border-radius: 4px; }
.map .park { position: absolute; background: var(--pc); border-radius: 8px; }
.map .pin { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -100%); color: var(--err); font-size: 44px; }
.map .hint { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); background: var(--ink); color: #fff; border-radius: 10px; padding: 10px 14px; font: 500 13px/1.3 "Instrument Sans", sans-serif; white-space: nowrap; }
.map .msearch { position: absolute; left: 12px; right: 12px; top: 12px; height: 48px; border-radius: 24px; background: #ffffff; box-shadow: 0 2px 8px rgba(21,32,26,.16); display: flex; align-items: center; gap: 8px; padding: 0 16px; font: 400 14px/1 "Instrument Sans", sans-serif; color: var(--muted); }
.cropframe { position: relative; background: #15201a; display: flex; align-items: center; justify-content: center; }
.cropframe .imgph { background: var(--pc); display: flex; align-items: center; justify-content: center; color: var(--opc); font: 500 12px/1 "Instrument Sans", sans-serif; }
.cropframe .win { position: absolute; border: 2px solid #ffffff; box-shadow: 0 0 0 999px rgba(0,0,0,.55); }
'''
open(os.path.join(D, 'app.css'), 'w', encoding='utf-8').write(mkcss(IDS, W3CSS + W4CSS))

def fld(label, val='', cls='form', extra=''):
    if val:
        return f'<div class="fld {cls}"><label class="lb">{label}</label><div class="box"><span class="v">{val}</span>{extra}</div></div>'
    return f'<div class="fld {cls}"><div class="box"><span class="ph">{label}</span>{extra}</div></div>'
DD = '<span class="ic tr">arrow_drop_down</span>'
PREV_EMPTY = ('<div class="eyeb">HOW IT WILL LOOK</div><div class="prevcard"><button class="bn" style="width:100%"><span class="ic">wallpaper</span>Add banner</button>'
    '<div class="row"><button class="lg" aria-label="Add logo"><span class="ic" style="font-size:24px">add_a_photo</span></button><div><div class="nm ph">League name</div><div class="sb">Ground name · start date</div></div></div></div>')
PREV_SET = ('<div class="prevcard"><div class="bn set">League banner</div><div class="row"><span class="lg set">KPL</span><div><div class="nm">Kochi Premier League</div><div class="sb">Kakkanad Turf · 12 Jan</div></div></div></div>'
    '<div class="imgacts"><button>Change logo</button><button class="rm">Remove logo</button><button>Change banner</button><button class="rm">Remove banner</button></div>')
BASICS_E = '<h2 class="sh">Basics</h2>' + fld('League name') + '<div style="height:7px"></div>' + fld('Description (optional)', cls='form area')
BASICS_F = '<h2 class="sh">Basics</h2>' + fld('League name', 'Kochi Premier League') + '<div style="height:7px"></div>' + '<div class="fld form area"><label class="lb">Description</label><div class="box"><span class="v">Corporate and club teams from across Ernakulam. Tennis-ball T20, weekend matches.</span></div></div>'
LOC_F = ('<h2 class="sh">Location</h2><p class="shint">Players near this place see the league first.</p><button class="locpill" style="margin:4px 0 7px"><span class="ic">my_location</span>Use my location</button>'
    '<div class="two">' + fld('State', 'Kerala', extra=DD) + fld('District', 'Ernakulam', extra=DD) + '</div>'
    '<h2 class="sh">Ground</h2><div class="groundsel"><span class="ic f">stadium</span><div><div class="t">Kakkanad Turf</div><div class="s">Selected · Kakkanad, Ernakulam</div></div><div class="a"><button>Change</button><button style="color:#5a665d">Clear</button></div></div>')
SCHED_F = '<h2 class="sh">Schedule &amp; format</h2><div class="two">' + fld('Starts on', 'Tue, 12 Jan 2027', extra='<span class="ic tr">event</span>') + fld('Format', 'T20', extra=DD) + '</div>'
CAP_F = '<h2 class="sh">Capacity</h2><div class="two">' + fld('Franchises', '8') + fld('Players', '96') + '</div>'
FEES_F = '<h2 class="sh">Fees</h2><div class="two">' + fld('Franchise fee ₹', '5,000') + fld('Player fee ₹', '500') + '</div><div style="height:7px"></div>' + fld('UPI ID for payments', 'kplkochi@okaxis')
def aw(name, cash, trophy):
    return f'<div class="award2">' + fld('Award name', name) + '<div style="height:7px"></div>' + fld('Cash (optional)', cash) + f'<div class="tg"><span class="swl{" on" if trophy else ""}" role="switch" aria-checked="{"true" if trophy else "false"}" aria-label="Trophy"></span>Trophy<button class="rm">Remove</button></div></div>'
AWARDS_F = '<h2 class="sh">Awards</h2><p class="shint">Shown on the league page. Leave the name blank to drop an award.</p>' + aw('Winner', '25,000', True) + aw('Runner-up', '10,000', True) + aw('Man of the Series', '2,500', False) + '<button class="addaw"><span class="ic" style="font-size:18px">add</span>Add another award</button>'
def cphone(body, save='<button class="savep dis" disabled>Save</button>', title='Create a league'):
    return (f'<div class="app phone"><div class="cbar"><button class="backbtn" aria-label="Close"><span class="ic">close</span></button><h1>{title}</h1>{save}</div>'
            f'<main style="flex:1;overflow:hidden;padding:4px 20px 20px">{body}</main></div>')
B = {}
B['Main.dc.html'] = page('Create a league · top · phone', cphone(PREV_EMPTY + BASICS_E + '<h2 class="sh">Location</h2><p class="shint">Players near this place see the league first.</p><button class="locpill" style="margin:4px 0 7px"><span class="ic">my_location</span>Use my location</button><div class="two">' + fld('State', extra=DD) + fld('District', cls='form dis', extra=DD) + '</div>'), 390, 844)
B['create-phone-lower.dc.html'] = page('Create a league · scrolled · phone', cphone('<div style="margin-top:-6px"></div>' + SCHED_F + CAP_F + FEES_F + AWARDS_F[:AWARDS_F.index('<div class="award2">', AWARDS_F.index('<div class="award2">') + 10)], save='<button class="savep">Save</button>'), 390, 844)
def cdesk(form_l, form_r, prev, title='Create a league', save='<button class="btn pri" style="width:auto;min-width:160px;height:44px">Save</button>', overlay=''):
    return (f'<div class="app page shell" style="min-height:100%;position:relative">{sidebar(0)}<main class="content"><div class="wrap" style="max-width:1100px">'
        f'<div class="actbar" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><a class="txtact" href="#"><span class="ic">arrow_back</span>Leagues</a><span class="gap" style="flex:1"></span><button class="btn out" style="width:auto;height:44px;padding:0 18px">Cancel</button>{save}</div>'
        f'<h1 class="h-screen" style="margin-top:12px">{title}</h1>'
        f'<div class="cols" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:32px;align-items:flex-start"><div style="flex:999 1 480px;min-width:0;max-width:640px">{form_l}</div>'
        f'<aside style="flex:1 1 300px;max-width:380px;position:sticky;top:16px;padding-top:16px">{prev}<p class="shint" style="margin-top:10px">This is the card players see on the dashboard and at the top of the league page.</p></aside></div>'
        f'{form_r}</div></main>{overlay}</div>')
DESK_FORM = BASICS_F + LOC_F + SCHED_F + CAP_F + FEES_F + AWARDS_F.replace('<div class="award2">', '<div class="award2 half" style="display:inline-block;width:calc(50% - 6px);margin-right:8px;vertical-align:top">', 2)
B['create-desktop.dc.html'] = page('Create a league · desktop', cdesk(DESK_FORM, '', '<div class="eyeb">HOW IT WILL LOOK</div>' + PREV_SET), 1280, 1900)
B['create-tablet.dc.html'] = page('Create a league · tablet', cdesk(DESK_FORM, '', '<div class="eyeb">HOW IT WILL LOOK</div>' + PREV_SET).replace(sidebar(0), rail(0)), 834, 2500)

# ground states
RES = ('<div class="gsearch"><span class="ic">search</span>kakkanad<span style="margin-left:auto" class="ic">close</span></div><div class="gres">'
    '<div class="r"><span class="ic">stadium</span><div><div class="t">Kakkanad Turf</div><div class="s">Kakkanad, Ernakulam</div></div></div>'
    '<div class="r"><span class="ic">stadium</span><div><div class="t">Infopark Cricket Ground</div><div class="s">Kakkanad, Ernakulam</div></div></div>'
    '<div class="r"><span class="ic" style="color:#1b5e20">add_location_alt</span><span class="add">Can\'t find it? Register a new ground</span></div></div>')
g1 = cphone('<h2 class="sh" style="margin-top:4px">Location</h2><div class="two">' + fld('State', 'Kerala', extra=DD) + fld('District', 'Ernakulam', extra=DD) + '</div><h2 class="sh">Ground</h2>' + RES, save='<button class="savep">Save</button>')
def mapblk(h, extra='', search='Search a ground, college or area'):
    return (f'<div class="map" style="height:{h}px"><i class="road" style="left:0;right:0;top:40%;height:14px"></i><i class="road" style="top:0;bottom:0;left:30%;width:12px"></i><i class="road" style="top:0;bottom:0;left:72%;width:10px"></i>'
        '<i class="blk" style="left:6%;top:8%;width:18%;height:22%"></i><i class="blk" style="left:40%;top:6%;width:25%;height:26%"></i><i class="park" style="left:38%;top:50%;width:28%;height:30%"></i><i class="blk" style="left:78%;top:52%;width:18%;height:34%"></i>'
        f'<div class="msearch"><span class="ic" style="font-size:20px">search</span>{search}</div><span class="ic f pin" aria-hidden="true">location_on</span><div class="hint">Move the map to put the pin on the ground</div>{extra}</div>')
REG = ('<div style="padding:14px 18px 0">' + fld('New ground name', 'Infopark Nets') + '<p class="shint" style="margin-top:6px">Kakkanad, Ernakulam · pin placed</p></div>'
    '<div style="padding:10px 18px 18px;display:flex;gap:8px"><button class="btn out" style="flex:1">Cancel</button><button class="btn pri" style="flex:1">Register ground</button></div>')
g2 = '<div class="app phone"><div class="cbar"><button class="backbtn" aria-label="Back"><span class="ic">arrow_back</span></button><h1>Register a new ground</h1></div>' + mapblk(520) + REG + '</div>'
REG_ERR = ('<div style="padding:14px 18px 0"><div class="fld form err"><label class="lb">New ground name</label><div class="box"><span class="v"></span><span class="ic" style="color:#b3261e">error</span></div><div class="sup">Enter the ground name</div></div>'
    '<div class="notice err" style="margin-top:8px;padding:10px 12px"><span class="ic" style="font-size:18px">error</span><div class="nb" style="margin:0">Couldn\'t register the ground. Check your connection and try again.</div></div></div>'
    '<div style="padding:10px 18px 18px;display:flex;gap:8px"><button class="btn out" style="flex:1">Cancel</button><button class="btn pri" style="flex:1">Register ground</button></div>')
g3 = '<div class="app phone"><div class="cbar"><button class="backbtn" aria-label="Back"><span class="ic">arrow_back</span></button><h1>Register a new ground</h1></div>' + mapblk(430, search='No match. Try a nearby landmark, or move the map by hand.') + REG_ERR + '</div>'
g4 = cphone('<div class="notice err" style="margin-bottom:8px;padding:12px"><span class="ic">error</span><div class="nt" style="font-size:13px">1 field needs attention</div></div><h2 class="sh">Ground</h2><div class="fld form err"><label class="lb">Ground</label><div class="box"><span class="ph" style="color:#b3261e">Search grounds</span><span class="ic" style="color:#b3261e">error</span></div><div class="sup">Select a ground or register a new one</div></div>' + SCHED_F + CAP_F, save='<button class="savep">Save</button>')
B['ground-states.dc.html'] = page('Ground · phone', strip([("Ground · search existing (I4)", g1), ("Register a new ground · drag the map (I5)", g2), ("Register · name missing, request failed (I11)", g3), ("Save with no ground · scrolled to Ground (I15)", g4)]), 1760, 904, '#ffffff')

# create states
s1 = cphone(PREV_SET.replace('<div class="bn set">League banner</div>', '<div class="bn set" style="position:relative">League banner<span style="position:absolute;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#ffffff;font:700 13px/1 \'JetBrains Mono\',monospace">42%</span></div>') + BASICS_F, save='<button class="savep busy" disabled><span class="spin"></span>Uploading 42%</button>')
s2 = cphone(PREV_SET + BASICS_F + '<div class="notice err" style="margin-top:12px"><span class="ic">cloud_off</span><div><div class="nt">Couldn\'t save the league</div><div class="nb">Check your connection and try again. Your changes are still here.</div></div></div>', save='<button class="savep">Save</button>')
s3 = cphone(PREV_SET + BASICS_F + LOC_F.replace('<div class="a"><button>Change</button><button style="color:#5a665d">Clear</button></div>', '<div class="a"><button>Change</button></div>'), save='<button class="savep">Save</button>', title='Edit league')
s4 = cphone(PREV_SET + BASICS_F, save='<button class="savep">Save</button>', title='Edit league').replace('</main></div>', '</main><div class="scrimd"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="dc"><h2 id="dc">Discard changes?</h2><p>Your edits won\'t be saved. The league stays as it was.</p><div class="acts"><button class="danger">Discard</button><button>Keep editing</button></div></section></div></div>')
B['create-states.dc.html'] = page('Create and edit states · phone', strip([("Images uploading (I3)", s1), ("Save failed (I12)", s2), ("Edit mode · ground: Change only (I10)", s3), ("Close with unsaved changes", s4)]), 1760, 904, '#ffffff')

# desktop overlays: ground register modal, crop dialog
modal_g = ('<div class="scrimd" style="z-index:8"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="rg" style="max-width:760px;padding:0;overflow:hidden">'
    '<div style="display:flex;align-items:center;padding:16px 20px"><h2 id="rg" style="flex:1">Register a new ground</h2><button class="backbtn" aria-label="Close"><span class="ic">close</span></button></div>' + mapblk(380) +
    '<div style="padding:16px 20px;display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:240px">' + fld('New ground name', 'Infopark Nets') + '<p class="shint" style="margin-top:6px">Kakkanad, Ernakulam · pin placed</p></div><button class="btn out" style="width:auto;padding:0 18px;margin-top:7px">Cancel</button><button class="btn pri" style="width:auto;padding:0 18px;margin-top:7px">Register ground</button></div></section></div>')
B['ground-desktop.dc.html'] = page('Register ground · desktop', cdesk(BASICS_F + LOC_F, '', '<div class="eyeb">HOW IT WILL LOOK</div>' + PREV_SET, overlay=modal_g), 1280, 900)
crop = ('<div class="scrimd" style="z-index:8"><section class="dlg" role="dialog" aria-modal="true" aria-labelledby="cr" style="max-width:720px;padding:0;overflow:hidden">'
    '<div style="padding:18px 20px 12px"><h2 id="cr">League banner</h2><p style="margin-top:4px">Drag to reposition · shown on the dashboard card and league page</p></div>'
    '<div class="cropframe" style="height:340px"><div class="imgph" style="width:min(640px,100%);height:300px">Your photo</div><div class="win" style="width:min(560px,88%);aspect-ratio:16/9;max-height:315px;right:max(0px,calc(100% - 640px));top:12px"></div></div>'
    '<div style="padding:14px 20px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="disc" style="flex:1">Or drop another image here · JPEG, PNG or WebP, up to 5 MB</span><button class="btn out" style="width:auto;padding:0 18px">Choose another</button><button class="btn pri" style="width:auto;padding:0 18px">Use banner</button></div></section></div>')
B['crop-desktop.dc.html'] = page('Banner crop · desktop', cdesk(BASICS_F, '', '<div class="eyeb">HOW IT WILL LOOK</div>' + PREV_SET, overlay=crop), 1280, 900)

for k, v in B.items(): open(os.path.join(D, k), 'w', encoding='utf-8').write(v)
boards = {
 "Main.dc.html": {"x":0,"y":0,"w":390,"h":844,"title":"Create a league · top · phone"},
 "create-phone-lower.dc.html": {"x":470,"y":0,"w":390,"h":844,"title":"Create a league · scrolled · phone"},
 "create-tablet.dc.html": {"x":940,"y":0,"w":834,"h":2500,"title":"Create a league · tablet 834","expand":"fill"},
 "create-desktop.dc.html": {"x":1854,"y":0,"w":1280,"h":1900,"title":"Create a league · desktop 1280 · preview beside the form","expand":"fill"},
 "ground-states.dc.html": {"x":0,"y":2880,"w":1760,"h":904,"title":"Ground · search, register, errors · phone"},
 "ground-desktop.dc.html": {"x":1840,"y":2880,"w":1280,"h":900,"title":"Register a new ground · desktop 1280","expand":"fill"},
 "create-states.dc.html": {"x":0,"y":4164,"w":1760,"h":904,"title":"Uploading, save failed, edit, discard · phone"},
 "crop-desktop.dc.html": {"x":1840,"y":4164,"w":1280,"h":900,"title":"Banner crop · drag and drop · desktop 1280","expand":"fill"},
}
notes = {
 "t1": {"x":0,"y":-260,"text":"Create a league","kind":"title1","maxW":3134},
 "t2": {"x":0,"y":2620,"text":"Ground","kind":"title1","maxW":3120},
 "t3": {"x":0,"y":3904,"text":"States and images","kind":"title1","maxW":3120},
 "s1": {"x":3214,"y":0,"w":440,"fill":"orange","text":"Phone boards copy LeagueCreationScreen (I1–I16), GroundMapPicker and PhotoCropSheet.\n\nWeb additions to review:\n• Desktop and tablet: the 'How it will look' card sits beside the form and stays in view; Cancel and Save sit at the top.\n• Paired fields (State/District, Franchise/Player fee…) share a row on every width, as the phone already does where space allows.\n• Register a ground: a dialog with a larger map on desktop (Google Maps JavaScript on the web).\n• Logo and banner: crop in a dialog; drop a file anywhere on it.\n• 'Couldn't save the league' card wording is mine; check it against I12."}
}
write_canvas(D, "Crichere Web · W4 League creation", boards, list(boards), notes, "2026-12-05T13:00:00Z")
print(check_tokens(D) or 'all tokens'); print(len(B))
