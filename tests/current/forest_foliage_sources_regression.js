'use strict';
// Invoke the actual Game method and presentation submitter. This native suite
// qualifies descriptor/authority coupling, not GPU pixels or physical performance.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../..'),load=require('./forest_test_runtime');
const rt=load(ROOT),P=require(ROOT+'/forest_presentation.js'),F=require(ROOT+'/foliagefx.js');
const atlas=JSON.parse(fs.readFileSync(ROOT+'/hd_remake_atlas.json','utf8'));
const story=JSON.parse(fs.readFileSync(ROOT+'/relay_moth_story.json','utf8'));
const maps=JSON.parse(fs.readFileSync(ROOT+'/relay_moth_maps.json','utf8'));
const effects=JSON.parse(fs.readFileSync(ROOT+'/relay_moth_effects.json','utf8'));
// Frozen PR39 production method: independent compatibility reference for every
// existing actor source. The new resident implementation is not copied here.
const legacySource="  foliageInteractionSources(){const out=[],push=(id,type,priority,x,y,vx,vy,w,h,radius,strength=1)=>{w=Math.max(1,Number(w)||1);h=Math.max(1,Number(h)||1);const bottomY=y+h*.5,tileSpan=Math.max(1,Math.round(w/TILE)),footHalfW=Math.max(4.5,w*(type==='player'?.30:.28)),groupedHalfW=Math.min(Math.max(footHalfW,footHalfW+(tileSpan-1)*TILE*.34),Math.max(footHalfW,w*.46)),lowerRise=Math.min(h*.62,Math.max(7,h*(type==='player'?.44:.40)));out.push({id,type,priority,x,y:bottomY,vx:vx||0,vy:vy||0,radius,strength,halfW:groupedHalfW,halfH:lowerRise,spriteW:w,spriteH:h,groupSpan:tileSpan})};push('player','player',100,this.x,this.y,this.vx,this.vy,18,20,23,1.0);const rv=this.art.roles.robot_variants||{};for(let i=0;i<Math.min(3,this.followers.units.length);i++){const u=this.followers.units[i],frames=rv[u.variant]||rv.cream||{},name=frames.idle||'robot_warm',[ow,oh]=this.art.regions[name]?this.art.worldSize(name):[16,18],w=ow*.84,h=oh*.84;push(`follower:${u.id||i}`,'follower',80-i,u.x,u.y,u.vx||0,u.vy||0,w,h,19,.82)}const nearest=(units,type,limit,priority,radius,sizeFn,strength=.62)=>{const a=(units||[]).map((u,i)=>({u,i,d:dist(this.x,this.y,u.x,u.y)})).sort((a,b)=>a.d-b.d).slice(0,limit);for(const q of a){const u=q.u,[w,h]=sizeFn(u);push(`${type}:${u.id||u.kind||q.i}`,type,priority-q.i,u.x,u.y,u.vx||0,u.vy||0,w,h,radius,strength)}};if((this.graphics.foliageQuality??3)>=3){const mr=this.art.roles.mini_robots||{};nearest(this.miniGuides?.units,'mini',1,42,14,u=>{const f=mr[u.variant]||mr.teal||{},n=f.idle;const [ow,oh]=n&&this.art.regions[n]?this.art.worldSize(n):[10,12];return[ow*1.52,oh*1.52]});const cr=this.art.roles.creatures||{};nearest((this.creatures?.units||[]).filter(u=>!['pixie','mushroom_pixie'].includes(u.kind)),'wildlife',1,34,17,u=>{const f=cr[u.kind]||{},n=f.idle,base=n&&this.art.regions[n]?this.art.worldSize(n):[12,12],sc=(u.kind==='pixie'||u.kind==='mushroom_pixie')?1.62:1.755;return[base[0]*sc,base[1]*sc]})}return out.slice(0,8)}";
rt.context.__legacySource=legacySource;
vm.runInContext('globalThis.__legacyFoliage=eval("({"+__legacySource+"}).foliageInteractionSources")',rt.context);
const legacy=rt.context.__legacyFoliage,plain=v=>JSON.parse(JSON.stringify(v));
let cases=0,assertions=0;
const check=(condition,message)=>{assertions++;assert(condition,message);};
const equal=(actual,expected,message)=>{assertions++;assert.deepEqual(plain(actual),plain(expected),message);};
const near=(a,b,message)=>check(Math.abs(a-b)<1e-10,message+' '+a+' != '+b);
function test(name,fn){fn();cases++;console.log('PASS '+name);}
function resident(id='a',x=110,y=120,extra={}){
 return{id,profile:'gardener',x,y,vx:0,vy:0,phase:.4,gait:0,gesture:'',hidden:false,...extra};
}
function fixture(quality=3,existing=true){
 const g=Object.create(rt.Game.prototype),calls=[];
 Object.assign(g,{x:100,y:100,vx:2,vy:3,graphics:{foliageQuality:quality,forestDetail:0,forestAtmosphere:false},
  art:{regions:atlas.regions,roles:atlas.roles,regionMeta:n=>atlas.region_meta[n]||{},worldSize(n){
   const r=atlas.regions[n];assert(r,'unknown source '+n);const scale=(atlas.world_scale||.18)*(atlas.region_meta[n]?.world_scale??1);return[r[2]*scale,r[3]*scale];
  }},
  followers:{units:existing?[{id:'old-a',variant:'cream',x:90,y:110,vx:2,vy:0},{id:'old-b',variant:'ivy',x:112,y:100,vx:0,vy:-3},{id:'old-c',variant:'cyan',x:130,y:105,vx:1,vy:1},{id:'fourth',x:100,y:100}]:[]},
  miniGuides:{units:existing?[{id:'mini-far',variant:'teal',x:180,y:190},{id:'mini-near',variant:'silver',x:103,y:106}]:[]},
  creatures:{units:existing?[{id:'pixie-ignored',kind:'pixie',x:100,y:100},{id:'rabbit-far',kind:'rabbit',x:210,y:220},{id:'cat-near',kind:'cat',x:105,y:108}]:[]},
  forestLife:{time:2,nodes:[],residents:[],wildlife:[],moths:[],signals:[],interactions:[],companionActivities:[]},
  maps:{rooms:{}},room:{key:'fixture'},effects:{data:effects},luts:{rgb:()=>[.6,.8,.7]},hdTint:()=>[1,1,1],
  renderer:{addHD(...a){calls.push(a)},add(){},addGround(){}}
 });
 for(const name of ['ensureBackground','rebuildStatic','refreshEditorWater','refreshForest','enterRoom','checkObjectives','rememberForest'])g[name]=()=>{throw Error('source collection touched '+name)};
 return{g,calls};
}
const sources=g=>g.foliageInteractionSources(),newSources=g=>sources(g).filter(s=>s.type==='resident');
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.freeze(value);for(const v of Object.values(value))freeze(v);}return value;}

