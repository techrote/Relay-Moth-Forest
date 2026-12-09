'use strict';
// Native production mechanics/input boundaries. Fixture placement is explicit;
// ordinary collision-checked traversal is separately executed in the browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
const API=require(path.join(root,'forest_encounters.js')),V=require(path.join(root,'forest_validation.js')),load=require('./forest_test_runtime');
const story=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_story.json'))),maps=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_maps.json'))),atlas=JSON.parse(fs.readFileSync(path.join(root,'hd_remake_atlas.json')));
let checks=0;const check=(v,m)=>{assert.ok(v,m);checks++;},eq=(a,b,m)=>{assert.equal(JSON.stringify(a),JSON.stringify(b),m);checks++;};
function fixture(key){
  const rt=load(root),sp=story.rooms.find(r=>r.key===key),g=Object.create(rt.Game.prototype);
  Object.assign(g,{storyData:story,maps,state:new rt.StoryState(story),room:new rt.Room(sp.index,sp,maps),x:0,y:0,vx:0,vy:0,keys:new Set(),flock:new rt.Flock(0,0),followers:{units:[]},renderer:{surfaceFX:{addWaterRipple(){g.pulseEvents.push('water')}}},particles:{pulse(){g.pulseEvents.push('particles')},burst(kind,x,y,count){g.celebrationEvents.push({type:'burst',kind,count})}},fx:{add(kind){if(kind==='pulse')g.pulseEvents.push('shader')},objective(kind){g.celebrationEvents.push({type:'shader',kind})}},pulseEvents:[],celebrationEvents:[],pulseLight:0,lastManualPulse:-9999,updateFaultState:new Map(),updateFaultLog:[],frameErrorCount:0,showFaultBadge(){},persistFaultDiagnostic(){},levelMenuOpen:()=>false});
  g.ui=0;g.updateUI=()=>g.ui++;g.initForest();
  const at=id=>{const obj=sp.objects.find(o=>o.object_id===id);[g.x,g.y]=g.room.center(g.room.objects[id]);return obj;};
  const press=key=>{rt.advance(400);g.keyDown({key,repeat:false,preventDefault(){},ctrlKey:false});};
  return{rt,g,sp,at,press};
}
check(!V.validate(maps,story,atlas).length,'story encounters pass semantic validation');
for(const [room,id,prerequisite] of [['lantern_nurseries','nursery_water',null],['signal_gardens','signal_dish','signal_fork']]){
  const {g,at,press,rt}=fixture(room),obj=at(id);
  if(prerequisite){g.checkObjectives('pulse');check(!g.forestEncounters.active,'unready receiver refuses inspection');g.state.complete(prerequisite);}
  const saved=rt.storage.get('relayMothForestPretty394'),xy=[g.x,g.y];press(' ');
  check(g.forestEncounters.active?.id===id,'first pulse inspects '+id);check(!g.state.isDone(id),'inspection cannot award restoration');
  eq(rt.storage.get('relayMothForestPretty394'),saved,'inspection writes no persistence');
  check(!g.forestLife.events.some(e=>e.type==='pulse'),'inspection does not emit contradictory default routes');
  eq(g.pulseEvents,[],'inspection creates no frozen shader, particles or water pulse');
  eq([g.flock.pulse,g.pulseLight],[0,0],'inspection leaves pulse light and flock relaxation unchanged');
  press('ArrowLeft');check(g.forestEncounters.active.selectedIndex===1,'keyboard choice wraps');eq([g.x,g.y],xy,'choice navigation cannot move player');
  press('Escape');check(!g.forestEncounters.active&&!g.state.isDone(id),'cancel retains journey');
  press(' ');press('Enter');check(!g.state.isDone(id),'harmless route remains reversible');
  const wrong=g.forestEncounters.visual(obj.encounter.node);check(wrong.state==='preview'&&!wrong.correct,'detour has actual room-local state');
  press(' ');press('ArrowRight');press('Enter');check(g.state.isDone(id),'chosen restoring route commits existing objective');
  const restored=g.forestEncounters.visual(obj.encounter.node);check(restored.correct&&restored.state==='settled','restored visual follows completion');
  const before=g.state.completed.size;press(' ');eq(g.state.completed.size,before,'repeated pulse idempotent');
  const reopened=new rt.StoryState(story),enc=new API.System(g.room,reopened,story.campaign).enter(maps.rooms[room]);
  check(enc.visual(obj.encounter.node).correct&&enc.allows(obj),'001 completed saves do not replay selector');
  check(!Object.keys(JSON.parse(rt.storage.get('relayMothForestPretty394'))).some(k=>k.toLowerCase().includes('encounter')),'no added progress fields');
}
{
  const {g,at,press}=fixture('lantern_nurseries');at('nursery_water');press(' ');
  g.forestEncounterInput({just:new Set([15]),held:new Set([15]),x:1,y:0});check(g.forestEncounters.active.selectedIndex===1,'controller D-pad chooses once despite axis projection');
  g.forestEncounterInput({just:new Set([0]),x:0,y:0});check(g.state.isDone('nursery_water'),'controller A confirms same objective');
  const f=fixture('signal_gardens');f.g.state.complete('signal_fork');f.at('signal_dish');f.press(' ');
  f.g.forestEncounterInput({just:new Set(),x:1,y:0});const i=f.g.forestEncounters.active.selectedIndex;
  f.g.forestEncounterInput({just:new Set(),x:1,y:0});eq(f.g.forestEncounters.active.selectedIndex,i,'held stick does not thrash selection');
  f.g.forestEncounterInput({just:new Set([1]),x:0,y:0});check(!f.g.forestEncounters.active,'controller B cancels');
}
for(const [room,id]of [['mycelial_observatory','observatory_sky'],['sleeping_automata','grove_automaton']]){
  const {g,at}=fixture(room),obj=at(id);for(const dep of obj.requires||[])g.state.complete(dep); // explicit fixture prerequisites
  for(const o of g.room.spec.objects)if((obj.requires||[]).includes(o.object_id)){for(const dep of o.requires||[])g.state.complete(dep);g.state.complete(o.object_id);}
  g.checkObjectives();check(!g.state.isDone(id),'arrival starts observation');
  for(let n=0;n<5;n++){g.forestEncounters.update(.05,g);g.checkObjectives();}
  const progress=g.forestEncounters.visual(obj.encounter.node).progress;check(progress>0&&progress<1,'intermediate observation response');
  g.forestEncounters.update(.1,{x:0,y:0});eq(g.forestEncounters.visual(obj.encounter.node).progress,progress,'walking away neither punishes nor completes');
  for(let n=0;n<40;n++){g.forestEncounters.update(.05,g);g.checkObjectives();}
  check(g.state.isDone(id),'nearby observation completes');
}
{
  const {g,at,press,rt}=fixture('forest_heart');g.state.complete('heart_memory');g.state.complete('heart_breath');at('heart_song');press(' ');
  check(g.state.isDone('heart_song'),'Heart commits before presentation');check(!g.state.endings.has('heart_song'),'conclusion stages before summary');
  eq(g.celebrationEvents,[],'Heart leaves cradle visible instead of inheriting the dawn burst');
  eq(g.pulseEvents,[],'starting the quiet conclusion does not add a second pulse flash');
  check(g.forestLife.events.some(e=>e.type==='discovery'&&e.objective==='heart_song'&&e.kind==='seed'),'Heart gives a bounded local seed response');
  const line=g.forestEncounters.finaleLine();for(let n=0;n<40;n++)g.forestEncounters.update(.05,g);
  check(g.forestEncounters.finaleLine()!==line,'Heart recalls different places over time');press('Escape');
  check(g.state.endings.has('heart_song'),'skip acknowledges conclusion');check(rt.elements.get('#storyBody').textContent.includes('THE FOREST KEEPS SINGING'),'ending DOM populated');
  const reopened=new rt.StoryState(story);check(reopened.isDone('heart_song')&&reopened.endings.has('heart_song'),'completed ending survives reopen');
}
for(const key of ['copperwater_mills','relay_cathedral','forest_heart']){
  const sp=story.rooms.find(r=>r.key===key),pair=sp.objects.filter(o=>!o.optional&&!o.requires);
  for(const order of [pair,pair.slice().reverse()]){const {g}=fixture(key);for(const obj of order){[g.x,g.y]=g.room.center(g.room.objects[obj.object_id]);g.checkObjectives('pulse');check(g.state.isDone(obj.object_id),key+' pair order remains independent');}}
}
{
  const {g,at}=fixture('lantern_nurseries'),obj=at('nursery_water'),raw=JSON.stringify(maps);
  for(const mutate of [c=>c.schema='future',c=>c.node='foreign',c=>c.options[1].target='foreign',c=>c.options[1].completes=false,c=>c.options[1].id=c.options[0].id]){const c=structuredClone(obj.encounter);mutate(c);check(API.errors(c,new Set(maps.rooms.lantern_nurseries.environment.nodes.map(n=>n.id)),obj).length>0,'malformed configuration refused');}
  const changed=structuredClone(story);changed.rooms[9].objects[0].encounter.schema='future';const sp=changed.rooms[9],room={...g.room,spec:sp};const broken=new API.System(room,g.state,changed.campaign).enter(maps.rooms.lantern_nurseries);
  check(!broken.allows(sp.objects[0])&&broken.diagnostics.length>0,'unknown schema refuses without granting progress');
  for(let n=0;n<200;n++){g.forestEncounters.inspect(obj,g);g.forestEncounters.shift(1);g.forestEncounters.cancel();}
  check(g.forestEncounters.events.length<=API.LIMITS.events,'retained events bounded');eq(JSON.stringify(maps),raw,'authored maps immutable');
}
{
  const {g,at,press}=fixture('quiet_nest');at('nest_lamp');press(' ');
  eq(g.pulseEvents,['particles','shader','water'],'ordinary pulse retains all existing visual feedback');
  eq([g.flock.pulse,g.pulseLight],[1,1],'ordinary pulse retains light and flock response');
}
{
  const {g,at}=fixture('dawn_tree');at('dawn_core');g.checkObjectives();
  check(g.state.isDone('dawn_core'),'original Dawn objective still completes');
  eq(g.celebrationEvents,[{type:'burst',kind:'dawn',count:90},{type:'shader',kind:'dawn'}],'original Dawn keeps its established celebration');
}
{
  const {g,rt}=fixture('quiet_nest');let toggles=0,prevented=false;
  rt.context.toggleGraphics=()=>toggles++;
  g.keyDown({key:'g',repeat:false,target:{tagName:'SELECT',closest:()=>({})},preventDefault(){prevented=true}});
  check(toggles===0&&!prevented,'focused graphics select keeps native G type-ahead');
  g.keyDown({key:'g',repeat:false,target:{tagName:'CANVAS'},preventDefault(){}});
  eq(toggles,1,'G outside graphics select retains its ordinary shortcut');
}
console.log('FOREST ENCOUNTERS REGRESSION PASS '+checks+' checks');
