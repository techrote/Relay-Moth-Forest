#!/usr/bin/env python3
"""Read-only stage diagnosis of an existing Canvas destination-policy difference.

This does not modify production drawing, room data, the frozen reference, or any
acceptance threshold. Temporary stage suppression is applied equally to current
and both frozen builders, then removed. A failed default-policy comparison stays
explicit in the output; 'diagnosed' does not mean that comparison passed.
"""
from __future__ import annotations
import argparse, hashlib, importlib.util, json, re, shutil, subprocess, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SETUP = r"""
([key,w,h])=>{
 const index=game.storyData.rooms.findIndex(r=>r.key===key);
 if(index<0)throw Error('Unknown diagnostic room '+key);
 game.state.completed=new Set(['pip']);game.state.shown=new Set(game.storyData.rooms.map(r=>r.key));
 game.renderer.c.getBoundingClientRect=()=>({x:0,y:0,left:0,top:0,width:w,height:h,right:w,bottom:h});
 game.renderer.resizeToDisplaySize(true);game.enterRoom(index,null);game.dismissStory();
 const gl=game.renderer.gl,ext=gl.getExtension('WEBGL_debug_renderer_info');
 const probe=[44,352],second=[133,423];
 return{room:game.room.key,index:game.room.index,native:[gl.drawingBufferWidth,gl.drawingBufferHeight],
   floorMicrotile:game.room.floorMicrotile,policy:StaticPainter.COLOR_POLICY,
   driver:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
   probes:[probe,second].map(([x,y])=>({gpu:[x,y],canvas:[x,h-1-y],
    logicalPixelCenter:[(x+.5)*640/w,(h-y-.5)*360/h]}))};
}
"""
STAGE = r"""
([name,keep])=>{
 const diag=__forestPolicyDiagnostic,p=StaticPainter.prototype;
 const names=['patternDecor','drawBlockerSprites','drawVegetationInterstitials','drawDecor'];
 const originals=Object.fromEntries(names.map(n=>[n,p[n]]));
 const width=game.renderer.nativeW,height=game.renderer.nativeH;
 const probes=[[44,352],[133,423]];
 const samples=maps=>probes.map(([x,y])=>({x,y,rgba:Array.from(maps[0].subarray((y*width+x)*4,(y*width+x)*4+4))}));
 const changes=(a,b)=>Object.fromEntries(['color','normal','specular'].map((n,i)=>[n,diag.differences(a[i],b[i],width)]));
 const begin=performance.now();
 try{
  for(let i=keep;i<names.length;i++)p[names[i]]=function(){};
  const current=diag.reference(null,{freshCaches:true});
  const selected=diag.reference(diag.legacyPolicyBuild,{freshCaches:true});
  const original=diag.reference(diag.legacyFullBuild,{freshCaches:true});
  const exact=changes(current,selected);
  if(Object.values(exact).some(d=>d.bytes))throw Error(name+' changed selected-policy full-reference equality '+JSON.stringify(exact));
  return{name,stageMethodsIncluded:names.slice(0,keep),footer:'unchanged in every builder',
   elapsedMs:performance.now()-begin,selectedPolicyExact:exact,
   defaultPolicy:diag.legacyDefaultDifferences({width,height,maps:current},original,name,true),
   probeSamples:{current:samples(current),frozenSelected:samples(selected),frozenDefault:samples(original)}};
 }finally{
  for(const n of names)p[n]=originals[n];
  if(names.some(n=>p[n]!==originals[n]))throw Error('Diagnostic drawing methods not restored');
 }
}
"""
FINAL = r"""
()=>{
 const d=__forestPolicyDiagnostic,w=game.renderer.nativeW,h=game.renderer.nativeH;
 const current=d.reference(null,{freshCaches:true}),selected=d.reference(d.legacyPolicyBuild,{freshCaches:true}),original=d.reference(d.legacyFullBuild,{freshCaches:true});
 const exact=Object.fromEntries(['color','normal','specular'].map((n,i)=>[n,d.differences(current[i],selected[i],w)]));
 if(Object.values(exact).some(v=>v.bytes))throw Error('Restored full drawing lost exact selected-policy parity');
 return{drawingMethodsRestored:true,selectedPolicyExact:exact,
   defaultPolicy:d.legacyDefaultDifferences({width:w,height:h,maps:current},original,'unmodified final',true),
   negativeControls:d.legacyPolicyNegativeControls(),gameErrors:game.frameErrorCount};
}
"""

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=ROOT)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--room',default='lantern_nurseries')
    parser.add_argument('--width',type=int,default=997)
    parser.add_argument('--height',type=int,default=563)
    parser.add_argument('--chromium')
    parser.add_argument('--system-chromium',action='store_true',help='Require the same system Chromium selector as the core native gate')
    parser.add_argument('--angle',choices=['gl-egl','swiftshader'],default='swiftshader')
    args=parser.parse_args();root=args.root.resolve()
    assert args.width>0 and args.height>0
    frozen=root/'tests/current/static_terrain_browser_415.js'
    source=frozen.read_text();needle='  root.auditStaticTerrain={run,'
    assert source.count(needle)==1
    exposed='  root.__forestPolicyDiagnostic={legacyFullBuild,legacyPolicyBuild,reference,differences,legacyDefaultDifferences,legacyPolicyNegativeControls};\n'+needle
    injected=source.replace(needle,exposed)
    spec=importlib.util.spec_from_file_location('accepted_perf',root/'tests/current/state_change_performance_415.py')
    perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
    report={'schema':'relay-moth-canvas-policy-stage-diagnostic/v1','status':'running',
      'note':__doc__,'started_unix':time.time(),'cases':[],
      'source_sha256':{str(p.relative_to(root)):digest(p) for p in [root/'game.js',frozen,root/'relay_moth_maps.json',root/'hd_remake_atlas.json']},
      'harness_sha256':digest(Path(__file__).resolve()),
      'injection':'Only export private frozen diagnostic functions; drawing function source and all gates remain unchanged.',
      'animation':'RAF scheduler paused to isolate synchronous Canvas composition; this is not frame-rate evidence.'}
    try:
        report['source_commit']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip()
        report['source_dirty']=bool(subprocess.check_output(['git','status','--porcelain'],cwd=root))
    except (OSError,subprocess.CalledProcessError):report['source_commit']=None
    args.out.parent.mkdir(parents=True,exist_ok=True)
    def journal():
        temp=args.out.with_suffix('.writing.json');temp.write_text(json.dumps(report,indent=2)+'\n');temp.replace(args.out)
    journal()
    from playwright.sync_api import sync_playwright
    try:
        with perf.local_server(root)as base,sync_playwright()as pw:
            launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--ignore-gpu-blocklist','--use-gl=angle','--use-angle='+args.angle,'--ozone-platform=headless','--enable-unsafe-swiftshader']}
            executable=args.chromium or (shutil.which('chromium') if args.system_chromium else None)
            if args.system_chromium and not executable:raise RuntimeError('Core system Chromium is unavailable on this runner')
            if executable:launch['executable_path']=executable
            report['browser_selection']={'executable':executable,'angle':args.angle,'system_required':args.system_chromium}
            browser=pw.chromium.launch(**launch)
            try:
                page=browser.new_page(viewport={'width':960,'height':680},device_scale_factor=1)
                page.add_init_script('window.requestAnimationFrame=()=>1;')
                errors=[];report['errors']=errors
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('console',lambda m:errors.append('console: '+m.text) if m.type=='error' else None)
                page.set_default_timeout(180000)
                if args.system_chromium:
                    boot_spec=importlib.util.spec_from_file_location('accepted_native_boot',root/'tests/current/browser_render_regression_414.py')
                    boot=importlib.util.module_from_spec(boot_spec);boot_spec.loader.exec_module(boot);boot.ROOT=root
                    html=re.sub(r'<script\b[^>]*>.*?</script>','',(root/'index.html').read_text(),flags=re.S)
                    html=re.sub(r'<link[^>]*rel="stylesheet"[^>]*>','',html)
                    report['transport']='Exact accepted core offline boot helper, unchanged source/assets'
                    boot.boot_offline_runtime(page,html)
                else:
                    report['transport']='Actual local HTTP assets'
                    page.goto(base+'/index.html',wait_until='load',timeout=120000)
                    page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=120000)
                report['environment']=page.evaluate(SETUP,[args.room,args.width,args.height]);report['browser']=browser.version
                assert report['environment']['native']==[args.width,args.height]
                page.add_script_tag(content=injected);journal()
                for keep,name in enumerate(['floor_only','floor_plus_pattern','floor_plus_blockers','floor_plus_interstitials','all_overlays']):
                    row=page.evaluate(STAGE,[name,keep]);report['cases'].append(row);journal()
                    color=row['defaultPolicy']['textures']['color']
                    print(json.dumps({'stage':name,'selectedExact':True,'defaultQualified':row['defaultPolicy']['qualified'],'defaultColor':color}),flush=True)
                report['unmodified_final']=page.evaluate(FINAL);report['errors']=errors
                assert not errors and report['unmodified_final']['gameErrors']==0
                assert digest(frozen)==report['source_sha256'][str(frozen.relative_to(root))]
                report['status']='diagnosed'
            finally:browser.close()
    except BaseException as error:
        report['status']='failed';report['error']=repr(error);raise
    finally:
        report['finished_unix']=time.time();journal()
    print(json.dumps({'status':report['status'],'out':str(args.out)}),flush=True)

if __name__=='__main__':main()
