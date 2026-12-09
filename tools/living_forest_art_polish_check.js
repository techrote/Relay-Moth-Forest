'use strict';
// Source-preservation and actual Room collision/authoring checks for the
// isolated Heart composition. This is native solver evidence, not browser play.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const beforeRoot=path.resolve(process.argv[3]||root),mapFile=path.resolve(process.argv[4]||path.join(root,'relay_moth_maps.json'));
const maps=JSON.parse(fs.readFileSync(mapFile)),before=JSON.parse(fs.readFileSync(path.join(beforeRoot,'relay_moth_maps.json')));
const story=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_story.json'))),atlas=JSON.parse(fs.readFileSync(path.join(root,'hd_remake_atlas.json')));
const {Room}=require(path.join(root,'tests/current/forest_test_runtime.js'))(root),P=require(path.join(root,'forest_presentation.js'));
let unchangedRooms=0;
for(const [key,room] of Object.entries(before.rooms))if(key!=='forest_heart'){assert.deepEqual(maps.rooms[key],room,'Unrelated room changed: '+key);unchangedRooms++;}
assert.equal(unchangedRooms,16);
const old=before.rooms.forest_heart,now=maps.rooms.forest_heart;
for(const key of Object.keys(old))if(!['environment','editor_decor'].includes(key))assert.deepEqual(now[key],old[key],'Heart authoritative payload changed: '+key);
for(const key of Object.keys(old.environment))if(key!=='nodes')assert.deepEqual(now.environment[key],old.environment[key],'Heart ambient population changed');
assert.equal(now.environment.nodes.length,old.environment.nodes.length);
for(const node of now.environment.nodes){
 const prior=old.environment.nodes.find(n=>n.id===node.id);assert(prior,'Node identity changed');
 if(node.id==='heart-cradle'){assert.deepEqual({...node,scale:prior.scale},prior);assert(node.scale>=.9&&node.scale<=1.2);}
 else assert.deepEqual(node,prior);
}
const changedDecor=[];
assert.equal(now.editor_decor.length,old.editor_decor.length);
for(const item of now.editor_decor){
 const prior=old.editor_decor.find(d=>d.editor_id===item.editor_id);assert(prior,'Decor identity changed');
 assert.equal(item.sprite,prior.sprite);assert.equal(item.alpha,prior.alpha);
 if(JSON.stringify(item)!==JSON.stringify(prior))changedDecor.push(item.editor_id);
 assert(item.x>=16&&item.x<=624&&item.y>=16&&item.y<=288,'Off-scene decor anchor');
}
assert.deepEqual(changedDecor.sort(),['lf-forest_heart-decor-03','lf-forest_heart-decor-08','lf-forest_heart-decor-13']);
const index=story.rooms.findIndex(r=>r.key==='forest_heart'),room=new Room(index,story.rooms[index],maps);
const game={art:{regions:atlas.regions,worldSize(name){const r=atlas.regions[name],s=atlas.world_scale*(atlas.region_meta[name]?.world_scale??1);return[r[2]*s,r[3]*s];}}};
const bounds=[];
for(const node of now.environment.nodes){
 const b=P.nodeBounds(game,node);assert(b&&Object.values(b).every(Number.isFinite),'Missing actual authoring bounds');
 assert(b.x0>=0&&b.y0>=0&&b.x1<=640&&b.y1<=304,'Clipped machine selection bounds');bounds.push({id:node.id,...b});
}
const routes=[];let steps=0;
for(const [id,target]of Object.entries(room.objects)){
 const start=room.spawnFromSide('SOUTH',.5),route=room.findPathClear(start,target,2.4);assert(route.length,'No clear approach to '+id);
 let [x,y]=room.center(start);
 for(const tile of route){
  const [tx,ty]=room.center(tile);let guard=0;
  while(Math.hypot(tx-x,ty-y)>.05){
   assert(++guard<200,'Approach stuck at '+id);const d=Math.hypot(tx-x,ty-y),step=Math.min(.75,d);
   [x,y]=room.movePlayer(x,y,(tx-x)/d*step,(ty-y)/d*step,2.4);steps++;assert(room.walkablePixel(x,y,2.4),'Collision on '+id);
  }
 }
 const [ox,oy]=room.center(target);assert(Math.hypot(x-ox,y-oy)<18,'Outside production interaction radius');
 routes.push({id,tiles:route.length,arrival:[x,y],distance:Math.hypot(x-ox,y-oy)});
}
console.log(JSON.stringify({schema:'relay-moth-art-polish-native/v1',passed:true,unchangedRooms,unchangedOriginalRooms:9,unchangedHeartCollision:true,unchangedObjectiveTiles:true,changedDecor,bounds,routes,collisionCheckedSteps:steps,scope:'Actual production Room movePlayer/findPathClear; native authoring approach check, not complete production-control gameplay.'},null,2));