test('All original nine rooms and qualities retain the frozen PR39 source results',()=>{
 const state=new rt.StoryState(story);
 for(let roomIndex=0;roomIndex<9;roomIndex++)for(const quality of[0,1,2,3,undefined]){
  const {g}=fixture(quality);g.room=new rt.Room(roomIndex,story.rooms[roomIndex],maps);
  g.forestLife=new rt.context.RelayForestLife.System().enter(g.room,state,maps.rooms[g.room.key]);
  equal(sources(g),legacy.call(g),g.room.key+' quality '+quality);check(g.forestLife.residents.length===0,'original room gained residents');
 }
});
test('Qualities zero through two do not even inspect living resident descriptors',()=>{
 for(const quality of[0,1,2]){
  const {g}=fixture(quality);Object.defineProperty(g,'forestLife',{get(){throw Error('lower quality touched living descriptors')}});
  equal(sources(g),legacy.call(g),'lower-quality source mismatch');
 }
});
test('Nearest two residents append after all unchanged existing actor priorities',()=>{
 const {g}=fixture(),old=legacy.call(g);
 g.forestLife.residents=[resident('far',220,200),resident('near-second',104,100),resident('nearest',101,100),resident('equal-distance-later',99,100)];
 const actual=sources(g);check(actual.length===8,'global source cap');equal(actual.slice(0,6),old,'old source values/order/priorities changed');
 equal(actual.slice(6).map(s=>s.id),['resident:nearest','resident:equal-distance-later'],'nearest selection');
 check(actual[6].priority===24&&actual[7].priority===23,'resident priorities');
 g.forestLife.residents=[resident('tie-first',99,100),resident('tie-second',101,100),resident('tie-third',100,101)];
 equal(newSources(g).map(s=>s.id),['resident:tie-first','resident:tie-second'],'ties retain authored order');
});
test('Spare source capacity never expands the resident budget beyond two',()=>{
 const {g}=fixture(3,false);g.forestLife.residents=Array.from({length:2000},(_,i)=>resident('r'+i,101+i,110));
 check(sources(g).length===3,'empty legacy slots must not permit more residents');check(newSources(g).length===2,'resident cap');
});
test('Oversized input reads only the first twenty-four residents',()=>{
 const {g}=fixture(3,false),rows=Array.from({length:10000},(_,i)=>resident('r'+i,130+i*.5,110));rows[24]=resident('forbidden-nearest',100,100);
 let reads=0;g.forestLife.residents=new Proxy(rows,{get(target,key,receiver){if(typeof key==='string'&&/^\d+$/.test(key)){const i=Number(key);check(i<24,'read outside resident budget');reads++;}return Reflect.get(target,key,receiver);}});
 const actual=sources(g);check(reads===24,'resident scan budget was not fixed');equal(actual.slice(1).map(s=>s.id),['resident:r0','resident:r1'],'out-of-budget actor influenced result');
});
test('Malformed, hidden and fully offscreen residents cannot consume a slot',()=>{
 const {g}=fixture(3,false);g.forestLife.residents=[null,undefined,{},resident('hidden',100,100,{hidden:true}),resident('nan',NaN,100),resident('inf',100,Infinity),resident('numeric-string','101',100),resident('far-screen',2000,120),resident('below-screen',100,2000),resident('huge',4096,100),resident('a',110,100),resident('b',112,100)];
 equal(newSources(g).map(s=>s.id),['resident:a','resident:b'],'invalid actor consumed source');
 for(const residents of[null,{},'bad']){g.forestLife.residents=residents;check(sources(g).length===1,'non-array residents accepted');}
});
test('Missing frames and invalid material body sizes produce no phantom body',()=>{
 const {g}=fixture(3,false);g.forestLife.residents=[resident()];g.art={...g.art,regions:{}};check(newSources(g).length===0,'absent sprite supplied foliage body');
 g.art.regions=atlas.regions;
 for(const wh of[[NaN,18],[16,Infinity],[0,18],[16,-1],[.4,.5]]){g.art.worldSize=()=>wh;check(newSources(g).length===0,'invalid body supplied source');}
});
test('Every profile and animation body matches actual production HD submissions',()=>{
 const poses=[{vx:0,vy:0,gait:0,time:2,gesture:''},{vx:0,vy:0,gait:0,time:0,phase:0},{vx:0,vy:0,gait:0,time:2,gesture:'sleep'},
  {vx:12,vy:-2,gait:1.4,time:3},{vx:-14,vy:4,gait:2.2,time:5},{vx:.6,vy:0,gait:3,time:2},{vx:3,vy:1,time:4}];
 for(const profile of['gardener','mechanic','surveyor','lantern','guardian','scavenger'])for(const pose of poses){
  const {g,calls}=fixture(3,false),a=resident('body',110,120,{profile,...pose});if(!Object.hasOwn(pose,'gait'))delete a.gait;
  g.forestLife.time=pose.time;g.forestLife.residents=[a];const before=plain(g.forestLife);freeze(g.forestLife);
  const source=newSources(g)[0];check(!!source,profile+' missing body source');P.render(g,g.forestLife,pose.time);
  const body=calls.find(d=>d[1]===a.x);check(!!body,profile+' missing physical rendered body');
  near(source.x,body[1],'body x');near(source.y,body[2]+body[4]*.5,'body lower edge');near(source.spriteW,body[3],'body width');near(source.spriteH,body[4],'body height');
  check(source.halfH<=source.spriteH*.62+1e-10,'lower-body footprint exceeds allowed proportion');
  check(source.halfW<=source.spriteW*.5+1e-10,'footprint extends beyond body sides');
  equal(g.forestLife,before,'presentation/source collection changed descriptor');
 }
});
test('Nonfinite optional motion is contained and source IDs stay finite and stable',()=>{
 const {g}=fixture(3,false);g.forestLife.residents=[resident(null,110,100,{vx:Infinity,vy:NaN,phase:Infinity,gait:NaN})];
 const s=newSources(g)[0];check(s.id==='resident:0','malformed identity fallback');check(s.vx===0&&s.vy===0,'nonfinite motion escaped');
 for(const k of['x','y','vx','vy','spriteW','spriteH','halfW','halfH','radius','strength'])check(Number.isFinite(s[k]),'nonfinite '+k);
});
test('Collection never mutates actors, room authority, state, paths or static presentation',()=>{
 const {g}=fixture();g.forestLife.residents=[resident('a',110,120,{task:'tend',intent:'deliver',carrying:'seed',tx:170,ty:160}),resident('b',112,130,{task:'inspect'})];
 const throwAuthority=()=>{throw Error('ambient source acquired authority')};g.state={save:throwAuthority,complete:throwAuthority};
 g.room={movePlayer:throwAuthority,findPath:throwAuthority,findPathClear:throwAuthority,refresh:throwAuthority};g.forestLife.update=throwAuthority;g.forestLife.pulse=throwAuthority;
 const before={life:plain(g.forestLife),followers:plain(g.followers),mini:plain(g.miniGuides),wildlife:plain(g.creatures)};
 freeze(g.forestLife);freeze(g.followers);freeze(g.miniGuides);freeze(g.creatures);freeze(g.state);freeze(g.room);
 for(let i=0;i<120;i++){check(sources(g).length===8,'source count drift');}
 equal(g.forestLife,before.life,'life mutated');equal(g.followers,before.followers,'followers mutated');equal(g.miniGuides,before.mini,'guides mutated');equal(g.creatures,before.wildlife,'wildlife mutated');
});
test('The actual bounded foliage field accepts both resident bodies and preserves existing sources',()=>{
 const {g}=fixture();g.forestLife.residents=[resident('a',103,112,{vx:12,vy:4}),resident('b',105,114,{vx:-8,vy:2}),resident('c',108,118)];
 const input=sources(g),field=new F.InteractionField(8);let actual;
 for(let i=0;i<60;i++)actual=field.update(1/60,input,3);
 check(actual.length===8,'live field cap');equal(new Set(actual.map(s=>s.id)).size,8,'field IDs collided');
 for(const s of input)check(actual.some(q=>q.id===s.id),'field discarded '+s.id);
 for(const s of actual.filter(s=>s.type==='resident'))check(s.wake>0&&Number.isFinite(s.halfW)&&Number.isFinite(s.halfH),'resident motion did not reach actual field');
});
console.log('FOREST FOLIAGE SOURCES PASS: '+cases+' production-method cases, '+assertions+' assertions; no browser/rendered-pixel claim.');
