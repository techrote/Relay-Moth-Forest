#!/usr/bin/env python3
"""Isolated exact water work experiments on an immutable integrated runtime.

Actual unchanged water shader/field are the reference. Dry discard preserves the
existing mask threshold; bounds omit only fragments whose bilinear field mask is
provably zero. Coarse rectangles are disjoint and conservative. Native field
readbacks prepare the diagnostic outside timed frames; this is not yet a proposed
production cache or entry path. Fixed visual clocks, unchanged-original controls,
whole frame/light byte comparisons and unchanged shore-field bytes remain fatal.
Driver queries resolve after an asynchronous fence yield. No completed-frame or
physical GPU claim is made from CPU submission or gl.finish.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
WATER_INSTALL="()=>{\n const renderer=game.renderer,g=renderer.gl,water=renderer.surfaceFX?.water;\n if(!water?.ready)throw Error('Actual SurfaceFX water absent');\n const originalProgram=water.program,originalRender=water.render,shaders=g.getAttachedShaders(originalProgram);\n const vs=g.getShaderSource(shaders.find(s=>g.getShaderParameter(s,g.SHADER_TYPE)===g.VERTEX_SHADER));\n const fs=g.getShaderSource(shaders.find(s=>g.getShaderParameter(s,g.SHADER_TYPE)===g.FRAGMENT_SHADER));\n const dry='if(mask<.015){o=vec4(0);return;}';\n if(fs.split(dry).length!==2)throw Error('original dry fragment boundary changed');\n const discardProgram=renderer.program(vs,fs.replace(dry,'if(mask<.015){discard;}'));\n window.__frameWorkProgramNames?.set(discardProgram,'surface.water.discard');\n const readField=()=>{const previous=g.getParameter(g.FRAMEBUFFER_BINDING),f=g.createFramebuffer(),bytes=new Uint8Array(water.fieldW*water.fieldH*4);try{g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,water.texture,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('field readback incomplete');g.readPixels(0,0,water.fieldW,water.fieldH,g.RGBA,g.UNSIGNED_BYTE,bytes);const error=g.getError();if(error!==g.NO_ERROR)throw Error('field readback GL '+error);return bytes;}finally{g.bindFramebuffer(g.FRAMEBUFFER,previous);g.deleteFramebuffer(f);}};\n let plan=null,before=null,mode='original',draws=0;\n const area=r=>(r[2]-r[0])*(r[3]-r[1]),same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);\n function prepare(){\n  before=readField();const fw=water.fieldW,fh=water.fieldH,nw=renderer.nativeW,nh=renderer.nativeH,cols=20,rows=12,occupied=new Uint8Array(cols*rows);\n  let count=0,x0=fw,y0=fh,x1=-1,y1=-1,sameCPU=true,flippedCPU=true;\n  for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){\n   const i=y*fw+x,o=i*4;for(let k=0;k<4;k++){if(before[o+k]!==water.rgba[o+k])sameCPU=false;if(before[o+k]!==water.rgba[((fh-1-y)*fw+x)*4+k])flippedCPU=false;}\n   if(!before[o])continue;count++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);\n   const tx0=Math.max(0,Math.floor(((x-1)/fw-2/nw)*cols)),tx1=Math.min(cols,Math.ceil(((x+2)/fw+2/nw)*cols));\n   const ty0=Math.max(0,Math.floor(((y-1)/fh-2/nh)*rows)),ty1=Math.min(rows,Math.ceil(((y+2)/fh+2/nh)*rows));\n   for(let yy=ty0;yy<ty1;yy++)for(let xx=tx0;xx<tx1;xx++)occupied[yy*cols+xx]=1;\n  }\n  const bbox=count?[Math.max(0,Math.floor((x0-1)*nw/fw)-2),Math.max(0,Math.floor((y0-1)*nh/fh)-2),Math.min(nw,Math.ceil((x1+2)*nw/fw)+2),Math.min(nh,Math.ceil((y1+2)*nh/fh)+2)]:null;\n  const rectangles=[],last=new Map();\n  for(let y=0;y<rows;y++){const current=new Map();let x=0;while(x<cols){if(!occupied[y*cols+x]){x++;continue;}const start=x;while(x<cols&&occupied[y*cols+x])x++;const key=start+':'+x,prior=last.get(key);if(prior&&prior[3]===Math.floor(y*nh/rows)){prior[3]=Math.floor((y+1)*nh/rows);current.set(key,prior);}else{const r=[Math.floor(start*nw/cols),Math.floor(y*nh/rows),Math.floor(x*nw/cols),Math.floor((y+1)*nh/rows)];rectangles.push(r);current.set(key,r);}}last.clear();for(const[k,v]of current)last.set(k,v);}\n  const fallback=rectangles.length>64,tiles=fallback?(bbox?[bbox]:[]):rectangles;\n  plan={field:[fw,fh],native:[nw,nh],signature:water.signature,wetTexels:count,totalTexels:fw*fh,sourceMatchesReadback:sameCPU,sourceMatchesVerticalFlip:flippedCPU,bbox,rectangles:tiles,fragmentPixels:{original:nw*nh,bounds:bbox?area(bbox):0,tiles:tiles.reduce((n,r)=>n+area(r),0)},rectangleCount:tiles.length,tileFallback:fallback,readbackBytes:before.byteLength,depthTest:g.isEnabled(g.DEPTH_TEST),stencilTest:g.isEnabled(g.STENCIL_TEST)};\n  if(plan.depthTest||plan.stencilTest)throw Error('dry no-contribution proof requires inactive depth/stencil');\n  return plan;\n }\n function select(next){\n  if(!['original','discard_dry','bounds','tiles','discard_tiles'].includes(next))throw Error('unknown water candidate '+next);\n  mode=next;water.program=mode.startsWith('discard')?discardProgram:originalProgram;draws=0;\n  water.render=mode==='bounds'||mode==='tiles'||mode==='discard_tiles'?function(...args){\n   if(!plan||this.signature!==plan.signature||renderer.nativeW!==plan.native[0]||renderer.nativeH!==plan.native[1])throw Error('stale experimental water plan');\n   if(!this.ready||!this.sourceCanvas||this.quality<=0)return originalRender.apply(this,args);\n   const rects=mode==='bounds'?(plan.bbox?[plan.bbox]:[]):plan.rectangles,previous=g.drawArrays,own=Object.hasOwn(g,'drawArrays');\n   if(g.isEnabled(g.SCISSOR_TEST))throw Error('unexpected incoming water scissor');\n   g.drawArrays=function(...drawArgs){try{g.enable(g.SCISSOR_TEST);for(const r of rects){g.scissor(r[0],r[1],r[2]-r[0],r[3]-r[1]);previous.apply(g,drawArgs);draws++;}}finally{g.disable(g.SCISSOR_TEST);}};\n   try{return originalRender.apply(this,args);}finally{if(own)g.drawArrays=previous;else delete g.drawArrays;g.disable(g.SCISSOR_TEST);}\n  }:originalRender;\n  return{mode,plan};\n }\n window.__waterWork={prepare,select,verify(){const after=readField();return{fieldExact:same(after,before),fieldReadbackBytes:after.byteLength,scissorDisabled:!g.isEnabled(g.SCISSOR_TEST),draws,mode,ripples:water.sources.items.length};},restore(){water.program=originalProgram;water.render=originalRender;g.deleteProgram(discardProgram);delete window.__frameWorkProgramNames;return water.program===originalProgram&&water.render===originalRender;}};\n return{originalFragmentBytes:fs.length,candidate:'dry discard and conservative nonoverlapping native bounds; original equations unchanged'};\n}"
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True);p.add_argument('--chromium');p.add_argument('--rooms',nargs='+',default=['quiet_nest','copperwater_mills','forest_heart']);p.add_argument('--native',nargs='+',default=['640x360','1920x1080']);a=p.parse_args();root=a.root.resolve()
 frame=module('frame_probe',Path(__file__).with_name('forest_frame_work_diagnostic.py'));perf=module('events',root/'tests/current/state_change_performance_415.py')
 install=frame.INSTALL
 early="const validated=nativeNow(),gpuDisjoint=resolveQueries();";late="const fence=profile?await fenceObservation():null;"
 assert install.count(early)==1 and install.count(late)==1
 install=install.replace(early,"const validated=nativeNow();").replace(late,late+"const gpuDisjoint=resolveQueries();")
 install=install.replace("const names=new Map();","const names=new Map();window.__frameWorkProgramNames=names;")
 restore="restore(){renderer.lightProg=baseline;"
 assert install.count(restore)==1
 install=install.replace(restore,"restore(){for(const {query}of queries)g.deleteQuery(query);queries=[];renderer.lightProg=baseline;")
 report={'schema':'relay-moth-water-work-experiment/v1','status':'running','method':__doc__,'started_unix':time.time(),'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'source_dirty':bool(subprocess.check_output(['git','status','--porcelain'],cwd=root)),'source_sha256':{f.name:hashlib.sha256(f.read_bytes()).hexdigest()for f in root.glob('*.js')},'harness_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'cases':[]}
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
    context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1);context.add_init_script('window.requestAnimationFrame=()=>0;')
    page=context.new_page();page.set_default_timeout(180000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/index.html',wait_until='load',timeout=120000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100)
    page.evaluate(install);page.evaluate(WATER_INSTALL);report['browser_version']=browser.version
    for size in a.native:
     w,h=map(int,size.split('x'))
     for room in a.rooms:
      for complete in [False,True]:
       page.evaluate("__waterWork.select('original')")
       environment=page.evaluate('([room,w,h,complete])=>__frameWork.enter(room,w,h,complete)',[room,w,h,complete])
       assert environment['native']==[w,h]
       if complete:page.evaluate("()=>{const w=game.renderer.surfaceFX.water;w.sources.items=[];w.addRipple(160,160,{radius:50,life:1.5});w.addRipple(340,220,{radius:90,life:2});w.sources.items[0].age=.3;w.sources.items[1].age=.8;}")
       plan=page.evaluate('__waterWork.prepare()')
       case={'environment':environment,'plan':plan,'records':[]};report['cases'].append(case);save()
       for mode,variant in [('original','original'),('original-control','original_control'),('discard_dry','original_control'),('bounds','original_control'),('tiles','original_control'),('discard_tiles','original_control')]:
        page.evaluate('(mode)=>__waterWork.select(mode)', 'original' if mode=='original-control' else mode)
        record=page.evaluate('(variant)=>__frameWork.render(variant,true)',variant);record['waterMode']=mode
        record['fieldVerification']=page.evaluate('__waterWork.verify()');record['passTotals']={}
        for draw in record['records']:
         if not draw['method'].startswith('draw'):continue
         totals=record['passTotals'].setdefault(draw['program'],{'drawCalls':0,'cpuSubmitMs':0,'availableElapsedNs':0,'availableQueries':0,'statuses':{}})
         totals['drawCalls']+=1;totals['cpuSubmitMs']+=draw['cpuSubmitMs'];status=draw['gpuTimerStatus'];totals['statuses'][status]=totals['statuses'].get(status,0)+1
         if status=='available':totals['availableElapsedNs']+=draw['gpuElapsedNs'];totals['availableQueries']+=1
        case['records'].append(record);save()
        assert record['comparison']['frame']['exact'] and record['comparison']['light']['exact'],record['comparison']
        assert record['fieldVerification']['fieldExact'] and record['fieldVerification']['scissorDisabled'],record['fieldVerification']
        assert not errors and not record['errors'],errors
        print(json.dumps({'room':room,'completed':complete,'native':[w,h],'mode':mode,'plan':plan,'readbackInclusiveMs':record['readbackInclusiveMs'],'fence':record['fence'],'gpuDisjoint':record['gpuDisjoint'],'passes':record['passTotals']}),flush=True)
    report['waterRestored']=page.evaluate('__waterWork.restore()');report['hooksRestored']=page.evaluate('__frameWork.restore()');assert report['waterRestored']and report['hooksRestored'];report['pageErrors']=errors;report['status']='passed'
   finally:browser.close()
 except BaseException as e:report['status']='failed';report['error']=repr(e);raise
 finally:report['finished_unix']=time.time();save()
if __name__=='__main__':main()
