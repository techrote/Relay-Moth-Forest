#!/usr/bin/env python3
"""Exercise the shipped local timing controls during genuine production RAF.

No animation scheduler, simulation clock, position or progression is injected.
The Linux fixture selects a 640x360 CSS display only to keep this functional
test affordable; the dedicated quality cohorts measure native 1920x1080.
The reusable exercise also runs against the independently extracted Windows ZIP.
"""
from __future__ import annotations
import argparse, hashlib, importlib.util, json, subprocess, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def exercise(page, out: Path, identity: dict):
    out.mkdir(parents=True, exist_ok=True)
    page.set_default_timeout(180000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.wait_for_function("document.body.dataset.ready==='1'", polling=100)
    if page.locator('#storyModal').is_visible():
        page.keyboard.press('Enter')
    assert page.locator('#forestProfilerControls').count() == 1
    before = page.evaluate("""()=>({room:game.room.key,completed:[...game.state.completed],
      graphics:JSON.stringify(game.graphics),errors:game.frameErrorCount||0,
      environment:game.profiler.scene()})""")
    assert before['errors'] == 0
    wall_start = time.monotonic()
    page.click('#fxButton')
    page.locator('[data-profiler="record"]').click()
    page.wait_for_function('game.profiler.recordFrames>=10', polling=100)
    modal = page.evaluate('game.profiler.report()')
    assert modal['current']['modal'] and modal['totalSimulationSeconds'] == 0
    page.keyboard.press('Escape')
    page.wait_for_function('game.profiler.recordFrames>=30', polling=100)
    moving = page.evaluate('game.profiler.report()')
    assert moving['totalSimulationSeconds'] > 0
    page.keyboard.press('p')
    paused = page.evaluate('({frames:game.profiler.recordFrames,sim:game.profiler.recordSimulationSeconds,paused:game.paused})')
    assert paused['paused']
    page.wait_for_function('n=>game.profiler.recordFrames>=n+10', arg=paused['frames'], polling=100)
    assert page.evaluate('game.profiler.recordSimulationSeconds') == paused['sim']
    page.keyboard.press('p')
    # Ordinary G choices cause genuine static refreshes while the recorder is
    # active. Restore the exact choice before export; no scene/progress mutation
    # or direct refresh injection is used for this observer check.
    original_scale = str(before['environment']['graphics']['resolutionScale'])
    alternate_scale = '0.5' if float(original_scale) != .5 else '1'
    original_native = before['environment']['native']
    refresh_start = page.evaluate("game.profiler.events.filter(e=>e.kind==='static-refresh').length")
    page.click('#fxButton')
    resolution = page.locator('[data-gfx="resolutionScale"]')
    resolution.select_option(alternate_scale)
    page.wait_for_function("""([n,w,h])=>game.profiler.events.filter(e=>e.kind==='static-refresh').length>n &&
      (game.renderer.nativeW!==w||game.renderer.nativeH!==h)""",
      arg=[refresh_start,*original_native],polling=100)
    changed_native = page.evaluate('[game.renderer.nativeW,game.renderer.nativeH]')
    resolution.select_option(original_scale)
    page.wait_for_function("""([n,w,h])=>game.profiler.events.filter(e=>e.kind==='static-refresh').length>=n+2 &&
      game.renderer.nativeW===w&&game.renderer.nativeH===h""",
      arg=[refresh_start,*original_native],polling=100)
    page.keyboard.press('Escape')
    page.keyboard.press('F9')
    page.wait_for_selector('#forestProfilerHud:not(.hidden)')
    page.screenshot(path=str(out/'timing-hud.png'))
    page.click('#fxButton')
    with page.expect_download() as download_info:
        page.locator('[data-profiler="save"]').click()
    download = download_info.value
    destination = out/Path(download.suggested_filename).name
    download.save_as(destination)
    assert download.failure() is None
    report = json.loads(destination.read_text())
    assert report['schema'] == 'relay-moth-owner-timing/v1'
    assert report['totalFrames'] >= 40 and report['summary']['frameIntervalMs']['count'] >= 38
    assert report['sampleScope']['droppedOldest'] == 0
    assert len(report['samples']) == report['totalFrames']
    fields = report['fields']; sim_i = fields.index('simulationSeconds')
    assert abs(sum(row[sim_i] for row in report['samples'])-report['totalSimulationSeconds']) < 1e-8
    assert all(0 <= row[sim_i] <= .05000001 for row in report['samples'])
    assert any(row[sim_i] == 0 for row in report['samples'])
    assert report['wallSeconds'] >= report['totalSimulationSeconds']
    assert report['current']['gpuTiming']['measured'] is False
    assert report['summary']['drawCalls']['max'] > 0
    static_events = [e for e in report['events'] if e['kind']=='static-refresh']
    assert len(static_events) >= 2
    assert all(e['detail']['completed'] and e['detail']['synchronousMs'] >= 0 for e in static_events)
    assert all(e['detail']['work']['uploadCalls']==3 for e in static_events if e['detail']['mode']=='full')
    assert all(0 <= e['detail']['retainedFloor']['bytes'] <= e['detail']['retainedFloor']['maxBytes'] for e in static_events)
    assert any(e['detail']['native']==changed_native for e in static_events)
    assert any(e['detail']['native']==original_native for e in static_events)

    if identity.get('packaged'):
        assert report['sourceIdentity']['commit'] == identity['source_commit']
        assert report['sourceIdentity']['tree'] == identity['source_tree']
    after = page.evaluate("""()=>({room:game.room.key,completed:[...game.state.completed],
      graphics:JSON.stringify(game.graphics),errors:game.frameErrorCount||0,
      recording:game.profiler.recording})""")
    assert not after['recording'] and after['errors'] == 0 and not errors
    assert after['room'] == before['room'] and after['completed'] == before['completed']
    assert after['graphics'] == before['graphics']
    page.keyboard.press('Escape')
    page.keyboard.press('F9')
    page.wait_for_function('game.renderer.profileWorkEnabled===false&&game.renderer.frameWork===null', polling=100)
    result = {'schema':'relay-moth-profiler-browser/v1','passed':True,**identity,
      'wall_seconds':time.monotonic()-wall_start,'environment':before['environment'],
      'recorded_frames':report['totalFrames'],'recorded_simulation_seconds':report['totalSimulationSeconds'],
      'recorded_wall_seconds':report['wallSeconds'],'download':destination.name,
      'static_refresh_events':static_events,'ordinary_resolution_round_trip':[original_native,changed_native,original_native],
      'download_sha256':hashlib.sha256(destination.read_bytes()).hexdigest(),
      'checks':['ordinary G start and JSON download','modal and paused frames have zero simulation',
        'applied simulation remains clamped','F9 HUD uses real frames','graphics and progression unchanged',
        'ordinary G resize records bounded synchronous refresh work and restores exact settings',
        'optional GL meter returns to disabled','no page or caught runtime faults'],
      'measurement_scope':'Production RAF; no claim of GPU completion, display scanout or owner hardware performance.'}
    (out/'profiler-browser.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2),flush=True)
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=ROOT)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--chromium')
    args=parser.parse_args(); root=args.root.resolve()
    spec=importlib.util.spec_from_file_location('perf',root/'tests/current/state_change_performance_415.py')
    perf=importlib.util.module_from_spec(spec);spec.loader.exec_module(perf)
    identity={'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
      'source_sha256':{n:hashlib.sha256((root/n).read_bytes()).hexdigest() for n in ['game.js','forest_profiler.js','index.html','style.css']},
      'packaged':False,'display_fixture':'640x360 CSS scene at device scale 1; functional scope only'}
    from playwright.sync_api import sync_playwright
    with perf.local_server(root) as base, sync_playwright() as pw:
        launch={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
        if args.chromium:launch['executable_path']=args.chromium
        browser=pw.chromium.launch(**launch)
        try:
            page=browser.new_page(viewport={'width':960,'height':700},device_scale_factor=1,accept_downloads=True)
            page.goto(base+'/index.html',wait_until='load')
            page.add_style_tag(content='#frame{width:640px!important;height:360px!important;aspect-ratio:auto!important;}')
            exercise(page,args.out,identity)
        finally:browser.close()


if __name__ == '__main__':main()
