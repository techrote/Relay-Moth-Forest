#!/usr/bin/env python3
"""PERF-005 separate bounded native-floor snapshot experiment.

One current floor ImageData entry may remove repeated original Canvas primitives
only when native dimensions, microtiles, room seed, every cell classification
and all six relevant palette tables match exactly. Cold builds use the unchanged
original primitives and 19 in-bounds row synchronizations, then account for an
additional full native readback. Warm builds retain the 19 in-bounds reads, all
static overlays, material construction, all uploads, GL validation and cleanup.
The extra RGBA cache cap is four times native pixel count (max33,177,600 bytes).
This is a separately named memory/work contract, not an admitted production path.
Independent frozen selected-policy color/normal/specular oracles stay unchanged.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,sys,time
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
VARIANTS=("original_primitives","native_floor_snapshot")
CASES=("editor-water","editor-path","control-full-static")
INSTALL=r"""
variant => {
 const own=(a,k)=>Object.prototype.hasOwnProperty.call(a,k),originalBuild=StaticPainter.prototype.buildSurface,originalRelease=releaseCanvasBacking;
 const gl=game.renderer.gl,originalError=gl.getError,hadError=own(gl,'getError');
 let counters=null,installed=false,cache=null,totalHits=0,totalMisses=0,totalEvictions=0;
 const state={
  key(painter,room,w,h){
   if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>8294400){cache=null;return null;}
   const cells=[];
   for(let ty=0;ty<GRID_H;ty++)for(let tx=0;tx<GRID_W;tx++){const k=tx+','+ty,bridgeCell=room.bridgeCells.has(k);cells.push(room.border.has(k)||room.walls.has(k)?'b':room.water.has(k)&&(bridgeCell||!room.bridgeOpen(k))?'w':room.paths.has(k)||(!bridgeCell&&room.bridgeOpen(k))?'p':'g');}
   const colors=['sky','ground','path','water','far_forest','tree_lights'].map(e=>Array.from({length:256},(_,i)=>painter.col(e,i)));
   const key=JSON.stringify([w,h,room.index,Room.normalizeFloorMicrotile(room.floorMicrotile),cells.join(''),colors]);
   if(cache&&cache.key!==key){cache=null;totalEvictions++;counters.evictions++;}
   return key;
  },
  restore(ctx,key){if(!key||cache?.key!==key)return false;ctx.putImageData(cache.pixels,0,0);counters.cacheHits++;totalHits++;counters.restoredBytes+=cache.pixels.data.byteLength;return true;},
  capture(ctx,key,w,h){if(!key)return;const pixels=perfMeasure('diagnostic.floor-snapshot.capture',()=>ctx.getImageData(0,0,w,h));if(pixels.data.byteLength>w*h*4||pixels.data.byteLength>33177600)throw Error('floor snapshot memory cap');cache={key,pixels};counters.cacheMisses++;totalMisses++;counters.captureReadbackPixels+=w*h;counters.capturedBytes+=pixels.data.byteLength;}
 };
 window.__nativeFloorSnapshotExperiment=state;
 let source=originalBuild.toString();
 const open="perfMeasure(phase+'.floor',()=>{",afterSky="ctx.fillRect(0,0,W,PLAY_H);",close="\n      });\n      // Static overlays";
 if(!source.includes(open)||!source.includes(afterSky)||!source.includes(close))throw Error('authenticated floor boundary changed');
 source=source.replace(open,open+"\n        const snapshotKey=!region?window.__nativeFloorSnapshotExperiment.key(this,room,renderW,renderH):null;")
 .replace(afterSky,afterSky+`
        if(snapshotKey&&window.__nativeFloorSnapshotExperiment.restore(ctx,snapshotKey)){
          for(let ty=r.ty0;ty<r.ty1;ty++)if(r.tx0<r.tx1)perfMeasure(phase+'.color-sync',()=>{sync.attempts++;const start=performance.now();try{ctx.getImageData(0,0,1,1);sync.reads++;sync.pixels++;}finally{sync.ms+=performance.now()-start;}});
          return;
        }`)
 .replace(close,"\n        if(snapshotKey)window.__nativeFloorSnapshotExperiment.capture(ctx,snapshotKey,renderW,renderH);"+close);
 const snapshotBuild=(0,eval)('('+source.replace(/^buildSurface/,'function')+')');
 const begin=()=>{
  if(installed)throw Error('nested diagnostic hook');
  counters={builds:0,floorTiles:0,cacheHits:0,cacheMisses:0,evictions:0,captureReadbackPixels:0,capturedBytes:0,restoredBytes:0,cacheBytesBefore:cache?.pixels.data.byteLength||0};
  StaticPainter.prototype.buildSurface=function(...args){
   counters.builds++;const previous=this.baseTile,had=own(this,'baseTile');this.baseTile=function(...args){counters.floorTiles++;return previous.apply(this,args);};
   try{return (variant==='native_floor_snapshot'?snapshotBuild:originalBuild).apply(this,args);}
   catch(error){cache=null;throw error;}
   finally{if(had)this.baseTile=previous;else delete this.baseTile;}
  };
  gl.getError=function(...args){return perfMeasure('diagnostic.validation.getError',()=>originalError.apply(this,args));};
  releaseCanvasBacking=function(canvas){return perfMeasure('diagnostic.canvas.cleanup',()=>originalRelease(canvas));};installed=true;
 };
 const end=()=>{
  StaticPainter.prototype.buildSurface=originalBuild;if(hadError)gl.getError=originalError;else delete gl.getError;releaseCanvasBacking=originalRelease;installed=false;
  if(StaticPainter.prototype.buildSurface!==originalBuild||releaseCanvasBacking!==originalRelease||gl.getError!==originalError)throw Error('diagnostic hook restoration failed');
  return {...counters,cacheBytesAfter:cache?.pixels.data.byteLength||0,totalHits,totalMisses,totalEvictions,hooksRestored:true};
 };
 window.__floorDiagnostic={begin,end,clear(){cache=null;return{cacheBytes:0,totalHits,totalMisses,totalEvictions};},restored:()=>!installed&&StaticPainter.prototype.buildSurface===originalBuild&&releaseCanvasBacking===originalRelease&&gl.getError===originalError};
}
"""
PARITY=r"""
label => {
 relayMothPerf.enable(false);
 if(!__floorDiagnostic.restored())throw Error('reference would be instrumented');
 const native=[game.renderer.nativeW,game.renderer.nativeH];
 const outputs=(game.staticRefreshStats?.regions||[]).map(r=>({channel:'color',x:r.x,y:native[1]-r.y-r.height,width:r.width,height:r.height}));
 try{return {native,maps:auditStaticTerrain.parity(label,window.__floorBefore,outputs,window.__floorSnapshot),unmodifiedReference:true};}
 finally{window.__floorBefore=null;window.__floorSnapshot=null;}
}
"""
ENV=r"""()=>({
 browser:navigator.userAgent,viewport:[innerWidth,innerHeight],native:[game.renderer.nativeW,game.renderer.nativeH],
 requestedNative:[game.renderer.requestedNativeW,game.renderer.requestedNativeH],graphics:{...game.graphics},
 policy:StaticPainter.COLOR_POLICY,driver:(()=>{const g=game.renderer.gl,d=g.getExtension('WEBGL_debug_renderer_info');return{version:g.getParameter(g.VERSION),renderer:d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)}})()
})"""

def sha(path):
 h=hashlib.sha256()
 with path.open('rb')as f:
  for part in iter(lambda:f.read(1024*1024),b''):h.update(part)
 return h.hexdigest()

def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
 p.add_argument('--chromium',help='Executable override; otherwise /tmp/chromium or installed Playwright Chromium');p.add_argument('--angle',default='swiftshader')
 p.add_argument('--samples',type=int,default=4);p.add_argument('--cases',nargs='+',choices=CASES,default=list(CASES));p.add_argument('--cpu-throttle',type=float,nargs='+',default=[1,4])
 p.add_argument('--width',type=int,default=640);p.add_argument('--height',type=int,default=360)
 a=p.parse_args();root=a.root.resolve()
 if a.samples<1 or min(a.cpu_throttle)<1:raise SystemExit('samples >=1 and CPU rate >=1 required')
 spec=importlib.util.spec_from_file_location('accepted_perf',root/'tests/current/state_change_performance_415.py')
 perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
 scenario=perf.SCENARIO_JS
 needle="const token=relayMothPerf.begin(label,meta);"
 replacement="""window.__floorBefore=label==='control-full-static'?null:auditStaticTerrain.capture();
    window.__floorSnapshot=game.staticTerrainSnapshot;
    window.__floorDiagnostic.begin();
    const token=relayMothPerf.begin(label,meta);"""
 assert needle in scenario;scenario=scenario.replace(needle,replacement)
 needle="try{fn()}finally{relayMothPerf.end(token)}\n    return finish();"
 replacement="""try{fn()}finally{relayMothPerf.end(token);window.__floorCounts=window.__floorDiagnostic.end();}
    const record=await finish();return {...record,floorDiagnostic:window.__floorCounts};"""
 assert needle in scenario;scenario=scenario.replace(needle,replacement)
 result={'schema':'relay-moth-perf-005-native-floor-snapshot-experiment/v1','status':'running',
 'note':__doc__,
 'started_unix':time.time(),'samples_per_case':a.samples,'native_requested':[a.width,a.height],
 'source_sha256':{str(f.relative_to(root)):sha(f) for f in [root/'game.js',root/'forest_presentation.js',
 root/'hd_remake_atlas.json',root/'relay_moth_maps.json',root/'relay_moth_story.json',
 root/'tests/current/state_change_performance_415.py',root/'tests/current/static_terrain_browser_415.js'] if f.exists()},'runs':[]}
 try:
  result['source_commit']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
  result['source_dirty']=bool(subprocess.check_output(['git','status','--porcelain'],cwd=root))
 except (OSError,subprocess.CalledProcessError):result['source_commit']=None
 a.out.parent.mkdir(parents=True,exist_ok=True)
 def journal():a.out.write_text(json.dumps(result,indent=2)+'\n')
 journal()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   for rate_index,rate in enumerate(a.cpu_throttle):
    variants=VARIANTS if rate_index%2==0 else tuple(reversed(VARIANTS))
    for variant in variants:
     for case in a.cases:
      run={'cpu_throttle':rate,'variant':variant,'scenario':case,'records':[],'status':'running'}
      result['runs'].append(run);journal()
      # A separate browser process releases previous contexts/textures before
      # the next case, bounding diagnostic accumulation on software backends.
      launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+a.angle,'--enable-unsafe-swiftshader']}
      executable=a.chromium or ('/tmp/chromium' if Path('/tmp/chromium').is_file() else None)
      if executable:launch['executable_path']=executable
      browser=pw.chromium.launch(**launch)
      try:
       context=browser.new_context(viewport={'width':max(960,a.width+2),'height':max(640,a.height+100)},device_scale_factor=1)
       page=context.new_page();page.set_default_timeout(120000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
       page.goto(base+'/index.html',wait_until='load',timeout=120000)
       page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=120000)
       page.evaluate("""([w,h])=>{game.renderer.c.getBoundingClientRect=()=>({x:0,y:0,left:0,top:0,width:w,height:h,right:w,bottom:h});game.renderer.resizeToDisplaySize(true);game.bgKey='';game.ensureBackground(true);window.__perfBaselineMaps=structuredClone(game.maps);}""",[a.width,a.height])
       page.add_script_tag(content=(root/'tests/current/static_terrain_browser_415.js').read_text())
       page.evaluate(INSTALL,variant)
       cdp=context.new_cdp_session(page);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate})
       run['environment']=page.evaluate(ENV);run['browser_version']=browser.version
       assert run['environment']['native']==[a.width,a.height],run['environment']
       assert run['environment']['policy']=='canvas2d-row-sync-v1';journal()
       for sample in range(a.samples):
        entry={'sample':sample+1,'status':'measuring'};run['records'].append(entry);journal()
        record=page.evaluate(scenario,case);entry.update(status='awaiting_parity',record=record);journal()
        assert record['floorDiagnostic']['hooksRestored']
        cache=record['floorDiagnostic'];assert cache['cacheBytesAfter']<=a.width*a.height*4<=33177600,cache
        if variant=='native_floor_snapshot' and case=='control-full-static':
         assert cache['cacheHits']+cache['cacheMisses']==1,cache
         assert cache['floorTiles']==(0 if cache['cacheHits'] else 760),cache
         assert cache['captureReadbackPixels']==(a.width*a.height if cache['cacheMisses'] else 0),cache
        entry['record']['staticParity']=page.evaluate(PARITY,f'{variant} {case} {rate}x #{sample+1}')
        if case=='control-full-static':perf.validate_full_static_control(entry['record'],[a.width,a.height],True)
        else:
         stats=record['staticDiagnostics'];assert stats['mode']=='patch'
         assert stats['colorPolicy']=='canvas2d-row-sync-v1' and stats['retainedScratchPixels']==0
         assert record['phaseCalls'].get('static.build',0)==0
         assert stats['colorSyncAttempts']==stats['colorSyncReads']==stats['colorSyncPixels']==stats['readbackPixels']>0
        assert not errors,errors
        entry['status']='passed';journal()
        print(f"{variant} {case} {rate:g}x #{sample+1}: {record['syncMs']:.2f}ms; cache={record['floorDiagnostic']}; exact reference passed",flush=True)
        # Explicit collection is outside the measured event and oracle and is
        # identical in both variants. It is not a runtime optimization.
        cdp.send('HeapProfiler.collectGarbage')
       run['summary']=perf.summarize([x['record']for x in run['records']]);run['cacheRelease']=page.evaluate('__floorDiagnostic.clear()');assert run['cacheRelease']['cacheBytes']==0;run['status']='passed';journal()
      finally:browser.close()
   result['status']='passed'
 except BaseException as error:
  result['status']='failed';result['error']=repr(error);journal();raise
 finally:
  result['finished_unix']=time.time();journal()
 print(json.dumps({'status':result['status'],'out':str(a.out),'cases':len(result['runs'])}))

if __name__=='__main__':main()

