#!/usr/bin/env python3
"""Living-forest sprite refinement and coordinate-matched atlas extension.

The four original v4.14 atlases are immutable inputs. Only declared empty cells
below their final occupied row are written. Revision 002 retains all 34 source
allocations while refining painted material volume and purposeful detail.
"""
from __future__ import annotations
import argparse
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import random
import tempfile

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PALETTE = {
    "ink": "#1b2536", "deep": "#27394b", "shade": "#3b5159",
    "copper": "#936655", "metal": "#b78b69", "gold": "#ddbb79",
    "shine": "#f3ddb0", "green": "#426b5b", "leaf": "#65977a",
    "mint": "#a0dbab", "teal": "#5baca9", "water": "#65c8ca",
    "violet": "#a896cc", "lilac": "#d1b8e1", "rose": "#d99a9d",
    "paper": "#d5c8a1", "white": "#ecf1cb",
}
# All source cells have a common origin and scale. The final four props use 192px
# crops in the same source-sheet grid to fit the last free atlas strip.
SPECS = [
    ("nursery_bed", 1.35, "far_forest"), ("lantern_stalk", 1.00, "tree_lights"),
    ("signal_dish", 1.20, "tree_metal"), ("relay_tower", 1.25, "tree_metal"),
    ("pump_house", 1.45, "tree_metal"), ("millwheel", .90, "tree_metal"),
    ("sluice", 1.30, "tree_metal"), ("observatory", 1.45, "tree_metal"),
    ("mycelial_canopy", 1.30, "far_forest"), ("mycelial_bud", .55, "far_forest"),
    ("automaton", 1.60, "tree_metal"), ("automaton_eye", 1.60, "tree_lights"),
    ("reservoir_lantern", .85, "tree_lights"), ("relay_arch", 1.85, "tree_metal"),
    ("heart_cradle", 1.65, "tree_metal"), ("heart_rotor", .80, "tree_metal"),
    ("copper_reed", .80, "far_forest"), ("seed_lantern", .50, "tree_lights"),
    ("tool_stand", .75, "tree_metal"), ("water_channel", .95, "tree_metal"),
    ("signal_plate", .62, "tree_metal"), ("clockwork_beetle", .35, "tree_metal"),
    ("sapling", 1.00, "far_forest"), ("watering_can", .35, "tree_metal"),
    ("survey_flag", .60, "tree_metal"), ("winding_key", .24, "tree_metal"),
    ("hand_lantern", .32, "tree_lights"), ("piston", .50, "tree_metal"),
    ("nursery_dormant", 1.35, "far_forest"), ("sapling_dormant", 1.00, "far_forest"),
    ("teacups", .65, "tree_metal"), ("paper_moth", .65, "tree_metal"),
    ("notebook", .65, "tree_metal"), ("tide_gauge", .65, "tree_metal"),
]
DEFAULTS = dict(nursery="forest_nursery_bed", relay="forest_relay_tower",
                pump="forest_pump_house", observatory="forest_observatory",
                automaton="forest_automaton", sluice="forest_sluice",
                heart="forest_heart_cradle", plant="forest_sapling",
                lamp="forest_lantern_stalk")
# Normalized source-art coordinates, shared by local light and visible glow.
# These are visual authoring anchors; they have no gameplay authority.
EMITTERS = {
    "nursery_bed": [64/128, 35/128], "lantern_stalk": [89/128, 49/128],
    "signal_dish": [70/128, 17/128], "relay_tower": [64/128, 16/128],
    "pump_house": [68/128, 68/128], "sluice": [64/128, 99/128],
    "observatory": [39/128, 46/128], "mycelial_canopy": [64/128, 48/128],
    "mycelial_bud": [64/128, 48/128], "automaton": [64/128, 47/128],
    "reservoir_lantern": [89/128, 49/128], "relay_arch": [64/128, 21/128],
    "heart_cradle": [64/128, 87/128], "sapling": [82/128, 53/128],
    "hand_lantern": [64/128, 67/128], "seed_lantern": [64/128, 67/128],
}
ORIGINALS = dict(image="assets/sprite_runtime_atlas.png",
                 bump_image="assets/sprite_bumpmap.png",
                 normal_image="assets/sprite_normalmap.png",
                 specular_image="assets/sprite_specularmap.png")
OUTPUTS = {k: "assets/forest_" + Path(v).name for k, v in ORIGINALS.items()}
ATMOSPHERES = {
    "nursery": dict(element="tree_lights", index=224, secondary="far_forest", secondary_index=210, spores=12, mist=.08, radius=40),
    "signal": dict(element="moth_spark", index=182, secondary="tree_metal", secondary_index=164, spores=8, mist=.11, radius=42),
    "mill": dict(element="fx_water", index=214, secondary="tree_lights", secondary_index=191, spores=6, mist=.12, radius=44),
    "observatory": dict(element="fx_magic", index=218, secondary="moth_wings", secondary_index=185, spores=18, mist=.10, radius=46),
    "automata": dict(element="tree_lights", index=192, secondary="far_forest", secondary_index=166, spores=8, mist=.07, radius=43),
    "reservoir": dict(element="fx_water", index=232, secondary="moth_spark", secondary_index=199, spores=10, mist=.14, radius=48),
    "cathedral": dict(element="moth_spark", index=232, secondary="fx_magic", secondary_index=214, spores=14, mist=.08, radius=46),
    "heart": dict(element="tree_lights", index=242, secondary="fx_magic", secondary_index=228, spores=16, mist=.06, radius=52),
}

def colour(c):
    return PALETTE.get(c, c)

