#!/usr/bin/env python3
"""Bounded PERF-005 palette-lookup diagnostic, never a production policy switch.

Pairs the original StaticPainter.col lookup with a build-scoped semantic palette
cache. Canvas primitives, row synchronization, material generation and uploads
are unchanged. Every sample is checked by the independent frozen full reference
after all temporary hooks have been removed. A crash leaves a partial journal.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,sys,time
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
VARIANTS=("original_lookup","per_build_palette_cache")
CASES=("editor-water","editor-path","control-full-static")
INSTALL=r"""
variant => {
 const own=(a,k)=>Object.prototype.hasOwnProperty.call(a,k);
 const originalBuild=StaticPainter.prototype.buildSurface, originalRelease=releaseCanvasBacking;
 const gl=game.renderer.gl,originalError=gl.getError,hadError=own(gl,'getError');
 let counters=null,installed=false;
 const begin=()=>{
  if(installed)throw Error('nested diagnostic hook');
  counters={builds:0,colourCalls:0,paletteLookups:0,cacheHits:0,maximumPalettes:0,overflow:0};
  StaticPainter.prototype.buildSurface=function(...args){
   counters.builds++;
   const old=this.col,had=own(this,'col'),palettes=Object.create(null);let entries=0;
   this.col=function(element,index){
    counters.colourCalls++;
    if(variant==='original_lookup'){counters.paletteLookups++;return old.call(this,element,index);}
    let palette=palettes[element];
    if(!palette){
     if(entries>=64){counters.overflow++;counters.paletteLookups++;return old.call(this,element,index);}
     palette=this.luts.lut(element);palettes[element]=palette;entries++;
     counters.paletteLookups++;counters.maximumPalettes=Math.max(counters.maximumPalettes,entries);
    }else counters.cacheHits++;
    return palette[((index%256)+256)%256];
   };
   try{return originalBuild.apply(this,args);}finally{if(had)this.col=old;else delete this.col;}
  };
  gl.getError=function(...args){return perfMeasure('diagnostic.validation.getError',()=>originalError.apply(this,args));};
  releaseCanvasBacking=function(canvas){return perfMeasure('diagnostic.canvas.cleanup',()=>originalRelease(canvas));};
  installed=true;
 };
 const end=()=>{
  StaticPainter.prototype.buildSurface=originalBuild;
  if(hadError)gl.getError=originalError;else delete gl.getError;
  releaseCanvasBacking=originalRelease;installed=false;
  if(StaticPainter.prototype.buildSurface!==originalBuild||releaseCanvasBacking!==originalRelease||gl.getError!==originalError)throw Error('diagnostic hook restoration failed');
  return {...counters,hooksRestored:true};
 };
 window.__lookupDiagnostic={begin,end,restored:()=>!installed&&StaticPainter.prototype.buildSurface===originalBuild&&releaseCanvasBacking===originalRelease&&gl.getError===originalError};
}
"""
PARITY=r"""
label => {
 relayMothPerf.enable(false);
 if(!__lookupDiagnostic.restored())throw Error('reference would be instrumented');
 const native=[game.renderer.nativeW,game.renderer.nativeH];
 const outputs=(game.staticRefreshStats?.regions||[]).map(r=>({channel:'color',x:r.x,y:native[1]-r.y-r.height,width:r.width,height:r.height}));
 try{return {native,maps:auditStaticTerrain.parity(label,window.__lookupBefore,outputs,window.__lookupSnapshot),unmodifiedReference:true};}
 finally{window.__lookupBefore=null;window.__lookupSnapshot=null;}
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
 p.add_argument('--samples',type=int,default=3);p.add_argument('--cpu-throttle',type=float,nargs='+',default=[1,4])
 p.add_argument('--width',type=int,default=640);p.add_argument('--height',type=int,default=360)
 a=p.parse_args();root=a.root.resolve()
 if a.samples<1 or min(a.cpu_throttle)<1:raise SystemExit('samples >=1 and CPU rate >=1 required')
 spec=importlib.util.spec_from_file_location('accepted_perf',root/'tests/current/state_change_performance_415.py')
 perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
 scenario=perf.SCENARIO_JS
 needle="const token=relayMothPerf.begin(label,meta);"
 replacement="""window.__lookupBefore=label==='control-full-static'?null:auditStaticTerrain.capture();
    window.__lookupSnapshot=game.staticTerrainSnapshot;
    window.__lookupDiagnostic.begin();
    const token=relayMothPerf.begin(label,meta);"""
 assert needle in scenario;scenario=scenario.replace(needle,replacement)
 needle="try{fn()}finally{relayMothPerf.end(token)}\n    return finish();"
 replacement="""try{fn()}finally{relayMothPerf.end(token);window.__lookupCounts=window.__lookupDiagnostic.end();}
    const record=await finish();return {...record,lookupDiagnostic:window.__lookupCounts};"""
 assert needle in scenario;scenario=scenario.replace(needle,replacement)
 result={'schema':'relay-moth-perf-005-lookup-diagnostic/v1','status':'running',
 'note':'Hosted diagnostic only. Instrumentation is matched across variants. No production optimization or physical GPU qualification.',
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
     for case in CASES:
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
        assert record['lookupDiagnostic']['hooksRestored']
        entry['record']['staticParity']=page.evaluate(PARITY,f'{variant} {case} {rate}x #{sample+1}')
        if case=='control-full-static':perf.validate_full_static_control(entry['record'],[a.width,a.height],True)
        else:
         stats=record['staticDiagnostics'];assert stats['mode']=='patch'
         assert stats['colorPolicy']=='canvas2d-row-sync-v1' and stats['retainedScratchPixels']==0
         assert record['phaseCalls'].get('static.build',0)==0
         assert stats['colorSyncAttempts']==stats['colorSyncReads']==stats['colorSyncPixels']==stats['readbackPixels']>0
        assert not errors,errors
        entry['status']='passed';journal()
        print(f"{variant} {case} {rate:g}x #{sample+1}: {record['syncMs']:.2f}ms; exact reference passed",flush=True)
        # Explicit collection is outside the measured event and oracle and is
        # identical in both variants. It is not a runtime optimization.
        cdp.send('HeapProfiler.collectGarbage')
       run['summary']=perf.summarize([x['record']for x in run['records']]);run['status']='passed';journal()
      finally:browser.close()
   result['status']='passed'
 except BaseException as error:
  result['status']='failed';result['error']=repr(error);journal();raise
 finally:
  result['finished_unix']=time.time();journal()
 print(json.dumps({'status':result['status'],'out':str(a.out),'cases':len(result['runs'])}))

if __name__=='__main__':main()

