#!/usr/bin/env python3
"""Run the delivered normal launcher and actual browser/editor on a fresh ZIP.

Windows CI chooses an installed Edge executable through Python's supported
BROWSER environment setting. The unmodified 0Play.cmd and bundled Python call
the normal webbrowser.open path (no --no-browser). This is a Windows software
backend test, not physical Firefox/TITAN RTX qualification.
"""
from __future__ import annotations
from pathlib import Path
import argparse, importlib.util, json, os, socket, subprocess, sys, time, urllib.request

ROOT=Path(__file__).resolve().parents[1]


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0));return sock.getsockname()[1]


def module(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    value=importlib.util.module_from_spec(spec);spec.loader.exec_module(value);return value


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--package',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();assert os.name=='nt','Actual Windows execution required'
    runtime=a.package.resolve();a.out.mkdir(parents=True,exist_ok=True)
    meta=json.loads((runtime/'EVALUATION.json').read_text());assert meta['bundled_windows_runtime']
    candidates=[Path(os.environ.get(key,''))/'Microsoft/Edge/Application/msedge.exe' for key in ['PROGRAMFILES(X86)','PROGRAMFILES']]
    edge=next((x for x in candidates if x.is_file()),None);assert edge,'Installed Windows Edge unavailable'
    port,debug=free_port(),free_port();url=f'http://127.0.0.1:{port}/index.html'
    profile=a.out/'isolated Edge profile';env=os.environ.copy()
    env['PATH']=str(Path(env.get('SystemRoot','C:\\Windows'))/'System32')
    env.pop('PYTHONHOME',None);env.pop('PYTHONPATH',None)
    env['BROWSER']=f'"{edge}" --headless=new --no-first-run --no-default-browser-check --remote-debugging-port={debug} --user-data-dir="{profile}" --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader %s'
    report={'schema':'relay-moth-windows-browser/v1','passed':False,'source_commit':meta['source_commit'],
      'source_tree':meta['source_tree'],'package_path':str(runtime),'path_has_spaces':' ' in str(runtime),
      'launcher':'0Play.cmd normal browser path, bundled CPython, PATH contains only Windows System32',
      'browser_configuration':'CI-selected installed Edge, isolated profile, headless ANGLE SwiftShader',
      'runtime_external_requests':[],'errors':[]}
    assert report['path_has_spaces']
    browser=None;proc=None;page=None;began=time.monotonic()
    try:
        with (a.out/'normal-launcher.log').open('wb') as log:
            proc=subprocess.Popen([env.get('COMSPEC','cmd.exe'),'/d','/c','call',str(runtime/'0Play.cmd'),'--port',str(port)],cwd=runtime.parent,env=env,stdout=log,stderr=subprocess.STDOUT)
            from playwright.sync_api import sync_playwright
            with sync_playwright() as pw:
                deadline=time.monotonic()+120
                while time.monotonic()<deadline:
                    try:
                        with urllib.request.urlopen(f'http://127.0.0.1:{debug}/json/version',timeout=2) as response:json.load(response)
                        break
                    except OSError:
                        if proc.poll() is not None:raise RuntimeError('Normal launcher exited before browser attached')
                        time.sleep(.2)
                else:raise RuntimeError('Normal browser launch did not expose its isolated debugging endpoint')
                browser=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{debug}')
                deadline=time.monotonic()+120
                while time.monotonic()<deadline:
                    pages=[p for c in browser.contexts for p in c.pages if p.url.startswith(f'http://127.0.0.1:{port}/')]
                    if pages:page=pages[0];break
                    time.sleep(.1)
                assert page,'Normal browser did not open the local game URL'
                page.wait_for_function("document.body.dataset.ready==='1'",polling=100,timeout=180000)
                report['normal_browser_url']=page.url
                report['normal_browser_webgl2']=page.evaluate("game.renderer.gl instanceof WebGL2RenderingContext")
                assert report['normal_browser_webgl2']
                report['browser_version']=browser.version
                # A fresh browser context gives controlled download permissions for
                # the remaining real-input tests; the normal opening was verified above.
                context=browser.new_context(viewport={'width':1280,'height':800},device_scale_factor=1,accept_downloads=True)
                page=context.new_page()
                page.on('pageerror',lambda e:report['errors'].append(str(e)))
                page.on('request',lambda req:report['runtime_external_requests'].append(req.url) if req.url.startswith(('http://','https://')) and not req.url.startswith(f'http://127.0.0.1:{port}/') else None)
                page.goto(url,wait_until='load',timeout=180000)
                profiler=module('package_profiler',ROOT/'tests/current/forest_profiler_browser.py')
                report['profiler']=profiler.exercise(page,a.out/'timing',{'packaged':True,'source_commit':meta['source_commit'],'source_tree':meta['source_tree']})
                sys.path.insert(0,str(ROOT/'tests/current'))
                editor=module('package_editor',ROOT/'tests/current/living_forest_editor_browser.py')
                report['editor']={}
                (a.out/'editor').mkdir(parents=True,exist_ok=True)
                editor.run(page,runtime,a.out/'editor',report['editor'])
                assert not report['errors'] and not report['runtime_external_requests']
                assert page.evaluate('(game.frameErrorCount||0)===0')
                report['passed']=True
                context.close();browser.close();browser=None
    except BaseException as error:
        report['failure']=repr(error)
        if page:
            try:page.screenshot(path=str(a.out/'failure.png'))
            except Exception:pass
        raise
    finally:
        if browser:
            try:browser.close()
            except Exception:pass
        if proc:
            subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=False)
            try:proc.wait(timeout=10)
            except subprocess.TimeoutExpired:pass
        report['wall_seconds']=time.monotonic()-began
        (a.out/'windows-browser.json').write_text(json.dumps(report,indent=2)+'\n')
        print(json.dumps(report,indent=2),flush=True)


if __name__=='__main__':main()