class Pen:
    def __init__(self):
        self.im = Image.new("RGBA", (128, 128))
        self.d = ImageDraw.Draw(self.im)
    def line(self, xy, fill="metal", width=2):
        self.d.line(xy, fill=colour(fill), width=width, joint="curve")
    def paint(self, mask, fill, volume=.18, grain=1.0):
        """Pigment with a common upper-left key and broad, source-space relief.

        Shape masks, not an atlas post-filter, own each material face. The soft
        broad light, rubbed patches and short grain strokes all stop at that
        face's exact boundary. Alpha and neighboring allocations are untouched.
        """
        bounds=mask.getbbox()
        if not bounds:return
        x0,y0,x1,y1=bounds; h,w=y1-y0,x1-x0
        yy,xx=np.mgrid[0:h,0:w].astype(float)
        u=xx/max(1,w-1);v=yy/max(1,h-1)
        light=1+volume*(.75-1.15*v-.65*u+.42*np.cos((u-.26)*math.pi))
        # Low-frequency painted variations have continuity; sparse isolated
        # specks alone made the first edition read like flat vector icons.
        mottling=(np.sin(xx*.21+yy*.11)+np.sin(xx*.071-yy*.16))*1.45
        strokes=np.sin(yy*.59+np.sin(xx*.13))*1.2
        base=np.asarray(Image.new('RGB',(1,1),colour(fill)),dtype=float)[0,0]
        rgb=np.clip(base[None,None,:]*light[...,None]+(mottling+strokes)[...,None]*grain,0,255)
        rgb=(np.round(rgb/2)*2).clip(0,255).astype(np.uint8)
        layer=Image.fromarray(rgb,'RGB').convert('RGBA')
        self.im.paste(layer,(x0,y0),mask.crop(bounds));self.d=ImageDraw.Draw(self.im)
    def volume_poly(self, xy, fill='metal', outline='ink', width=2, volume=.24):
        mask=Image.new('L',self.im.size);ImageDraw.Draw(mask).polygon(xy,fill=255)
        self.paint(mask,fill,volume)
        if outline:self.line([*xy,xy[0]],outline,width)
    def volume_oval(self, xy, fill='metal', outline='ink', width=2, volume=.29):
        mask=Image.new('L',self.im.size);ImageDraw.Draw(mask).ellipse(xy,fill=255)
        self.paint(mask,fill,volume)
        if outline:self.d.ellipse(xy,outline=colour(outline),width=width)
    def poly(self, xy, fill="metal", outline="ink", width=2):
        self.d.polygon(xy, fill=colour(fill))
        if outline: self.line([*xy, xy[0]], outline, width)
    def rect(self, xy, fill="metal", outline="ink", width=2):
        self.d.rectangle(xy, fill=colour(fill), outline=colour(outline) if outline else None, width=width)
    def oval(self, xy, fill="metal", outline="ink", width=2):
        self.d.ellipse(xy, fill=colour(fill), outline=colour(outline) if outline else None, width=width)
    def arc(self, xy, start, end, fill="metal", width=2):
        self.d.arc(xy, start, end, fill=colour(fill), width=width)
    def curved_band(self, points, fill="copper", width=9):
        """Paint a rounded structural member, shaded across its real centerline.

        Each face stays inside its own source-space mask. The cross-section,
        joined copper patches and quiet patina make large beams read as worn
        volume instead of uniformly coloured polygon outlines.
        """
        padded=[points[0],*points,points[-1]];curve=[]
        for i in range(1,len(padded)-2):
            a,b,c,d=[np.asarray(q,dtype=float) for q in padded[i-1:i+3]]
            for t in np.linspace(0,1,7,endpoint=False):
                q=.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
                curve.append(tuple(q))
        curve.append(points[-1])
        self.line(curve,"ink",width+4)
        mask=Image.new('L',self.im.size);md=ImageDraw.Draw(mask)
        md.line(curve,fill=255,width=width,joint='curve')
        yy,xx=np.mgrid[0:128,0:128].astype(float)
        distance=np.full((128,128),1e9);nx=np.zeros_like(xx);ny=np.zeros_like(xx)
        for (ax,ay),(bx,by) in zip(curve,curve[1:]):
            dx,dy=bx-ax,by-ay;den=dx*dx+dy*dy
            if den<1e-8:continue
            t=np.clip(((xx-ax)*dx+(yy-ay)*dy)/den,0,1)
            vx,vy=xx-(ax+dx*t),yy-(ay+dy*t);ds=vx*vx+vy*vy;take=ds<distance
            distance=np.where(take,ds,distance);nx=np.where(take,vx,nx);ny=np.where(take,vy,ny)
        radius=width*.5;z=np.sqrt(np.clip(1-distance/(radius*radius),0,1))
        lighting=.72+.45*z-(nx*.48+ny*.62)/radius*.30
        broad=np.sin(xx*.17+yy*.08)*3.4+np.sin(xx*.069-yy*.13)*4.1
        brushed=np.sin(xx*.43+yy*.38)*1.8
        base=np.asarray(Image.new('RGB',(1,1),colour(fill)),dtype=float)[0,0]
        rgb=base[None,None,:]*lighting[...,None]+(broad+brushed)[...,None]
        patina=np.clip((np.sin(xx*.12-yy*.16)+np.cos(xx*.25+yy*.095)-.55)*.14,0,.17)
        green=np.asarray(Image.new('RGB',(1,1),colour('green')),dtype=float)[0,0]
        rgb=rgb*(1-patina[...,None])+green*patina[...,None]
        layer=Image.fromarray(np.clip(np.round(rgb),0,255).astype(np.uint8),'RGB').convert('RGBA')
        self.im.paste(layer,(0,0),mask);self.d=ImageDraw.Draw(self.im)
    def plate(self, xy, fill="copper", rivets=True):
        x0,y0,x1,y1=xy
        self.rect((x0,y0+3,x1,y1), "deep")
        self.volume_poly([(x0,y0),(x1,y0),(x1,y1-3),(x0,y1-3)],fill,volume=.16)
        self.line([(x0+3,y0+2),(x1-3,y0+2)], "gold", 1)
        self.line([(x0+2,y0+3),(x0+2,y1-6)], "metal", 1)
        if y1-y0>18 and x1-x0>22:
            self.line([(x0+4,y1-7),(x1-4,y1-7)],"deep",1)
            self.line([(x1-3,y0+4),(x1-3,y1-8)],"copper",1)
        if rivets:
            for x,y in [(x0+4,y0+5),(x1-4,y0+5),(x0+4,y1-8),(x1-4,y1-8)]: self.rivet(x,y)
    def rivet(self,x,y):
        self.oval((x-1,y-1,x+2,y+2),"deep",None)
        self.rect((x,y-1,x+1,y),"shine",None)
    def leaf(self,x,y,dx,dy,fill="leaf"):
        self.volume_poly([(x,y),(x+dx*.25-dy*.22,y+dy*.25+dx*.22),
                   (x+dx,y+dy),(x+dx*.55+dy*.14,y+dy*.55-dx*.14)],fill,"green",1,.20)
        self.line([(x,y),(x+dx*.8,y+dy*.8)],"mint",1)
    def stem(self,x,y,h,lean=0):
        self.line([(x,y),(x+lean*.4,y-h*.5),(x+lean,y-h)],"ink",4)
        self.line([(x-1,y-1),(x+lean*.4-1,y-h*.5),(x+lean-1,y-h)],"green",2)
        self.leaf(x+lean*.4,y-h*.45,-15,-9)
        self.leaf(x+lean*.65,y-h*.65,15,-12)
    def lantern(self,x,y,size=12,tint="mint"):
        self.line([(x,y-size-8),(x,y-size)],"gold",2)
        self.oval((x-size*.8,y-size,x+size*.8,y+size),"deep")
        self.volume_oval((x-size*.55,y-size*.74,x+size*.55,y+size*.75),tint,"gold",1,.18)
        self.oval((x-size*.27,y-size*.55,x+size*.1,y+size*.15),"shine",None)
        self.line([(x-size*.7,y-size*.7),(x+size*.7,y-size*.7)],"gold",2)
        self.line([(x-size*.6,y+size*.7),(x+size*.6,y+size*.7)],"copper",2)
        self.line([(x,y-size*.7),(x,y+size*.7)],"copper",1)
    def gear(self,x,y,r=34,teeth=12):
        pts=[]
        for i in range(teeth*4):
            a=math.tau*i/(teeth*4)
            rr=r if i%4 in (1,2) else r*.88
            pts.append((x+math.cos(a)*rr,y+math.sin(a)*rr))
        self.volume_poly(pts,"metal",volume=.25)
        self.volume_oval((x-r*.78,y-r*.78,x+r*.78,y+r*.78),"deep","gold",2,.22)
        for i in range(8):
            a=math.tau*i/8
            self.line([(x+math.cos(a)*r*.2,y+math.sin(a)*r*.2),
                       (x+math.cos(a)*r*.73,y+math.sin(a)*r*.73)],"copper",7)
            self.line([(x+math.cos(a)*r*.2-1,y+math.sin(a)*r*.2-1),
                       (x+math.cos(a)*r*.73-1,y+math.sin(a)*r*.73-1)],"gold",2)
        self.volume_oval((x-r*.23,y-r*.23,x+r*.23,y+r*.23),"copper","ink",2,.28)
        self.oval((x-3,y-3,x+3,y+3),"shine","deep",1)
    def moss(self,x,y,w,seed=0):
        rng=random.Random(seed)
        for i in range(13):
            xx=x+rng.randrange(max(1,int(w))); yy=y+rng.randrange(5)
            self.oval((xx,yy,xx+rng.randrange(3,7),yy+3),"green" if i%2 else "leaf",None)
    def finish(self,seed,size=256):
        # Sparse chipped pigment remains inside opaque paint. The deterministic
        # texture adds wear without alpha fringes or an independent roughness pass.
        ar=np.array(self.im); rng=random.Random(seed)
        for _ in range(200):
            x,y=rng.randrange(128),rng.randrange(128)
            if ar[y,x,3]==255:
                delta=rng.choice((-8,-5,4,7))
                ar[y,x,:3]=np.clip(ar[y,x,:3].astype(int)+delta,0,255)
        return Image.fromarray(ar).resize((size,size),Image.Resampling.NEAREST)

