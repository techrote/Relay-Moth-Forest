#!/usr/bin/env python3
"""Focused natural-RAF control qualification on an exact production source.

One explicitly declared initial player pose is selected from the production
collision geometry before recording. No completion, collection, recruitment or
unlock state is injected. Thereafter movement uses Playwright keyboard events
and a labelled software equivalent of navigator's standard-gamepad state.
Game.update, Game.render, requestAnimationFrame and the timestep are unchanged.
An independent RAF observer reads consecutive presented positions and the
shipped owner's applied-simulation counter. This is not physical HID, display
scanout, hardware FPS or an independent human first-play test.
"""
from __future__ import annotations
import argparse, csv, hashlib, importlib.util, json, math, statistics, subprocess, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

PAD = r"""()=>{
 const descriptor=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
 const pad={id:'RMF declared software standard gamepad',index:0,connected:true,mapping:'standard',
   axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};
 Object.defineProperty(pad,'timestamp',{get:()=>performance.now()});
 Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
 window.__rmfControlPad=pad;
 window.__rmfRestorePad=()=>{if(descriptor)Object.defineProperty(navigator,'getGamepads',descriptor);else delete navigator.getGamepads;};
}"""

POSE = r"""()=>{
 const room=game.room,r=PLAYER_COLLISION_R,avoid=[];
 for(const obj of room.spec.objects){const t=room.objects[obj.object_id];if(t){const p=room.center(t);avoid.push([p[0],p[1],Math.max(18,Number(obj.interaction_radius)||18)+5]);}}
 for(const m of room.mothPickups){const p=room.center(m.tile);avoid.push([p[0],p[1],22]);}
 for(const robot of room.decorRobots||[]){const p=room.center(robot.tile);avoid.push([p[0],p[1],35]);}
 const safe=(x,y)=>room.circleClear(x,y,r)&&avoid.every(([a,b,c])=>Math.hypot(x-a,y-b)>c);
 const candidates=[];
 for(let y=40;y<280;y+=16)for(let x=40;x<616;x+=16){
  if(!room.circleClear(x,y,r))continue;
  for(const [ux,uy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   let distance=0;while(distance<520&&room.circleClear(x+ux*distance,y+uy*distance,r))distance+=1;
   if(distance<184||distance>=520)continue;
   const ex=x+ux*distance,ey=y+uy*distance;
   if(ex<8||ex>632||ey<8||ey>296)continue;
   const px=ex-ux*120,py=ey-uy*120;
   let ok=true;for(let s=-60;s<120;s+=2)if(!safe(px+ux*s,py+uy*s)){ok=false;break;}
   if(ok)candidates.push({x:px,y:py,direction:[ux,uy],forwardClearApprox:120,backwardClearAtLeast:60,firstBlocked:[ex,ey]});
  }
 }
 if(!candidates.length)throw Error('No declared straight control corridor with safe interaction margins');
 const pose=candidates[0],before=[game.x,game.y];
 game.x=pose.x;game.y=pose.y;
 return{kind:'declared initial pose before recording only',room:room.key,before,after:[game.x,game.y],...pose,
  candidateCount:candidates.length,collisionRadius:r,playerSpeed:PLAYER_SPEED,
  noProgressionInjected:true,interactionAvoidanceRadii:avoid.map(x=>x[2])};
}"""

OBSERVER = r"""()=>{
 const p={stage:'setup',samples:[],events:[],running:true,last:null,dropped:0,started:performance.now()};
 for(const kind of ['blur','focus','visibilitychange'])window.addEventListener(kind,()=>p.events.push({
   kind,at:performance.now(),hidden:document.hidden,hasFocus:document.hasFocus(),keys:[...game.keys],x:game.x,y:game.y}));
 function sample(t){
  if(!p.running)return;
  p.handle=requestAnimationFrame(sample);
  const frame=game.lastPresented;
  if(!Number.isFinite(frame)||p.last&&p.last.frame===frame)return;
  const n={stage:p.stage,wallMs:performance.now()-p.started,rafTimestampMs:t,frame,
   ownerFrame:game.profiler.recordFrames,ownerSimulationSeconds:game.profiler.recordSimulationSeconds,
   x:game.x,y:game.y,vx:game.vx,vy:game.vy,inputMode:game.inputMode,keys:[...game.keys],
   axes:window.__rmfControlPad.axes.slice(),paused:game.paused,modal:game.isModal(),
   hidden:document.hidden,hasFocus:document.hasFocus(),
   clear:game.room.circleClear(game.x,game.y,PLAYER_COLLISION_R),errors:game.frameErrorCount||0};
  n.dx=p.last?n.x-p.last.x:0;n.dy=p.last?n.y-p.last.y:0;
  n.frameIntervalMs=p.last?frame-p.last.frame:0;
  n.ownerFrameDelta=p.last?n.ownerFrame-p.last.ownerFrame:0;
  n.simulationSeconds=p.last?n.ownerSimulationSeconds-p.last.ownerSimulationSeconds:0;
  if(p.samples.length<3000)p.samples.push(n);else p.dropped++;
  p.last=n;
 }
 p.stop=()=>{p.running=false;cancelAnimationFrame(p.handle);return{samples:p.samples,events:p.events,dropped:p.dropped,wallMs:performance.now()-p.started};};
 window.__rmfControl=p;p.handle=requestAnimationFrame(sample);
}"""

