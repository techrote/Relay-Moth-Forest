'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),rt=require('./forest_test_runtime')(root),V=require(path.join(root,'forest_validation.js'));
const read=n=>JSON.parse(fs.readFileSync(path.join(root,n))),story=read('relay_moth_story.json'),maps=read('relay_moth_maps.json'),atlas=read('hd_remake_atlas.json');
let n=0;const check=(v,m)=>{assert.ok(v,m);n++},clone=x=>JSON.parse(JSON.stringify(x));
check(V.validate(maps,story,atlas).length===0,'authored integrated environment must pass semantic validation');
const s=new rt.StoryState(story),g=Object.create(rt.Game.prototype);Object.assign(g,{state:s,storyData:story});
check(g.roomUnlocked(0),'first room accessible');for(let i=1;i<17;i++)check(!g.roomUnlocked(i),'fresh save does not skip into room '+i);
for(const sp of story.rooms.slice(0,9))for(const o of sp.objects)check(s.complete(o.object_id),'legacy original objective accepted '+o.object_id);
check(g.roomUnlocked(9),'completed original campaign continues into expansion');check(!g.roomUnlocked(10),'new next room waits for restoration');
for(const o of story.rooms[9].objects.filter(o=>!o.optional))check(s.complete(o.object_id),'nursery required restoration '+o.object_id);
check(g.roomUnlocked(10),'optional discoveries never lock the next gate');
s.shown.add(story.rooms[14].key);check(g.roomUnlocked(14),'previously visited rooms remain revisitable');
for(const mutator of [
 t=>t.rooms[9].objects[0].requires=['missing'],
 t=>t.rooms[9].objects[0].requires=[t.rooms[9].objects[2].object_id],
 t=>t.rooms[9].objects[0].requires=[t.rooms[9].objects.find(o=>o.optional).object_id],
 t=>t.rooms[9].objects[0].object_id=t.rooms[0].objects[0].object_id,
 t=>t.rooms[9].objects[0].interaction='invented',
 t=>t.campaign.completion_object='missing',
]){const t=clone(story);mutator(t);check(V.validate(maps,t,atlas).length>0,'broken story graph detected')}
for(const mutate of [
 e=>e.schema='unknown',e=>e.nodes='bad',e=>e.nodes.push(...Array.from({length:24},(_,i)=>({...e.nodes[0],id:'extra_'+i}))),
 e=>e.nodes[0].links=['foreign'],e=>e.nodes[0].links=[e.nodes[0].id],e=>e.nodes[0].objective=story.rooms[0].objects[0].object_id,
 e=>e.nodes[0].tile=[0,0],e=>e.nodes[0].radius=Infinity,e=>e.nodes[0].initial_state='half',
 e=>e.residents[0].profile='__proto__',e=>e.residents[0].work_node='missing',e=>e.habitats[0].kind='constructor',e=>e.habitats[0].count=13,
]){const m=clone(maps);mutate(m.rooms[story.rooms[9].key].environment);check(V.validate(m,story,atlas).length>0,'invalid environment rejected')}
check(!g.roomUnlocked(-1)&&!g.roomUnlocked(17)&&!g.roomUnlocked(NaN),'invalid room requests rejected');
console.log('FOREST PROGRESSION / SEMANTIC REGRESSION PASS '+n+' assertions');
