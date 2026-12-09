'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..')),load=require('./forest_test_runtime');
let checks=0;const check=(v,m)=>{assert.ok(v,m);checks++;},eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;};
function fixture(objects=[{object_id:'first',kind:'lamp',interaction:'pulse',complete_line:'Nursery restored'}]){
  const rt=load(root),spec={key:'test',index:0,objects,title:'Test',next_room:null},story={rooms:[spec]},map={walls:[],water:[],objects:Object.fromEntries(objects.map((o,i)=>[o.object_id,[10+i*2,8]]))},maps={rooms:{test:map}};
  const g=Object.create(rt.Game.prototype);g.state=new rt.StoryState(story);g.storyData=story;g.maps=maps;g.rooms=[new rt.Room(0,spec,maps)];g.room=g.rooms[0];g.x=168;g.y=136;g.vx=g.vy=0;g.flock=new rt.Flock(g.x,g.y);g.followers={units:[],sync(){}};g.miniGuides={init(){}};g.art={};g.renderer={surfaceFX:{addWaterRipple(){}}};g.particles={pulse(){},burst(){},teleport(){}};g.fx={add(){},objective(){}};g.lastManualPulse=-9999;g.keys=new Set(['w']);g.updateFaultState=new Map();g.updateFaultLog=[];g.frameErrorCount=0;g.showFaultBadge=()=>{};g.persistFaultDiagnostic=()=>{};g.uiUpdates=0;g.updateUI=()=>g.uiUpdates++;g.waterCommits=0;g.refreshEditorWater=()=>g.waterCommits++;g.ensureBackground=()=>{throw Error('Forbidden static rebuild');};g.initForest();return {g,rt};
}
for(const kind of ['particles','shader','water']){
  const {g,rt}=fixture(),error=new Error('injected '+kind);
  if(kind==='particles')g.particles.pulse=()=>{throw error;};if(kind==='shader')g.fx.add=()=>{throw error;};if(kind==='water')g.renderer.surfaceFX.addWaterRipple=()=>{throw error;};
  const ids=g.flock.m.map(m=>m.id);check(g.sparkPulse(),'pulse accepted');check(g.state.isDone('first'),'pulse completion survives '+kind);eq(g.completionHud,'Nursery restored','completion text committed');eq(g.uiUpdates,1,'HUD executes despite optional fault');check(g.keys.has('w'),'held movement preserved');eq(g.flock.m.map(m=>m.id),ids,'collected flock identity preserved');
  eq(g.updateFaultState.get('pulse-'+kind)?.last,error.message,'exact diagnostic');check(!g.sparkPulse(),'pulse debounce remains');rt.advance(250);check(g.sparkPulse(),'later pulse available');
}
{
  const {g,rt}=fixture([{object_id:'heart_song',kind:'dawn',interaction:'pulse'}]);g.storyData.campaign={completion_object:'heart_song',ending:{title:'THE FOREST KEEPS SINGING',lines:['Every little light helped.']}};
  const error=new Error('ending seed response');let inheritedBursts=0,inheritedEffects=0;
  g.particles.burst=()=>inheritedBursts++;g.fx.objective=()=>inheritedEffects++;
  g.forestLife.noticeDiscovery=(id,x,y,response)=>{eq(id,'heart_song','actual Heart response target');eq(response,'seed','actual restrained response kind');throw error;};
  check(g.sparkPulse(),'final pulse accepted');check(g.state.isDone('heart_song'),'ending objective authoritative');check(g.state.endings.has('heart_song'),'ending acknowledged');check(rt.elements.get('#storyBody').textContent.includes('THE FOREST KEEPS SINGING'),'ending actually presented to DOM boundary');eq(g.updateFaultState.get('objective-celebration')?.last,error.message,'actual Heart response fault diagnostic');eq(g.uiUpdates,1,'ending UI updated');
  eq(inheritedBursts,0,'Heart never falls back to inherited Dawn burst');eq(inheritedEffects,0,'Heart never falls back to inherited Dawn shader');check(g.keys.has('w'),'Heart response fault preserves held movement');
  const reopen=new rt.StoryState(g.storyData);check(reopen.endings.has('heart_song'),'ending acknowledgment saved');
}
for(const kind of ['burst','effect']){
  // The original Dawn still uses both historical presentation paths. Keep
  // deliberate failures here after the expanded Heart gained its own response.
  const {g,rt}=fixture([{object_id:'dawn_core',kind:'dawn'}]);const error=new Error('original Dawn '+kind);let bursts=0,effects=0;
  g.particles.burst=(name,x,y,count)=>{bursts++;eq(name,'dawn','original Dawn particle kind');eq(count,90,'original Dawn particle count unchanged');if(kind==='burst')throw error;};
  g.fx.objective=name=>{effects++;eq(name,'dawn','original Dawn shader kind');if(kind==='effect')throw error;};
  g.checkObjectives();check(g.state.isDone('dawn_core'),'original Dawn authority survives '+kind);eq(g.updateFaultState.get('objective-celebration')?.last,error.message,'original Dawn '+kind+' diagnostic');eq(g.uiUpdates,1,'original Dawn UI updated');check(g.keys.has('w'),'original Dawn fault preserves held movement');eq(bursts,1,'original Dawn burst attempted once');eq(effects,kind==='effect'?1:0,'original Dawn shader respects prior failure');
  const reopen=new rt.StoryState(g.storyData);check(reopen.isDone('dawn_core'),'original Dawn completion saved');
}
{
  const {g}=fixture([{object_id:'pip',kind:'pip'}]);let synced=0;g.followers.sync=()=>synced++;g.miniGuides.init=()=>{throw Error('mini failure');};g.checkObjectives();check(g.state.isDone('pip'),'Pip progresses');eq(synced,1,'Pip sync independent of mini actor failure');eq(g.updateFaultState.get('objective-mini-robots').last,'mini failure','mini failure diagnostic');eq(g.uiUpdates,1,'Pip UI still updated');
}
{
  const {g,rt}=fixture();const story=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_story.json'))),maps=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_maps.json'))),spec=story.rooms.find(s=>s.key==='tin_stream');
  g.storyData=story;g.state=new rt.StoryState(story);g.maps=maps;g.room=new rt.Room(spec.index,spec,maps);g.particles.burst=()=>{check(g.waterCommits>0,'water committed before celebration');throw Error('bridge celebration');};
  for(const obj of spec.objects){[g.x,g.y]=g.room.center(g.room.objects[obj.object_id]);const before=g.waterCommits;g.checkObjectives();check(g.state.isDone(obj.object_id),'bridge objective commits');eq(g.waterCommits,before+1,'one topology commit');eq(g.updateFaultState.get('objective-celebration').last,'bridge celebration','bridge diagnostic');}
  check(g.room.bridgeBuilt,'bridge complete');for(const cell of g.room.bridgeCells){const t=cell.split(',').map(Number);check(g.room.walkable(t),'bridge collision open');}
  const before=g.waterCommits;g.checkObjectives();eq(g.waterCommits,before,'completed bridge has no repeat commit');
}
console.log('forest_effect_isolation_regression PASS '+checks+' checks');

