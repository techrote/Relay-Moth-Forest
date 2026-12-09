'use strict';
// Actual production Game.loop with controlled RAF timestamps and render/update
// boundaries. These are diagnostic cadence tests, not GPU performance evidence.
const assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const rt=require('./forest_test_runtime')(path.resolve(__dirname,'../..'));
const legacyLoopSource="  loop(t){\n    requestAnimationFrame(x=>this.loop(x));\n    const cap=clamp(Number(this.graphics.maxFPS)||60,15,240),frameMS=1000/cap;if(this.lastPresented&&t-this.lastPresented<frameMS-.25)return;\n    const dt=Math.min(.05,Math.max(0,(t-this.last)/1000));this.last=t;this.lastPresented=t;\n    if(this.contextLost)return;\n    try{this.update(dt,t)}catch(e){this.frameFault(e,'update')}\n    try{this.render(t)}catch(e){this.frameFault(e,'render')}\n    this.fpsSamples.push(1/Math.max(dt,.001));if(this.fpsSamples.length>60)this.fpsSamples.shift();if((t|0)%500<Math.max(17,frameMS))$('#fps').textContent=`${Math.round(this.fpsSamples.reduce((a,b)=>a+b,0)/this.fpsSamples.length)} FPS \u00b7 WEBGL2 \u00b7 ${this.renderer.nativeW}\u00d7${this.renderer.nativeH}${this.frameErrorCount?` \u00b7 RECOVERED ${this.frameErrorCount}${this.lastFrameError?` \u00b7 ${this.lastFrameError.split(':')[0]}`:''}`:''}`;RelayPerfProbe.framePresented()\n  }";
rt.context.__legacyLoopSource=legacyLoopSource;
vm.runInContext('globalThis.__legacyLoop=eval("({"+__legacyLoopSource+"}).loop")',rt.context);
let cases=0,checks=0;
const check=(v,m)=>{checks++;assert(v,m);};
const equal=(a,b,m)=>{checks++;assert.deepEqual(a,b,m);};
const close=(a,b,tol,m)=>check(Math.abs(a-b)<=tol,m+': '+a+' vs '+b);
function test(name,fn){fn();cases++;console.log('PASS '+name);}
function fixture(cap=60,method=rt.Game.prototype.loop){
 const trace={updates:[],renders:[],faults:[],schedules:0},g=Object.create(rt.Game.prototype);
 Object.assign(g,{graphics:{maxFPS:cap},last:0,lastPresented:0,fpsSamples:[],frameErrorCount:0,lastFrameError:'',contextLost:false,
  renderer:{nativeW:1920,nativeH:1080},
  update(dt,t){trace.updates.push([dt,t]);if(this.failUpdate)throw Error('update sentinel')},
  render(t){trace.renders.push(t);if(this.failRender)throw Error('render sentinel')},
  frameFault(e,phase){trace.faults.push([e.message,phase]);this.frameErrorCount++;this.lastFrameError=phase+': '+e.message;}
 });
 const run=t=>{rt.context.requestAnimationFrame=()=>{trace.schedules++;};method.call(g,t);};
 return{g,trace,run,hud:()=>rt.elements.get('#fps')?.textContent||'',fps:()=>parseFloat(rt.elements.get('#fps')?.textContent||'NaN')};
}
function steady(hz,cap=240,frames=180){const f=fixture(cap);for(let i=0;i<frames;i++)f.run(1000+i*1000/hz);return f;}
test('One-second presentation intervals report one FPS while simulation stays clamped',()=>{
 const f=steady(1,60,8);close(f.fps(),1,.001,'one-Hz display');
 check(f.trace.updates.every(([dt])=>dt===.05),'simulation clamp changed');
 check(f.hud().includes('1920×1080'),'native size missing');check(f.g.fpsSamples.every(ms=>ms===1000),'samples are not wall durations');
});
test('The reproduced software-rendering rate no longer aliases to twenty FPS',()=>{
 const f=steady(1.15,60,20);close(f.fps(),1.2,.001,'low cadence rounding');
 check(f.trace.updates.every(([dt])=>dt===.05),'slow renderer altered simulation step');
 const old=fixture(60,rt.context.__legacyLoop);for(let i=1;i<=5;i++)old.run(i*1000);
 check(old.fps()===20,'historical reproduction no longer exercises the old defect');
});
test('Fast and intermediate frame intervals remain accurately bounded and smoothed',()=>{
 for(const hz of[5,10,15,30,60,120,240]){
  const f=steady(hz);close(f.fps(),hz,hz<10?.051:.501,'cadence '+hz);
  check(f.g.fpsSamples.length>0&&f.g.fpsSamples.length<=60,'unbounded diagnostic samples');
  check(f.g.fpsSamples.every(ms=>Number.isFinite(ms)&&ms>0),'invalid wall duration');
 }
});
test('FPS follows presented frames rather than callbacks rejected by the graphics cap',()=>{
 for(const [callbackHz,cap]of[[60,15],[60,30],[240,60],[240,120]]){
  const f=steady(callbackHz,cap,600);close(f.fps(),cap,.501,'capped presentation '+cap);
  check(f.trace.renders.length<f.trace.schedules,'fixture did not exercise skipped callbacks');
 }
});
test('A slow frame is counted by elapsed time and updates the HUD without modulo phase luck',()=>{
 const f=steady(60,60,90);let t=f.trace.renders.at(-1);f.run(t+=1000);
 close(f.fps(),1,.001,'one-second stall must not average reciprocal FPS');
 for(let i=0;i<90;i++)f.run(t+=1000/60);close(f.fps(),60,.501,'normal cadence recovers');
 const irregular=fixture();for(let i=0;i<12;i++)irregular.run(1000+i*867);
 close(irregular.fps(),1.2,.001,'nonaligned slow timestamps');check(irregular.g.fpsHudAt===1000+11*867,'slow HUD refresh stayed stale');
});
test('Update deltas, cap decisions, render order and RAF scheduling match the frozen loop',()=>{
 const gaps=[0,4,12,17,33,67,500,1,1000,16,17,250,0,33,867,16,16,16];
 for(const cap of[15,30,60,120,240]){
  const run=method=>{const f=fixture(cap,method);let t=1000;for(const gap of gaps)f.run(t+=gap);return f.trace;};
  equal(run(rt.Game.prototype.loop),run(rt.context.__legacyLoop),'loop authority changed at cap '+cap);
 }
});
test('Context-loss and existing frame fault handling retain their original control flow',()=>{
 const run=method=>{
  const f=fixture(60,method);f.run(1000);f.g.contextLost=true;f.run(2000);f.g.contextLost=false;f.run(3000);
  f.g.failUpdate=true;f.run(4000);f.g.failUpdate=false;f.g.failRender=true;f.run(5000);f.g.failRender=false;f.run(6000);return f;
 };
 const actual=run(rt.Game.prototype.loop),expected=run(rt.context.__legacyLoop);equal(actual.trace,expected.trace,'recovery flow changed');
 // Re-run the latest actual frame to restore its own HUD after the baseline run.
 actual.run(7000);check(actual.hud().includes('RECOVERED 2')&&actual.hud().includes('render'),'recovery diagnostics disappeared');
 check(actual.g.fpsSamples.every(ms=>Number.isFinite(ms)&&ms>0),'lost context poisoned diagnostic samples');
});
console.log('FOREST FPS DIAGNOSTIC PASS: '+cases+' production-loop cases / '+checks+' assertions; simulation and render scheduling preserved.');
