#!/usr/bin/env python3
"""Isolated PERF-005 floor snapshot admission against the unchanged frozen oracle.

The selected-policy and old-default builders are imported byte-for-byte from
static_terrain_browser_415.js. Only their public test exports are extended.
Each of17rooms at one of the existing three matrix sizes is measured with
shared and initially fresh source canvases, and cold/warm native floor entries.
This adds612 exact selected-policy GPU texture comparisons across the3shards;
the existing306-comparison qualification and its negative controls are retained.
Default mode temporarily installs the isolated candidate on the given root.
--production instead uses actual production ownership, work counters and G
referenceRendering authority, without installing temporary implementation hooks.
Uncached controls are retained; any historical old-default failure remains FAIL.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,re,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
EXPORTS="""
  root.auditStaticTerrain={
    floorSnapshotReference:()=>reference(legacyPolicyBuild),
    floorSnapshotDefault:()=>reference(legacyFullBuild),
    floorSnapshotDifferences:differences,
    floorSnapshotDefaultDifferences:legacyDefaultDifferences,
    floorSnapshotDefaultQualification:defaultPolicyQualification,
    floorSnapshotSetNative:setNative,
"""
ONE=r"""
([index,width,height,production,originalOnly])=>{
 const a=auditStaticTerrain,painter=game.painter,originalArt=game.art,originalPainterArt=painter.art;
 const diagnostic=production?{
  restored:()=>true,begin(){painter.lastFloorWork=null;},
  end(){const f=painter.lastFloorWork;return{...f,builds:1,floorTiles:f.tileCalls,cacheBytesAfter:painter.floorSnapshotDiagnostics().bytes,hooksRestored:true};},
  clear(){painter.clearFloorSnapshot('fixture-clear');return{cacheBytes:painter.floorSnapshotDiagnostics().bytes};}
 }:__floorDiagnostic;
 if(!diagnostic.restored())throw Error('oracle hook was not restored');
 rmfEditor.clearPendingInvalidation();
 a.floorSnapshotSetNative(width,height);game.state.completed=new Set(['pip']);
 game.enterRoom(index,null);document.querySelector('#storyModal')?.classList.add('hidden');
 const result={room:game.room.key,index,native:[width,height],policy:StaticPainter.COLOR_POLICY,production,uncachedControls:[],cases:[]};
 const originalReference=game.graphics.referenceRendering;
 const buildObserved=()=>{
  const contexts=[],proto=OffscreenCanvas.prototype,original=proto.getContext;
  proto.getContext=function(type,options){
   const ctx=original.call(this,type,options);
   if(type==='2d'&&this.width===width&&this.height===height&&contexts.length<9)contexts.push({native:[this.width,this.height],options:options||null,attributes:ctx.getContextAttributes?.()||null});
   return ctx;
  };
  const started=performance.now();
  try{game.ensureBackground(true);return{contexts,synchronousRefreshMs:performance.now()-started,scope:'Complete synchronous ensureBackground including uploads/validation; no natural-frame or scanout claim'};}finally{proto.getContext=original;}
 };
 let ownedArt=null;
 const fresh=()=>{ownedArt=Object.create(originalArt);ownedArt.tintCache=new Map();ownedArt.normalTransformCache=new Map();game.art=ownedArt;painter.art=ownedArt;};
 const compare=label=>{
  const actual=a.capture(),expected=a.floorSnapshotReference(),textures={};
  for(const [channel,name]of ['color','normal','specular'].entries()){
   const diff=a.floorSnapshotDifferences(actual.maps[channel],expected[channel],width);textures[name]=diff;
   if(diff.bytes)throw Error(label+' selected-policy '+name+' '+JSON.stringify(diff));
  }
  const oldDefault=a.floorSnapshotDefaultDifferences(actual,a.floorSnapshotDefault(),label,true);
  const defaultScope=a.floorSnapshotDefaultQualification({room:result.room,defaultCompatibility:oldDefault,coldDefaultCompatibility:oldDefault});
  return{textures,oldDefault,defaultScope};
 };
 const releaseOwned=()=>{
  if(ownedArt)for(const cache of [ownedArt.tintCache,ownedArt.normalTransformCache]){
   for(const c of cache.values())releaseCanvasBacking(c);cache.clear();
  }
  game.art=originalArt;painter.art=originalPainterArt;ownedArt=null;
 };
 try{
  for(const sources of ['shared','initially-fresh']){
   if(sources==='initially-fresh'){
    fresh();
   }
   // Original full builder control uses the same source-cache starting state.
   // If old-default fails here too, preserve that baseline failure explicitly.
   if(production)game.graphics.referenceRendering=true;
   const originalContexts=buildObserved();
   result.uncachedControls.push({sources,contexts:originalContexts,...compare(result.room+' '+sources+' uncached original')});
   if(sources==='initially-fresh'){releaseOwned();fresh();}
   if(production)game.graphics.referenceRendering=false;
   diagnostic.clear();
   for(const floor of (originalOnly?[]:['cold','warm'])){
    const beforeSources={tints:game.art.tintCache.size,normals:game.art.normalTransformCache.size};
    diagnostic.begin();let counts,contexts;
    try{contexts=buildObserved();}finally{counts=diagnostic.end();}
    if(!counts.hooksRestored||!diagnostic.restored())throw Error('independent reference would be hooked');
    if(counts.cacheBytesAfter!==width*height*4||counts.cacheBytesAfter>33177600)throw Error('native floor cache capacity');
    if(counts.cacheHits!==(floor==='warm'?1:0)||counts.cacheMisses!==(floor==='cold'?1:0)||counts.floorTiles!==(floor==='cold'?760:0))throw Error('actual floor work differs '+JSON.stringify(counts));
    const comparison=compare(result.room+' '+sources+' '+floor);
    if(production){
     const stats=game.staticRefreshStats;
     if(stats.floorReplayCells!==(floor==='cold'?760:0)||stats.floorSnapshotHits!==(floor==='warm'?1:0)||stats.retainedScratchPixels!==0||stats.uploadCalls!==3||stats.readbackPixels!==19+(floor==='cold'?width*height:0))throw Error('production cache/work accounting '+JSON.stringify(stats));
    }
    const glError=game.renderer.gl.getError();if(glError)throw Error('GL validation '+glError);
    result.cases.push({sources,floor,beforeSources,counts,contexts,...comparison,glError});
   }
   releaseOwned();
  }
  result.release=diagnostic.clear();if(result.release.cacheBytes!==0)throw Error('snapshot retained after clear');
  result.hooksRestored=diagnostic.restored();result.oldDefaultAccepted=[...result.uncachedControls,...result.cases].every(c=>c.defaultScope.accepted);return result;
 }finally{releaseOwned();diagnostic.clear();game.graphics.referenceRendering=originalReference;}
}
"""
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
 p.add_argument('--width',type=int,required=True);p.add_argument('--height',type=int,required=True);p.add_argument('--chromium');p.add_argument('--expected-browser');p.add_argument('--rooms',nargs='*',type=int);p.add_argument('--production',action='store_true');p.add_argument('--original-only',action='store_true');p.add_argument('--angle',choices=['swiftshader','gl-egl'],default='swiftshader');p.add_argument('--native-bootstrap',action='store_true')
 a=p.parse_args();root=a.root.resolve();assert (a.width,a.height)in[(640,360),(997,563),(1280,720)]
 perf=module('state_perf',root/'tests/current/state_change_performance_415.py')
 experiment=module('floor_experiment',Path(__file__).with_name('perf005_floor_snapshot_diagnostic.py'))
 oracle=root/'tests/current/static_terrain_browser_415.js';text=oracle.read_text()
 needle='  root.auditStaticTerrain={'
 assert text.count(needle)==1
 exposed=text.replace(needle,EXPORTS,1)
 result={'schema':'relay-moth-perf005-floor-snapshot-matrix/v1','status':'running','started_unix':time.time(),
 'note':__doc__,'native':[a.width,a.height],'production':a.production,'original_only':a.original_only,'angle_requested':a.angle,'asset_transport':'native-offline-fixture'if a.native_bootstrap else'loopback-http','source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
 'source_sha256':{str(f.relative_to(root)):sha(f)for f in [root/'game.js',root/'relay_moth_maps.json',root/'relay_moth_story.json',oracle]},
 'experiment_sha256':sha(Path(experiment.__file__)),'entries':[],'old_default_failures':[]}
 a.out.parent.mkdir(parents=True,exist_ok=True)
 def journal():a.out.write_text(json.dumps(result,indent=2)+'\n')
 journal()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   options={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+a.angle,'--ozone-platform=headless','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']}
   if a.chromium:options['executable_path']=a.chromium
   browser=pw.chromium.launch(**options)
   try:
    context=browser.new_context(viewport={'width':max(1000,a.width+2),'height':max(700,a.height+100)},device_scale_factor=1)
    # Pixel fixtures deliberately disable RAF. This is not cadence evidence.
    context.add_init_script('window.requestAnimationFrame=()=>0;')
    page=context.new_page();page.set_default_timeout(300000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    if a.native_bootstrap:
     native=module('native_browser_fixture',root/'tests/current/browser_render_regression_414.py')
     html=re.sub(r'<script\b[^>]*>.*?</script>','',(root/'index.html').read_text(),flags=re.S)
     html=re.sub(r'<link[^>]*rel="stylesheet"[^>]*>','',html)
     native.boot_offline_runtime(page,html)
    else:
     page.goto(base+'/index.html',wait_until='load',timeout=120000)
     page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=120000)
    page.add_script_tag(content=exposed)
    if not a.production:page.evaluate(experiment.INSTALL,'native_floor_snapshot')
    cdp=context.new_cdp_session(page)
    result['environment']=page.evaluate(experiment.ENV);result['browser_version']=browser.version;journal()
    if a.expected_browser:assert browser.version==a.expected_browser,('expected browser',a.expected_browser,'actual',browser.version)
    rooms=a.rooms if a.rooms is not None else list(range(page.evaluate('game.rooms.length')))
    for index in rooms:
     entry=page.evaluate(ONE,[index,a.width,a.height,a.production,a.original_only]);result['entries'].append(entry);journal()
     assert entry['hooksRestored'] and not errors,errors
     print(f"{entry['room']} {a.width}x{a.height}: shared/fresh source and cold/warm floor;12 frozen GPU texture comparisons exact; cache released",flush=True)
     if not entry['oldDefaultAccepted']:result['old_default_failures'].append(entry['room']);journal()
     cdp.send('HeapProfiler.collectGarbage')
    result['selected_policy_texture_comparisons']=sum(len(e['cases'])*3 for e in result['entries'])
    result['uncached_control_texture_comparisons']=sum(len(e['uncachedControls'])*3 for e in result['entries'])
    result['page_errors']=errors
    if result['old_default_failures']:raise AssertionError('old-default gate failed; uncached controls and candidate comparisons retained for '+','.join(result['old_default_failures']))
    result['status']='passed'
   finally:browser.close()
 except BaseException as e:
  result['status']='failed';result['error']=repr(e);raise
 finally:result['finished_unix']=time.time();journal()
 print(json.dumps({'status':result['status'],'entries':len(result['entries']),'textures':result.get('selected_policy_texture_comparisons'),'out':str(a.out)}))
if __name__=='__main__':main()
