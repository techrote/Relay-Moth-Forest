'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||path.resolve(__dirname,'../..'),source=fs.readFileSync(path.join(root,'game.js'),'utf8');
const start=source.indexOf('class GLRenderer'),end=source.indexOf('\nclass ParticleField',start),context={console,Math,Float32Array,Uint8Array,W:640,H:360,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))};
vm.createContext(context);vm.runInContext(source.slice(start,end)+'\nglobalThis.Renderer=GLRenderer;',context);
const calls=[],gl=new Proxy({SCISSOR_TEST:3089,TRIANGLES:4,BLEND:3042,SRC_ALPHA:770,ONE:1,FRAMEBUFFER:36160,useProgram(p){calls.push(['program',p]);},drawArrays(){calls.push(['draw']);},enable(v){calls.push(['enable',v]);},disable(v){calls.push(['disable',v]);},scissor(...v){calls.push(['scissor',...v]);}},{get(t,k){if(k in t)return t[k];if(/^[A-Z_0-9]+$/.test(k))return 1;return()=>{};}});
const renderer=Object.create(context.Renderer.prototype);Object.assign(renderer,{gl,nativeW:1920,nativeH:1080,light:{fbo:{},w:1920,h:1080},lightProg:'reference',lightSaturatedProg:'saturated',guideProg:'guide',objectiveProg:'objective',quadGeometry(){}});
const compiled=[];renderer.program=(v,f)=>{compiled.push([v,f]);return 'saturated';};
renderer.initLightOptimization('vertex','l+=uLightColor[i]*f;');assert.equal(renderer.lightSaturatedProg,'saturated');assert(compiled[0][1].includes('greaterThanEqual'));
renderer.program=()=>{throw Error('injected optimized compile failure');};renderer.initLightOptimization('vertex','l+=uLightColor[i]*f;');assert.equal(renderer.lightSaturatedProg,null);assert.equal(renderer.lightProg,'reference');assert.match(renderer.renderWorkError,/injected optimized compile failure/);
renderer.lightSaturatedProg='saturated';
const light={x:10,y:20,radius:150,intensity:1,color:[.2,.4,.9]},settings={lighting:true,ambient:.68};
function program(lights,opts={}){calls.length=0;renderer.renderLightMap(lights,[],{...settings,...opts});return calls.find(x=>x[0]==='program')[1];}
assert.equal(program([light]),'saturated');
assert.equal(program([light],{referenceRendering:true}),'reference');
for(const change of [{intensity:-1},{color:[-.1,.4,.9]},{x:NaN},{y:Infinity},{radius:Infinity},{intensity:1e40},{color:[.2,NaN,.9]}])assert.equal(program([{...light,...change}]),'reference');
assert.equal(program([light],{emissive:-1}),'reference');assert.equal(program([light],{ambient:NaN}),'reference');
assert.equal(program([{...light,color:[2,3,4]}]),'saturated');
calls.length=0;renderer.drawLocalEffect(320,180,96,true);assert.deepEqual(calls.find(x=>x[0]==='scissor'),['scissor',670,250,580,580]);assert.deepEqual(calls.at(-1),['disable',3089]);
calls.length=0;renderer.referenceRendering=true;renderer.drawLocalEffect(320,180,96,true);assert.deepEqual(calls,[['draw']]);renderer.referenceRendering=false;
calls.length=0;renderer.drawLocalEffect(1000,1000,96,true);assert.equal(calls.length,0);
for(const args of [[NaN,180,96,true],[320,180,NaN,true],[320,180,-1,true],[320,180,96,false]]){calls.length=0;renderer.drawLocalEffect(...args);assert.deepEqual(calls,[['draw']]);}
calls.length=0;const draw=gl.drawArrays;gl.drawArrays=()=>{throw Error('injected draw failure');};assert.throws(()=>renderer.drawLocalEffect(320,180,96,true),/injected/);assert.deepEqual(calls.at(-1),['disable',3089]);gl.drawArrays=draw;
calls.length=0;const scissor=gl.scissor;gl.scissor=()=>{throw Error('injected scissor failure');};assert.throws(()=>renderer.drawLocalEffect(320,180,96,true),/injected scissor/);assert.deepEqual(calls.at(-1),['disable',3089]);gl.scissor=scissor;
calls.length=0;renderer.renderGuideFX({x:320,y:180,time:0,color:[1,.8,.6]});assert(calls.some(x=>x[0]==='scissor'));
calls.length=0;renderer.renderGuideFX({x:320,y:180,time:0,color:[2,.8,.6]});assert(!calls.some(x=>x[0]==='scissor'));
calls.length=0;renderer.renderObjectiveMarker({x:320,y:180,time:0,color:[1,.8,.6],scale:.48,alpha:.44});assert(calls.some(x=>x[0]==='scissor'));
calls.length=0;renderer.renderObjectiveMarker({x:320,y:180,time:0,color:[1,.8,.6],scale:.48,alpha:2});assert(!calls.some(x=>x[0]==='scissor'));
console.log('Production render-work guard, exact bounds, full-reference fallback and failure cleanup PASS');
