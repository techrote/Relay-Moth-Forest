'use strict';
// Production reset/progress/collision methods, with rendering and DOM boundaries.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),load=require('./forest_test_runtime'),read=n=>JSON.parse(fs.readFileSync(path.join(root,n)));
const story=read('relay_moth_story.json'),maps=read('relay_moth_maps.json');let checks=0,walkSteps=0;
const check=(v,m)=>{assert.ok(v,m);checks++;},eq=(a,b,m)=>{assert.equal(JSON.stringify(a),JSON.stringify(b),m);checks++;};
function fixture(key){
  const rt=load(root);rt.context.confirm=()=>true;rt.context.buildLevelMenu=()=>{};
  const spec=story.rooms.find(s=>s.key===key),state=new rt.StoryState(story);for(const obj of spec.objects)state.complete(obj.object_id);state.room=spec.index;
  const room=new rt.Room(spec.index,spec,maps),g=Object.create(rt.Game.prototype),spawn=room.center(room.spawnFromSide(spec.previous_side,spec.previous_fraction));
  Object.assign(g,{state,storyData:story,maps,room,rooms:story.rooms.map((s,i)=>new rt.Room(i,s,maps)),x:spawn[0],y:spawn[1],vx:20,vy:9,flock:new rt.Flock(...spawn),mothSpecs:new Map(),followers:{units:[],sync(s,x,y){this.lastPosition=[x,y];}},fireflies:{init(){}},art:{},graphics:{portalFX:false,ambientInitial:.68},particles:{pulse(){}},fx:{add(){}},updateUI(){},toast(){},ensureBackground(){this.syncEditorRenderStage();},initMiniRobots(){},mousePath:[[1,2]],mousePathI:1,pendingRoomTransition:{target:spec.index+1,t:.01},transitionCooldown:0});
  for(const map of Object.values(maps.rooms))for(const moth of map.moth_pickups||[])g.mothSpecs.set(moth.id,moth);
  g.syncEditorRenderStage();return {g,rt,spec};
}
for(const origin of ['bridge','far-bank']){
  const {g,rt,spec}=fixture('tin_stream'),bridge=[...g.room.bridgeCells].map(k=>k.split(',').map(Number)).find(t=>g.room.water.has(t.join(',')));
  const start=origin==='bridge'?bridge:g.room.spawnFromSide(spec.next_side,spec.next_fraction);[g.x,g.y]=g.room.center(start);
  check(g.room.circleClear(g.x,g.y,2.4),'completed-room origin is clear: '+origin);
  const other=maps.rooms.quiet_nest.moth_pickups[0];g.state.collectMoth(other.id);
  for(const m of maps.rooms.tin_stream.moth_pickups)g.state.collectMoth(m.id);
  g.resetCurrentRoom();
  const entry=g.room.center(g.room.spawnFromSide(spec.previous_side,spec.previous_fraction));eq([g.x,g.y],entry,'reset returns '+origin+' to normal entry');
  check(g.room.circleClear(g.x,g.y,2.4),'reset entry clear');eq(g.room.bridgeProgress,0,'bridge stage reset synchronously');check(!g.room.bridgeBuilt,'bridge reset not complete');eq(g.pendingRoomTransition,null,'stale transition removed');check(g.transitionCooldown>0,'entry transition cooldown retained');eq([g.vx,g.vy,g.mousePathI],[0,0,0],'stale velocity and pointer-path cursor reset');eq(g.mousePath,[],'stale pointer path removed');eq(g.followers.lastPosition,entry,'followers receive new player position');
  check(g.state.hasMoth(other.id),'other-room collection preserved');check(maps.rooms.tin_stream.moth_pickups.every(m=>!g.state.hasMoth(m.id)),'current-room collection reset');check(g.flock.m.some(m=>m.id===other.id),'retained collection remains in rebuilt flock');
  const water=g.effectiveWaterAuthority();for(const key of g.room.bridgeCells)if(g.room.water.has(key)){const [x,y]=key.split(',').map(Number);check(water[y*40+x]===1,'reset bridge cell restores water authority');}
  const target=g.room.objects[spec.objects[0].object_id],route=g.room.findPathClear(g.room.tile(g.x,g.y),target);check(route.length>0&&route.at(-1).join(',')===target.join(','),'first anchor reachable after '+origin+' reset');
  for(const tile of route){const [tx,ty]=g.room.center(tile);let guard=0;
    while(Math.hypot(tx-g.x,ty-g.y)>.00001){check(++guard<40,'movement makes progress');const dx=tx-g.x,dy=ty-g.y,d=Math.hypot(dx,dy),step=Math.min(1.2,d),old=[g.x,g.y];[g.x,g.y]=g.room.movePlayer(g.x,g.y,dx/d*step,dy/d*step,2.4);walkSteps++;check(Math.hypot(g.x-old[0],g.y-old[1])<=step+.00001,'ordinary movement has no correction jump');check(g.room.circleClear(g.x,g.y,2.4),'ordinary movement remains collision-clear');}
  }
  const reopened=new rt.StoryState(story),reopenedRoom=new rt.Room(spec.index,spec,maps);reopenedRoom.bridgeProgress=spec.objects.filter(o=>reopened.isDone(o.object_id)).length;reopenedRoom.bridgeBuilt=reopened.roomComplete(spec);
  eq(reopenedRoom.bridgeProgress,0,'save/reopen retains reset bridge stage');check(!reopenedRoom.bridgeBuilt,'save/reopen does not reopen bridge');check(!reopenedRoom.walkable(bridge),'save/reopen retains water collision');check(reopened.hasMoth(other.id),'save/reopen preserves other-room collection');
}
{
  const {g}=fixture('quiet_nest');[g.x,g.y]=g.room.center([17,8]);check(g.room.circleClear(g.x,g.y,2.4),'ordinary room valid reset position');const position=[g.x,g.y];g.resetCurrentRoom();eq([g.x,g.y],position,'ordinary room reset preserves a clear position');eq(g.pendingRoomTransition,null,'ordinary reset also cancels stale transition');
}
{
  const {g}=fixture('quiet_nest'),queued=g.pendingRoomTransition,room=g.room;eq(g.enterRoom(-1,null),false,'invalid room entry is rejected');check(g.pendingRoomTransition===queued&&g.room===room,'invalid entry leaves transition and room untouched');
  g.enterRoom(1,story.rooms[1].previous_side);eq(g.pendingRoomTransition,null,'valid explicit entry cancels stale gate');eq(g.room.key,story.rooms[1].key,'explicit entry keeps requested destination');
  g.pendingRoomTransition={target:2,t:.01};g.resetAllProgress();eq(g.pendingRoomTransition,null,'full reset cancels stale gate');eq(g.state.room,0,'full reset returns story to room zero');eq(g.room.key,story.rooms[0].key,'full reset chooses the original starting room');check(g.room.circleClear(g.x,g.y,2.4),'full reset spawn clear');
  g.graphics.portalFX=true;g.beginRoomTransition(1,story.rooms[1].previous_side);check(g.pendingRoomTransition?.target===1,'normal gate still schedules its transition');g.update(.5,1000);eq(g.room.key,story.rooms[1].key,'normal timed gate still enters its intended room');eq(g.pendingRoomTransition,null,'normal timed gate is consumed once');
}
{
  const {g,rt}=fixture('quiet_nest'),last=story.rooms.at(-1),ending=story.campaign.completion_object;
  for(const room of story.rooms)for(const obj of room.objects)g.state.complete(obj.object_id);
  g.state.shown.add(last.key);g.state.room=last.index;g.state.save();g.state.endings.add(ending);g.state.save();
  rt.storage.set('relayMothForestPretty394','malformed primary');g.state=new rt.StoryState(story);g.room=new rt.Room(last.index,last,maps);
  check(g.state.isDone(ending)&&!g.state.endings.has(ending),'backup represents completion before ending acknowledgment');
  g.showRoomStoryIfNeeded();check(rt.elements.get('#storyBody').textContent.includes(story.campaign.ending.title),'normal resume presents recovered pending ending');check(g.state.endings.has(ending),'recovered ending acknowledged');
  eq(g.showEndingIfNeeded(),false,'ending is presented at most once');const saved=new rt.StoryState(story);check(saved.endings.has(ending),'recovered ending acknowledgment persists');g.state=saved;rt.elements.get('#storyBody').textContent='already acknowledged';g.showRoomStoryIfNeeded();eq(rt.elements.get('#storyBody').textContent,'already acknowledged','subsequent reopen does not repeat ending');
}
{
  const {g,rt}=fixture('quiet_nest');g.showRoomStoryIfNeeded();eq(rt.elements.get('#storyBody').textContent,story.rooms[0].intro.slice(1).join(' '),'ordinary legacy room intro remains without final completion');eq(g.state.endings.size,0,'legacy intro does not claim an ending');
  const legacy={...story,campaign:undefined,rooms:story.rooms.slice(0,9)};g.storyData=legacy;rt.storage.clear();g.state=new rt.StoryState(legacy);g.showRoomStoryIfNeeded();eq(rt.elements.get('#storyBody').textContent,legacy.rooms[0].intro.slice(1).join(' '),'campaigns without an expansion ending retain their intro');
}
console.log('FOREST RESET RECOVERY PASS '+checks+' checks / '+walkSteps+' ordinary swept movement steps');
