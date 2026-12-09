#!/usr/bin/env python3
"""Source-bound WebGL2 art poses and optional genuine natural-frame video.

This is a visual fixture, not a gameplay traversal: completion and room selection
are arranged explicitly. Still poses use controlled scheduling, the production
update and render methods, and a fixed seed. Video uses ordinary RAF timing and
records wall time, simulation advancement, render-entry cadence and backend.
Render calls are not GPU/compositor completion counters.
It cannot establish physical Windows/GPU or independent human acceptance.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,threading,time
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
ROOMS=['lantern_nurseries','signal_gardens','copperwater_mills','mycelial_observatory',
       'sleeping_automata','moonlit_reservoir','relay_cathedral','forest_heart']
SEED="""(()=>{let s=20261208;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};})()"""
SIZE=r"""([w,h])=>{
 const frame=document.querySelector('#frame');document.querySelector('#app').style.padding='0';
 Object.assign(frame.style,{width:w+'px',height:h+'px',aspectRatio:'auto',border:'0',boxShadow:'none'});
 game.renderer.resizeToDisplaySize(true);game.bgKey='';game.ensureBackground(true);
 const g=game.renderer.gl,e=g.getExtension('WEBGL_debug_renderer_info');
 return{native:[game.renderer.nativeW,game.renderer.nativeH],logical:[640,360],graphics:{...game.graphics},
  renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),version:g.getParameter(g.VERSION)};
}"""
POSE=r"""({key,restored,controlled})=>{
 const i=game.storyData.rooms.findIndex(r=>r.key===key);if(i<0)throw Error(key);
 const selected=game.storyData.rooms.slice(0,i+(restored?1:0));
 game.state.completed=new Set(selected.flatMap(r=>r.objects.map(o=>o.object_id)));
 game.state.shown=new Set(game.storyData.rooms.map(r=>r.key));
 game.state.moths=new Set();game.state.robots=new Set(['pip']);
 const conclusion=game.storyData.campaign?.completion_object;
 // This arranged restored pose is settled postgame; ordinary-input ending tests live in the campaign harness.
 game.state.endings=new Set(restored&&conclusion&&game.state.completed.has(conclusion)?[conclusion]:[]);
 game.forestLife?.memory?.clear();game.keys.clear();game.rebuildFlock();game.enterRoom(i,null);
 for(const id of ['storyModal','helpModal','graphicsMenu','colourLab','advancedLut','levelMenu','lutMixer'])document.getElementById(id)?.classList.add('hidden');
 game.paused=false;game.pendingRoomTransition=null;game.updateUI();
 if(controlled){for(let n=0;n<120;n++)game.update(1/60,1000+n*1000/60);game.render(3000);game.renderer.gl.finish();}
 if(game.renderer.gl.getError()!==0)throw Error('WebGL error');
 return{room:key,restored,position:[game.x,game.y],simulation:game.forestLife?.time,
  completed:[...game.state.completed],endings:[...game.state.endings],nodes:game.forestLife?.nodes.map(n=>({id:n.id,active:n.active,activation:n.activation})),
  presentation:RelayForestPresentation.diagnostics(game.forestLife),errors:game.frameErrorCount||0};
}"""

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def server(root):
 spec=importlib.util.spec_from_file_location('art_review_server',root/'relay_moth_server.py')
 module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
 srv=module.BoundedThreadingHTTPServer(('127.0.0.1',0),module.Handler)
 threading.Thread(target=srv.serve_forever,daemon=True).start();return srv
def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--root',type=Path,default=ROOT);parser.add_argument('--out',type=Path,required=True)
 parser.add_argument('--chromium',help='Executable override; otherwise use installed Playwright Chromium');parser.add_argument('--angle',default='swiftshader')
 parser.add_argument('--rooms',nargs='+',default=ROOMS);parser.add_argument('--sizes',nargs='+',default=['640x360'])
 parser.add_argument('--motion-room',default='copperwater_mills');parser.add_argument('--motion-seconds',type=int,default=0)
 args=parser.parse_args();root=args.root.resolve();out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
 report={'schema':'relay-moth-visual-review/v1','method':__doc__,'started':time.time(),'captures':[],'motion':None,
  'harness_sha256':digest(Path(__file__)),'commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
  'tree':subprocess.check_output(['git','rev-parse','HEAD^{tree}'],cwd=root,text=True).strip(),
  'dirty':bool(subprocess.check_output(['git','status','--porcelain'],cwd=root)),
  'source_sha256':{p.relative_to(root).as_posix():digest(p) for p in
   sorted(root.glob('*.js'))+sorted(root.glob('*.json'))+[root/'index.html',root/'style.css']+
   sorted((root/'assets').glob('forest_*.png'))},'errors':[]}
 from playwright.sync_api import sync_playwright
 srv=server(root);url=f'http://127.0.0.1:{srv.server_address[1]}/index.html'
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+args.angle,'--enable-unsafe-swiftshader'])
   report['browser']=browser.version
   for size in args.sizes:
    w,h=map(int,size.split('x'));context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1)
    page=context.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
    page.add_init_script(SEED+';window.requestAnimationFrame=()=>1;')
    page.goto(url,wait_until='load',timeout=180000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=180000)
    report.setdefault('environments',{})[size]=page.evaluate(SIZE,[w,h])
    for key in args.rooms:
     for restored in [False,True]:
      pose=page.evaluate(POSE,{'key':key,'restored':restored,'controlled':True})
      name=f'{size}-{key}-'+('restored' if restored else 'dormant')+'.png'
      page.locator('#frame').screenshot(path=str(out/name),animations='disabled')
      pose.update(file=name,sha256=digest(out/name));report['captures'].append(pose)
      print('CAPTURE',name,flush=True)
      (out/'visual-review.json').write_text(json.dumps(report,indent=2)+'\n')
    context.close()
   if args.motion_seconds>0:
    context=browser.new_context(viewport={'width':640,'height':360},device_scale_factor=1,
      record_video_dir=str(out/'video'),record_video_size={'width':640,'height':360})
    page=context.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)));page.add_init_script(SEED)
    page.goto(url,wait_until='load',timeout=180000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=180000)
    environment=page.evaluate(SIZE,[640,360]);pose=page.evaluate(POSE,{'key':args.motion_room,'restored':True,'controlled':False})
    page.evaluate("""()=>{const render=game.render;window.artMotion={started:performance.now(),simulationStart:game.forestLife.time,intervals:[],cpu:[],last:null,frames:0};game.render=function(...a){const t=performance.now(),m=artMotion;try{return render.apply(this,a)}finally{m.frames++;if(m.last!==null&&m.intervals.length<20000)m.intervals.push(t-m.last);if(m.cpu.length<20000)m.cpu.push(performance.now()-t);m.last=t;}};}""")
    end=time.time()+args.motion_seconds
    while time.time()<end:page.wait_for_timeout(min(1000,max(1,int((end-time.time())*1000))))
    report['motion']=page.evaluate("""()=>({...artMotion,wallMs:performance.now()-artMotion.started,simulationEnd:game.forestLife.time,errors:game.frameErrorCount||0,presentation:RelayForestPresentation.diagnostics(game.forestLife)})""")
    report['motion'].update(environment=environment,fixture=pose,frame_count_kind='Production render invocations reached through natural RAF; not GPU/compositor completions.',recording='Natural RAF render-entry intervals and genuine browser video, including stalls; no forced ticks or frame interpolation. Capture overhead is included.')
    video=page.video;context.close();report['motion']['video']=str(Path(video.path()).relative_to(out))
   browser.close()
  motion_ok=not args.motion_seconds or bool(report['motion'] and report['motion']['errors']==0 and report['motion']['frames']>=2 and report['motion']['intervals'])
  expected_captures=len(args.sizes)*len(args.rooms)*2
  report['passed']=not report['errors'] and len(report['captures'])==expected_captures and all(x['errors']==0 for x in report['captures']) and motion_ok
 except Exception as error:
  report['failure']={'type':type(error).__name__,'message':str(error)}
  raise
 finally:
  srv.shutdown();report['duration_seconds']=time.time()-report['started'];(out/'visual-review.json').write_text(json.dumps(report,indent=2)+'\n')
 if not report.get('passed'):raise SystemExit('Visual fixture contains runtime errors')
if __name__=='__main__':main()
