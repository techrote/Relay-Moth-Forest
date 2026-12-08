#!/usr/bin/env python3
"""Real-RAF matched-room timing and bounded long-session resource observations.

These are deliberately arranged benchmark scenes, not campaign traversal evidence.
Actual browser update/render scheduling remains enabled. Physical native targets
are exact; the gameplay coordinate model remains 640x360. Software-rendered data
must not be presented as Windows/Firefox/TITAN RTX acceptance.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,math,os,platform,subprocess,time
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
PREPARE=r"""
([w,h])=>{
 document.querySelector('#app').style.padding='0';
 const frame=document.querySelector('#frame');
 Object.assign(frame.style,{width:w+'px',height:h+'px',aspectRatio:'auto',border:'0',boxShadow:'none'});
 game.graphics.maxFPS=60;game.graphics.forestAtmosphere=true;game.graphics.forestDetail=2;
 game.state.completed=new Set(game.storyData.rooms.flatMap(r=>r.objects.map(o=>o.object_id)));
 game.state.shown=new Set(game.storyData.rooms.map(r=>r.key));
 game.state.moths=new Set(game.mothSpecs.keys());
 game.state.robots=new Set(Object.keys(game.robotCatalog));game.rebuildFlock();
 game.followers.sync(game.state,game.x,game.y,game.room,game.art);
 game.keys.clear();game.mousePath=[];game.mouseControl=false;game.mouseTarget=null;
 game.pendingRoomTransition=null;game.paused=false;
 for(const id of ['storyModal','helpModal','graphicsMenu','colourLab','advancedLut','levelMenu'])
  document.getElementById(id)?.classList.add('hidden');
 game.renderer.resizeToDisplaySize(true);game.bgKey='';game.ensureBackground(true);
 return {logical:[640,360],viewport:[innerWidth,innerHeight],native:[game.renderer.nativeW,game.renderer.nativeH],
 graphics:{...game.graphics},followers:game.followers.units.length,collectedMoths:game.flock.m.length,
 driver:(()=>{const g=game.renderer.gl,d=g.getExtension('WEBGL_debug_renderer_info');return{
 version:g.getParameter(g.VERSION),renderer:d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),
 vendor:d?g.getParameter(d.UNMASKED_VENDOR_WEBGL):g.getParameter(g.VENDOR),maxTextureSize:g.getParameter(g.MAX_TEXTURE_SIZE)}})()};
}
"""
INSTALL=r"""
()=>{
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),g=game.renderer.gl;
 const render=game.render,update=game.update,build=StaticPainter.prototype.buildSurface;
 const lifeUpdate=RelayForestLife.System.prototype.update;
 const glMethods=['createTexture','deleteTexture','createBuffer','deleteBuffer'];
 const originals=Object.fromEntries(glMethods.map(k=>[k,{fn:g[k],own:own(g,k)}]));
 const p={running:false,frames:0,updates:0,samples:[],updateSamples:[],lifeSamples:[],last:null,started:0,
  staticBuilds:0,glCounts:{},dropped:{render:0,update:0,ecology:0},entry:null,firstFrameAfterEntry:null,maximumSamples:20000};
 const reset=()=>{p.frames=0;p.updates=0;p.samples=[];p.updateSamples=[];p.lifeSamples=[];p.last=null;p.started=performance.now();p.staticBuilds=0;p.dropped={render:0,update:0,ecology:0};p.glCounts=Object.fromEntries(glMethods.map(k=>[k,0]));};
 game.render=function(...args){
  const start=performance.now();
  try{return render.apply(this,args);}finally{
   const end=performance.now();
   if(p.entry!==null&&p.firstFrameAfterEntry===null)p.firstFrameAfterEntry=end-p.entry;
   if(p.running){p.frames++;if(p.samples.length<p.maximumSamples)p.samples.push({cpu:end-start,gap:p.last===null?null:start-p.last});else p.dropped.render++;p.last=start;}
  }
 };
 game.update=function(...args){const t=performance.now();try{return update.apply(this,args);}finally{if(p.running){p.updates++;if(p.updateSamples.length<p.maximumSamples)p.updateSamples.push(performance.now()-t);else p.dropped.update++;}}};
 RelayForestLife.System.prototype.update=function(...args){const t=performance.now();try{return lifeUpdate.apply(this,args);}finally{if(p.running){if(p.lifeSamples.length<p.maximumSamples)p.lifeSamples.push(performance.now()-t);else p.dropped.ecology++;}}};
 StaticPainter.prototype.buildSurface=function(...args){if(p.running)p.staticBuilds++;return build.apply(this,args);};
 for(const key of glMethods)g[key]=function(...args){if(p.running)p.glCounts[key]++;return originals[key].fn.apply(this,args);};
 const state=()=>({
  room:game.room.key,frames:p.frames,updates:p.updates,elapsedMs:performance.now()-p.started,
  simulationTime:game.forestLife?.time??null,staticBuilds:p.staticBuilds,glCounts:{...p.glCounts},droppedSamples:{...p.dropped},
  retainedProbeSamples:[p.samples.length,p.updateSamples.length,p.lifeSamples.length],
  rendererErrors:game.frameErrorCount||0,presentation:RelayForestPresentation.diagnostics(game.forestLife),
  population:{followers:game.followers.units.length,collectedMoths:game.flock.m.length,
    residents:game.forestLife?.residents.length||0,wildlife:game.forestLife?.wildlife.length||0,moths:game.forestLife?.moths.length||0},
  cache:{tints:game.art.tintCache.size,normalTransforms:game.art.normalTransformCache.size},
  retainedCurrentStatic:!!game.currentStatic,retainedMaterialMaps:!!game.painter.lastMaterialMaps,
  native:[game.renderer.nativeW,game.renderer.nativeH],
  texturesUnchanged:p.textures?['bgTex','bgNormalTex','bgSpecTex','hdTex','normalTex','specTex'].every((k,i)=>game.renderer[k]===p.textures[i]):null
 });
 window.__livingPerf={probe:p,state,
  enter(key){p.running=false;p.entry=performance.now();p.firstFrameAfterEntry=null;const i=game.storyData.rooms.findIndex(r=>r.key===key);if(i<0)throw Error(key);game.enterRoom(i,null);game.dismissStory();game.updateUI();return {room:key,syncMs:performance.now()-p.entry};},
  start(){reset();p.textures=['bgTex','bgNormalTex','bgSpecTex','hdTex','normalTex','specTex'].map(k=>game.renderer[k]);p.running=true;return state();},
  stop(){p.running=false;return {...state(),renderSamples:p.samples,updateSamples:p.updateSamples,lifeSamples:p.lifeSamples};},
  drain(){const out={renderSamples:p.samples,updateSamples:p.updateSamples,lifeSamples:p.lifeSamples};p.samples=[];p.updateSamples=[];p.lifeSamples=[];return out;},
  entry(){return{firstRenderSubmissionMs:p.firstFrameAfterEntry};},
  restore(){p.running=false;game.render=render;game.update=update;StaticPainter.prototype.buildSurface=build;RelayForestLife.System.prototype.update=lifeUpdate;for(const k of glMethods){if(originals[k].own)g[k]=originals[k].fn;else delete g[k];}}
 };
 return state();
}
"""
def digest(path):
 h=hashlib.sha256()
 with path.open('rb')as f:
  for data in iter(lambda:f.read(1024*1024),b''):h.update(data)
 return h.hexdigest()

def stats(samples):
 a=sorted(x for x in samples if x is not None and math.isfinite(x))
 if not a:return None
 def q(f):
  p=(len(a)-1)*f;lo=int(p);hi=min(lo+1,len(a)-1);return a[lo]*(hi-p)+a[hi]*(p-lo) if hi!=lo else a[lo]
 return {'count':len(a),'median':q(.5),'p95':q(.95),'p99':q(.99),'maximum':a[-1],'minimum':a[0]}

def summarize(record):
 return {'frameIntervalMs':stats([x['gap']for x in record['renderSamples']]),
         'renderSubmissionCpuMs':stats([x['cpu']for x in record['renderSamples']]),
         'gameUpdateCpuMs':stats(record['updateSamples']),'ecologyUpdateCpuMs':stats(record['lifeSamples'])}

def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
 p.add_argument('--chromium',help='Executable override; otherwise use /tmp/chromium when present or Playwright installed Chromium');p.add_argument('--angle',default='swiftshader')
 p.add_argument('--frames',type=int,default=120);p.add_argument('--soak-seconds',type=int,default=300)
 p.add_argument('--native',nargs='+',default=['640x360','1920x1080']);p.add_argument('--rooms',nargs='+',default=['quiet_nest','copperwater_mills','forest_heart'])
 a=p.parse_args();root=a.root.resolve();native=[tuple(map(int,x.lower().split('x')))for x in a.native]
 if a.frames<30 or a.soak_seconds<0:raise SystemExit('At least30 frames; nonnegative soak duration required')
 spec=importlib.util.spec_from_file_location('accepted_perf',root/'tests/current/state_change_performance_415.py')
 perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
 report={'schema':'relay-moth-real-raf-profile/v1','status':'running','started_unix':time.time(),
  'method':__doc__,'viewport':[1920,1080],'device_scale_factor':1,'logical':[640,360],
  'layout_override':'Benchmark removes the decorative frame border/padding and chooses an exact physical canvas size within a1920x1080 viewport.',
  'scene_fixture':'All story objects completed, all recruitable companions and collectible moths loaded via production rebuildFlock/enterRoom. Not a traversal.',
  'timing_boundary':'Actual animation-frame/render-loop intervals and CPU submission durations. No synthetic RAF, simulated timestep override, or GPU completion claim.',
  'instrumentation':'Soak arrays are drained every10s into the journal; browser counters remain cumulative and all drained samples contribute to summaries. Hard20000-sample safety caps report any drops.',
  'capture_boundary':'Full viewport screenshots and the final six-frame motion sequence are taken only after stop(); capture work is excluded from all measured spans.',
  'sources':{},'runs':[], 'harness_sha256':digest(Path(__file__).resolve()),
  'host':{'platform':platform.platform(),'python':platform.python_version(),'cpu_count':os.cpu_count(),
  'github_run_id':os.environ.get('GITHUB_RUN_ID'),'github_sha':os.environ.get('GITHUB_SHA')}}
 for f in list(root.glob('*.js'))+list(root.glob('*.json'))+[root/'style.css',root/'index.html']+sorted((root/'assets').glob('forest_*.png')):
  report['sources'][str(f.relative_to(root))]=digest(f)
 try:
  report['source_commit']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
  report['source_dirty']=bool(subprocess.check_output(['git','status','--porcelain'],cwd=root))
 except (OSError,subprocess.CalledProcessError):report['source_commit']=None
 a.out.parent.mkdir(parents=True,exist_ok=True)
 def journal():
  temporary=a.out.with_suffix('.writing.json');temporary.write_text(json.dumps(report,indent=2)+'\n');temporary.replace(a.out)
 journal()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   for w,h in native:
    launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+a.angle,'--enable-unsafe-swiftshader']}
    executable=a.chromium or ('/tmp/chromium' if Path('/tmp/chromium').is_file() else None)
    if executable:launch['executable_path']=executable
    browser=pw.chromium.launch(**launch)
    try:
     context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1)
     page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(240000)
     page.goto(base+'/index.html',wait_until='load',timeout=120000)
     page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=120000)
     env=page.evaluate(PREPARE,[w,h]);env['browserVersion']=browser.version;assert env['native']==[w,h],env
     page.evaluate(INSTALL);cdp=context.new_cdp_session(page);cdp.send('Performance.enable')
     def memory():
      values={v['name']:v['value']for v in cdp.send('Performance.getMetrics')['metrics']}
      return {k:values.get(k)for k in ['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents','Frames','TaskDuration','ScriptDuration']}
     run={'environment':env,'cases':[]};report['runs'].append(run);journal()
     for key in a.rooms:
      entry=page.evaluate('(key)=>__livingPerf.enter(key)',key)
      page.wait_for_function('__livingPerf.probe.firstFrameAfterEntry!==null',polling=100)
      page.wait_for_timeout(2000)
      case={'room':key,'entry':{**entry,**page.evaluate('__livingPerf.entry()')},'beforeMemory':memory(),'before':page.evaluate('__livingPerf.start()')}
      run['cases'].append(case);journal()
      page.wait_for_function('(n)=>__livingPerf.probe.frames>=n',arg=a.frames,polling=100,timeout=360000)
      case['record']=page.evaluate('__livingPerf.stop()');case['afterMemory']=memory();case['summary']=summarize(case['record'])
      assert case['record']['room']==key,'spontaneous transition during fixture'
      assert case['record']['staticBuilds']==0,'ordinary live activity rebaked static textures'
      assert case['record']['glCounts']['createTexture']==0,'steady-state texture allocation'
      assert case['record']['texturesUnchanged']and not case['record']['retainedCurrentStatic']and not case['record']['retainedMaterialMaps']
      assert case['record']['rendererErrors']==0 and not errors,errors
      assert not any(case['record']['droppedSamples'].values())
      filename=f'profile-{w}x{h}-{key}.png';before_capture=page.evaluate('game.forestLife.time')
      page.screenshot(path=str(a.out.parent/filename),timeout=60000)
      case['capture']={'file':filename,'sha256':digest(a.out.parent/filename),'excluded_from_timing':True,'simulationTimeRange':[before_capture,page.evaluate('game.forestLife.time')]}
      print(json.dumps({'native':[w,h],'room':key,'frames':case['record']['frames'],'summary':case['summary']}),flush=True);journal()
     if a.soak_seconds and (w,h)==native[-1]:
      target='forest_heart'if any(r=='forest_heart'for r in a.rooms)else a.rooms[-1]
      entry=page.evaluate('(key)=>__livingPerf.enter(key)',target);page.wait_for_timeout(2000)
      soak={'room':target,'requestedWallSeconds':a.soak_seconds,'entry':entry,'beforeMemory':memory(),'before':page.evaluate('__livingPerf.start()'),'windows':[]}
      run['soak']=soak;journal();started=time.monotonic()
      while time.monotonic()-started<a.soak_seconds:
       page.wait_for_timeout(min(10000,max(1,(a.soak_seconds-(time.monotonic()-started))*1000)))
       row={'wallSeconds':time.monotonic()-started,'memory':memory(),'state':page.evaluate('__livingPerf.state()'),'samples':page.evaluate('__livingPerf.drain()')}
       row['summary']=summarize(row['samples'])
       soak['windows'].append(row);journal()
       assert row['state']['room']==target and row['state']['rendererErrors']==0
       assert row['state']['staticBuilds']==0 and row['state']['glCounts']['createTexture']==0
       print(json.dumps({'soak':round(row['wallSeconds'],1),'frames':row['state']['frames'],'heapBytes':row['memory']['JSHeapUsedSize']}),flush=True)
      soak['record']=page.evaluate('__livingPerf.stop()');soak['afterMemory']=memory()
      combined={k:[v for window in soak['windows'] for v in window['samples'][k]]+soak['record'][k] for k in ['renderSamples','updateSamples','lifeSamples']}
      soak['summary']=summarize(combined);del combined
      assert soak['record']['texturesUnchanged']and not errors;assert soak['record']['frames']>0
      assert not any(soak['record']['droppedSamples'].values());journal()
      soak['motion_sequence']=[]
      for frame_index in range(6):
       marker=page.evaluate('game.lastPresented');page.wait_for_function('(t)=>game.lastPresented>t+350',arg=marker,polling=100)
       filename=f'profile-{w}x{h}-{target}-motion-{frame_index+1:02d}.png';before_capture=page.evaluate('game.forestLife.time')
       page.screenshot(path=str(a.out.parent/filename),timeout=60000)
       soak['motion_sequence'].append({'file':filename,'sha256':digest(a.out.parent/filename),'excluded_from_timing':True,'simulationTimeRange':[before_capture,page.evaluate('game.forestLife.time')]});journal()
     page.evaluate('__livingPerf.restore()')
    finally:browser.close()
   report['status']='passed'
 except BaseException as error:
  report['status']='failed';report['error']=repr(error);journal();raise
 finally:
  report['finished_unix']=time.time();journal()
 print(json.dumps({'status':report['status'],'out':str(a.out)}))

if __name__=='__main__':main()

