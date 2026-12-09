#!/usr/bin/env python3
"""Author the eight-room Living Mechanical Forest continuation.

Recovered after the mission execution-host loss. These are fully authored,
validated replacement expansion rooms, not a claim of byte-identical recovery.
The original nine map payloads remain exact. JSON remains editor authority.
"""
from __future__ import annotations
import argparse, copy, hashlib, json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KEYS = ('lantern_nurseries','signal_gardens','copperwater_mills','mycelial_observatory',
        'sleeping_automata','moonlit_reservoir','relay_cathedral','forest_heart')
DONOR='789488e672c9bce6980adb4c856e0d0c264a8abb'

def canonical(v):
    if isinstance(v,dict):return {k:canonical(v[k]) for k in sorted(v)}
    if isinstance(v,list):return [canonical(x) for x in v]
    if isinstance(v,float) and v.is_integer():return int(v)
    return v

def fingerprint(v):
    return hashlib.sha256(json.dumps(canonical(v),ensure_ascii=False,separators=(',',':')).encode()).hexdigest()

def tile_xy(side,f,inset=1):
    x=math.floor(2+35*f+.5);y=math.floor(1+16*f+.5)
    return {'WEST':(inset,y),'EAST':(39-inset,y),'NORTH':(x,inset),'SOUTH':(x,18-inset)}[side]

class Garden:
    def __init__(self,key,index,entry,exit):
        self.key,self.index,self.entry,self.exit=key,index,entry,exit
        self.walls,self.water,self.paths=set(),set(),set()
        self.objects,self.trees,self.decor={},{},[]
        self.nodes,self.residents,self.habitats=[],[],[]
        self.grass,self.moths,self.robots=[],[],[]
        for x in range(1,39):
            if x%7 not in (3,4):self.walls.update(((x,1),(x,17)))
        for y in range(2,17):
            if y%6 not in (2,3):self.walls.update(((1,y),(38,y)))
    def rect(self,x0,y0,x1,y1,kind='wall'):
        target=self.water if kind=='water' else self.walls
        target.update((x,y) for x in range(x0,x1+1) for y in range(y0,y1+1))
    def pool(self,cx,cy,rx,ry):
        self.water.update((x,y) for x in range(max(1,math.floor(cx-rx)),min(38,math.ceil(cx+rx))+1)
          for y in range(max(1,math.floor(cy-ry)),min(17,math.ceil(cy+ry))+1)
          if ((x-cx)/rx)**2+((y-cy)/ry)**2<=1)
    @staticmethod
    def line(points,width,target):
        for a,b in zip(points,points[1:]):
            dx,dy=b[0]-a[0],b[1]-a[1];steps=max(abs(dx),abs(dy),1)
            for i in range(steps+1):
                x,y=round(a[0]+dx*i/steps),round(a[1]+dy*i/steps)
                target.update((x+ox,y+oy) for ox in range(-width,width+1) for oy in range(-width,width+1)
                              if 0<x+ox<39 and 0<y+oy<18)
    def hedge(self,*points,width=0):self.line(points,width,self.walls)
    def path(self,*points,width=0):self.line(points,width,self.paths)
    def clear(self,p):self.walls.discard(tuple(p));self.water.discard(tuple(p))
    def tree(self,x,y,sprite='tree_green'):
        self.trees[(x,y)]={'tile':[x,y],'sprite':sprite};self.walls.add((x,y))
    def sprite(self,name,x,y,scale=1,rot=0):
        d={'editor_id':f'lf-{self.key}-decor-{len(self.decor)+1:02d}','sprite':name,
           'x':x*16+8,'y':y*16+15,'scale':scale,'alpha':1}
        if rot:d['rot']=rot
        self.decor.append(d)
    def node(self,id,kind,tile,objective,links=(),scale=1,sprite=None):
        d={'id':id,'kind':kind,'tile':list(tile),'objective':objective,'links':list(links),'scale':scale}
        if sprite:d['sprite']=sprite
        self.nodes.append(d)
    def resident(self,id,name,profile,tile,variant,work,radius=58):
        self.residents.append({'id':id,'name':name,'profile':profile,'tile':list(tile),'variant':variant,'home_radius':radius,'work_node':work})
    def habitat(self,id,kind,tile,count,node=None,variety=None):
        d={'id':id,'kind':kind,'tile':list(tile),'count':count,'seed':self.index*107+len(self.habitats)*19}
        if node:d['node']=node
        if variety:d['variety']=variety
        self.habitats.append(d)
    def meadow(self,points):
        for i,(x,y,r) in enumerate(points):
            self.grass.append({'x':x*16+8,'y':y*16+12,'radius':r,'density':.74+(i%4)*.10,'seed':self.index*100003+i*1597})
    def moth(self,suffix,tile,variant,colour=220):
        self.moths.append({'id':f'moth_{self.key}_{suffix}','tile':list(tile),'variant':variant,'colour_index':colour})
    def companion(self,id,name,tile,variant,profile):
        self.robots.append({'id':id,'name':name,'tile':list(tile),'variant':variant,'facing':'right','profile':profile})
    def finish(self):
        for side,f in (self.entry,self.exit):
            if side:self.path(tile_xy(side,f,1),tile_xy(side,f,4),width=1)
        self.walls.difference_update(self.paths);self.water.difference_update(self.paths)
        for p in list(self.objects.values())+[x['tile'] for x in self.moths+self.robots+self.residents]:self.clear(p)
        trees=[t for p,t in self.trees.items() if p not in self.paths and p in self.walls]
        styles={}
        for x,y in sorted(self.walls,key=lambda p:(p[1],p[0])):
            sprite=f'blocker_foliage_{(x*7+y*3+self.index)%12:02d}'
            if self.key in ('copperwater_mills','moonlit_reservoir') and (x+y)%3==0:sprite=f'blocker_rock_{12+(x+y)%12:02d}'
            styles[f'{x},{y}']={'sprite':sprite,'kind':'blocker','lut':'blockers','scale':1}
        for t in trees:
            x,y=t['tile'];styles[f'{x},{y}']={'sprite':t['sprite'],'kind':'tree','lut':'blockers','scale':1,'canopy':True}
        positions=list(self.objects.values())
        return {'walls':[list(p) for p in sorted(self.walls,key=lambda p:(p[1],p[0]))],
          'water':[list(p) for p in sorted(self.water,key=lambda p:(p[1],p[0]))],
          'path_cells':[list(p) for p in sorted(self.paths,key=lambda p:(p[1],p[0]))],
          'objects':self.objects,'blocker_styles':styles,'large_trees':trees,'moth_pickups':self.moths,
          'decor_robots':self.robots,'decor_lamps':[],
          'mini_robot_groups':[{'id':f'{self.key}_mini_{i}','variant':v,'count':2,'spawn':positions[i],'requires':'pip','seed':self.index*151+i} for i,v in enumerate(('mint','silver'))],
          'creature_groups':[{'id':f'{self.key}_wild_0','kind':'mushroom_pixie','count':2,'spawn':positions[0],'seed':self.index*193},
                             {'id':f'{self.key}_wild_1','kind':'cat' if self.index%2 else 'rabbit','count':2,'spawn':positions[-1],'seed':self.index*193+1}],
          'grass_clumps':self.grass,'foliage_density':.92,'floor_microtile':4,'outer_border_depth':2,'editor_decor':self.decor,
          'environment':{'schema':'relay-moth-environment/v1','atmosphere':('nursery','signal','mill','observatory','automata','reservoir','cathedral','heart')[self.index-9],
                         'nodes':self.nodes,'residents':self.residents,'habitats':self.habitats},
          'authoring':{'chapter':'living-mechanical-forest-001','layout':'individually authored; recovery revision','logical_size':[640,360]}}

