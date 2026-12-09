#!/usr/bin/env python3
"""Exact production water draw bounds against its original full-quad path.

Uses actual production CPU mask ownership and original shader equations. The
temporary original-only override changes just WaterField._drawWater's reference
flag. All other renderer settings remain identical. Whole frame/light output and
actual native shore texture bytes are checked, including both story states,
native/fractional/display targets and all four water field qualities.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
CONTROL="()=>{\n const renderer=game.renderer,g=renderer.gl,water=renderer.surfaceFX?.water;\n if(!water?.ready||typeof water._drawWater!=='function')throw Error('production water bounds absent');\n const originalDraw=water._drawWater,wasOwn=Object.hasOwn(water,'_drawWater');\n const readField=()=>{const previous=g.getParameter(g.FRAMEBUFFER_BINDING),f=g.createFramebuffer(),bytes=new Uint8Array(water.fieldW*water.fieldH*4);try{g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,water.texture,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('field readback incomplete');g.readPixels(0,0,water.fieldW,water.fieldH,g.RGBA,g.UNSIGNED_BYTE,bytes);if(g.getError()!==g.NO_ERROR)throw Error('field readback GL');return bytes;}finally{g.bindFramebuffer(g.FRAMEBUFFER,previous);g.deleteFramebuffer(f);}};\n let referenceField=null,mode='original';\n window.__waterWork={\n  prepare(){const d=water.diagnostics();return{coverage:d.drawCoverage,native:[renderer.nativeW,renderer.nativeH],indexWork:d.drawCoverageWork,indexFullBuilds:d.drawCoverageFullBuilds,indexPatches:d.drawCoveragePatches,errors:d.drawCoverageError};},\n  captureField(){referenceField=readField();return{readbackBytes:referenceField.byteLength};},\n  select(next){if(!['original','bounds'].includes(next))throw Error(next);mode=next;water._drawWater=next==='original'?function(settings,w,h){return originalDraw.call(this,{...settings,referenceRendering:true},w,h);}:originalDraw;return{mode};},\n  verify(){const after=readField(),exact=after.length===referenceField.length&&after.every((v,i)=>v===referenceField[i]);return{fieldExact:exact,readbackBytes:after.byteLength,scissorDisabled:!g.isEnabled(g.SCISSOR_TEST),work:water.lastDrawWork,coverage:water.drawCoverage?.diagnostics(),mode};},\n  restore(){if(wasOwn)water._drawWater=originalDraw;else delete water._drawWater;return water._drawWater===originalDraw;}\n };return{ready:true,scope:'Only production water draw selection; other graphics and shaders unchanged'};\n}"
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True);p.add_argument('--chromium');p.add_argument('--width',type=int,required=True);p.add_argument('--height',type=int,required=True);p.add_argument('--qualities',nargs='+',type=int,default=[3]);a=p.parse_args();root=a.root.resolve()
 frame=module('frame_probe',Path(__file__).with_name('forest_frame_work_diagnostic.py'));perf=module('events',root/'tests/current/state_change_performance_415.py')
 install=frame.INSTALL;early="const validated=nativeNow(),gpuDisjoint=resolveQueries();";late="const fence=profile?await fenceObservation():null;"
 assert install.count(early)==1 and install.count(late)==1
 install=install.replace(early,"const validated=nativeNow();").replace(late,late+"const gpuDisjoint=resolveQueries();")
 restore="restore(){renderer.lightProg=baseline;";assert install.count(restore)==1;install=install.replace(restore,"restore(){for(const {query}of queries)g.deleteQuery(query);queries=[];renderer.lightProg=baseline;")
 report={'schema':'relay-moth-production-water-parity/v1','status':'running','method':__doc__,'started_unix':time.time(),'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'source_dirty':bool(subprocess.check_output(['git','status','--porcelain'],cwd=root)),'source_sha256':{f.name:hashlib.sha256(f.read_bytes()).hexdigest()for f in root.glob('*.js')},'harness_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'cases':[]}
 a.out.parent.mkdir(parents=True,exist_ok=True)
 def save():a.out.write_text(json.dumps(report,indent=2)+'\n')
 save()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
   if a.chromium:launch['executable_path']=a.chromium
   browser=pw.chromium.launch(**launch)
   try:
    context=browser.new_context(viewport={'width':a.width,'height':a.height},device_scale_factor=1);context.add_init_script('window.requestAnimationFrame=()=>0;')
    page=context.new_page();page.set_default_timeout(180000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/index.html',wait_until='load',timeout=120000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100)
    page.evaluate(install);page.evaluate(CONTROL);report['browser_version']=browser.version
    rooms=page.evaluate('game.storyData.rooms.map(r=>r.key)')
    for room in rooms:
     for complete in [False,True]:
      for quality in a.qualities:
       page.evaluate("__waterWork.select('original')")
       environment=page.evaluate('([room,w,h,complete])=>__frameWork.enter(room,w,h,complete)',[room,a.width,a.height,complete]);assert environment['native']==[a.width,a.height]
       page.evaluate('(q)=>{game.graphics.waterQuality=q;game.renderer.surfaceFX.water.setQuality(q);}',quality)
       if complete:page.evaluate("()=>{const w=game.renderer.surfaceFX.water;w.sources.items=[];w.addRipple(160,160,{radius:50,life:1.5});w.addRipple(340,220,{radius:90,life:2});w.sources.items[0].age=.3;w.sources.items[1].age=.8;}")
       plan=page.evaluate('__waterWork.prepare()');assert not plan['errors'],plan
       case={'environment':environment,'quality':quality,'coverage':plan,'fieldReference':page.evaluate('__waterWork.captureField()'),'records':[]};report['cases'].append(case);save()
       for mode,variant in [('original','original'),('original-control','original_control'),('bounds','original_control')]:
        page.evaluate('(mode)=>__waterWork.select(mode)','original'if mode=='original-control'else mode)
        record=page.evaluate('(variant)=>__frameWork.render(variant,false)',variant);record['waterMode']=mode;record['fieldVerification']=page.evaluate('__waterWork.verify()');case['records'].append(record);save()
        assert record['comparison']['frame']['exact']and record['comparison']['light']['exact'],record['comparison']
        assert record['fieldVerification']['fieldExact']and record['fieldVerification']['scissorDisabled'],record['fieldVerification']
        assert not errors and not record['errors'],errors
       print(json.dumps({'room':room,'completed':complete,'native':[a.width,a.height],'quality':quality,'coverage':plan,'actual':case['records'][-1]['fieldVerification'],'exact':True}),flush=True)
    report['waterRestored']=page.evaluate('__waterWork.restore()');report['hooksRestored']=page.evaluate('__frameWork.restore()');assert report['waterRestored']and report['hooksRestored'];report['pageErrors']=errors;report['status']='passed'
   finally:browser.close()
 except BaseException as e:report['status']='failed';report['error']=repr(e);raise
 finally:report['finished_unix']=time.time();save()
if __name__=='__main__':main()
