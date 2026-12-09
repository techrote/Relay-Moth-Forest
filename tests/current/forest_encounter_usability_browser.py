#!/usr/bin/env python3
"""Natural-RAF close encounter usability review, with explicit starting fixtures.

Each case loads a documented visited-room save and sets one clear nearby player
pose before measurement. This is not a fresh traversal or discovery claim.
After that setup, movement, pause, route inspection, cancellation, selection and
confirmation use ordinary browser keyboard/mouse controls. The production RAF,
Game.loop, Game.update and renderer are never replaced or called by this test.
The separate living_forest_browser.py proves the full ordinary-input route.
"""
from __future__ import annotations
import argparse, hashlib, importlib.util, json, subprocess, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CASES = ('nursery_water', 'signal_dish', 'observatory_sky', 'grove_automaton')
SET_POSE = r"""id=>{
 const obj=game.room.spec.objects.find(o=>o.object_id===id),tile=game.room.objects[id];
 if(!obj||!tile||!game.state.ready(obj)||game.state.isDone(id))throw Error('Invalid close review fixture');
 const [tx,ty]=game.room.center(tile);
 const choices=[[-28,0,'d'],[28,0,'a'],[0,-28,'s'],[0,28,'w']];
 for(const [dx,dy,key]of choices){
   const x=tx+dx,y=ty+dy;
   if(!game.room.walkablePixel(x,y,PLAYER_COLLISION_R))continue;
   const moved=game.room.movePlayer(x,y,-dx,-dy,PLAYER_COLLISION_R);
   if(Math.hypot(moved[0]-tx,moved[1]-ty)>.01)continue;
   game.x=x;game.y=y;game.vx=game.vy=0;game.keys.clear();game.flock.recenter(x,y);
   return{objective:id,room:game.room.key,fixture_pose:[x,y],target:[tx,ty],movement_key:key,
     fixture_authority:'Explicit close UI fixture only; pose is assigned before recording. No later player pose, progress, timer or scheduler assignment.'};
 }
 throw Error('No clear 28-pixel approach for '+id);
}"""
BOUNDS = r"""()=>{
 const panel=document.querySelector('#forestEncounterPanel').getBoundingClientRect();
 const frame=document.querySelector('#frame').getBoundingClientRect(),r=game.forestEncounters.active;
 const ids=[r.node,...r.config.options.map(o=>o.target).filter(Boolean)];
 const points=ids.map(id=>{const n=game.forestLife.nodeById.get(id),x=frame.x+n.x/640*frame.width,y=frame.y+n.y/360*frame.height;
   return{id,x,y,covered:x>=panel.left&&x<=panel.right&&y>=panel.top&&y<=panel.bottom};});
 return{panel:{x:panel.x,y:panel.y,width:panel.width,height:panel.height},
   frame:{x:frame.x,y:frame.y,width:frame.width,height:frame.height},points,
   document_active:document.activeElement?.id||document.activeElement?.textContent||null};
}"""


def source_identity(root):
    result = {'source_commit': None, 'source_tree': None, 'source_dirty': None}
    try:
        result.update(source_commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
                      source_tree=subprocess.check_output(['git','rev-parse','HEAD^{tree}'],cwd=root,text=True).strip(),
                      source_dirty=bool(subprocess.check_output(['git','status','--porcelain'],cwd=root)))
    except (OSError, subprocess.CalledProcessError):
        pass
    result['source_sha256'] = {p.name:hashlib.sha256(p.read_bytes()).hexdigest()
      for p in root.iterdir() if p.is_file() and p.suffix in {'.js','.json','.html','.css'}}
    return result


