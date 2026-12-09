#!/usr/bin/env python3
"""Exact source-art comparisons; optional crops of shipped material resources.

These sheets are image-resource inspection aids, not reconstructed game frames.
The nominal-size column is unlit source artwork and does not claim WebGL output.
Only one complete runtime atlas is decoded at a time when --with-materials is set.
"""
from __future__ import annotations
import argparse,hashlib,json,subprocess
from pathlib import Path
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
GROUPS={
 'machines':['signal_dish','relay_tower','pump_house','millwheel','sluice','winding_key','piston','observatory','automaton','automaton_eye','relay_arch','heart_cradle','heart_rotor'],
 'habitat':['nursery_bed','nursery_dormant','lantern_stalk','mycelial_canopy','mycelial_bud','reservoir_lantern','copper_reed','seed_lantern','water_channel','sapling','sapling_dormant'],
 'small-stories':['tool_stand','signal_plate','clockwork_beetle','watering_can','survey_flag','hand_lantern','teacups','paper_moth','notebook','tide_gauge']}

def digest(path):
 h=hashlib.sha256()
 with path.open('rb') as f:
  for block in iter(lambda:f.read(1048576),b''):h.update(block)
 return h.hexdigest()

def identity(root):
 def git(*args):return subprocess.check_output(['git',*args],cwd=root,text=True).strip()
 return {'commit':git('rev-parse','HEAD'),'tree':git('rev-parse','HEAD^{tree}'),'dirty':bool(git('status','--porcelain'))}

def crops(path,regions,coordinate):
 result={}
 with Image.open(path) as image:
  for name,entry in regions.items():
   x,y,w,h=entry[coordinate]
   result[name]=image.crop((x,y,x+w,y+h)).convert('RGBA')
 return result

def tile(canvas,im,x,y,w,h,fit=True):
 draw=ImageDraw.Draw(canvas)
 for yy in range(y,y+h,8):
  for xx in range(x,x+w,8):
   c=(31,39,44) if ((xx-x)//8+(yy-y)//8)%2 else (38,46,50)
   draw.rectangle((xx,yy,min(x+w-1,xx+7),min(y+h-1,yy+7)),fill=c)
 if fit:
  ratio=min(w/im.width,h/im.height)
  shown=im.resize((max(1,round(im.width*ratio)),max(1,round(im.height*ratio))),Image.Resampling.LANCZOS)
 else:shown=im
 canvas.alpha_composite(shown,(x+(w-shown.width)//2,y+(h-shown.height)//2))
 if fit:shown.close()

def main():
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('--root',type=Path,default=ROOT);p.add_argument('--before-root',type=Path,required=True)
 p.add_argument('--out',type=Path,required=True);p.add_argument('--with-materials',action='store_true')
 a=p.parse_args();root=a.root.resolve();before=a.before_root.resolve();out=a.out.resolve();out.mkdir(parents=True,exist_ok=True)
 metadata=json.loads((root/'assets/living_forest_assets.json').read_text())
 old=json.loads((before/'assets/living_forest_assets.json').read_text());regions=metadata['regions']
 if set(regions)!=set(old['regions']):raise ValueError('Comparison requires the same stable expansion region identities')
 expected={'forest_'+n for group in GROUPS.values() for n in group}
 if expected!=set(regions):raise ValueError('Contact-sheet family inventory must cover every expansion region exactly once')
 hd=json.loads((root/'hd_remake_atlas.json').read_text())
 before_path=before/old['source'];after_path=root/metadata['source']
 sources={'before':{old['source']:digest(before_path)},'after':{metadata['source']:digest(after_path)}}
 images={'before source':crops(before_path,old['regions'],'source'),'current source':crops(after_path,regions,'source')}
 if a.with_materials:
  for label,key in [('height','bump_image'),('normal','normal_image'),('specular','specular_image')]:
   path=root/metadata['runtime_files'][key];images[label]=crops(path,regions,'atlas');sources['after'][path.relative_to(root).as_posix()]=digest(path)
 labels=['before source','current source','nominal size']+(['height','normal','specular'] if a.with_materials else [])
 report={'schema':'relay-moth-art-contact/v1','scope':__doc__,'before':identity(before),'after':identity(root),'source_sha256':sources,'groups':{},'regions':len(regions),'with_materials':a.with_materials}
 for group,names in GROUPS.items():
  row_h=152;label_w=184;cell=132;top=76
  sheet=Image.new('RGBA',(label_w+len(labels)*cell+12,top+row_h*len(names)+28),(17,25,30,255));d=ImageDraw.Draw(sheet)
  d.text((12,9),'LIVING FOREST SOURCE COMPARISON / '+group,fill=(218,231,220))
  d.text((12,26),'Exact resource crops. Unlit art inspection; actual WebGL room captures are separate.',fill=(153,176,183))
  for i,label in enumerate(labels):d.text((label_w+i*cell,52),label,fill=(220,227,193))
  entries=[]
  for row,suffix in enumerate(names):
   name='forest_'+suffix;y=top+row*row_h
   d.text((12,y+9),suffix,fill=(219,228,222))
   d.text((12,y+27),str(regions[name]['source'][2:])+' source px',fill=(142,166,175))
   m=hd.get('region_meta',{}).get(name,{})
   w,h=hd['regions'][name][2:];scale=hd['world_scale']*m.get('world_scale',1)
   nominal=images['current source'][name].resize((max(1,round(w*scale)),max(1,round(h*scale))),Image.Resampling.LANCZOS)
   d.text((12,y+45),f'{w*scale:.1f} x {h*scale:.1f} logical px',fill=(142,166,175))
   for col,label in enumerate(labels):tile(sheet,nominal if label=='nominal size' else images[label][name],label_w+col*cell,y+4,128,128,fit=label!='nominal size')
   nominal.close();entries.append({'id':name,'source':regions[name]['source'],'atlas':regions[name]['atlas'],'nominal_size':[w*scale,h*scale]})
  filename=f'{group}.png';sheet.convert('RGB').save(out/filename);sheet.close()
  report['groups'][group]={'file':filename,'sha256':digest(out/filename),'entries':entries}
 for family in images.values():
  for im in family.values():im.close()
 (out/'material-contact.json').write_text(json.dumps(report,indent=2)+'\n')
 print(json.dumps({'regions':report['regions'],'files':{g:v['file'] for g,v in report['groups'].items()},'with_materials':a.with_materials}))

if __name__=='__main__':main()
