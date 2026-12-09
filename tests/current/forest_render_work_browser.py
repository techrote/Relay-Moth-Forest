#!/usr/bin/env python3
"""Production original/optimized rendering parity under fixed visual inputs.

The production reference switch selects the original light program and unbounded
guide/objective draws. The optimized path uses the actual shipped methods. The
clock/readback mechanics come from the isolated experiment, but temporary shader
variants are never selected. These are renderer fixtures, not a campaign route.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,os,platform,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);out=importlib.util.module_from_spec(spec);spec.loader.exec_module(out);return out
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True);p.add_argument('--chromium');p.add_argument('--browser',choices=['chromium','firefox'],default='chromium');p.add_argument('--rooms',nargs='+');p.add_argument('--native',nargs='+',default=['640x360','1920x1080']);a=p.parse_args();root=a.root.resolve();a.out.parent.mkdir(parents=True,exist_ok=True)
 experiment=module('frame_work',root/'tools/forest_frame_work_diagnostic.py');perf=module('events',root/'tests/current/state_change_performance_415.py')
 report={'schema':'relay-moth-production-render-work/v1','status':'running','method':__doc__,'started_unix':time.time(),'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'source_dirty':bool(subprocess.check_output(['git','status','--porcelain'],cwd=root)),'source_sha256':{str(f.relative_to(root)):hashlib.sha256(f.read_bytes()).hexdigest()for f in list(root.glob('*.js'))+[root/'index.html',root/'relay_moth_story.json',root/'relay_moth_maps.json']},'harness_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'cases':[]}
 def save():a.out.write_text(json.dumps(report,indent=2)+'\n')
 save()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
   if a.browser=='firefox':
    assert not a.chromium,'A Chromium executable override cannot select Firefox'
    prefs={'webgl.force-enabled':True,'webgl.enable-webgl2':True,'webgl.disabled':False}
    launch={'headless':False,'firefox_user_prefs':prefs};report['firefox_preferences']=prefs
   elif a.chromium:launch['executable_path']=a.chromium
   report['browser_family']=a.browser
   browser=getattr(pw,a.browser).launch(**launch)
   try:
    context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1);page=context.new_page();page.set_default_timeout(180000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script('window.requestAnimationFrame=()=>0;')
    page.goto(base+'/index.html',wait_until='load',timeout=120000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100)
    report['browser_version']=browser.version
    page.evaluate("()=>{game.dismissStory();game.paused=true;game.updateUI();}")
    page.locator('#fxButton').click();control=page.locator('[data-gfx=referenceRendering]');control.check()
    assert page.evaluate("game.graphics.referenceRendering===true&&JSON.parse(localStorage.getItem('relayMothGraphics400')).referenceRendering===true")
    control.uncheck();assert page.evaluate("game.graphics.referenceRendering===false");page.keyboard.press('Escape');report['ordinaryReferenceControl']=True
    page.evaluate(experiment.INSTALL)
    rooms=a.rooms or page.evaluate('game.storyData.rooms.map(r=>r.key)')
    for size in a.native:
     w,h=map(int,size.split('x'))
     for key in rooms:
      for completed in [False,True]:
       env=page.evaluate('([key,w,h,c])=>__frameWork.enter(key,w,h,c)',[key,w,h,completed]);assert env['native']==[w,h]
       case={'environment':env,'records':[]};report['cases'].append(case);save()
       for name,reference,variant in [('reference',True,'original'),('reference-control',True,'original_control'),('optimized',False,'original_control')]:
        page.evaluate('(value)=>{game.graphics.referenceRendering=value;}',reference)
        record=page.evaluate('(variant)=>__frameWork.render(variant,false)',variant);record['productionMode']=name;case['records'].append(record);save()
        assert record['comparison']['frame']['exact'] and record['comparison']['light']['exact'],(key,size,completed,name,record['comparison'])
        assert not record['errors']and not errors,errors
       print(json.dumps({'room':key,'native':[w,h],'complete':completed,'exact':True,'referenceReadbackMs':case['records'][1]['readbackInclusiveMs'],'optimizedReadbackMs':case['records'][2]['readbackInclusiveMs']}),flush=True)
    report['hooks_restored']=page.evaluate('__frameWork.restore()');assert report['hooks_restored'];report['errors']=errors;assert not errors;report['status']='passed'
   finally:browser.close()
 except BaseException as error:report['status']='failed';report['error']=repr(error);raise
 finally:report['finished_unix']=time.time();save()
if __name__=='__main__':main()
