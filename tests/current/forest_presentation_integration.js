'use strict';
// This consumes the real simulation-normalized descriptors and native Room.
// Render submissions are inspected; this is not a browser or rendered-pixel test.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
const artRoot=path.resolve(process.argv[3]||root);
const P=require(path.join(artRoot,'forest_presentation.js')),A=require(path.join(root,'forest_life.js'));
const {Room}=require(path.join(root,'tests/current/forest_test_runtime.js'))(root);
const maps=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_maps.json'))),story=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_story.json')));
const atlas=JSON.parse(fs.readFileSync(path.join(artRoot,'hd_remake_atlas.json'))),effects=JSON.parse(fs.readFileSync(path.join(artRoot,'relay_moth_effects.json')));
const calls=[],game={graphics:{forestAtmosphere:true,forestDetail:2},effects:{data:effects},maps,
 art:{regions:atlas.regions,roles:atlas.roles,regionMeta:n=>atlas.region_meta[n]||{},worldSize(n){const r=atlas.regions[n];assert(r,n);const s=.18*(atlas.region_meta[n]?.world_scale??1);return[r[2]*s,r[3]*s];}},
 luts:{rgb(){return[.6,.8,.7]}},hdTint(){return[.6,.8,.7]},renderer:{addHD(...a){calls.push(a)},add(){},addGround(){}}};
let rooms=0,machines=0,poses=0,emptyDefaults=0,residents=0;
for(const [index,spec]of story.rooms.entries()){
 const map=maps.rooms[spec.key];if(!map.environment)continue;rooms++;
 const completed=new Set(),state={story,isDone:k=>completed.has(k),complete(){throw Error('Ambient progression');},save(){throw Error('Ambient save');}};
 const room=new Room(index,spec,maps),life=new A.System().enter(room,state,map);game.room=room;
 residents+=life.residents.length;
 for(const active of [false,true]){
  if(active)for(const object of spec.objects)completed.add(object.object_id);
  for(let i=0;i<180;i++)life.update(1/60,{player:{x:32,y:32},followers:[],moths:[]});
  calls.length=0;const before=JSON.stringify(life.snapshot());P.render(game,life);assert.equal(JSON.stringify(life.snapshot()),before,'presentation mutated simulation');
  for(const n of life.nodes){
   if(!active){machines++;if(n.sprite==='')emptyDefaults++;}
   assert(P.nodeBounds(game,n),spec.key+' '+n.id+' has no authoring bounds');
   const pose=[];P.raster(game,{nodes:[n],time:life.time},{sprite(ctx,name,x,y,opts){pose.push({name,x,y,opts});}},{});
   assert(pose.length>0,spec.key+' '+n.id+' has no physical machine sprite');poses++;
   for(const p of pose)assert(atlas.regions[p.name]&&Number.isFinite(p.x)&&Number.isFinite(p.y),'invalid actual pose');
  }
  assert(P.diagnostics(life).hd>0&&P.diagnostics(life).hd<=P.LIMITS.hd);
 }
}
assert.equal(rooms,8);assert(machines>=24);assert(emptyDefaults>=20,'fixture must exercise normalized absent overrides');assert.equal(residents,27);
// Authoring boundary fixture still goes through production Room and System.
// This would have caught the empty-string override and string-variety regressions.
{
 const index=story.rooms.findIndex(r=>maps.rooms[r.key].environment),spec=story.rooms[index],map=structuredClone(maps.rooms[spec.key]);
 map.environment.nodes=[{id:'boundary-default',kind:'pump',tile:[8,8],sprite:'',scale:4}];
 map.environment.residents=[];
 map.environment.habitats=['amber','leaf','ripple','signal'].map((variety,i)=>({id:'variety-'+variety,kind:'moth',tile:[8+i,8],count:1,variety}));
 const room=new Room(index,spec,maps),state={story,isDone:()=>false},life=new A.System().enter(room,state,map);game.room=room;
 assert.equal(life.nodes[0].sprite,'');assert.equal(life.nodes[0].scale,4);
 assert.equal(life.moths.length,4);assert(life.moths.every(m=>typeof m.variant==='string'&&typeof m.color==='string'));
 calls.length=0;P.render(game,life);
 const pump=calls.find(a=>a[0]==='forest_pump_house');assert(pump,'normalized default pump must render');
 assert.equal(pump[3],game.art.worldSize('forest_pump_house')[0]*4);
 for(const name of ['moth_orange','moth_mint','moth_cyan','moth_lilac'])assert(calls.some(a=>a[0]===name),'actual variety missing '+name);
 assert(P.nodeBounds(game,life.nodes[0]));
}
console.log('forest_presentation_integration PASS '+rooms+' native rooms / '+machines+' machines / '+poses+' dormant-restored poses / '+emptyDefaults+' normalized default sprites / '+residents+' residents');

