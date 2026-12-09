#!/usr/bin/env python3
"""Assemble a visual atlas from an actual recorded campaign traversal.

No browser, scene reconstruction, synthetic gameplay frame or state injection is
used here. The tool only arranges unchanged captured PNGs. A passing 17-room
report and byte-matched story are required; --allow-partial is explicitly labelled.
"""
from __future__ import annotations
import argparse, hashlib, html, json, math, os
from pathlib import Path
from urllib.parse import quote

ROOT=Path(__file__).resolve().parents[1]
LANDSCAPES={
 'lantern_nurseries':('Offset seedbeds and sheltered irrigation pools','A water clock, a sleeping seedbed and a moth roost give the gardeners different local tasks. Paper wings and a very small tree reward the side paths.'),
 'signal_gardens':('Listening terraces around forgotten copper relays','The fork, receiver and transmitter form a readable signal chain. A small receiver and carefully kept cups suggest how long someone has waited here.'),
 'copperwater_mills':('Two millraces, permanent footbridges and a central wheel','The pump and far sluice can be prepared independently. Returning to the central wheel completes the circuit while maintenance residents return to their own stations.'),
 'mycelial_observatory':('Fungal canopies around a still reflecting pool','The living mirror and lens prepare a quiet observation encounter at the telescope. A notebook and pocket scope sit beyond the direct route.'),
 'sleeping_automata':('A fern clearing around a patient sleeping machine','The night lamp prepares a greeting by approach. The automaton’s long-distance greeting is optional, alongside a planted teacup and a very restful service schedule.'),
 'moonlit_reservoir':('Four islands, a broad causeway and a northern shore loop','The sluice, island lamp and listening post shape different activity around the water. A tide gauge and small lantern boat reward the longer paths.'),
 'relay_cathedral':('Two relay colonnades framing an open forest nave','Either bough may wake first. Their shared signal prepares the heart bell. Tiny bells and a builder’s unfinished work remain optional discoveries.'),
 'forest_heart':('Four quiet pools framing two mechanisms and a small cradle','Breath and memory wake independently before one last pulse. The ending leaves paths open for continued exploration and companions free to follow.'),
}

def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def esc(value):return html.escape(str(value),quote=True)
def link(path,out):return quote(os.path.relpath(path,out).replace(os.sep,'/'),safe='/')
def face(size,bold=False):
 from PIL import ImageFont
 choices=['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','C:/Windows/Fonts/segoeuib.ttf' if bold else 'C:/Windows/Fonts/segoeui.ttf']
 for name in choices:
  try:return ImageFont.truetype(name,size)
  except OSError:pass
 return ImageFont.load_default()
def fitted(draw,text,font,width):
 value=text
 while len(value)>2 and draw.textbbox((0,0),value,font=font)[2]>width:value=value[:-2].rstrip()+'…'
 return value

