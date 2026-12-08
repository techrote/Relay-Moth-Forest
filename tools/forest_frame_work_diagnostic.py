#!/usr/bin/env python3
"""Source-bound completed draw/pass cost and exact light-shader experiments.

Fixed-pose renders are deliberately serialized with gl.finish for attribution.
They are not natural frame cadence, display scanout, or owner-GPU performance.
Two independently motivated candidates are compared with the original shader:
monotone saturation (skip additions after all clamped channels are already one),
and squared distance (avoid sqrt followed by a square). Raw exact framebuffer
comparisons decide whether either candidate can preserve this backend's output.
A third work-elimination candidate bounds the small guide and objective passes.
Its conservative96/128-logical-pixel radii leave only sub-quantization additive
tails outside the draw, and exact default-framebuffer pixels are checked.
The runtime remains unchanged and every temporary program/hook is restored.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,os,platform,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

INSTALL=r"""()=>{
 const renderer=game.renderer,g=renderer.gl,own=(a,k)=>Object.hasOwn(a,k);
 const baseline=renderer.lightProg,baselineGuide=renderer.renderGuideFX,baselineMarker=renderer.renderObjectiveMarker,attached=g.getAttachedShaders(baseline);
 const vs=g.getShaderSource(attached.find(s=>g.getShaderParameter(s,g.SHADER_TYPE)===g.VERTEX_SHADER));
 const fs=g.getShaderSource(attached.find(s=>g.getShaderParameter(s,g.SHADER_TYPE)===g.FRAGMENT_SHADER));
 const saturation=fs.replace('l+=uLightColor[i]*f;','l+=uLightColor[i]*f;if(all(greaterThanEqual(l,vec3(1.0))))break;');
 const squared=fs.replace('float d=distance(p,uLightPos[i]);float r=max(1.0,uLightRadius[i]);float q=d/r;float f=exp(-2.35*q*q)*uLightIntensity[i]/(1.0+.08*q*q);',
 'vec2 delta=p-uLightPos[i];float r=max(1.0,uLightRadius[i]);float q2=dot(delta,delta)/(r*r);float f=exp(-2.35*q2)*uLightIntensity[i]/(1.0+.08*q2);');
 if(saturation===fs||squared===fs)throw Error('authenticated light shader boundary changed');
 const programs={original:baseline,saturation:renderer.program(vs,saturation),squared_distance:renderer.program(vs,squared)};
 const bound=(x,y,r,fn)=>{const w=renderer.nativeW,h=renderer.nativeH,x0=Math.max(0,Math.floor((x-r)*w/W)-2),x1=Math.min(w,Math.ceil((x+r)*w/W)+2),y0=Math.max(0,Math.floor((H-y-r)*h/H)-2),y1=Math.min(h,Math.ceil((H-y+r)*h/H)+2);if(x1<=x0||y1<=y0)return;g.enable(g.SCISSOR_TEST);g.scissor(x0,y0,x1-x0,y1-y0);try{return fn();}finally{g.disable(g.SCISSOR_TEST);}};
 const guideBounded=function(guide){if(!guide||!guide.color.every(c=>Number.isFinite(c)&&c>=0&&c<=1))return baselineGuide.call(this,guide);return bound(guide.x,guide.y,96,()=>baselineGuide.call(this,guide));};
 const markerBounded=function(marker){const scale=marker?.scale??1,alpha=marker?.alpha??1;if(!marker||!Number.isFinite(scale)||scale<=0||!Number.isFinite(alpha)||alpha<0||alpha>1||!marker.color.every(c=>Number.isFinite(c)&&c>=0&&c<=1))return baselineMarker.call(this,marker);return bound(marker.x,marker.y,128*scale,()=>baselineMarker.call(this,marker));};
 const names=new Map();for(const[k,v]of Object.entries(renderer))if(v instanceof WebGLProgram)names.set(v,k);
 names.set(renderer.surfaceFX?.water?.program,'surface.water');names.set(renderer.surfaceFX?.grass?.program,'surface.grass');
 for(const[k,v]of Object.entries(renderer.foliageFX||{}))if(v instanceof WebGLProgram)names.set(v,'foliage.'+k);
 const methods=['useProgram','drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','texImage2D','texSubImage2D','bufferData','bufferSubData'];
 const originals=Object.fromEntries(methods.map(k=>[k,{own:own(g,k),fn:g[k]}]));
 let active=false,current=null,records=[];
 for(const method of methods)g[method]=function(...args){
  if(method==='useProgram'){current=args[0];return originals[method].fn.apply(this,args);}
  if(!active)return originals[method].fn.apply(this,args);
  const pre=performance.now();g.finish();const start=performance.now();
  const value=originals[method].fn.apply(this,args);const submit=performance.now();g.finish();const end=performance.now();
  records.push({method,program:names.get(current)||'unknown',beforeWaitMs:start-pre,cpuSubmitMs:submit-start,completeMs:end-start,
   vertices:method==='drawArrays'?args[2]:method==='drawArraysInstanced'?args[2]*args[3]:null,
   uploadBytes:method==='bufferData'?(typeof args[1]==='number'?args[1]:args[1]?.byteLength||0):method==='bufferSubData'?(args[2]?.byteLength||0):null});
  return value;
 };
 const read=target=>{g.bindFramebuffer(g.FRAMEBUFFER,target?.fbo||null);const w=target?.w||renderer.nativeW,h=target?.h||renderer.nativeH,b=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,b);g.bindFramebuffer(g.FRAMEBUFFER,null);return b;};
 const diff=(a,b)=>{let bytes=0,max=0;const channelBytes=[0,0,0,0];for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d){bytes++;channelBytes[i%4]++;max=Math.max(max,d);}}return{bytes,max,channelBytes,exact:bytes===0};};
 let reference=null;
 window.__frameWork={
  enter(key,w,h,completed){
   active=false;renderer.lightProg=baseline;
   document.querySelector('#app').style.padding='0';Object.assign(document.querySelector('#frame').style,{width:w+'px',height:h+'px',aspectRatio:'auto',border:'0',boxShadow:'none'});
   game.graphics={...GRAPHICS_DEFAULTS};game.graphics.maxFPS=60;
   game.state.completed=new Set(completed?game.storyData.rooms.flatMap(r=>r.objects.map(o=>o.object_id)):[]);
   game.state.shown=new Set(game.storyData.rooms.map(r=>r.key));game.state.moths=new Set();game.state.robots=new Set();game.followers.units=[];game.rebuildFlock();
   const i=game.storyData.rooms.findIndex(r=>r.key===key);game.enterRoom(i,null);game.dismissStory();game.paused=true;game.keys.clear();game.fx.clear?.();game.fx.items=[];
   game.ambientLevel=completed?game.graphics.ambientComplete:game.graphics.ambientInitial;
   renderer.resizeToDisplaySize(true);game.bgKey='';game.ensureBackground(true);game.updateUI();
   for(const id of ['storyModal','helpModal','graphicsMenu','colourLab','advancedLut','levelMenu'])document.getElementById(id)?.classList.add('hidden');
   reference=null;game.render(12345);g.finish();
   const ext=g.getExtension('WEBGL_debug_renderer_info');
   return{room:key,completed,native:[renderer.nativeW,renderer.nativeH],graphics:{...game.graphics},ambient:game.ambientLevel,
    lights:game.collectLights(),driver:{renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),version:g.getParameter(g.VERSION)},gpuTimerQuery:!!g.getExtension('EXT_disjoint_timer_query_webgl2')};
  },
  render(variant,profile){
   if(!programs[variant]&&variant!=='bounded_markers')throw Error(variant);
   if(variant==='saturation'&&game.collectLights().some(l=>l.intensity<0||l.color.some(c=>c<0)))throw Error('monotone precondition absent');
   renderer.lightProg=programs[variant]||baseline;names.set(renderer.lightProg,'light.'+(variant==='bounded_markers'?'original':variant));renderer.renderGuideFX=variant==='bounded_markers'?guideBounded:baselineGuide;renderer.renderObjectiveMarker=variant==='bounded_markers'?markerBounded:baselineMarker;
   active=!!profile;records=[];g.finish();const start=performance.now();game.render(12345);const submit=performance.now();g.finish();const end=performance.now();active=false;
   const frame=read(null),light=read(renderer.light);
   if(variant==='original')reference={frame,light};
   const comparison=reference?{frame:diff(frame,reference.frame),light:diff(light,reference.light)}:null;
   const error=g.getError();if(error!==g.NO_ERROR)throw Error('WebGL error '+error);
   return{variant,serialized:!!profile,cpuSubmissionMs:submit-start,completedMs:end-start,draws:records.filter(r=>r.method.startsWith('draw')).length,
    records:profile?records:null,comparison,static:game.staticRefreshStats,errors:game.frameErrorCount};
  },
  restore(){renderer.lightProg=baseline;renderer.renderGuideFX=baselineGuide;renderer.renderObjectiveMarker=baselineMarker;for(const[k,p]of Object.entries(programs))if(k!=='original')g.deleteProgram(p);for(const k of methods){if(originals[k].own)g[k]=originals[k].fn;else delete g[k];}return renderer.lightProg===baseline&&methods.every(k=>g[k]===originals[k].fn);}
 };
 return{programs:Object.keys(programs),sourceShaderShaInput:fs};
}"""

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
 p.add_argument('--chromium');p.add_argument('--angle',default='swiftshader');p.add_argument('--samples',type=int,default=3)
 p.add_argument('--native',nargs='+',default=['640x360','1920x1080']);p.add_argument('--rooms',nargs='+',default=['quiet_nest','copperwater_mills','forest_heart'])
 a=p.parse_args();root=a.root.resolve();a.out.parent.mkdir(parents=True,exist_ok=True)
 spec=importlib.util.spec_from_file_location('perf',root/'tests/current/state_change_performance_415.py');perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
 report={'schema':'relay-moth-frame-work/v1','status':'running','method':__doc__,'started_unix':time.time(),
  'host':{'platform':platform.platform(),'cpu_count':os.cpu_count(),'github_run_id':os.environ.get('GITHUB_RUN_ID')},
  'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
  'source_dirty':bool(subprocess.check_output(['git','status','--porcelain'],cwd=root)),
  'source_sha256':{x.name:digest(x) for x in root.glob('*.js')},'harness_sha256':digest(Path(__file__).resolve()),'cases':[]}
 def save():a.out.write_text(json.dumps(report,indent=2)+'\n')
 save()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root) as base,sync_playwright() as pw:
   for size in a.native:
    w,h=map(int,size.split('x'))
    launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+a.angle,'--enable-unsafe-swiftshader']}
    if a.chromium:launch['executable_path']=a.chromium
    browser=pw.chromium.launch(**launch)
    try:
     context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1)
     page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(180000)
     page.add_init_script('window.requestAnimationFrame=()=>0;')
     page.goto(base+'/index.html',wait_until='load',timeout=120000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=120000)
     installed=page.evaluate(INSTALL);report['shader_sha256']=hashlib.sha256(installed['sourceShaderShaInput'].encode()).hexdigest();report['browser_version']=browser.version
     for key in a.rooms:
      for complete in [False,True]:
       env=page.evaluate('([k,w,h,c])=>__frameWork.enter(k,w,h,c)',[key,w,h,complete]);assert env['native']==[w,h],env
       case={'environment':env,'records':[]};report['cases'].append(case);save()
       for sample in range(a.samples):
        for variant in ['original','saturation','squared_distance','bounded_markers']:
         record=page.evaluate('([v,p])=>__frameWork.render(v,p)',[variant,sample==0]);record['sample']=sample+1;case['records'].append(record);save()
         print(json.dumps({'room':key,'native':[w,h],'complete':complete,'sample':sample+1,'variant':variant,'completedMs':record['completedMs'],'comparison':record['comparison']}),flush=True)
       assert not errors,errors
     report['hooks_restored']=page.evaluate('__frameWork.restore()');assert report['hooks_restored'];save()
    finally:browser.close()
   report['status']='completed';report['candidate_decisions']={v:{'frame_exact':all(r['comparison']['frame']['exact'] for c in report['cases'] for r in c['records'] if r['variant']==v),'light_exact':all(r['comparison']['light']['exact'] for c in report['cases'] for r in c['records'] if r['variant']==v)} for v in ['saturation','squared_distance','bounded_markers']}
 except BaseException as e:report['status']='failed';report['error']=repr(e);raise
 finally:report['finished_unix']=time.time();save()
if __name__=='__main__':main()