def module(name, path):
    spec=importlib.util.spec_from_file_location(name,path)
    value=importlib.util.module_from_spec(spec);spec.loader.exec_module(value);return value

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def summary(values):
    values=sorted(values);n=len(values)
    def quantile(p):
        at=(n-1)*p;i=math.floor(at)
        return values[i]+(values[min(i+1,n-1)]-values[i])*(at-i)
    return {'count':n,'min':values[0] if n else None,'median':quantile(.5) if n else None,
      'p95':quantile(.95) if n else None,'p99':quantile(.99) if n else None,'max':values[-1] if n else None}

def validate(report):
    rows=report['observation']['samples'];pose=report['initial_pose'];ux,uy=pose['direction'];speed=pose['playerSpeed']
    assert not report['observation']['dropped'] and rows
    assert all(r['clear'] and not r['errors'] for r in rows)
    # Hidden intervals are explicitly excluded from the owner's frame observer.
    visible=[r for r in rows if not r['hidden'] and r['ownerFrameDelta']==1]
    assert all(-1e-9<=r['simulationSeconds']<=.05000001 for r in visible)
    assert all(math.hypot(r['dx'],r['dy'])<=speed*.05000001+1e-6 for r in visible)
    def stage(name,mode=None):
        values=[r for r in rows if r['stage']==name][2:-1]
        if mode:values=[r for r in values if r['inputMode']==mode]
        return values
    for name in ['idle','deadzone','pause','focus_recovered_idle','released']:
        values=stage(name);assert len(values)>=3,(name,len(values))
        assert all(math.hypot(r['dx'],r['dy'])<1e-7 for r in values),name
    paused=stage('pause');assert all(r['paused'] and r['simulationSeconds']==0 for r in paused)
    low=stage('analog_slow','gamepad')
    assert len(low)>=40
    assert all(r['ownerFrameDelta']==1 and r['simulationSeconds']>0 for r in low)
    effective=(.224-.20)/.8;expected_speed=speed*effective
    errors=[abs((r['dx']*ux+r['dy']*uy)-expected_speed*r['simulationSeconds']) for r in low]
    assert max(errors)<1e-6,max(errors)
    assert all(abs(r['dx']*uy-r['dy']*ux)<1e-6 for r in low)
    subpixel=[math.hypot(r['dx'],r['dy']) for r in low if 1e-7<math.hypot(r['dx'],r['dy'])<1]
    assert len(subpixel)>=40
    assert sum(subpixel)>1
    for name,mode in [('analog_full','gamepad'),('keyboard_full','keyboard'),('keyboard_priority','keyboard'),('pause_resume','keyboard'),('focus_recovery_move','keyboard'),('collision_reverse','keyboard')]:
        values=[r for r in stage(name,mode) if r['simulationSeconds']>0]
        assert len(values)>=3,(name,len(values))
        assert all(r['ownerFrameDelta']==1 for r in values),name
        assert max(abs(math.hypot(r['dx'],r['dy'])-speed*r['simulationSeconds']) for r in values)<1e-6,name
    priority=stage('keyboard_priority','keyboard')
    assert all(abs(r['dx']*uy-r['dy']*ux)<1e-6 for r in priority)
    held=stage('collision_held','keyboard')
    assert len(held)>=8 and all(math.hypot(r['dx'],r['dy'])<1e-7 for r in held)
    assert report['collision']['clear'] and not report['collision']['onePixelForwardClear']
    assert report['focus']['keys_cleared'] and report['focus']['stationary_while_away'] and report['focus']['stationary_after_return']
    assert report['after']['room']==report['before']['room']
    for field in ['completed','moths','robots','graphics']:
        assert report['after'][field]==report['before'][field],field
    assert not report['after']['keys'] and not report['after']['errors']
    report['summary']={'sample_count':len(rows),'visible_consecutive_samples':len(visible),
      'low_analog':{'raw_axis':.224,'post_deadzone_axis':effective,'expected_pixels_per_simulation_second':expected_speed,
        'samples':len(low),'subpixel_steps':len(subpixel),'max_displacement_error_pixels':max(errors),
        'per_frame_displacement_pixels':summary(subpixel),
        'natural_frame_interval_ms':summary([r['frameIntervalMs'] for r in low]),
        'applied_simulation_seconds':sum(r['simulationSeconds'] for r in low)},
      'frame_interval_ms':summary([r['frameIntervalMs'] for r in visible if r['frameIntervalMs']>0]),
      'owner_observed_simulation_seconds':sum(r['simulationSeconds'] for r in visible),
      'checks':['consecutive subpixel analog steps match the production deadzone and clamped simulation',
        'full analog and keyboard speed match','held keyboard owns direction despite a perpendicular gamepad axis',
        'P pause and ordinary keyboard resume','focus-loss handler clears held keys and recovery has no stale movement',
        'ordinary held-key collision approach remains clear and settles without oscillation; reverse movement recovers',
        'no story, collection, recruitment or graphics state mutation'],
      'scope':'640x360 native functional natural-RAF cohort with a read-only per-frame observer; not hardware smoothness or displayed FPS.'}

