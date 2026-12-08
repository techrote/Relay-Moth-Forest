'use strict';
const assert=require('node:assert/strict');
const{Recorder,Ring,stats,RECORD_CAP,EVENT_CAP}=require('../../forest_profiler.js');
let t=0;const game={room:{key:'quiet_nest'},graphics:{resolutionScale:1},renderer:{nativeW:1920,nativeH:1080,frameWork:{drawCalls:9,submittedVertices:54,uploadBytes:200}}};
const p=new Recorder(game,()=>t);assert.equal(p.beginFrame(0,.016),false);assert.equal(game.renderer.profileWorkEnabled,undefined);
p.start();assert.equal(game.renderer.profileWorkEnabled,true);
function frame(raf,applied,update,render){p.beginFrame(raf,.05);p.simulationStep(applied);t+=update;p.updated();t+=render;p.endFrame();}
frame(100,.016,2,3);frame(1100,.05,4,6);let r=p.report();
assert.equal(r.summary.frameIntervalMs.median,1000);assert.equal(r.totalSimulationSeconds,.066);assert.equal(r.summary.updateCpuMs.median,3);assert.equal(r.summary.renderSubmissionCpuMs.median,4.5);assert.equal(r.totalFrames,2);assert.equal(r.samples[1][5],9);
p.beginFrame(1200,.05);t+=2;p.updated();t+=3;p.endFrame();assert.equal(p.report().samples[2][4],0);
p.visibility(true);assert.equal(p.beginFrame(9999,.05),false);p.visibility(false);frame(15000,.05,1,1);assert.equal(p.report().samples.at(-1)[1],0);assert.equal(p.report().summary.frameIntervalMs.count,2);
const immutable=JSON.stringify(game.graphics);p.stop();assert.equal(game.renderer.profileWorkEnabled,false);assert.equal(JSON.stringify(game.graphics),immutable);assert.equal(p.beginFrame(15016,.016),false);
p.showHud(true);assert.equal(game.renderer.profileWorkEnabled,true);p.showHud(false);
const ring=new Ring(3);for(let i=0;i<5;i++)ring.push([i,i*10]);assert.deepEqual(ring.rows().map(x=>x[0]),[2,3,4]);assert.equal(ring.total,5);
p.start();for(let i=0;i<RECORD_CAP+2;i++)frame(i*20,.02,0,0);for(let i=0;i<EVENT_CAP+3;i++)p.mark('bounded',{i});r=p.report();
assert.equal(r.sampleScope.retained,RECORD_CAP);assert.equal(r.sampleScope.droppedOldest,2);assert.equal(r.totalFrames,RECORD_CAP+2);assert.equal(r.events.length,EVENT_CAP);assert.ok(r.droppedOldestEvents>0);assert.equal(r.samples[0][0],40);assert.equal(stats([1,5,2,3,4]).median,3);
p.beginFrame(Infinity,.05);assert.equal(p.frame,null);p.broken=()=>{throw Error('injected observer failure');};assert.equal(p.guard('broken'),false);assert.equal(p.active,false);assert.equal(game.renderer.profileWorkEnabled,false);assert.equal(game.room.key,'quiet_nest');assert.equal(JSON.stringify(game.graphics),immutable);
console.log('FOREST OWNER PROFILER PASS: cadence/CPU/simulation separation, pause/visibility, bounded capture, failure isolation');
