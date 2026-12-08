#!/usr/bin/env python3
"""Exercise ordinary G-panel profile controls, persistence and target recovery in WebGL2.

This is a settings/renderer fixture, not an ordinary-input campaign traversal.
The browser itself clicks and selects the production controls. Scene-state
fixtures and injected allocation failure are declared separately in the report.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--chromium');a=p.parse_args();root=a.root.resolve();a.out.mkdir(parents=True,exist_ok=True)
 spec=importlib.util.spec_from_file_location('perf',root/'tests/current/state_change_performance_415.py');perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
 report={'schema':'relay-moth-graphics-controls/v1','status':'running','started_unix':time.time(),'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'source_sha256':{n:hashlib.sha256((root/n).read_bytes()).hexdigest()for n in ['game.js','index.html','sprite_material.js','surfacefx.js','foliagefx.js']},'checks':[]}
 def save():(a.out/'graphics-controls.json').write_text(json.dumps(report,indent=2)+'\n')
 save()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
   if a.chromium:launch['executable_path']=a.chromium
   browser=pw.chromium.launch(**launch)
   try:
    context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(180000)
    page.goto(base+'/index.html',wait_until='load');page.wait_for_function("document.body.dataset.ready==='1'")
    env=page.evaluate("""()=>{document.querySelector('#app').style.padding='0';Object.assign(document.querySelector('#frame').style,{width:'1920px',height:'1080px',aspectRatio:'auto',border:'0',boxShadow:'none'});game.dismissStory();game.paused=true;game.renderer.configureQuality(game.graphics);game.renderer.resizeToDisplaySize(true);game.bgKey='';game.ensureBackground(true);const g=game.renderer.gl,x=g.getExtension('WEBGL_debug_renderer_info');return{browser:navigator.userAgent,renderer:x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),graphics:{...game.graphics},targets:game.renderer.diagnostics()};}""")
    report['environment']=env;assert env['targets']['native']==[1920,1080];assert env['graphics']['resolutionScale']==1 and env['graphics']['renderQuality']==2
    await_input="""([s,q,w,h])=>game.graphics.resolutionScale===s&&game.graphics.renderQuality===q&&game.renderer.nativeW===w&&game.renderer.nativeH===h"""
    page.evaluate("window.__originalTargets={bg:game.renderer.bgTex,normal:game.renderer.bgNormalTex,spec:game.renderer.bgSpecTex,scene:game.renderer.scene};window.__originalCompleted=[...game.state.completed];")
    page.click('#fxButton');page.wait_for_selector('#graphicsMenu:not(.hidden)')
    page.select_option('[data-gfx="renderQuality"]','1');page.wait_for_function(await_input,arg=[1,1,1920,1080]);page.wait_for_function('game.renderer.light.w===960&&game.renderer.bloomA.w===480')
    state=page.evaluate("""()=>({diagnostics:game.renderer.diagnostics(),staticPreserved:game.renderer.bgTex===__originalTargets.bg&&game.renderer.bgNormalTex===__originalTargets.normal&&game.renderer.bgSpecTex===__originalTargets.spec,scenePreserved:game.renderer.scene===__originalTargets.scene})""");assert state['staticPreserved']and state['scenePreserved'];report['checks'].append({'name':'balanced effects via ordinary select keeps scene and all static textures',**state});save()
    page.select_option('[data-gfx="resolutionScale"]','0.5');page.wait_for_function(await_input,arg=[.5,1,960,540]);page.wait_for_function('game.renderer.light.w===480&&game.renderer.bloomA.w===240')
    report['checks'].append({'name':'scene resolution changes independently of effects','diagnostics':page.evaluate('game.renderer.diagnostics()')});save()
    page.select_option('[data-gfx="renderQuality"]','2');page.wait_for_function(await_input,arg=[.5,2,960,540]);page.wait_for_function('game.renderer.light.w===960&&game.renderer.bloomA.w===480')
    report['checks'].append({'name':'full effects retain selected half scene resolution','diagnostics':page.evaluate('game.renderer.diagnostics()')});save()
    page.reload(wait_until='load');page.wait_for_function("document.body.dataset.ready==='1'")
    persistence=page.evaluate("({scale:game.graphics.resolutionScale,quality:game.graphics.renderQuality,completed:[...game.state.completed]})");assert persistence['scale']==.5 and persistence['quality']==2;report['checks'].append({'name':'preferences survive reopen without reset',**persistence});save()
    recovery=page.evaluate("""()=>{const r=game.renderer,keys=['scene','light','shadowMask','bloomA','bloomB'],before=Object.fromEntries(keys.map(k=>[k,r[k]])),dimensions=[r.nativeW,r.nativeH,r.c.width,r.c.height],old=r.makeTarget,deleted=r.deleteTarget,pending=[];let allocations=0;const released=[];r.configureQuality({resolutionScale:1,renderQuality:0});r.makeTarget=function(...a){if(++allocations===2)throw Error('intentional profile allocation');const t=old.apply(this,a);pending.push(t);return t;};r.deleteTarget=function(t){released.push(t);return deleted.call(this,t);};let error=null;try{r.resizeToDisplaySize(true);}catch(e){error=e.message;}finally{r.makeTarget=old;r.deleteTarget=deleted;}const retained=keys.every(k=>r[k]===before[k])&&JSON.stringify(dimensions)===JSON.stringify([r.nativeW,r.nativeH,r.c.width,r.c.height]),cleaned=pending.every(t=>released.includes(t));r.configureQuality(game.graphics);r.resizeToDisplaySize();return{error,retained,cleaned,glError:r.gl.getError()};}""");assert recovery['error']=='intentional profile allocation'and recovery['retained']and recovery['cleaned']and recovery['glError']==0;report['checks'].append({'name':'injected allocation failure preserves live target set and releases pending resources',**recovery});save()
    page.evaluate('game.renderer.profileWorkEnabled=true');page.wait_for_function('game.renderer.frameWork?.drawCalls>0');meter=page.evaluate('game.renderer.diagnostics()');assert meter['frameWork']['submittedVertices']>0 and meter['frameWork']['uploadBytes']>0
    page.evaluate('game.renderer.profileWorkEnabled=false');page.wait_for_function('game.renderer.frameWork===null');report['checks'].append({'name':'optional real GL submission meter enables and restores',**meter});assert not errors,errors
    report['status']='passed';report['browserVersion']=browser.version;report['errors']=errors
   finally:browser.close()
 except BaseException as e:report['status']='failed';report['error']=repr(e);raise
 finally:report['finished_unix']=time.time();save()
if __name__=='__main__':main()
