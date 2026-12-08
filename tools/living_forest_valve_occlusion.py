#!/usr/bin/env python3
"""Measure source-pixel handle occlusion using production sprite transforms.

The small editable source sheet supplies exact matched alpha. This is a projected
opaque-source-pixel diagnostic, not a screenshot or a GPU material-parity oracle.
"""
from __future__ import annotations
import argparse,json,math,subprocess
from pathlib import Path
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
POSES=r"""
const root=process.argv[1],P=require(root+'/forest_presentation.js'),fs=require('fs');
const atlas=JSON.parse(fs.readFileSync(root+'/hd_remake_atlas.json')),calls=[];
const game={graphics:{forestAtmosphere:false,forestDetail:0},art:{
 regions:atlas.regions,roles:atlas.roles,regionMeta:n=>atlas.region_meta[n]||{},
 worldSize(n){const r=atlas.regions[n],s=.18*(atlas.region_meta[n]?.world_scale??1);return[r[2]*s,r[3]*s]}},
 hdTint(){return[1,1,1]},renderer:{addHD(...a){calls.push(a)},add(){},addGround(){}}};
const node={id:'valve',kind:'sluice',x:160,y:180,scale:1,phase:.37,activation:0},
 life={time:0,nodes:[node],residents:[],wildlife:[],moths:[],signals:[],interactions:[],companionActivities:[]},out=[];
for(let i=0;i<=32;i++){node.activation=i/32;node.active=i>0;life.time=i/60;calls.length=0;P.render(game,life);
out.push({activation:node.activation,body:calls.find(a=>a[0]==='forest_sluice'),part:calls.find(a=>a[0]==='forest_winding_key')});}
process.stdout.write(JSON.stringify(out));
"""
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--root',type=Path,default=ROOT);parser.add_argument('--out',type=Path,required=True);parser.add_argument('--require-min-visible',type=float,default=0)
 a=parser.parse_args();root=a.root.resolve();contract=json.loads((root/'assets/living_forest_assets.json').read_text())
 with Image.open(root/contract['source']) as sheet:
  def alpha(name):
   x,y,w,h=contract['regions'][name]['source'];return np.asarray(sheet.crop((x,y,x+w,y+h)).getchannel('A'))
  body=alpha('forest_sluice');part=alpha('forest_winding_key')
 ys,xs=np.where(part>127);poses=json.loads(subprocess.check_output(['node','-e',POSES,str(root)],text=True));samples=[]
 for pose in poses:
  b=pose['body'];p=pose['part'];dx=((xs+.5)/part.shape[1]-.5)*p[3]*(-1 if p[9] else 1);dy=((ys+.5)/part.shape[0]-.5)*p[4]
  wx=p[1]+dx*np.cos(p[7])-dy*np.sin(p[7]);wy=p[2]+dx*np.sin(p[7])+dy*np.cos(p[7])
  u=((wx-b[1])*np.cos(b[7])+(wy-b[2])*np.sin(b[7]))/b[3]*(-1 if b[9] else 1)+.5
  v=(-(wx-b[1])*np.sin(b[7])+(wy-b[2])*np.cos(b[7]))/b[4]+.5
  bx=np.floor(u*body.shape[1]).astype(int);by=np.floor(v*body.shape[0]).astype(int);inside=(bx>=0)&(bx<body.shape[1])&(by>=0)&(by<body.shape[0])
  hidden=np.zeros(len(xs),bool);hidden[inside]=body[by[inside],bx[inside]]>127
  lowest=lambda q:q[2]+abs(q[3]*.5*math.sin(q[7]))+abs(q[4]*.5*math.cos(q[7]))
  behind=lowest(p)<lowest(b);visible=float((~hidden).mean()) if behind else 1.
  samples.append({'activation':pose['activation'],'visibleOpaqueSourceFraction':visible,'partBehindHousing':behind,'part':p[1:8],'body':b[1:8]})
 result={'schema':'relay-moth-valve-occlusion/v1','method':__doc__,'source':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'samples':samples,
  'minimumVisibleFraction':min(s['visibleOpaqueSourceFraction'] for s in samples),'maximumVisibleFraction':max(s['visibleOpaqueSourceFraction'] for s in samples),'meanVisibleFraction':sum(s['visibleOpaqueSourceFraction'] for s in samples)/len(samples)}
 result['passed']=all(s['partBehindHousing'] for s in samples) and result['minimumVisibleFraction']>=a.require_min_visible
 a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({k:v for k,v in result.items() if k!='samples'},indent=2))
 if not result['passed']:raise SystemExit('Valve visibility or housing order failed')
if __name__=='__main__':main()
