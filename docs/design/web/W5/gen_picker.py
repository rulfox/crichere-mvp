# D30 (owner 2026-12-06): custom web date-time picker, ported from the app's J10 / J11 / J13 dialogs
# (AuctionSettingsScreen.kt ScheduleDatePicker / ScheduleTimePicker). Run after gen.py's helpers load.
import os, calendar
HERE = os.path.dirname(os.path.abspath(__file__))
_ns = {'__file__': os.path.join(HERE, 'gen.py')}
_src = open(os.path.join(HERE, 'gen.py'), encoding='utf-8').read()
_src = _src.split("for k, v in B.items()")[0].replace("open(os.path.join(D, 'app.css'), 'w', encoding='utf-8').write(mkcss(IDS, W3CSS + W5CSS))", "pass")
exec(compile(_src, 'gen.py', 'exec'), _ns)
g = _ns
D = os.environ.get('PICKER_OUT', g['D']); page, strip, phone, desk, WHEN, FR, SUM, SAVEBTNS, bidding = (g[k] for k in ('page', 'strip', 'phone', 'desk', 'WHEN', 'FR', 'SUM', 'SAVEBTNS', 'bidding'))

PCSS = '''
/* ---- D30 date-time picker (web), ported from J10 / J11 / J13 (Material 3 dialogs in the app) ---- */
.mdp { width: 328px; max-width: calc(100% - 32px); background: #f1f4ee; border-radius: 28px; box-shadow: 0 8px 28px rgba(21,32,26,.22); overflow: hidden; }
.mdp .ttl { padding: 20px 24px 0; font: 500 12px/12px "Instrument Sans", sans-serif; color: #3e4a41; }
.mdp .hl { padding: 22px 24px 14px; font: 400 30px/36px "Instrument Sans", sans-serif; color: var(--ink); }
.mdp .hl.ph { color: var(--muted); }
.mdp .div { height: 1px; background: #c4ccc0; }
.mdp .mon { display: flex; align-items: center; padding: 8px 12px 0 24px; height: 48px; }
.mdp .mon .m { flex: 1; font: 600 14px/20px "Instrument Sans", sans-serif; color: #3e4a41; }
.mdp .mon button { width: 40px; height: 40px; border-radius: 20px; display: flex; align-items: center; justify-content: center; color: #3e4a41; }
.mdp .grid { display: grid; grid-template-columns: repeat(7, 40px); justify-content: center; row-gap: 4px; padding: 0 12px 8px; }
.mdp .wd { height: 40px; display: flex; align-items: center; justify-content: center; font: 400 14px/20px "Instrument Sans", sans-serif; color: var(--ink); }
.mdp .d { width: 40px; height: 40px; border-radius: 20px; display: flex; align-items: center; justify-content: center; font: 400 14px/20px "Instrument Sans", sans-serif; color: var(--ink); }
.mdp .d.off { color: rgba(23,33,27,.38); }
.mdp .d.today { border: 1px solid var(--primary); color: var(--primary); }
.mdp .d.sel { background: var(--primary); color: #ffffff; }
.mdp .acts { display: flex; justify-content: flex-end; gap: 8px; padding: 4px 12px 12px; }
.mdp .acts button { height: 40px; padding: 0 12px; border-radius: 20px; font: 600 14px/1 "Instrument Sans", sans-serif; color: var(--primary); }
.mdp .acts button:disabled { opacity: .38; }
.mtp { width: 328px; max-width: calc(100% - 32px); background: #f1f4ee; border-radius: 28px; box-shadow: 0 8px 28px rgba(21,32,26,.22); padding: 24px 24px 12px; }
.mtp .ttl { font: 500 12px/12px "Instrument Sans", sans-serif; color: #3e4a41; }
.mtp .sel { margin-top: 20px; display: flex; align-items: center; justify-content: center; gap: 6px; }
.mtp .tb { width: 96px; height: 80px; border-radius: 8px; background: #e2e5dc; display: flex; align-items: center; justify-content: center; font: 400 57px/64px "Instrument Sans", sans-serif; color: var(--ink); }
.mtp .tb.on { background: #d7ebd2; color: #0b2e10; }
.mtp .colon { width: 24px; text-align: center; font: 400 57px/64px "Instrument Sans", sans-serif; color: var(--ink); }
.mtp .per { margin-left: 6px; width: 52px; height: 80px; border: 1px solid #9fae9a; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; }
.mtp .per span { flex: 1; display: flex; align-items: center; justify-content: center; font: 600 14px/20px "Instrument Sans", sans-serif; color: var(--muted); }
.mtp .per span + span { border-top: 1px solid #9fae9a; } .mtp .per span.on { background: #f9d9c9; color: #5a2b12; }
.mtp .dial { position: relative; margin: 24px auto 0; width: 256px; height: 256px; border-radius: 50%; background: #e2e5dc; }
.mtp .dial .n { position: absolute; width: 48px; height: 48px; margin: -24px 0 0 -24px; display: flex; align-items: center; justify-content: center; font: 400 16px/24px "Instrument Sans", sans-serif; color: var(--ink); }
.mtp .dial .n.on { background: var(--primary); color: #ffffff; border-radius: 24px; }
.mtp .dial .hand { position: absolute; left: 50%; top: 50%; width: 2px; background: var(--primary); transform-origin: top center; }
.mtp .dial .ctr { position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 4px; background: var(--primary); }
.mtp .acts { margin-top: 16px; display: flex; justify-content: flex-end; gap: 8px; }
.mtp .acts button { height: 40px; padding: 0 12px; border-radius: 20px; font: 600 14px/1 "Instrument Sans", sans-serif; color: var(--primary); }
.fld .box .clr { margin-left: auto; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; color: var(--muted); }
'''
# The live canvas's app.css (read from the artifact into D) gets the picker rules appended.
css_path = os.path.join(D, 'app.css')
if os.path.exists(css_path):
    css = open(css_path, encoding='utf-8').read()
    if '.mdp {' not in css:
        open(css_path, 'w', encoding='utf-8').write(css + PCSS)

MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
def datedlg(year, month, sel=None, today=None, headline=None):
    cells = ''.join(f'<span class="wd" aria-hidden="true">{w}</span>' for w in 'SMTWTFS')
    first = (calendar.weekday(year, month, 1) + 1) % 7  # Sunday first, as M3
    cells += '<span></span>' * first
    for d in range(1, calendar.monthrange(year, month)[1] + 1):
        cls = 'd'
        if today and d < today: cls += ' off'
        if today and d == today: cls += ' today'
        if sel == d: cls += ' sel'
        cells += f'<button class="{cls}"' + (' disabled' if 'off' in cls else '') + f' aria-label="{d} {MONTHS[month-1]} {year}">{d}</button>'
    hl = headline or 'Pick a date'
    ready = sel is not None
    return (f'<section class="mdp" role="dialog" aria-modal="true" aria-label="Auction date"><div class="ttl">Auction date</div>'
            f'<div class="hl{"" if ready else " ph"}">{hl}</div><div class="div"></div>'
            f'<div class="mon"><span class="m">{MONTHS[month-1]} {year}</span><button aria-label="Previous month"><span class="ic">chevron_left</span></button><button aria-label="Next month"><span class="ic">chevron_right</span></button></div>'
            f'<div class="grid">{cells}</div><div class="acts"><button>Cancel</button><button{"" if ready else " disabled"}>Next</button></div></section>')

def timedlg(title, hour=6, minute='00', pm=True):
    import math
    nums = ''
    for i, n in enumerate([12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]):
        a = math.radians(i * 30 - 90); r = 100
        x = 128 + r * math.cos(a); y = 128 + r * math.sin(a)
        nums += f'<span class="n{" on" if n == hour else ""}" style="left:{x:.0f}px;top:{y:.0f}px">{n}</span>'
    ang = (hour % 12) * 30
    hand = f'<span class="hand" style="height:76px;transform:rotate({ang + 180}deg)"></span><span class="ctr"></span>'
    return (f'<section class="mtp" role="dialog" aria-modal="true" aria-label="Auction time"><div class="ttl">{title}</div>'
            f'<div class="sel"><span class="tb on" role="spinbutton" aria-label="Hour">{hour:02d}</span><span class="colon">:</span><span class="tb" role="spinbutton" aria-label="Minute">{minute}</span>'
            f'<span class="per" role="radiogroup" aria-label="AM or PM"><span class="{"" if pm else "on"}">AM</span><span class="{"on" if pm else ""}">PM</span></span></div>'
            f'<div class="dial" aria-hidden="true">{nums}{hand}</div><div class="acts"><button>Back</button><button>OK</button></div></section>')

def over(ph, dlg):
    return ph.replace('</main></div>', f'</main><div class="scrimd" style="padding:0 16px">{dlg}</div></div>')

EMPTYWHEN = WHEN.replace('Sat, 9 Jan · 6:00 pm', '').replace('<label class="lb">Auction date &amp; time</label>', '').replace('<span class="v"></span>', '<span class="ph">Auction date &amp; time</span>')
base_empty = phone(EMPTYWHEN + FR)
s1 = over(base_empty, datedlg(2026, 12, today=6))
s2 = over(base_empty, datedlg(2027, 1, sel=9, headline='Sat, 9 Jan'))
s3 = over(base_empty, timedlg('Auction time · 9 Jan 2027'))
SETWHEN = WHEN.replace('<span class="ic tr">event</span>', '<span class="ic tr">event</span><button class="clr" aria-label="Clear auction time"><span class="ic">close</span></button>')
s4 = phone(SETWHEN + FR)

B = {}
B['picker-states.dc.html'] = page('Auction date and time picker · phone', strip([
    ("Date · nothing picked yet (J13)", s1), ("Date · picked (J10)", s2), ("Time · 12-hour (J11)", s3), ("Set · ✕ clears it", s4)]), 1760, 904, '#ffffff')
B['picker-desktop.dc.html'] = page('Auction date picker · desktop', desk(
    f'<div class="cols" style="display:flex;flex-wrap:wrap;gap:32px;align-items:flex-start"><div style="flex:999 1 480px;max-width:640px">{EMPTYWHEN}{FR}{bidding("ranges")}</div>{SUM}</div>',
    SAVEBTNS, 'Auction settings',
    overlay=f'<div class="scrimd" style="position:fixed">{datedlg(2027, 1, sel=9, headline="Sat, 9 Jan")}</div>'), 1280, 900)
for k, v in B.items():
    open(os.path.join(D, k), 'w', encoding='utf-8').write(v)
print(sorted(B))
