'use strict';
// Simulation contracts, not a browser/rendered-pixel qualification.
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
const API=require(path.join(root,'forest_life.js'));
let checks=0;
function check(value,message){assert.ok(value,message);checks++;}
function eq(a,b,message){assert.deepEqual(a,b,message);checks++;}
function fixture(){
  const done=new Set(),objects=[{object_id:'bed'},{object_id:'lamp'}];
  const room={key:'nursery',spec:{objects},circleClear:(x,y)=>x>=18&&x<=622&&y>=18&&y<=286};
  const state={story:{rooms:[{key:'nursery',objects}]},isDone:k=>done.has(k),complete:()=>{throw Error('Ambient completion forbidden');},save:()=>{throw Error('Ambient save forbidden');}};
  const map={environment:{schema:API.SCHEMA,weather:'calm',nodes:[{id:'bed-node',kind:'nursery',tile:[10,8],objective:'bed',links:['lamp-node']},{id:'lamp-node',kind:'lamp',tile:[13,8],objective:'lamp',links:['bed-node']}],residents:API.PROFILE_NAMES.map((profile,i)=>({id:profile,profile,tile:[9+i,9],work_node:i===3?'lamp-node':'bed-node',home_radius:80})),habitats:[{id:'moths',kind:'moth',tile:[10,8],count:12,node:'bed-node',variety:'leaf'},...['rabbit','squirrel','cat','pixie'].map((kind,i)=>({id:kind,kind,tile:[8+i*2,10],count:2,radius:30}))]}};
  return {done,room,state,map,life:new API.System().enter(room,state,map)};
}
function tick(f,seconds,context={player:{x:500,y:250,vx:0,vy:0},followers:[],moths:[]}){for(let i=0;i<Math.ceil(seconds*60);i++)f.life.update(1/60,context);}
{
  const f=fixture(),before=JSON.stringify(f.map);check(f.life.nodes.every(n=>!n.active),'bound machinery dormant');
  tick(f,5);check(f.life.residents.find(a=>a.profile==='guardian').task==='sleep','guardian sleeps beside dormant machinery');
  f.done.add('bed');f.done.add('lamp');tick(f,30);check(f.life.nodes.every(n=>n.active&&n.activation>.99),'restoration observed and eased');
  check(f.life.residents.some(a=>a.profile==='gardener'&&a.task==='tend'),'gardeners maintain restored beds');
  check(f.life.residents.some(a=>a.profile==='mechanic'&&a.task==='maintain'),'mechanics work');
  check(f.life.residents.find(a=>a.profile==='guardian').task==='guard','guardian awake');
  check(f.life.residents.every(a=>!a.hidden&&Number.isFinite(a.x)&&Number.isFinite(a.y)),'all residents finite and visible');
  eq(JSON.stringify(f.map),before,'authored input immutable');
  check(f.life.stats.decisions<6*35*4,'decisions staggered rather than every frame');
  check(f.life.moths.some(m=>m.mode==='relay'||m.mode==='visit'),'moths live around restored nodes');
  const m=f.life.moths[0],n=f.life.nodes[0];f.life.pulse(n.x,n.y);check(m.mode==='disperse','pulse disperses nearby moths');tick(f,8);check(f.life.moths.every(m=>m.mode!=='disperse'),'moths regroup');
  tick(f,20);check(f.life.signals.length===0,'cyclic relay links terminate');
  check(!f.life.diagnostics.length,'valid content no diagnostics');
}
{
  const f=fixture();f.done.add('bed');tick(f,10);const a=f.life.residents[0];a.x=172;a.y=152;a.carrying='seed';
  const saved=f.life.serialize(),other=new API.System();check(other.restore(saved),'memory restores');other.enter(f.room,f.state,f.map);
  eq([other.residents[0].x,other.residents[0].y,other.residents[0].carrying],[172,152,'seed'],'position and held object survive reopen');
  const changed=structuredClone(f.map);changed.environment.residents[0].tile=[5,5];const edited=new API.System();edited.restore(saved);edited.enter(f.room,f.state,changed);eq([edited.residents[0].x,edited.residents[0].y],[88,88],'authoring a new home invalidates old position');
  a.task='social';a.gesture='offer';a.partner='mechanic';const memory=f.life.serialize();eq(memory.rooms.nursery.residents[0].task,'rest','transient social state not serialized');
  check(!other.restore({schema:'future',rooms:{}}),'unknown memory version rejected');
  const bad=structuredClone(saved);bad.rooms.nursery.residents[0].x=NaN;other.restore(bad);other.enter(f.room,f.state,f.map);check(Number.isFinite(other.residents[0].x),'corrupt position dropped');
  const proto=JSON.parse('{"schema":"relay-moth-life-memory/v1","rooms":{"__proto__":{"residents":[]}}}');check(other.restore(proto),'literal prototype room is a safe key');eq({}.residents,undefined,'no prototype pollution');
  for(let i=0;i<30;i++){f.room.key='room-'+i;f.life.enter(f.room,f.state,f.map);}check(Object.keys(f.life.serialize().rooms).length<=API.LIMITS.rooms,'room memory bounded');
}
{
  const f=fixture(),followers=[{id:'one',x:168,y:160,vx:0,vy:0,path:[[1,2]],pathI:0,tx:300,ty:90},{id:'blocked',x:300,y:200,vx:0,vy:0,stuck:4}],moths=[{id:'collected',x:145,y:130}],before=JSON.stringify({followers,moths});
  f.done.add('bed');tick(f,5,{player:{x:160,y:140,vx:0,vy:0,gather:false},followers,moths});
  check(f.life.companionActivities.some(x=>x.state==='help'),'companions express local help');
  eq(JSON.stringify({followers,moths}),before,'ecology does not mutate actual follower or flock authority');
  const offset=f.life.flockOffset(moths[0]);check(Math.hypot(...offset)<=14.00001&&Math.hypot(...offset)>0,'collected moth influence bounded');
  tick(f,1,{player:{x:160,y:140,vx:0,vy:0,gather:true},followers,moths});eq(f.life.flockOffset(moths[0]),[0,0],'gather keeps established flock semantics');
}
{
  const f=fixture(),a=f.life.residents[0],b=f.life.residents[1];for(const x of f.life.residents)x.socialCooldown=100;
  a.x=150;a.y=150;b.x=160;b.y=150;a.carrying='seed';a.socialCooldown=b.socialCooldown=0;a.reactUntil=b.reactUntil=0;a.vx=a.vy=b.vx=b.vy=0;
  check(f.life._beginSocial(a),'social exchange starts');eq(a.partner,b.id,'reciprocal sender');eq(b.partner,a.id,'reciprocal receiver');tick(f,1.9);
  eq(a.carrying,'','sender releases item');eq(b.carrying,'seed','receiver gets same item');check(f.life.events.some(e=>e.type==='exchange'),'exchange event visible');
  a.carrying='copper';b.carrying='';a.socialCooldown=b.socialCooldown=0;a.task=b.task='rest';a.reactUntil=b.reactUntil=0;a.x=150;b.x=160;a.y=b.y=150;a.vx=a.vy=b.vx=b.vy=0;
  check(f.life._beginSocial(a),'second exchange starts');f.life.pulse(a.x,a.y);tick(f,1.9);eq(a.carrying,'copper','pulse cancels without losing item');eq(b.carrying,'','pulse does not duplicate transfer');
}
{
  const f=fixture();f.map.environment.nodes.push({id:'decor',kind:'lamp',tile:[5,5],initial_state:'restored'},{id:'unknown',kind:'lamp',tile:[6,5],objective:'forged',initial_state:'restored'});f.done.add('forged');f.life.enter(f.room,f.state,f.map);
  check(f.life.nodeById.get('decor').active,'unbound initial state authorable');check(!f.life.nodeById.get('unknown').active,'unknown story objective fails closed');
  f.map.environment.residents.push({id:'prototype',profile:'__proto__',tile:[5,5]});f.map.environment.habitats.push({id:'moths',kind:'moth',tile:[5,5],count:12});f.life.enter(f.room,f.state,f.map);
  check(!f.life.residentById.has('prototype'),'prototype profile rejected');check(f.life.moths.length===12,'duplicate habitat rejected');
  const before=f.life.clock;for(const dt of [NaN,Infinity,-1,0])f.life.update(dt);eq(f.life.clock,before,'invalid time has no effect');for(const ctx of [null,'bad',5,{followers:'bad',moths:1,player:{x:NaN,y:0}}])f.life.update(.016,ctx);check(Number.isFinite(f.life.clock),'malformed context safe');
}
{
  const f=fixture(),a=f.life.residents.find(a=>a.profile==='scavenger');f.life.residents=[a];
  Object.assign(a,{x:270,y:150,tx:232,ty:152,carrying:'copper',task:'travel',state:'travel',intent:'return',taskUntil:0,think:0});
  f.life.pulse(a.x,a.y);check(a.task==='investigate','pulse interrupts return walk');tick(f,2.1);check(a.carrying==='copper'&&a.intent==='return','pulse preserves distant return intent and carried item');
  check(a.task==='travel'&&Math.hypot(a.x-a.tx,a.y-a.ty)>3,'interrupted scavenger resumes walking');
  f.life.pulse(a.x,a.y);const saved=f.life.serialize(),reopen=new API.System();reopen.restore(saved);reopen.enter(f.room,f.state,f.map);const b=reopen.residentById.get(a.id);
  reopen.update(.1,{player:{x:500,y:250,vx:0,vy:0}});check(b.carrying==='copper'&&b.intent==='return','save during interruption keeps unfinished job');
  for(let i=0;i<120;i++)reopen.update(1/60,{player:{x:500,y:250,vx:0,vy:0}});check(b.carrying===''&&Math.hypot(b.x-232,b.y-152)<3,'item delivered only at destination after recovery');
}
{
  const f=fixture(),giver=f.life.residents[0],traveler=f.life.residents.find(a=>a.profile==='scavenger');f.life.residents=[giver,traveler];
  Object.assign(giver,{x:260,y:150,vx:0,vy:0,carrying:'',socialCooldown:0});Object.assign(traveler,{x:270,y:150,tx:232,ty:152,vx:0,vy:0,task:'travel',intent:'return',carrying:'copper',socialCooldown:0});
  check(f.life._beginSocial(giver),'social interruption can greet a paused traveler');eq([traveler.tx,traveler.ty],[232,152],'social gesture preserves destination');tick(f,2.2);check(traveler.carrying==='copper'&&traveler.intent==='return','social traveler resumes without premature delivery');
}
{
  const a=fixture(),b=fixture();a.done.add('bed');b.done.add('bed');tick(a,20);tick(b,20);eq(a.life.snapshot(),b.life.snapshot(),'seeded simulation repeatable');
  let clear=false;a.room.circleClear=()=>clear;tick(a,4);check(a.life.residents.some(r=>r.hidden),'fully blocked resident becomes safely hidden');clear=true;tick(a,5);check(a.life.residents.every(r=>!r.hidden),'blocked residents recover independently');
  tick(b,600);check(b.life.residents.every(r=>r.x>=18&&r.x<=622&&r.y>=18&&r.y<=286),'ten minute positions bounded');check(b.life.signals.length<=API.LIMITS.signals&&b.life.events.length<=API.LIMITS.events&&b.life.interactions.length<=API.LIMITS.interactions,'ten minute queues bounded');
}
{
  const f=fixture(),e=f.map.environment;
  e.nodes=Array.from({length:200},(_,i)=>({id:'n'+i,kind:'relay',tile:[2+i%30,3],initial_state:'restored',links:Array.from({length:20},(_,j)=>'n'+((i+j+1)%24))}));
  e.residents=Array.from({length:200},(_,i)=>({id:'r'+i,profile:'surveyor',tile:[2+i%30,5]}));
  e.habitats=Array.from({length:200},(_,i)=>({id:'h'+i,kind:i<6?'moth':'rabbit',tile:[2+i%30,7],count:100000}));
  f.life.enter(f.room,f.state,f.map);eq(f.life.nodes.length,API.LIMITS.nodes,'node input capped');eq(f.life.residents.length,API.LIMITS.residents,'resident input capped');eq(f.life.moths.length,API.LIMITS.moths,'ambient moth population capped');eq(f.life.wildlife.length,API.LIMITS.wildlife,'wildlife population capped');check(f.life.nodes.every(n=>n.links.length<=API.LIMITS.links),'outgoing links capped');
  for(let i=0;i<200;i++)f.life.pulse(64,56);check(f.life.signals.length<=API.LIMITS.signals,'pulse storm queue bounded');eq(f.life.events.length,API.LIMITS.events,'pulse storm event retention bounded');
  tick(f,90);check(f.life.signals.length===0,'branching cyclic signal storm terminates');check(f.life.residents.every(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)),'saturated resident population remains finite');
  const detached=f.life.snapshot();detached.nodes[0].active=false;detached.nodes[0].links.length=0;check(f.life.nodes[0].active&&f.life.nodes[0].links.length>0,'diagnostic snapshot does not mutate runtime');
}
{
  const f=fixture();f.map.environment.residents=f.map.environment.residents.slice(0,1);f.map.environment.residents[0].tile=[6,10];f.life.enter(f.room,f.state,f.map);const a=f.life.residents[0];f.done.add('bed');a.carrying='copper';
  const stages=new Set(),tasks=new Set();let finitePose=true;
  for(let n=0;n<7200;n++){f.life.update(1/60,{player:{x:500,y:250,vx:0,vy:0}});stages.add(a.routineStage);tasks.add(a.task);finitePose=finitePose&&Number.isFinite(a.stageElapsed)&&Number.isFinite(a.stageDuration);}
  check(finitePose,'routine pose stays finite across 7200 updates');
  check(stages.has('prepare')&&stages.has('work')&&stages.has('settle'),'preparation and recovery actually occur');
  check(tasks.has('travel')&&tasks.has('rest')&&tasks.has('tend'),'gardener travels, works and rests at home');eq(a.carrying,'copper','gardener never overwrites a received copper item to generate seed');
  const before=f.life.serialize(),node=f.life.nodeById.get('bed-node');f.life.noticeDiscovery('small-pot',a.x,a.y,'seed');
  eq(a.carrying,'copper','discovery response preserves ownership');check(a.task==='watch'&&a.lookX===a.x,'discovery has actual bounded resident response');
  const raw=f.life.serialize();eq(Object.keys(raw.rooms.nursery.residents[0]).sort(),Object.keys(before.rooms.nursery.residents[0]).sort(),'no added persistent routine fields');
  const target=f.life._workTarget(a,node);check(target&&Math.hypot(a.tx-node.x,a.ty-node.y)<24,'work approach picks local reachable side');
}
console.log('forest_life_regression PASS '+checks+' checks');