def objective(id,kind,label,tile,complete,hint,requires=(),optional=False,pulse=True):
    d={'object_id':id,'kind':kind,'label':label,'required':1,'complete_line':complete,'hint':hint}
    if requires:d['requires']=list(requires)
    if optional:d['optional']=True
    if pulse:d['interaction']='pulse'
    return d,tile

def room_story(g,title,subtitle,intro,prompt,complete,objectives):
    objects=[]
    for obj,tile in objectives:objects.append(obj);g.objects[obj['object_id']]=list(tile)
    return {'index':g.index,'key':g.key,'title':title,'subtitle':subtitle,'intro':intro,'prompt':prompt,'complete_line':complete,'pattern':'living_forest',
      'previous_room':g.index-1,'previous_side':g.entry[0],'previous_fraction':g.entry[1],
      'next_room':g.index+1 if g.exit[0] else None,'next_side':g.exit[0],'next_fraction':g.exit[1],'objects':objects}

def authored_campaign():
    maps,stories={},[]
    def save(g,s):maps[g.key]=g.finish();stories.append(s)

    g=Garden(KEYS[0],9,('WEST',.5),('NORTH',.72))
    g.hedge((6,3),(15,3),(15,5));g.hedge((5,14),(5,16),(17,16));g.hedge((21,3),(25,3));g.hedge((33,6),(35,6),(35,12));g.hedge((19,10),(19,13),(24,13))
    g.pool(12,11,3,1.6);g.pool(29,14,3.5,1.4)
    g.path((1,9),(7,9),(9,13),(13,13),(17,9),(23,7),(28,7),(31,10),(36,10),width=1)
    g.path((28,7),(27,4),(27,1),width=1);g.path((9,13),(7,15));g.path((31,10),(32,4),(35,4))
    for x,y in [(3,3),(3,16),(10,2),(17,4),(22,2),(30,2),(36,3),(37,15),(23,16),(16,15),(34,16),(2,5)]:g.tree(x,y,'tree_purple' if x%3==0 else 'tree_green')
    s=room_story(g,'THE LANTERN NURSERIES','Warm seedbeds, patient gardeners and the smallest lights in the forest',
      ['The eastern path ends in a sheltered nursery. Small robots have kept the pots tidy through a very long night.',
       'A water clock rests beside the lower pool. Its copper line leads to a sleeping seedbed, then a moth roost between the trees.',
       'Stand beside a waiting mechanism and send a gentle pulse. The gardeners will know what to do next.'],
      'Prime the water clock, wake the seedbed, then invite the moth roost to answer.',
      'The nursery opens its little lantern flowers. A warm path climbs north between the trees.',[
      objective('nursery_water','beacon','WATER CLOCK',(9,12),'The water clock begins its patient drip. A gardener reaches for a watering can.','The water clock waits beside the lower irrigation pool.'),
      objective('nursery_bloom','lantern','SLEEPING SEEDBED',(23,7),'The nursery opens its lantern flowers. Little gardeners return to their beds.','The seedbed needs the water clock.',('nursery_water',)),
      objective('nursery_roost','bell','MOTH ROOST',(30,8),'Moths settle among the open leaves. The northern path answers with a soft light.','The roost is waiting for the lantern flowers.',('nursery_bloom',)),
      objective('nursery_smallest_pot','star','THE SMALLEST POT',(7,15),'Someone has labelled this tiny pot: FOR A VERY SMALL TREE.','A small pot hides beside the southern hedge.',optional=True,pulse=False),
      objective('nursery_paper_wings','bell','PAPER WINGS',(35,4),'A paper moth folded by a gardener rocks in the warm air.','An old gift rests in the quiet northeast alcove.',optional=True,pulse=False)])
    g.node('nursery-clock','pump',(9,12),'nursery_water',('nursery-bed',),.9)
    g.node('nursery-bed','nursery',(23,7),'nursery_bloom',('nursery-roost',),1.25)
    g.node('nursery-roost','relay',(30,8),'nursery_roost',('nursery-bed',),.9)
    g.node('nursery-sprout','plant',(17,6),'nursery_bloom',('nursery-bed',),.85)
    g.resident('resident_thimble','Thimble','gardener',(21,9),'ivy','nursery-bed',55)
    g.resident('resident_bobbin','Bobbin','mechanic',(8,12),'orange','nursery-clock',42)
    g.resident('resident_wick','Wick','lantern',(29,8),'cyan','nursery-roost',62)
    g.habitat('nursery_moths','moth',(29,8),6,'nursery-roost','leaf');g.habitat('nursery_rabbits','rabbit',(8,15),2,'nursery-bed')
    g.companion('lf_seedling','Seedling',(6,11),'pink','gardener')
    g.moth('dew',(17,5),4,204);g.moth('copper',(34,14),0,238);g.moth('paper',(35,4),3,185)
    for x,y in [(7,5),(11,5),(16,7),(22,5),(26,5),(27,11),(29,12),(33,3)]:g.sprite('forest_seed_lantern',x,y,.72)
    for x,y in [(7,6),(10,6),(13,6),(21,5),(24,5),(27,5)]:g.sprite('flower_hd_bell',x,y,.9)
    g.sprite('forest_tool_stand',7,12,.9);g.sprite('forest_tool_stand',24,9,.8);g.sprite('forest_sapling',7,15,.5)
    for x,y in [(11,10),(13,10),(28,13),(30,13)]:g.sprite('forest_copper_reed',x,y,.72)
    g.sprite('forest_paper_moth',35,4,.9)
    g.meadow([(4,6,20),(7,4,17),(15,7,20),(17,12,21),(23,5,17),(25,11,18),(29,4,17),(32,13,20),(35,15,19),(10,15,18)])
    save(g,s)

    g=Garden(KEYS[1],10,('SOUTH',.72),('EAST',.25))
    g.hedge((5,5),(5,11),(12,11));g.hedge((14,3),(14,8),(19,8));g.hedge((24,3),(29,3));g.hedge((17,14),(23,14),(23,16));g.hedge((32,9),(35,9),(35,13))
    g.pool(18,4,2.5,1.3);g.pool(10,15,3,1)
    g.path((27,17),(27,12),(22,10),(18,10),(12,8),(9,7),(8,4),width=1)
    g.path((18,10),(22,6),(28,6),(34,5),(38,5),width=1)
    g.path((9,7),(3,8),(3,4));g.path((27,12),(30,14),(35,15))
    for x,y in [(3,2),(11,2),(16,2),(22,2),(31,3),(37,3),(37,15),(27,15),(16,16),(4,14),(7,11),(21,7)]:g.tree(x,y,'tree_purple' if x%2 else 'tree_green')
    s=room_story(g,'THE FORGOTTEN SIGNAL GARDENS','Old greetings still wait among the listening leaves',
      ['The garden is full of small dishes, each listening in a slightly different direction.',
       'A tuning fork leans towards a receiver. Beyond it, a tall transmitter is wrapped in ivy. Their copper lines have not forgotten where they lead.',
       'Wake the fork, then the receiver and transmitter. The moths can carry a greeting without anyone having to follow in formation.'],
      'Tune the listening fork, open the receiver, then wake the old transmitter.',
      'A patient greeting travels across the garden. The eastern gate listens back.',[
      objective('signal_fork','bell','LISTENING FORK',(9,7),'The tuning fork gives one clear note. A nearby dish turns towards it.','The fork waits on the western listening terrace.'),
      objective('signal_dish','lantern','IVY RECEIVER',(22,6),'The receiver catches the note and sends it along a copper branch.','The dish needs the listening fork.',('signal_fork',)),
      objective('signal_tower','beacon','GARDEN TRANSMITTER',(33,5),'The transmitter answers. Moths trace the old line towards the mills.','The transmitter listens for the receiver.',('signal_dish',)),
      objective('signal_old_hello','star','AN OLD HELLO',(3,4),'The receiver remembers a message: I AM STILL HERE. The next reply has room for a new voice.','A tiny receiver is tucked behind the western leaves.',optional=True),
      objective('signal_cups','bell','TWO CUPS',(35,15),'Two cups have been kept side by side. One is always a little warmer.','A quiet shelf waits in the southeast corner.',optional=True,pulse=False)])
    g.node('signal-fork','relay',(9,7),'signal_fork',('signal-dish',),.9,'forest_signal_dish')
    g.node('signal-dish','relay',(22,6),'signal_dish',('signal-tower',),1.1,'forest_signal_dish')
    g.node('signal-tower','relay',(33,5),'signal_tower',('signal-echo','signal-dish'),1.25)
    g.node('signal-echo','relay',(3,4),'signal_old_hello',(),.65,'forest_signal_dish')
    g.resident('resident_click','Click','surveyor',(10,8),'headset','signal-fork',52)
    g.resident('resident_echo','Echo','lantern',(24,7),'lilac','signal-dish',50)
    g.resident('resident_spool','Spool','scavenger',(31,6),'black','signal-tower',60)
    g.habitat('signal_moths','moth',(23,7),5,'signal-dish','signal');g.habitat('signal_squirrels','squirrel',(7,12),3,'signal-fork')
    g.moth('echo',(3,4),2,220);g.moth('dish',(21,9),1,230);g.moth('cups',(35,15),4,210)
    for x,y in [(7,4),(13,7),(18,10),(27,9),(31,4),(34,14)]:g.sprite('forest_signal_plate',x,y,.75,.07*(x%3-1))
    for x,y in [(6,10),(15,4),(24,4),(29,12)]:g.sprite('forest_seed_lantern',x,y,.7)
    g.sprite('forest_tool_stand',25,12,.85);g.sprite('forest_teacups',35,15,.9);g.sprite('candelabra_small',9,3,.9)
    g.meadow([(3,8,20),(8,6,17),(11,12,20),(15,10,21),(19,13,18),(24,8,18),(28,4,18),(30,12,20),(36,13,18)])
    save(g,s)

    g=Garden(KEYS[2],11,('WEST',.25),('NORTH',.32))
    g.pool(16,8,3,6.8);g.pool(30,9,3,6);g.pool(8,15,3.2,1.4)
    g.hedge((4,3),(10,3),(10,5));g.hedge((20,3),(25,3));g.hedge((20,14),(25,14),(25,16));g.hedge((34,3),(36,3),(36,6))
    g.path((1,5),(7,5),(10,9),(10,12),(16,13),(22,13),(23,9),(25,9),(28,5),(32,5),width=1)
    g.path((23,9),(22,5),(20,3),(13,3),(13,1),width=1);g.path((10,12),(5,12),(5,15));g.path((23,9),(30,11),(35,14),width=1)
    for x,y in [(3,2),(3,16),(6,8),(11,16),(19,16),(23,2),(27,2),(34,2),(37,8),(35,16),(21,6),(7,2)]:g.tree(x,y,'tree_green' if x%3 else 'tree_purple')
    s=room_story(g,'THE COPPERWATER MILLS','Patient wheels beside a silver-brown river',
      ['The mill has forgotten the order of its own footsteps.',
       'The pump can send water, but a closed sluice gives it nowhere to go. The wheel between them needs both a gentle push and an open way out.',
       'Prime the pump and open the far sluice in either order, then return to the central wheel. The permanent footbridges let you inspect both banks safely.'],
      'Prime the pump and open the far sluice, then return to the millwheel.',
      'The mill turns lazily. Water and machinery keep the same gentle rhythm.',[
      objective('mill_prime','beacon','BANK PUMP',(10,12),'The pump draws its first breath. Ripples move down the millrace.','The bank pump rests on the near side of the water.'),
      objective('mill_sluice','lantern','SINGING SLUICE',(29,5),'The sluice opens its copper petals. The wheel now has a way to let water through.','Open the far sluice; the pump and sluice can be readied in either order.'),
      objective('mill_wheel','bell','COPPER MILLWHEEL',(23,9),'The millwheel begins to turn. Water completes the circuit and a mechanic reaches for a different tool.','The wheel needs both a primed pump and an open sluice.',('mill_prime','mill_sluice')),
      objective('mill_measuring_cup','star','THE MEASURING CUP',(5,15),'The cup is marked in drops, puddles and VERY GOOD RAIN.','A tiny workbench sits beside the lower pool.',optional=True,pulse=False),
      objective('mill_water_song','bell','WATER SONG',(35,14),'Three water drops play a tune on a row of forgotten spoons.','Listen beside the far-bank reeds.',optional=True)])
    g.node('mill-pump','pump',(10,12),'mill_prime',('mill-wheel',),.95)
    g.node('mill-wheel','pump',(23,9),'mill_wheel',('mill-pump',),1.35)
    g.node('mill-sluice','sluice',(29,5),'mill_sluice',('mill-wheel',),1.15)
    for id,name,p,t,v,n in [('resident_ratchet','Ratchet','mechanic',(21,10),'orange','mill-wheel'),('resident_dipper','Dipper','gardener',(9,10),'ivy','mill-pump'),('resident_tock','Tock','scavenger',(27,6),'black','mill-sluice')]:g.resident(id,name,p,t,v,n)
    g.habitat('mill_moths','moth',(24,9),5,'mill-wheel','ripple');g.habitat('mill_rabbits','rabbit',(5,13),3,'mill-pump')
    g.moth('cup',(5,15),0,210);g.moth('wheel',(23,11),5,230);g.moth('song',(35,14),1,240)
    for x,y in [(13,5),(13,9),(18,11),(27,7),(32,10),(32,13),(6,14),(10,15)]:g.sprite('forest_copper_reed',x,y,.85)
    for x,y in [(15,13),(17,13),(29,11),(31,11)]:g.sprite('forest_water_channel',x,y,.85)
    g.sprite('forest_tool_stand',21,10,.9);g.sprite('forest_teacups',5,15,.9);g.sprite('forest_reservoir_lantern',35,12,.85)
    g.sprite('forest_signal_plate',11,10,.65);g.sprite('forest_seed_lantern',22,4,.75)
    g.meadow([(5,5,19),(8,8,20),(11,11,18),(21,5,18),(22,12,17),(26,5,16),(34,13,18),(36,8,20)])
    save(g,s)

    g=Garden(KEYS[3],12,('SOUTH',.32),('EAST',.62))
    g.pool(20,9,6.2,3.6)
    g.hedge((5,3),(9,3),(9,5));g.hedge((4,11),(8,11),(8,14));g.hedge((28,3),(32,3),(32,6));g.hedge((28,13),(33,13),(33,15))
    g.path((13,17),(13,12),(10,9),(8,8),(11,6),(17,5),(23,4),(28,6),(31,9),(33,11),(38,11),width=1)
    g.path((13,12),(17,14),(23,15),(28,13),(31,9),width=1)
    g.path((8,8),(4,7),(3,5));g.path((31,9),(35,8),(36,5));g.path((23,15),(21,15))
    for x,y in [(3,2),(2,12),(5,16),(11,2),(16,3),(24,2),(29,2),(37,3),(36,14),(29,16),(19,16),(9,14)]:g.tree(x,y,'tree_purple' if x%3 else 'tree_green')
    s=room_story(g,'THE MYCELIAL OBSERVATORY','A little instrument for looking at very large quiet things',
      ['The fungi are holding a pool perfectly still.',
       'A survey robot has set out a living mirror, a lens and a little telescope. The mirror grows its own soft points of light; the lens remembers how to bring them together.',
       'Wake the mirror and lens, then walk over to the telescope. Some answers arrive when nobody presses anything.'],
      'Wake the living mirror and lens, then approach the waiting telescope.',
      'An answering constellation appears in the patient glass. The eastern fern path opens.',[
      objective('observatory_spores','lantern','LIVING MIRROR',(8,8),'The fungi lift their pale lights. A quiet reflection gathers on the water.','The living mirror grows beneath the western canopy.'),
      objective('observatory_lens','beacon','MOON LENS',(23,4),'The lens catches the rising spores and holds them in one small constellation.','The lens needs the living mirror.',('observatory_spores',)),
      objective('observatory_sky','star','WAITING TELESCOPE',(31,9),'The telescope answers with a constellation shaped like a small wandering moth.','After waking the lens, approach the telescope and look.',('observatory_lens',),pulse=False),
      objective('observatory_first_drawing','star','THE FIRST DRAWING',(3,5),'A very old drawing of a star has six careful legs and two antennae.','An abandoned notebook rests behind the western fungi.',optional=True,pulse=False),
      objective('observatory_leaf_moon','bell','A LEAF MOON',(36,5),'A pocket scope watches a moon-shaped hole in one leaf. It seems very pleased with its discovery.','A small instrument faces the far eastern leaves.',optional=True,pulse=False)])
    g.node('observatory-spores','plant',(8,8),'observatory_spores',('observatory-lens','observatory-notebook'),1.25,'forest_mycelial_canopy')
    g.node('observatory-lens','observatory',(23,4),'observatory_lens',('observatory-scope',),1.05)
    g.node('observatory-scope','observatory',(31,9),'observatory_sky',('observatory-lens',),1.25)
    g.node('observatory-notebook','relay',(3,5),'observatory_first_drawing',(),.65,'forest_notebook')
    g.resident('resident_parallax','Parallax','surveyor',(25,5),'headset','observatory-lens',52)
    g.resident('resident_dot','Dot','gardener',(9,9),'ivy','observatory-spores',45)
    g.resident('resident_lumen','Lumen','lantern',(30,10),'cyan','observatory-scope',52)
    g.habitat('observatory_moths','moth',(29,9),6,'observatory-scope','signal');g.habitat('observatory_fireflies','firefly',(10,8),4,'observatory-spores')
    g.companion('lf_finder','Finder',(28,8),'headset','surveyor')
    g.moth('notebook',(3,5),3,217);g.moth('mirror',(21,15),5,202);g.moth('moon',(36,5),1,232)
    for x,y in [(5,6),(10,5),(15,4),(27,4),(33,7),(11,13),(26,14)]:g.sprite('forest_mycelial_canopy',x,y,.75 if x%2 else .9)
    for x,y in [(5,9),(9,10),(12,5),(18,13),(27,11),(34,9),(29,14)]:g.sprite('forest_mycelial_bud',x,y,.85)
    g.sprite('forest_seed_lantern',4,7,.65);g.sprite('forest_signal_dish',36,5,.65);g.sprite('forest_tool_stand',28,8,.75)
    g.meadow([(4,13,20),(7,5,18),(11,8,17),(14,14,18),(20,4,17),(27,8,18),(30,14,20),(35,12,18)])
    save(g,s)

    g=Garden(KEYS[4],13,('WEST',.62),('SOUTH',.72))
    g.hedge((5,3),(12,3),(12,5));g.hedge((7,12),(7,16),(17,16));g.hedge((25,3),(32,3),(32,6));g.hedge((30,14),(35,14),(35,10))
    g.pool(5,7,1.8,2.2);g.pool(34,6,2,1.5)
    g.path((1,11),(5,11),(8,8),(8,6),(13,8),(20,10),(26,11),(31,12),width=1)
    g.path((20,10),(22,13),(27,14),(27,17),width=1);g.path((13,8),(14,12),(12,15));g.path((26,11),(28,8),(28,4))
    for x,y in [(3,2),(4,15),(10,2),(16,3),(21,3),(27,2),(36,3),(37,13),(31,16),(22,16),(16,14),(10,11)]:g.tree(x,y,'tree_purple' if x%4==0 else 'tree_green')
    s=room_story(g,'THE SLEEPING AUTOMATA GROVE','Some machines have been dreaming long enough to grow a garden',
      ['A great automaton is asleep beneath a blanket of ferns.',
       'The little guardians do not want it hurried. They have hung a night lamp beside its feet and left the old wake-up bell within reach.',
       'Light the lamp first, then walk up to the automaton. It will recognise a visitor without being prodded. If you feel like staying, its little relay has a greeting to send as well.'],
      'Light the night lamp, then approach the sleeping automaton.',
      'The old machine stretches. Its guardians sit down for a rest; the reservoir path is open.',[
      objective('grove_nightlamp','lamp','NIGHT LAMP',(8,6),'The night lamp warms the ferns. A sleepy guardian lifts its head.','The lamp waits along the western fern path.'),
      objective('grove_automaton','dawn','SLEEPING AUTOMATON',(20,10),'The automaton opens its little window-eyes and starts a slow breathing rhythm.','After lighting the lamp, walk up to the automaton and let it notice you.',('grove_nightlamp',),pulse=False),
      objective('grove_greeting','beacon','LONG-DISTANCE GREETING',(31,12),'The automaton sends its first hello in many years.','Optional: the far relay can send a greeting once the automaton is awake.',('grove_automaton',),optional=True),
      objective('grove_teacup','star','GUARDIAN TEACUP',(12,15),'A guardian has planted a flower in a chipped teacup.','Look beside the quiet southwest root.',optional=True,pulse=False),
      objective('grove_sleep_schedule','bell','SLEEP SCHEDULE',(28,4),'The schedule reads: REST, REST, LISTEN FOR FRIENDS, REST.','A small service hatch hides behind the upper ferns.',optional=True,pulse=False)])
    g.node('grove-lamp','lamp',(8,6),'grove_nightlamp',('grove-automaton',),1)
    g.node('grove-automaton','automaton',(20,10),'grove_automaton',('grove-relay',),1.35)
    g.node('grove-relay','relay',(31,12),'grove_greeting',(),.85)
    g.resident('resident_doze','Doze','guardian',(18,8),'cream','grove-automaton',42)
    g.resident('resident_snooze','Snooze','guardian',(22,10),'black','grove-automaton',50)
    g.resident('resident_patch','Patch','mechanic',(29,11),'orange','grove-relay',52)
    g.resident('resident_lull','Lull','lantern',(9,8),'lilac','grove-lamp',42)
    g.habitat('grove_moths','moth',(18,8),5,'grove-lamp','amber');g.habitat('grove_rabbits','rabbit',(12,15),3,'grove-automaton')
    g.companion('lf_doze_apprentice','Nap',(25,12),'cream','guardian')
    g.moth('hatch',(28,4),2,215);g.moth('tea',(12,15),0,194);g.moth('fern',(5,11),4,234)
    for x,y in [(7,9),(11,7),(16,9),(18,13),(23,11),(25,7),(30,8),(33,14)]:g.sprite('foliage_hd_fern',x,y,1.15)
    g.sprite('forest_notebook',28,4,.9);g.sprite('forest_teacups',12,15,.9);g.sprite('forest_clockwork_beetle',23,7,.9)
    for x,y in [(5,5),(17,4),(26,13),(32,10)]:g.sprite('forest_mycelial_bud',x,y,.9)
    g.meadow([(4,8,22),(7,15,20),(11,10,19),(15,5,19),(17,11,20),(20,6,20),(23,13,20),(28,7,22),(32,14,20),(35,15,19)])
    save(g,s)

    g=Garden(KEYS[5],14,('NORTH',.72),('WEST',.68))
    g.pool(21,9,15.3,6.5)
    # Four islands joined by a broad south causeway and a quieter north loop.
    for x0,y0,x1,y1 in [(10,5,14,8),(21,10,25,13),(29,6,33,9),(25,3,29,5)]:
        for x in range(x0,x1+1):
            for y in range(y0,y1+1):g.clear((x,y))
    g.path((27,1),(27,4),(31,7),(31,8),(27,10),(23,11),(17,11),(12,9),(12,7),width=1)
    g.path((23,11),(18,13),(12,12),(7,12),(1,12),width=1)
    g.path((12,7),(10,5),(12,3),(19,3),(27,4))
    g.path((23,11),(27,14),(31,15),(35,15),(36,12),width=1)
    g.hedge((4,3),(8,3));g.hedge((3,14),(5,16),(9,16));g.hedge((35,4),(37,4),(37,7))
    for x,y in [(3,2),(7,2),(15,2),(21,2),(31,2),(37,3),(37,16),(28,16),(16,16),(3,15),(8,10)]:g.tree(x,y,'tree_purple' if x%3==1 else 'tree_green')
    s=room_story(g,'THE MOONLIT RESERVOIR','Four small islands keeping company with a very large moon',
      ['The trees step aside for a broad quiet reservoir.',
       'Permanent causeways join the islands. A copper sluice can set the surface moving; an island lantern will give the moths somewhere to gather.',
       'The far listening post has a path to the cathedral. The tide gauge prefers the longer northern walk.'],
      'Wake the copper sluice, light the island lamp, then answer the listening post.',
      'Ripples join the islands. A listening path leads west towards the cathedral.',[
      objective('reservoir_sluice','beacon','MOON SLUICE',(12,7),'The sluice eases open. Silver ripples spread from its copper mouth.','The first island holds the reservoir sluice.'),
      objective('reservoir_lamp','lantern','ISLAND LAMP',(23,11),'The island lamp gathers the water moths in a slow, bright orbit.','The island lamp waits for moving water.',('reservoir_sluice',)),
      objective('reservoir_post','bell','LISTENING POST',(31,8),'The post returns a soft note from beneath the branches. The cathedral has heard you.','The far listening post needs the island lamp.',('reservoir_lamp',)),
      objective('reservoir_tide_marks','star','TIDE MARKS',(10,5),'Tiny height marks record every remarkable puddle since the first rain.','A narrow northern path leads to an old gauge.',optional=True,pulse=False),
      objective('reservoir_drifter','lamp','THE LITTLE DRIFTER',(35,15),'A lantern boat makes a small circle near the shore. Someone has tied it safely to a reed.','A quiet light waits beyond the southern causeway.',optional=True,pulse=False)])
    g.node('reservoir-sluice','sluice',(12,7),'reservoir_sluice',('reservoir-lamp',),1.15)
    g.node('reservoir-lamp','lamp',(23,11),'reservoir_lamp',('reservoir-post',),1.2)
    g.node('reservoir-post','relay',(31,8),'reservoir_post',('reservoir-drifter',),1)
    g.node('reservoir-drifter','lamp',(35,15),'reservoir_drifter',(),.75,'forest_reservoir_lantern')
    g.resident('resident_buoy','Buoy','mechanic',(13,7),'orange','reservoir-sluice',48)
    g.resident('resident_reflection','Reflection','lantern',(24,12),'cyan','reservoir-lamp',48)
    g.resident('resident_reed','Reed','surveyor',(30,8),'headset','reservoir-post',50)
    g.habitat('reservoir_moths','moth',(23,12),6,'reservoir-lamp','ripple');g.habitat('reservoir_fireflies','firefly',(12,7),4,'reservoir-sluice');g.habitat('reservoir_rabbits','rabbit',(31,8),2,'reservoir-post')
    g.companion('lf_buoy','Little Buoy',(27,4),'cyan','lantern')
    g.moth('tide',(10,5),5,242);g.moth('island',(23,12),4,210);g.moth('drifter',(35,15),1,226)
    for x,y in [(9,6),(14,8),(18,12),(22,13),(26,10),(33,7),(31,13),(34,14)]:g.sprite('forest_copper_reed',x,y,.8)
    for x,y in [(11,6),(26,4),(22,12),(32,8)]:g.sprite('forest_reservoir_lantern',x,y,.65)
    g.sprite('forest_tide_gauge',10,5,.95);g.sprite('forest_tool_stand',32,6,.7)
    g.meadow([(5,11,20),(11,5,16),(13,8,17),(23,12,17),(27,4,17),(31,7,17),(35,15,18),(18,13,16)])
    save(g,s)

    g=Garden(KEYS[6],15,('EAST',.68),('NORTH',.5))
    # Twin colonnades make the two independent relay sources equally visible.
    g.hedge((5,3),(5,8));g.hedge((35,3),(35,8));g.hedge((6,13),(6,16),(14,16));g.hedge((26,16),(34,16),(34,13))
    g.pool(3,10,1.2,3);g.pool(37,10,1.2,3)
    for x,y in [(10,4),(10,11),(15,4),(15,11),(25,4),(25,11),(30,4),(30,11),(18,2),(22,2),(3,3),(37,3),(3,16),(37,16)]:g.tree(x,y,'tree_purple' if x%5 else 'tree_green')
    g.path((38,12),(33,12),(28,8),(23,8),(20,8),(17,8),(12,8),(7,10),width=1)
    g.path((12,8),(15,5),(20,5),(25,5),(28,8),width=1)
    g.path((20,8),(20,5),(20,1),width=1);g.path((20,8),(20,13),(12,13),(9,15));g.path((28,8),(33,6),(33,3))
    s=room_story(g,'THE RELAY CATHEDRAL','Branches, antennae and a song with room for every small voice',
      ['There is no roof here, only branches listening together.',
       'Two relay boughs face one another across an open nave. Neither is more important than the other. When both answer, the heart bell can carry their shared note deeper into the forest.',
       'Choose either side. The moths will show the lines that have awakened, and the little caretakers will keep their own steady rounds.'],
      'Wake either relay bough, then the other; let the heart bell join them.',
      'Both boughs answer as one. A living signal climbs towards the forest heart.',[
      objective('cathedral_west','lantern','WEST RELAY BOUGH',(12,8),'The west bough answers. Moths trace its copper branches towards the bell.','Either relay bough can wake first.'),
      objective('cathedral_east','lantern','EAST RELAY BOUGH',(28,8),'The east bough answers. Its lights find the waiting line from the west.','Either relay bough can wake first.'),
      objective('cathedral_bell','bell','HEART BELL',(20,5),'The heart bell joins the two signals. Even the smallest lantern keeps its own note.','The heart bell listens for both boughs.',('cathedral_west','cathedral_east')),
      objective('cathedral_small_choir','star','THE SMALL CHOIR',(9,15),'A row of tiny bell shells plays a song too quiet for large machines.','Listen behind the southwest roots.',optional=True),
      objective('cathedral_last_builder','beacon','THE LAST BUILDER',(33,3),'A tool is laid down beside an unfinished leaf. The next line belongs to someone else.','An old work perch overlooks the east bough.',optional=True,pulse=False)])
    g.node('cathedral-west','relay',(12,8),'cathedral_west',('cathedral-bell','cathedral-choir'),1.2)
    g.node('cathedral-east','relay',(28,8),'cathedral_east',('cathedral-bell',),1.2)
    g.node('cathedral-bell','heart',(20,5),'cathedral_bell',('cathedral-west','cathedral-east'),1.1)
    g.node('cathedral-choir','lamp',(9,15),'cathedral_small_choir',(),.7)
    g.resident('resident_cant','Cant','lantern',(11,10),'cyan','cathedral-west',50)
    g.resident('resident_counter','Counter','lantern',(29,10),'pink','cathedral-east',50)
    g.resident('resident_keystone','Keystone','mechanic',(21,7),'orange','cathedral-bell',42)
    g.resident('resident_little_bell','Little Bell','guardian',(20,9),'cream','cathedral-bell',68)
    g.habitat('cathedral_west_moths','moth',(11,7),4,'cathedral-west','signal');g.habitat('cathedral_east_moths','moth',(29,7),4,'cathedral-east','signal')
    g.moth('choir',(9,15),0,221);g.moth('nave',(20,11),3,239);g.moth('builder',(33,3),5,208)
    for x,y in [(12,5),(28,5),(20,10)]:g.sprite('forest_relay_arch',x,y,1.1)
    for x,y in [(5,8),(17,8),(23,8),(35,8)]:g.sprite('forest_seed_lantern',x,y,.9)
    for x,y in [(10,13),(30,13),(16,3),(24,3)]:g.sprite('forest_signal_plate',x,y,.8)
    g.sprite('forest_tool_stand',33,3,.8);g.sprite('forest_seed_lantern',10,14,.75)
    for x,y in [(6,15),(16,15),(24,15),(34,15)]:g.sprite('foliage_hd_spiral',x,y,1.05)
    g.sprite('forest_notebook',32,3,.7)
    g.meadow([(4,6,20),(5,13,20),(10,4,16),(11,12,18),(17,7,17),(23,7,17),(29,12,18),(31,3,17),(35,14,18),(20,12,18)])
    save(g,s)

    g=Garden(KEYS[7],16,('SOUTH',.5),(None,.5))
    g.pool(8,6,3,2);g.pool(32,6,3,2);g.pool(8,14,3,1.5);g.pool(32,14,3,1.5)
    g.hedge((4,8),(4,11));g.hedge((35,8),(35,11))
    g.path((20,17),(20,12),(20,7),width=1)
    g.path((20,12),(15,12),(11,10),(14,7),(20,7),(26,7),(30,10),(26,12),(20,12),width=1)
    g.path((11,10),(6,10),(5,4));g.path((30,10),(34,10),(35,15))
    for x,y in [(2,2),(3,15),(8,2),(13,3),(19,2),(25,3),(31,2),(37,3),(37,15),(28,16),(12,16),(20,3)]:g.tree(x,y,'tree_purple' if x%3==1 else 'tree_green')
    s=room_story(g,'THE HEART OF THE FOREST','A small warm answer, with room to wander afterwards',
      ['The heart is much smaller than anyone expected.',
       'It is not a great engine. It is a cradle of seeds, cups, little tools and carefully saved signals. Every place you helped has left one soft rhythm here.',
       'Wake its breath and its memory in either order. Then stand beside the cradle and send one last gentle pulse. Nothing will ask your friends to stay behind.'],
      'Wake the breath and memory of the forest, then greet its little heart.',
      'The forest keeps its own gentle rhythm now. Every path remains yours to wander.',[
      objective('heart_breath','beacon','THE FOREST BREATH',(11,10),'The heart takes a slow breath. Lantern seeds rock in the warm air.','The left-hand mechanism remembers water and growing things.'),
      objective('heart_memory','star','THE FOREST MEMORY',(30,10),'Old greetings return, each in its own small voice.','The right-hand mechanism remembers listening and companionship.'),
      objective('heart_song','dawn','THE LITTLE HEART',(20,7),'The little heart answers. Moths, machines and friends keep the song together.','The cradle is ready when breath and memory are awake.',('heart_breath','heart_memory')),
      objective('heart_first_seed','lamp','THE FIRST SEED',(5,4),'The first lantern seed is no bigger than a button. It has a very patient label.','A tiny pot waits in the northwest grove.',optional=True,pulse=False),
      objective('heart_spare_seat','bell','A SPARE TOOL',(35,15),'A little tool waits beside the heart for whoever arrives next. Its handle has never been too large for a small hand.','A tidy tool stand waits beyond the eastern roots.',optional=True,pulse=False)])
    g.node('heart-breath','nursery',(11,10),'heart_breath',('heart-cradle','heart-first-seed'),1.05)
    g.node('heart-memory','observatory',(30,10),'heart_memory',('heart-cradle',),1.05)
    g.node('heart-cradle','heart',(20,7),'heart_song',('heart-breath','heart-memory'),1.35)
    g.node('heart-first-seed','plant',(5,4),'heart_first_seed',(),.65)
    g.resident('resident_mender','Mender','mechanic',(18,8),'orange','heart-cradle',48)
    g.resident('resident_keeper','Keeper','gardener',(12,12),'ivy','heart-breath',52)
    g.resident('resident_listener','Listener','surveyor',(29,12),'headset','heart-memory',52)
    g.resident('resident_button','Button','scavenger',(22,9),'black','heart-cradle',54)
    g.habitat('heart_moths','moth',(20,8),8,'heart-cradle','amber');g.habitat('heart_fireflies','firefly',(12,10),4,'heart-breath');g.habitat('heart_rabbits','rabbit',(29,12),4,'heart-memory')
    g.moth('seed',(5,4),0,230);g.moth('memory',(30,12),3,220);g.moth('friend',(35,15),1,240)
    for x,y in [(8,9),(15,5),(18,11),(22,11),(25,5),(32,9)]:g.sprite('forest_seed_lantern',x,y,.8)
    for x,y in [(7,5),(9,7),(31,5),(33,7),(7,13),(33,13)]:g.sprite('forest_copper_reed',x,y,.7)
    g.sprite('forest_relay_arch',20,13,1.3);g.sprite('forest_tool_stand',35,15,.72);g.sprite('forest_signal_plate',29,11,.75)
    g.meadow([(4,4,19),(5,11,20),(11,11,20),(16,8,17),(20,11,18),(24,8,17),(29,11,20),(35,12,20),(20,15,20)])
    save(g,s)
    return maps,stories

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--root',type=Path,default=ROOT)
    ap.add_argument('--replace-expansion',action='store_true',help='Explicitly replace only expansion rooms; do not use over owner editor changes.')
    ap.add_argument('--write-preservation-fixture',action='store_true',help='Freeze original PR39 payload hashes before the first append.')
    args=ap.parse_args();mp=args.root/'relay_moth_maps.json';sp=args.root/'relay_moth_story.json'
    maps=json.loads(mp.read_text());story=json.loads(sp.read_text())
    original=copy.deepcopy({k:v for k,v in maps['rooms'].items() if k not in KEYS})
    old_specs=[copy.deepcopy(r) for r in story['rooms'] if r['key'] not in KEYS]
    assert len(original)==9 and len(old_specs)==9 and old_specs[-1]['key']=='morning_garden','Unexpected original campaign'
    if set(KEYS)&set(maps['rooms']) and not args.replace_expansion:raise SystemExit('Expansion exists. Refusing to overwrite editor-authoritative rooms without --replace-expansion.')
    if args.write_preservation_fixture:
        fp=args.root/'tests/fixtures/living_forest_preservation.json'
        if fp.exists():raise SystemExit('Refusing to replace the frozen preservation fixture.')
        assert old_specs[-1].get('next_room') is None,'Freeze fixture before first continuation write'
        fp.parent.mkdir(parents=True,exist_ok=True)
        fixture={'schema':'relay-moth-preservation/v1','donor_commit':DONOR,'maps':{k:fingerprint(v) for k,v in original.items()},'story':{r['key']:fingerprint(r) for r in old_specs}}
        fp.write_text(json.dumps(fixture,indent=2)+'\n')
    additions,specs=authored_campaign();maps['rooms'].update(additions)
    old_specs[-1].update(next_room=9,next_side='EAST',next_fraction=.5)
    story['rooms']=old_specs+specs
    story['campaign']={'schema':'relay-moth-campaign/v1','title':'The Living Mechanical Forest','original_rooms':9,'expansion_rooms':list(KEYS),'completion_object':'heart_song',
      'ending':{'title':'THE FOREST KEEPS SINGING','lines':[
        'The water clocks tick. The lantern gardens open. The old machines make room for the little ones.',
        'Your moths have carried the song from branch to branch, and every friend has brought a different small rhythm.',
        'The heart does not need you to keep turning it. Stay a while, or wander back. The forest will remember.']}}
    assert original=={k:maps['rooms'][k] for k in original},'Original map mutation'
    mp.write_text(json.dumps(maps,indent=2,ensure_ascii=False)+'\n');sp.write_text(json.dumps(story,indent=2,ensure_ascii=False)+'\n')
    print('Authored eight recovery expansion rooms; original nine map payloads exact.')
    print('Original room payload SHA256:',fingerprint(original))

if __name__=='__main__':main()