def overview(cards,out,complete,source):
 from PIL import Image,ImageDraw,ImageOps,PngImagePlugin
 columns,tw,th,gap,margin,header,caption,footer=4,420,236,18,28,145,50,68
 width=margin*2+columns*tw+(columns-1)*gap;height=header+math.ceil(17/columns)*(th+caption+gap)+footer
 sheet=Image.new('RGB',(width,height),'#0a1420');d=ImageDraw.Draw(sheet);title,body,label,small=face(33,True),face(19),face(18,True),face(15)
 d.text((margin,23),'RELAY MOTH FOREST · 17 ROOM ATLAS',fill='#eee4c6',font=title)
 status='CAPTURED CAMPAIGN STATES' if complete else 'PARTIAL PREVIEW · CAMPAIGN QUALIFICATION INCOMPLETE'
 d.text((margin,71),status,fill='#a7cfae' if complete else '#ffbc79',font=body)
 d.text((margin,103),'Source '+str(source or 'unrecorded')+' · original captured frames arranged for review',fill='#9bafbd',font=small)
 for i,card in enumerate(cards):
  x=margin+(i%columns)*(tw+gap);y=header+(i//columns)*(th+caption+gap)
  d.rounded_rectangle((x-1,y-1,x+tw,y+th+caption),radius=7,fill='#142333')
  path=card.get('restored') or card.get('arrival')
  if path:
   with Image.open(path) as original:im=ImageOps.contain(original.convert('RGB'),(tw,th),Image.Resampling.LANCZOS)
   sheet.paste(im,(x+(tw-im.width)//2,y+(th-im.height)//2))
  else:d.text((x+20,y+th//2-10),'No captured frame',fill='#a9a9a9',font=body)
  heading=f'{i+1:02d}  '+card['title'].removeprefix('THE ').title()
  d.text((x+9,y+th+6),fitted(d,heading,label,tw-18),fill='#f0e7d0',font=label)
  state='RESTORED' if card.get('restored') else 'ARRIVAL' if path else 'NOT CAPTURED'
  d.text((x+9,y+th+29),('ORIGINAL FOREST' if i<9 else 'LIVING FOREST')+' · '+state,fill='#9cb2b4',font=small)
 d.text((margin,height-footer+8),'Actual browser traversal frames. Hosted rendering evidence does not qualify physical owner GPU performance.',fill='#a0afbb',font=small)
 d.text((margin,height-footer+33),'State pairs, room descriptions, source hashes and browser provenance: room-atlas.html and room-atlas.json.',fill='#a0afbb',font=small)
 meta=PngImagePlugin.PngInfo();meta.add_text('Description','Contact sheet of actual captured game frames; no generated scenes or changed game content.');meta.add_text('Source commit',str(source));meta.add_text('Qualification','passing traversal' if complete else 'partial preview, not qualified')
 sheet.save(out/'room-atlas-overview.png',pnginfo=meta,optimize=True)

STYLE='''
:root{color-scheme:dark;--bg:#09141d;--panel:#112431;--ink:#e9e6d5;--muted:#a5bec4;--accent:#cfe0a1}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,Segoe UI,sans-serif}main{max-width:1500px;margin:auto;padding:36px 28px 60px}h1{font-size:clamp(2rem,4vw,3.2rem);line-height:1.15;margin:.4em 0}h2{font-size:1.8rem;line-height:1.2;margin:.15em 0 .5em}.eyebrow{font-size:.76rem;letter-spacing:.14em;color:var(--accent);font-weight:700}.intro{max-width:880px}.status{border-left:3px solid var(--accent);padding:10px 18px;background:var(--panel);margin:24px 0}a{color:#d6e8b4}nav{display:flex;gap:12px;flex-wrap:wrap;margin:25px 0}nav a{border:1px solid #45606a;padding:8px 14px;border-radius:5px;text-decoration:none}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.thumb{background:var(--panel);text-decoration:none;border-radius:7px;overflow:hidden}.thumb img{width:100%;display:block;aspect-ratio:16/9;object-fit:contain;background:#070f16}.thumb span{display:block;padding:8px 12px;font-size:.87rem}article{padding-top:55px;scroll-margin-top:20px}article header{max-width:900px}.landscape{color:var(--accent);margin:.2em 0}.pair{display:grid;grid-template-columns:1fr 1fr;gap:18px}figure{margin:8px 0;background:var(--panel);border-radius:6px;overflow:hidden}figure img{display:block;width:100%;height:auto}figcaption{padding:9px 15px;color:var(--muted);font-size:.86rem}.missing{aspect-ratio:16/9;display:grid;place-items:center;color:var(--muted);background:#152331}.provenance{margin-top:60px;padding-top:24px;border-top:1px solid #29434b}table{border-collapse:collapse;width:100%;font-size:.83rem}th,td{padding:7px 12px;text-align:left;vertical-align:top;border-bottom:1px solid #29434b}td code{word-break:break-all}details{margin-top:18px}summary{cursor:pointer;color:var(--accent)}.note{color:var(--muted);max-width:1050px}.ending{max-width:960px;margin:30px auto}.ending img{width:100%}@media(max-width:900px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.pair{grid-template-columns:1fr}main{padding:24px 16px}}@media print{body{background:white;color:#111}.pair{grid-template-columns:1fr 1fr}.note,.landscape,.eyebrow{color:#444}nav{display:none}article{break-inside:avoid}}
'''

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('evidence',type=Path);ap.add_argument('--story',type=Path,default=ROOT/'relay_moth_story.json');ap.add_argument('--output',type=Path);ap.add_argument('--allow-partial',action='store_true');args=ap.parse_args()
 evidence=args.evidence.resolve();report=json.loads(evidence.read_text());story=json.loads(args.story.read_text())
 if report.get('schema')!='relay-moth-browser-campaign/v1':raise SystemExit('Expected genuine campaign traversal evidence schema.')
 if len(story.get('rooms',[]))!=17:raise SystemExit('Expected integrated seventeen-room story.')
 expected=report.get('source_sha256',{}).get('relay_moth_story.json')
 if not expected or expected!=sha(args.story):raise SystemExit('Story bytes do not match traversal source SHA. Supply the exact story with --story.')
 if not isinstance(report.get('renderer'),dict) or not report.get('browser'):raise SystemExit('Browser and WebGL provenance are required.')
 recorded={r['key']:r for r in report.get('rooms',[])};complete=bool(report.get('passed')) and set(recorded)=={r['key'] for r in story['rooms']}
 if not complete and not args.allow_partial:raise SystemExit('A passing complete 17-room traversal is required. Explicit --allow-partial labels unfinished previews.')
 out=(args.output or evidence.parent).resolve();out.mkdir(parents=True,exist_ok=True)
 from PIL import Image
 cards=[];image_records=[]
 for i,room in enumerate(story['rooms']):
  record=recorded.get(room['key'],{});card={'index':i,'key':room['key'],'title':room['title'],'subtitle':room.get('subtitle',''),'main':sum(not o.get('optional') for o in room.get('objects',[])),'optional':sum(bool(o.get('optional')) for o in room.get('objects',[]))}
  for state in ('arrival','restored'):
   file=evidence.parent/f'{i+1:02d}-{room["key"]}-{state}.png'
   if file.is_file():
    with Image.open(file) as im:
     if im.format!='PNG':raise SystemExit('Expected captured PNG: '+str(file))
     size=list(im.size);im.verify()
    card[state]=file;image_records.append({'room':room['key'],'state':state,'file':link(file,out),'sha256':sha(file),'pixels':size})
   elif complete:raise SystemExit('Complete traversal missing screenshot: '+file.name)
  cards.append(card)
 overview(cards,out,complete,report.get('source_commit'))
 manifest={'schema':'relay-moth-room-atlas/v1','complete_traversal':complete,'method':'Original campaign-traversal PNGs arranged into an overview and paired state views. No scene construction or game-state change.',
  'source_commit':report.get('source_commit'),'source_dirty':report.get('source_dirty'),'source_sha256':report['source_sha256'],'evidence_sha256':sha(evidence),'evidence':link(evidence,out),'browser':report['browser'],'renderer':report['renderer'],'traversal_method':report.get('method'),'traversal':report.get('traversal'),'captured_images':image_records}
 (out/'room-atlas.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
 document='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Relay Moth Forest · Visual room atlas</title><style>'+STYLE+'</style><main>'
 status='Recorded campaign traversal' if complete else 'Partial preview — traversal qualification incomplete'
 document+='<p class="eyebrow">LIVING MECHANICAL FOREST · EXPERIMENTAL / DRAFT / HOLD</p><h1>Seventeen rooms.<br>One quietly living forest.</h1><p class="intro">The original nine-room journey continues through eight authored environments. This atlas presents real captured gameplay states, room compositions and the changes encountered during restoration.</p>'
 document+='<div class="status"><strong>'+esc(status)+'</strong><br>These are normal arrival and completed states captured by the campaign traversal. The overview resizes and arranges those same frames; it does not create scenes or reposition inhabitants for art.</div>'
 document+='<nav><a href="#overview">17-room overview</a><a href="#lantern_nurseries">New room pairs</a><a href="room-atlas-overview.png">Overview PNG</a><a href="room-atlas.json">Image hashes</a><a href="#provenance">Capture provenance</a></nav><section id="overview"><h2>The complete journey</h2><p class="note">Rooms 1–9 preserve the original forest; rooms 10–17 continue into the living chapter. Thumbnails use restored captures when available.</p><div class="grid">'
 for card in cards:
  file=card.get('restored') or card.get('arrival');image=f'<img loading="lazy" src="{link(file,out)}" alt="{esc(card["title"])}">' if file else '<div class="missing">Not captured</div>';target='#'+card['key'] if card['index']>=9 else link(file,out) if file else '#overview'
  document+=f'<a class="thumb" href="{target}">{image}<span>{card["index"]+1:02d} · {esc(card["title"].title())}</span></a>'
 document+='</div></section>'
 for card in cards[9:]:
  landscape,description=LANDSCAPES[card['key']]
  document+=f'<article id="{card["key"]}"><header><p class="eyebrow">ROOM {card["index"]+1:02d} · {card["main"]} MAIN ENCOUNTERS · {card["optional"]} OPTIONAL DISCOVERIES</p><h2>{esc(card["title"].title())}</h2><p class="landscape">{esc(landscape)}</p><p>{esc(description)}</p></header><div class="pair">'
  for state,label in [('arrival','Arrival'),('restored','After restoration and discoveries')]:
   file=card.get(state);image=f'<a href="{link(file,out)}"><img loading="lazy" src="{link(file,out)}" alt="{esc(card["title"])} — {label}"></a>' if file else '<div class="missing">This state has not been captured.</div>'
   document+=f'<figure>{image}<figcaption>{label}</figcaption></figure>'
  document+='</div></article>'
 ending=evidence.parent/'ending-dialogue.png'
 if ending.is_file():document+=f'<section class="ending"><h2>The forest keeps singing</h2><p class="note">The final heart encounter captured during traversal. Exploration continues after closing it.</p><a href="{link(ending,out)}"><img loading="lazy" src="{link(ending,out)}" alt="Actual captured ending dialogue"></a></section>'
 renderer=report['renderer'];dirty='yes; exact hashes retained below' if report.get('source_dirty') else 'no'
 provenance=[('Source commit',report.get('source_commit')),('Source had local changes',dirty),('Browser',report['browser']),('WebGL version',renderer.get('version')),('Renderer',renderer.get('renderer')),('Renderer vendor',renderer.get('vendor')),('Evidence SHA-256',sha(evidence)),('Recorded result','PASS — 17 completed rooms' if complete else 'INCOMPLETE — partial preview')]
 document+='<section class="provenance" id="provenance"><h2>Capture provenance</h2><p class="note">The linked evidence records production input, movement, objectives and room transitions. The harness controls simulation scheduling to make hosted software rendering practical. These visual states do not qualify physical owner GPU performance. Original PNGs remain unchanged, with exact image hashes in the atlas JSON.</p><table>'
 document+=''.join(f'<tr><th>{esc(k)}</th><td><code>{esc(v)}</code></td></tr>' for k,v in provenance)
 document+=f'</table><p><a href="{link(evidence,out)}">Original browser campaign evidence</a> · <a href="room-atlas.json">Atlas image hashes</a></p><details><summary>Exact source-file hashes recorded by the traversal</summary><table>'
 document+=''.join(f'<tr><td>{esc(k)}</td><td><code>{esc(v)}</code></td></tr>' for k,v in sorted(report['source_sha256'].items()))
 document+='</table></details></section></main></html>'
 (out/'room-atlas.html').write_text(document,encoding='utf-8')
 print(json.dumps({'complete_traversal':complete,'rooms_with_frames':sum(bool(c.get('arrival')) for c in cards),'paired_expansion_rooms':sum(bool(c.get('arrival') and c.get('restored')) for c in cards[9:]),'outputs':[str(out/n) for n in ('room-atlas.html','room-atlas-overview.png','room-atlas.json')]},indent=2))

if __name__=='__main__':main()
