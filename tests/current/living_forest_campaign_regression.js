'use strict';
// Data and route qualification using the production Room and door-trigger code.
// This is deliberately separate from genuine browser traversal qualification.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'../..'),args=process.argv.slice(2),gi=args.indexOf('--game-root'),GAME=gi>=0?path.resolve(args[gi+1]):ROOT;
const read=n=>JSON.parse(fs.readFileSync(path.join(ROOT,n),'utf8')),maps=read('relay_moth_maps.json'),story=read('relay_moth_story.json'),fixture=read('tests/fixtures/living_forest_preservation.json');
const source=fs.readFileSync(path.join(GAME,'game.js'),'utf8'),a=source.indexOf('class Room{'),b=source.indexOf('// Low-cost steering helpers',a),door=source.match(/^  checkDoors\(\)\{[^\n]+/m)?.[0];assert(a>=0&&b>a&&door,'Production Room/checkDoors source required');
const ctx={Math,W:640,H:360,TILE:16,PLAY_H:304,GRID_W:40,GRID_H:19,FLOOR_TILE:4,PLAYER_COLLISION_R:2.4,WALL_COLLISION_INSET:4.1,
 clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,dist:(a,b,c,d)=>Math.hypot(a-c,b-d)};
vm.createContext(ctx);vm.runInContext(source.slice(a,b)+'\nthis.Room=Room;this.doorOwner={'+door+'};',ctx);
const Room=ctx.Room,clone=x=>JSON.parse(JSON.stringify(x));
function sorted(v){return Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v}
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
const KEYS=['lantern_nurseries','signal_gardens','copperwater_mills','mycelial_observatory','sleeping_automata','moonlit_reservoir','relay_cathedral','forest_heart'];
assert.equal(story.rooms.length,17);assert.deepStrictEqual(story.rooms.slice(9).map(s=>s.key),KEYS);
assert.equal(story.campaign.schema,'relay-moth-campaign/v1');assert.equal(story.campaign.completion_object,'heart_song');
assert(story.campaign.ending.title&&story.campaign.ending.lines.length>=2);
for(const [key,h] of Object.entries(fixture.maps))assert.equal(hash(maps.rooms[key]),h,'Preserved original map '+key);
for(const [key,h] of Object.entries(fixture.story)){const s=clone(story.rooms.find(x=>x.key===key));if(key==='morning_garden'){s.next_room=null;s.next_side=null;s.next_fraction=.5}assert.equal(hash(s),h,'Preserved original story '+key)}
function graph(data){
 const all=new Map();for(const room of data.rooms)for(const o of room.objects){assert(typeof o.object_id==='string'&&!all.has(o.object_id),'duplicate objective');all.set(o.object_id,o)}
 const visit=(id,active=new Set(),done=new Set())=>{assert(all.has(id),'unknown requirement');assert(!active.has(id),'dependency cycle');if(done.has(id))return;active.add(id);const o=all.get(id);for(const req of o.requires||[]){assert(all.has(req),'unknown requirement');assert(o.optional||!all.get(req).optional,'main depends on optional');visit(req,active,done)}active.delete(id);done.add(id)};
 for(const id of all.keys())visit(id);return all;
}
graph(story);let negatives=0;
for(const mutate of [s=>s.rooms[9].objects[0].requires=['absent'],s=>s.rooms[9].objects[0].requires=[s.rooms[9].objects[0].object_id],s=>s.rooms[9].objects[0].requires=[s.rooms[9].objects[3].object_id],s=>s.rooms[9].objects[1].object_id=s.rooms[9].objects[0].object_id]){const copy=clone(story);mutate(copy);assert.throws(()=>graph(copy));negatives++}
const rooms=story.rooms.map((sp,i)=>new Room(i,sp,maps));let routes=0,returns=0,steps=0,gates=0,main=0,optional=0,moths=0,residents=0,actors=0,companions=0;
function walk(room,start,target,label){
 assert(room.centerClear(start),'unclear start '+label);assert(room.centerClear(target),'unclear target '+label);
 const points=room.findPathClear(start,target);assert(points.length,'unreachable '+label+' '+target);assert.equal(points.at(-1).join(','),target.join(','),'path snaps target '+label);
 let [x,y]=room.center(start);for(const tile of points.slice(1)){const [tx,ty]=room.center(tile);let n=0;while(Math.hypot(tx-x,ty-y)>.001){const d=Math.hypot(tx-x,ty-y),scale=Math.min(1,1.4/d);[x,y]=room.movePlayer(x,y,(tx-x)*scale,(ty-y)*scale);assert(room.circleClear(x,y),'collision penetration '+label);steps++;assert(n++<100,'movement stalled '+label)}}
 routes++;return target;
}
function approach(room,side,f,start,label){
 const [gx,gy]=room.center(room.doorTile(side,f));const choices=[];
 for(let y=1;y<=17;y++)for(let x=1;x<=38;x++){const [px,py]=room.center([x,y]);if(Math.hypot(px-gx,py-gy)<18&&room.centerClear([x,y])&&room.findPathClear(start,[x,y]).length)choices.push([x,y])}
 assert(choices.length,'inaccessible gate '+label);return walk(room,start,choices[0],label);
}
function trigger(room,tile,complete){const [x,y]=room.center(tile),h={room,rooms,x,y,transitionCooldown:0,pendingRoomTransition:null,state:{roomComplete:()=>complete},beginRoomTransition(target,side){this.result={target,side}}};ctx.doorOwner.checkDoors.call(h);return h.result}
const morning=rooms[8],morningAt=approach(morning,'EAST',.5,[37,9],'legacy Morning Garden continuation');assert.equal(trigger(morning,morningAt,true)?.target,9);gates++;
const ids=new Set(),sprites=new Set();
for(const sp of story.rooms.slice(9)){
 const r=maps.rooms[sp.key],room=rooms[sp.index],env=r.environment,start=room.spawnFromSide(sp.previous_side,sp.previous_fraction),objs=new Map(sp.objects.map(o=>[o.object_id,o]));
 assert.equal(sp.index,story.rooms.indexOf(sp));assert.equal(sp.previous_room,sp.index-1);assert.equal(env.schema,'relay-moth-environment/v1');assert.equal(r.floor_microtile,4);
 assert(Array.isArray(r.grass_clumps)&&r.grass_clumps.length>=8,'authored grass clumps missing '+sp.key);for(const g of r.grass_clumps)assert([g.x,g.y,g.radius,g.density,g.seed].every(Number.isFinite)&&g.radius>0&&g.x>=0&&g.x<640&&g.y>=0&&g.y<304,'invalid authored grass '+sp.key);
 assert(env.nodes.length<=24&&env.residents.length<=24&&env.habitats.length<=12);assert.equal(r.moth_pickups.length,3);moths+=r.moth_pickups.length;companions+=r.decor_robots.length;
 let current=start;for(const o of sp.objects){assert(o.hint&&o.complete_line,'meaningful objective text');assert(r.objects[o.object_id],'placement missing');current=walk(room,current,r.objects[o.object_id],o.object_id);walk(room,r.objects[o.object_id],start,o.object_id+' return');returns++;o.optional?optional++:main++}
 for(const p of [...r.moth_pickups,...r.decor_robots]){current=walk(room,current,p.tile,p.id);assert(!ids.has(p.id));ids.add(p.id)}
 const nodes=new Map(env.nodes.map(n=>[n.id,n]));for(const n of env.nodes){assert(!ids.has(n.id));ids.add(n.id);assert(objs.has(n.objective),'node story authority');assert(room.centerClear(n.tile),'node inaccessible '+n.id);for(const link of n.links)assert(nodes.has(link)&&link!==n.id,'node link');if(n.sprite)sprites.add(n.sprite)}
 for(const resident of env.residents){assert(!ids.has(resident.id));ids.add(resident.id);assert(room.centerClear(resident.tile),'resident home '+resident.id);const work=nodes.get(resident.work_node);assert(work,'resident work node');assert(Math.hypot((work.tile[0]-resident.tile[0])*16,(work.tile[1]-resident.tile[1])*16)<=80,'local work radius '+resident.id);assert(room.findPathClear(resident.tile,work.tile).length,'local work inaccessible');residents++}
 for(const habitat of env.habitats){assert(!ids.has(habitat.id));ids.add(habitat.id);if(habitat.node)assert(nodes.has(habitat.node));assert(habitat.count>=1&&habitat.count<=12);actors+=habitat.count}
 for(const d of r.editor_decor){assert(!ids.has(d.editor_id));ids.add(d.editor_id);sprites.add(d.sprite)}
 for(const t of room.water){assert(room.blocked(t.split(',').map(Number)),'visual water acquired unintended walkability')}
 if(sp.next_side){const at=approach(room,sp.next_side,sp.next_fraction,current,sp.key+' exit');assert.equal(trigger(room,at,false),undefined,'incomplete exit unlocked');assert.equal(trigger(room,at,true)?.target,sp.next_room);gates++}
 const back=approach(room,sp.previous_side,sp.previous_fraction,start,sp.key+' back');assert.equal(trigger(room,back,false)?.target,sp.previous_room);gates++;
}
for(const [key,left,right,final] of [['copperwater_mills','mill_prime','mill_sluice','mill_wheel'],['relay_cathedral','cathedral_west','cathedral_east','cathedral_bell'],['forest_heart','heart_breath','heart_memory','heart_song']]){const s=story.rooms.find(r=>r.key===key),m=new Map(s.objects.map(o=>[o.object_id,o]));assert(!m.get(left).requires?.length&&!m.get(right).requires?.length);assert.deepStrictEqual(m.get(final).requires,[left,right])}
for(const id of ['observatory_sky','grove_automaton'])assert(!story.rooms.flatMap(s=>s.objects).find(o=>o.object_id===id).interaction);
assert.equal(main,23);assert.equal(optional,17);assert.equal(moths,24);assert.equal(companions,4);assert.equal(residents,27);assert.equal(actors,78);
if(!args.includes('--geometry-only')){const atlas=JSON.parse(fs.readFileSync(path.join(GAME,'hd_remake_atlas.json')));for(const sprite of sprites)assert(atlas.regions[sprite],'Integrated sprite absent '+sprite)}
console.log('LIVING FOREST CAMPAIGN REGRESSION PASS'+(args.includes('--geometry-only')?' (geometry/data only; sprite gate excluded)':''));
console.log(JSON.stringify({rooms:8,mainRestorations:main,optionalDiscoveries:optional,mothPickups:moths,companions,residents,habitatActors:actors,routes,reverseRoutes:returns,gateEvents:gates,controllerSteps:steps,oldMapRoomsPreserved:9,graphNegativeControls:negatives,requiredSprites:sprites.size},null,2));
