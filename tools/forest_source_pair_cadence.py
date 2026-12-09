#!/usr/bin/env python3
"""Paired complete-source natural-RAF comparison of Renaissance 001 and 002.

This is a renderer fixture with explicitly completed story/moth/companion state,
not ordinary-input campaign evidence. Both exact sources run in the same browser
process and environment, one active page at a time, at native 1920x1080 with full
effect quality. Order is reversed for the second pair. The existing simulation
clamp and natural animation scheduler are untouched. No synchronous GPU finish
or readback is inserted in a timed cohort.
"""
from __future__ import annotations
import argparse, contextlib, hashlib, importlib.util, json, os, platform, subprocess, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
PREDECESSOR = '8c96037297b322bd1bd9798701a6e92b2912920f'

def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    out = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(out)
    return out

def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024*1024), b''):
            h.update(block)
    return h.hexdigest()

def identity(root):
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=root, text=True).strip()
    names = list(root.glob('*.js')) + list(root.glob('*.json')) + [root/'index.html', root/'style.css'] + sorted((root/'assets').glob('*.png'))
    return {'commit':git('rev-parse','HEAD'), 'tree':git('rev-parse','HEAD^{tree}'),
            'dirty':bool(git('status','--porcelain')),
            'sha256':{str(p.relative_to(root)):digest(p) for p in names}}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--before',type=Path,required=True)
    p.add_argument('--after',type=Path,default=ROOT)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--frames',type=int,default=40)
    p.add_argument('--rounds',type=int,default=2)
    p.add_argument('--rooms',nargs='+',default=['quiet_nest','copperwater_mills','forest_heart'])
    a=p.parse_args()
    if a.frames < 30 or a.rounds < 2:
        raise SystemExit('At least 30 frames and two counterbalanced rounds required')
    roots={'001':a.before.resolve(),'002':a.after.resolve()}
    profile=module('source_pair_profile',ROOT/'tools/living_forest_performance.py')
    server=module('source_pair_server',ROOT/'tests/current/state_change_performance_415.py')
    identities={key:identity(root) for key,root in roots.items()}
    assert identities['001']['commit']==PREDECESSOR,identities['001']['commit']
    assert not any(v['dirty'] for v in identities.values()),'Source checkout is dirty'
    a.out.parent.mkdir(parents=True,exist_ok=True)
    report={'schema':'relay-moth-complete-source-pair/v1','status':'running',
            'method':__doc__,'started_unix':time.time(),'sources':identities,
            'harness_sha256':digest(Path(__file__)),
            'host':{'platform':platform.platform(),'cpu_count':os.cpu_count(),'github_run_id':os.environ.get('GITHUB_RUN_ID')},
            'display':[1920,1080],'device_scale_factor':1,'frames_requested':a.frames,'rounds':a.rounds,
            'fixture':'All story objectives, collected moths, recruited robots and ending acknowledgments are explicitly seeded before measurement through declared renderer setup. No campaign-completion claim.',
            'timing_scope':'Natural-RAF production render-entry intervals, CPU update/submission, wall and simulation advancement. These are not measured display scanout or GPU-completion timestamps.',
            'entry_scope':'Observed synchronous enterRoom duration and first subsequent render-submission marker include the preceding live workload; neither is a forced GPU-completion or displayed-frame measurement.',
            'tail_limit':'Approximately 39 intervals per 40-frame cohort; raw samples and ranges retained. p99 is descriptive and has weak support at this sample size.',
            'cases':[],'errors':[]}
    def journal():
        temporary=a.out.with_suffix('.writing.json')
        temporary.write_text(json.dumps(report,indent=2)+'\n')
        temporary.replace(a.out)
    journal()
    from playwright.sync_api import sync_playwright
    try:
        with contextlib.ExitStack() as stack, sync_playwright() as pw:
            urls={key:stack.enter_context(server.local_server(root)) for key,root in roots.items()}
            browser=pw.chromium.launch(headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            report['browser_version']=browser.version
            try:
                for round_index in range(a.rounds):
                    order=['001','002'] if round_index%2==0 else ['002','001']
                    for label in order:
                        context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1)
                        page=context.new_page()
                        errors=[]
                        page.on('pageerror',lambda error:errors.append(str(error)))
                        page.set_default_timeout(240000)
                        try:
                            page.goto(urls[label]+'/index.html',wait_until='load',timeout=120000)
                            page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=120000)
                            # This is explicit fixture state, never a purported input trace.
                            page.evaluate("()=>{for(const id of [game.storyData.campaign?.completion_object,...game.storyData.rooms.flatMap(r=>r.objects.filter(o=>o.kind==='dawn').map(o=>o.object_id))].filter(Boolean))game.state.endings?.add(id);}")
                            env=page.evaluate(profile.PREPARE,[1920,1080])
                            assert env['native']==[1920,1080],env
                            if label=='002':
                                assert env['graphics']['resolutionScale']==1 and env['graphics']['renderQuality']==2
                                assert env['graphics']['referenceRendering'] is False
                            page.evaluate(profile.INSTALL)
                            cdp=context.new_cdp_session(page)
                            cdp.send('Performance.enable')
                            def memory():
                                m={row['name']:row['value'] for row in cdp.send('Performance.getMetrics')['metrics']}
                                return {k:m.get(k) for k in ['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents','Frames']}
                            for room in a.rooms:
                                entry=page.evaluate('(key)=>__livingPerf.enter(key)',room)
                                page.wait_for_function('__livingPerf.probe.firstFrameAfterEntry!==null',polling=100)
                                page.evaluate('__livingPerf.start()')
                                page.wait_for_function('__livingPerf.probe.frames>=12&&__livingPerf.state().elapsedMs>=8000',polling=100)
                                warm=page.evaluate('__livingPerf.stop()')
                                activity=page.evaluate("()=>({modal:game.isModal(),paused:!!game.paused,encounter:!!game.forestEncounters?.active})")
                                assert not any(activity.values()),activity
                                before=page.evaluate('__livingPerf.start()')
                                case={'round':round_index+1,'source':label,'room':room,'environment':env,
                                      'entry':{**entry,**page.evaluate('__livingPerf.entry()')},
                                      'warmup':{'frames':warm['frames'],'wallMs':warm['elapsedMs']},
                                      'before':before,'beforeMemory':memory(),'activityBefore':activity}
                                report['cases'].append(case)
                                journal()
                                page.wait_for_function('(n)=>__livingPerf.probe.frames>=n',arg=a.frames,polling=100)
                                record=page.evaluate('__livingPerf.stop()')
                                case['record']=record
                                case['afterMemory']=memory()
                                case['summary']=profile.summarize(record)
                                case['wallSeconds']=record['elapsedMs']/1000
                                case['simulationSeconds']=record['simulationTime']-before['simulationTime']
                                assert case['simulationSeconds']>0,'Inert simulation is not an active renderer cohort'
                                assert record['native']==[1920,1080] and record['room']==room
                                assert record['rendererErrors']==0 and not errors,errors
                                assert record['staticBuilds']==0 and all(v==0 for v in record['glCounts'].values())
                                assert record['texturesUnchanged'] and not record['retainedCurrentStatic'] and not record['retainedMaterialMaps']
                                assert not any(record['droppedSamples'].values())
                                print(json.dumps({'round':round_index+1,'source':label,'room':room,
                                      'summary':case['summary'],'wallSeconds':case['wallSeconds'],
                                      'simulationSeconds':case['simulationSeconds'],'entry':case['entry']}),flush=True)
                                journal()
                            page.evaluate('__livingPerf.restore()')
                        finally:
                            report['errors'].extend(errors)
                            context.close()
                assert not report['errors']
                report['pairs']=[]
                for round_index in range(a.rounds):
                    for room in a.rooms:
                        pair={c['source']:c for c in report['cases'] if c['round']==round_index+1 and c['room']==room}
                        old=pair['001']['summary']['frameIntervalMs']
                        new=pair['002']['summary']['frameIntervalMs']
                        report['pairs'].append({'round':round_index+1,'room':room,'001':old,'002':new,
                                                'medianChangePercent':(new['median']/old['median']-1)*100})
                report['status']='passed'
            finally:
                browser.close()
    except BaseException as error:
        report['status']='failed'
        report['error']=repr(error)
        raise
    finally:
        report['finished_unix']=time.time()
        journal()
if __name__=='__main__':
    main()
