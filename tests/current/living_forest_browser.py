#!/usr/bin/env python3
"""Walk the entire campaign in real localhost Chromium/WebGL2.

Production keyboard handlers and Game.update move the player; no position,
completed objective, collection or unlocked-room values are injected. Only the
animation scheduler is controlled. Every step checks continuous displacement
and collision. Captures are rendered frames. All saves use an isolated map copy.
"""
from pathlib import Path
import argparse,hashlib,importlib.util,json,os,shutil,subprocess,tempfile,threading,time
ROOT=Path(__file__).resolve().parents[2]
CAPTURES={}
def save_report(path,result):
 try:path.write_text(json.dumps(result,indent=2)+"\n")
 except OSError as error:
  if error.errno!=28:raise
  print("Evidence write deferred until browser shutdown:",path.name,flush=True)
DRIVER=r'''(options={})=>{
 const check=(ok,msg)=>{if(!ok)throw Error('Campaign: '+msg)},held=new Set();let now=1000;
 const key=(k,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:k,bubbles:true}));
 const hold=want=>{for(const k of held)if(!want.includes(k)){key(k,false);held.delete(k)}for(const k of want)if(!held.has(k)){key(k,true);held.add(k)}};
 const audit={steps:0,simulationSeconds:0,distance:0,transitions:[],completions:[],renders:0},observedDone=new Set(game.state.completed);
 const observeProgress=source=>{for(const id of game.state.completed)if(!observedDone.has(id)){observedDone.add(id);audit.completions.push({room:game.room.key,id,time:now,browserWallMs:performance.now(),observedIn:source});}};
 window.addEventListener('keydown',event=>observeProgress('keyboard:'+event.key));
 window.addEventListener('click',()=>observeProgress('mouse'));
 const tick=(dt=1/60)=>{const r=game.room,x=game.x,y=game.y;now+=dt*1000;game.update(dt,now);audit.steps++;audit.simulationSeconds+=dt;
  check(Number.isFinite(game.x)&&Number.isFinite(game.y),'nonfinite player');check(game.room.circleClear(game.x,game.y,PLAYER_COLLISION_R),'collision '+game.room.key);
  if(game.room===r){const d=Math.hypot(game.x-x,game.y-y);check(d<=PLAYER_SPEED*dt+.00001,'movement jumped '+d);audit.distance+=d}else audit.transitions.push({from:r.key,to:game.room.key,time:now});
  observeProgress('simulation-update');check((game.frameErrorCount||0)===0,'runtime fault '+game.lastFrameError);
  if(options.optionalFree){const optional=game.storyData.rooms.flatMap(s=>s.objects.filter(o=>o.optional));check(!optional.some(o=>game.state.isDone(o.object_id)),'optional-free route entered '+optional.filter(o=>game.state.isDone(o.object_id)).map(o=>o.object_id).join(','));}
 };
 const render=()=>{game.render(now);game.renderer.gl.finish();check(game.renderer.gl.getError()===0,'WebGL error');audit.renders++};
 const dismiss=()=>{if(!document.querySelector('#storyModal').classList.contains('hidden')){key('Enter',true);key('Enter',false)}};
 const pathTo=(r,start,target)=>{
  if(!options.optionalFree)return r.findPathClear(start,target);
  // Navigation chooses a route around automatic optional discoveries. Room
  // collision and story triggers remain unchanged; every movement is ordinary.
  const hazards=r.spec.objects.filter(o=>o.optional&&o.interaction!=='pulse'&&!game.state.isDone(o.object_id)).map(o=>{
   const p=r.center(r.objects[o.object_id]);return{x:p[0],y:p[1],radius:Math.max(12,Math.min(32,Number(o.interaction_radius)||18))+.02};
  });
  const safeEdge=(a,b)=>{const [ax,ay]=r.center(a),[bx,by]=r.center(b),dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy;
   return hazards.every(h=>{const t=den?Math.max(0,Math.min(1,((h.x-ax)*dx+(h.y-ay)*dy)/den)):0;return Math.hypot(ax+t*dx-h.x,ay+t*dy-h.y)>=h.radius});
  };
  if(!r.centerClear(target)||!safeEdge(target,target))return[];
  const first=r.nearestClearWalkable(start),queue=[first],previous=new Map([[first.join(','),null]]);let qi=0;
  while(qi<queue.length){const cell=queue[qi++],key=cell.join(',');if(key===target.join(','))break;
   for(const n of [[cell[0]+1,cell[1]],[cell[0]-1,cell[1]],[cell[0],cell[1]+1],[cell[0],cell[1]-1]]){
    const nk=n.join(',');if(previous.has(nk)||!r.centerClear(n)||!r.edgeClear(cell,n)||!safeEdge(cell,n))continue;previous.set(nk,key);queue.push(n);
   }
  }
  let key=target.join(',');if(!previous.has(key))return[];const route=[];while(key){route.push(key.split(',').map(Number));key=previous.get(key)}return route.reverse();
 };
 const walk=({tile,allowTransition=false})=>{const r=game.room;check(r.centerClear(tile),'destination blocked '+tile+' '+r.key);const path=pathTo(r,r.tile(game.x,game.y),tile);check(path.length&&path.at(-1).join(',')===tile.join(','),'unreachable '+tile+' '+r.key);
  for(const cell of path){const [tx,ty]=r.center(cell);for(let guard=0;Math.hypot(tx-game.x,ty-game.y)>.02;guard++){
   check(guard<90,'stuck '+cell+' '+r.key);if(game.pendingRoomTransition||game.room!==r){hold([]);if(allowTransition)return;throw Error('Unexpected gate along objective route '+r.key)}
   const dx=tx-game.x,dy=ty-game.y,h=Math.abs(dx)>Math.abs(dy),d=h?Math.abs(dx):Math.abs(dy);hold([h?(dx>0?'d':'a'):(dy>0?'s':'w')]);tick(Math.min(1/60,d/PLAYER_SPEED));
  }}hold([]);tick();return[game.x,game.y];
 };
 const gate=()=>{const r=game.room,s=r.spec,target=s.next_room;check(target!=null,'no next gate');const at=r.doorTile(s.next_side,s.next_fraction,1),[gx,gy]=r.center(at),from=r.tile(game.x,game.y),choices=[];
  for(let y=Math.max(1,at[1]-1);y<=Math.min(17,at[1]+1);y++)for(let x=Math.max(1,at[0]-1);x<=Math.min(38,at[0]+1);x++){const t=[x,y],[px,py]=r.center(t),p=pathTo(r,from,t);if(r.centerClear(t)&&Math.hypot(px-gx,py-gy)<18&&p.length)choices.push({tile:t,length:p.length})}
  check(choices.length,'gate unreachable '+r.key);choices.sort((a,b)=>a.length-b.length);walk({tile:choices[0].tile,allowTransition:true});hold([]);for(let n=0;n<120&&game.room===r;n++)tick();check(game.room===game.rooms[target],'gate failed '+r.key);dismiss();render();return{from:r.key,to:game.room.key};
 };
 const state=()=>({room:game.room.key,position:[game.x,game.y],completed:[...game.state.completed],moths:[...game.state.moths],robots:[...game.state.robots],flock:game.flock.m.length,endings:[...game.state.endings],life:game.forestLife.snapshot(),presentation:RelayForestPresentation.diagnostics(game.forestLife),staticUploads:game.renderer.backgroundUploadCalls||0,errors:game.frameErrorCount||0});
 window.campaignDriver={check,key,hold,tick,render,dismiss,pathTo,walk,gate,state,audit};dismiss();render();return state();
}'''
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def server_snapshot(root,directory):
 for p in root.iterdir():
  if p.is_file() and p.suffix in {'.js','.json','.html','.css','.py','.ico'}:shutil.copy2(p,directory/p.name)
 (directory/'assets').mkdir()
 for p in (root/'assets').rglob('*'):
  target=directory/'assets'/p.relative_to(root/'assets')
  if p.is_dir():target.mkdir(exist_ok=True)
  elif p.is_file():
   try:os.link(p,target)
   except OSError:shutil.copy2(p,target)
 spec=importlib.util.spec_from_file_location('rmf_live_server',directory/'relay_moth_server.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
 server=mod.BoundedThreadingHTTPServer(('127.0.0.1',0),mod.Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def capture(page,out,name):
 page.evaluate('campaignDriver.render()');CAPTURES[name+'.png']=page.locator('#frame').screenshot(animations='disabled');print('CAPTURE',name,len(CAPTURES[name+'.png']),flush=True)
 try:(out/(name+'.png')).write_bytes(CAPTURES[name+'.png'])
 except OSError as error:
  if error.errno!=28:raise
def controller_button(page,button):
 # Declared synthetic standard controller through production navigator polling,
 # debounce and Game input. Equivalence coverage, not a physical HID claim.
 page.evaluate('i=>{window.__forestTestPad.buttons[i]={pressed:true,value:1};campaignDriver.tick()}',button)
 page.wait_for_timeout(70);page.evaluate('campaignDriver.tick()')
 page.evaluate('i=>{window.__forestTestPad.buttons[i]={pressed:false,value:0};campaignDriver.tick()}',button)
 page.wait_for_timeout(70);page.evaluate('campaignDriver.tick()')

def play(page,out,result,optional_free=False,reverse_pairs=False):
 page.evaluate(DRIVER,{'optionalFree':optional_free});assert page.evaluate('game.state.completed.size===0&&game.room.spec.index===0');result['rooms']=[]
 for index in range(17):
  info=page.evaluate('({index:game.room.spec.index,key:game.room.key,title:game.room.spec.title,objects:game.room.spec.objects.map(o=>({...o,tile:game.room.objects[o.object_id]})),moths:game.room.mothPickups,robots:game.room.decorRobots})');assert info['index']==index,info
  page.evaluate('()=>{campaignDriver.hold([]);for(let n=0;n<120;n++)campaignDriver.tick()}')
  print('TRAVERSE',index+1,info['key'],flush=True);capture(page,out,f'{index+1:02d}-{info["key"]}-arrival');record={'key':info['key'],'title':info['title'],'before':page.evaluate('campaignDriver.state()'),'objectives':[]}
  def collect():
   if optional_free:return
   for collection,method in [(info['moths'],'hasMoth'),(info['robots'],'hasRobot')]:
    for item in collection:
     if not item.get('id') or page.evaluate('v=>game.state[v.method](v.id)',{'method':method,'id':item['id']}):continue
     if page.evaluate('p=>game.room.findPathClear(game.room.tile(game.x,game.y),p).length>0',item['tile']):page.evaluate('p=>campaignDriver.walk({tile:p})',item['tile'])
  collect()
  ordered=[o for o in info['objects'] if not(optional_free and o.get('optional'))]
  if reverse_pairs and info['key'] in {'copperwater_mills','relay_cathedral','forest_heart'}:ordered[0:2]=reversed(ordered[0:2])
  for obj in ordered:
   if not page.evaluate('id=>game.state.isDone(id)',obj['object_id']):
    page.evaluate('p=>campaignDriver.walk({tile:p})',obj['tile'])
    if obj.get('interaction')=='pulse':page.wait_for_timeout(190);page.keyboard.press('Space');page.evaluate('campaignDriver.tick()')
    encounter=obj.get('encounter')
    if encounter and encounter['kind']=='selector':
     assert page.evaluate('id=>game.forestEncounters.active?.id===id',obj['object_id']),'inspection did not open'
     capture(page,out,'inspect-'+obj['object_id'])
     bounds=page.evaluate('''()=>{const p=document.querySelector('#forestEncounterPanel').getBoundingClientRect(),f=document.querySelector('#frame').getBoundingClientRect(),r=game.forestEncounters.active,nodes=game.forestLife.nodeById,ids=[r.node,...r.config.options.map(o=>o.target).filter(Boolean)];return{panel:{x:p.x,y:p.y,w:p.width,h:p.height},points:ids.map(id=>{const n=nodes.get(id),x=f.x+n.x/640*f.width,y=f.y+n.y/360*f.height;return{id,x,y,covered:x>=p.left&&x<=p.right&&y>=p.top&&y<=p.bottom}})}}''')
     assert not any(v['covered'] for v in bounds['points']),'inspection covers an essential source/target cue'
     result.setdefault('inspection_bounds',[]).append(bounds)
     page.keyboard.press('Tab')
     assert page.evaluate("document.querySelector('#forestEncounterPanel').contains(document.activeElement)"),'Tab escaped inspection'
     if not optional_free:
      page.keyboard.press('Escape');assert not page.evaluate('!!game.forestEncounters.active'),'cancel failed'
      page.wait_for_timeout(190);page.keyboard.press('Space');page.keyboard.press('Enter')
      assert not page.evaluate('id=>game.state.isDone(id)',obj['object_id']),'detour incorrectly completed'
      assert not page.evaluate('!!game.forestEncounters.active'),'detour should return control'
      capture(page,out,'detour-'+obj['object_id'])
      page.wait_for_timeout(190);page.keyboard.press('Space')
     if obj['object_id']=='signal_dish' and not optional_free:
      page.evaluate('''()=>{window.__forestTestPad={index:0,id:'qualification standard controller',mapping:'standard',connected:true,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__forestTestPad]});campaignDriver.tick()}''')
      controller_button(page,15);controller_button(page,0)
      page.evaluate('''()=>{delete navigator.getGamepads;delete window.__forestTestPad}''')
      result['controller_selector']='PASS: synthetic standard navigator input, production debounce/D-pad/A handlers'
     elif optional_free:
      page.locator('#forestEncounterOptions button').nth(1).click();page.locator('#forestEncounterConfirm').click()
     else:page.keyboard.press('ArrowRight');page.keyboard.press('Enter')
    elif encounter and encounter['kind']=='observe':
     page.evaluate('()=>{for(let n=0;n<30;n++)campaignDriver.tick()}');capture(page,out,'observe-'+obj['object_id'])
     page.evaluate('()=>{for(let n=0;n<100;n++)campaignDriver.tick()}')
    assert page.evaluate('id=>game.state.isDone(id)',obj['object_id']),obj
   record['objectives'].append({'id':obj['object_id'],'interaction':obj.get('interaction','visit'),'optional':obj.get('optional',False)})
   if obj['object_id']==page.evaluate('game.storyData.campaign.completion_object'):
    if optional_free:page.keyboard.press('Escape')
    else:
     for stage in range(3):
      capture(page,out,'heart-answer-'+str(stage));page.evaluate('()=>{for(let n=0;n<120;n++)campaignDriver.tick()}')
    assert page.locator('#storyModal').is_visible(),'Ending missing';CAPTURES['ending-dialogue.png']=page.screenshot();result['ending_text']=page.locator('#storyBody').inner_text();page.keyboard.press('Enter')
   collect()
  collect();assert page.evaluate('game.state.roomComplete(game.room.spec)'),info['key'];page.evaluate('()=>{campaignDriver.hold([]);for(let n=0;n<150;n++)campaignDriver.tick()}')
  capture(page,out,f'{index+1:02d}-{info["key"]}-restored');record['after']=page.evaluate('campaignDriver.state()');result['rooms'].append(record);save_report(out/'campaign-progress.json',result)
  if index<16:record['exit']=page.evaluate('campaignDriver.gate()')
 result['traversal']=page.evaluate('campaignDriver.audit');assert len(result['traversal']['transitions'])==16
 if optional_free:
  assert page.evaluate('game.state.completed.size===game.storyData.rooms.reduce((n,r)=>n+r.objects.filter(o=>!o.optional).length,0)'),'optional-free route acquired an optional discovery or missed required work'
 else:
  assert page.evaluate('game.state.completed.size===game.storyData.rooms.reduce((n,r)=>n+r.objects.length,0)')
  assert page.evaluate('game.flock.m.length===game.totalMoths'),'Missed moth'
 assert page.evaluate('game.state.endings.has(game.storyData.campaign.completion_object)')
 result['complete']=page.evaluate('campaignDriver.state()')
 assert len(result['traversal']['completions'])==len(result['complete']['completed']),'Completion trace omitted a synchronous ordinary-input event'
def reopen(page,out,result):
 before=page.evaluate('()=>{game.rememberForest();game.state.save();return JSON.parse(localStorage.getItem("relayMothForestPretty394"))}')
 page.reload(wait_until='load');page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=90000);page.evaluate(DRIVER,{'optionalFree':result.get('optional_free',False)})
 after=page.evaluate('()=>JSON.parse(localStorage.getItem("relayMothForestPretty394"))')
 for key in ['completed','moths','robots','endings','room','forestMemory']:assert before[key]==after[key],'Reopen changed '+key
 assert page.evaluate('game.forestLife.nodes.every(n=>n.active===(n.objective?game.state.isDone(n.objective):n.initialState==="restored"))'),'Machine state disagrees after reopen'
 capture(page,out,'reopened-heart');result['reopen']={'same_progress':True,'same_room_memory':True,'state':page.evaluate('campaignDriver.state()')}
 # Exercise continued exploration through the actual visited-room menu after
 # the ending and a browser reload. No room/state assignments bypass the UI.
 result['revisits']=[]
 for index in [2,9,16]:
  page.keyboard.press('l');button=page.locator('#levelList .levelEntry').nth(index)
  assert button.is_enabled(),'Restored room menu entry is locked'
  button.click();page.evaluate('campaignDriver.dismiss()')
  assert page.evaluate('game.room.spec.index')==index
  target=page.evaluate('game.room.objects[game.room.spec.objects[0].object_id]')
  page.evaluate('p=>campaignDriver.walk({tile:p})',target)
  page.evaluate('()=>{for(let n=0;n<120;n++)campaignDriver.tick()}')
  assert page.evaluate('game.state.roomComplete(game.room.spec)'),'Restoration lost on revisit'
  assert page.evaluate('game.forestLife.nodes.every(n=>n.active===(n.objective?game.state.isDone(n.objective):n.initialState==="restored"))'),'Machine disagrees with restoration on revisit'
  if index==2:assert page.evaluate('game.room.bridgeProgress===4&&game.room.bridgeBuilt'),'Revisited bridge lost collision authority'
  state=page.evaluate('campaignDriver.state()');result['revisits'].append(state)
  capture(page,out,'revisit-'+state['room'])
 assert page.evaluate('game.state.completed.size')==len(before['completed'])
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--chromium');p.add_argument('--angle',choices=['swiftshader','gl-egl'],default='swiftshader');p.add_argument('--optional-free',action='store_true');p.add_argument('--reverse-pairs',action='store_true');p.add_argument('--viewport',default='960x640');a=p.parse_args();root=a.root.resolve();out=a.out.resolve();out.mkdir(parents=True,exist_ok=True)
 result={'schema':'relay-moth-browser-campaign/v1','optional_free':a.optional_free,'reverse_pairs':a.reverse_pairs,'viewport':a.viewport,'method':__doc__,'started_unix':time.time(),'angle':a.angle,'source_sha256':{f.name:digest(f) for f in root.iterdir() if f.is_file() and f.suffix in {'.js','.json','.css','.html'}}};errors=[]
 try:result['source_commit']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip();result['source_dirty']=bool(subprocess.check_output(['git','status','--porcelain'],cwd=root))
 except (OSError,subprocess.CalledProcessError):result['source_commit']=None
 from playwright.sync_api import sync_playwright
 with tempfile.TemporaryDirectory(prefix='runtime-',dir=out.parent) as tmp:
  server=server_snapshot(root,Path(tmp))
  try:
   with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=a.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+a.angle,'--enable-unsafe-swiftshader']);page=browser.new_page(viewport=dict(zip(['width','height'],[int(n) for n in a.viewport.split('x')])),device_scale_factor=1);page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script('window.__nativeRAF=window.requestAnimationFrame;window.requestAnimationFrame=()=>1;')
    try:
     print('BOOT real localhost runtime',flush=True);page.goto(f'http://127.0.0.1:{server.server_address[1]}/index.html',wait_until='load',timeout=90000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=90000)
     result['browser']=browser.version;result['renderer']=page.evaluate('()=>{const g=game.renderer.gl,e=g.getExtension("WEBGL_debug_renderer_info");return{version:g.getParameter(g.VERSION),renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)}}')
     play(page,out,result,a.optional_free,a.reverse_pairs);reopen(page,out,result);assert not errors,errors;result['passed']=True
    except BaseException as e:
     result['passed']=False;result['failure']=repr(e)
     try:result['failure_state']=page.evaluate('window.campaignDriver?.state()');CAPTURES['failure.png']=page.screenshot()
     except Exception:pass
     raise
    finally:
     result['errors']=errors;result['duration_seconds']=time.time()-result['started_unix'];browser.close()
     for name,data in CAPTURES.items():
      for attempt in range(20):
       try:(out/name).write_bytes(data);break
       except OSError as error:
        if error.errno!=28 or attempt==19:raise
        time.sleep(.25)
     (out/'browser-campaign.json').write_text(json.dumps(result,indent=2)+'\n')
  finally:server.shutdown();server.server_close()
 print('LIVING FOREST BROWSER PASS',len(result['rooms']),result['traversal']['steps'],'steps',flush=True)
if __name__=='__main__':main()