def exercise(page, context, out, report):
    page.set_default_timeout(180000)
    page.wait_for_function("document.body.dataset.ready==='1'",polling=100)
    page.add_style_tag(content='#frame{width:640px!important;height:360px!important;aspect-ratio:auto!important;border:0!important;}')
    if page.locator('#storyModal').is_visible():page.keyboard.press('Enter')
    page.wait_for_function('game.renderer.nativeW===640&&game.renderer.nativeH===360&&!game.isModal()',polling=100)
    page.bring_to_front();page.locator('#game').focus()
    state=r"""()=>({room:game.room.key,completed:[...game.state.completed].sort(),moths:[...game.state.moths].sort(),
      robots:[...game.state.robots].sort(),graphics:JSON.stringify(game.graphics),keys:[...game.keys],errors:game.frameErrorCount||0})"""
    report['before']=page.evaluate(state)
    page.click('#fxButton')
    report['initial_pose']=page.evaluate(POSE)
    ux,uy=report['initial_pose']['direction']
    forward='ArrowRight' if ux==1 else 'ArrowLeft' if ux==-1 else 'ArrowDown' if uy==1 else 'ArrowUp'
    reverse={'ArrowRight':'ArrowLeft','ArrowLeft':'ArrowRight','ArrowDown':'ArrowUp','ArrowUp':'ArrowDown'}[forward]
    page.evaluate(PAD)
    page.locator('[data-profiler="record"]').click()
    page.evaluate(OBSERVER)
    page.locator('[data-close="graphicsMenu"]').click()
    report['environment']=page.evaluate('game.profiler.scene()')
    actions=[]
    def phase(name,axes=(0,0)):
        info=page.evaluate("""([name,x,y])=>{__rmfControl.stage=name;__rmfControlPad.axes=[x,y,0,0];
          return{wallMs:performance.now()-__rmfControl.started,x:game.x,y:game.y,ownerFrame:game.profiler.recordFrames};}""",[name,*axes])
        actions.append({'phase':name,'axes':list(axes),**info})
        print(json.dumps({'control_phase':name,**info}),flush=True)
    def frames(name,count):
        page.wait_for_function("([name,n])=>__rmfControl.samples.filter(s=>s.stage===name).length>=n",arg=[name,count],polling=100)
    def walk(name,key,count,axes=(0,0)):
        phase(name)
        page.keyboard.down(key)
        if axes!=(0,0):page.evaluate('([x,y])=>{__rmfControlPad.axes=[x,y,0,0]}',list(axes))
        frames(name,count)
        # Neutralize pad before releasing keyboard to avoid unintended handover.
        page.evaluate('__rmfControlPad.axes=[0,0,0,0]');page.keyboard.up(key)
    try:
        phase('idle');frames('idle',10)
        page.screenshot(path=str(out/'controls-start.png'))
        phase('deadzone',(.19*ux,.19*uy));frames('deadzone',14)
        phase('analog_slow',(.224*ux,.224*uy));frames('analog_slow',64)
        phase('neutral_after_slow');frames('neutral_after_slow',8)
        page.screenshot(path=str(out/'controls-slow-end.png'))
        phase('analog_full',(ux,uy));frames('analog_full',10)
        phase('neutral_after_analog');frames('neutral_after_analog',6)
        walk('keyboard_full',reverse,10)
        walk('keyboard_priority',forward,8,(-.6*uy,.6*ux))
        phase('before_pause');frames('before_pause',6)
        page.keyboard.press('p');phase('pause');frames('pause',12)
        assert page.evaluate('game.paused')
        walk('pause_resume',reverse,8)
        assert not page.evaluate('game.paused')
        phase('focus_held');page.keyboard.down(forward);frames('focus_held',8)
        blur_before=page.evaluate("__rmfControl.events.filter(e=>e.kind==='blur').length")
        other=context.new_page();other.goto('about:blank');other.bring_to_front();other.wait_for_timeout(350)
        blur_after=page.evaluate("__rmfControl.events.filter(e=>e.kind==='blur').length")
        mechanism='actual browser page focus transfer'
        if blur_after==blur_before:
            # Headless browser front-page policy may not dispatch OS focus events.
            # Preserve that limitation and exercise the production DOM boundary.
            mechanism='declared synthetic window blur fallback; physical/browser focus transfer NOT VERIFIED'
            page.evaluate("window.dispatchEvent(new Event('blur'))")
        at_blur=page.evaluate('({x:game.x,y:game.y,keys:[...game.keys]})')
        page.keyboard.up(forward);other.wait_for_timeout(350)
        away=page.evaluate('({x:game.x,y:game.y,keys:[...game.keys]})')
        page.bring_to_front();other.close();phase('focus_recovered_idle');frames('focus_recovered_idle',12)
        returned=page.evaluate('({x:game.x,y:game.y,keys:[...game.keys]})')
        report['focus']={'mechanism':mechanism,'at_blur':at_blur,'while_away':away,'after_return':returned,
          'keys_cleared':not at_blur['keys'],'stationary_while_away':abs(away['x']-at_blur['x'])+abs(away['y']-at_blur['y'])<1e-7,
          'stationary_after_return':abs(returned['x']-at_blur['x'])+abs(returned['y']-at_blur['y'])<1e-7}
        walk('focus_recovery_move',reverse,8)
        phase('collision_approach');page.keyboard.down(forward)
        page.wait_for_function("""([ux,uy])=>{const a=__rmfControl.samples.filter(s=>s.stage==='collision_approach').slice(-12);
          return a.length===12&&a.every(s=>s.inputMode==='keyboard'&&Math.hypot(s.dx,s.dy)<1e-7)&&
            !game.room.circleClear(game.x+ux,game.y+uy,PLAYER_COLLISION_R);}""",arg=[ux,uy],polling=100,timeout=180000)
        phase('collision_held');frames('collision_held',16)
        report['collision']=page.evaluate("""([ux,uy])=>({x:game.x,y:game.y,clear:game.room.circleClear(game.x,game.y,PLAYER_COLLISION_R),
          onePixelForwardClear:game.room.circleClear(game.x+ux,game.y+uy,PLAYER_COLLISION_R)})""",[ux,uy])
        page.keyboard.up(forward);phase('collision_capture');frames('collision_capture',4)
        page.screenshot(path=str(out/'controls-collision.png'))
        walk('collision_reverse',reverse,10)
        phase('released');frames('released',10)
        report['after']=page.evaluate(state)
        report['observation']=page.evaluate('__rmfControl.stop()')
        report['actions']=actions
        page.evaluate('__rmfRestorePad()')
        page.click('#fxButton')
        with page.expect_download()as info:page.locator('[data-profiler="save"]').click()
        download=info.value;path=out/Path(download.suggested_filename).name;download.save_as(path);assert download.failure()is None
        owner=json.loads(path.read_text())
        report['owner_timing']={'file':path.name,'sha256':sha(path),'frames':owner['totalFrames'],
          'simulation_seconds':owner['totalSimulationSeconds'],'wall_seconds':owner['wallSeconds'],
          'includes_setup_and_stop_menu_frames':True}
        page.locator('[data-close="graphicsMenu"]').click()
        assert page.evaluate('game.renderer.profileWorkEnabled===false')
        validate(report)
        with (out/'consecutive-positions.csv').open('w',newline='')as f:
            fields=['stage','wallMs','frame','frameIntervalMs','ownerFrame','ownerFrameDelta','simulationSeconds','x','y','dx','dy','inputMode','paused','hidden','clear']
            writer=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore');writer.writeheader();writer.writerows(report['observation']['samples'])
    finally:
        try:
            page.keyboard.up(forward);page.keyboard.up(reverse)
            page.evaluate("()=>{if(window.__rmfControl?.running)__rmfControl.stop();window.__rmfRestorePad?.();}")
        except Exception as error:report['cleanup_observation_error']=repr(error)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--browser',choices=['chromium','firefox'],default='chromium');p.add_argument('--chromium')
    a=p.parse_args();root=a.root.resolve();a.out.mkdir(parents=True,exist_ok=True)
    git=lambda *args:subprocess.check_output(['git',*args],cwd=root,text=True).strip()
    report={'schema':'relay-moth-natural-controls/v1','status':'running','source_commit':git('rev-parse','HEAD'),
      'source_tree':git('rev-parse','HEAD^{tree}'),'source_dirty':bool(git('status','--porcelain')),
      'harness_sha256':sha(Path(__file__).resolve()),'source_sha256':{f.name:sha(f)for f in list(root.glob('*.js'))+list(root.glob('*.json'))+[root/'index.html',root/'style.css']},
      'browser_family':a.browser,'method':__doc__,'errors':[],'external_requests':[],
      'initial_fixture_scope':'One collision-checked initial player pose only, selected while the ordinary graphics panel is open and before recording.',
      'capture_scope':'The three screenshots occur outside the measured slow/full input phases; all consecutive positions remain from untouched production RAF.'}
    assert not report['source_dirty']
    started=time.monotonic()
    def save():(a.out/'natural-controls.json').write_text(json.dumps(report,indent=2)+'\n')
    save();perf=module('controls_loopback',root/'tests/current/state_change_performance_415.py')
    from playwright.sync_api import sync_playwright
    try:
        with perf.local_server(root)as base,sync_playwright()as pw:
            if a.browser=='firefox':
                preferences={'webgl.force-enabled':True,'webgl.enable-webgl2':True,'webgl.disabled':False}
                browser=pw.firefox.launch(headless=False,firefox_user_prefs=preferences);report['test_preferences']=preferences
            else:
                launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
                if a.chromium:launch['executable_path']=a.chromium
                browser=pw.chromium.launch(**launch)
            try:
                report['browser_version']=browser.version
                context=browser.new_context(viewport={'width':960,'height':700},device_scale_factor=1,accept_downloads=True)
                page=context.new_page();page.set_default_timeout(180000)
                page.on('pageerror',lambda e:report['errors'].append(str(e)))
                page.on('request',lambda r:report['external_requests'].append(r.url)if r.url.startswith(('http://','https://'))and not r.url.startswith(base+'/')else None)
                capability=page.evaluate("""()=>{const gl=document.createElement('canvas').getContext('webgl2');if(!gl)return{available:false};
                  const e=gl.getExtension('WEBGL_debug_renderer_info');return{available:true,version:gl.getParameter(gl.VERSION),
                  renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};}""")
                report['capability']=capability
                if not capability['available']:
                    report['status']='BLOCKED';report['failure']='Declared hosted browser cannot create WebGL2';save();raise SystemExit(78)
                page.goto(base+'/index.html',wait_until='load')
                exercise(page,context,a.out,report)
                assert not report['errors']and not report['external_requests']
                report['source_unchanged']=not bool(git('status','--porcelain'));assert report['source_unchanged']
                report['status']='PASS'
            finally:
                if report['status']not in ['PASS','BLOCKED']:
                    try:
                        report['failure_state']=page.evaluate("""()=>({room:game.room.key,x:game.x,y:game.y,keys:[...game.keys],paused:game.paused,
                          stage:window.__rmfControl?.stage,samples:window.__rmfControl?.samples||[],errors:game.diagnostics()})""")
                        page.screenshot(path=str(a.out/'controls-failure.png'))
                    except Exception as e:report['failure_diagnostic_error']=repr(e)
                browser.close()
    except SystemExit:raise
    except BaseException as error:
        report['status']='FAIL';report['failure']=repr(error);raise
    finally:
        report['wall_seconds']=time.monotonic()-started;save()
        print(json.dumps({k:v for k,v in report.items()if k not in ['observation','failure_state','source_sha256']},indent=2),flush=True)
if __name__=='__main__':main()
