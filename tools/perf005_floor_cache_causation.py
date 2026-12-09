#!/usr/bin/env python3
"""Counterbalanced same-source floor-cache causation and small-edit control.

Uses the unmodified production state-change scenarios and all their work/parity
assertions. The only temporary hook ANDs the production floor enable request with
a diagnostic on/off flag; all graphics, UI, canvas policy and native dimensions
stay identical. Browser lifetime bounds the hook. This never changes the frozen
selected-policy oracle. Complete event, first following marker and actual RAF
gap are retained separately. A successful run is not a no-regression assertion.
"""
from __future__ import annotations
import argparse,hashlib,importlib.util,json,time
from pathlib import Path
from types import SimpleNamespace
ROOT=Path(__file__).resolve().parents[1]
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True);p.add_argument('--chromium',default='/usr/bin/chromium');p.add_argument('--samples',type=int,default=5);a=p.parse_args();root=a.root.resolve()
 spec=importlib.util.spec_from_file_location('event_reference',root/'tests/current/state_change_performance_415.py');perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
 original=perf.SCENARIO_JS;needle='async (name) => {';assert original.count(needle)==1
 perf.SCENARIOS=['editor-decor','editor-objective','editor-grass','editor-water','editor-path','control-full-static']
 report={'schema':'relay-moth-floor-cache-causal-controls/v1','status':'running','method':__doc__,'started_unix':time.time(),'source':perf.source_identity(root),'harness_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'runs':[],'comparison':[]}
 a.out.parent.mkdir(parents=True,exist_ok=True)
 def save():a.out.write_text(json.dumps(report,indent=2)+'\n')
 save()
 try:
  for order,modes in enumerate([['disabled','enabled'],['enabled','disabled']]):
   for mode in modes:
    enabled='true'if mode=='enabled'else'false'
    perf.SCENARIO_JS=("async(name)=>{const painter=game.painter,originalSet=painter.setFloorSnapshotEnabled;let record=null;"+
     "painter.setFloorSnapshotEnabled=function(value){return originalSet.call(this,value&&"+enabled+");};"+
     "try{painter.setFloorSnapshotEnabled("+enabled+");record=await ("+original+")(name);return record;}"+
     "finally{painter.setFloorSnapshotEnabled=originalSet;if(record)record.floorHookRestored=painter.setFloorSnapshotEnabled===originalSet;}}")
    args=SimpleNamespace(samples=a.samples,throttles=[1.0,4.0],chromium=a.chromium,viewport_width=1280,viewport_height=800)
    result=perf.measure_source(args,root,validate_static=True)
    report['runs'].append({'order':order+1,'mode':mode,'data':result});save()
    for run in result['runs']:
     assert run['environment']['browserVersion']=='158.0.8127.0',run['environment']
     assert run['environment']['graphics']['referenceRendering']is False
     full=run['scenarios']['control-full-static']
     for record in full['records']:
      assert record['floorHookRestored']
      d=record['staticDiagnostics'];assert d['colorSyncReads']==19 and d['uploadCalls']==3
      assert d['floorReplayCells']==(0 if mode=='enabled'else 760),d
      assert d['floorSnapshot']['entries']==(1 if mode=='enabled'else 0),d
    print(json.dumps({'order':order+1,'mode':mode,'complete':True}),flush=True)
  for order in [1,2]:
   off=next(r['data']for r in report['runs']if r['order']==order and r['mode']=='disabled')
   on=next(r['data']for r in report['runs']if r['order']==order and r['mode']=='enabled')
   for before,after in zip(off['runs'],on['runs']):
    for key in perf.SCENARIOS:
     b=before['scenarios'][key]['summary'];c=after['scenarios'][key]['summary']
     report['comparison'].append({'order':order,'throttle':after['cpuThrottle'],'scenario':key,'disabled':b,'enabled':c})
  report['status']='passed'
 except BaseException as e:report['status']='failed';report['error']=repr(e);raise
 finally:perf.SCENARIO_JS=original;report['finished_unix']=time.time();save()
if __name__=='__main__':main()
