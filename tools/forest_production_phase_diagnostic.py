#!/usr/bin/env python3
"""Production pass attribution using actual driver elapsed queries when available.

Fixed visual input, exact original-to-original and original-to-optimized pixel
controls, full readback-inclusive event, and a separate asynchronous fence stay
distinct. Query results are collected only after yielding for the later fence.
No CPU finish-return marker is interpreted as completed GPU work or scanout.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,subprocess,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True);p.add_argument('--chromium');a=p.parse_args();root=a.root.resolve()
 frame=module('frame_probe',Path(__file__).with_name('forest_frame_work_diagnostic.py'));perf=module('events',root/'tests/current/state_change_performance_415.py')
 install=frame.INSTALL
 early="const validated=nativeNow(),gpuDisjoint=resolveQueries();"
 late="const fence=profile?await fenceObservation():null;"
 assert install.count(early)==1 and install.count(late)==1
 install=install.replace(early,"const validated=nativeNow();").replace(late,late+"const gpuDisjoint=resolveQueries();")
 restore="restore(){renderer.lightProg=baseline;"
 assert install.count(restore)==1
 install=install.replace(restore,"restore(){for(const {query}of queries)g.deleteQuery(query);queries=[];renderer.lightProg=baseline;")
 report={'schema':'relay-moth-production-pass-attribution/v1','status':'running','method':__doc__,'started_unix':time.time(),
 'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'source_sha256':{f.name:hashlib.sha256(f.read_bytes()).hexdigest()for f in root.glob('*.js')},'harness_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'cases':[]}
 a.out.parent.mkdir(parents=True,exist_ok=True)
 def save():a.out.write_text(json.dumps(report,indent=2)+'\n')
 save()
 from playwright.sync_api import sync_playwright
 try:
  with perf.local_server(root)as base,sync_playwright()as pw:
   options={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
   if a.chromium:options['executable_path']=a.chromium
   browser=pw.chromium.launch(**options)
   try:
    context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1);context.add_init_script('window.requestAnimationFrame=()=>0;')
    page=context.new_page();page.set_default_timeout(180000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/index.html',wait_until='load',timeout=120000);page.wait_for_function("document.body.dataset.ready==='1'",polling=100)
    page.evaluate(install);report['browser_version']=browser.version
    for room in ['quiet_nest','copperwater_mills','forest_heart']:
     for complete in [False,True]:
      environment=page.evaluate('([room,complete])=>__frameWork.enter(room,1920,1080,complete)',[room,complete])
      assert environment['native']==[1920,1080]
      case={'environment':environment,'records':[]};report['cases'].append(case);save()
      for mode,reference,variant in [('reference',True,'original'),('reference-control',True,'original_control'),('optimized',False,'original_control')]:
       page.evaluate('(v)=>{game.graphics.referenceRendering=v;}',reference)
       record=page.evaluate('(variant)=>__frameWork.render(variant,true)',variant);record['productionMode']=mode
       record['passTotals']={}
       for draw in record['records']:
        if not draw['method'].startswith('draw'):continue
        totals=record['passTotals'].setdefault(draw['program'],{'drawCalls':0,'cpuSubmitMs':0,'availableElapsedNs':0,'availableQueries':0,'statuses':{}})
        totals['drawCalls']+=1;totals['cpuSubmitMs']+=draw['cpuSubmitMs'];status=draw['gpuTimerStatus'];totals['statuses'][status]=totals['statuses'].get(status,0)+1
        if status=='available':totals['availableElapsedNs']+=draw['gpuElapsedNs'];totals['availableQueries']+=1
       case['records'].append(record);save()
       assert record['comparison']['frame']['exact'] and record['comparison']['light']['exact'],record['comparison']
       assert not errors and not record['errors'],errors
       print(json.dumps({'room':room,'completed':complete,'mode':mode,'readbackInclusiveMs':record['readbackInclusiveMs'],'fence':record['fence'],'gpuDisjoint':record['gpuDisjoint'],'passes':record['passTotals']}),flush=True)
    report['hooksRestored']=page.evaluate('__frameWork.restore()');assert report['hooksRestored'];report['pageErrors']=errors;report['status']='passed'
   finally:browser.close()
 except BaseException as e:report['status']='failed';report['error']=repr(e);raise
 finally:report['finished_unix']=time.time();save()
if __name__=='__main__':main()