def draw_sprite(name,size=256):
    p=Pen(); d=p.d
    if name in ("nursery_bed","nursery_dormant"):
        p.oval((17,90,113,115),"deep","ink")
        p.volume_poly([(17,90),(111,90),(104,113),(25,113)],"copper")
        p.volume_oval((17,82,113,104),"gold")
        p.volume_oval((23,85,107,98),"deep","green")
        for x in range(30,105,8):
            p.line([(x,90),(x+3,92)],"copper",1)
            p.line([(x+1,96),(x+4,95)],"green",1)
        p.line([(28,106),(100,106)],"deep",1)
        for x in (43,64,85):p.line([(x,103),(x+1,110)],"metal",1)
        for x,h,lean in [(38,44,-4),(64,62,3),(88,41,6)]:
            p.stem(x,91,h,lean)
            if name=="nursery_bed":
                for sign in (-1,1):
                    p.leaf(x+lean,97-h,sign*12,-7,'mint')
                p.lantern(x+lean,91-h,8,"mint" if x!=64 else "shine")
            else:
                p.volume_oval((x+lean-4,87-h,x+lean+4,98-h),"green","ink",1)
                p.line([(x+lean,89-h),(x+lean+1,96-h)],"leaf",1)
        for x in (30,49,78,97):p.rivet(x,105)
        p.moss(25,98,71,2)
    elif name in ("sapling","sapling_dormant"):
        p.oval((42,102,86,121),"deep")
        p.poly([(44,100),(84,100),(78,119),(50,119)],"copper")
        p.oval((41,96,87,107),"gold")
        p.oval((47,98,81,103),"deep",None)
        p.stem(64,99,65,-3);p.stem(64,99,45,18)
        p.leaf(62,67,-25,-11)
        if name=="sapling":
            p.leaf(62,49,-30,-20,"mint");p.leaf(62,37,25,-18,"mint")
            p.lantern(82,53,7,"shine")
        else: p.oval((58,30,65,39),"green","ink",1)
    elif name in ("lantern_stalk","reservoir_lantern"):
        p.oval((35,106,93,117),"deep","ink")
        p.plate((48,99,80,110),"copper")
        p.line([(62,104),(62,37),(75,25),(93,29)],"ink",8)
        p.line([(61,104),(61,37),(75,26),(92,30)],"copper",5)
        p.line([(59,101),(59,38),(74,28)],"gold",1)
        p.lantern(89,49,13,"water" if name=="reservoir_lantern" else "shine")
        p.leaf(61,84,-21,-13);p.leaf(62,65,17,-12)
        if name=="reservoir_lantern":
            p.oval((22,112,105,123),"teal","deep",2)
            p.line([(28,114),(95,115)],"water",1)
    elif name in ("signal_dish","relay_tower"):
        p.plate((34,104,94,116),"copper")
        p.poly([(51,105),(59,45),(70,45),(78,105)],"deep")
        p.line([(56,95),(73,75),(58,62),(70,49)],"metal",3)
        p.plate((48,66,82,87),"copper")
        for x in (56,65,74):p.oval((x-2,73,x+2,77),"mint","deep",1)
        if name=="signal_dish":
            p.volume_poly([(25,29),(43,58),(76,69),(98,42)],"copper",volume=.30)
            p.volume_poly([(25,28),(59,44),(97,41),(74,21),(43,20)],"metal",volume=.32)
            p.line([(30,29),(58,40),(88,39)],"shine",2)
            p.line([(45,24),(60,40),(75,24)],"copper",1)
            p.line([(47,53),(72,62),(87,47)],"gold",1)
            p.line([(61,42),(70,18)],"deep",4);p.oval((66,12,75,21),"mint","gold",1)
        else:
            p.line([(64,50),(64,14)],"metal",5)
            for y,r in [(26,24),(43,31)]:
                p.arc((64-r,y-r*.45,64+r,y+r*.45),0,330,"copper",4)
                p.line([(64-r,y),(64+r,y)],"gold",2)
                p.lantern(64-r,y+8,4,"violet");p.lantern(64+r,y+8,4,"mint")
            p.oval((59,10,69,21),"mint","gold",2)
        p.moss(35,108,51,4)
    elif name=="pump_house":
        p.plate((20,99,112,117),"deep")
        p.volume_poly([(35,99),(35,48),(69,25),(102,45),(102,99)],"copper",volume=.27)
        p.volume_poly([(30,48),(68,19),(107,42),(100,51),(68,30),(36,56)],"deep",volume=.28)
        p.line([(36,45),(68,23),(102,43)],"gold",2)
        for step in range(3):
            p.line([(47+step*7,38-step*5),(51+step*7,42-step*5)],"metal",1)
            p.line([(76+step*7,29+step*4),(74+step*7,34+step*4)],"copper",1)
        p.plate((45,48,92,98),"metal")
        p.volume_oval((56,56,81,82),"deep","gold",2)
        p.volume_oval((61,61,76,76),"teal","ink",1)
        for a in (-2.6,-1.9,-1.2,-.5):
            p.line([(68+math.cos(a)*9,69+math.sin(a)*9),(68+math.cos(a)*7,69+math.sin(a)*7)],"shine",1)
        p.line([(68,68),(73,63)],"shine",2)
        for y in (85,89,93):p.line([(56,y),(80,y)],"copper",1)
        p.line([(94,94),(112,94),(112,66)],"ink",12)
        p.line([(94,93),(111,93),(111,67)],"copper",8)
        p.line([(96,90),(108,90),(108,68)],"gold",2)
        for y in (72,83):
            p.line([(107,y),(115,y)],"deep",3)
            p.line([(107,y-1),(114,y-1)],"metal",1)
        p.rect((36,84,44,105),"deep")
        p.line([(24,109),(108,109)],"copper",1)
        p.moss(30,103,70,5)
    elif name=="millwheel":
        p.gear(64,64,52,16)
        for i in range(12):
            a=math.tau*i/12
            x,y=64+math.cos(a)*43,64+math.sin(a)*43
            p.line([(x-math.sin(a)*7,y+math.cos(a)*7),(x+math.sin(a)*7,y-math.cos(a)*7)],"deep",5)
            p.rivet(x,y)
    elif name=="sluice":
        p.plate((20,95,108,115),"deep")
        for x in (25,94):p.plate((x,34,x+10,100),"metal")
        p.plate((24,28,104,41),"copper")
        p.rect((38,44,90,96),"deep")
        for y in range(47,96,11):
            p.volume_poly([(40,y),(88,y),(88,y+7),(40,y+7)],"copper",width=1,volume=.19)
            p.line([(43,y+1),(85,y+1)],"gold",1)
            p.rivet(44,y+4);p.rivet(83,y+4)
        p.line([(64,31),(64,13)],"gold",4);p.gear(64,16,12,8)
        p.volume_poly([(31,101),(98,101),(116,119),(12,119)],"teal",volume=.22)
        for y in (106,113):p.line([(28,y),(99,y)],"water",2)
        p.moss(20,108,13,31);p.moss(99,108,10,32)
    elif name=="observatory":
        p.plate((29,108,101,117),"deep")
        p.poly([(60,79),(41,108),(48,110),(66,85),(87,109),(94,107),(71,77)],"copper")
        p.volume_oval((51,66,81,92),"metal","ink",2)
        p.oval((59,74,73,86),"deep","gold",1)
        p.volume_poly([(34,58),(42,33),(91,49),(84,77)],"copper",volume=.35)
        p.volume_poly([(34,57),(42,35),(56,39),(48,64)],"gold",volume=.28)
        p.volume_poly([(84,47),(99,49),(91,80),(78,73)],"deep",volume=.24)
        p.line([(60,42),(53,66)],"deep",3);p.line([(62,43),(55,67)],"metal",2)
        p.line([(78,48),(71,72)],"deep",3);p.line([(80,49),(73,73)],"gold",2)
        p.volume_oval((32,32,48,60),"teal","gold",3,.24)
        p.oval((35,36,43,52),"water",None)
        p.oval((35,37,39,42),"white",None)
        p.line([(55,43),(82,52)],"shine",2)
        p.line([(68,42),(74,25),(87,21)],"metal",3)
        p.oval((83,16,92,25),"violet","gold",1)
        for x,y in [(26,94),(97,94),(20,106)]:p.leaf(x,y,8,-14)
    elif name in ("mycelial_canopy","mycelial_bud"):
        p.oval((39,106,88,119),"deep",None)
        p.volume_poly([(49,112),(55,79),(54,64),(69,58),(73,81),(80,112)],"violet",volume=.37)
        p.line([(58,106),(61,88),(60,72)],"lilac",2)
        p.line([(68,105),(66,84)],"rose",1)
        if name=='mycelial_canopy':
            # Rounded asymmetrical lip and layered gills replace the original
            # triangular cap. The lower skirt carries the volume at game scale.
            p.volume_oval((12,48,115,83),'deep',volume=.30)
            for x in range(22,110,6):
                p.line([(64,80),(x,66)],'rose' if x%3 else 'violet',1)
            p.volume_poly([(12,63),(19,48),(30,35),(43,28),(58,24),(72,25),(86,32),(98,43),(107,55),(115,65),(105,71),(88,74),(65,76),(40,75),(23,70)],'violet',width=2,volume=.45)
            p.arc((25,29,104,73),190,301,'lilac',2)
            p.line([(18,66),(34,71),(60,73),(85,71),(107,66)],'rose',2)
            marks=[(37,48,5),(59,37,4),(80,44,5),(93,58,3),(62,61,4),(39,63,3)]
        else:
            p.volume_oval((32,29,96,83),'violet',volume=.48)
            p.arc((35,31,92,83),192,278,'lilac',2)
            p.volume_oval((34,68,94,83),'deep',width=1,volume=.24)
            for x in range(40,89,6):p.line([(64,80),(x,71)],'rose',1)
            p.line([(37,69),(51,73),(69,74),(89,69)],'rose',2)
            marks=[(48,48,4),(66,39,4),(79,55,3),(61,63,3)]
        for x,y,r in marks:
            p.volume_oval((x-r,y-r*.6,x+r,y+r*.7),'mint',None,1,.22)
            p.oval((x-r*.55,y-r*.5,x,y),'white',None)
        for x,y in [(48,107),(77,109),(39,114)]:
            p.line([(x,y),(x+5,y-6)],'rose',1)
        p.moss(36,109,52,8)
    elif name=="automaton":
        for x in (19,84):p.plate((x,93,x+27,117),"deep")
        p.volume_oval((24,53,104,115),"copper","ink",3,.36)
        p.volume_oval((32,58,96,106),"metal","deep",3,.31)
        p.oval((46,76,82,106),"deep","gold",2)
        p.gear(64,90,12,8)
        for x,y in [(39,73),(89,75),(40,95),(87,97)]:p.rivet(x,y)
        p.arc((31,58,96,108),33,79,'copper',2)
        p.line([(38,70),(43,66),(49,65)],'shine',1)
        p.plate((28,27,100,69),"deep")
        p.plate((35,32,94,63),"copper")
        p.plate((41,37,88,58),"shade",False)
        for x in (52,76):p.arc((x-6,39,x+6,51),0,180,"shine",2)
        p.line([(60,54),(65,56),(70,54)],"gold",1)
        p.line([(18,83),(26,65)],"ink",12);p.line([(18,83),(26,65)],"metal",7)
        p.line([(110,84),(101,66)],"ink",12);p.line([(110,84),(101,66)],"metal",7)
        p.stem(66,29,19,-8);p.moss(25,61,62,9);p.moss(26,105,72,10)
    elif name=="automaton_eye":
        # The entire 128px pose shares the body's coordinates. Only this face
        # plate is opaque; no approximate world-space facial offset is needed.
        p.plate((41,37,88,58),"shade",False)
        for x in (52,76):
            p.oval((x-5,40,x+5,51),"mint","teal",1)
            p.oval((x-2,41,x,45),"shine",None)
        p.line([(60,54),(65,56),(70,54)],"gold",1)
    elif name=="relay_arch":
        p.plate((9,103,34,120),"deep");p.plate((94,103,119,120),"deep")
        p.curved_band([(24,106),(25,68),(28,46),(42,29),(64,18),(86,31),(102,49),(105,106)],"metal",12)
        for x,y in [(25,81),(29,46),(101,49),(104,83)]:
            p.plate((x-7,y-3,x+7,y+6),"copper",False)
            p.rivet(x-3,y);p.rivet(x+3,y)
        p.line([(45,28),(48,31)],"deep",2);p.line([(81,29),(78,32)],"deep",2)
        for x,y in [(25,94),(33,38),(51,22),(88,36),(104,96)]:
            p.line([(x-2,y),(x+1,y-1)],"shine",1)
        for x,y in [(26,66),(64,18),(104,66)]:p.lantern(x,y+3,8,"violet" if x==64 else "mint")
        for x,y,dx,dy in [(20,91,-10,-15),(29,42,15,-12),(103,93,15,-22),(93,35,-15,-14)]:p.leaf(x,y,dx,dy)
        p.moss(15,107,20,13);p.moss(93,107,21,14)
    elif name=="heart_cradle":
        p.plate((24,104,104,122),"deep")
        p.volume_oval((31,80,98,119),"copper","gold",3,.31)
        p.volume_oval((40,77,89,113),"deep","metal",2,.24)
        p.lantern(64,87,17,"rose")
        for sign in (-1,1):
            pts=[(64+sign*23,108),(64+sign*36,80),(64+sign*37,57),(64+sign*29,39),(64+sign*13,25+(4 if sign==1 else 0))]
            p.curved_band(pts,"metal",9)
            p.leaf(64+sign*36,58,sign*16,-20,"mint")
            p.leaf(64+sign*25,36,sign*12,-15,"leaf")
            p.line([(64+sign*30,82),(64+sign*31,67),(64+sign*28,52)],'green',2)
            p.plate((64+sign*35-5,72,64+sign*35+5,82),'copper',False)
            for xx,yy in [(64+sign*35,76),(64+sign*25,99)]:p.rivet(xx,yy)
        for start,end in [(16,65),(78,115),(128,162)]:
            p.arc((34,84,95,117),start,end,'gold',2)
            p.arc((39,88,91,118),start,end,'deep',1)
        p.line([(45,108),(49,111)],'shine',1);p.line([(81,110),(85,107)],'metal',1)
        p.oval((39,107,49,112),'copper','deep',1);p.oval((41,107,47,109),'shine',None)
        p.plate((76,110,88,115),'metal',False)
        p.moss(34,110,56,15)
    elif name=="heart_rotor":
        ring=[(64+math.cos(a)*46,64+math.sin(a)*46) for a in np.linspace(0,math.tau,33)]
        p.curved_band(ring,"gold",7)
        p.arc((24,24,104,104),0,360,"copper",2)
        for start,end in [(201,229),(243,261),(284,301)]:p.arc((19,19,109,109),start,end,'shine',1)
        for i in range(8):
            a=math.tau*i/8;x=64+math.cos(a)*46;y=64+math.sin(a)*46
            p.volume_oval((x-5,y-5,x+5,y+5),"mint" if i%2 else "violet","deep",2,.25)
            p.oval((x-2,y-3,x,y-1),'shine',None)
            p.line([(64+math.cos(a+.14)*43,64+math.sin(a+.14)*43),(64+math.cos(a+.14)*49,64+math.sin(a+.14)*49)],'copper',1)
        p.line([(64,28),(64,43)],"gold",2);p.line([(64,85),(64,100)],"gold",2)
    elif name=="copper_reed":
        for i,(x,h,lean) in enumerate([(33,52,-8),(51,76,4),(72,62,10),(91,45,9)]):
            p.stem(x,115,h,lean)
            p.oval((x+lean-4,110-h,x+lean+4,129-h),"copper","gold",1)
        p.moss(25,113,72,16)
    elif name in ("seed_lantern","hand_lantern"):
        p.arc((45,17,83,57),180,360,"gold",4)
        p.lantern(64,67,25,"mint" if name=="seed_lantern" else "shine")
        if name=="seed_lantern":
            p.leaf(60,40,-23,-17,"leaf");p.leaf(67,37,21,-18,"mint")
    elif name=="tool_stand":
        p.plate((27,108,101,119),"deep")
        p.plate((35,41,43,109),"copper");p.plate((85,41,93,109),"copper")
        p.plate((24,32,104,48),"metal")
        p.line([(48,47),(48,94)],"gold",4)
        p.poly([(41,87),(55,87),(58,103),(39,103)],"deep")
        p.line([(72,47),(72,92)],"copper",5)
        p.arc((61,80,83,102),0,270,"gold",5)
        for x in (43,64,86):p.rivet(x,39)
    elif name=="water_channel":
        p.volume_poly([(11,38),(108,56),(119,102),(22,83)],"deep",volume=.22)
        p.volume_poly([(17,45),(102,62),(112,92),(25,76)],"teal",volume=.28)
        p.line([(13,37),(109,54),(120,98)],"metal",7)
        p.line([(12,39),(107,57),(117,96)],"gold",2)
        p.line([(22,82),(117,101)],"copper",6)
        for y in (60,68,76):p.line([(31,y),(82,y+11)],"water",2)
        for x,y in [(24,42),(51,47),(80,52),(109,70),(114,87),(41,86),(88,96)]:p.rivet(x,y)
    elif name=="signal_plate":
        p.line([(64,65),(64,116)],"copper",8)
        p.plate((23,24,105,78),"metal")
        p.rect((30,31,98,68),"deep")
        for i in range(3):
            p.arc((41-i*7,38-i*5,84+i*7,70+i*5),205,334,"mint",2)
        p.oval((59,55,66,62),"shine",None)
    elif name=="clockwork_beetle":
        for sign in (-1,1):
            for y in (46,65,83):p.line([(64+sign*22,y),(64+sign*39,y-7),(64+sign*45,y+2)],"metal",4)
        p.oval((39,30,89,99),"deep","ink",3)
        p.oval((41,35,64,93),"copper","gold",2);p.oval((64,35,87,93),"teal","gold",2)
        p.oval((47,14,81,39),"deep","metal",2)
        for x in (54,72):p.oval((x-3,23,x+3,29),"mint",None)
        p.line([(51,17),(43,7)],"gold",2);p.line([(76,17),(85,8)],"gold",2)
        p.gear(64,61,10,7)
    elif name=="watering_can":
        p.arc((21,30,77,86),160,360,"gold",7)
        p.oval((31,52,83,102),"copper","ink",3)
        p.rect((32,68,82,92),"metal","ink",2)
        p.oval((31,47,83,67),"gold","ink",2)
        p.oval((40,51,74,61),"deep",None)
        p.poly([(77,78),(104,52),(114,59),(84,94)],"copper")
        p.oval((102,44,119,62),"metal","ink",2)
        for x,y in [(108,49),(114,52),(108,56)]:p.oval((x,y,x+1,y+1),"deep",None)
    elif name=="survey_flag":
        p.line([(38,118),(38,17)],"ink",6);p.line([(37,116),(37,17)],"gold",3)
        p.poly([(39,20),(99,31),(79,44),(98,57),(39,47)],"violet")
        p.poly([(42,25),(81,32),(62,36),(82,44),(42,41)],"lilac",None)
        p.oval((33,12,42,21),"shine","copper",1)
    elif name=="winding_key":
        p.rect((57,53,71,113),"copper","ink",3)
        p.rect((64,97,84,108),"metal","ink",2)
        for x in (43,80):
            p.oval((x-22,16,x+22,62),"gold","ink",3)
            p.oval((x-12,26,x+12,51),"deep","copper",2)
        p.plate((54,43,74,66),"metal",False)
    elif name=="piston":
        p.plate((40,24,88,54),"deep")
        p.plate((50,48,78,104),"metal")
        p.plate((38,99,90,115),"copper")
        for y in (58,68,78):p.line([(53,y),(75,y)],"copper",3)
        p.line([(54,51),(54,97)],"shine",2)
    elif name=="teacups":
        p.poly([(13,80),(91,68),(117,96),(35,113)],"deep","metal",2)
        for x,y in [(42,72),(86,82)]:
            p.oval((x-18,y+14,x+18,y+24),"copper","gold",1)
            p.oval((x+11,y-1,x+25,y+14),"metal","ink",2)
            p.poly([(x-14,y),(x+14,y),(x+10,y+18),(x-10,y+18)],"metal")
            p.oval((x-14,y-4,x+14,y+7),"shine","ink",1)
            p.oval((x-10,y-1,x+10,y+4),"copper",None)
    elif name=="paper_moth":
        p.line([(64,54),(64,117)],"copper",6)
        p.poly([(61,54),(21,23),(28,69),(59,76)],"paper")
        p.poly([(66,54),(107,30),(94,79),(66,76)],"shine")
        p.line([(27,30),(55,64),(31,66)],"metal",1)
        p.line([(100,35),(73,65),(91,74)],"metal",1)
        p.poly([(58,50),(65,39),(72,52),(68,79),(61,79)],"copper")
        p.line([(63,43),(58,35)],"gold",1);p.line([(67,43),(73,36)],"gold",1)
        p.plate((54,107,75,120),"deep",False)
    elif name=="notebook":
        p.poly([(14,41),(57,32),(64,39),(105,37),(115,98),(68,106),(59,102),(21,108)],"copper")
        p.poly([(18,36),(57,29),(65,36),(103,32),(110,92),(68,99),(60,96),(24,101)],"paper")
        p.line([(62,38),(65,95)],"metal",2)
        p.arc((32,44,52,73),0,360,"green",1)
        p.line([(42,56),(42,87),(34,81)],"green",1)
        for y in (48,57,67,78):
            p.line([(73,y),(96,y-3)],"copper",1)
        p.line([(63,98),(64,113),(70,109)],"rose",3)
    elif name=="tide_gauge":
        p.plate((53,12,76,118),"metal",False)
        p.line([(57,17),(57,111)],"gold",2)
        for i,y in enumerate(range(24,110,9)):
            p.line([(61,y),(72 if i%3==0 else 67,y)],"deep",2)
        p.oval((49,100,81,119),"deep","copper",2)
        p.oval((53,104,77,114),"teal","water",1)
    else:
        raise ValueError(name)
    return p.finish(sum((i+1)*ord(c) for i,c in enumerate(name)),size)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def rectangles():
    out={}
    for i,(short,scale,element) in enumerate(SPECS):
        size=256 if i<30 else 192
        out["forest_"+short]=dict(
            source=[i%8*256,i//8*256,size,size],
            atlas=[8+(i%15)*264,3340+(i//15)*264,size,size] if i<30
                  else [8+(i-30)*200,3872,size,size],
            scale=scale,element=element)
    return out

def build(root=ROOT, from_sheet=False):
    root=Path(root); asset=root/"assets";asset.mkdir(exist_ok=True)
    hd_path=root/"hd_remake_atlas.json"
    hd=json.loads(hd_path.read_text(encoding="utf-8"))
    spec=rectangles()
    def overlap(a,b):
        return a[0]<b[0]+b[2] and b[0]<a[0]+a[2] and a[1]<b[1]+b[3] and b[1]<a[1]+a[3]
    for name,item in spec.items():
        rect=item["atlas"]
        assert rect[0]>=0 and rect[1]>=0 and rect[0]+rect[2]<=4096 and rect[1]+rect[3]<=4096
        for old,r in hd["regions"].items():
            if old not in spec and overlap(rect,r): raise ValueError(f"{name} overlaps preserved {old}")
    module_path=root/"tools/generate_material_maps_413.py"
    modspec=importlib.util.spec_from_file_location("forest_derive",module_path)
    module=importlib.util.module_from_spec(modspec);modspec.loader.exec_module(module)
    source_path=asset/"sprites_living_forest.png"
    if from_sheet:
        sheet=Image.open(source_path).convert("RGBA")
        if sheet.size!=(2048,1280):raise ValueError("living source sheet must be 2048x1280")
    else:
        sheet=Image.new("RGBA",(2048,1280))
        for name,item in spec.items():
            x,y,w,h=item["source"];sheet.paste(draw_sprite(name[7:],w),(x,y))
    materials={}
    height_sheet=Image.new("RGBA",sheet.size)
    for name,item in spec.items():
        x,y,w,h=item["source"];tile=sheet.crop((x,y,x+w,y+h))
        height,specular,normal=module.derive(tile,.16 if item["element"]=="far_forest" else .50)
        materials[name]=dict(image=tile,bump_image=height,normal_image=normal,specular_image=specular)
        height_sheet.paste(height,(x,y))
    old_hashes={k:digest(root/v) for k,v in ORIGINALS.items()}
    # One full atlas at a time: do not retain four 64 MiB decoded buffers.
    with tempfile.TemporaryDirectory(prefix=".forest-build-",dir=root) as tmpdir:
        tmp=Path(tmpdir); staged=[]
        for k,old in ORIGINALS.items():
            image=Image.open(root/old).convert("RGBA")
            if image.size!=(4096,4096):raise ValueError("original atlas must remain 4096x4096")
            for name,item in spec.items():
                x,y,w,h=item["atlas"];image.paste(materials[name][k],(x,y))
            output=tmp/(k+".png");image.save(output,compress_level=1)
            with Image.open(output) as check:check.verify()
            image.close();staged.append((output,root/OUTPUTS[k]))
        for image,name in [(sheet,"sprites_living_forest.png"),(height_sheet,"sprites_living_forest_bump.png")]:
            path=tmp/name;image.save(path,compress_level=1);staged.append((path,asset/name))
        for src,dst in staged:src.replace(dst)
    for k,v in OUTPUTS.items():hd[k]=v
    meta=hd.setdefault("region_meta",{})
    for name,item in spec.items():
        hd["regions"][name]=item["atlas"]
        meta[name]=dict(channel="FOREST",element=item["element"],tint_strength=.05,
                        world_scale=item["scale"],category="living_forest",high_resolution=True,
                        source_sheet="living_forest",forest_asset_version=1,
                        forest_art_revision=3 if name in ('forest_relay_arch','forest_heart_cradle','forest_heart_rotor') else 2)
        if name[7:] in EMITTERS:meta[name]["forest_emitter"]=EMITTERS[name[7:]]
    roles=hd.setdefault("roles",{})
    roles["living_forest"]=list(spec)
    roles["forest_environment"]=DEFAULTS
    roles["forest_decor"]=[n for n in spec if n not in ("forest_nursery_dormant","forest_sapling_dormant","forest_automaton_eye","forest_piston","forest_heart_rotor")]
    hd.setdefault("notes",{})["living_forest"]={
        "schema":"relay-moth-living-art/v1","sprites":len(spec),
        "authoring":"original deterministic pixel illustration; 002 painted-volume refinement; unchanged material derivation",
        "preservation":"Original four atlases are immutable; legacy texels and regions retained exactly.",
        "source":"assets/sprites_living_forest.png","source_height":"assets/sprites_living_forest_bump.png"}
    manifest_path=root/"sprite_sheet_manifest.json"
    manifest=json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["categories"]["living_forest"]=dict(image="assets/sprites_living_forest.png",
       bump_image="assets/sprites_living_forest_bump.png",size=[2048,1280],
       regions={n:v["source"] for n,v in spec.items()})
    effect_path=root/"relay_moth_effects.json"
    effects=json.loads(effect_path.read_text(encoding="utf-8"))
    effects["forest_atmospheres"]={"schema":"relay-moth-forest-atmosphere/v1","presets":ATMOSPHERES}
    contract={"schema":"relay-moth-living-art/v1","edition":"living-forest-002",
      "original_files":{k:{"path":ORIGINALS[k],"sha256":v} for k,v in old_hashes.items()},
      "runtime_files":OUTPUTS,"source":"assets/sprites_living_forest.png",
      "regions":{n:{**v,"sha256":hashlib.sha256(materials[n]["image"].tobytes()).hexdigest()} for n,v in spec.items()}}
    for path,value in [(hd_path,hd),(manifest_path,manifest),(effect_path,effects),(asset/"living_forest_assets.json",contract)]:
        path.write_text(json.dumps(value,indent=2)+"\n",encoding="utf-8")
    assert old_hashes=={k:digest(root/v) for k,v in ORIGINALS.items()},"original art modified"
    return {"sprites":len(spec),"runtime_size":[4096,4096],"original_files":old_hashes,
            "runtime_files":{k:digest(root/v) for k,v in OUTPUTS.items()}}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",type=Path,default=ROOT)
    parser.add_argument("--from-sheet",action="store_true",help="preserve edited source-sheet artwork")
    args=parser.parse_args();print(json.dumps(build(args.root,args.from_sheet),indent=2))