def fixture(story, object_id):
    room = next(r for r in story['rooms'] if any(o['object_id']==object_id for o in r['objects']))
    obj = next(o for o in room['objects'] if o['object_id']==object_id)
    by_id = {o['object_id']:o for r in story['rooms'] for o in r['objects']}
    completed = {o['object_id'] for r in story['rooms'][:room['index']]
                 for o in r['objects'] if not o.get('optional')}
    def add_requires(o):
        for key in o.get('requires', []):
            completed.add(key); add_requires(by_id[key])
    add_requires(obj)
    saved = {'schema':'relay-moth-progress/v2','completed':sorted(completed),'shown':[],
             'moths':[],'robots':[],'endings':[],'room':room['index']}
    return room, obj, saved


def wait_frames(page, count):
    start = page.evaluate('game.profiler.recordFrames')
    page.wait_for_function('n=>game.profiler.recordFrames>=n',arg=start+count,polling=100,timeout=180000)


def state(page, object_id):
    return page.evaluate("""id=>{const o=game.room.spec.objects.find(o=>o.object_id===id);return{
      wall_browser_ms:performance.now(),room:game.room.key,position:[game.x,game.y],
      completed:game.state.isDone(id),visual:game.forestEncounters.visual(o.encounter.node),
      inspection:game.forestEncounters.active?.id||null,paused:game.paused,
      frames:game.profiler.recordFrames,simulation_seconds:game.profiler.recordSimulationSeconds,
      graphics:{...game.graphics},renderer:game.renderer.diagnostics(),errors:game.frameErrorCount||0};}""",object_id)


def capture(page, out, label, record, object_id):
    name=label+'.png'
    page.locator('#frame').screenshot(path=str(out/name),animations='allow',timeout=180000)
    entry={'name':name,'state':state(page,object_id)}
    entry['sha256']=hashlib.sha256((out/name).read_bytes()).hexdigest()
    record.setdefault('captures',[]).append(entry)
    print('NATURAL CAPTURE',name,flush=True)


