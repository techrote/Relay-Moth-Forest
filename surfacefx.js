'use strict';

// Relay Moth Forest v3.999 — reusable raw-WebGL2 surface rendering subsystem.
// This file intentionally knows nothing about Room, StoryState, collision, objectives,
// or save-game progression. It consumes visual descriptors only.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RelaySurfaceFX=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const VERSION='3.999';
  const MAX_RIPPLES=12;
  const MAX_PUSH_FIELDS=4;
  const GRASS_HARD_CAP=4600;

  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function hash32(a,b=0,c=0){let x=(a*374761393+b*668265263+c*2246822519)>>>0;x=(x^(x>>>13))*1274126177>>>0;return (x^(x>>>16))>>>0}
  const h01=(a,b=0,c=0)=>hash32(a,b,c)/4294967295;

  function fieldResolutionForQuality(quality,logicalW=640,logicalH=360){
    const q=clamp(Math.round(Number(quality)||0),0,4);
    if(q<=0)return[0,0];
    const base=q===1?128:q===2?224:q===3?320:416;
    return[base,Math.max(2,Math.round(base*logicalH/logicalW))];
  }

  class RevisionGate{
    constructor(){this.key='';this.rebuilds=0}
    shouldRebuild(signature,quality){const k=`${signature}|q${quality}`;if(k===this.key)return false;this.key=k;this.rebuilds++;return true}
    invalidate(){this.key=''}
  }

  class BoundedSources{
    constructor(cap=MAX_RIPPLES){this.cap=clamp(Math.round(cap)||1,1,MAX_RIPPLES);this.items=[]}
    setCap(cap){this.cap=clamp(Math.round(cap)||1,1,MAX_RIPPLES);if(this.items.length>this.cap)this.items.splice(0,this.items.length-this.cap)}
    add(item){this.items.push(item);if(this.items.length>this.cap)this.items.splice(0,this.items.length-this.cap)}
    update(dt){const live=[];for(const s of this.items){s.age=(s.age||0)+dt;if(s.age<(s.life||1))live.push(s)}this.items=live}
    clear(){this.items.length=0}
  }

  function shoreMaxDistanceForQuality(quality){const q=clamp(Math.round(Number(quality)||0),0,4);return q===1?10:q===2?16:q>=3?22:0}
  function buildShoreDistances(mask,w,h){
    const n=w*h,dist=new Float32Array(n),inf=1e6,diag=1.41421356;for(let i=0;i<n;i++)dist[i]=mask[i]?inf:0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!mask[i])continue;let d=dist[i];if(x>0)d=Math.min(d,dist[i-1]+1);if(y>0)d=Math.min(d,dist[i-w]+1);if(x>0&&y>0)d=Math.min(d,dist[i-w-1]+diag);if(x+1<w&&y>0)d=Math.min(d,dist[i-w+1]+diag);dist[i]=d}
    for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(!mask[i])continue;let d=dist[i];if(x+1<w)d=Math.min(d,dist[i+1]+1);if(y+1<h)d=Math.min(d,dist[i+w]+1);if(x+1<w&&y+1<h)d=Math.min(d,dist[i+w+1]+diag);if(x>0&&y+1<h)d=Math.min(d,dist[i+w-1]+diag);dist[i]=d}return dist}
  function encodeShoreField(mask,dist,w,h,maxDistance=18){const n=w*h,rgba=new Uint8Array(n*4),md=Math.max(1,maxDistance);for(let i=0;i<n;i++){const wet=!!mask[i],d=wet?clamp(dist[i],0,md):0,o=i*4;rgba[o]=wet?255:0;rgba[o+1]=wet?Math.round(d/md*255):0;rgba[o+2]=wet?Math.round(clamp(1-d/md,0,1)*255):0;rgba[o+3]=255}return{rgba,maxDistance:md}}
  function buildShoreField(mask,w,h,maxDistance=18){const dist=buildShoreDistances(mask,w,h),encoded=encodeShoreField(mask,dist,w,h,maxDistance);return{rgba:encoded.rgba,dist,maxDistance:encoded.maxDistance}}
  // Only distances below the integer encoding cap can change an output byte.
  // A changed cell influences at most md pixels in either axis; that output
  // region needs a second md halo to find replacement shores after dry -> wet.
  // Reuse the reference float32 chamfer passes inside each crop so rounding is
  // identical to a full rebuild, including the independently quantized blue byte.
  const shoreRectArea=r=>(r.x1-r.x0)*(r.y1-r.y0),expandShoreRect=(r,k,w,h)=>({x0:Math.max(0,r.x0-k),y0:Math.max(0,r.y0-k),x1:Math.min(w,r.x1+k),y1:Math.min(h,r.y1+k)}),shoreRectsTouch=(a,b)=>a.x0<=b.x1&&b.x0<=a.x1&&a.y0<=b.y1&&b.y0<=a.y1,unionShoreRects=(a,b)=>({x0:Math.min(a.x0,b.x0),y0:Math.min(a.y0,b.y0),x1:Math.max(a.x1,b.x1),y1:Math.max(a.y1,b.y1)});
  function checkShoreDimensions(w,h,md){if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>1e6)throw new RangeError('dimensions');if(!Number.isInteger(md)||md<1||md>22)throw new RangeError('maxDistance: bounded proof requires integer 1..22')}
  function planShoreDirty(indices,w,h,md,options={}){checkShoreDimensions(w,h,md);const{maxRects=8,maxWorkRatio=.65}=options;if(!Number.isInteger(maxRects)||maxRects<1||maxRects>4096||!(maxWorkRatio>=0))throw new RangeError('planner options');const full=reason=>({mode:'full',reason,halo:md,regions:[{output:{x0:0,y0:0,x1:w,y1:h},source:{x0:0,y0:0,x1:w,y1:h}}],distanceCells:w*h,encodedCells:w*h});let rects=[];for(const i of indices){if(!Number.isSafeInteger(i)||i<0||i>=w*h)throw new RangeError('dirty index');const x=i%w,y=Math.floor(i/w);let rr=expandShoreRect({x0:x,y0:y,x1:x+1,y1:y+1},md,w,h);for(let j=0;j<rects.length;){if(shoreRectsTouch(rects[j],rr)){rr=unionShoreRects(rr,rects[j]);rects.splice(j,1);j=0}else j++}rects.push(rr);if(rects.length>maxRects)return full('fragmentation')}rects.sort((a,b)=>a.y0-b.y0||a.x0-b.x0);const regions=rects.map(output=>({output,source:expandShoreRect(output,md,w,h)})),distanceCells=regions.reduce((n,x)=>n+shoreRectArea(x.source),0),encodedCells=rects.reduce((n,x)=>n+shoreRectArea(x),0);if(distanceCells>maxWorkRatio*w*h)return full('source-work-budget');return{mode:indices.length?'bounded':'noop',reason:null,halo:md,regions,distanceCells,encodedCells}}
  function cropShoreMask(mask,w,r){const cw=r.x1-r.x0,ch=r.y1-r.y0,out=new Uint8Array(cw*ch);for(let y=0;y<ch;y++)out.set(mask.subarray((r.y0+y)*w+r.x0,(r.y0+y)*w+r.x1),y*cw);return out}
  function encodeShoreBytes(wet,d,md){d=wet?clamp(d,0,md):0;return[wet?255:0,wet?Math.round(d/md*255):0,wet?Math.round(clamp(1-d/md,0,1)*255):0,255]}
  function recomputeShoreRegions(mask,rgba,w,h,md,plan,measure=(_name,fn)=>fn()){let changedCells=0;const uploads=[];for(const r of plan.regions){const s=r.source,a=r.output,sw=s.x1-s.x0,sh=s.y1-s.y0,local=cropShoreMask(mask,w,s),dist=measure('surface.water.distance',()=>buildShoreDistances(local,sw,sh));const encoded=measure('surface.water.encode',()=>{let dirty=null;for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++){const i=y*w+x,li=(y-s.y0)*sw+x-s.x0,b=encodeShoreBytes(mask[i],dist[li],md),o=i*4;let different=false;for(let k=0;k<4;k++)if(rgba[o+k]!==b[k])different=true;if(different){changedCells++;dirty=dirty?unionShoreRects(dirty,{x0:x,y0:y,x1:x+1,y1:y+1}):{x0:x,y0:y,x1:x+1,y1:y+1};rgba.set(b,o)}}if(!dirty)return null;const aw=dirty.x1-dirty.x0,packed=new Uint8Array(shoreRectArea(dirty)*4);for(let y=dirty.y0;y<dirty.y1;y++)packed.set(rgba.subarray((y*w+dirty.x0)*4,(y*w+dirty.x1)*4),(y-dirty.y0)*aw*4);return{rect:dirty,bytes:packed}});if(encoded)uploads.push(encoded)}return{changedCells,uploads,uploadBytes:uploads.reduce((n,u)=>n+u.bytes.length,0)}}
  function applyBoundedShoreField(mask,rgba,w,h,edits,md,options={}){checkShoreDimensions(w,h,md);if(!(mask instanceof Uint8Array)||mask.length!==w*h||!(rgba instanceof Uint8Array)||rgba.length!==4*w*h)throw new TypeError('cache buffers');if(!Array.isArray(edits)||edits.length>4*w*h)throw new RangeError('edits must be a bounded batch');const final=new Map();for(const e of edits){if(!Array.isArray(e)||e.length!==2||!Number.isSafeInteger(e[0])||e[0]<0||e[0]>=w*h||(e[1]!==0&&e[1]!==1))throw new RangeError('edit [index, 0|1]');final.set(e[0],e[1])}const changes=[...final].filter(([i,v])=>mask[i]!==v).sort((a,b)=>a[0]-b[0]),plan=planShoreDirty(changes.map(e=>e[0]),w,h,md,options);for(const[i,v]of changes)mask[i]=v;if(plan.mode==='full'){const fresh=buildShoreField(mask,w,h,md);let changedCells=0;for(let i=0;i<w*h;i++){let different=false;for(let k=0;k<4;k++)if(rgba[i*4+k]!==fresh.rgba[i*4+k])different=true;if(different)changedCells++}rgba.set(fresh.rgba);return{...plan,changedMaskCells:changes.length,changedCells,uploads:[{rect:plan.regions[0].output,bytes:fresh.rgba}],uploadBytes:4*w*h}}return{...plan,changedMaskCells:changes.length,...recomputeShoreRegions(mask,rgba,w,h,md,plan)}}
  function mergeShoreRects(rects,maxRects=16){const out=[];for(const input of rects){let rr={...input};for(let j=0;j<out.length;){if(shoreRectsTouch(out[j],rr)){rr=unionShoreRects(rr,out[j]);out.splice(j,1);j=0}else j++}out.push(rr);if(out.length>maxRects)return null}out.sort((a,b)=>a.y0-b.y0||a.x0-b.x0);return out}
  function logicalRectsToFieldRects(rects,w,h,logicalW,logicalH,options={}){if(!Array.isArray(rects)||!Number.isFinite(logicalW)||!Number.isFinite(logicalH)||logicalW<=0||logicalH<=0)return null;const pad=Math.max(0,Math.floor(options.pad??1)),raw=[];for(const q of rects){if(!q||![q.x0,q.y0,q.x1,q.y1].every(Number.isFinite)||q.x1<q.x0||q.y1<q.y0)return null;const x0=Math.max(0,Math.floor(q.x0*w/logicalW)-pad),y0=Math.max(0,Math.floor(q.y0*h/logicalH)-pad),x1=Math.min(w,Math.ceil(q.x1*w/logicalW)+pad),y1=Math.min(h,Math.ceil(q.y1*h/logicalH)+pad);if(x1>x0&&y1>y0)raw.push({x0,y0,x1,y1})}return mergeShoreRects(raw,options.maxRects??16)}


  function generateGrassInstances(descriptor,quality=1,density=1,logicalW=640,logicalH=360){
    const q=clamp(Math.round(Number(quality)||0),0,4),d=clamp(Number(density)||0,0,4.0);
    if(q<=0||d<=0||!descriptor?.clumps?.length)return{data:new Float32Array(0),count:0,candidates:0,culled:0,cap:0};
    const caps=[0,480,1500,3000,GRASS_HARD_CAP],cap=caps[q],out=[],clumps=descriptor.clumps||[];let candidates=0,culled=0;
    outer: for(let ci=0;ci<clumps.length;ci++){
      const c=clumps[ci],radius=clamp(Number(c.radius)||16,6,36),seed=(Number(c.seed)||hash32(ci,17,995))>>>0;
      const localDensity=clamp(Number(c.density??1),.35,2.4),count=Math.max(16,Math.round((44+radius*3.1)*d*localDensity*(q===1?1.1:q===2?1.6:q===3?2.05:2.45)));
      for(let i=0;i<count;i++){
        candidates++;
        const a=h01(seed,i,1)*Math.PI*2,r=Math.sqrt(h01(seed,i,2))*radius;
        const x=Number(c.x)+Math.cos(a)*r,y=Number(c.y)+Math.sin(a)*r*.78;
        if(x<3||x>logicalW-3||y<3||y>Math.min(logicalH,Number(descriptor.playHeight??logicalH))-3){culled++;continue}
        const height=(13.2+h01(seed,i,3)*(q===1?9.2:q===2?13.8:q===3?18.5:22.0))*1.24,width=(2.10+h01(seed,i,4)*(q===1?1.4:q===2?2.0:q===3?2.5:3.0))*1.10;
        const phase=h01(seed,i,5)*Math.PI*2,tint=h01(seed,i,6),sway=.65+h01(seed,i,7)*.72;
        out.push(x,y,height,width,phase,tint,sway,0);
        if(out.length/8>=cap)break outer;
      }
    }
    return{data:new Float32Array(out),count:out.length/8,candidates,culled,cap};
  }

  function compileShader(gl,type,source,label){
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s)||'unknown shader compile error';gl.deleteShader?.(s);throw new Error(`${label}: ${msg}`)}
    return s;
  }
  function makeProgram(gl,vs,fs,label){
    const p=gl.createProgram();let v=null,f=null;
    try{v=compileShader(gl,gl.VERTEX_SHADER,vs,`${label} vertex`);f=compileShader(gl,gl.FRAGMENT_SHADER,fs,`${label} fragment`);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(`${label} link: ${gl.getProgramInfoLog(p)||'unknown program link error'}`);return p}
    catch(e){gl.deleteProgram?.(p);throw e}finally{if(v)gl.deleteShader?.(v);if(f)gl.deleteShader?.(f)}
  }
  function uniform(gl,p,name){return gl.getUniformLocation(p,name)}


  // Bounded derived draw geometry. Counts describe the current CPU shore mask;
  // they retain no source canvas, room or texture. Uploads keep their original
  // UNPACK_FLIP_Y_WEBGL contract. A failed optional index uses the original quad.
  class WaterCoverage{
    constructor(mask,w,h){
      if(!(mask instanceof Uint8Array)||!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h!==mask.length||w*h>1048576)throw new RangeError('water coverage dimensions');
      this.width=w;this.height=h;this.columns=new Uint32Array(w);this.rows=new Uint32Array(h);this.wet=0;this.bounds=null;
      for(let i=0;i<mask.length;i++)if(mask[i]){this.columns[i%w]++;this.rows[Math.floor(i/w)]++;this.wet++;}
      this.refreshBounds();
    }
    refreshBounds(){
      if(!this.wet){this.bounds=null;return;}
      let x0=0,y0=0,x1=this.width-1,y1=this.height-1;
      while(x0<=x1&&!this.columns[x0])x0++;while(x1>=x0&&!this.columns[x1])x1--;
      while(y0<=y1&&!this.rows[y0])y0++;while(y1>=y0&&!this.rows[y1])y1--;
      if(x0>x1||y0>y1)throw new Error('water coverage ownership');
      this.bounds={x0,y0,x1,y1};
    }
    apply(changes){
      if(!Array.isArray(changes)||changes.length>this.width*this.height)throw new RangeError('water coverage changes');
      for(const change of changes){const[i,value]=change;if(!Number.isSafeInteger(i)||i<0||i>=this.width*this.height||(value!==0&&value!==1))throw new RangeError('water coverage edit');
        const x=i%this.width,y=Math.floor(i/this.width),delta=value?1:-1;
        if(this.columns[x]+delta<0||this.rows[y]+delta<0||this.wet+delta<0||this.columns[x]+delta>this.height||this.rows[y]+delta>this.width||this.wet+delta>this.width*this.height)throw new Error('water coverage count');
        this.columns[x]+=delta;this.rows[y]+=delta;this.wet+=delta;
      }
      this.refreshBounds();
    }
    nativeRect(width,height){
      if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>8294400)return null;
      if(!this.wet)return{x:0,y:0,width:0,height:0,pixels:0};
      const b=this.bounds,w=this.width,h=this.height;
      // Linear texture filtering can sample half a texel beyond a wet centre.
      // A whole extra texel and two native pixels conservatively cover that
      // support and projection rounding. Native Y follows the existing upload.
      const x0=Math.max(0,Math.floor((b.x0-1)*width/w)-2),x1=Math.min(width,Math.ceil((b.x1+2)*width/w)+2);
      const y0=Math.max(0,Math.floor((h-2-b.y1)*height/h)-2),y1=Math.min(height,Math.ceil((h+1-b.y0)*height/h)+2);
      return{x:x0,y:y0,width:x1-x0,height:y1-y0,pixels:(x1-x0)*(y1-y0)};
    }
    diagnostics(){return{field:[this.width,this.height],wetTexels:this.wet,bytes:this.columns.byteLength+this.rows.byteLength,bounds:this.bounds?{...this.bounds}:null};}
  }

  class WaterField{
    constructor(gl,opts={}){
      this.gl=gl;this.logicalW=opts.logicalWidth||640;this.logicalH=opts.logicalHeight||360;this.measure=typeof opts.measure==='function'?opts.measure:(_name,fn)=>fn();this.ready=false;this.error='';this.sourceCanvas=null;this.signature='';this.quality=2;this.fieldQuality=0;this.fieldW=0;this.fieldH=0;this.fieldCanvas=null;this.fieldContext=null;this.mask=null;this.rgba=null;this.gate=new RevisionGate();this.sources=new BoundedSources(MAX_RIPPLES);this.rebuilds=0;this.boundedUpdates=0;this.noopUpdates=0;this.fallbacks=0;this.uploadBytes=0;this.lastUploadBytes=0;this.totalUploadBytes=0;this.lastUpdate=null;this.drawCoverage=null;this.drawCoverageError='';this.drawCoverageFullBuilds=0;this.drawCoveragePatches=0;this.drawCoverageWork=null;this.drawNativeRect=null;this.lastDrawWork=null;
      this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,0,1,-1,1,0,-1,1,0,1,-1,1,0,1,1,-1,1,0,1,1,1,1]),gl.STATIC_DRAW);
      this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
      const vs=`#version 300 es
        in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0.0,1.0);}`;
      const fs=`#version 300 es
        precision highp float;const int MAX_RIPPLES=${MAX_RIPPLES};uniform sampler2D uField;uniform sampler2D uScene;uniform vec2 uLogicalSize;uniform float uTime;uniform float uStrength;uniform float uWaveScale;uniform float uWaveSpeed;uniform float uFoamStrength;uniform float uRippleStrength;uniform float uNormalStrength;uniform float uDetailStrength;uniform float uHighlightStrength;uniform float uEdgeStrength;uniform float uRefractionStrength;uniform int uQuality;uniform int uRippleCount;uniform vec2 uRipplePos[MAX_RIPPLES];uniform float uRippleAge[MAX_RIPPLES];uniform float uRippleRadius[MAX_RIPPLES];uniform float uRippleAmp[MAX_RIPPLES];uniform float uRippleFoam[MAX_RIPPLES];uniform vec3 uBaseColor;uniform vec3 uFoamColor;uniform vec3 uHighlightColor;in vec2 vUV;out vec4 o;
        const float G=9.81;
        void wave(in vec2 p,in vec2 dir,in float k0,in float amp,in float phase,in float sharp,inout float h,inout vec2 grad,inout float crest){float k=k0*max(.35,uWaveScale);float w=sqrt(G*k);float th=dot(p,dir)*k+uTime*uWaveSpeed*w+phase;float sn=sin(th),cs=cos(th),sn2=sin(th*2.0+phase*.31),cs2=cos(th*2.0+phase*.31);h+=amp*(sn+sharp*.12*sn2);float dh=amp*k*(cs+sharp*.24*cs2);grad+=dir*dh;crest+=amp*pow(max(0.0,.5+.5*sn),10.0);}
        void ripple(in vec2 p,inout float h,inout vec2 grad,inout float foam){for(int i=0;i<MAX_RIPPLES;i++){if(i>=uRippleCount)break;vec2 qv=p-uRipplePos[i];float d=max(length(qv),.001),rr=max(6.0,uRippleRadius[i]),q=d/rr,a=clamp(uRippleAge[i],0.0,1.0),alive=(1.0-a)*(1.0-a),env=exp(-q*2.25)*alive,ph=q*18.0-a*22.0,sa=sin(ph),ca=cos(ph),amp=uRippleAmp[i]*uRippleStrength;h+=sa*env*amp;float dh=(ca*18.0-sa*2.25)*env*amp/rr;grad+=qv/d*dh;float front=rr*(.12+.88*a);foam+=exp(-abs(d-front)/max(2.0,rr*.05))*(1.0-a)*uRippleFoam[i];}}
        void spectrum(in vec2 p,out float h,out vec2 grad,out float crest,out float rfoam){h=0.0;grad=vec2(0);crest=0.0;rfoam=0.0;
          wave(p,normalize(vec2(.96,.28)),.020,.58,.3,.48,h,grad,crest);wave(p,normalize(vec2(.82,.57)),.029,.43,2.1,.42,h,grad,crest);wave(p,normalize(vec2(.99,-.11)),.041,.31,4.4,.38,h,grad,crest);wave(p,normalize(vec2(.63,.78)),.061,.23,1.3,.32,h,grad,crest);
          if(uQuality>=2){wave(p,normalize(vec2(.91,.42)),.086,.17,5.2,.28,h,grad,crest);wave(p,normalize(vec2(-.18,.98)),.118,.13,3.5,.24,h,grad,crest);wave(p,normalize(vec2(.75,-.66)),.162,.09,.8,.20,h,grad,crest);}
          if(uQuality>=3){wave(p,normalize(vec2(.98,.18)),.224,.062,2.8,.15,h,grad,crest);wave(p,normalize(vec2(.31,.95)),.308,.045,4.9,.12,h,grad,crest);wave(p,normalize(vec2(-.52,.85)),.410,.032,1.7,.10,h,grad,crest);}
          if(uQuality>=4){wave(p,normalize(vec2(.87,-.49)),.515,.024,3.3,.09,h,grad,crest);wave(p,normalize(vec2(-.09,.99)),.660,.018,5.4,.08,h,grad,crest);}
          ripple(p,h,grad,rfoam);}
        void main(){vec4 fld=texture(uField,vUV);float mask=fld.r;if(mask<.015){o=vec4(0);return;}vec2 p=vec2(vUV.x*uLogicalSize.x,(1.0-vUV.y)*uLogicalSize.y);float h,crest,rfoam;vec2 grad;spectrum(p,h,grad,crest,rfoam);grad*=uNormalStrength*(1.0+.16*uDetailStrength);vec3 n=normalize(vec3(-grad.x,-grad.y,1.34));vec3 L=normalize(vec3(-.38,-.52,.77));vec3 V=vec3(0,0,1);float ndl=max(dot(n,L),0.0),diff=.38+.62*ndl,fres=pow(1.0-max(n.z,0.0),3.0),spec=pow(max(dot(reflect(-L,n),V),0.0),42.0);float shore=1.0-smoothstep(.02,.23,fld.g),edgeGlow=pow(shore,1.45)*uEdgeStrength;float slope=clamp(length(grad)*3.0,0.0,1.0),micro=pow(clamp(slope*.76+crest*.16,0.0,1.0),2.2);float foam=clamp((shore*(.30+.24*micro)+rfoam)*uFoamStrength,0.0,1.15);vec2 refractUV=vUV+vec2(grad.x,-grad.y)*(0.0014+0.0011*uStrength)*uRefractionStrength;vec3 under=texture(uScene,clamp(refractUV,vec2(0),vec2(1))).rgb;vec3 water=uBaseColor*(.34+.42*diff);vec3 col=mix(under,under*(.74+.16*diff)+water,.40+.12*uStrength);col+=uHighlightColor*(spec*.72*uHighlightStrength+fres*.18*uHighlightStrength+micro*.055*uDetailStrength);col+=uFoamColor*foam*.62+uHighlightColor*edgeGlow*.075;float a=mask*(.38+.13*uStrength+.055*fres+.09*foam);o=vec4(max(col,0.0),clamp(a,0.0,.72));}`;
      this.program=makeProgram(gl,vs,fs,'SurfaceFX WaterField');this.ready=true;
    }
    _ensureFieldCanvas(w,h){if(!this.fieldCanvas){if(typeof OffscreenCanvas!=='undefined')this.fieldCanvas=new OffscreenCanvas(w,h);else{this.fieldCanvas=document.createElement('canvas');this.fieldCanvas.width=w;this.fieldCanvas.height=h}}if(this.fieldCanvas.width!==w||this.fieldCanvas.height!==h){this.fieldCanvas.width=w;this.fieldCanvas.height=h;this.fieldContext=null}if(!this.fieldContext)this.fieldContext=this.fieldCanvas.getContext('2d',{willReadFrequently:true});this.fieldContext.imageSmoothingEnabled=false;return this.fieldContext}
    _summary(mode,reason,extra={}){const out={mode,reason:reason||null,quality:this.quality,field:[this.fieldW,this.fieldH],maxDistance:shoreMaxDistanceForQuality(this.quality),uploadBytes:0,uploadCalls:0,...extra};this.lastUpdate=out;this.lastUploadBytes=out.uploadBytes;return out}
    setSource(canvas,signature='water',quality=this.quality,delta=null){
      if(!canvas)return this._summary('noop','no-source');
      const previousSource=this.sourceCanvas,sourceChanged=!!(previousSource&&previousSource!==canvas),nextSignature=String(signature),q=clamp(Math.round(Number(quality)||0),0,4);this.sourceCanvas=canvas;this.quality=q;
      if(q<=0){this.fieldQuality=0;this.signature=nextSignature;return this._summary('disabled','quality-zero')}
      const dims=fieldResolutionForQuality(q,this.logicalW,this.logicalH),w=dims[0],h=dims[1],baseline=!!(this.mask&&this.rgba&&this.fieldW===w&&this.fieldH===h&&this.fieldQuality===q);
      if(!baseline||sourceChanged)return this.rebuild(nextSignature,!baseline?'baseline-missing':'source-changed');
      if(nextSignature===this.signature){if(delta&&delta.logicalRects&&delta.logicalRects.length)return this.rebuild(nextSignature,'revision-unchanged-with-delta');this.noopUpdates++;return this._summary('noop','revision-unchanged',{changedMaskCells:0,uploadBytes:0,uploadCalls:0})}
      if(!delta||String(delta.fromRevision??'')!==this.signature||String(delta.toRevision??'')!==nextSignature)return this.rebuild(nextSignature,'revision-base-mismatch');
      if(canvas.width!==this.logicalW||canvas.height!==this.logicalH)return this.rebuild(nextSignature,'logical-source-size');
      const acquireRects=this.measure('surface.water.plan',()=>logicalRectsToFieldRects(delta.logicalRects,w,h,this.logicalW,this.logicalH,{pad:1,maxRects:16}));
      if(!acquireRects)return this.rebuild(nextSignature,'acquisition-fragmentation');
      if(!acquireRects.length){this.signature=nextSignature;this.gate.key=nextSignature+'|q'+q;this.noopUpdates++;return this._summary('noop','no-logical-change',{logicalChangedCells:Number(delta.logicalChangedCells)||0,changedMaskCells:0,acquireRects:0,acquirePixels:0,uploadBytes:0,uploadCalls:0})}
      const ctx=this._ensureFieldCanvas(w,h);this.measure('surface.water.acquire.downsample',()=>{for(const rr of acquireRects){ctx.save();ctx.beginPath();ctx.rect(rr.x0,rr.y0,rr.x1-rr.x0,rr.y1-rr.y0);ctx.clip();ctx.clearRect(rr.x0,rr.y0,rr.x1-rr.x0,rr.y1-rr.y0);ctx.drawImage(canvas,0,0,w,h);ctx.restore()}});
      const final=new Map();this.measure('surface.water.acquire.read-mask',()=>{for(const rr of acquireRects){const rw=rr.x1-rr.x0,rh=rr.y1-rr.y0,data=ctx.getImageData(rr.x0,rr.y0,rw,rh).data;for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){const o=(y*rw+x)*4,i=(rr.y0+y)*w+rr.x0+x,v=(data[o+3]>20&&data[o]>20)?1:0;if(this.mask[i]!==v)final.set(i,v)}}});
      const changes=[...final].sort((x,y)=>x[0]-y[0]);if(!changes.length){this.signature=nextSignature;this.gate.key=nextSignature+'|q'+q;this.noopUpdates++;return this._summary('noop','field-mask-unchanged',{logicalChangedCells:Number(delta.logicalChangedCells)||0,changedMaskCells:0,acquireRects:acquireRects.length,acquirePixels:acquireRects.reduce((n,rr)=>n+shoreRectArea(rr),0),uploadBytes:0,uploadCalls:0})}
      const md=shoreMaxDistanceForQuality(q),plan=this.measure('surface.water.plan',()=>planShoreDirty(changes.map(e=>e[0]),w,h,md,{maxRects:8,maxWorkRatio:.65}));if(plan.mode==='full'){this.fallbacks++;return this.rebuild(nextSignature,'bounded-fallback:'+plan.reason)}
      for(const[i,v]of changes)this.mask[i]=v;const recomputed=recomputeShoreRegions(this.mask,this.rgba,w,h,md,plan,this.measure),gl=this.gl;
      try{this.measure('surface.water.upload',()=>{gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);try{for(const u of recomputed.uploads){const rr=u.rect;gl.texSubImage2D(gl.TEXTURE_2D,0,rr.x0,h-rr.y1,rr.x1-rr.x0,rr.y1-rr.y0,gl.RGBA,gl.UNSIGNED_BYTE,u.bytes)}}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}})}catch(e){this.fallbacks++;return this.rebuild(nextSignature,'subimage-upload-failure')}
      this.signature=nextSignature;this.fieldQuality=q;this.gate.key=nextSignature+'|q'+q;this.boundedUpdates++;this.lastUploadBytes=recomputed.uploadBytes;this.totalUploadBytes+=recomputed.uploadBytes;this._updateDrawCoverage(changes);return this._summary('bounded',null,{logicalChangedCells:Number(delta.logicalChangedCells)||0,changedMaskCells:changes.length,changedCells:recomputed.changedCells,regions:plan.regions.length,acquireRects:acquireRects.length,acquirePixels:acquireRects.reduce((n,rr)=>n+shoreRectArea(rr),0),distanceCells:plan.distanceCells,scanVisits:plan.distanceCells*2,encodedCells:plan.encodedCells,uploadBytes:recomputed.uploadBytes,uploadCalls:recomputed.uploads.length})
    }
    setQuality(quality){const q=clamp(Math.round(Number(quality)||0),0,4);if(q===this.quality)return this.lastUpdate;this.quality=q;if(!this.sourceCanvas||q<=0){if(q<=0)this.fieldQuality=0;return this._summary(q<=0?'disabled':'noop',q<=0?'quality-zero':'no-source')}return this.rebuild(this.signature,'quality-change')}
    rebuild(nextSignature=this.signature,reason='full'){if(!this.sourceCanvas||this.quality<=0)return this._summary('noop','no-source-or-quality');const dims=fieldResolutionForQuality(this.quality,this.logicalW,this.logicalH),w=dims[0],h=dims[1];if(!w||!h)return this._summary('noop','empty-field');const ctx=this._ensureFieldCanvas(w,h);this.measure('surface.water.acquire.downsample',()=>{ctx.clearRect(0,0,w,h);ctx.drawImage(this.sourceCanvas,0,0,w,h)});const mask=this.measure('surface.water.acquire.read-mask',()=>{const data=ctx.getImageData(0,0,w,h).data,out=new Uint8Array(w*h);for(let i=0;i<out.length;i++)out[i]=(data[i*4+3]>20&&data[i*4]>20)?1:0;return out}),md=shoreMaxDistanceForQuality(this.quality),dist=this.measure('surface.water.distance',()=>buildShoreDistances(mask,w,h)),encoded=this.measure('surface.water.encode',()=>encodeShoreField(mask,dist,w,h,md)),gl=this.gl;this.measure('surface.water.upload',()=>{gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,encoded.rgba)}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)}});this.mask=mask;this.rgba=encoded.rgba;this.signature=String(nextSignature);this.fieldW=w;this.fieldH=h;this.fieldQuality=this.quality;this.rebuilds++;this.gate.shouldRebuild(this.signature,this.quality);this.uploadBytes=encoded.rgba.byteLength;this.lastUploadBytes=encoded.rgba.byteLength;this.totalUploadBytes+=encoded.rgba.byteLength;this._updateDrawCoverage();return this._summary('full',reason,{logicalChangedCells:null,changedMaskCells:null,regions:1,acquireRects:1,acquirePixels:w*h,distanceCells:w*h,scanVisits:w*h*2,encodedCells:w*h,uploadBytes:encoded.rgba.byteLength,uploadCalls:1})}
    addRipple(x,y,opts={}){this.sources.add({x:Number(x)||0,y:Number(y)||0,age:0,life:clamp(Number(opts.life)||1.15,.2,4),radius:clamp(Number(opts.radius)||72,8,220),amplitude:clamp(Number(opts.amplitude)||.72,0,2.5),foam:clamp(Number(opts.foam??.55),0,2)})}
    update(dt,settings={}){this.sources.setCap(settings.waterRippleBudget??MAX_RIPPLES);this.sources.update(dt);this.setQuality(settings.waterQuality??2)}
    _quadBindings(){const gl=this.gl,p=this.program;gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);const a=gl.getAttribLocation(p,'aPos'),u=gl.getAttribLocation(p,'aUV');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,16,0);gl.enableVertexAttribArray(u);gl.vertexAttribPointer(u,2,gl.FLOAT,false,16,8)}
    _updateDrawCoverage(changes=null){
      const patch=!!(changes&&this.drawCoverage&&this.drawCoverage.width===this.fieldW&&this.drawCoverage.height===this.fieldH),scannedCells=patch?0:this.fieldW*this.fieldH,changedCells=changes?.length||0;
      try{
        this.measure('surface.water.draw-bounds',()=>{
          if(patch){this.drawCoverage.apply(changes);this.drawCoveragePatches++;}
          else{this.drawCoverage=null;this.drawCoverage=new WaterCoverage(this.mask,this.fieldW,this.fieldH);this.drawCoverageFullBuilds++;}
        });this.drawCoverageError='';
      }catch(error){this.drawCoverage=null;this.drawCoverageError=String(error?.message||error).slice(0,160);}
      this.drawNativeRect=null;this.drawCoverageWork={scannedCells,changedCells,boundsCells:this.drawCoverage?this.fieldW+this.fieldH:0};
    }
    _drawWater(settings,width,height){
      const gl=this.gl,coverage=this.drawCoverage,full=()=>{this.lastDrawWork={mode:'full',drawCalls:1,pixels:Number.isSafeInteger(width)&&Number.isSafeInteger(height)?width*height:null};gl.drawArrays(gl.TRIANGLES,0,6);};
      if(settings.referenceRendering||!coverage||coverage.width!==this.fieldW||coverage.height!==this.fieldH||typeof gl.isEnabled!=='function'||gl.isEnabled(gl.DEPTH_TEST)||gl.isEnabled(gl.STENCIL_TEST)||gl.isEnabled(gl.SCISSOR_TEST)){full();return;}
      if(!this.drawNativeRect||this.drawNativeRect.targetWidth!==width||this.drawNativeRect.targetHeight!==height){
        const rect=coverage.nativeRect(width,height);this.drawNativeRect=rect?{...rect,targetWidth:width,targetHeight:height}:null;
      }
      const rect=this.drawNativeRect;if(!rect){full();return;}
      if(!rect.pixels){this.lastDrawWork={mode:'empty',drawCalls:0,pixels:0};return;}
      if(rect.pixels===width*height){full();return;}
      this.lastDrawWork={mode:'bounds',drawCalls:1,pixels:rect.pixels};
      try{gl.enable(gl.SCISSOR_TEST);gl.scissor(rect.x,rect.y,rect.width,rect.height);gl.drawArrays(gl.TRIANGLES,0,6);}
      finally{gl.disable(gl.SCISSOR_TEST);}
    }
    render(settings,material,time,sceneTex=null,targetWidth=0,targetHeight=0){if(!this.ready||!this.sourceCanvas||this.quality<=0)return false;const gl=this.gl,p=this.program;gl.bindVertexArray(null);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(p);this._quadBindings();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.uniform1i(uniform(gl,p,'uField'),0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sceneTex);gl.uniform1i(uniform(gl,p,'uScene'),1);gl.uniform2f(uniform(gl,p,'uLogicalSize'),this.logicalW,this.logicalH);gl.uniform1f(uniform(gl,p,'uTime'),Number(time)||0);gl.uniform1f(uniform(gl,p,'uStrength'),settings.waterStrength??1.10);gl.uniform1f(uniform(gl,p,'uWaveScale'),settings.waterWaveScale??1);gl.uniform1f(uniform(gl,p,'uWaveSpeed'),settings.waterWaveSpeed??1);gl.uniform1f(uniform(gl,p,'uFoamStrength'),settings.shoreFoamStrength??1.05);gl.uniform1f(uniform(gl,p,'uRippleStrength'),settings.waterRippleStrength??1.0);gl.uniform1f(uniform(gl,p,'uNormalStrength'),settings.waterNormalStrength??1.52);gl.uniform1f(uniform(gl,p,'uDetailStrength'),settings.waterDetailStrength??1.34);gl.uniform1f(uniform(gl,p,'uHighlightStrength'),settings.waterHighlightStrength??1.60);gl.uniform1f(uniform(gl,p,'uEdgeStrength'),settings.waterEdgeStrength??1.42);gl.uniform1f(uniform(gl,p,'uRefractionStrength'),settings.waterRefractionStrength??1.18);gl.uniform1i(uniform(gl,p,'uQuality'),this.quality);
      const pos=new Float32Array(MAX_RIPPLES*2),age=new Float32Array(MAX_RIPPLES),rad=new Float32Array(MAX_RIPPLES),amp=new Float32Array(MAX_RIPPLES),foam=new Float32Array(MAX_RIPPLES),items=this.sources.items.slice(-MAX_RIPPLES);for(let i=0;i<items.length;i++){const s=items[i];pos[i*2]=s.x;pos[i*2+1]=s.y;age[i]=clamp(s.age/s.life,0,1);rad[i]=s.radius;amp[i]=s.amplitude;foam[i]=s.foam}gl.uniform1i(uniform(gl,p,'uRippleCount'),items.length);gl.uniform2fv(uniform(gl,p,'uRipplePos[0]'),pos);gl.uniform1fv(uniform(gl,p,'uRippleAge[0]'),age);gl.uniform1fv(uniform(gl,p,'uRippleRadius[0]'),rad);gl.uniform1fv(uniform(gl,p,'uRippleAmp[0]'),amp);gl.uniform1fv(uniform(gl,p,'uRippleFoam[0]'),foam);const b=material.base||[.2,.5,.8],f=material.foam||b,h=material.highlight||f;gl.uniform3f(uniform(gl,p,'uBaseColor'),b[0],b[1],b[2]);gl.uniform3f(uniform(gl,p,'uFoamColor'),f[0],f[1],f[2]);gl.uniform3f(uniform(gl,p,'uHighlightColor'),h[0],h[1],h[2]);this._drawWater(settings,targetWidth,targetHeight);return true}
    diagnostics(){return{ready:this.ready,error:this.error,quality:this.quality,field:[this.fieldW,this.fieldH],fieldBytes:this.uploadBytes,rebuilds:this.rebuilds,boundedUpdates:this.boundedUpdates,noopUpdates:this.noopUpdates,fallbacks:this.fallbacks,lastUploadBytes:this.lastUploadBytes,totalUploadBytes:this.totalUploadBytes,lastUpdate:this.lastUpdate,gateRebuilds:this.gate.rebuilds,ripples:this.sources.items.length,rippleCap:this.sources.cap,drawCoverage:this.drawCoverage?.diagnostics()||null,drawCoverageError:this.drawCoverageError,drawCoverageFullBuilds:this.drawCoverageFullBuilds,drawCoveragePatches:this.drawCoveragePatches,drawCoverageWork:this.drawCoverageWork,lastDrawWork:this.lastDrawWork}}
  }

  class GrassField{
    constructor(gl,opts={}){
      this.gl=gl;this.logicalW=opts.logicalWidth||640;this.logicalH=opts.logicalHeight||360;this.ready=false;this.error='';this.descriptor=null;this.signature='';this.lastBuildKey='';this.instanceCount=0;this.candidates=0;this.culled=0;this.capacity=0;this.rebuilds=0;this.uploadBytes=0;
      this.vertex=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.vertex);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,0,0,.5,0,0,-.28,1,1,-.28,1,1,.5,0,0,.28,1,1]),gl.STATIC_DRAW);this.instances=gl.createBuffer();
      const vs=`#version 300 es
        precision highp float;const int MAX_PUSH=${MAX_PUSH_FIELDS};in vec3 aBlade;in vec4 aInstance;in vec4 aMeta;uniform vec2 uLogicalSize;uniform float uTime;uniform float uWindStrength;uniform float uWindSpeed;uniform float uPushStrength;uniform int uPushCount;uniform vec2 uPushPos[MAX_PUSH];uniform float uPushRadius[MAX_PUSH];out float vT;out float vTint;void main(){float t=aBlade.z;vec2 base=aInstance.xy;float height=aInstance.z,width=aInstance.w,phase=aMeta.x,tint=aMeta.y,sway=aMeta.z;float coherentWind=sin(base.x*.013+base.y*.009+uTime*uWindSpeed*.82+phase)+.55*sin(base.x*.006-base.y*.011+uTime*uWindSpeed*.47+1.7+phase*.7);vec2 bend=vec2(coherentWind,coherentWind*.16)*uWindStrength*sway*1.625;vec2 push=vec2(0);for(int i=0;i<MAX_PUSH;i++){if(i>=uPushCount)break;vec2 d=base-uPushPos[i];float dist=max(length(d),.001),q=clamp(1.0-dist/max(1.0,uPushRadius[i]),0.0,1.0);push+=d/dist*q*q*uPushStrength*3.6;}vec2 p=base+vec2(aBlade.x*width,-t*height)+(bend+push)*pow(t,1.35);vec2 clip=vec2(p.x/uLogicalSize.x*2.0-1.0,1.0-p.y/uLogicalSize.y*2.0);gl_Position=vec4(clip,0,1);vT=t;vTint=tint;}`;
      const fs=`#version 300 es
        precision highp float;uniform vec3 uBaseColor;uniform vec3 uTipColor;uniform vec3 uHighlightColor;in float vT;in float vTint;out vec4 o;void main(){vec3 c=mix(uBaseColor,uTipColor,smoothstep(0.0,1.0,vT));c=mix(c,uHighlightColor,.32+.34*vTint*pow(vT,1.35));float a=(1.04+.24*vTint)*smoothstep(0.0,.10,vT+0.24);o=vec4(c,a);}`;
      this.program=makeProgram(gl,vs,fs,'SurfaceFX GrassField');this.vao=gl.createVertexArray();this.ready=true;
    }
    setDescriptor(descriptor,settings={}){this.descriptor=descriptor||{signature:'none',clumps:[]};this.signature=String(this.descriptor.signature||'grass');this.rebuild(settings)}
    rebuild(settings={}){if(!this.descriptor)return;const q=clamp(Math.round(Number(settings.grassQuality)||0),0,4),density=clamp(Number(settings.grassDensity??.7),0,4.0),key=`${this.signature}|q${q}|d${density.toFixed(3)}`;if(key===this.lastBuildKey)return;this.lastBuildKey=key;const built=generateGrassInstances(this.descriptor,q,density,this.logicalW,this.logicalH),gl=this.gl;this.instanceCount=built.count;this.candidates=built.candidates;this.culled=built.culled;this.capacity=built.cap;gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);gl.bufferData(gl.ARRAY_BUFFER,built.data,gl.STATIC_DRAW);this.uploadBytes=built.data.byteLength;this.rebuilds++}
    render(settings,material,time,pushFields=[]){if(!this.ready||!settings.grassFX||!settings.surfaceFX)return false;this.rebuild(settings);if(!this.instanceCount)return false;const gl=this.gl,p=this.program;gl.bindVertexArray(this.vao);try{gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.vertex);const a=gl.getAttribLocation(p,'aBlade');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,12,0);gl.vertexAttribDivisor(a,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);const ai=gl.getAttribLocation(p,'aInstance'),am=gl.getAttribLocation(p,'aMeta');gl.enableVertexAttribArray(ai);gl.vertexAttribPointer(ai,4,gl.FLOAT,false,32,0);gl.vertexAttribDivisor(ai,1);gl.enableVertexAttribArray(am);gl.vertexAttribPointer(am,4,gl.FLOAT,false,32,16);gl.vertexAttribDivisor(am,1);
      gl.uniform2f(uniform(gl,p,'uLogicalSize'),this.logicalW,this.logicalH);gl.uniform1f(uniform(gl,p,'uTime'),Number(time)||0);gl.uniform1f(uniform(gl,p,'uWindStrength'),settings.grassWindStrength??.82);gl.uniform1f(uniform(gl,p,'uWindSpeed'),settings.grassWindSpeed??1);gl.uniform1f(uniform(gl,p,'uPushStrength'),settings.grassPushStrength??.82);const pushes=(pushFields||[]).slice(0,MAX_PUSH_FIELDS),pp=new Float32Array(MAX_PUSH_FIELDS*2),pr=new Float32Array(MAX_PUSH_FIELDS);for(let i=0;i<pushes.length;i++){pp[i*2]=pushes[i].x;pp[i*2+1]=pushes[i].y;pr[i]=pushes[i].radius||34}gl.uniform1i(uniform(gl,p,'uPushCount'),pushes.length);gl.uniform2fv(uniform(gl,p,'uPushPos[0]'),pp);gl.uniform1fv(uniform(gl,p,'uPushRadius[0]'),pr);const b=material.base||[.2,.5,.2],t=material.tip||b,h=material.highlight||t;gl.uniform3f(uniform(gl,p,'uBaseColor'),b[0],b[1],b[2]);gl.uniform3f(uniform(gl,p,'uTipColor'),t[0],t[1],t[2]);gl.uniform3f(uniform(gl,p,'uHighlightColor'),h[0],h[1],h[2]);gl.drawArraysInstanced(gl.TRIANGLES,0,6,this.instanceCount);gl.vertexAttribDivisor(ai,0);gl.vertexAttribDivisor(am,0);return true}finally{gl.bindVertexArray(null)}}
    diagnostics(){return{ready:this.ready,error:this.error,instances:this.instanceCount,instanceCap:this.capacity,candidates:this.candidates,culled:this.culled,instanceBytes:this.uploadBytes,rebuilds:this.rebuilds,signature:this.signature}}
  }

  class SurfaceFX{
    constructor(gl,opts={}){this.gl=gl;this.version=VERSION;this.errors=[];this.water=null;this.grass=null;try{this.water=new WaterField(gl,opts)}catch(e){this.errors.push(String(e?.message||e));console.error('SurfaceFX WaterField disabled',e)}try{this.grass=new GrassField(gl,opts)}catch(e){this.errors.push(String(e?.message||e));console.error('SurfaceFX GrassField disabled',e)}}
    get ready(){return!!(this.water?.ready||this.grass?.ready)}
    setWaterMask(canvas,signature,settings={},delta=null){try{return this.water?.setSource(canvas,signature,settings.waterQuality??2,delta)||null}catch(e){this.errors.push(String(e?.message||e));if(this.water){this.water.ready=false;this.water.error=String(e?.message||e)}return null}}
    setGrassDescriptor(desc,settings={}){try{this.grass?.setDescriptor(desc,settings)}catch(e){this.errors.push(String(e?.message||e));if(this.grass){this.grass.ready=false;this.grass.error=String(e?.message||e)}}}
    addWaterRipple(x,y,opts={}){if(this.water?.ready)this.water.addRipple(x,y,opts)}
    update(dt,settings={}){if(this.water?.ready)try{this.water.update(dt,settings)}catch(e){this.errors.push(String(e?.message||e));this.water.ready=false;this.water.error=String(e?.message||e);console.error('SurfaceFX WaterField update disabled; legacy fallback retained',e)}if(this.grass?.ready&&this.grass?.descriptor)try{this.grass.rebuild(settings)}catch(e){this.errors.push(String(e?.message||e));this.grass.ready=false;this.grass.error=String(e?.message||e);console.error('SurfaceFX GrassField update disabled',e)}}
    renderWater(settings,material,time,sceneTex=null,targetWidth=0,targetHeight=0){if(settings.surfaceFX===false)return false;try{return this.water?.render(settings,material,time,sceneTex,targetWidth,targetHeight)||false}catch(e){this.errors.push(String(e?.message||e));if(this.water){this.water.ready=false;this.water.error=String(e?.message||e)}console.error('SurfaceFX WaterField render disabled; using fallback',e);return false}}
    renderGrass(settings,material,time,pushFields){try{return this.grass?.render(settings,material,time,pushFields)||false}catch(e){this.errors.push(String(e?.message||e));if(this.grass){this.grass.ready=false;this.grass.error=String(e?.message||e)}console.error('SurfaceFX GrassField render disabled',e);return false}}
    diagnostics(){return{version:this.version,ready:this.ready,errors:this.errors.slice(-8),water:this.water?.diagnostics()||null,grass:this.grass?.diagnostics()||null}}
  }

  return{VERSION,MAX_RIPPLES,MAX_PUSH_FIELDS,GRASS_HARD_CAP,RevisionGate,BoundedSources,shoreMaxDistanceForQuality,buildShoreDistances,encodeShoreField,buildShoreField,planShoreDirty,logicalRectsToFieldRects,applyBoundedShoreField,generateGrassInstances,fieldResolutionForQuality,SurfaceFX,WaterField,GrassField,WaterCoverage};
});
