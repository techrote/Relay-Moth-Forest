#!/usr/bin/env python3
"""Exact legacy texel/metadata preservation and all living sprite material checks."""
import hashlib,importlib.util,json
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
hd=json.loads((ROOT/'hd_remake_atlas.json').read_text())
contract=json.loads((ROOT/'assets/living_forest_assets.json').read_text())
spec=contract['regions'];assert len(spec)==34
legacy={k:{n:v for n,v in hd[k].items() if n not in spec} for k in ('regions','region_meta')}
legacy['roles']={k:v for k,v in hd['roles'].items() if k not in ('living_forest','forest_environment','forest_decor')}
assert len(legacy['regions'])==544
assert hashlib.sha256(json.dumps(legacy,sort_keys=True,separators=(',',':')).encode()).hexdigest()=='9e6dad8560ccbac26a32bef3d3d5c3d1aeed6f5b7aab0122589a6f494fece11d'
for key,item in contract['original_files'].items():
 old=ROOT/item['path'];new=ROOT/hd[key]
 assert hashlib.sha256(old.read_bytes()).hexdigest()==item['sha256'],str(old)
 with Image.open(old) as a,Image.open(new) as b:
  assert a.size==b.size==(4096,4096)
  for y in range(0,4096,64):
   aa=np.array(a.crop((0,y,4096,min(4096,y+64))));bb=np.array(b.crop((0,y,4096,min(4096,y+64))))
   mask=np.ones(aa.shape[:2],dtype=bool)
   for r in spec.values():
    x0,y0,w,h=r['atlas'];top=max(y,y0);bottom=min(y+64,y0+h)
    if bottom>top:mask[top-y:bottom-y,x0:x0+w]=False
   assert np.array_equal(aa[mask],bb[mask]),(key,y,'legacy pixels changed')
 print('PASS exact original and every unallocated pixel: '+key)
modspec=importlib.util.spec_from_file_location('derive',ROOT/'tools/generate_material_maps_413.py')
mod=importlib.util.module_from_spec(modspec);modspec.loader.exec_module(mod)
source=Image.open(ROOT/contract['source']).convert('RGBA')
derived={}
for name,info in spec.items():
 sx,sy,w,h=info['source'];tile=source.crop((sx,sy,sx+w,sy+h));alpha=np.array(tile)[...,3]
 assert hashlib.sha256(tile.tobytes()).hexdigest()==info['sha256']
 height,specular,normal=mod.derive(tile,.16 if info['element']=='far_forest' else .50)
 derived[name]=dict(image=tile,bump_image=height,normal_image=normal,specular_image=specular)
 v=(np.asarray(normal)[...,:3].astype(float)-128)/127
 if np.any(alpha>5):assert np.max(np.abs(np.linalg.norm(v[alpha>5],axis=1)-1))<.013,name
# Decode each output once; the exact oracle is unchanged, with bounded memory.
for key in ('image','bump_image','normal_image','specular_image'):
 with Image.open(ROOT/hd[key]) as whole:
  for name,info in spec.items():
   x,y,w,h=info['atlas'];assert (w,h)==tuple(info['source'][2:])
   actual=np.array(whole.crop((x,y,x+w,y+h)));want=np.array(derived[name][key])
   assert np.array_equal(actual,want),(name,key,'material derivation drift')
   assert np.array_equal(actual[...,3],np.array(derived[name]['image'])[...,3]),(name,key,'alpha drift')
for name in hd['roles']['forest_environment'].values():assert name in spec
for name in hd['roles']['forest_decor']:assert name in spec
print('PASS 544 preserved legacy regions and 34 exact colour/height/normal/specular sprites')

