#!/usr/bin/env python3
"""Isolated PERF-005 floor snapshot admission against the unchanged frozen oracle.

The selected-policy and old-default builders are imported byte-for-byte from
static_terrain_browser_415.js. Only their public test exports are extended.
Each of17rooms at one of the existing three matrix sizes is measured with
shared and initially fresh source canvases, and cold/warm native floor entries.
This adds612 exact selected-policy GPU texture comparisons across the3shards;
the existing306-comparison qualification and its negative controls are retained.
No production cache is enabled by this experiment.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,time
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
([index,width,height])=>{
 const a=auditStaticTerrain,painter=game.painter,originalArt=game.art,originalPainterArt=painter.art;
 if(!__floorDiagnostic.restored())throw Error('oracle hook was not restored');
 rmfEditor.clearPendingInvalidation();
 a.floorSnapshotSetNative(width,height);game.state.completed=new Set(['pip']);
 game.enterRoom(index,null);document.querySelector('#storyModal')?.classList.add('hidden');
 const result={room:game.room.key,index,native:[width,height],policy:StaticPainter.COLOR_POLICY,cases:[]};
 let ownedArt=null;
 const releaseOwned=()=>{
  if(ownedArt)for(const cache of [ownedArt.tintCache,ownedArt.normalTransformCache]){
   for(const c of cache.values())releaseCanvasBacking(c);cache.clear();
  }
  game.art=originalArt;painter.art=originalPainterArt;ownedArt=null;
 };
 try{
  for(const sources of ['shared','initially-fresh']){
   if(sources==='initially-fresh'){
    ownedArt=Object.create(originalArt);ownedArt.tintCache=new Map();ownedArt.normalTransformCache=new Map();
    game.art=ownedArt;painter.art=ownedArt;
   }
   __floorDiagnostic.clear();
   for(const floor of ['cold','warm']){
    const beforeSources={tints:game.art.tintCache.size,normals:game.art.normalTransformCache.size};
    __floorDiagnostic.begin();let counts;
    try{game.ensureBackground(true);}finally{counts=__floorDiagnostic.end();}
    if(!counts.hooksRestored||!__floorDiagnostic.restored())throw Error('independent reference would be hooked');
    if(counts.cacheBytesAfter!==width*height*4||counts.cacheBytesAfter>33177600)throw Error('native floor cache capacity');
    if(counts.cacheHits!==(floor==='warm'?1:0)||counts.cacheMisses!==(floor==='cold'?1:0)||counts.floorTiles!==(floor==='cold'?760:0))throw Error('actual floor work differs '+JSON.stringify(counts));
    const actual=a.capture(),expected=a.floorSnapshotReference(),textures={};
    for(const [channel,name]of ['color','normal','specular'].entries()){
     const diff=a.floorSnapshotDifferences(actual.maps[channel],expected[channel],width);textures[name]=diff;
     if(diff.bytes)throw Error(result.room+' '+width+'x'+height+' '+sources+' '+floor+' selected-policy '+name+' '+JSON.stringify(diff));
    }
    const oldDefault=a.floorSnapshotDefaultDifferences(actual,a.floorSnapshotDefault(),result.room,true);
    const defaultScope=a.floorSnapshotDefaultQualification({room:result.room,defaultCompatibility:oldDefault,coldDefaultCompatibility:oldDefault});
    if(!defaultScope.accepted)throw Error('historical RGB/alpha/material contract '+JSON.stringify({room:result.room,oldDefault,defaultScope}));
    const glError=game.renderer.gl.getError();if(glError)throw Error('GL validation '+glError);
    result.cases.push({sources,floor,beforeSources,counts,textures,oldDefault,defaultScope,glError});
   }
   releaseOwned();
  }
  result.release=__floorDiagnostic.clear();if(result.release.cacheBytes!==0)throw Error('snapshot retained after clear');
  result.hooksRestored=__floorDiagnostic.restored();return result;
 }finally{releaseOwned();__floorDiagnostic.clear();}
}
"""
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
 p.add_argument('--width',type=int,required=True);p.add_argument('--height',type=int,required=True);p.add_argument('--chromium');p.add_argument('--rooms',nargs='*',type=int)
 a=p.parse_args();root=a.root.resolve();assert (a.width,a.height)in[(640,360),(997,563),(1280,720)]
 perf=module('state_perf',root/'tests/current/state_change_performance_415.py')
 experiment=module('floor_experiment',Path(__file__).with_name('perf005_floor_snapshot_diagnostic.py'))
 oracle=root/'tests/current/static_terrain_browser_415.js';text=oracle.read_text()
 needle='  root.auditStaticTerrain={'
 assert text.count(needle)==1
 exposed=text.replace(needle,EXPORTS,1)
 result={'schema':'relay-moth-perf005-floor-snapshot-matrix/v1','status':'running','started_unix':time.time(),
 'note':__doc__,'native':[a.width,a.height],'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
 'source_sha256':{str(f.relative_to(root)):sha(f)for f in [root/'game.js',root/'relay_moth_maps.json',root/'relay_moth_story.json',oracle]},
 'experiment_sha256':sha(Path(experiment.__file__)),'entries':[]}
 a.out.parent.mkdir(parents=True,exist_ok=True)
 def journal():a.out.write_text(json.dumps(result,indent=2)+'\n')
 journal()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   options={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
   if a.chromium:options['executable_path']=a.chromium
   browser=pw.chromium.launch(**options)
   try:
    context=browser.new_context(viewport={'width':max(1000,a.width+2),'height':max(700,a.height+100)},device_scale_factor=1)
    # Pixel fixtures deliberately disable RAF. This is not cadence evidence.
    context.add_init_script('window.requestAnimationFrame=()=>0;')
    page=context.new_page();page.set_default_timeout(300000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/index.html',wait_until='load',timeout=120000)
    page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=120000)
    page.add_script_tag(content=exposed);page.evaluate(experiment.INSTALL,'native_floor_snapshot')
    cdp=context.new_cdp_session(page)
    result['environment']=page.evaluate(experiment.ENV);result['browser_version']=browser.version;journal()
    rooms=a.rooms if a.rooms is not None else list(range(page.evaluate('game.rooms.length')))
    for index in rooms:
     entry=page.evaluate(ONE,[index,a.width,a.height]);result['entries'].append(entry);journal()
     assert entry['hooksRestored'] and not errors,errors
     print(f"{entry['room']} {a.width}x{a.height}: shared/fresh source and cold/warm floor;12 frozen GPU texture comparisons exact; cache released",flush=True)
     cdp.send('HeapProfiler.collectGarbage')
    result['selected_policy_texture_comparisons']=sum(len(e['cases'])*3 for e in result['entries'])
    result['page_errors']=errors;result['status']='passed'
   finally:browser.close()
 except BaseException as e:
  result['status']='failed';result['error']=repr(e);raise
 finally:result['finished_unix']=time.time();journal()
 print(json.dumps({'status':result['status'],'entries':len(result['entries']),'textures':result.get('selected_policy_texture_comparisons'),'out':str(a.out)}))
if __name__=='__main__':main()
