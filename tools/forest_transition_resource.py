#!/usr/bin/env python3
"""Natural-frame resource review across ordinary room, graphics and editor menus.

All-completed story/moth/recruitment state and acknowledged expanded ending are an explicit renderer fixture before
measurement. Thereafter room selection, resolution/effect choices and F2 open/
close use ordinary production controls. This is not campaign completion, physical
HID, GPU completion or display-scanout evidence. No RAF/timestep replacement.
"""
from __future__ import annotations
import argparse, hashlib, importlib.util, json, os, platform, subprocess, time
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
def module(name,path):
    spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

STATE=r"""()=>{
 const g=game,r=g.renderer,p=__livingPerf.state(),floor=g.painter.floorSnapshotDiagnostics?.()||null;
 const water=r.surfaceFX?.water?.diagnostics?.()||null;
 return{...p,floor,water,graphics:{...g.graphics},modal:g.isModal(),paused:g.paused,editor:rmfEditor.active,
  progress:{completed:[...g.state.completed].sort(),moths:[...g.state.moths].sort(),robots:[...g.state.robots].sort()},
  acceptedFrames:g.profiler.recordFrames,appliedSimulationSeconds:g.profiler.recordSimulationSeconds,
  waterBoundsAvailable:typeof RelaySurfaceFX.WaterCoverage==='function',
  surfaceErrors:r.surfaceFX?.errors?.slice()||[]};
}"""

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--seconds',type=float,default=180);p.add_argument('--cycles',type=int,default=3)
    p.add_argument('--chromium');p.add_argument('--angle',default='swiftshader')
    a=p.parse_args();root=a.root.resolve();assert a.seconds>=60 and 2<=a.cycles<=6
    perf=module('transition_native_perf',root/'tests/current/state_change_performance_415.py')
    live=module('transition_live_perf',root/'tools/living_forest_performance.py')
    a.out.parent.mkdir(parents=True,exist_ok=True)
    git=lambda *args:subprocess.check_output(['git',*args],cwd=root,text=True).strip()
    report={'schema':'relay-moth-transition-resource/v1','status':'running','method':__doc__,
      'source_commit':git('rev-parse','HEAD'),'source_tree':git('rev-parse','HEAD^{tree}'),'source_dirty':bool(git('status','--porcelain')),
      'manifest_sha256':sha(root/'SHA256SUMS.txt'),'harness_sha256':sha(Path(__file__).resolve()),
      'host':{'platform':platform.platform(),'python':platform.python_version(),'cpu_count':os.cpu_count(),'run_id':os.environ.get('GITHUB_RUN_ID')},
      'requested_seconds':a.seconds,'cycles':a.cycles,'rooms':['quiet_nest','lantern_nurseries','copperwater_mills','forest_heart'],
      'fixture':'All completion, collection, recruitment and expanded-ending acknowledgment state is explicitly seeded before recording. Menu-driven revisits only; not a campaign traversal.',
      'scope':'Natural production render-entry intervals and owner accepted-RAF/applied-simulation counters; no display-completion or hardware-FPS claim.',
      'windows':[],'errors':[],'external_requests':[]}
    assert not report['source_dirty']
    def journal():
        tmp=a.out.with_suffix('.writing.json');tmp.write_text(json.dumps(report,indent=2)+'\n');tmp.replace(a.out)
    journal()
    from playwright.sync_api import sync_playwright
    try:
        with perf.local_server(root)as base,sync_playwright()as pw:
            launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle='+a.angle,'--enable-unsafe-swiftshader']}
            if a.chromium:launch['executable_path']=a.chromium
            browser=pw.chromium.launch(**launch)
            try:
                context=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1,accept_downloads=True)
                page=context.new_page();page.set_default_timeout(240000)
                page.on('pageerror',lambda e:report['errors'].append(str(e)))
                page.on('request',lambda request:report['external_requests'].append(request.url)if request.url.startswith(('http://','https://'))and not request.url.startswith(base+'/')else None)
                page.goto(base+'/index.html',wait_until='load')
                page.wait_for_function("document.body.dataset.ready==='1'",polling=100)
                prepare=live.PREPARE.replace('game.state.shown=new Set', "game.state.endings.add(game.storyData.campaign.completion_object);game.state.shown=new Set")
                env=page.evaluate(prepare,[1920,1080]);env['browserVersion']=browser.version
                assert env['native']==[1920,1080]
                assert page.evaluate('!game.isModal()&&!game.paused&&!game.forestEncounters.active')
                report['environment']=env
                progress=page.evaluate("()=>({completed:[...game.state.completed].sort(),moths:[...game.state.moths].sort(),robots:[...game.state.robots].sort()})")
                original_maps=page.evaluate('JSON.stringify(game.maps)')
                page.evaluate(live.INSTALL)
                cdp=context.new_cdp_session(page);cdp.send('Performance.enable')
                def memory():
                    vals={x['name']:x['value']for x in cdp.send('Performance.getMetrics')['metrics']}
                    return{k:vals.get(k)for k in ['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents','Frames']}
                page.click('#fxButton');page.locator('[data-profiler="record"]').click();page.locator('[data-close="graphicsMenu"]').click()
                report['before']=page.evaluate('__livingPerf.start()');report['before_memory']=memory();started=time.monotonic()
                def sample(label):
                    state=page.evaluate(STATE);samples=page.evaluate('__livingPerf.drain()')
                    assert state['progress']==progress and state['rendererErrors']==0 and not state['surfaceErrors'],state
                    assert not state['retainedCurrentStatic']and not state['retainedMaterialMaps']
                    assert state['floor']and state['floor']['entries']<=1 and 0<=state['floor']['bytes']<=33177600
                    if state['floor']['entries']:
                        assert state['floor']['native']==state['native']
                        assert state['floor']['bytes']==4*state['native'][0]*state['native'][1]
                    assert state['cache']['tints']<=96 and state['cache']['normalTransforms']<=96
                    if state['waterBoundsAvailable']:
                        coverage=state['water']['drawCoverage'];assert coverage and not state['water']['drawCoverageError']
                        assert coverage['bytes']==4*sum(coverage['field'])
                    limits=state['presentation']['limits'];population=state['population']
                    assert population['residents']<=limits['residents']and population['wildlife']<=limits['wildlife']and population['moths']<=limits['moths']and population['followers']<=limits['companions']
                    report['windows'].append({'label':label,'wall_seconds':time.monotonic()-started,'state':state,'memory':memory(),'samples':samples})
                    journal();return state
                for cycle in range(a.cycles):
                    scale='0.6666666666666666'if cycle%2 else'1';quality='1'if cycle%2 else'2'
                    page.click('#fxButton')
                    page.locator('[data-gfx="renderQuality"]').select_option(quality)
                    page.locator('[data-gfx="resolutionScale"]').select_option(scale)
                    page.locator('[data-close="graphicsMenu"]').click()
                    expected=[1280,720]if cycle%2 else[1920,1080]
                    page.wait_for_function('dims=>game.renderer.nativeW===dims[0]&&game.renderer.nativeH===dims[1]',arg=expected,polling=100)
                    for room in report['rooms']:
                        index=page.evaluate('key=>game.storyData.rooms.findIndex(r=>r.key===key)',room)
                        page.click('#levelButton');page.locator('#levelList button').nth(index).click()
                        page.wait_for_function('key=>game.room.key===key&&game.renderer.backgroundReady&&!game.isModal()',arg=room,polling=100)
                        count=page.evaluate('__livingPerf.probe.frames')
                        page.wait_for_function('n=>__livingPerf.probe.frames>=n+8',arg=count,polling=100)
                        page.locator('#game').focus();page.keyboard.press('F2');page.wait_for_function('rmfEditor.active',polling=100)
                        page.click('#editorClose');page.wait_for_function('!rmfEditor.active',polling=100)
                        state=sample('cycle-'+str(cycle+1)+'-'+room)
                        assert not state['modal']and not state['paused']and not state['editor']
                # Restore full/native through normal controls before final ownership checks.
                page.click('#fxButton')
                page.locator('[data-gfx="renderQuality"]').select_option('2')
                page.locator('[data-gfx="resolutionScale"]').select_option('1')
                page.locator('[data-close="graphicsMenu"]').click()
                page.wait_for_function('game.renderer.nativeW===1920&&game.renderer.nativeH===1080',polling=100)
                while time.monotonic()-started<a.seconds:
                    page.wait_for_timeout(min(5000,max(1,(a.seconds-(time.monotonic()-started))*1000)))
                    sample('steady-postgame')
                sample('final')
                final=page.evaluate('__livingPerf.stop()')
                report['measurement_wall_seconds']=time.monotonic()-started
                report['final_gl_error']=page.evaluate('game.renderer.gl.getError()');assert report['final_gl_error']==0
                for key in ['renderSamples','updateSamples','lifeSamples']:
                    final[key]=[item for window in report['windows']for item in window['samples'][key]]+final[key]
                report['record']=final;report['summary']=live.summarize(final);report['after_memory']=memory()
                assert final['glCounts']['createTexture']==final['glCounts']['deleteTexture'],final['glCounts']
                assert final['glCounts']['createBuffer']==final['glCounts']['deleteBuffer'],final['glCounts']
                assert not any(final['droppedSamples'].values())
                page.click('#fxButton')
                with page.expect_download()as download_info:page.locator('[data-profiler="save"]').click()
                download=download_info.value;destination=a.out.parent/Path(download.suggested_filename).name;download.save_as(destination)
                owner=json.loads(destination.read_text())
                report['owner_timing']={'file':destination.name,'sha256':sha(destination),'accepted_frames':owner['totalFrames'],'applied_simulation_seconds':owner['totalSimulationSeconds'],'wall_seconds':owner['wallSeconds'],'events':len(owner['events']),'dropped_frames':owner['sampleScope']['droppedOldest']}
                assert owner['totalSimulationSeconds']>0 and owner['wallSeconds']>=owner['totalSimulationSeconds']
                assert page.evaluate('JSON.stringify(game.maps)')==original_maps
                assert not report['errors']and not report['external_requests']
                page.locator('[data-close="graphicsMenu"]').click();page.screenshot(path=str(a.out.parent/'transition-resource-final.png'))
                report['capture']={'file':'transition-resource-final.png','sha256':sha(a.out.parent/'transition-resource-final.png'),'excluded_from_measurement':True}
                page.evaluate('__livingPerf.restore()')
                report['status']='PASS';report['harness_wall_seconds']=time.monotonic()-started;report['source_unchanged']=not bool(git('status','--porcelain'));assert report['source_unchanged'];journal()
                print(json.dumps({k:report[k]for k in ['status','source_commit','measurement_wall_seconds','harness_wall_seconds','owner_timing','summary']},indent=2),flush=True)
            finally:browser.close()
    except Exception as exc:
        report['status']='FAIL';report['failure']=repr(exc);journal();raise

if __name__=='__main__':main()