def exercise(page, out, story, object_id, display):
    width,height=display
    room,obj,saved=fixture(story,object_id)
    record={'object_id':object_id,'room':room['key'],'display_css':list(display),
            'fixture_save':saved,'method':__doc__,'inputs':[],'passed':False}
    label=f'{width}x{height}-{object_id}'
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(180000)
    page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=180000)
    if page.locator('#storyModal').is_visible():page.keyboard.press('Enter')
    assert page.evaluate('game.room.spec.index')==room['index']
    record['fixture']=page.evaluate(SET_POSE,object_id)
    assert page.evaluate('game.frameErrorCount||0')==0
    page.click('#fxButton')
    quality=page.locator('[data-gfx="renderQuality"]')
    assert quality.input_value()=='2','Close review starts with Full reference quality'
    quality.focus();page.keyboard.press('g')
    assert page.locator('#graphicsMenu').is_visible(),'Native Gentle type-ahead closed G'
    assert quality.input_value()=='0','Native G type-ahead did not choose Gentle effects'
    page.keyboard.press('Home')
    assert quality.input_value()=='2','Native Home did not restore Full reference'
    record['quality_typeahead']={'initial':2,'gentle':0,'restored':2}
    # Explicitly exercise essential physical clues with cosmetic life effects off
    # at the 1080 display. Native full-reference resolution/quality stay selected.
    if width==1920:
        page.locator('[data-gfx="forestAtmosphere"]').uncheck()
        page.locator('[data-gfx="forestDetail"]').fill('0')
        page.locator('[data-gfx="forestDetail"]').dispatch_event('input')
    page.locator('[data-profiler="record"]').click()
    page.keyboard.press('Escape')
    record['started_monotonic']=time.monotonic()
    record['inputs'].append('G panel: start owner timing; close panel')
    wait_frames(page,2)
    record['before']=state(page,object_id)
    capture(page,out,label+'-approach',record,object_id)
    key=record['fixture']['movement_key'];target=record['fixture']['target']
    page.keyboard.down(key)
    try:
        page.wait_for_function('p=>Math.hypot(game.x-p[0],game.y-p[1])<=14.5',arg=target,polling=50,timeout=180000)
    finally:page.keyboard.up(key)
    record['inputs'].append('Hold '+key+' for the clear 28px ordinary-input approach')
    assert page.evaluate('game.room.circleClear(game.x,game.y,PLAYER_COLLISION_R)')
    if obj['encounter']['kind']=='selector':
        page.keyboard.press('Space');record['inputs'].append('Space: inspect')
        page.wait_for_selector('#forestEncounterPanel:not(.hidden)')
        initial=state(page,object_id);wait_frames(page,2)
        assert page.evaluate('game.profiler.recordSimulationSeconds')==initial['simulation_seconds'],'Inspection advanced simulation'
        record['bounds']=page.evaluate(BOUNDS)
        assert not any(p['covered'] for p in record['bounds']['points']),'Panel obscured a required physical route anchor'
        capture(page,out,label+'-inspection',record,object_id)
        page.keyboard.press('Tab')
        assert page.evaluate("document.querySelector('#forestEncounterPanel').contains(document.activeElement)"),'Tab escaped inspection'
        page.keyboard.press('Escape')
        assert not page.evaluate('!!game.forestEncounters.active')
        assert not page.evaluate('id=>game.state.isDone(id)',object_id)
        record['inputs'].append('Tab focus loop; Escape cancel without completion')
        page.wait_for_timeout(200);page.keyboard.press('Space');page.keyboard.press('Enter')
        assert not page.evaluate('id=>game.state.isDone(id)',object_id)
        wait_frames(page,2);capture(page,out,label+'-detour',record,object_id)
        record['inputs'].append('Space + Enter: harmless first route, return to movement')
        page.wait_for_timeout(200);page.keyboard.press('Space')
        if object_id=='signal_dish':page.locator('#forestEncounterOptions button').nth(1).click()
        else:page.keyboard.press('ArrowRight')
        wait_frames(page,2);capture(page,out,label+'-selected-route',record,object_id)
        if object_id=='signal_dish':page.locator('#forestEncounterConfirm').click()
        else:page.keyboard.press('Enter')
        record['inputs'].append('Choose restoring route and confirm with '+('mouse' if object_id=='signal_dish' else 'keyboard'))
    else:
        # Pause immediately upon arrival, before any screenshot can consume the
        # short observation. Rendering continues on the normal RAF while paused.
        page.keyboard.press('p');paused=state(page,object_id)
        assert paused['paused'];assert not paused['completed']
        wait_frames(page,2)
        assert state(page,object_id)['visual']['progress']==paused['visual']['progress'],'Paused observation advanced'
        capture(page,out,label+'-paused-observation',record,object_id)
        page.keyboard.press('p')
        record['inputs'].append('P: pause the observation; two real rendered frames; P: continue')
        page.wait_for_function('id=>game.state.isDone(id)',arg=object_id,polling=100,timeout=180000)
    assert page.evaluate('id=>game.state.isDone(id)',object_id)
    wait_frames(page,3);capture(page,out,label+'-restored',record,object_id)
    record['after']=state(page,object_id)
    assert record['after']['errors']==0 and not errors
    page.click('#fxButton')
    with page.expect_download() as download_info:page.locator('[data-profiler="save"]').click()
    download=download_info.value;timing_path=out/(label+'-timing.json');download.save_as(timing_path)
    timing=json.loads(timing_path.read_text())
    assert timing['totalFrames']>0 and timing['totalSimulationSeconds']>0
    assert timing['wallSeconds']>=timing['totalSimulationSeconds']
    assert timing['current']['gpuTiming']['measured'] is False
    assert all(row[timing['fields'].index('simulationSeconds')]<=.05000001 for row in timing['samples'])
    record.update(passed=True,errors=errors,wall_seconds=time.monotonic()-record['started_monotonic'],
                  timing_file=timing_path.name,timing_sha256=hashlib.sha256(timing_path.read_bytes()).hexdigest(),
                  frame_count=timing['totalFrames'],simulation_seconds=timing['totalSimulationSeconds'],
                  timing_summary=timing['summary'],
                  scope='Source-bound software-assisted close usability; real production RAF. Explicit starting-save/pose fixtures. No independent human, GPU completion, display scanout or physical-owner qualification.')
    return record


