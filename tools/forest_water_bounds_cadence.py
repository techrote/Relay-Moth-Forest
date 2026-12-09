#!/usr/bin/env python3
"""Natural-RAF isolated water bounds comparison at unchanged Full/native quality.

Original and actual production bbox draws use the original water shader.
Only the water draw reference flag changes; all other production work stays
optimized and identical. Production CPU coverage is maintained by real source
updates, with no diagnostic field readback. No readback, finish, timer
query or scheduler replacement occurs inside natural measured spans. These are
completed-room renderer fixtures, not an ordinary-input campaign playthrough.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,math,os,platform,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PROFILES={
 "water-original":{"renderQuality":2,"resolutionScale":1,"referenceRendering":False,"waterMode":"original"},
 "water-bounds":{"renderQuality":2,"resolutionScale":1,"referenceRendering":False,"waterMode":"bounds"},
}
def digest(path):
 h=hashlib.sha256()
 with path.open('rb')as f:
  for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
 return h.hexdigest()
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);out=importlib.util.module_from_spec(spec);spec.loader.exec_module(out);return out
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
 p.add_argument('--chromium');p.add_argument('--angle',default='swiftshader');p.add_argument('--frames',type=int,default=40);p.add_argument('--rounds',type=int,default=2)
 p.add_argument('--soak-seconds',type=int,default=0);p.add_argument('--rooms',nargs='+',default=['quiet_nest','copperwater_mills','forest_heart']);a=p.parse_args()
 if a.frames<30 or a.rounds<1 or a.soak_seconds!=0:raise SystemExit('frames >=30, rounds >=1, soak=0 for this isolated probe')
 root=a.root.resolve();a.out.parent.mkdir(parents=True,exist_ok=True);base=module('frame_profile',root/'tools/living_forest_performance.py');perf=module('event_profile',root/'tests/current/state_change_performance_415.py')
 files=list(root.glob('*.js'))+list(root.glob('*.json'))+[root/'index.html',root/'style.css']+list((root/'assets').glob('*.png'))
 report={'schema':'relay-moth-production-water-cadence/v1','status':'running','method':__doc__,'started_unix':time.time(),
  'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
  'source_dirty':bool(subprocess.check_output(['git','status','--porcelain'],cwd=root)),
  'sources':{str(f.relative_to(root)):digest(f)for f in files},'harness_sha256':digest(Path(__file__).resolve()),
  'host':{'platform':platform.platform(),'cpu_count':os.cpu_count(),'github_run_id':os.environ.get('GITHUB_RUN_ID')},
  'viewport':[1920,1080],'logical':[640,360],'profiles':PROFILES,'rounds':a.rounds,
  'fixture':'Explicit all-completed-game state with endings acknowledged before room entry; no ordinary campaign traversal claim. Every measured span requires active nonmodal simulation.',
  'timing':'Natural production render-entry intervals; CPU submission durations do not measure GPU completion or display scanout.',
  'success_meaning':'Runtime/resource assertions passed for the recorded natural workload; does not qualify a physical hardware FPS goal.',
  'cases':[]}
 def journal():
  temporary=a.out.with_suffix('.writing.json');temporary.write_text(json.dumps(report,indent=2)+'\n');temporary.replace(a.out)
 journal()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as url,sync_playwright()as pw:
   launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+a.angle,'--enable-unsafe-swiftshader']}
   if a.chromium:launch['executable_path']=a.chromium
   browser=pw.chromium.launch(**launch)
   try:
    context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(240000)
    page.goto(url+'/index.html',wait_until='load',timeout=120000);page.wait_for_function("document.body.dataset.ready==='1'",timeout=120000)
    page.evaluate("()=>{if(typeof game.renderer.configureQuality!=='function')throw Error('profile runtime absent');game.renderer.profileWorkEnabled=false;}")
    # The explicitly completed renderer fixture must not depend on which room is first.
    report['acknowledged_endings']=page.evaluate("()=>{const ids=[game.storyData.campaign?.completion_object,...game.storyData.rooms.flatMap(r=>r.objects.filter(o=>o.kind==='dawn').map(o=>o.object_id))].filter(Boolean);for(const id of ids)game.state.endings?.add(id);return ids;}")
    report['initial_environment']=page.evaluate(base.PREPARE,[1920,1080]);report['browser_version']=browser.version
    def activity():
     return page.evaluate("()=>({modal:game.isModal(),paused:!!game.paused,encounter:!!game.forestEncounters?.active})")
    page.evaluate(base.INSTALL);water=module('water_probe',Path(__file__).with_name('forest_water_bounds_browser.py'));page.evaluate(water.CONTROL);cdp=context.new_cdp_session(page);cdp.send('Performance.enable')
    def memory():
     data={x['name']:x['value']for x in cdp.send('Performance.getMetrics')['metrics']}
     return {k:data.get(k)for k in ['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents','Frames','TaskDuration','ScriptDuration']}
    def configure(name):
     page.locator('#fxButton').click()
     page.locator('[data-gfx=referenceRendering]').set_checked(PROFILES[name]['referenceRendering'])
     page.keyboard.press('Escape')
     actual=page.evaluate("()=>({graphics:{...game.graphics},targets:game.renderer.diagnostics()})")
     assert actual['graphics']['referenceRendering']==PROFILES[name]['referenceRendering']
     assert actual['graphics']['renderQuality']==2 and actual['graphics']['resolutionScale']==1,actual
     return actual
    def check(record,key):
     assert record['room']==key and record['rendererErrors']==0,(key,record)
     assert record['staticBuilds']==0 and all(v==0 for v in record['glCounts'].values()),record
     assert record['texturesUnchanged']and not record['retainedCurrentStatic']and not record['retainedMaterialMaps']
     assert not any(record['droppedSamples'].values())and not errors,errors
    for round_index in range(a.rounds):
     names=list(PROFILES)
     if round_index%2:names.reverse()
     for name in names:
      config=configure(name)
      expected=[math.floor(1920*PROFILES[name]['resolutionScale']),math.floor(1080*PROFILES[name]['resolutionScale'])]
      assert config['targets']['native']==expected,(name,config)
      for key in a.rooms:
       page.evaluate("__waterWork.select('original')")
       entry=page.evaluate('(key)=>__livingPerf.enter(key)',key);page.wait_for_function('__livingPerf.probe.firstFrameAfterEntry!==null',polling=100)
       water_plan=page.evaluate('__waterWork.prepare()');page.evaluate('(mode)=>__waterWork.select(mode)',PROFILES[name]['waterMode'])
       # Natural warm-up uses the same untouched scheduler and is separate from timing.
       page.evaluate('__livingPerf.start()');page.wait_for_function('__livingPerf.probe.frames>=12&&__livingPerf.state().elapsedMs>=8000',polling=100,timeout=180000);warm=page.evaluate('__livingPerf.stop()')
       activity_before=activity();assert not any(activity_before.values()),(key,activity_before)
       before=page.evaluate('__livingPerf.start()');case={'round':round_index+1,'profile':name,'room':key,'configuration':config,'waterPlan':water_plan,'warmup':{'frames':warm['frames'],'elapsedMs':warm['elapsedMs']},'entry':{**entry,**page.evaluate('__livingPerf.entry()')},'before':before,'beforeMemory':memory(),'activityBefore':activity_before}
       report['cases'].append(case);journal();page.wait_for_function('(n)=>__livingPerf.probe.frames>=n',arg=a.frames,polling=100,timeout=240000)
       record=page.evaluate('__livingPerf.stop()');case['record']=record;case['afterMemory']=memory();case['summary']=base.summarize(record)
       case['simulationAdvancedSeconds']=record['simulationTime']-before['simulationTime'];case['elapsedWallSeconds']=record['elapsedMs']/1000
       case['activityAfter']=activity();assert not any(case['activityAfter'].values()),(key,case['activityAfter'])
       assert case['simulationAdvancedSeconds']>0,(key,case['simulationAdvancedSeconds'])
       check(record,key);journal()
       print(json.dumps({'round':round_index+1,'profile':name,'room':key,'native':record['native'],'summary':case['summary'],'wallSeconds':case['elapsedWallSeconds'],'simulationSeconds':case['simulationAdvancedSeconds']}),flush=True)
       if round_index==0 and key=='forest_heart':
        path=a.out.parent/('work-'+name+'-heart.png');page.screenshot(path=str(path),timeout=60000);case['capture']={'file':path.name,'sha256':digest(path),'excluded_from_measured_span':True};journal()
    report['waterHooksRestored']=page.evaluate('__waterWork.restore()');assert report['waterHooksRestored'];page.evaluate('__livingPerf.restore()');report['errors']=errors;assert not errors;report['status']='passed'
   finally:browser.close()
 except BaseException as error:report['status']='failed';report['error']=repr(error);raise
 finally:report['finished_unix']=time.time();journal()
if __name__=='__main__':main()
