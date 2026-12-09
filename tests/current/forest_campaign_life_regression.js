'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
const API=require(path.join(root,'forest_life.js')),loadRuntime=require('./forest_test_runtime');
const {Room}=loadRuntime(root),story=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_story.json'))),maps=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_maps.json')));
const results=[];
for(const [index,spec]of story.rooms.entries()){
  const map=maps.rooms[spec.key];if(!map.environment)continue;
  const done=new Set(),state={story,isDone:k=>done.has(k),complete:()=>{throw Error('Ambient story write');},save:()=>{throw Error('Ambient storage write');}};
  const room=new Room(index,spec,maps);room.findPath=()=>{throw Error('Ambient BFS forbidden');};
  const life=new API.System().enter(room,state,map),before=JSON.stringify(map),tasks=new Map(life.residents.map(a=>[a.id,new Set()]));
  let violations=0,hidden=0,maxSignals=0,maxInteractions=0,maxStuck=0;
  for(let i=0;i<7200;i++){
    if(i===3600)for(const o of spec.objects)done.add(o.object_id);
    if(i%1200===400&&life.nodes.length)life.pulse(life.nodes[0].x,life.nodes[0].y);
    life.update(1/60,{player:{x:32,y:32,vx:0,vy:0},followers:[],moths:[]});
    for(const a of life.residents){tasks.get(a.id).add(a.task);if(a.hidden)hidden++;else if(!room.circleClear(a.x,a.y,2.2))violations++;maxStuck=Math.max(maxStuck,a.stuck);}
    for(const a of life.wildlife)if(API.SPECIES[a.kind].ground&&!a.hidden&&!room.circleClear(a.x,a.y,2.2))violations++;
    maxSignals=Math.max(maxSignals,life.signals.length);maxInteractions=Math.max(maxInteractions,life.interactions.length);
  }
  assert.equal(JSON.stringify(map),before,'authored map mutated '+spec.key);assert.equal(violations,0,'ground clearance '+spec.key);assert.equal(hidden,0,'hidden residents '+spec.key);assert.deepEqual(life.diagnostics,[],'contract diagnostics '+spec.key);
  assert(life.nodes.filter(n=>n.objective).every(n=>n.active),'completed story not reflected '+spec.key);
  const jobs={gardener:'tend',mechanic:'maintain',surveyor:'observe',lantern:'illuminate',guardian:'guard',scavenger:'forage'};
  for(const a of life.residents)assert(tasks.get(a.id).has(jobs[a.profile]),a.id+' never performed characteristic work: '+[...tasks.get(a.id)]);
  results.push({room:spec.key,residents:life.residents.length,wildlife:life.wildlife.length,moths:life.moths.length,seconds:120,groundViolations:violations,hiddenFrames:hidden,maxSignals,maxInteractions,maxStuck:Number(maxStuck.toFixed(3)),clearQueries:life.stats.clearQueries,decisions:life.stats.decisions,tasks:Object.fromEntries([...tasks].map(([k,v])=>[k,[...v]]))});
}
assert(results.length>=6,'Requires integrated expansion campaign (at least six environments)');
const evidence={schema:'relay-moth-native-life-evidence/v1',qualification:'Production Room simulation; no browser or GPU claim',node:process.version,sourceHashes:Object.fromEntries(['game.js','forest_life.js','relay_moth_story.json','relay_moth_maps.json'].map(name=>[name,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')])),results};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(evidence,null,2)+'\n');
console.log('forest_campaign_life_regression PASS '+results.length+' environments / '+results.reduce((n,r)=>n+r.residents,0)+' residents / '+results.length*120+' simulated seconds');
for(const r of results)console.log(r.room+': '+r.residents+' residents, max blockage '+r.maxStuck+'s, zero ground violations');
