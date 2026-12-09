#!/usr/bin/env python3
"""Genuine Firefox/WebGL2 smoke, ordinary movement, G/F2/F8 and local timing.

Runs under a hosted X display with Mesa software rendering. An unavailable
blank WebGL2 context is BLOCKED, never a passing game gate. Physical owner
Firefox/TITAN RTX performance and full Firefox texture parity are outside scope.
"""
from __future__ import annotations
import argparse, hashlib, importlib.util, json, os, subprocess, sys, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def module(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    out=importlib.util.module_from_spec(spec);spec.loader.exec_module(out);return out
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();root=a.root.resolve();a.out.mkdir(parents=True,exist_ok=True)
    report={'schema':'relay-moth-firefox-probe/v1','status':'running','source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),
      'source_tree':subprocess.check_output(['git','rev-parse','HEAD^{tree}'],cwd=root,text=True).strip(),
      'source_sha256':{x.name:hashlib.sha256(x.read_bytes()).hexdigest()for x in list(root.glob('*.js'))+list(root.glob('*.json'))+[root/'index.html',root/'style.css']},
      'method':__doc__,'errors':[],'external_requests':[],'checks':[],'started':time.time()}
    def save():(a.out/'firefox-probe.json').write_text(json.dumps(report,indent=2)+'\n')
    save();perf=module('firefox_server',root/'tests/current/state_change_performance_415.py')
    from playwright.sync_api import sync_playwright
    try:
        with perf.local_server(root)as base,sync_playwright()as pw:
            browser=pw.firefox.launch(headless=False,firefox_user_prefs={'webgl.force-enabled':True,'webgl.enable-webgl2':True,'webgl.disabled':False})
            try:
                report['browser_version']=browser.version
                report['test_preferences']={'webgl.force-enabled':True,'webgl.enable-webgl2':True,'webgl.disabled':False}
                page=browser.new_page(viewport={'width':960,'height':700},device_scale_factor=1,accept_downloads=True)
                capability=page.evaluate("""()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2');if(!g)return{available:false};const e=g.getExtension('WEBGL_debug_renderer_info');return{available:true,version:g.getParameter(g.VERSION),renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),vendor:e?g.getParameter(e.UNMASKED_VENDOR_WEBGL):g.getParameter(g.VENDOR)};}""")
                report['capability']=capability;save()
                if not capability['available']:
                    report['status']='BLOCKED';report['reason']='Hosted Firefox cannot create even a blank WebGL2 context with the declared software-backend preferences.'
                    raise SystemExit(78)
                page.on('pageerror',lambda e:report['errors'].append(str(e)))
                page.on('request',lambda r:report['external_requests'].append(r.url)if r.url.startswith(('http://','https://'))and not r.url.startswith(base+'/')else None)
                page.set_default_timeout(180000);page.goto(base+'/index.html',wait_until='load')
                page.wait_for_function("document.body.dataset.ready==='1'",polling=100)
                page.add_style_tag(content='#frame{width:640px!important;height:360px!important;aspect-ratio:auto!important;border:0!important;}')
                if page.locator('#storyModal').is_visible():page.keyboard.press('Enter')
                before=page.evaluate('({x:game.x,y:game.y,completed:[...game.state.completed]})')
                page.keyboard.down('ArrowRight');page.wait_for_timeout(650);page.keyboard.up('ArrowRight')
                after=page.evaluate('({x:game.x,y:game.y,completed:[...game.state.completed],clear:game.room.circleClear(game.x,game.y,PLAYER_COLLISION_R)})')
                # Read the production collision query after ordinary input;
                # this is one short walk, not a campaign traversal.
                assert after['clear'] and abs(after['x']-before['x'])+abs(after['y']-before['y'])>0
                report['checks'].append({'name':'ordinary keyboard movement','before':before,'after':after})
                page.wait_for_function("document.querySelector('#game').getBoundingClientRect().width===640&&document.querySelector('#game').getBoundingClientRect().height===360",polling=100)
                page.click('#fxButton');page.select_option('[data-gfx="resolutionScale"]','0.5');page.select_option('[data-gfx="renderQuality"]','1')
                page.wait_for_function('game.renderer.nativeW===320&&game.renderer.nativeH===180&&game.renderer.light.w===160',polling=100)
                report['graphics']=page.evaluate('game.renderer.diagnostics()');page.keyboard.press('Escape')
                page.keyboard.press('F2');page.wait_for_selector('#wysiwygEditor:not(.hidden)')
                page.locator('[data-editor-category="forest"]').click()
                assert page.locator('#editorPaletteGrid [data-kind="machine"]').count()==9
                page.locator('#editorClose').click()
                export_nodes=page.evaluate('game.forestLife?.nodes.length||0')
                downloads=[];page.on('download',lambda d:downloads.append(d));page.keyboard.press('F8')
                deadline=time.monotonic()+90
                while len(downloads)<2 and time.monotonic()<deadline:page.wait_for_timeout(100)
                assert len(downloads)==2
                paths=[]
                for download in downloads:
                    path=a.out/Path(download.suggested_filename).name;download.save_as(path);assert download.failure()is None;paths.append(path)
                png=next(x for x in paths if x.suffix=='.png');side=next(x for x in paths if x.suffix=='.json')
                from PIL import Image
                with Image.open(png)as image:assert image.size==(640,360)
                sidecar=json.loads(side.read_text());assert sidecar['room']=='quiet_nest'
                assert 'static_room' in sidecar['exported_layers'] and 'ambient_actors' in sidecar['live_layer']
                assert ('persistent_forest_machinery' in sidecar['exported_layers']) == bool(export_nodes)
                report['raster_export']={'room':sidecar['room'],'pixels':[640,360],'persistent_nodes':export_nodes,'exported_layers':sidecar['exported_layers'],'live_layer':sidecar['live_layer']}
                report['checks'].append({'name':'G profile and F2 palette; F8 remains640x360 at50% live resolution','downloads':{x.name:hashlib.sha256(x.read_bytes()).hexdigest()for x in paths}})
                # A fresh page keeps the owner's observer fixture independent of
                # the smoke walk; no source or persistence flags are injected.
                page.close();page=browser.new_page(viewport={'width':960,'height':700},device_scale_factor=1,accept_downloads=True)
                page.goto(base+'/index.html',wait_until='load');page.add_style_tag(content='#frame{width:640px!important;height:360px!important;aspect-ratio:auto!important;border:0!important;}')
                observer=module('firefox_profiler',root/'tests/current/forest_profiler_browser.py')
                report['local_timing']=observer.exercise(page,a.out/'timing',{'packaged':False,'source_commit':report['source_commit'],'browser_family':'Firefox'})
                assert not report['errors']and not report['external_requests']
                assert page.evaluate('(game.frameErrorCount||0)===0')
                page.screenshot(path=str(a.out/'firefox-game.png'))
                report['status']='PASS'
            finally:
                # Record diagnostics while Playwright and the page are still alive.
                if report['status']=='running':
                    try:
                        report['failure_graphics']=page.evaluate('({graphics:game.graphics,renderer:game.renderer.diagnostics(),canvasRect:document.querySelector("#game").getBoundingClientRect().toJSON()})')
                        page.screenshot(path=str(a.out/'firefox-failure.png'))
                    except Exception as diagnostic_error:report['failure_diagnostic_error']=repr(diagnostic_error)
                browser.close()
    except SystemExit:
        raise
    except BaseException as e:
        report['status']='FAIL';report['failure']=repr(e)
        raise
    finally:
        report['wall_seconds']=time.time()-report['started'];save();print(json.dumps(report,indent=2),flush=True)
if __name__=='__main__':main()
