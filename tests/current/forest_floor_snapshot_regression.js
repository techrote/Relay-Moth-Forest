/* Actual StaticPainter cache dependency, work and failure-repair contract.
 * Canvas calls use a boundary stub; pixel parity remains a genuine browser gate. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),source=fs.readFileSync(path.join(root,'game.js'),'utf8');
const painter=source.slice(source.indexOf('class StaticPainter{'),source.indexOf('\nclass SpriteAtlas'));
const hash=source.match(/function hash32[^\n]+/)[0],normal=source.match(/static normalizeFloorMicrotile[^\n]+/)[0],release=source.match(/function releaseCanvasBacking[^\n]+/)[0];
const refresh=source.slice(source.indexOf('  refreshEditorStatic({force=false}={}){'),source.indexOf('  effectiveWaterAuthority(){'));
const environment=String.raw`
const W=640,H=360,PLAY_H=304,TILE=16,FLOOR_TILE=4,GRID_W=40,GRID_H=19,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),perfMeasure=(n,f)=>f();
let allocated=[],captureFault=0,copyFault=0,primitiveFault=0,overlayFault=0,overlayCalls=0,footerCalls=0;
class OffscreenCanvas{
 constructor(width,height){this.width=width;this.height=height;allocated.push(this);this.context={
  save(){},restore(){},scale(){},translate(){},beginPath(){},arc(){},rect(){},clip(){},fill(){},fillRect(){},
  createLinearGradient(){return{addColorStop(){}};},
  getImageData(x,y,w,h){if(w*h>1&&captureFault-- >0)throw Error('injected capture failure');return{width:w,height:h,data:new Uint8ClampedArray(w*h*4)};},
  putImageData(image){if(copyFault-- >0)throw Error('injected copy failure');if(!image.data)throw Error('missing image');}
 };}
 getContext(){return this.context;}
}
`;
const cases=String.raw`
let palette=0,keyFault=false;
const luts={hex(e,i){if(keyFault&&e==='sky'&&i===255)throw Error('injected key failure');return'#'+((i*71+e.length*300+palette)%0xffffff).toString(16).padStart(6,'0');}};
const room={index:0,floorMicrotile:4,border:new Set(),walls:new Set(),paths:new Set(),water:new Set(),bridgeCells:new Set(),bridgeOpen:()=>false};
const newPainter=enabled=>{
 const p=new StaticPainter({},luts,{floorSnapshot:enabled}),base=p.baseTile;
 p.baseTile=function(...args){if(primitiveFault-- >0)throw Error('injected primitive failure');return base.apply(this,args);};
 p.patternDecor=()=>{overlayCalls++;if(overlayFault-- >0)throw Error('injected overlay failure');};
 p.drawBlockerSprites=p.drawVegetationInterstitials=p.drawDecor=()=>{overlayCalls++;};
 p.drawFooter=()=>{footerCalls++;};return p;
};
const releaseResult=(p,c)=>{releaseCanvasBacking(c);releaseCanvasBacking(p.lastMaterialMaps?.normal);releaseCanvasBacking(p.lastMaterialMaps?.spec);p.lastMaterialMaps=null;};
const render=p=>{const c=p.build(room,{},2,2),w={...p.lastFloorWork},allocation={...p.lastScratchAllocation},sync={...p.lastColorSync};releaseResult(p,c);return{w,allocation,sync};};
const allReleased=()=>assert(allocated.every(c=>c.width===1&&c.height===1),'scratch canvas leaked');
const p=newPainter(true);let a=render(p);
assert.equal(a.w.tileCalls,760);assert.equal(a.w.cacheMisses,1);assert.equal(a.w.captureReadbackPixels,4);assert.equal(a.sync.reads,19);assert.equal(p.floorSnapshotDiagnostics().bytes,16);
const beforeOverlay=overlayCalls,beforeFooter=footerCalls;a=render(p);
assert.equal(a.w.tileCalls,0);assert.equal(a.w.cacheHits,1);assert.equal(a.w.copiedBytes,16);assert.equal(a.sync.reads,19);assert.equal(a.w.captureReadbackPixels,0);
assert.equal(overlayCalls-beforeOverlay,4);assert.equal(footerCalls-beforeFooter,1);
assert.equal(JSON.stringify(Object.keys(p.floorSnapshot).sort()),JSON.stringify(['height','key','pixels','width']));allReleased();
for(const field of ['border','walls','water','paths']){
 room[field].add('4,4');a=render(p);assert.equal(a.w.cacheMisses,1,field);assert.equal(a.w.tileCalls,760,field);room[field].clear();render(p);
}
room.index++;assert.equal(render(p).w.cacheMisses,1);room.floorMicrotile=8;assert.equal(render(p).w.cacheMisses,1);
palette++;assert.equal(render(p).w.cacheMisses,1);
room.water.add('4,4');room.bridgeOpen=k=>k==='4,4';render(p);room.bridgeCells.add('4,4');assert.equal(render(p).w.cacheMisses,1);
assert.notEqual(p.floorSnapshotKey(room,3,2),p.floorSnapshotKey(room,2,2));assert.equal(p.floorSnapshotDiagnostics().bytes,0);render(p);
assert.equal(p.floorSnapshotKey(room,100000,100000),null);assert.equal(p.floorSnapshotDiagnostics().bytes,0);
p.clearFloorSnapshot();captureFault=1;a=render(p);assert.equal(a.w.captureFailures,1);assert.equal(a.w.tileCalls,760);assert.equal(a.sync.reads,19);assert.equal(a.allocation.count,3);assert.equal(p.floorSnapshotDiagnostics().bytes,0);allReleased();
render(p);copyFault=1;allocated=[];a=render(p);
assert.equal(a.w.mode,'copy-failure-reference-repair');assert.equal(a.w.copyFailures,1);assert.equal(a.w.tileCalls,760);assert.equal(a.w.cacheHits,0);
assert.equal(a.allocation.attempts,6);assert.equal(a.allocation.count,6);assert.equal(a.allocation.pixels,24);assert.equal(a.allocation.peakBytes,48);
assert.equal(a.sync.reads,19);assert.equal(p.floorSnapshotDiagnostics().bytes,0);assert.equal(p.floorSnapshotEnabled,true);allReleased();
keyFault=true;a=render(p);assert.equal(a.w.keyFailures,1);assert.equal(a.w.tileCalls,760);assert.equal(p.floorSnapshotDiagnostics().bytes,0);keyFault=false;
for(const fault of ['primitive','overlay']){
 p.clearFloorSnapshot();allocated=[];
 if(fault==='primitive')primitiveFault=1;else overlayFault=1;
 assert.throws(()=>p.build(room,{},2,2),new RegExp('injected '+fault));assert.equal(allocated.length,3,'unrelated fault retried');
 assert.equal(p.floorSnapshotDiagnostics().bytes,0);assert.equal(p.materialNormalCtx,null);assert.equal(p.materialSpecCtx,null);allReleased();
}
render(p);allocated=[];
const owner={painter:p,art:{},room,state:{},syncEditorRenderStage(){},releaseCurrentStatic(){},renderer:{
 nativeW:2,nativeH:2,gl:{isContextLost:()=>false},setBackground(){throw Error('injected GL upload failure');}
}};
assert.throws(()=>refreshEditorStatic.call(owner,{force:true}),/injected GL upload failure/);
assert.equal(p.floorSnapshotDiagnostics().bytes,0);assert.equal(owner.renderer.backgroundReady,false);assert.equal(owner.staticTerrainSnapshot,null);assert.equal(owner.staticRefreshStats.floorSnapshot.entries,0);assert.equal(owner.staticRefreshStats.floorSnapshot.bytes,0);allReleased();
owner.graphics={referenceRendering:true};owner.renderer.setBackground=()=>{};owner.editorBackgroundKey=()=> 'test-key';owner.updateUI=()=>{};
refreshEditorStatic.call(owner,{force:true});assert.equal(p.floorSnapshotEnabled,false);assert.equal(p.floorSnapshotDiagnostics().bytes,0);assert.equal(owner.staticRefreshStats.floorReplayCells,760);
owner.graphics.referenceRendering=false;refreshEditorStatic.call(owner,{force:true});assert.equal(owner.staticRefreshStats.floorSnapshotMisses,1);assert.equal(owner.staticRefreshStats.readbackPixels,23);
refreshEditorStatic.call(owner,{force:true});assert.equal(owner.staticRefreshStats.floorReplayCells,0);assert.equal(owner.staticRefreshStats.floorSnapshotHits,1);assert.equal(owner.staticRefreshStats.readbackPixels,19);
owner.renderer.backgroundReady=true;owner.renderer.backgroundRevision=1;owner.staticBackgroundRevision=1;owner.staticTerrainContext=()=>({});globalThis.RelayStaticTerrain={capture:()=>({valid:true}),plan:()=>({kind:'noop'})};refreshEditorStatic.call(owner);assert.equal(owner.staticRefreshStats.mode,'noop');assert.equal(owner.staticRefreshStats.floorSnapshot.bytes,16);assert.equal(owner.staticRefreshStats.floorReplayCells,0);delete globalThis.RelayStaticTerrain;
render(p);p.setFloorSnapshotEnabled(false);assert.equal(p.floorSnapshotDiagnostics().bytes,0);a=render(p);assert.equal(a.w.mode,'reference');assert.equal(a.w.tileCalls,760);assert.equal(a.w.captureAttempts,0);
const standalone=new StaticPainter({},luts);assert.equal(standalone.floorSnapshotEnabled,false);assert.equal(standalone.floorSnapshotDiagnostics().entries,0);
const original=newPainter(false),enabled=newPainter(true);render(enabled);render(original);assert.equal(original.floorSnapshotDiagnostics().bytes,0);assert.equal(enabled.floorSnapshotDiagnostics().bytes,16);
console.log('Production floor snapshot: keys, bounded ownership, live overlays, nineteen row reads, capture fallback, fresh-copy repair, failed-work accounting and explicit GL failure PASS');
`;
const code=environment+'\n'+hash+'\nconst Room=class{'+normal+'};\n'+release+'\n'+painter+'\nconst refreshEditorStatic=({'+refresh+'}).refreshEditorStatic;\n'+cases;
vm.runInNewContext(code,{assert,console,Uint8ClampedArray,performance});
