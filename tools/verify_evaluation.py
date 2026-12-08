#!/usr/bin/env python3
"""Verify and independently launch a downloaded/extracted source-matched evaluator."""
from pathlib import Path,PurePosixPath
import argparse,hashlib,json,os,socket,subprocess,sys,time,urllib.request,zipfile

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('--extract',type=Path,required=True);p.add_argument('--launch',action='store_true');p.add_argument('--source-root',type=Path);p.add_argument('--out',type=Path);a=p.parse_args()
 a.archive=a.archive.resolve();a.extract=a.extract.resolve()
 if a.extract.exists():raise RuntimeError('Use a fresh extraction directory')
 with zipfile.ZipFile(a.archive) as z:
  seen=set()
  for n in z.namelist():
   q=PurePosixPath(n)
   if q.is_absolute() or '..' in q.parts or '\\' in n or ':' in n or n.casefold() in seen:raise RuntimeError('Unsafe/ambiguous ZIP path: '+n)
   seen.add(n.casefold())
  z.extractall(a.extract)
 roots=list(a.extract.iterdir());assert len(roots)==1 and roots[0].is_dir();r=roots[0];expected={}
 for line in (r/'EVALUATION-MANIFEST.sha256').read_text().splitlines():
  h,n=line.split('  ./',1);f=r/n;assert f.resolve().is_relative_to(r.resolve()) and n not in expected
  assert hashlib.sha256(f.read_bytes()).hexdigest()==h,n;expected[n]=h
 assert {x.relative_to(r).as_posix() for x in r.rglob('*') if x.is_file()}==set(expected)|{'EVALUATION-MANIFEST.sha256'}
 meta=json.loads((r/'EVALUATION.json').read_text())
 for n,h in meta['source_sha256'].items():assert expected[n]==h,n
 result={'schema':'relay-moth-package-inspection/v1','source_commit':meta['source_commit'],'source_tree':meta['source_tree'],'archive_sha256':hashlib.sha256(a.archive.read_bytes()).hexdigest(),'archive_bytes':a.archive.stat().st_size,'files_verified':len(expected),'source_files_verified':len(meta['source_sha256']),'bundled_runtime':meta['bundled_windows_runtime'],'inspection_platform':sys.platform}
 if a.source_root:
  source=a.source_root.resolve()
  def git(*args):return subprocess.check_output(['git',*args],cwd=source)
  assert meta['source_commit']==git('rev-parse','HEAD').decode().strip()
  assert meta['source_tree']==git('rev-parse','HEAD^{tree}').decode().strip()
  blobs={}
  for entry in git('ls-tree','-r','-z','HEAD').split(b'\0'):
   if not entry:continue
   header,name=entry.split(b'\t',1);mode,kind,sha=header.decode().split()
   assert kind=='blob' and mode in {'100644','100755'}
   blobs[name.decode()]=sha
  assert set(blobs)==set(meta['source_sha256'])
  for name,sha in blobs.items():
   data=(r/name).read_bytes()
   assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==sha,name
  result['independent_git_blob_comparisons']=len(blobs)
 if a.launch:
  bundled=meta['bundled_windows_runtime'] and os.name=='nt';exe=str(r/'.runtime/python.exe') if bundled else sys.executable
  result['runtime_used']='bundled CPython' if bundled else 'host Python (PE execution requires Windows)'
  with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
  log=a.extract/'server-inspection.log'
  with log.open('wb') as out:
   if bundled:
    # Exercise the delivered double-click launcher from outside its own folder.
    # Keep only Windows tools on PATH so a host Python cannot mask a broken
    # bundled-runtime selection. Explicit arguments suppress browser UI in CI.
    env=os.environ.copy();env['PATH']=str(Path(env.get('SystemRoot','C:\\Windows'))/'System32')
    env.pop('PYTHONHOME',None);env.pop('PYTHONPATH',None)
    command=[env.get('COMSPEC','cmd.exe'),'/d','/c','call',str(r/'0Play.cmd'),'--no-browser','--port',str(port)]
    result['launcher_used']='0Play.cmd with bundled CPython and no host Python on PATH'
   else:
    env=None;command=[exe,'-I',str(r/'relay_moth_server.py'),'--no-browser','--port',str(port)]
    result['launcher_used']='direct server (Windows command launcher requires Windows)'
   proc=subprocess.Popen(command,cwd=a.extract,env=env,stdout=out,stderr=subprocess.STDOUT)
   try:
    url=f'http://127.0.0.1:{port}/'
    for _ in range(120):
     try:urllib.request.urlopen(url+'index.html',timeout=2).read();break
     except OSError:
      if proc.poll() is not None:raise RuntimeError('Server exited: '+log.read_text(errors='replace'))
      time.sleep(.1)
    else:raise RuntimeError('Server not ready')
    atlas=json.loads((r/'hd_remake_atlas.json').read_text());names=['index.html','game.js','forest_life.js','forest_presentation.js','forest_editor.js','relay_moth_maps.json','relay_moth_story.json',atlas['image'],atlas['normal_image'],atlas['specular_image']]
    for n in names:assert hashlib.sha256(urllib.request.urlopen(url+n,timeout=20).read()).hexdigest()==expected[n],n
    story=json.loads(urllib.request.urlopen(url+'relay_moth_story.json').read());assert len(story['rooms'])==17 and story['campaign']['completion_object']=='heart_song'
    result.update(launched_from_independent_extraction=True,served_exact_assets=names)
   finally:
    if bundled:
     # The batch shell owns a child server; stop only this inspection's tree.
     subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=False)
    else:proc.terminate()
    proc.wait(timeout=10)
 result['passed']=True;text=json.dumps(result,indent=2)+'\n'
 if a.out:a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text)
 print(text)
if __name__=='__main__':main()