def contact_sheets(out, records):
    from PIL import Image, ImageDraw
    sheets=[]
    for width,height in [(640,360),(1920,1080)]:
        entries=[]
        for case in records:
            if case['display_css']!=[width,height]:continue
            choices=[c for c in case.get('captures',[]) if any(k in c['name'] for k in ['-inspection','-paused-observation','-restored'])]
            entries.extend(choices)
        if not entries:continue
        sheet=Image.new('RGB',(960,((len(entries)+1)//2)*296),(8,15,22));draw=ImageDraw.Draw(sheet)
        for i,entry in enumerate(entries):
            im=Image.open(out/entry['name']).convert('RGB');im.thumbnail((480,270),Image.Resampling.LANCZOS)
            x=(i%2)*480;y=(i//2)*296;sheet.paste(im,(x,y));draw.text((x+8,y+274),entry['name'],fill=(224,229,218))
        name=f'natural-usability-{width}x{height}-contact.png';sheet.save(out/name,optimize=True);sheets.append(name)
    return sheets


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--chromium');p.add_argument('--displays',default='640x360,1920x1080')
    p.add_argument('--cases',default=','.join(CASES));a=p.parse_args()
    root=a.root.resolve();out=a.out.resolve();out.mkdir(parents=True,exist_ok=True)
    story=json.loads((root/'relay_moth_story.json').read_text())
    spec=importlib.util.spec_from_file_location('campaign',root/'tests/current/living_forest_browser.py')
    campaign=importlib.util.module_from_spec(spec);spec.loader.exec_module(campaign)
    result={'schema':'relay-moth-natural-usability/v1',**source_identity(root),'method':__doc__,'cases':[],'passed':False}
    from playwright.sync_api import sync_playwright
    started=time.monotonic()
    with tempfile.TemporaryDirectory(prefix='usability-runtime-',dir=out.parent) as tmp:
        server=campaign.server_snapshot(root,Path(tmp))
        try:
            with sync_playwright() as pw:
                opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
                if a.chromium:opts['executable_path']=a.chromium
                browser=pw.chromium.launch(**opts);result['browser']=browser.version
                try:
                    for size in a.displays.split(','):
                        display=tuple(int(n) for n in size.split('x'));assert len(display)==2
                        for object_id in a.cases.split(','):
                            room,obj,saved=fixture(story,object_id)
                            page=browser.new_page(viewport={'width':display[0],'height':display[1]},device_scale_factor=1,accept_downloads=True)
                            page.add_init_script('localStorage.setItem("relayMothForestPretty394",'+json.dumps(json.dumps(saved))+');')
                            try:
                                page.goto(f'http://127.0.0.1:{server.server_address[1]}/index.html',wait_until='load',timeout=180000)
                                result['cases'].append(exercise(page,out,story,object_id,display))
                            except BaseException as error:
                                result['failure']={'case':object_id,'display':list(display),'error':repr(error)}
                                try:page.screenshot(path=str(out/f'failure-{size}-{object_id}.png'))
                                except Exception:pass
                                raise
                            finally:
                                page.close();(out/'natural-usability.json').write_text(json.dumps(result,indent=2)+'\n')
                    result['passed']=True
                finally:
                    browser.close()
        finally:
            server.shutdown();server.server_close()
            result['wall_seconds']=time.monotonic()-started
            result['contact_sheets']=contact_sheets(out,result['cases'])
            (out/'natural-usability.json').write_text(json.dumps(result,indent=2)+'\n')
    print('NATURAL USABILITY PASS',len(result['cases']),'labelled close cases',flush=True)


if __name__=='__main__':main()
