#!/usr/bin/env python3
"""Package exact tracked source plus portable Windows CPython, without a checkout dependency."""
from pathlib import Path
import argparse,hashlib,json,os,platform,subprocess,sys,zipfile
R=Path(__file__).resolve().parents[1]
def git(*args): return subprocess.check_output(['git',*args],cwd=R,text=True).strip()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--source-only',action='store_true');a=p.parse_args()
 subprocess.run([sys.executable,str(R/'tools/source_manifest.py'),'--check'],cwd=R,check=True)
 if git('status','--porcelain','--untracked-files=no'):raise RuntimeError('Commit tracked changes before packaging')
 if not a.source_only and os.name!='nt':raise RuntimeError('Portable Windows package must be built on Windows')
 names=sorted(n for n in subprocess.check_output(['git','ls-files','-z'],cwd=R).decode().split('\0') if n)
 commit=git('rev-parse','HEAD');tree=git('rev-parse','HEAD^{tree}');root=Path(sys.base_prefix);runtime=[]
 if not a.source_only:
  assert (root/'python.exe').is_file()
  runtime=[x for x in root.iterdir() if x.is_file() and (x.suffix.lower() in {'.exe','.dll'} or x.name.lower().startswith('license'))]
  omit={'site-packages','__pycache__','test','tests','ensurepip','idlelib','tkinter','turtledemo'}
  for folder in ['Lib','DLLs']:
   runtime.extend(x for x in (root/folder).rglob('*') if x.is_file() and not any(t in omit for t in x.relative_to(root).parts) and x.suffix not in {'.pyc','.pyo'})
 a.out.parent.mkdir(parents=True,exist_ok=True);entries={};source={};prefix='Relay-Moth-Forest-Living-002/'
 with zipfile.ZipFile(a.out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  def add(name,data):
   assert name not in entries;entries[name]=hashlib.sha256(data).hexdigest();z.writestr(prefix+name,data)
  for n in names:
   f=R/n
   if f.is_symlink() or not f.is_file():raise RuntimeError('Not a regular tracked file: '+n)
   data=f.read_bytes();source[n]=hashlib.sha256(data).hexdigest();add(n,data)
  for f in sorted(runtime):add('.runtime/'+f.relative_to(root).as_posix(),f.read_bytes())
  meta={'schema':'relay-moth-evaluation/v1','mission':'LIVING-MECHANICAL-FOREST-RENAISSANCE-002','disposition':'Experimental / Draft / HOLD','source_commit':commit,'source_tree':tree,'predecessor_commit':'8c96037297b322bd1bd9798701a6e92b2912920f','source_repository':'https://github.com/techrote/Relay-Moth-Forest','source_sha256':source,'bundled_windows_runtime':bool(runtime),'python_version':platform.python_version() if runtime else None,'build_platform':platform.platform(),'launcher':'0Play.cmd'}
  add('EVALUATION.json',(json.dumps(meta,indent=2)+'\n').encode())
  add('START-HERE.txt',('''RELAY MOTH FOREST — LIVING MECHANICAL FOREST 002
Experimental / Draft / HOLD — owner evaluation build

Extract the ENTIRE ZIP to a writable folder. Double-click 0Play.cmd and keep its
small server window open. Your browser opens the local game. No network service,
account or development checkout is needed. Close the server window to stop.

The Windows package includes Python. A current WebGL2 browser is required.
Source-only packages need Python 3 installed. Hosted software-rendering tests do
not qualify physical Windows/Firefox/TITAN RTX performance.

WASD / arrows: walk. SPACE / controller A: pulse nearby machinery.
C: gather moths. F: change flock formation. L: visited-room menu.
F2: map editor. F3/F4: colour and LUT tools. F8: persistent room raster.
G: graphics. ESC: close panel. Controller movement remains supported.

The original nine rooms continue into eight living forest environments. Progress
is stored in this browser. Revisit through the room menu; the ending leaves free
exploration available. Existing original-campaign progress remains compatible.

Editor saves affect this extracted copy and retain timestamped map backups.
Keep personal maps/backups separately when evaluating another candidate.

Exact source commit: '''+commit+'''
EVALUATION.json records each source byte. EVALUATION-MANIFEST.sha256 includes the
portable runtime and all metadata. This build is not merged or owner accepted.
''').encode())
  z.writestr(prefix+'EVALUATION-MANIFEST.sha256',''.join(f'{h}  ./{n}\n' for n,h in sorted(entries.items())))
 digest=hashlib.sha256(a.out.read_bytes()).hexdigest();a.out.with_suffix(a.out.suffix+'.sha256').write_text(f'{digest}  {a.out.name}\n')
 print(json.dumps({'archive':str(a.out),'sha256':digest,'commit':commit,'source_files':len(source),'runtime_files':len(runtime),'bytes':a.out.stat().st_size},indent=2))
if __name__=='__main__':main()
