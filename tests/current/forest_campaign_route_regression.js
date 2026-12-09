'use strict';
// Execute the browser driver's navigation helper against production Room
// collision. This is native route evidence, not a browser or fresh-play claim.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
const rt=require('./forest_test_runtime')(root);
const story=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_story.json')));
const maps=JSON.parse(fs.readFileSync(path.join(root,'relay_moth_maps.json')));
const script=fs.readFileSync(path.join(root,'tests/current/living_forest_browser.py'),'utf8').split("DRIVER=r'''")[1].split("'''")[0];
global.window={addEventListener(){},dispatchEvent(){}};
global.document={querySelector:()=>({classList:{contains:()=>true}})};
global.game={state:new rt.StoryState(story),room:null,storyData:story,
  forestLife:{snapshot:()=>({})},flock:{m:[]},
  renderer:{gl:{finish(){},getError:()=>0}},render(){},frameErrorCount:0};
global.RelayForestPresentation={diagnostics:()=>({})};
global.PLAYER_COLLISION_R=2.4;global.PLAYER_SPEED=72;
const sp=story.rooms.find(r=>r.key==='moonlit_reservoir');
// The preserved aa11 failure placed its automatic gauge at [10,5]. Retain that
// explicit negative fixture even if a later authoring correction moves the prop.
const negative=structuredClone(maps);
negative.rooms.moonlit_reservoir.objects.reservoir_tide_marks=[10,5];
const room=new rt.Room(sp.index,sp,negative);game.room=room;
const spawn=room.spawnFromSide(sp.previous_side,sp.previous_fraction);
[game.x,game.y]=room.center(spawn);
new Function('return ('+script+')')()({optionalFree:true});
const driver=window.campaignDriver,target=room.objects.reservoir_sluice;
const old=room.findPathClear(spawn,target),route=driver.pathTo(room,spawn,target);
const hazard=room.center(room.objects.reservoir_tide_marks);
const minimum=points=>Math.min(...points.map(p=>{const c=room.center(p);return Math.hypot(c[0]-hazard[0],c[1]-hazard[1]);}));
assert(old.length&&route.length);
assert(minimum(old)<18,'preserved shortest-route control must reproduce the automatic discovery');
assert(minimum(route)>18,'intentional optional-free route must avoid the discovery');
for(let i=1;i<route.length;i++)assert(room.edgeClear(route[i-1],route[i]),'production edge collision');
let pose=room.center(route[0]),steps=0;
for(const tile of route.slice(1)){
  const target=room.center(tile);
  for(let guard=0;Math.hypot(pose[0]-target[0],pose[1]-target[1])>.001;guard++){
    assert(guard<90);const dx=target[0]-pose[0],dy=target[1]-pose[1],distance=Math.hypot(dx,dy),step=Math.min(1.2,distance);
    pose=room.movePlayer(pose[0],pose[1],dx/distance*step,dy/distance*step,2.4);steps++;
    assert(room.circleClear(pose[0],pose[1],2.4));
    assert(Math.hypot(pose[0]-hazard[0],pose[1]-hazard[1])>=18,'ordinary solver entered optional radius');
  }
}
const current=new rt.Room(sp.index,sp,maps),currentRoute=driver.pathTo(current,spawn,current.objects.reservoir_sluice);
assert(currentRoute.length,'current canonical optional-free route must remain possible');
console.log('FOREST CAMPAIGN ROUTE REGRESSION PASS '+JSON.stringify({
  preservedNegative:{gauge:[10,5],oldCells:old.length,oldMinimum:minimum(old)},
  correctedNavigation:{cells:route.length,minimum:minimum(route),sweptSteps:steps},
  currentCanonical:{gauge:current.objects.reservoir_tide_marks,cells:currentRoute.length}
}));
