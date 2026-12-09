#!/usr/bin/env python3
from pathlib import Path
import sys,json,math,time,argparse,hashlib,subprocess
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description="Actual native GLES pixel comparison of exact light and bounded-effect alternatives; no browser timing claim.")
parser.add_argument('--root',type=Path,default=ROOT);parser.add_argument('--out',type=Path,required=True);args=parser.parse_args();root=args.root.resolve();args.out.parent.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(root/'tests/support'))
from gles import GLES,U,I,F,P
sources=json.loads(subprocess.check_output(['node',str(root/'tests/support/capture_shaders.js'),str(root)],text=True))
quad={'aPos':[[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]],'aUV':[[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]}
g=GLES();nativefn=g.fn
def fn(name,ret,*args):
 f=nativefn(name,ret,*args)
 if name=='glBlendFuncSeparate':return lambda *unused:f(0x0302,1,0x0302,1)
 return f
g.fn=fn
report={'source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'source_sha256':{name:hashlib.sha256((root/name).read_bytes()).hexdigest()for name in ['game.js','sprite_material.js','foliagefx.js','surfacefx.js','tests/support/gles.py','tests/support/capture_shaders.js']},'harness_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'status':'running','backend':g.version,'scope':'Actual surfaceless native GLES pixel comparisons; no browser or timing qualification','markerCases':[],'lightCases':[]}
try:
 programs={n:g.program(sources[n]['vertex'],sources[n]['fragment'],n) for n in ['guideProg','objectiveProg','lightProg']}
 fs=sources['lightProg']['fragment'];sat=fs.replace('l+=uLightColor[i]*f;','l+=uLightColor[i]*f;if(all(greaterThanEqual(l,vec3(1.0))))break;')
 squared=fs.replace('float d=distance(p,uLightPos[i]);float r=max(1.0,uLightRadius[i]);float q=d/r;float f=exp(-2.35*q*q)*uLightIntensity[i]/(1.0+.08*q*q);','vec2 delta=p-uLightPos[i];float r=max(1.0,uLightRadius[i]);float q2=dot(delta,delta)/(r*r);float f=exp(-2.35*q2)*uLightIntensity[i]/(1.0+.08*q2);')
 assert fs!=sat and fs!=squared
 report['saturationSource']='production'if'lightSaturatedProg'in sources else'isolated-experiment'
 programs['saturation']=g.program(sources.get('lightSaturatedProg',sources['lightProg'])['vertex'],sources['lightSaturatedProg']['fragment']if'lightSaturatedProg'in sources else sat,'saturation')
 programs['squared']=g.program(sources['lightProg']['vertex'],squared,'squared')
 for w,h in [(640,360),(853,480),(1920,1080)]:
  target=g.target(w,h)
  def clear():
   g.fn('glDisable',None,U)(0x0C11);g.fn('glBindFramebuffer',None,U,U)(0x8D40,target[0]);g.fn('glViewport',None,I,I,I,I)(0,0,w,h);g.fn('glClearColor',None,F,F,F,F)(.13,.27,.39,1);g.fn('glClear',None,U)(0x4000)
  poses=[(320,180,.48,.44,0),(8,8,1,1,12.345),(635,302,1,1,47.9),(-6,366,2.5,.8,100.75)]
  for name in ['guideProg','objectiveProg']:
   for x,y,scale,alpha,tm in poses:
    uniforms={'uPos':[x,y],'uColor':[1.0,.9,.8],'uLogicalSize':[640,360],'uTime':float(tm),'uScale':float(scale),'uAlpha':float(alpha)}
    clear();g.draw(programs[name],quad,uniforms,{},blend=True);reference=g.read(target)
    clear();radius=96 if name=='guideProg' else 128*scale
    x0=max(0,math.floor((x-radius)*w/640)-2);x1=min(w,math.ceil((x+radius)*w/640)+2)
    y0=max(0,math.floor((360-y-radius)*h/360)-2);y1=min(h,math.ceil((360-y+radius)*h/360)+2)
    if x1>x0 and y1>y0:
     g.fn('glEnable',None,U)(0x0C11);g.fn('glScissor',None,I,I,I,I)(x0,y0,x1-x0,y1-y0);g.draw(programs[name],quad,uniforms,{},blend=True)
    g.fn('glDisable',None,U)(0x0C11);actual=g.read(target);diff=np.abs(actual.astype(np.int16)-reference.astype(np.int16));record={'size':[w,h],'program':name,'position':[x,y],'scale':scale,'time':tm,'changedBytes':int(np.count_nonzero(diff)),'max':int(diff.max())};report['markerCases'].append(record);print(json.dumps(record),flush=True)
  for ambient in [.05,.68,.94,1.0]:
   count=16;pos=np.array([[20+i*39,16+(i*43)%290]for i in range(count)],dtype=np.float32);colors=np.array([[.2+(i%3)*.3,.35+(i%4)*.2,.15+(i%5)*.18]for i in range(count)],dtype=np.float32)
   uniforms={'uLogicalSize':[640,360],'uAmbient':float(ambient),'uLightCount':count,'uLightPos[0]':pos,'uLightColor[0]':colors,'uLightRadius[0]':np.full((count,1),180,dtype=np.float32),'uLightIntensity[0]':np.full((count,1),.72,dtype=np.float32)}
   clear();g.draw(programs['lightProg'],quad,uniforms,{});reference=g.read(target)
   for candidate in ['saturation','squared']:
    clear();g.draw(programs[candidate],quad,uniforms,{});actual=g.read(target);diff=np.abs(actual.astype(np.int16)-reference.astype(np.int16));record={'size':[w,h],'ambient':ambient,'candidate':candidate,'changedBytes':int(np.count_nonzero(diff)),'max':int(diff.max())};report['lightCases'].append(record);print(json.dumps(record),flush=True)
 report['markersExact']=all(x['changedBytes']==0 for x in report['markerCases']);report['lightExact']={name:all(x['changedBytes']==0 for x in report['lightCases']if x['candidate']==name)for name in ['saturation','squared']}
 report['status']='passed'if report['markersExact']and report['lightExact']['saturation']else'failed'
 assert report['status']=='passed',report
finally:
 g.close();args.out.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items()if k not in ['markerCases','lightCases']}))
