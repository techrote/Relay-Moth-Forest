'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {WaterCoverage,WaterField}=require(process.argv[2]||path.resolve(__dirname,'../../surfacefx.js'));
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++;};
let seed=0x27412;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
for(const[w,h]of[[1,1],[7,5],[128,72],[416,234]]){
 const mask=new Uint8Array(w*h);for(let i=0;i<mask.length;i++)mask[i]=rand(7)===0?1:0;
 const coverage=new WaterCoverage(mask,w,h);ok(!Object.values(coverage).includes(mask),'index owns counts, not source mask');
 for(let round=0;round<60;round++){
  const edits=new Map();for(let j=0;j<Math.min(8,mask.length);j++){const i=rand(mask.length);edits.set(i,1-mask[i]);}
  const changes=[...edits];for(const[i,v]of changes)mask[i]=v;coverage.apply(changes);
  const independent=new WaterCoverage(mask,w,h);
  assert.deepEqual(coverage.diagnostics(),independent.diagnostics());checks++;
  assert.deepEqual(coverage.columns,independent.columns);assert.deepEqual(coverage.rows,independent.rows);checks+=2;
 }
}
// An independent linear-filter support test samples actual native pixel centres.
// Inactive texels contribute zero; a wet texel contributes within one texel of
// its centre after the original vertical texture upload flip.
for(const[w,h]of[[5,4],[17,9],[128,72],[416,234]]){
 for(const[nw,nh]of[[7,5],[213,120],[640,360],[997,563],[1920,1080]]){
  for(const [sx,sy]of[[0,0],[w-1,h-1],[Math.floor(w/2),Math.floor(h/2)],[0,h-1]]){
   const mask=new Uint8Array(w*h);mask[sy*w+sx]=1;const c=new WaterCoverage(mask,w,h),r=c.nativeRect(nw,nh),tx=sx,ty=h-1-sy;
   const left=Math.max(0,Math.floor((tx-.5)*nw/w)-1),right=Math.min(nw,Math.ceil((tx+1.5)*nw/w)+1);
   const bottom=Math.max(0,Math.floor((ty-.5)*nh/h)-1),top=Math.min(nh,Math.ceil((ty+1.5)*nh/h)+1);
   for(let y=bottom;y<top;y++)for(let x=left;x<right;x++){
    const fx=(x+.5)*w/nw-.5,fy=(y+.5)*h/nh-.5;
    // CLAMP_TO_EDGE can only extend support at the viewport edge, already
    // represented by the clamped tested region.
    const weight=Math.max(0,1-Math.abs(fx-tx))*Math.max(0,1-Math.abs(fy-ty));
    if(weight>0)ok(x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height,'no wet fragment omitted');
   }
  }
 }
}
function fake(){
 const gl={SCISSOR_TEST:1,DEPTH_TEST:2,STENCIL_TEST:3,TRIANGLES:4,enabled:new Set(),draws:0,lastRect:null,
  isEnabled(k){return this.enabled.has(k)},enable(k){this.enabled.add(k);if(this.failEnable)throw Error('enable fault')},
  disable(k){this.enabled.delete(k)},scissor(...r){this.lastRect=r;if(this.failScissor)throw Error('scissor fault')},
  drawArrays(){this.draws++;if(this.failDraw)throw Error('draw fault')}};
 const w=Object.create(WaterField.prototype);Object.assign(w,{gl,fieldW:8,fieldH:6,mask:new Uint8Array(48),drawCoverage:null,drawCoverageError:'',drawCoverageFullBuilds:0,drawCoveragePatches:0,drawNativeRect:null,measure:(_n,fn)=>fn()});return w;
}
const w=fake();w._updateDrawCoverage();w._drawWater({},640,360);
ok(w.gl.draws===0&&w.lastDrawWork.mode==='empty','empty water handled without legacy draw');
w._drawWater({referenceRendering:true},640,360);ok(w.gl.draws===1,'original reference always draws');
w.mask[3*8+4]=1;w._updateDrawCoverage([[28,1]]);w._drawWater({},640,360);
ok(w.drawCoveragePatches===1&&w.drawCoverageWork.scannedCells===0&&w.drawCoverageWork.changedCells===1,'bounded update touches changed counts, not full mask');
ok(w.lastDrawWork.mode==='bounds'&&w.gl.draws===2&&!w.gl.enabled.has(1),'bounded draw cleans scissor');
const first=w.drawNativeRect;w._drawWater({},640,360);ok(w.drawNativeRect===first,'stable frames reuse native projection');
w._drawWater({},997,563);ok(w.drawNativeRect!==first&&w.drawNativeRect.targetWidth===997,'resize recomputes projection');
for(const flag of ['failEnable','failScissor','failDraw']){
 w.gl[flag]=true;assert.throws(()=>w._drawWater({},640,360),/fault/);ok(!w.gl.enabled.has(1),'failure cleanup '+flag);w.gl[flag]=false;
}
for(const incoming of [1,2,3]){
 w.gl.enabled.add(incoming);const n=w.gl.draws;w._drawWater({},640,360);ok(w.gl.draws===n+1&&w.lastDrawWork.mode==='full'&&w.gl.enabled.has(incoming),'incoming GL state keeps original semantics');w.gl.enabled.delete(incoming);
}
w._drawWater({},0,0);ok(w.lastDrawWork.mode==='full','invalid target uses original');
w.mask[28]=0;w._updateDrawCoverage([[28,0]]);w._drawWater({},640,360);ok(w.lastDrawWork.mode==='empty','last wet texel removal clears bounds');
w._updateDrawCoverage([[28,0]]);ok(w.drawCoverage===null&&w.drawCoverageError,'invalid derived ownership discarded');
w._drawWater({},640,360);ok(w.lastDrawWork.mode==='full','failed optional index uses original water');
w._updateDrawCoverage();ok(w.drawCoverage&&w.drawCoverageError==='','full rebuild repairs optional index');
const old=w.drawCoverage;w.fieldW=4;w.fieldH=3;w.mask=new Uint8Array(12);w.mask[0]=1;w._updateDrawCoverage();
ok(w.drawCoverage!==old&&w.drawCoverage.diagnostics().bytes===28,'quality/source rebuild replaces bounded owned counts');
ok(w.drawCoverageWork.scannedCells===12&&w.drawCoverageWork.changedCells===0,'full index work explicit');
assert.throws(()=>new WaterCoverage(new Uint8Array(1),2,2),/dimensions/);checks++;
console.log('Water bounds production PASS: '+checks+' count/linear-support/state/failure assertions; no raster or cadence claim.');
