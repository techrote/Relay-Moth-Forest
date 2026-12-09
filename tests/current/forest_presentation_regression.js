'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const P=require(path.join(root,'forest_presentation.js'));
const atlas=JSON.parse(fs.readFileSync(path.join(root,'hd_remake_atlas.json'),'utf8'));
const effects=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_effects.json'),'utf8'));
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function fixture(){
 const calls=[];
 const game={graphics:{forestAtmosphere:true,forestDetail:2},maps:{rooms:{}},room:{key:'test'},effects:{data:effects},
 art:{regions:atlas.regions,roles:atlas.roles,regionMeta(n){return atlas.region_meta[n]||{};},worldSize(n){const r=atlas.regions[n];assert(r,'unknown sprite '+n);const s=.18*(atlas.region_meta[n]?.world_scale??1);return[r[2]*s,r[3]*s];}},
 luts:{rgb(){return[.6,.8,.7]}},hdTint(){return[.6,.8,.7]},
 renderer:{addHD(...a){calls.push({type:'hd',a})},add(...a){calls.push({type:'fx',a})},addGround(...a){calls.push({type:'ground',a})}},
 state:{isDone(){throw Error('presentation read progression')}}};
 for(const name of ['ensureBackground','rebuildStatic','move','pulse','save'])game[name]=()=>{throw Error('presentation touched '+name)};
 return {game,calls};
}
function life(nodes=[]){return{time:0,atmosphere:'nursery',nodes,residents:[],wildlife:[],moths:[],signals:[],interactions:[],companionActivities:[]};}
function node(kind='pump',i=0){return{id:'node'+i,kind,x:80+i*13,y:160,activation:0,active:false,phase:.37+i*.23,scale:1};}
function hd(calls){return calls.filter(x=>x.type==='hd').map(x=>x.a);}
test('Original rooms with no environment submit nothing',()=>{
 const {game,calls}=fixture(),l=life();P.render(game,l,2);assert.equal(calls.length,0);assert.deepEqual(P.lights(game,l),[]);assert.deepEqual(P.casters(game,l),[]);
});
test('All nine machine kinds have physical dormant and restored poses',()=>{
 for(const kind of Object.keys(P.DEFAULT_SPRITES)){const {game,calls}=fixture(),n=node(kind),l=life([n]);P.render(game,l);assert(hd(calls).length>0,kind);calls.length=0;n.activation=1;n.active=true;l.time=4;P.render(game,l);assert(hd(calls).length>0,kind);for(const a of hd(calls)){assert(a.slice(1,6).every(Number.isFinite));assert.equal(a[6],false);}}
});
test('Simulation-normalized empty sprite overrides select each default machine',()=>{
 for(const kind of Object.keys(P.DEFAULT_SPRITES))for(const sprite of ['', '  ']){
  const {game,calls}=fixture(),n={...node(kind),sprite},l=life([n]);P.render(game,l);
  assert(hd(calls).length>0,kind+' normalized optional sprite');assert(P.nodeBounds(game,{kind,sprite,tile:[8,8]}));
 }
});
test('Late restoration integrates phase without wall-clock angular jumps',()=>{
 const {game,calls}=fixture(),n=node('pump'),l=life([n]);l.time=100000;P.render(game,l);
 const before=hd(calls).find(x=>x[0]==='forest_millwheel')[7];calls.length=0;n.active=true;n.activation=.01;l.time+=.016;P.render(game,l);
 const after=hd(calls).find(x=>x[0]==='forest_millwheel')[7];assert(Math.abs(after-before)<.01);
});
test('Quality controls preserve inhabitants and physical machinery',()=>{
 const {game,calls}=fixture(),l=life([node('pump')]);l.residents=[{id:'a',profile:'gardener',x:120,y:130,vx:0,vy:0,phase:0,gesture:'water'}];
 P.render(game,l);const physical=hd(calls).map(x=>x[0]);calls.length=0;game.graphics.forestAtmosphere=false;game.graphics.forestDetail=0;P.render(game,l);
 assert.deepEqual(hd(calls).map(x=>x[0]),physical);assert.equal(P.diagnostics(l).fx,0);assert.deepEqual(P.lights(game,l),[]);
});
test('Resident work uses distinct source-material tools and leaves descriptors unchanged',()=>{
 const {game,calls}=fixture(),l=life();
 l.residents=[['gardener','water'],['mechanic','tap'],['surveyor','scan'],['lantern','raise']].map(([profile,gesture],i)=>({id:'r'+i,profile,gesture,x:100+i*20,y:100,vx:0,vy:0,phase:i}));
 const before=JSON.stringify(l);Object.freeze(l.residents);for(const a of l.residents)Object.freeze(a);
 P.render(game,l);const names=new Set(hd(calls).map(x=>x[0]));for(const n of ['forest_watering_can','forest_winding_key','forest_survey_flag','forest_hand_lantern'])assert(names.has(n),n);assert.equal(JSON.stringify(l),before);
});
test('Authored flip and wheel rotation remain ordinary HD material submissions',()=>{
 const {game,calls}=fixture(),n=node('pump'),l=life([n]);n.flip=true;l.time=2;P.render(game,l);
 assert(hd(calls).some(x=>x[0]==='forest_millwheel'&&x[7]!==0&&x[9]===true));
 assert(hd(calls).every(x=>x[6]===false));
});
test('All maliciously oversized arrays obey independent fixed budgets',()=>{
 const {game,calls}=fixture(),l=life(Array.from({length:2000},(_,i)=>node('pump',i%24)));
 game.graphics.forestDetail=3;
 l.residents=Array.from({length:2000},(_,i)=>({id:'r'+i,profile:'lantern',gesture:'raise',x:80,y:80}));
 l.wildlife=Array.from({length:2000},()=>({kind:'beetle',x:80,y:80}));
 l.moths=Array.from({length:2000},()=>({variant:1,x:80,y:80,wing:1}));
 l.signals=Array.from({length:2000},()=>({x:80,y:80}));
 l.interactions=Array.from({length:2000},()=>({x:80,y:80,payload:'seed'}));
 for(const n of l.nodes){n.activation=1;n.active=true;}
 P.render(game,l);const d=P.diagnostics(l);assert(d.hd<=224&&d.fx<=112&&d.cachedNodes<=24);assert(P.lights(game,l).length<=6);assert(P.casters(game,l).length<=12);
});
test('Room and in-place authoring changes retire bounded animation state',()=>{
 const {game,calls}=fixture(),l=life([node('pump')]);
 for(let i=0;i<200;i++){l.nodes[0]={...node('pump'),id:'fresh'+i};l.time+=.016;P.render(game,l);calls.length=0;}
 assert(P.diagnostics(l).cachedNodes<=24);
 l.nodes=[{...node('pump'),id:'next'}];P.render(game,l);assert.equal(P.diagnostics(l).cachedNodes,1);
 calls.length=0;l.nodes=[{...node('pump'),x:NaN},{...node('pump'),y:Infinity}];P.render(game,l);assert.equal(hd(calls).length,0);
});
test('Twenty thousand simulation frames retain finite bounded presentation state',()=>{
 const {game,calls}=fixture(),l=life([node('pump'),node('heart',1)]);game.graphics.forestAtmosphere=false;
 for(let i=0;i<20000;i++){l.time=i/60;l.nodes[0].activation=(Math.sin(i/90)+1)/2;P.render(game,l);for(const a of hd(calls))assert(a.slice(1,6).every(Number.isFinite));calls.length=0;}
 assert.equal(P.diagnostics(l).cachedNodes,2);
});
test('Reciprocal exchanges render at most eight small physical items',()=>{
 const {game,calls}=fixture(),l=life([node('lamp')]);l.interactions=Array.from({length:100},(_,i)=>({x:50+i,y:60,progress:.5,payload:i%2?'seed':'copper'}));
 P.render(game,l);assert.equal(hd(calls).filter(a=>['forest_seed_lantern','forest_winding_key'].includes(a[0])).length,8);
});
test('F8 consumes identical machine centers/scales/rotations through its private painter',()=>{
 const {game,calls}=fixture(),l=life(Object.keys(P.DEFAULT_SPRITES).map((k,i)=>({...node(k,i),activation:.6,active:true})));l.time=4;
 P.render(game,l);const live=hd(calls),raster=[];P.raster(game,l,{sprite(ctx,name,x,y,opts){raster.push({name,x,y,opts})}},{});
 assert.equal(raster.length,live.length);
 raster.forEach((r,i)=>{const a=live[i],[w,h]=game.art.worldSize(r.name);assert.equal(r.name,a[0]);assert.equal(r.x,a[1]);assert.equal(r.y,a[2]);assert.equal(r.opts.anchor,'center');assert.equal(w*r.opts.scale,a[3]);assert.equal(h*r.opts.scale,a[4]);assert.equal(r.opts.rot,a[7]);});
});
test('Raster failures propagate to the export owner cleanup path',()=>{
 const {game}=fixture(),l=life([node('pump')]);assert.throws(()=>P.raster(game,l,{sprite(){throw Error('export sentinel')}},{}),/export sentinel/);
});
test('Authoring bounds include all rotating parts and piston travel without changing caches',()=>{
 for(const kind of Object.keys(P.DEFAULT_SPRITES)){
 const {game,calls}=fixture(),n={...node(kind),activation:1,active:true,scale:1.35,phase:1.17};
 const l=life([n]),b=P.nodeBounds(game,n);assert(b);assert.equal(P.diagnostics(l).cachedNodes,0);
 for(let i=0;i<120;i++){l.time=i*.1;P.render(game,l);
 for(const a of hd(calls)){const [name,x,y,w,h,alpha,glow,rot]=a;for(const sx of[-1,1])for(const sy of[-1,1]){const xx=x+sx*w*.5*Math.cos(rot)-sy*h*.5*Math.sin(rot),yy=y+sx*w*.5*Math.sin(rot)+sy*h*.5*Math.cos(rot);assert(xx>=b.x0-1e-7&&xx<=b.x1+1e-7&&yy>=b.y0-1e-7&&yy<=b.y1+1e-7,kind+' '+name);}}calls.length=0;}
 }
});
test('Rotating parts remain behind their housing under the actual lowest-quad-corner depth rule',()=>{
 const bottom=a=>a[2]+Math.abs(a[3]*.5*Math.sin(a[7]))+Math.abs(a[4]*.5*Math.cos(a[7]));
 for(const kind of ['pump','heart'])for(const scale of [.25,1,1.35,4]){
  const {game,calls}=fixture(),n={...node(kind),scale,activation:1,active:true},l=life([n]);
  for(let frame=0;frame<720;frame++){
   l.time=frame*.1;P.render(game,l);const rows=hd(calls);
   const body=rows.find(a=>a[0]===P.DEFAULT_SPRITES[kind]),rotor=rows.find(a=>a[0]===(kind==='pump'?'forest_millwheel':'forest_heart_rotor'));
   assert(bottom(rotor)<=bottom(body)-1.99*scale,kind+' rotor changed layer at '+frame);calls.length=0;
  }
 }
});
test('Missing optional art is skipped without suppressing valid ambient presentation',()=>{
 const {game,calls}=fixture(),n={...node('lamp'),sprite:'not_present'},l=life([n]);P.render(game,l);assert.equal(hd(calls).length,0);assert.equal(P.nodeBounds(game,n),null);
});
test('Recovered simulation aliases, moth varieties and full editor scale range agree',()=>{
 const {game,calls}=fixture(),n={...node('pump'),scale:4},l=life([n]);
 l.residents=[{profile:'mechanic',gesture:'repair',x:20,y:30},{profile:'lantern',gesture:'raise_lantern',x:50,y:30}];
 l.moths=['amber','leaf','ripple','signal'].map((variety,i)=>({x:200+i*10,y:100,variety,variant:variety,wing:.5,color:'#aabbcc'}));
 P.render(game,l);const names=new Set(hd(calls).map(a=>a[0]));
 for(const name of ['forest_winding_key','forest_hand_lantern','moth_orange','moth_mint','moth_cyan','moth_lilac'])assert(names.has(name),name);
 const pump=hd(calls).find(a=>a[0]==='forest_pump_house');assert.equal(pump[3],game.art.worldSize('forest_pump_house')[0]*4);
 const angle=hd(calls).find(a=>a[0]==='forest_millwheel')[7];calls.length=0;l.time=100;P.render(game,l);assert.equal(hd(calls).find(a=>a[0]==='forest_millwheel')[7],angle,'dormant wheel should remain still');
});
test('Automaton face and authored emitters share source coordinates, roots and mirror transforms',()=>{
 const {game,calls}=fixture(),n={...node('automaton'),activation:1,active:true,scale:1.35},l=life([n]);P.render(game,l);
 const body=hd(calls).find(a=>a[0]==='forest_automaton'),face=hd(calls).find(a=>a[0]==='forest_automaton_eye');
 assert.deepEqual(face.slice(1,5),body.slice(1,5),'face pose must have identical center/extent');assert.equal(face[7],body[7]);
 const lamp={...node('lamp'),activation:1,active:true,scale:1.2},ll=life([lamp]),meta=atlas.region_meta.forest_lantern_stalk;
 assert(Array.isArray(meta.forest_emitter));
 for(const flip of [false,true]){lamp.flip=flip;calls.length=0;P.render(game,ll);
  const draw=hd(calls).find(a=>a[0]==='forest_lantern_stalk'),light=P.lights(game,ll)[0];
  const dx=(flip?-1:1)*(meta.forest_emitter[0]-.5)*draw[3],dy=(meta.forest_emitter[1]-.5)*draw[4],rot=draw[7];
  assert(Math.abs(light.x-(draw[1]+dx*Math.cos(rot)-dy*Math.sin(rot)))<1e-9);
  assert(Math.abs(light.y-(draw[2]+dx*Math.sin(rot)+dy*Math.cos(rot)))<1e-9);
  const glow=calls.find(c=>c.type==='fx'&&c.a[0]==='orb').a;assert.equal(glow[1],light.x);assert.equal(glow[2],light.y);
 }
});
test('All eight moods resolve through authoritative semantic effects presets',()=>{
 const presets=effects.forest_atmospheres?.presets;assert.equal(Object.keys(presets).length,8);
 for(const [name,p]of Object.entries(presets)){assert.equal(typeof p.element,'string',name);assert(Number.isFinite(p.index));assert(p.spores<=24);assert(p.mist<=.18);}
});
test('Selected encounter route survives all cosmetic disablement and stays out of F8',()=>{
 const {game,calls}=fixture(),a={...node('relay'),id:'source'},b={...node('relay',1),id:'destination',x:260},l=life([a,b]);
 game.forestEncounters={visual(id){return id==='source'?{kind:'selector',state:'preview',selectedTarget:'destination'}:null;}};
 game.graphics.forestAtmosphere=false;game.graphics.forestDetail=0;l.time=2.1;P.render(game,l);
 const markers=hd(calls).filter(x=>x[0]==='forest_seed_lantern');assert.equal(markers.length,4);assert.equal(P.diagnostics(l).fx,0);
 for(const m of markers)assert(m[1]>=a.x-30&&m[1]<=b.x+30);
 const raster=[];P.raster(game,l,{sprite(ctx,name){raster.push(name)}},{});
 assert(!raster.includes('forest_seed_lantern'),'transient route leaked into persistent raster');
 const before=JSON.stringify(l);calls.length=0;game.forestEncounters={visual(){return{kind:'selector',state:'preview',selectedTarget:'absent'}}};P.render(game,l);
 assert.equal(JSON.stringify(l),before,'presentation changed encounter authority');assert(P.diagnostics(l).hd<=224);
});
test('Resident prepare/work/settle poses meet continuously and pause holds the tool',()=>{
 const {game,calls}=fixture(),l=life();l.time=4;
 const a={profile:'lantern',gesture:'raise_lantern',x:140,y:120,routineStage:'prepare',stageDuration:1,stageElapsed:0};l.residents=[a];
 function tool(){calls.length=0;P.render(game,l);return hd(calls).find(x=>x[0]==='forest_hand_lantern');}
 const down=tool();a.stageElapsed=1;const raised=tool();assert.equal(down[2]-raised[2],6);
 a.routineStage='work';a.stageElapsed=0;assert.deepEqual(tool(),raised);
 a.routineStage='settle';assert.deepEqual(tool(),raised);a.stageElapsed=1;assert.deepEqual(tool(),down);
 const held=tool();assert.deepEqual(tool(),held);
});
test('Sluice valve reaches a stable restored stop rather than rotating continuously',()=>{
 const {game,calls}=fixture(),n={...node('sluice'),activation:1,active:true},l=life([n]);
 function key(){calls.length=0;P.render(game,l);return hd(calls).find(x=>x[0]==='forest_winding_key');}
 const first=key();for(let i=0;i<120;i++){l.time+=1/30;assert.deepEqual(key(),first);}
 n.activation=.5;const half=key();assert.notEqual(half[7],first[7]);n.activation=0;const closed=key();assert(half[7]>Math.min(closed[7],first[7])&&half[7]<Math.max(closed[7],first[7]));
});
test('Sluice handle shaft stays on its gear hub through restored travel, scale and mirror',()=>{
 for(const scale of [.25,1,4])for(const flip of [false,true]){
  const {game,calls}=fixture(),n={...node('sluice'),scale,flip},l=life([n]),b=P.nodeBounds(game,n);
  for(let i=0;i<=32;i++){
   n.activation=i/32;l.time+=1/60;calls.length=0;P.render(game,l);
   const rows=hd(calls),body=rows.find(a=>a[0]==='forest_sluice'),key=rows.find(a=>a[0]==='forest_winding_key');
   const shaft=key[4]*(104/128-.5),x=key[1]-Math.sin(key[7])*shaft,y=key[2]+Math.cos(key[7])*shaft;
   assert(Math.abs(x-body[1])<1e-9);assert(Math.abs(y-(body[2]+(16/128-.5)*body[4]))<1e-9);
   for(const sx of [-1,1])for(const sy of [-1,1]){
    const xx=key[1]+sx*key[3]*.5*Math.cos(key[7])-sy*key[4]*.5*Math.sin(key[7]);
    const yy=key[2]+sx*key[3]*.5*Math.sin(key[7])+sy*key[4]*.5*Math.cos(key[7]);
    assert(xx>=b.x0-1e-8&&xx<=b.x1+1e-8&&yy>=b.y0-1e-8&&yy<=b.y1+1e-8);
   }
  }
 }
});
test('A selected local recirculation loop remains visible with atmosphere off',()=>{
 const {game,calls}=fixture(),n=node('pump'),l=life([n]);game.graphics.forestAtmosphere=false;game.graphics.forestDetail=0;
 game.forestEncounters={visual(){return{kind:'selector',state:'preview',selectedIndex:0,selectedTarget:null}}};
 P.render(game,l);const before=hd(calls).filter(a=>a[0]==='forest_seed_lantern');assert.equal(before.length,4);
 calls.length=0;l.time=.1;P.render(game,l);const after=hd(calls).filter(a=>a[0]==='forest_seed_lantern');assert.equal(after.length,4);
 assert.notDeepEqual(after.map(a=>a.slice(1,3)),before.map(a=>a.slice(1,3)));assert.equal(P.diagnostics(l).fx,0);
});
console.log('PASS '+passed+' living-forest presentation cases');

