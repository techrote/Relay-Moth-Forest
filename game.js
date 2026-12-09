'use strict';

// Relay Moth Forest — Pretty Graphics Edition 4.15
// WebGL2 HD-remake renderer. Gameplay coordinates remain 640x360, but all framebuffer
// and static-background rendering runs at the canvas/device native pixel resolution.
// External authority: relay_moth_maps.json, relay_moth_story.json,
// relay_moth_sprites.json, relay_moth_pixel_luts.json.

const W=640, H=360, TILE=16, FLOOR_TILE=4, GRID_W=40, GRID_H=19, PLAY_H=304, BOTTOM_H=56;
const PLAYER_COLLISION_R=2.40, WALL_COLLISION_INSET=4.10;
const STARTING_MOTHS=2;
const HD_WORLD_SCALE_DEFAULT=.18, PLAYER_SPEED=72, MOUSE_MAX_SPEED=58;
const BLOCKER_FOREGROUND_FRACTION=.52;
const TAU=Math.PI*2;
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
const sign=v=>v>0?1:v<0?-1:0;
function hash32(a,b=0,c=0){let x=(a*374761393+b*668265263+c*2246822519)>>>0;x=(x^(x>>>13))*1274126177>>>0;return (x^(x>>>16))>>>0}
function h01(a,b=0,c=0){return hash32(a,b,c)/4294967295}
function hexRgb(s){s=(s||'#000000').replace('#','');return [parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255]}
function rgbHex(r,g,b){return '#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('').toUpperCase()}
function download(name,text,type='application/json'){const b=new Blob([text],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function downloadBlob(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
async function loadJSON(url){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw new Error(`${url}: HTTP ${r.status}`);return r.json()}
function deepClone(x){return JSON.parse(JSON.stringify(x))}
const MAX_FRAMEBUFFER_PIXELS=8294400; // 3840x2160: prevents pathological browser zoom/DPR backing stores.
function releaseCanvasBacking(c){if(!c)return;try{c.width=1;c.height=1}catch(_e){}}

// PERF-001A: opt-in, allocation-light phase timing. Disabled during ordinary play.
// The browser harness enables this explicitly; no console logging or scheduling changes occur here.
const RelayPerfProbe=(()=>{
  let enabled=false,active=null,serial=0,lastPresentedAt=0;const records=[];
  const cloneRecord=r=>({id:r.id,name:r.name,meta:{...r.meta},startedAt:r.startedAt,syncMs:r.syncMs,frameGapMs:r.frameGapMs,firstFrameAfterMs:r.firstFrameAfterMs,phases:{...r.phases},phaseCalls:{...r.phaseCalls},extra:{...r.extra},pendingFrame:!!r.pendingFrame});
  return{
    enable(v=true){enabled=!!v;if(!enabled)active=null;return enabled},
    clear(){records.length=0;active=null},
    begin(name,meta={}){if(!enabled||active)return null;const now=performance.now();active={id:++serial,name:String(name),meta:{...meta},startedAt:now,lastFrameBefore:lastPresentedAt||null,syncMs:null,frameGapMs:null,firstFrameAfterMs:null,phases:{},phaseCalls:{},extra:{},pendingFrame:false};return active.id},
    measure(name,fn){if(!enabled||!active)return fn();const t=performance.now();try{return fn()}finally{const ms=performance.now()-t,key=String(name);active.phases[key]=(active.phases[key]||0)+ms;active.phaseCalls[key]=(active.phaseCalls[key]||0)+1}},
    end(token,extra={}){if(!enabled||!active||token==null||token!==active.id)return null;const r=active;active=null;r.syncMs=performance.now()-r.startedAt;r.extra={...extra};r.pendingFrame=true;records.push(r);return cloneRecord(r)},
    framePresented(){const now=performance.now();for(const r of records)if(r.pendingFrame){r.frameGapMs=r.lastFrameBefore==null?null:now-r.lastFrameBefore;r.firstFrameAfterMs=now-r.startedAt;r.pendingFrame=false}lastPresentedAt=now},
    snapshot(){return{enabled,active:active?cloneRecord(active):null,lastPresentedAt,records:records.map(cloneRecord)}}
  }
})();
globalThis.relayMothPerf=RelayPerfProbe;
function perfMeasure(name,fn){return RelayPerfProbe.measure(name,fn)}

const GRAPHICS_DEFAULTS={
  maxFPS:60,resolutionScale:1,renderQuality:2,referenceRendering:false,
  bloom:true,bloomIntensity:.28,bloomThreshold:.74,
  saturation:1.05,gradeMix:.03,vignette:.065,grain:.0006,exposure:1.00,
  brightness:0.0,contrast:1.0,gamma:1.0,gradeTemperature:0.0,gradeTint:0.0,shadowLift:0.0,highlightGain:0.0,
  lighting:true,ambientInitial:.68,ambientComplete:.94,forceCompleteLight:false,emissive:1.00,lightRadius:1.78,
  shadows:true,shadowStrength:.20,shadowLength:.92,shadowSoftness:1.05,
  shadowWidthRobots:0.96,shadowWidthLargeDecor:1.12,shadowWidthSmallDecor:.80,
  ao:true,aoStrength:.16,
  bump:true,bumpStrength:1.15,specular:.28,waterFX:true,waterStrength:1.05,magicFX:true,fxIntensity:.92,portalFX:true,
  surfaceFX:true,waterQuality:3,waterWaveScale:1.0,waterWaveSpeed:.90,shoreFoamStrength:1.08,waterRippleStrength:1.18,waterRippleBudget:10,
  waterNormalStrength:1.34,waterDetailStrength:1.12,waterHighlightStrength:1.42,waterEdgeStrength:1.18,waterRefractionStrength:1.05,
  grassFX:true,grassFineFX:false,grassQuality:3,grassDensity:2.15,grassWindStrength:.82,grassWindSpeed:.82,grassPushStrength:.95,grassHeroStrength:1.0,
  foliageFX:true,foliageQuality:3,foliageWindStrength:.78,foliageWindSpeed:.82,foliageInteractionStrength:1.0,foliageShadingStrength:.90,foliageBendAmount:1.0,
  foliageShowRoots:false,foliageShowInteractionRadii:false,foliageFreezeWind:false,foliageCategoryView:false,
  floaterFX:false,floaterStrength:1.0,
  mothOrbitSpeed:1.0,mothOrbitDistance:1.0,mothChaos:.55,
  forestAtmosphere:true,forestDetail:2
};
function applyFoliageMigration(v,legacy={}){
  if(!('foliageFX' in legacy))v.foliageFX=legacy.grassFX!==false;
  if(!('foliageQuality' in legacy))v.foliageQuality=Math.max(0,Math.min(3,Math.round(Number(legacy.grassQuality??3)||0)));
  if(!('foliageWindStrength' in legacy))v.foliageWindStrength=Number.isFinite(Number(legacy.grassWindStrength))?Number(legacy.grassWindStrength):.78;
  if(!('foliageWindSpeed' in legacy))v.foliageWindSpeed=Number.isFinite(Number(legacy.grassWindSpeed))?Number(legacy.grassWindSpeed):.82;
  if(!('foliageInteractionStrength' in legacy))v.foliageInteractionStrength=Number.isFinite(Number(legacy.grassPushStrength))?Number(legacy.grassPushStrength):1.0;
  if(!('foliageBendAmount' in legacy))v.foliageBendAmount=Number.isFinite(Number(legacy.grassHeroStrength))?Number(legacy.grassHeroStrength):1.0;
  if(!('foliageShadingStrength' in legacy))v.foliageShadingStrength=.90;
}
function loadGraphicsSettings(){
  try{
    const current400=localStorage.getItem('relayMothGraphics400');
    if(current400)return {...GRAPHICS_DEFAULTS,...JSON.parse(current400)};
    const current=localStorage.getItem('relayMothGraphics3999');
    if(current){const legacy=JSON.parse(current),v={...GRAPHICS_DEFAULTS,...legacy};applyFoliageMigration(v,legacy);try{localStorage.setItem('relayMothGraphics400',JSON.stringify(v))}catch(_e){}return v}
    const raw39981=localStorage.getItem('relayMothGraphics39981');
    const raw3998=localStorage.getItem('relayMothGraphics3998');
    const raw39955=localStorage.getItem('relayMothGraphics39955');
    const raw39954=localStorage.getItem('relayMothGraphics39954');
    const raw39953=localStorage.getItem('relayMothGraphics39953');
    const raw39952=localStorage.getItem('relayMothGraphics39952');
    const legacy=JSON.parse(raw39981||raw3998||raw39955||raw39954||raw39953||raw39952||localStorage.getItem('relayMothGraphics3995')||localStorage.getItem('relayMothGraphics399')||localStorage.getItem('relayMothGraphics397')||localStorage.getItem('relayMothGraphics396')||localStorage.getItem('relayMothGraphics395')||localStorage.getItem('relayMothGraphics394')||localStorage.getItem('relayMothGraphics393')||localStorage.getItem('relayMothGraphics392')||localStorage.getItem('relayMothGraphics39')||localStorage.getItem('relayMothGraphics35')||'{}');
    const v={...GRAPHICS_DEFAULTS,...legacy};
    const oldAmbient=Number(legacy.ambient);if(Number.isFinite(oldAmbient)){v.ambientInitial=Math.min(oldAmbient,.78);v.ambientComplete=Math.max(oldAmbient,.90)}
    if(raw39981){v.floaterFX=false;v.grassFineFX=false;const promote=(k,oldValue,newValue,eps=.0001)=>{const n=Number(legacy[k]);if(!(k in legacy)||(Number.isFinite(n)&&Math.abs(n-oldValue)<=eps))v[k]=newValue};promote('grassDensity',2.65,2.15);promote('grassWindStrength',1.02,.82);promote('grassWindSpeed',.92,.82);promote('grassPushStrength',1.10,.95);promote('grassHeroStrength',1.08,1.0);}
    if(raw3998){if(!('floaterFX' in legacy))v.floaterFX=true;if(!('floaterStrength' in legacy))v.floaterStrength=1.0;const promote=(k,oldValue,newValue,eps=.0001)=>{const n=Number(legacy[k]);if(!(k in legacy)||(Number.isFinite(n)&&Math.abs(n-oldValue)<=eps))v[k]=newValue};promote('grassWindStrength',1.18,1.02);promote('grassWindSpeed',1.08,.92);promote('grassPushStrength',1.25,1.10);promote('grassHeroStrength',1.10,1.08);}
    // 3.995.3 visual migration: values still equal to the 3.995.2 defaults are advanced
    // to the stronger material defaults, while deliberate user adjustments are retained.
    if(raw39955){const promote=(k,oldValue,newValue,eps=.0001)=>{const n=Number(legacy[k]);if(!(k in legacy)||(Number.isFinite(n)&&Math.abs(n-oldValue)<=eps))v[k]=newValue};promote('grassDensity',2.35,2.65);promote('grassWindStrength',1.12,1.18);promote('grassWindSpeed',1.12,1.08);promote('grassPushStrength',1.22,1.25);if(!('grassHeroStrength' in legacy))v.grassHeroStrength=1.10;}
    if(raw39954){const promote=(k,oldValue,newValue,eps=.0001)=>{const n=Number(legacy[k]);if(!(k in legacy)||(Number.isFinite(n)&&Math.abs(n-oldValue)<=eps))v[k]=newValue};promote('grassDensity',1.62,2.35);promote('grassWindStrength',.96,1.12);promote('grassWindSpeed',1.0,1.12);promote('grassPushStrength',1.08,1.22);}
    if(raw39953){const promote=(k,oldValue,newValue,eps=.0001)=>{const n=Number(legacy[k]);if(!(k in legacy)||(Number.isFinite(n)&&Math.abs(n-oldValue)<=eps))v[k]=newValue};promote('waterStrength',1.24,1.05);promote('waterWaveScale',1.12,1.0);promote('waterWaveSpeed',1.0,.90);promote('shoreFoamStrength',1.28,1.08);promote('waterNormalStrength',1.52,1.34);promote('waterDetailStrength',1.36,1.12);promote('waterHighlightStrength',1.62,1.42);promote('waterEdgeStrength',1.44,1.18);promote('waterRefractionStrength',1.22,1.05);promote('grassDensity',1.42,2.35);promote('grassWindStrength',1.06,1.12);promote('grassWindSpeed',1.0,1.12);promote('grassPushStrength',.92,1.22);}
    if(raw39952){const promote=(k,oldValue,newValue,eps=.0001)=>{const n=Number(legacy[k]);if(!(k in legacy)||(Number.isFinite(n)&&Math.abs(n-oldValue)<=eps))v[k]=newValue};
      promote('waterQuality',2,3);promote('waterStrength',.96,1.05);promote('shoreFoamStrength',1.08,1.08);promote('waterRippleStrength',1.0,1.18);promote('waterNormalStrength',1.28,1.34);promote('waterDetailStrength',1.18,1.12);promote('waterHighlightStrength',1.28,1.42);promote('waterEdgeStrength',1.15,1.18);promote('waterRefractionStrength',1.0,1.05);promote('grassQuality',2,3);promote('grassDensity',1.08,2.35);promote('grassWindStrength',.92,1.12);promote('grassWindSpeed',1.0,1.12);promote('grassPushStrength',.92,1.22);
    }
    v.floaterFX=false;v.grassFineFX=false;applyFoliageMigration(v,legacy);
    try{localStorage.setItem('relayMothGraphics3999',JSON.stringify(v));localStorage.setItem('relayMothGraphics400',JSON.stringify(v))}catch(_e){}
    return v;
  }catch(e){return {...GRAPHICS_DEFAULTS}}
}
function saveGraphicsSettings(v){try{const raw=JSON.stringify(v);localStorage.setItem('relayMothGraphics400',raw);localStorage.setItem('relayMothGraphics3999',raw)}catch(e){}}

class LUTManager{
  constructor(data){this.data=data;this.undo=[];this.elementChannel=new Map();this.reindex()}
  reindex(){this.elementChannel.clear();for(const [ch,v] of Object.entries(this.data.channels)){for(const e of v.elements||[])this.elementChannel.set(e,ch)}}
  themes(){return this.data.theme_order||Object.keys(this.data.themes)}
  channels(){return this.data.channel_order||Object.keys(this.data.channels)}
  themeForChannel(ch){return this.data.channels[ch]?.theme||this.themes()[0]}
  setTheme(ch,theme){if(this.data.channels[ch]&&this.data.themes[theme]){this.pushUndo();this.data.channels[ch].theme=theme}}
  cycleTheme(ch,d=1){const t=this.themes(),cur=this.themeForChannel(ch),i=Math.max(0,t.indexOf(cur));this.setTheme(ch,t[(i+d+t.length)%t.length]);return this.themeForChannel(ch)}
  lut(element){const ch=this.elementChannel.get(element)||'WORLD';const theme=this.themeForChannel(ch);return this.data.themes[theme].luts[element]||this.data.themes[theme].luts.ui}
  hex(element,index){const l=this.lut(element);return l[((index%256)+256)%256]}
  rgb(element,index){return hexRgb(this.hex(element,index))}
  signature(){return this.channels().map(c=>`${c}:${this.themeForChannel(c)}`).join('|')}
  pushUndo(){this.undo.push(deepClone({themes:this.data.themes,channels:this.data.channels}));if(this.undo.length>16)this.undo.shift()}
  undoOne(){const u=this.undo.pop();if(!u)return false;this.data.themes=u.themes;this.data.channels=u.channels;this.reindex();return true}
  applyThemeToAll(theme){if(!this.data.themes[theme])return;this.pushUndo();for(const c of this.channels())this.data.channels[c].theme=theme}
  download(){download('relay_moth_pixel_luts.json',JSON.stringify(this.data,null,2)+'\n')}
}


class Room{
  // Keep imported/raw authority intact while bounding runtime floor work.
  static normalizeFloorMicrotile(value){return typeof value==='number'&&Number.isFinite(value)&&value>=3&&value<=16?value:FLOOR_TILE}
  constructor(index,spec,mapData){
    this.index=index;this.spec=spec;this.key=spec.key;
    const r=mapData.rooms[this.key];
    this.walls=new Set((r.walls||[]).map(p=>p.join(',')));
    this.water=new Set((r.water||[]).map(p=>p.join(',')));
    this.paths=new Set((r.path_cells||[]).map(p=>p.join(',')));
    this.objects=r.objects||{};
    this.blockerStyles=r.blocker_styles||{};
    this.largeTrees=r.large_trees||[];
    this.mothPickups=r.moth_pickups||[];
    this.decorRobots=r.decor_robots||[];
    this.decorLamps=r.decor_lamps||[];
    this.editorDecor=r.editor_decor||[];
    this.decorExclusions=new Set((r.decor_exclusions||[]).map(p=>Array.isArray(p)?p.join(','):String(p)));
    this.patternExclusions=new Set((r.pattern_exclusions||[]).map(String));
    this.objectFxHidden=new Set((r.object_fx_hidden||[]).map(String));
    this.bridgeCells=new Set((r.bridge_cells||[]).map(p=>p.join(',')));
    this.bridgePhases=(r.bridge_segments||r.bridge_phases||[]).map(g=>g.map(p=>p.join(',')));this.bridgeSegments=(r.bridge_segments||[]);this.bridgeIsland=r.bridge_island||[];this.foliageDensity=r.foliage_density||1;this.floorMicrotile=Room.normalizeFloorMicrotile(r.floor_microtile);this.miniRobotGroups=r.mini_robot_groups||[];
    this.creatureGroups=r.creature_groups||[];this.grassClumps=r.grass_clumps||[];this.floaterClumps=r.floater_clumps||[];this.outerBorderDepth=r.outer_border_depth||1;
    this.bridgeProgress=0;
    this.bridgeBuilt=false;
    this.border=new Set();
    for(let x=0;x<GRID_W;x++){this.border.add(`${x},0`);this.border.add(`${x},${GRID_H-1}`)}
    for(let y=0;y<GRID_H;y++){this.border.add(`0,${y}`);this.border.add(`${GRID_W-1},${y}`)}
  }
  _x(f){return Math.round(lerp(2,GRID_W-3,clamp(f,0,1)))} _y(f){return Math.round(lerp(1,GRID_H-2,clamp(f,0,1)))}
  doorTile(side,f,inset=1){if(side==='WEST')return[inset,this._y(f)];if(side==='EAST')return[GRID_W-1-inset,this._y(f)];if(side==='NORTH')return[this._x(f),inset];return[this._x(f),GRID_H-1-inset]}
  spawnFromSide(side,f){if(!side)return[this._x(.16),this._y(.5)];return this.doorTile(side,f,3)}
  center(t){return[t[0]*TILE+TILE/2,t[1]*TILE+TILE/2]}
  tile(x,y){return[clamp(Math.floor(x/TILE),0,GRID_W-1),clamp(Math.floor(y/TILE),0,GRID_H-1)]}
  bridgeOpen(k){if(!this.bridgeCells.has(k))return false;if(this.bridgeBuilt)return true;for(let i=0;i<Math.min(this.bridgeProgress,this.bridgePhases.length);i++)if(this.bridgePhases[i].includes(k))return true;return false}
  blocked(t){const k=`${t[0]},${t[1]}`;const waterBlocked=this.water.has(k)&&!this.bridgeOpen(k);return this.border.has(k)||this.walls.has(k)||waterBlocked}
  walkable(t){return t[0]>0&&t[0]<GRID_W-1&&t[1]>0&&t[1]<GRID_H-1&&!this.blocked(t)}
  collisionRect(tx,ty){
    const k=`${tx},${ty}`;if(!this.blocked([tx,ty]))return null;
    const full=this.border.has(k)||(this.water.has(k)&&!this.bridgeOpen(k));
    if(full)return[tx*TILE,ty*TILE,(tx+1)*TILE,(ty+1)*TILE];
    // Collision follows the *cluster* of visible blockers instead of treating every
    // 16 px map cell as a full square. Exposed foliage edges are inset, while sides
    // touching another blocker remain joined. This keeps hedges solid but gives the
    // guide enough physical clearance through visually open corridors.
    const style=this.blockerStyles[k]||{},inset=style.kind==='tree'?2.65:WALL_COLLISION_INSET;
    const solid=(x,y)=>{if(x<0||y<0||x>=GRID_W||y>=GRID_H)return true;const q=`${x},${y}`;return this.border.has(q)||this.walls.has(q)||(this.water.has(q)&&!this.bridgeOpen(q))};
    const l=tx*TILE+(solid(tx-1,ty)?0:inset),t=ty*TILE+(solid(tx,ty-1)?0:inset),rt=(tx+1)*TILE-(solid(tx+1,ty)?0:inset),b=(ty+1)*TILE-(solid(tx,ty+1)?0:inset);
    return[l,t,rt,b]
  }
  circleClear(x,y,r=PLAYER_COLLISION_R){
    if(x<TILE+r||x>W-TILE-r||y<TILE+r||y>PLAY_H-TILE-r)return false;
    const tx0=Math.max(0,Math.floor((x-r-WALL_COLLISION_INSET)/TILE)-1),tx1=Math.min(GRID_W-1,Math.floor((x+r+WALL_COLLISION_INSET)/TILE)+1),ty0=Math.max(0,Math.floor((y-r-WALL_COLLISION_INSET)/TILE)-1),ty1=Math.min(GRID_H-1,Math.floor((y+r+WALL_COLLISION_INSET)/TILE)+1),rr=r*r;
    for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){const rect=this.collisionRect(tx,ty);if(!rect)continue;const [l,t,rt,b]=rect,qx=clamp(x,l,rt),qy=clamp(y,t,b),cx=x-qx,cy=y-qy;if(cx*cx+cy*cy<rr-1e-6)return false}
    return true
  }
  walkablePixel(x,y,r=PLAYER_COLLISION_R){return this.circleClear(x,y,r)}
  resolveCircle(x,y,r=PLAYER_COLLISION_R){
    const eps=.015,minX=TILE+r+eps,maxX=W-TILE-r-eps,minY=TILE+r+eps,maxY=PLAY_H-TILE-r-eps; x=clamp(x,minX,maxX);y=clamp(y,minY,maxY);
    for(let pass=0;pass<5;pass++){
      let changed=false;const tx0=Math.max(0,Math.floor((x-r)/TILE)-1),tx1=Math.min(GRID_W-1,Math.floor((x+r)/TILE)+1),ty0=Math.max(0,Math.floor((y-r)/TILE)-1),ty1=Math.min(GRID_H-1,Math.floor((y+r)/TILE)+1);
      for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){
        const rect=this.collisionRect(tx,ty);if(!rect)continue;const [l,t,rt,b]=rect,qx=clamp(x,l,rt),qy=clamp(y,t,b);let cx=x-qx,cy=y-qy,d2=cx*cx+cy*cy;if(d2>=r*r-1e-8)continue;
        if(d2>1e-10){const d=Math.sqrt(d2),push=r-d+eps;x+=cx/d*push;y+=cy/d*push}
        else{const dl=Math.abs(x-l),dr=Math.abs(rt-x),dtp=Math.abs(y-t),db=Math.abs(b-y),m=Math.min(dl,dr,dtp,db);if(m===dl)x=l-r-eps;else if(m===dr)x=rt+r+eps;else if(m===dtp)y=t-r-eps;else y=b+r+eps}
        x=clamp(x,minX,maxX);y=clamp(y,minY,maxY);changed=true
      }
      if(!changed)break
    }
    return[x,y]
  }
  move(x,y,dx,dy,r=PLAYER_COLLISION_R){
    const stepMax=1.1,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/stepMax)),sx=dx/steps,sy=dy/steps;let px=x,py=y;
    for(let i=0;i<steps;i++) [px,py]=this.resolveCircle(px+sx,py+sy,r);
    return[px,py]
  }
  movePlayer(x,y,dx,dy,r=PLAYER_COLLISION_R){
    // v3.98: direct deterministic swept-slide controller retained.
    // No depenetration, candidate scoring, tangent teleports, or correction snaps.
    // A true diagonal is attempted first; on contact, the same substep slides on
    // individual axes in a stable order. Every result comes only from current
    // position + requested input, so keyboard motion cannot jump sideways.
    const mag=Math.hypot(dx,dy);if(mag<1e-7)return[x,y];
    const stepMax=.42,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/stepMax)),sx=dx/steps,sy=dy/steps;
    let px=x,py=y;const xFirst=Math.abs(dx)>=Math.abs(dy);
    for(let i=0;i<steps;i++){
      const nx=px+sx,ny=py+sy;
      if(this.circleClear(nx,ny,r)){px=nx;py=ny;continue}
      if(xFirst){
        if(Math.abs(sx)>1e-9&&this.circleClear(px+sx,py,r))px+=sx;
        if(Math.abs(sy)>1e-9&&this.circleClear(px,py+sy,r))py+=sy;
      }else{
        if(Math.abs(sy)>1e-9&&this.circleClear(px,py+sy,r))py+=sy;
        if(Math.abs(sx)>1e-9&&this.circleClear(px+sx,py,r))px+=sx;
      }
    }
    return[px,py]
  }
  nearestWalkable(t){if(this.walkable(t))return t;const q=[t],seen=new Set([t.join(',')]);while(q.length){const p=q.shift();for(const n of [[p[0]+1,p[1]],[p[0]-1,p[1]],[p[0],p[1]+1],[p[0],p[1]-1]]){const k=n.join(',');if(seen.has(k)||n[0]<1||n[0]>=GRID_W-1||n[1]<1||n[1]>=GRID_H-1)continue;if(this.walkable(n))return n;seen.add(k);q.push(n)}}return[2,2]}
  findPath(start,target){start=this.nearestWalkable(start);target=this.nearestWalkable(target);const q=[start],prev=new Map([[start.join(','),null]]);let qi=0;while(qi<q.length){const p=q[qi++],pk=p.join(',');if(pk===target.join(','))break;for(const n of [[p[0]+1,p[1]],[p[0]-1,p[1]],[p[0],p[1]+1],[p[0],p[1]-1]]){const nk=n.join(',');if(prev.has(nk)||!this.walkable(n))continue;prev.set(nk,pk);q.push(n)}}const end=target.join(',');if(!prev.has(end))return[];const out=[];let k=end;while(k){const [x,y]=k.split(',').map(Number);out.push([x,y]);k=prev.get(k)}return out.reverse()}
  centerClear(t,r=PLAYER_COLLISION_R){const [x,y]=this.center(t);return this.walkable(t)&&this.walkablePixel(x,y,r)}
  edgeClear(a,b,r=PLAYER_COLLISION_R){const [ax,ay]=this.center(a),[bx,by]=this.center(b),steps=8;for(let i=0;i<=steps;i++){const t=i/steps;if(!this.walkablePixel(lerp(ax,bx,t),lerp(ay,by,t),r))return false}return true}
  nearestClearWalkable(t,r=PLAYER_COLLISION_R){if(this.centerClear(t,r))return t;const q=[t],seen=new Set([t.join(',')]);let qi=0;while(qi<q.length){const p=q[qi++];for(const n of [[p[0]+1,p[1]],[p[0]-1,p[1]],[p[0],p[1]+1],[p[0],p[1]-1]]){const k=n.join(',');if(seen.has(k)||n[0]<1||n[0]>=GRID_W-1||n[1]<1||n[1]>=GRID_H-1)continue;if(this.centerClear(n,r))return n;seen.add(k);q.push(n)}}return this.nearestWalkable(t)}
  findPathClear(start,target,r=PLAYER_COLLISION_R){start=this.nearestClearWalkable(start,r);target=this.nearestClearWalkable(target,r);const q=[start],prev=new Map([[start.join(','),null]]);let qi=0;while(qi<q.length){const p=q[qi++],pk=p.join(',');if(pk===target.join(','))break;for(const n of [[p[0]+1,p[1]],[p[0]-1,p[1]],[p[0],p[1]+1],[p[0],p[1]-1]]){const nk=n.join(',');if(prev.has(nk)||!this.centerClear(n,r)||!this.edgeClear(p,n,r))continue;prev.set(nk,pk);q.push(n)}}const end=target.join(',');if(!prev.has(end))return[];const out=[];let k=end;while(k){const [x,y]=k.split(',').map(Number);out.push([x,y]);k=prev.get(k)}return out.reverse()}
}

// Low-cost steering helpers for decorative life. They consume Room authority but never mutate it.
function roomCellKey(room,x,y){const t=room.tile(x,y);return `${t[0]},${t[1]}`}
function waterAt(room,x,y){const k=roomCellKey(room,x,y);return !!(room.water?.has(k)&&!room.bridgeOpen(k))}
function safeActorPoint(room,x,y,seed=0){
  x=clamp(x,TILE+5,W-TILE-5);y=clamp(y,TILE+5,PLAY_H-TILE-5);
  const t=room.tile(x,y);if(room.walkable(t)&&!room.water.has(`${t[0]},${t[1]}`))return room.center(t);
  const q=room.nearestWalkable(t);return room.center(q)
}
function localObstacleRepulsion(room,x,y,radius=30,waterWeight=2.8){
  let ax=0,ay=0;const t=room.tile(x,y),cells=Math.max(1,Math.ceil(radius/TILE));
  for(let oy=-cells;oy<=cells;oy++)for(let ox=-cells;ox<=cells;ox++){
    const tx=t[0]+ox,ty=t[1]+oy;if(tx<0||ty<0||tx>=GRID_W||ty>=GRID_H)continue;const k=`${tx},${ty}`,wet=room.water.has(k)&&!room.bridgeOpen(k),blocked=room.border.has(k)||room.walls.has(k)||wet;if(!blocked)continue;
    const cx=tx*TILE+TILE/2,cy=ty*TILE+TILE/2,dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy)||.001;if(d>radius+TILE*.72)continue;const q=clamp(1-d/(radius+TILE*.72),0,1),w=wet?waterWeight:1;ax+=dx/d*q*q*w;ay+=dy/d*q*q*w;
  }
  return[ax,ay]
}
function nearestWaterInfo(room,x,y,maxRadius=30){
  const t=room.tile(x,y),cells=Math.max(1,Math.ceil(maxRadius/TILE));let best=null,bd=maxRadius;
  for(let oy=-cells;oy<=cells;oy++)for(let ox=-cells;ox<=cells;ox++){const tx=t[0]+ox,ty=t[1]+oy,k=`${tx},${ty}`;if(!room.water?.has(k)||room.bridgeOpen(k))continue;const cx=tx*TILE+TILE/2,cy=ty*TILE+TILE/2,d=Math.hypot(x-cx,y-cy);if(d<bd){bd=d;best={x:cx,y:cy,d,tx,ty}}}
  return best
}

/* LIVING_FOREST_GAMEPLAY_V1 */
class StoryState{
  constructor(story){this.story=story;this.completed=new Set();this.shown=new Set();this.moths=new Set();this.robots=new Set();this.endings=new Set();this.endingsSet=this.endings;this.forestMemory={schema:'relay-moth-life-memory/v1',rooms:{}};this.room=0;this.saveError='';this.saveWarning='';this.loadWarning='';this.load()}
  decode(raw){
    if(typeof raw!=='string'||raw.length>1048576)return null;
    let v;try{v=JSON.parse(raw)}catch(_e){return null}
    if(!v||typeof v!=='object'||Array.isArray(v))return null;
    if(v.schema!=null&&v.schema!=='relay-moth-progress/v2')return null;
    const validList=a=>Array.isArray(a)&&a.length<=4096&&a.every(x=>typeof x==='string'&&x.length>0&&x.length<=96);
    if(!validList(v.completed))return null;
    for(const key of ['completed','shown','moths','robots'])if(v[key]!=null&&!validList(v[key]))return null;
    if(v.endings!=null&&!validList(v.endings))return null;
    if(v.room!=null&&(!Number.isInteger(v.room)||v.room<0))return null;
    return v;
  }
  load(){
    const keys=['relayMothForestPretty394','relayMothForestPretty394Backup','relayMothForestPretty394.backup','relayMothForestPretty393','relayMothForestPretty392','relayMothForestPretty391','relayMothForestPretty39','relayMothForestPretty36','relayMothForestPretty35','relayMothForestPretty34','relayMothForestPretty3'];
    for(let i=0;i<keys.length;i++){
      let raw;try{raw=localStorage.getItem(keys[i])}catch(e){this.loadWarning=String(e.message||e);return}
      if(!raw)continue;const v=this.decode(raw);if(!v){this.loadWarning='A malformed progress record was ignored.';continue}
      const known=new Set(this.story.rooms.flatMap(r=>r.objects.map(o=>o.object_id)));
      this.completed=new Set((v.completed||[]).filter(k=>known.has(k)));this.shown=new Set(v.shown||[]);this.moths=new Set(v.moths||[]);this.robots=new Set(v.robots||[]);this.endings=new Set(v.endings||[]);this.endingsSet=this.endings;this.room=clamp(v.room||0,0,this.story.rooms.length-1);
      if(v.forestMemory&&v.forestMemory.schema==='relay-moth-life-memory/v1'&&v.forestMemory.rooms&&typeof v.forestMemory.rooms==='object'&&!Array.isArray(v.forestMemory.rooms))this.forestMemory=v.forestMemory;
      if(i===1||i===2)this.loadWarning='Progress recovered from the previous valid save.';
      return;
    }
  }
  save(){
    this.saveError='';this.saveWarning='';let previous=null;
    try{previous=localStorage.getItem('relayMothForestPretty394')}catch(_e){}
    let raw;try{
      raw=perfMeasure('progress.serialize',()=>JSON.stringify({schema:'relay-moth-progress/v2',completed:[...this.completed],shown:[...this.shown],moths:[...this.moths],robots:[...this.robots],room:this.room,endings:[...this.endings],forestMemory:this.forestMemory}));
      perfMeasure('progress.localStorage',()=>localStorage.setItem('relayMothForestPretty394',raw));
    }catch(e){this.saveError=String(e.message||e);return false}
    if(previous&&previous!==raw&&this.decode(previous))try{localStorage.setItem('relayMothForestPretty394Backup',previous)}catch(e){this.saveWarning='Current progress saved; previous-save backup could not update: '+String(e.message||e)}
    return true;
  }
  isDone(id){return this.completed.has(id)}
  ready(obj){return !!obj&&(!obj.requires||(Array.isArray(obj.requires)&&obj.requires.every(k=>typeof k==='string'&&this.completed.has(k))))}
  objectiveReady(obj){return this.ready(obj)}
  pending(spec){return spec.objects.find(o=>!o.optional&&!this.isDone(o.object_id)&&this.ready(o))||null}
  complete(id){const object=this.story.rooms.flatMap(r=>r.objects).find(o=>o.object_id===id);if(!object||!this.ready(object))return false;this.completed.add(id);this.save();return true}
  hasMoth(id){return this.moths.has(id)}
  collectMoth(id){this.moths.add(id);this.save()}
  hasRobot(id){return this.robots.has(id)}
  recruitRobot(id){this.robots.add(id);this.save()}
  roomComplete(spec){return spec.objects.filter(o=>!o.optional).every(o=>this.completed.has(o.object_id))}
  resetRoom(spec,mapRoom){for(const o of spec.objects)this.completed.delete(o.object_id);for(const m of mapRoom.moth_pickups||[])this.moths.delete(m.id);for(const r of mapRoom.decor_robots||[])if(r.id)this.robots.delete(r.id);if(this.forestMemory?.rooms)delete this.forestMemory.rooms[spec.key];const final=this.story.campaign?.completion_object;if(spec.objects.some(o=>o.object_id===final))this.endings.delete(final);this.save()}
  resetAll(){this.completed.clear();this.shown.clear();this.moths.clear();this.robots.clear();this.endings.clear();this.forestMemory={schema:'relay-moth-life-memory/v1',rooms:{}};this.room=0;for(const k of ['relayMothForestPretty394','relayMothForestPretty394Backup','relayMothForestPretty394.backup','relayMothForestPretty393','relayMothForestPretty392','relayMothForestPretty391','relayMothForestPretty39','relayMothForestPretty36','relayMothForestPretty35','relayMothForestPretty34','relayMothForestPretty3'])try{localStorage.removeItem(k)}catch(_e){}this.save()}
}

class HDArtSheet{
  constructor(img,manifest,bumpImg=null,specImg=null,normalImg=null){this.img=img;this.bumpImg=bumpImg;this.specImg=specImg;this.normalImg=normalImg;this.normalTransformCache=new Map();this.normalTransformGeneration=0;this.manifest=manifest;this.regions=manifest.regions||{};this.roles=manifest.roles||{};this.meta=manifest.region_meta||{};this.worldScale=manifest.world_scale||HD_WORLD_SCALE_DEFAULT;this.tintCache=new Map()}
  region(name){const r=this.regions[name];if(!r)throw new Error(`Unknown HD atlas region: ${name}`);return r}
  regionMeta(name){return this.meta[name]||{}}
  aspect(name){const r=this.region(name);return r[3]/r[2]}
  uv(name){const [x,y,w,h]=this.region(name),iw=this.img.width,ih=this.img.height;return {u0:(x+.5)/iw,v0:(y+.5)/ih,u1:(x+w-.5)/iw,v1:(y+h-.5)/ih}}
  uvSubrect(name,sx=0,sy=0,sw=null,sh=null){const [x,y,w,h]=this.region(name),iw=this.img.width,ih=this.img.height;sw=sw??w;sh=sh??h;return{u0:(x+sx+.5)/iw,v0:(y+sy+.5)/ih,u1:(x+sx+sw-.5)/iw,v1:(y+sy+sh-.5)/ih}}
  worldSize(name,mul=1){const r=this.region(name),m=this.regionMeta(name),s=this.worldScale*(m.world_scale??1)*mul;return[r[2]*s,r[3]*s]}
  tintInfo(name,luts,elementOverride=null,index=150){const m=this.regionMeta(name),element=elementOverride||m.element;if(!element||!luts)return null;return{colour:luts.hex(element,index),strength:m.tint_strength??.07}}
  tintedRegion(name,colour,strength){const key=`${name}|${colour}|${strength.toFixed(3)}`;if(this.tintCache.has(key))return this.tintCache.get(key);const r=this.region(name),c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(r[2],r[3]):document.createElement('canvas');c.width=r[2];c.height=r[3];const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.drawImage(this.img,r[0],r[1],r[2],r[3],0,0,r[2],r[3]);if(strength>0){x.save();x.globalCompositeOperation='source-atop';x.globalAlpha=clamp(strength,0,1);x.fillStyle=colour;x.fillRect(0,0,r[2],r[3]);x.restore()}this.tintCache.set(key,c);this.trimTintCache(96);return c}
  trimTintCache(limit=96){while(this.tintCache.size>Math.max(8,limit|0)){const k=this.tintCache.keys().next().value,c=this.tintCache.get(k);this.tintCache.delete(k);releaseCanvasBacking(c)}}
  draw(ctx,name,cx,cy,w=null,h=null,opts={}){const r=this.region(name);if(w==null){const sz=this.worldSize(name,opts.scale??1);w=sz[0];h=sz[1]}else h=h??w*r[3]/r[2];const anchor=opts.anchor||'center',alpha=opts.alpha??1,rot=opts.rot||0,flip=opts.flip||false,tint=opts.tint||null,tintStrength=opts.tintStrength??0;
    ctx.save();ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(cx,cy);ctx.rotate(rot);if(flip)ctx.scale(-1,1);const dy=anchor==='bottom'?-h:anchor==='top'?0:-h/2;if(tint&&tintStrength>0){const src=this.tintedRegion(name,tint,tintStrength);ctx.drawImage(src,0,0,src.width,src.height,-w/2,dy,w,h)}else ctx.drawImage(this.img,r[0],r[1],r[2],r[3],-w/2,dy,w,h);ctx.restore();return[w,h]}
  drawSubrect(ctx,name,sx,sy,sw,sh,cx,cy,w,h,opts={}){const r=this.region(name),anchor=opts.anchor||'center',alpha=opts.alpha??1,rot=opts.rot||0,flip=opts.flip||false,tint=opts.tint||null,tintStrength=opts.tintStrength??0;ctx.save();ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(cx,cy);ctx.rotate(rot);if(flip)ctx.scale(-1,1);const dy=anchor==='bottom'?-h:anchor==='top'?0:-h/2;if(tint&&tintStrength>0){const src=this.tintedRegion(name,tint,tintStrength);ctx.drawImage(src,sx,sy,sw,sh,-w/2,dy,w,h)}else ctx.drawImage(this.img,r[0]+sx,r[1]+sy,sw,sh,-w/2,dy,w,h);ctx.restore();return[w,h]}
  transformedNormal(name,flip=false,rot=0){
    const r=this.region(name);if(!this.normalImg)return null;
    if(!flip&&!rot)return null;
    const cacheKey=`${name}|${flip?1:0}|${rot.toFixed(6)}`;if(this.normalTransformCache.has(cacheKey)){const cached=this.normalTransformCache.get(cacheKey);this.normalTransformCache.delete(cacheKey);this.normalTransformCache.set(cacheKey,cached);return cached}
    const c=new OffscreenCanvas(r[2],r[3]),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(this.normalImg,r[0],r[1],r[2],r[3],0,0,r[2],r[3]);const pixels=ctx.getImageData(0,0,r[2],r[3]),d=pixels.data,co=Math.cos(rot),si=Math.sin(rot);
    for(let i=0;i<d.length;i+=4){const nx=(d[i]-128)*(flip?-1:1),ny=d[i+1]-128;d[i]=Math.max(0,Math.min(255,Math.round(128+co*nx+si*ny)));d[i+1]=Math.max(0,Math.min(255,Math.round(128-si*nx+co*ny)))}ctx.putImageData(pixels,0,0);
    // Keep the current room's source surfaces stable across full and bounded
    // draws. Dawn uses 66 distinct transforms: a 64-entry FIFO recreated every
    // source on repeat builds. Chromium can sample equivalent canvas objects
    // differently, so retain recently used sources within a fixed atlas cache.
    if(this.normalTransformCache.size>=96){const first=this.normalTransformCache.keys().next().value,old=this.normalTransformCache.get(first);releaseCanvasBacking(old);this.normalTransformCache.delete(first)}this.normalTransformCache.set(cacheKey,c);this.normalTransformGeneration++;return c;
  }
  drawMap(ctx,source,name,cx,cy,w,h,opts={}){const r=this.region(name);this.drawMapSubrect(ctx,source,name,0,0,r[2],r[3],cx,cy,w,h,opts)}
  drawMapSubrect(ctx,source,name,sx,sy,sw,sh,cx,cy,w,h,opts={}){if(!ctx||!source||!this.regions[name])return;const r=this.region(name),anchor=opts.anchor||'center',alpha=opts.alpha??1,rot=opts.rot||0,flip=opts.flip||false,transformed=source===this.normalImg?this.transformedNormal(name,flip,rot):null;ctx.save();ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(cx,cy);ctx.rotate(rot);if(flip)ctx.scale(-1,1);const dy=anchor==='bottom'?-h:anchor==='top'?0:-h/2;ctx.drawImage(transformed||source,(transformed?0:r[0])+sx,(transformed?0:r[1])+sy,sw,sh,-w/2,dy,w,h);ctx.restore()}
  role(path,...rest){let v=this.roles[path];for(const k of rest)v=v?.[k];return v}
}

class StaticPainter{
  static COLOR_POLICY='canvas2d-row-sync-v1';
  constructor(art,luts,{floorSnapshot=false}={}){this.art=art;this.luts=luts;this.materialNormalCtx=null;this.materialSpecCtx=null;this.lastMaterialMaps=null;this.floorSnapshotEnabled=!!floorSnapshot;this.floorSnapshot=null;this.lastFloorWork=null}
  static FLOOR_SNAPSHOT_CONTRACT='native-floor-snapshot-v1';
  static FLOOR_SNAPSHOT_MAX_BYTES=33177600;
  clearFloorSnapshot(reason='explicit'){this.floorSnapshot=null;this.floorSnapshotReason=String(reason).slice(0,160)}
  setFloorSnapshotEnabled(enabled){this.floorSnapshotEnabled=!!enabled;if(!this.floorSnapshotEnabled)this.clearFloorSnapshot('disabled')}
  floorSnapshotDiagnostics(){const entry=this.floorSnapshot;return{contract:StaticPainter.FLOOR_SNAPSHOT_CONTRACT,enabled:!!this.floorSnapshotEnabled,entries:entry?1:0,bytes:entry?.pixels.data.byteLength||0,maxBytes:StaticPainter.FLOOR_SNAPSHOT_MAX_BYTES,native:entry?[entry.width,entry.height]:null,reason:this.floorSnapshotReason||null}}
  floorSnapshotKey(room,width,height){
    if(!this.floorSnapshotEnabled){this.clearFloorSnapshot('disabled');return null}
    if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height*4>StaticPainter.FLOOR_SNAPSHOT_MAX_BYTES||!Number.isSafeInteger(room.index)){this.clearFloorSnapshot('ineligible-size-or-seed');return null}
    try{
      const cells=[];
      for(let ty=0;ty<GRID_H;ty++)for(let tx=0;tx<GRID_W;tx++){
        const k=tx+','+ty,bridgeCell=room.bridgeCells.has(k);
        cells.push(room.border.has(k)||room.walls.has(k)?'b':room.water.has(k)&&(bridgeCell||!room.bridgeOpen(k))?'w':room.paths.has(k)||(!bridgeCell&&room.bridgeOpen(k))?'p':'g');
      }
      const colors=['sky','ground','path','water','far_forest','tree_lights'].map(element=>Array.from({length:256},(_,i)=>{
        const value=this.col(element,i);if(typeof value!=='string'||value.length>16)throw Error('floor palette value');return value;
      }));
      const key=JSON.stringify([width,height,room.index,Room.normalizeFloorMicrotile(room.floorMicrotile),cells.join(''),colors]);
      if(this.floorSnapshot&&this.floorSnapshot.key!==key)this.clearFloorSnapshot('inputs-changed');
      return key;
    }catch(error){this.clearFloorSnapshot('key-failed');if(this.lastFloorWork){this.lastFloorWork.keyFailures++;this.lastFloorWork.error=String(error?.message||error).slice(0,160)}return null}
  }

  get colorPolicy(){return StaticPainter.COLOR_POLICY}
  col(e,i){return this.luts.hex(e,i)}
  px(ctx,x,y,w,h,c,a=1){ctx.save();ctx.globalAlpha=a;ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h));ctx.restore()}
  dot(ctx,x,y,c,s=2,a=1){ctx.save();ctx.globalAlpha=a;ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,s/2,0,TAU);ctx.fill();ctx.restore()}
  glow(ctx,x,y,element,index,r=18,a=.26){ctx.save();ctx.globalCompositeOperation='screen';const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,this.col(element,index));g.addColorStop(.24,this.col(element,Math.max(0,index-26)));g.addColorStop(.70,this.col(element,Math.max(0,index-96))+'66');g.addColorStop(1,'#00000000');ctx.globalAlpha=a;ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.restore()}
  spriteScale(name,scale=1){return scale*((name.startsWith('flower_')&&!name.startsWith('flower_hd_'))?.62:1)}
  sprite(ctx,name,x,y,opts={}){if(!name||!this.art.regions[name])return[0,0];const info=this.art.tintInfo(name,this.luts,opts.element||null,opts.tintIndex??156),meta=this.art.regionMeta(name),scale=this.spriteScale(name,opts.scale??1),drawOpts={anchor:opts.anchor||'bottom',alpha:opts.alpha??1,flip:opts.flip||false,rot:opts.rot||0,scale,tint:info?.colour||null,tintStrength:opts.tintStrength??info?.strength??meta.tint_strength??0},wh=this.art.draw(ctx,name,x,y,null,null,drawOpts);if(this.materialNormalCtx)this.art.drawMap(this.materialNormalCtx,this.art.normalImg,name,x,y,wh[0],wh[1],drawOpts);if(this.materialSpecCtx)this.art.drawMap(this.materialSpecCtx,this.art.specImg,name,x,y,wh[0],wh[1],drawOpts);return wh}
  spriteSubrect(ctx,name,sx,sy,sw,sh,x,y,w,h,opts={}){if(!name||!this.art.regions[name])return[0,0];const info=this.art.tintInfo(name,this.luts,opts.element||null,opts.tintIndex??156),meta=this.art.regionMeta(name),drawOpts={anchor:opts.anchor||'bottom',alpha:opts.alpha??1,flip:opts.flip||false,rot:opts.rot||0,tint:info?.colour||null,tintStrength:opts.tintStrength??info?.strength??meta.tint_strength??0},wh=this.art.drawSubrect(ctx,name,sx,sy,sw,sh,x,y,w,h,drawOpts);if(this.materialNormalCtx)this.art.drawMapSubrect(this.materialNormalCtx,this.art.normalImg,name,sx,sy,sw,sh,x,y,w,h,drawOpts);if(this.materialSpecCtx)this.art.drawMapSubrect(this.materialSpecCtx,this.art.specImg,name,sx,sy,sw,sh,x,y,w,h,drawOpts);return wh}
  robotFrame(variant,frame='idle'){return this.art.roles.robot_variants?.[variant]?.[frame]||this.art.roles.robot_variants?.cream?.idle||'robot_warm'}
  baseTile(ctx,tx,ty,seed,type){
    const x=tx*TILE,y=ty*TILE,micro=Room.normalizeFloorMicrotile(this.microtile);
    let e='ground',lo=40,hi=116;if(type==='path'){e='path';lo=72;hi=160}else if(type==='water'){e='water';lo=38;hi=126}else if(type==='blocker'){e='ground';lo=25;hi=76}
    // v3.91 visual floor tessellation: 4px microtiles while collision stays 16px.
    for(let sy=0;sy<TILE;sy+=micro)for(let sx=0;sx<TILE;sx+=micro){const h=hash32(seed,sx+sy*17,3909),idx=lo+(h%Math.max(1,hi-lo));this.px(ctx,x+sx,y+sy,micro,micro,this.col(e,idx));
      for(let i=0;i<(type==='path'?6:type==='water'?4:5);i++){const q=hash32(h,i,1701),fx=x+sx+1+(q%(micro-2)),fy=y+sy+1+((q>>>8)%(micro-2)),fi=clamp(idx+((q>>>16)%84)-42,0,255);this.dot(ctx,fx,fy,this.col(e,fi),.65+((q>>>25)&1)*.55,.18+((q>>>27)&3)*.045)}
      if(type==='ground'||type==='blocker'){if((h%5)===0)this.px(ctx,x+sx+2,y+sy+micro-2,3,1,this.col('far_forest',105+(h%90)),.22);if((h%11)===0)this.dot(ctx,x+sx+micro-2,y+sy+2,this.col('tree_lights',120+(h%100)),.8,.23)}
      if(type==='path'){this.px(ctx,x+sx,y+sy,micro,1,this.col('path',Math.max(5,idx-36)),.38);if(h&1)this.px(ctx,x+sx+2,y+sy+4,Math.max(2,micro-3),1,this.col('path',Math.min(250,idx+28)),.13)}
      if(type==='water'){for(let i=0;i<2;i++){const q=hash32(h,i,77);this.px(ctx,x+sx+1,y+sy+2+i*3,4+(q%3),1,this.col('water',165+(q%75)),.20)}}
    }
  }
  drawBlockerSprites(ctx,room){const variants=this.art.roles.blocker_variants||this.art.roles.blockers||[],edgePlants=this.art.roles.foliage_v391||this.art.roles.foliage_mix||[],items=[];
    const add=(tx,ty,name,kind='blocker',seed=0,foreground=false)=>{if(!name)return;items.push({tx,ty,name,kind,seed,foreground,bottom:ty*TILE+TILE+((seed>>>8)%3)})};
    for(const key of room.border){const [tx,ty]=key.split(',').map(Number),seed=hash32(tx,ty,room.index+1661),pool=(edgePlants.length&&seed%5!==0)?edgePlants:variants,name=pool[seed%Math.max(1,pool.length)];add(tx,ty,name,'border',seed)}
    for(const key of room.walls){const [tx,ty]=key.split(',').map(Number),seed=hash32(tx,ty,room.index+811),style=room.blockerStyles[key]||{},name=style.sprite||variants[seed%Math.max(1,variants.length)];add(tx,ty,name,style.kind||'blocker',seed,!!style.sprite)}
    items.sort((a,b)=>a.bottom-b.bottom||a.tx-b.tx);
    for(const it of items){const x=it.tx*TILE+TILE/2,y=it.ty*TILE+TILE+2,tree=it.kind==='tree';if(tree){if((it.seed%17)===0)this.glow(ctx,x,y-9,'tree_lights',100+(it.seed%85),13,.045);continue}const drawName=it.name,[ww,wh]=this.art.worldSize(drawName),src=this.art.region(drawName),tall=it.foreground&&wh>=18&&wh>=ww*.55,flip=!!(it.seed&1);if(tall){const split=Math.max(1,Math.min(src[3]-1,Math.round(src[3]*BLOCKER_FOREGROUND_FRACTION))),bottomSrcH=src[3]-split,bottomH=wh*(bottomSrcH/src[3]);this.spriteSubrect(ctx,drawName,0,split,src[2],bottomSrcH,x,y,ww,bottomH,{anchor:'bottom',element:'blockers',tintIndex:145,tintStrength:.18,alpha:.94,flip})}else this.sprite(ctx,drawName,x,y,{anchor:'bottom',element:'blockers',tintIndex:145,tintStrength:.18,alpha:.94,flip,scale:1});if((it.seed%17)===0)this.glow(ctx,x,y-9,'tree_lights',100+(it.seed%85),13,.05)}
  }
  drawVegetationInterstitials(ctx,room){
    const roles=[...(this.art.roles.foliage_v391||[]),...(this.art.roles.foliage_mix||[])];if(!roles.length)return;
    const isVeg=(style)=>{const n=String(style?.sprite||'');return style?.kind!=='tree'&&(n.includes('foliage')||n.includes('bush')||n.includes('flower')||n.includes('leaf')||n.includes('grass'))};
    const rows=new Map();for(const key of room.walls){const st=room.blockerStyles[key]||{};if(!isVeg(st))continue;const [tx,ty]=key.split(',').map(Number);if(!rows.has(ty))rows.set(ty,new Set());rows.get(ty).add(tx)}
    for(let ty=1;ty<GRID_H-2;ty++){const a=rows.get(ty),b=rows.get(ty+1);if(!a||!b)continue;const xs=[...a].filter(x=>b.has(x)).sort((x,y)=>x-y);if(xs.length<4)continue;for(const tx of xs){const h=hash32(tx,ty,room.index+9981);if((h%5)===0||room.decorExclusions?.has(`${tx},${ty}`)||room.decorExclusions?.has(`${tx},${ty+1}`))continue;const name=roles[h%roles.length],x=tx*TILE+TILE/2+((h>>>9)%9)-4,y=(ty+1)*TILE+4+((h>>>15)%5)-2;this.sprite(ctx,name,x,y,{alpha:.90,element:'far_forest',scale:.70+((h>>>20)%18)/100,flip:!!(h&1),tintStrength:.07})}}
  }
  drawDecor(ctx,room){const objectiveRole=this.art.roles.objective||{},objectiveSprites=new Set((room.spec.objects||[]).map(o=>objectiveRole[o.kind]).filter(Boolean));
    // Generated decor is mutable/live so objective moves and suppression do not rebake the native room backing.
    // Explicit mounted lamps: every luminous head has a believable post/root base.
    const mounts=room.decorLamps||[],safeLamps=(this.art.roles.lamps||['lamp_blue']).filter(n=>!objectiveSprites.has(n)&&n.startsWith('lamp_'));for(let mi=0;mi<mounts.length;mi++){const m=mounts[mi],[x,y]=room.center(m.tile),wanted=m.lamp||'lamp_blue',lamp=objectiveSprites.has(wanted)?(safeLamps[mi%Math.max(1,safeLamps.length)]||'lamp_blue'):wanted;this.sprite(ctx,'orb_pillar',x,y+11,{alpha:.96,element:'blockers',scale:.92});this.px(ctx,x-1,y-25,2,28,this.col('tree_shadow',145),.42);this.sprite(ctx,lamp,x,y-18,{alpha:.98,element:'tree_lights',scale:.66});this.glow(ctx,x,y-29,'tree_lights',215,30,.24)}
  }
  drawRobots(ctx,room,state){const entries=room.decorRobots||[];for(let i=0;i<entries.length;i++){const d=entries[i];if(d.id&&state?.hasRobot(d.id))continue;const [x,y]=room.center(d.tile),name=this.robotFrame(d.variant||'cream','idle');this.sprite(ctx,name,x,y+10,{alpha:.96,element:'robot_faces',tintIndex:175+((i*19)%45),scale:.84});const [ow,oh]=this.art.worldSize(name),w=ow*.84,h=oh*.84;this.glow(ctx,x,y+8-h*.5,'robot_faces',205+(i*17)%38,16,.10)}}
  drawEditorDecor(ctx,room){for(const d of room.editorDecor||[]){const name=d.sprite;if(!name||!this.art.regions[name])continue;const meta=this.art.regionMeta(name),element=d.element||meta.element||'far_forest',scale=clamp(Number(d.scale??1),.25,4),alpha=clamp(Number(d.alpha??1),0,1),x=Number(d.x)||0,y=Number(d.y)||0;this.sprite(ctx,name,x,y,{anchor:'bottom',element,scale,alpha,flip:!!d.flip,rot:Number(d.rot)||0,tintIndex:d.tint_index??156,tintStrength:d.tint_strength??meta.tint_strength??.07});const g=d.glow;if(g)this.glow(ctx,x+Number(g.dx||0),y+Number(g.dy||0),g.element||element,Number(g.index??180),Number(g.radius??18),Number(g.alpha??.18))}}
  drawGates(ctx,room,state){const draw=(side,f,open)=>{if(!side)return;const t=room.doorTile(side,f,1),[x,y]=room.center(t),[gw,gh]=this.art.worldSize('gate');if(open){this.glow(ctx,x,y,'tree_lights',238,44,.31);this.sprite(ctx,'gate',x,y+gh*.42,{alpha:1,element:'blockers',tintStrength:.055});}else{this.sprite(ctx,'gate',x,y+gh*.42,{alpha:.82,element:'tree_shadow',tintIndex:138,tintStrength:.34});this.glow(ctx,x,y,'blockers',86,20,.10);}};draw(room.spec.previous_side,room.spec.previous_fraction,true);draw(room.spec.next_side,room.spec.next_fraction,state.roomComplete(room.spec))}
  patternDecor(ctx,room,state){const p=room.spec.pattern||room.spec.key,done=room.spec.objects.filter(o=>state.isDone(o.object_id)).length,cx=W/2,cy=PLAY_H*.54,skip=id=>room.patternExclusions?.has(id);
    if(p==='nest'&&!skip('nest:swirl')){this.sprite(ctx,'swirl_large',cx,cy+25,{anchor:'center',scale:1.3,alpha:.40,element:'moth_spark',tintStrength:.025});this.glow(ctx,cx,cy,'moth_spark',232,54,.16)}
    if(p==='lane'){for(const [i,x,n] of [[0,145,'candelabra_small'],[1,320,'candelabra_wide'],[2,495,'candelabra_small']])if(!skip(`lane:lamp:${i}`)){this.sprite(ctx,n,x,125,{alpha:.98,element:'tree_lights'});this.glow(ctx,x,100,'tree_lights',220,30,.24)}}
    // Bridge stage presentation is mutable/live; static backing remains stage-invariant.
    if(p==='ferns'){for(let i=0;i<10;i++){if(skip(`ferns:${i}`))continue;const a=i/10*TAU,r=75,n=(this.art.roles.decor_plants||[])[i%Math.max(1,(this.art.roles.decor_plants||[]).length)];if(n)this.sprite(ctx,n,cx+Math.cos(a)*r,cy+Math.sin(a)*r*.56+22,{element:'far_forest'})}}
    if(p==='home'&&!skip('home:orb')){const n=(this.art.roles.objective?.beacon==='orb_green')?'orb_magenta':'orb_green';this.sprite(ctx,n,cx+82,cy+29,{anchor:'center',element:'discoveries'});this.glow(ctx,cx+82,cy+29,'discoveries',235,30,.28)}
    if(p==='orchard'){for(let i=0;i<4;i++){if(skip(`orchard:lamp:${i}`))continue;const x=150+i*115,n='candelabra_small';this.sprite(ctx,n,x,103,{element:'discoveries'})}}
    if(p==='battery'){const orbs=['orb_magenta','orb_green','orb_orange','orb_cyan','orb_purple'];for(let i=0;i<orbs.length;i++){if(skip(`battery:orb:${i}`))continue;const a=i/orbs.length*TAU-.5,r=82,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.52;this.sprite(ctx,orbs[i],x,y,{anchor:'center',element:'stars'})}}
    // Dawn orb/swirl are state-dependent and render through the mutable presentation layer.
    if(p==='garden'){const names=['bush_yellow','bush_blue','bush_pair','flower_pink','flower_blue','flower_bush'];for(let i=0;i<24;i++){if(skip(`garden:${i}`))continue;const seed=hash32(i,room.index,440),x=42+(seed%555),y=72+((seed>>>8)%175),n=names[i%names.length];this.sprite(ctx,n,x,y+18,{element:'far_forest',alpha:.9})}}
  }
  persistentObjective(ctx,obj,x,y,roomDone){if(obj.kind==='pip')return;let n=(this.art.roles.objective||{})[obj.kind];if(n){this.sprite(ctx,n,x,y+12,{element:'discoveries',alpha:.97});this.glow(ctx,x,y,'discoveries',225,obj.kind==='dawn'?50:26,.26)}if(roomDone)this.glow(ctx,x,y,'discoveries',245,23,.14)}
  // Metadata-only replay of unchanged color overlays. The returned
  // AABBs are logical, whole-primitive geometry, never alpha-trimmed bounds.
  // Native projection, output intersection, alignment and work gates belong
  // to the planner. Any invalid/unbounded metadata must select a full refresh.
  staticOverlayBounds(room,state){
    const invalid=()=>{throw new Error('Invalid static overlay bounds context')};
    const maxCells=GRID_W*GRID_H,maxPrimitives=4096;
    if(!room?.spec||!this.art?.roles||!this.art.regions||typeof this.art.region!=='function'||typeof this.art.worldSize!=='function'||typeof state?.isDone!=='function'||typeof this.drawFooter!=='function')invalid();
    // Bound traversal before the production methods create their temporary
    // sorted wall lists, vegetation role list or objective substitutions.
    for(const cells of [room.border,room.walls]){
      if(Object.prototype.toString.call(cells)!=='[object Set]'||cells.size>maxCells)invalid();
      for(const key of cells){
        if(typeof key!=='string'||!/^(0|[1-9]\d*),(0|[1-9]\d*)$/.test(key))invalid();
        const [x,y]=key.split(',').map(Number);if(x>=GRID_W||y>=GRID_H)invalid();
      }
    }
    const lamps=room.decorLamps||[],objects=room.spec.objects||[];
    if(!Array.isArray(lamps)||lamps.length>maxCells||!Array.isArray(objects)||objects.length>maxCells)invalid();
    for(const lamp of lamps)if(!lamp||!Array.isArray(lamp.tile)||lamp.tile.length!==2||!lamp.tile.every(Number.isFinite))invalid();
    for(const object of objects)if(!object||typeof object.kind!=='string')invalid();
    for(const key of ['foliage_v391','foliage_mix','blocker_variants','blockers','decor_plants','lamps']){
      const names=this.art.roles[key];if(names!=null&&(!Array.isArray(names)||names.length>maxCells||names.some(name=>typeof name!=='string')))invalid();
    }
    const bounds=[],recorder=Object.create(this);let primitives=0;
    const emit=(x0,y0,x1,y1,alpha=1)=>{
      if(++primitives>maxPrimitives||![x0,y0,x1,y1,alpha].every(Number.isFinite)||alpha<0||alpha>1)invalid();
      const left=Math.min(x0,x1),top=Math.min(y0,y1),right=Math.max(x0,x1),bottom=Math.max(y0,y1);
      if(alpha>0&&left<right&&top<bottom)bounds.push(Object.freeze({x0:left,y0:top,x1:right,y1:bottom}));
    };
    const quad=(x,y,w,h,opts={})=>{
      const rotation=opts.rot||0,anchor=opts.anchor||'bottom',alpha=opts.alpha??1;
      if(![x,y,w,h,rotation].every(Number.isFinite)||w<=0||h<=0||typeof anchor!=='string')invalid();
      const top=anchor==='bottom'?-h:anchor==='top'?0:-h/2,flip=opts.flip?-1:1,co=Math.cos(rotation),si=Math.sin(rotation);
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      for(const [u,v] of [[-w/2,top],[w/2,top],[-w/2,top+h],[w/2,top+h]]){
        const px=x+u*flip*co-v*si,py=y+u*flip*si+v*co;
        x0=Math.min(x0,px);y0=Math.min(y0,py);x1=Math.max(x1,px);y1=Math.max(y1,py);
      }
      emit(x0,y0,x1,y1,alpha);return[w,h];
    };
    recorder.sprite=(_ctx,name,x,y,opts={})=>{
      if(!name||!recorder.art.regions[name])return[0,0];
      const scale=recorder.spriteScale(name,opts.scale??1);if(!Number.isFinite(scale)||scale<=0)invalid();
      const [w,h]=recorder.art.worldSize(name,scale);return quad(x,y,w,h,opts);
    };
    recorder.spriteSubrect=(_ctx,name,sx,sy,sw,sh,x,y,w,h,opts={})=>{
      if(!name||!recorder.art.regions[name])return[0,0];
      if(![sx,sy,sw,sh].every(Number.isFinite)||sw<=0||sh<=0)invalid();
      return quad(x,y,w,h,opts);
    };
    recorder.glow=(_ctx,x,y,_element,_index,r=18,alpha=.26)=>{
      if(![x,y,r].every(Number.isFinite)||r<0)invalid();emit(x-r,y-r,x+r,y+r,alpha);
    };
    recorder.px=(_ctx,x,y,w,h,_colour,alpha=1)=>{
      if(![x,y,w,h].every(Number.isFinite))invalid();
      emit(Math.floor(x),Math.floor(y),Math.floor(x)+Math.ceil(w),Math.floor(y)+Math.ceil(h),alpha);
    };
    recorder.dot=(_ctx,x,y,_colour,size=2,alpha=1)=>{
      if(![x,y,size].every(Number.isFinite)||size<0)invalid();emit(x-size/2,y-size/2,x+size/2,y+size/2,alpha);
    };
    recorder.col=()=>'';recorder.materialNormalCtx=null;recorder.materialSpecCtx=null;recorder.lastMaterialMaps=null;
    for(const method of ['patternDecor','drawBlockerSprites','drawVegetationInterstitials','drawDecor'])recorder[method](null,room,state);
    // Replay the real footer authority for sampled sprites. The footer's
    // unfiltered background gradient, stripe, panel and stroke are intentionally
    // not whole-sprite geometry: they retain their original bounded clip path.
    recorder.px=()=>{};
    const footerContext={createLinearGradient:()=>({addColorStop(){}}),fillRect(){},strokeRect(){}};
    recorder.drawFooter(footerContext);
    return Object.freeze(bounds);
  }
  drawFooter(ctx){
    const ui=ctx.createLinearGradient(0,PLAY_H,0,H);ui.addColorStop(0,this.col('ui',14));ui.addColorStop(1,this.col('ui',4));ctx.fillStyle=ui;ctx.fillRect(0,PLAY_H,W,BOTTOM_H);this.px(ctx,0,PLAY_H,W,2,this.col('ui',105),.7);this.px(ctx,8,PLAY_H+7,W-16,BOTTOM_H-14,this.col('ui',24),.92);ctx.strokeStyle=this.col('ui',88);ctx.lineWidth=1.5;ctx.strokeRect(8.5,PLAY_H+7.5,W-17,BOTTOM_H-15);this.sprite(ctx,'gear',W-31,H-17,{anchor:'bottom',alpha:.42,element:'ui'});this.sprite(ctx,'orb_cyan',28,H-18,{anchor:'bottom',alpha:.38,element:'ui'});
  }
  build(room,state,renderW=W,renderH=H){return this.buildSurface(room,state,renderW,renderH,null)}
  buildPatch(room,state,renderW,renderH,region){
    const raster={...region,x:region.rasterX??region.x,y:region.rasterY??region.y,width:region.rasterWidth??region.width,height:region.rasterHeight??region.height};
    return this.buildSurface(room,state,renderW,renderH,raster);
  }
  buildSurface(room,state,renderW,renderH,region){
    // Full and partial draws share primitives. Scaled partial draws retain
    // the full native target dimensions as well as its origin: the GPU's device
    // projection depends on the target, independently of the Canvas2D matrix.
    const r=region||{x:0,y:0,width:renderW,height:renderH,tx0:0,ty0:0,tx1:GRID_W,ty1:GRID_H},phase=region?'static.patch':'static.full';
    const canvasX=region?(r.canvasX??r.x):0,canvasY=region?(r.canvasY??r.y):0,canvasWidth=r.canvasWidth??r.width,canvasHeight=r.canvasHeight??r.height;
    const allocation=this.lastScratchAllocation={attempts:0,count:0,pixels:0,maxMapPixels:0,peakBytes:0};
    const sync=this.lastColorSync={attempts:0,reads:0,pixels:0,ms:0};
    const floorWork=this.lastFloorWork={contract:StaticPainter.FLOOR_SNAPSHOT_CONTRACT,mode:region?'patch':this.floorSnapshotEnabled?'cold':'reference',tileCalls:0,cacheHits:0,cacheMisses:0,keyFailures:0,captureAttempts:0,captureFailures:0,captureReadbackPixels:0,captureAttemptPixels:0,copyAttempts:0,copyFailures:0,copiedBytes:0,cacheBytesBefore:this.floorSnapshot?.pixels.data.byteLength||0,cacheBytesAfter:0};
    let copyFailed=false;
    const allocate=()=>{allocation.attempts++;const canvas=new OffscreenCanvas(canvasWidth,canvasHeight),pixels=canvasWidth*canvasHeight;allocation.count++;allocation.pixels+=pixels;allocation.maxMapPixels=Math.max(allocation.maxMapPixels,pixels);allocation.peakBytes=allocation.pixels*4;return canvas};
    let c=null,normalCanvas=null,specCanvas=null,ctx,bctx,sctx;this.lastMaterialMaps=null;this.microtile=Room.normalizeFloorMicrotile(room.floorMicrotile);
    try{
      perfMeasure(phase+'.scratch',()=>{
        c=allocate();ctx=c.getContext('2d',{alpha:false,willReadFrequently:false});
        // Terrain-only deltas cannot change material pixels: baseTile, sky and
        // footer paint color only, and the planner verifies every static sprite
        // dependency. Keep the already qualified normal/specular GPU textures.
        // Repainting unchanged atlas sprites on a translated canvas can change
        // subpixel filtering, even when the source and logical transform agree.
        if(!region){normalCanvas=allocate();specCanvas=allocate();bctx=normalCanvas.getContext('2d',{alpha:true});sctx=specCanvas.getContext('2d',{alpha:true})}
        // The native clip bounds explicit redraw work. Allocation/initialization
        // can touch the full color capacity and is accounted separately.
        for(const x of [ctx,bctx,sctx].filter(Boolean)){
          x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.save();
          if(region?.canvasMode==='native-clip'){x.beginPath();x.rect(r.x,r.y,r.width,r.height);x.clip()}
          if(region&&(canvasX||canvasY))x.translate(-canvasX,-canvasY);
          x.scale(renderW/W,renderH/H);
        }
      });
      this.materialNormalCtx=bctx;this.materialSpecCtx=sctx;
      perfMeasure(phase+'.floor',()=>{
        const snapshotKey=!region?this.floorSnapshotKey(room,renderW,renderH):null;
        const sky=ctx.createLinearGradient(0,0,0,PLAY_H);sky.addColorStop(0,this.col('sky',4));sky.addColorStop(.55,this.col('sky',19));sky.addColorStop(1,this.col('ground',30));ctx.fillStyle=sky;ctx.fillRect(0,0,W,PLAY_H);
        if(snapshotKey&&this.floorSnapshot?.key===snapshotKey){
          floorWork.copyAttempts++;
          try{perfMeasure(phase+'.floor-snapshot-copy',()=>ctx.putImageData(this.floorSnapshot.pixels,0,0))}
          catch(error){copyFailed=true;floorWork.copyFailures++;floorWork.error=String(error?.message||error).slice(0,160);this.clearFloorSnapshot('copy-failed');throw error}
          floorWork.cacheHits++;floorWork.mode='snapshot';floorWork.copiedBytes=this.floorSnapshot.pixels.data.byteLength;
          // Keep the selected in-bounds row synchronization policy on reuse.
          for(let ty=r.ty0;ty<r.ty1;ty++)if(r.tx0<r.tx1)perfMeasure(phase+'.color-sync',()=>{
            sync.attempts++;const start=performance.now();
            try{ctx.getImageData(0,0,1,1);sync.reads++;sync.pixels++}
            finally{sync.ms+=performance.now()-start}
          });
          return;
        }
        // Neighboring floor cells are replayed in their original row-major order;
        // microtile strokes can extend beyond the cell which owns them.
        for(let ty=r.ty0;ty<r.ty1;ty++){
          for(let tx=r.tx0;tx<r.tx1;tx++){floorWork.tileCalls++;const k=`${tx},${ty}`,seed=hash32(tx,ty,room.index+311),bridgeCell=room.bridgeCells.has(k);if(room.border.has(k)||room.walls.has(k))this.baseTile(ctx,tx,ty,seed,'blocker');else if(room.water.has(k)&&(bridgeCell||!room.bridgeOpen(k)))this.baseTile(ctx,tx,ty,seed,'water');else if(room.paths.has(k)||(!bridgeCell&&room.bridgeOpen(k)))this.baseTile(ctx,tx,ty,seed,'path');else this.baseTile(ctx,tx,ty,seed,'ground')}
          // End each painted floor row before later commands can be batched with
          // it. The one native pixel is discarded; this is synchronization, not
          // a color source. Explicit false keeps the creation policy distinct
          // from Chromium's omitted-hint repeated-readback heuristic.
          if(r.tx0<r.tx1)perfMeasure(phase+'.color-sync',()=>{
            sync.attempts++;const start=performance.now();
            try{ctx.getImageData(0,0,1,1);sync.reads++;sync.pixels++}
            finally{sync.ms+=performance.now()-start}
          });
        }
        if(snapshotKey){
          floorWork.cacheMisses++;floorWork.captureAttempts++;floorWork.captureAttemptPixels+=renderW*renderH;
          try{
            const pixels=perfMeasure(phase+'.floor-snapshot-capture',()=>ctx.getImageData(0,0,renderW,renderH));
            floorWork.captureReadbackPixels+=renderW*renderH;
            if(pixels.width!==renderW||pixels.height!==renderH||pixels.data.byteLength!==renderW*renderH*4||pixels.data.byteLength>StaticPainter.FLOOR_SNAPSHOT_MAX_BYTES)throw Error('floor snapshot capacity');
            this.floorSnapshot={key:snapshotKey,width:renderW,height:renderH,pixels};this.floorSnapshotReason=null;
          }catch(error){
            // The original selected-policy floor is already complete. Failure of
            // this optional future-use readback cannot invalidate that surface.
            floorWork.captureFailures++;floorWork.error=String(error?.message||error).slice(0,160);this.clearFloorSnapshot('capture-failed');
          }
        }
      });
      // Static overlays may reach across many cells. Replaying all of them into
      // the small clipped color surface preserves sorting and glows. Material
      // contexts are present only for a full build, including every fallback.
      perfMeasure(phase+'.overlays-materials',()=>{this.patternDecor(ctx,room,state);this.drawBlockerSprites(ctx,room);this.drawVegetationInterstitials(ctx,room);this.drawDecor(ctx,room)});
      // editor_decor, recruitable robots, completed objectives, gates and bridge/progression presentation are live mutable content.
      // Footer sprites affect color only, including a patch crossing PLAY_H.
      this.materialNormalCtx=null;this.materialSpecCtx=null;bctx?.restore();sctx?.restore();
      perfMeasure(phase+'.footer',()=>this.drawFooter(ctx));
      ctx.restore();this.lastMaterialMaps=region?null:{normal:normalCanvas,spec:specCanvas};return c;
    }catch(err){
      releaseCanvasBacking(c);releaseCanvasBacking(normalCanvas);releaseCanvasBacking(specCanvas);this.clearFloorSnapshot('build-failed');
      if(!copyFailed)throw err;
      // A failed copy may have partly changed its destination. Discard every
      // surface and retry the unchanged primitives on fresh surfaces once.
      const enabled=this.floorSnapshotEnabled;this.floorSnapshotEnabled=false;
      try{return this.buildSurface(room,state,renderW,renderH,region)}
      finally{
        this.floorSnapshotEnabled=enabled;
        const nextAllocation=this.lastScratchAllocation,nextSync=this.lastColorSync,nextWork=this.lastFloorWork;
        if(nextAllocation!==allocation)this.lastScratchAllocation={attempts:allocation.attempts+nextAllocation.attempts,count:allocation.count+nextAllocation.count,pixels:allocation.pixels+nextAllocation.pixels,maxMapPixels:Math.max(allocation.maxMapPixels,nextAllocation.maxMapPixels),peakBytes:Math.max(allocation.peakBytes,nextAllocation.peakBytes)};
        if(nextSync!==sync)this.lastColorSync={attempts:sync.attempts+nextSync.attempts,reads:sync.reads+nextSync.reads,pixels:sync.pixels+nextSync.pixels,ms:sync.ms+nextSync.ms};
        if(nextWork!==floorWork){
          for(const key of ['tileCalls','cacheHits','cacheMisses','keyFailures','captureAttempts','captureFailures','captureReadbackPixels','captureAttemptPixels','copyAttempts','copyFailures','copiedBytes'])nextWork[key]+=floorWork[key];
          nextWork.mode='copy-failure-reference-repair';nextWork.cacheBytesBefore=floorWork.cacheBytesBefore;nextWork.error=floorWork.error;
        }
      }
    }
    finally{floorWork.cacheBytesAfter=this.floorSnapshot?.pixels.data.byteLength||0;this.materialNormalCtx=null;this.materialSpecCtx=null}
  }
}

class SpriteAtlas{
  constructor(spriteData){this.spriteData=spriteData||{sprites:{}};this.canvas=new OffscreenCanvas(512,256);this.ctx=this.canvas.getContext('2d');this.ctx.clearRect(0,0,512,256);this.s={};this.build()}
  add(name,x,y,w,h,draw){const c=this.ctx;c.save();c.translate(x,y);c.fillStyle='#fff';draw(c,w,h);c.restore();this.s[name]={x,y,w,h,u0:x/512,v0:y/256,u1:(x+w)/512,v1:(y+h)/256}}
  build(){let x=0,y=0;const next=(name,w,h,fn)=>{if(x+w>500){x=0;y+=32}this.add(name,x,y,w,h,fn);x+=w+4};
    next('spark',12,12,(c,w,h)=>{c.fillRect(5,0,2,12);c.fillRect(0,5,12,2);c.fillRect(3,3,6,6)});
    next('orb',16,16,(c)=>{c.beginPath();c.arc(8,8,6,0,TAU);c.fill()});
    next('grassBlade',8,20,(c)=>{c.beginPath();c.moveTo(1,19);c.quadraticCurveTo(3,9,4,1);c.quadraticCurveTo(6,10,7,19);c.closePath();c.fill()});
    next('grassTuft',20,20,(c)=>{const blade=(x,y0,tipX,tipY,w)=>{c.beginPath();c.moveTo(x-w,y0);c.quadraticCurveTo((x+tipX)*.5,12,tipX,tipY);c.quadraticCurveTo((x+tipX)*.5,13,x+w,y0);c.closePath();c.fill()};blade(10,19,10,1,2.0);blade(7,19,3,6,1.8);blade(13,19,17,5,1.8);blade(5,19,1,10,1.5);blade(15,19,19,9,1.5)});
    next('grassChunk',18,22,(c)=>{const leaf=(x0,y0,x1,y1,w)=>{c.beginPath();c.moveTo(x0-w,y0);c.quadraticCurveTo(x1-w*.25,(y0+y1)*.52,x1,y1);c.quadraticCurveTo(x1+w*.28,(y0+y1)*.55,x0+w,y0);c.closePath();c.fill()};c.fillRect(3,17,12,4);leaf(6,19,4,4,2.8);leaf(9,20,9,1,3.1);leaf(12,19,15,5,2.8)});
    next('grassFrond',22,23,(c)=>{c.fillRect(5,18,12,4);const leaf=(bx,by,tx,ty,w)=>{c.beginPath();c.moveTo(bx-w,by);c.quadraticCurveTo((bx+tx)*.5-w*.3,(by+ty)*.5,tx,ty);c.quadraticCurveTo((bx+tx)*.5+w*.3,(by+ty)*.5,bx+w,by);c.closePath();c.fill()};leaf(9,19,3,7,3.0);leaf(11,19,11,2,3.5);leaf(13,19,19,7,3.0);leaf(7,20,2,13,2.4);leaf(15,20,20,12,2.4)});
    next('grassBush',24,19,(c)=>{c.fillRect(3,14,18,4);for(const [x,y,r] of [[6,12,5],[11,9,6],[17,11,5],[9,14,5],[15,14,5]]){c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}});
    next('guide',20,20,(c)=>{c.beginPath();c.arc(9,10,7,0,TAU);c.fill();c.globalCompositeOperation='destination-out';c.beginPath();c.arc(13,7,6,0,TAU);c.fill();c.globalCompositeOperation='source-over';c.fillRect(3,15,3,2);c.fillRect(14,14,2,2)});
    for(let v=0;v<4;v++)next('moth'+v,22,16,(c)=>{c.fillRect(10,4,2,8);c.fillRect(9,2,4,3);if(v&1){c.fillRect(2,3,7,5);c.fillRect(13,2,7,5);c.fillRect(4,8,5,4);c.fillRect(13,8,5,4)}else{c.fillRect(1,5,8,4);c.fillRect(13,5,8,4);c.fillRect(4,1,5,4);c.fillRect(13,1,5,4)}c.fillRect(7,0,2,2);c.fillRect(13,0,2,2)});
    next('pip',18,18,(c)=>{c.fillRect(7,1,4,3);c.fillRect(4,5,10,9);c.fillRect(2,7,2,5);c.fillRect(14,7,2,5);c.fillRect(5,14,3,3);c.fillRect(10,14,3,3);c.clearRect(6,8,2,2);c.clearRect(10,8,2,2)});
    next('robot',18,18,(c)=>{c.fillRect(6,1,6,3);c.fillRect(3,5,12,9);c.fillRect(1,7,2,5);c.fillRect(15,7,2,5);c.fillRect(5,14,3,3);c.fillRect(10,14,3,3);c.clearRect(6,8,2,2);c.clearRect(10,8,2,2)});
    next('lampObj',18,22,(c)=>{c.fillRect(8,8,2,12);c.fillRect(4,18,10,3);c.fillRect(4,2,10,8);c.clearRect(6,4,6,4)});
    next('rivetObj',16,16,(c)=>{c.fillRect(6,1,4,14);c.fillRect(1,6,14,4);c.fillRect(4,4,8,8)});
    next('bellObj',18,18,(c)=>{c.fillRect(6,2,6,2);c.fillRect(4,4,10,9);c.fillRect(2,12,14,3);c.fillRect(8,15,2,2)});
    next('starObj',18,18,(c)=>{c.fillRect(8,0,2,18);c.fillRect(0,8,18,2);c.fillRect(4,4,10,10);c.clearRect(0,0,5,5);c.clearRect(13,0,5,5);c.clearRect(0,13,5,5);c.clearRect(13,13,5,5)});
    next('beaconObj',20,20,(c)=>{c.beginPath();c.arc(10,10,8,0,TAU);c.fill();c.clearRect(7,7,6,6);c.fillRect(9,0,2,20);c.fillRect(0,9,20,2)});
    // External sprite silhouettes: relay_moth_sprites.json remains the shape authority.
    for(const [name,rows] of Object.entries(this.spriteData.sprites||{})){if(this.s[name])continue;const cols=Math.max(...rows.map(r=>r.length));const sw=cols*2,sh=rows.length*2;next(name,sw,sh,(c)=>{for(let yy=0;yy<rows.length;yy++)for(let xx=0;xx<rows[yy].length;xx++)if(rows[yy][xx]!=='.')c.fillRect(xx*2,yy*2,2,2)})}
  }
}


class GLRenderer{
  constructor(canvas,atlas,hdArt,bumpImg=null,specImg=null,normalImg=null,settings=GRAPHICS_DEFAULTS){
    this.c=canvas;this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,premultipliedAlpha:false,powerPreference:'high-performance'});
    if(!this.gl)throw new Error('WebGL2 is required for Pretty Graphics Edition 4.15');this.atlas=atlas;this.hdArt=hdArt;this.bumpImg=bumpImg;this.specImg=specImg;this.normalImg=normalImg;this.nativeW=W;this.nativeH=H;this.requestedNativeW=W;this.requestedNativeH=H;this.renderScale=1;this.maxTextureSize=this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE)||8192;this.mainLightPos=[W*.5,H*.5];this.bumpStrength=1.80;this.specularStrength=.55;this.fxIntensity=1;this.profileWorkEnabled=false;this.frameWork=null;this.configureQuality(settings);this.init();
    this.surfaceFX=null;try{if(globalThis.RelaySurfaceFX?.SurfaceFX)this.surfaceFX=new globalThis.RelaySurfaceFX.SurfaceFX(this.gl,{logicalWidth:W,logicalHeight:H,playHeight:PLAY_H,measure:perfMeasure})}catch(e){console.error('SurfaceFX unavailable; 3.99 fallback retained',e)}
    this.foliageFX=null;try{if(globalThis.RelayFoliageFX?.FoliageFX)this.foliageFX=new globalThis.RelayFoliageFX.FoliageFX(this.gl,{logicalWidth:W,logicalHeight:H,manifest:this.hdArt.manifest})}catch(e){console.error('FoliageFX unavailable; subsystem disabled without gameplay impact',e)}
  }
  shader(type,src){const g=this.gl,shader=g.createShader(type);g.shaderSource(shader,src);g.compileShader(shader);if(!g.getShaderParameter(shader,g.COMPILE_STATUS)){const err=g.getShaderInfoLog(shader);g.deleteShader(shader);throw new Error(err)}return shader}
  program(v,f){const g=this.gl,p=g.createProgram();let vs=null,fs=null;try{vs=this.shader(g.VERTEX_SHADER,v);fs=this.shader(g.FRAGMENT_SHADER,f);g.attachShader(p,vs);g.attachShader(p,fs);g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));return p}catch(e){g.deleteProgram(p);throw e}finally{if(vs)g.deleteShader(vs);if(fs)g.deleteShader(fs)}}
  setupTex(t,filter=null){const g=this.gl;g.bindTexture(g.TEXTURE_2D,t);const f=filter??g.NEAREST;g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,f);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,f);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)}
  makeTarget(w,h,filter=null){
    const g=this.gl,tex=g.createTexture();let fbo=null;
    try{this.setupTex(tex,filter??g.NEAREST);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);fbo=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw new Error('WebGL framebuffer incomplete');return {tex,fbo,w,h}}
    catch(error){if(fbo)g.deleteFramebuffer(fbo);if(tex)g.deleteTexture(tex);throw error}
  }
  deleteTarget(t){if(!t)return;const g=this.gl;g.deleteTexture(t.tex);g.deleteFramebuffer(t.fbo)}
  init(){const g=this.gl;g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);
    this.quadProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision mediump float;uniform sampler2D uTex;in vec2 vUV;out vec4 o;void main(){o=texture(uTex,vUV);}`);
    this.bgMaterialProg=this.program(RelaySpriteMaterial.quadVertex,RelaySpriteMaterial.background);
    this.spriteProg=this.program(`#version 300 es
      precision mediump float;in vec2 aPos;in vec2 aUV;in vec4 aColor;out vec2 vUV;out vec4 vColor;
      void main(){vec2 p=vec2(aPos.x/${W.toFixed(1)}*2.0-1.0,1.0-aPos.y/${H.toFixed(1)}*2.0);gl_Position=vec4(p,0,1);vUV=aUV;vColor=aColor;}`,
      `#version 300 es
      precision mediump float;uniform sampler2D uTex;in vec2 vUV;in vec4 vColor;out vec4 o;void main(){float a=texture(uTex,vUV).a;o=vec4(vColor.rgb,vColor.a*a);}`);
    this.hdProg=this.program(RelaySpriteMaterial.vertex,RelaySpriteMaterial.fragment('hd'));
    this.hdFlatProg=this.program(RelaySpriteMaterial.vertex,RelaySpriteMaterial.fragment('flat'));
    this.hdTintProg=this.program(RelaySpriteMaterial.vertex,RelaySpriteMaterial.fragment('tint'));
    this.mutableHDProg=this.program(RelaySpriteMaterial.mutableVertex,RelaySpriteMaterial.fragment('mutable'));
    this.brightProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision highp float;uniform sampler2D uTex;uniform float uThreshold;in vec2 vUV;out vec4 o;
      void main(){vec3 c=texture(uTex,vUV).rgb;float b=dot(c,vec3(.2126,.7152,.0722));float x=max(b-uThreshold,0.0);float knee=.12;float k=(x*x)/(x+knee+1e-4);float scale=k/max(b,1e-3);o=vec4(c*scale,1.0);}`);
    this.blurProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision highp float;uniform sampler2D uTex;uniform vec2 uDir;in vec2 vUV;out vec4 o;
      void main(){vec3 c=texture(uTex,vUV).rgb*.227027;c+=texture(uTex,vUV+uDir*1.384615).rgb*.316216;c+=texture(uTex,vUV-uDir*1.384615).rgb*.316216;c+=texture(uTex,vUV+uDir*3.230769).rgb*.070270;c+=texture(uTex,vUV-uDir*3.230769).rgb*.070270;o=vec4(c,1.0);}`);
    const lightVertex=`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,lightFragment=`#version 300 es
      precision highp float;const int MAX_LIGHTS=16;uniform int uLightCount;uniform vec2 uLightPos[MAX_LIGHTS];uniform vec3 uLightColor[MAX_LIGHTS];uniform float uLightRadius[MAX_LIGHTS];uniform float uLightIntensity[MAX_LIGHTS];uniform vec2 uLogicalSize;uniform float uAmbient;in vec2 vUV;out vec4 o;
      void main(){vec2 p=vec2(vUV.x*uLogicalSize.x,(1.0-vUV.y)*uLogicalSize.y);vec3 l=vec3(uAmbient);for(int i=0;i<MAX_LIGHTS;i++){if(i>=uLightCount)break;float d=distance(p,uLightPos[i]);float r=max(1.0,uLightRadius[i]);float q=d/r;float f=exp(-2.35*q*q)*uLightIntensity[i]/(1.0+.08*q*q);l+=uLightColor[i]*f;}o=vec4(clamp(l,0.0,1.0),1.0);}`;
    // Preserve the exact reference program. With finite, nonnegative light
    // contributions, later additions cannot change an already clamped pixel.
    this.lightProg=this.program(lightVertex,lightFragment);
    this.initLightOptimization(lightVertex,lightFragment);
    this.shadowProg=this.program(`#version 300 es
      precision mediump float;in vec2 aPos;in float aAlpha;out float vAlpha;out vec2 vWorld;void main(){vec2 p=vec2(aPos.x/${W.toFixed(1)}*2.0-1.0,1.0-aPos.y/${H.toFixed(1)}*2.0);gl_Position=vec4(p,0,1);vAlpha=aAlpha;vWorld=aPos;}`,
      `#version 300 es
      precision mediump float;uniform float uAlpha;uniform sampler2D uWaterMask;uniform vec2 uLogicalSize;in float vAlpha;in vec2 vWorld;out vec4 o;void main(){vec2 uv=vec2(vWorld.x/uLogicalSize.x,1.0-vWorld.y/uLogicalSize.y);if(texture(uWaterMask,clamp(uv,vec2(0),vec2(1))).r>.02)discard;float a=clamp(uAlpha*vAlpha,0.0,1.0);o=vec4(a,a,a,a);}`);
    this.shadowCompositeProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision mediump float;uniform sampler2D uShadow;in vec2 vUV;out vec4 o;void main(){float m=texture(uShadow,vUV).r;m=pow(clamp(m,0.0,1.0),.88);o=vec4(0.0,0.0,0.0,m);}`);
    this.postProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision highp float;uniform sampler2D uScene;uniform sampler2D uBloom;uniform sampler2D uLight;uniform vec3 uGrade;uniform float uBloomOn;uniform float uBloomIntensity;uniform float uSaturation;uniform float uGradeMix;uniform float uVignette;uniform float uGrain;uniform float uExposure;uniform float uLightingOn;uniform float uBrightness;uniform float uContrast;uniform float uGamma;uniform float uTemperature;uniform float uTint;uniform float uShadowLift;uniform float uHighlightGain;in vec2 vUV;out vec4 o;
      float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
      void main(){vec3 c=texture(uScene,vUV).rgb;vec3 b=texture(uBloom,vUV).rgb;vec3 lmap=texture(uLight,vUV).rgb;c*=mix(vec3(1.0),lmap,uLightingOn);c+=b*uBloomIntensity*uBloomOn;float l=lum(c);c=mix(vec3(l),c,uSaturation);c=mix(c,c*uGrade*1.25,uGradeMix);float temp=clamp(uTemperature,-1.0,1.0),tint=clamp(uTint,-1.0,1.0);c*=vec3(1.0+.12*temp,1.0+.06*tint,1.0-.12*temp);c+=vec3(.015*tint,-.010*abs(tint),-.010*tint);float preL=clamp(lum(c),0.0,1.0);c+=vec3(uShadowLift*(1.0-smoothstep(.18,.62,preL)));c*=1.0+uHighlightGain*smoothstep(.38,.92,preL);vec2 q=vUV-.5;float edge=smoothstep(.12,.56,dot(q,q));c*=1.0-edge*uVignette;c=vec3(1.0)-exp(-max(c,0.0)*uExposure);c=(c-.5)*max(.05,uContrast)+.5+uBrightness;c=pow(max(c,0.0),vec3(1.0/max(.10,uGamma)));float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;c+=n*uGrain;o=vec4(pow(max(c,0.0),vec3(.96)),1.0);}`);
    this.waterProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision highp float;uniform sampler2D uMask;uniform float uTime;uniform float uStrength;uniform vec3 uColor;uniform vec2 uLogicalSize;in vec2 vUV;out vec4 o;
      float wave(vec2 p,float t){return sin(p.x*.18+t*1.7)+sin(p.y*.29-t*1.21)+sin((p.x+p.y)*.105+t*.73)+.55*sin((p.x-p.y)*.15-t*.93);}float ridge(float x){return pow(.5+.5*sin(x),12.0);}void main(){float m=texture(uMask,vUV).r;if(m<.01){o=vec4(0);return;}vec2 p=vec2(vUV.x*uLogicalSize.x,(1.0-vUV.y)*uLogicalSize.y);float e=.65;float h=wave(p,uTime),hx=wave(p+vec2(e,0),uTime)-wave(p-vec2(e,0),uTime),hy=wave(p+vec2(0,e),uTime)-wave(p-vec2(0,e),uTime);vec3 n=normalize(vec3(-hx*1.6,-hy*1.6,2.2));vec3 L=normalize(vec3(-.38,-.52,.77));float diff=.42+.58*max(dot(n,L),0.0);float fres=pow(1.0-max(n.z,0.0),2.0);float spec=pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.0),42.0);float c=ridge(p.x*.14+p.y*.095+uTime*1.55)+ridge(p.x*.065-p.y*.18-uTime*1.07);float depth=.50+.50*sin(p.x*.025+p.y*.033);vec3 col=uColor*(.07+.16*diff+.08*depth)+vec3(.28,.75,1.0)*c*.09*uStrength+vec3(1.0)*spec*.34*uStrength+uColor*fres*.16;float a=m*(.075+.11*uStrength+.055*c*uStrength+.04*fres);o=vec4(col,a);}`);
    this.fxProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision highp float;const int MAX_FX=16;uniform int uFxCount;uniform vec2 uFxPos[MAX_FX];uniform vec3 uFxColor[MAX_FX];uniform float uFxAge[MAX_FX];uniform float uFxKind[MAX_FX];uniform vec4 uFxParams[MAX_FX];uniform vec2 uLogicalSize;uniform float uIntensity;in vec2 vUV;out vec4 o;
      float gauss(float x,float s){return exp(-(x*x)/(2.0*s*s));}float spoke(float a,float n,float sharp){return pow(max(0.0,.5+.5*cos(a*n)),sharp);}float lineGlow(vec2 q,float angle,float len,float w){vec2 d=vec2(cos(angle),sin(angle)),n=vec2(-d.y,d.x);float along=dot(q,d),across=dot(q,n);return exp(-abs(across)/w)*smoothstep(len,len*.55,abs(along));}
      void main(){vec2 p=vec2(vUV.x*uLogicalSize.x,(1.0-vUV.y)*uLogicalSize.y);vec3 sum=vec3(0);float aa=0.0;
        for(int i=0;i<MAX_FX;i++){if(i>=uFxCount)break;vec2 q=p-uFxPos[i];float d=length(q),ang=atan(q.y,q.x),t=clamp(uFxAge[i],0.0,1.0),k=uFxKind[i];vec4 par=uFxParams[i];float v=0.0;
          if(k<.5){float r=mix(4.0,110.0,t);v=gauss(d-r,3.4)*(1.0-t)+gauss(d,23.0)*(1.0-t)*.22+spoke(ang+t*.7,10.0,18.0)*exp(-d/72.0)*(1.0-t)*.34;}
          else if(k<1.5){float r=mix(10.0,132.0,t);v=gauss(d-r,4.6)*(1.0-t)*1.25+spoke(ang+t*.5,12.0,28.0)*exp(-d/86.0)*(1.0-t)*.7+gauss(d,31.0)*(1.0-t)*.25;}
          else if(k<2.5){float spiral=sin(ang*5.0-d*.12+t*18.0);v=gauss(spiral,.0+.24)*exp(-d/72.0)*(1.0-t)*.55+gauss(d-mix(6.0,90.0,t),4.5)*(1.0-t);}
          else if(k<3.5){float r=18.0+t*72.0;v=gauss(d-r,4.0)*(1.0-t)+spoke(ang-t,8.0,20.0)*exp(-d/58.0)*(1.0-t)*.75+gauss(d,18.0)*(1.0-t)*.5;}
          else if(k<4.5){float r=mix(8.0,150.0,t);v=gauss(d-r,6.0)*(1.0-t)*.8+spoke(ang+t*.65,16.0,34.0)*exp(-d/110.0)*(1.0-t)*.55;}
          else if(k<5.5){float r=mix(105.0,4.0,t);v=gauss(d-r,5.5)*(1.0-t)+spoke(ang-t*.9,14.0,24.0)*exp(-d/95.0)*(1.0-t)*.55;}
          else if(k<6.5){v=gauss(d-mix(8.0,70.0,t),4.0)*(1.0-t)+spoke(ang+t*.7,10.0,30.0)*exp(-d/58.0)*(1.0-t)*.95+gauss(q.x,2.0)*exp(-abs(q.y)/80.0)*(1.0-t)*.25;}
          else if(k<7.5){float branch=abs(sin(ang*3.0+d*.055-t*5.0));v=gauss(branch,.0+.14)*exp(-d/88.0)*(1.0-t)*.85+gauss(d-mix(7.0,100.0,t),5.0)*(1.0-t);}
          else if(k<8.5){float phase=par.x;float grow=smoothstep(0.0,.72,t);float xfront=mix(-44.0,44.0,grow);v=gauss(q.x-xfront,3.8)*exp(-abs(q.y)/8.0)*(1.0-t*.45)+lineGlow(q,0.0,54.0,2.6)*(1.0-t)*.38;}
          else if(k<9.5){float eye=gauss(q.y+3.0,2.2)*(gauss(q.x-7.0,3.0)+gauss(q.x+7.0,3.0));v=gauss(d-mix(3.0,72.0,t),5.0)*(1.0-t)+eye*spoke(ang+t,6.0,6.0)*(1.0-t*.5);}
          else if(k<10.5){v=gauss(d-mix(6.0,118.0,t),4.0)*(1.0-t)+gauss(d-mix(28.0,142.0,t),5.0)*(1.0-t)*.55;}
          else if(k<11.5){float rings=gauss(d-mix(8.0,125.0,t),3.5)+gauss(d-mix(20.0,150.0,t),4.0)*.6;v=rings*(1.0-t)+spoke(ang,6.0,12.0)*exp(-d/70.0)*(1.0-t)*.3;}
          else if(k<12.5){float arms=spoke(ang+t*.15,5.0,40.0);v=gauss(d-mix(4.0,100.0,t),4.0)*(1.0-t)+arms*gauss(d,54.0)*(1.0-t)*1.4;}
          else if(k<13.5){float sun=gauss(q.y-mix(62.0,-15.0,t),12.0)*exp(-abs(q.x)/100.0);v=sun*(1.0-t*.25)+spoke(ang-t*.1,18.0,35.0)*exp(-d/120.0)*(1.0-t)*.72+gauss(d,32.0)*(1.0-t)*.32;}
          else if(k<14.5){float a2=ang+t*2.2;v=gauss(d-mix(3.0,54.0,t),3.0)*(1.0-t)+spoke(a2,7.0,30.0)*exp(-d/45.0)*(1.0-t)*.5;}else if(k<15.5){float petals=spoke(ang+t*.45,5.0,18.0);v=gauss(d-mix(4.0,66.0,t),3.4)*(1.0-t)+petals*gauss(d,28.0)*(1.0-t)*1.15+gauss(d,12.0)*(1.0-t)*.42;}else if(k<16.5){float streak=lineGlow(q,t*1.7,68.0,2.1);v=streak*(1.0-t)*1.2+gauss(d-mix(2.0,42.0,t),2.8)*(1.0-t)*.5;}else{float rings=gauss(d-mix(4.0,78.0,t),5.5)+gauss(d-mix(16.0,104.0,t),7.5)*.55;v=rings*(1.0-t)*.55+gauss(d,18.0)*(1.0-t)*.18;}
          v*=uIntensity;sum+=uFxColor[i]*v;aa=max(aa,clamp(v,0.0,1.0));}
        o=vec4(sum,clamp(aa,0.0,.94));}`);
    this.guideProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision highp float;uniform vec2 uPos;uniform vec3 uColor;uniform vec2 uLogicalSize;uniform float uTime;in vec2 vUV;out vec4 o;
      float ray(float along,float across,float len,float width){return exp(-abs(across)/width)*exp(-abs(along)/len);}
      void main(){vec2 p=vec2(vUV.x*uLogicalSize.x,(1.0-vUV.y)*uLogicalSize.y);vec2 q=p-uPos;float d=length(q);float c45=.70710678;float diagA=(q.x+q.y)*c45,diagB=(q.x-q.y)*c45;
        float core=exp(-d*d/11.0);float halo=exp(-d*d/185.0)*.42;
        float cardinal=ray(q.x,q.y,15.5,.66)+ray(q.y,q.x,15.5,.66);
        float diagonal=ray(diagA,diagB,10.0,.52)+ray(diagB,diagA,10.0,.52);
        float micro=ray(q.x,q.y,6.0,1.7)+ray(q.y,q.x,6.0,1.7);
        float twinkle=.76+.24*sin(uTime*4.2);float star=(cardinal*.56+diagonal*.44+micro*.08)*twinkle;
        float ring=exp(-pow(d-10.0,2.0)/5.0)*.10;
        float v=clamp(core*1.30+halo+star+ring,0.0,1.45);vec3 col=mix(uColor,vec3(1.0,.995,.94),clamp(core+star*.55,0.0,1.0));o=vec4(col*v,clamp(v,0.0,1.0));}`);
    this.objectiveProg=this.program(`#version 300 es
      in vec2 aPos;in vec2 aUV;out vec2 vUV;void main(){vUV=aUV;gl_Position=vec4(aPos,0,1);}`,
      `#version 300 es
      precision highp float;uniform vec2 uPos;uniform vec3 uColor;uniform vec2 uLogicalSize;uniform float uTime;uniform float uScale;uniform float uAlpha;in vec2 vUV;out vec4 o;
      float gauss(float x,float s){return exp(-(x*x)/(2.0*s*s));}
      void main(){vec2 p=vec2(vUV.x*uLogicalSize.x,(1.0-vUV.y)*uLogicalSize.y);vec2 q=(p-uPos)/uScale;float d=length(q),a=atan(q.y,q.x);float spin=uTime*.42;
        float ring=gauss(d-(20.0+1.5*sin(uTime*1.7)),1.05)*.88+gauss(d-27.5,1.9)*.26;
        float ticks=pow(max(0.0,.5+.5*cos((a-spin)*12.0)),20.0)*gauss(d-24.0,5.5)*.82;
        float diamond=gauss(abs(q.x)+abs(q.y)-8.0,1.1)*exp(-d/18.0)*.68;
        float rays=(gauss(q.x,.62)*exp(-abs(q.y)/18.0)+gauss(q.y,.62)*exp(-abs(q.x)/18.0))*1.05;
        float core=gauss(d,5.2)*.32;float v=(ring+ticks+diamond+rays+core)*(.86+.14*sin(uTime*3.1))*uAlpha;vec3 col=mix(uColor,vec3(1.0,.99,.86),clamp(rays+ticks*.4,0.0,1.0));o=vec4(col*v,clamp(v,0.0,.98));}`);
    const quad=new Float32Array([-1,-1,0,0, 1,-1,1,0, -1,1,0,1, -1,1,0,1, 1,-1,1,0, 1,1,1,1]);
    this.quadBuf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.quadBuf);g.bufferData(g.ARRAY_BUFFER,quad,g.STATIC_DRAW);this.spriteBuf=g.createBuffer();this.shadowBuf=g.createBuffer();
    this.bgTex=g.createTexture();this.setupTex(this.bgTex,g.NEAREST);this.bgNormalTex=g.createTexture();this.setupTex(this.bgNormalTex,g.LINEAR);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));this.bgSpecTex=g.createTexture();this.setupTex(this.bgSpecTex,g.LINEAR);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
    this.atlasTex=g.createTexture();this.setupTex(this.atlasTex,g.NEAREST);g.bindTexture(g.TEXTURE_2D,this.atlasTex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.atlas.canvas);
    this.hdTex=g.createTexture();this.setupTex(this.hdTex,g.LINEAR);g.bindTexture(g.TEXTURE_2D,this.hdTex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.hdArt.img);this.normalTex=g.createTexture();this.setupTex(this.normalTex,g.LINEAR);if(this.normalImg)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.normalImg);else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([128,128,255,255]));this.specTex=g.createTexture();this.setupTex(this.specTex,g.LINEAR);g.bindTexture(g.TEXTURE_2D,this.specTex);if(this.specImg)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.specImg);else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([48,48,48,255]));this.waterMaskTex=g.createTexture();this.setupTex(this.waterMaskTex,g.LINEAR);g.bindTexture(g.TEXTURE_2D,this.waterMaskTex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
    this.scene=this.bloomA=this.bloomB=this.light=this.shadowMask=null;this.groundNormal=[];this.groundGlow=[];this.groundHDGrassNormal=[];this.grassFrontNormal=[];this.grassFrontHDNormal=[];this.foregroundHDNormal=[];this.foregroundHDFlat=[];this.mutableNormal=[];this.mutableGlow=[];this.mutableHD=[];this.normal=[];this.glow=[];this.hdNormal=[];this.hdGlow=[];this.hdTintNormal=[];this.hdTintGlow=[];this.topNormal=[];this.topGlow=[];this.resizeToDisplaySize(true);g.bindFramebuffer(g.FRAMEBUFFER,null);g.disable(g.DEPTH_TEST);g.enable(g.BLEND)
  }
  initLightOptimization(vertex,fragment){
    this.lightSaturatedProg=null;this.renderWorkError='';
    try{
      const optimized=fragment.replace('l+=uLightColor[i]*f;','l+=uLightColor[i]*f;if(all(greaterThanEqual(l,vec3(1.0))))break;');
      if(optimized===fragment)throw new Error('Light optimization source boundary changed');
      this.lightSaturatedProg=this.program(vertex,optimized);
    }catch(error){this.renderWorkError=String(error?.message||error);}
  }
  configureQuality(settings=GRAPHICS_DEFAULTS){
    const scale=Number(settings.resolutionScale),quality=Number(settings.renderQuality);
    this.resolutionScale=Number.isFinite(scale)?clamp(scale,1/3,1):1;
    this.renderQuality=Number.isFinite(quality)?clamp(Math.round(quality),0,2):2;
    this.lightResolutionScale=[.25,.5,1][this.renderQuality];
    this.bloomResolutionScale=this.renderQuality===2?.5:.25;
  }
  resizeToDisplaySize(force=false){
    const rect=this.c.getBoundingClientRect(),dpr=Math.max(1,window.devicePixelRatio||1);
    const rawW=Math.max(2,Math.round(rect.width*dpr)),rawH=Math.max(2,Math.round(rect.height*dpr));
    this.requestedNativeW=rawW;this.requestedNativeH=rawH;
    const scale=Math.min(this.resolutionScale??1,1,Math.sqrt(MAX_FRAMEBUFFER_PIXELS/Math.max(1,rawW*rawH)),this.maxTextureSize/rawW,this.maxTextureSize/rawH);
    const w=Math.max(2,Math.floor(rawW*scale)),h=Math.max(2,Math.floor(rawH*scale)),nativeChanged=force||w!==this.nativeW||h!==this.nativeH;
    const g=this.gl,bw=Math.max(2,Math.floor(w*(this.bloomResolutionScale??.5))),bh=Math.max(2,Math.floor(h*(this.bloomResolutionScale??.5)));
    const specifications=[['scene',w,h,g.NEAREST],['light',Math.max(2,Math.floor(w*(this.lightResolutionScale??1))),Math.max(2,Math.floor(h*(this.lightResolutionScale??1))),g.LINEAR],['shadowMask',Math.max(2,w>>1),Math.max(2,h>>1),g.LINEAR],['bloomA',bw,bh,g.LINEAR],['bloomB',bw,bh,g.LINEAR]];
    const replacements=[];
    try{for(const[key,tw,th,filter]of specifications){const old=this[key];if(force||!old||old.w!==tw||old.h!==th)replacements.push({key,old,next:this.makeTarget(tw,th,filter)});}}
    catch(error){for(const item of replacements)this.deleteTarget(item.next);g.bindFramebuffer(g.FRAMEBUFFER,null);throw error;}
    // Commit only after every required target exists. A failed quality/size
    // change retains all prior target identities and the prior drawing buffer.
    this.renderScale=Math.min(1,w/rawW,h/rawH);
    if(nativeChanged){this.nativeW=w;this.nativeH=h;this.c.width=w;this.c.height=h;}
    for(const item of replacements)this[item.key]=item.next;
    for(const item of replacements)this.deleteTarget(item.old);
    // Only scene-size changes invalidate native static colour/material maps.
    // Changing explicitly labelled effect quality keeps those maps untouched.
    return nativeChanged;
  }
  diagnostics(){
    const targets=Object.fromEntries(['scene','light','shadowMask','bloomA','bloomB'].map(k=>[k,this[k]?[this[k].w,this[k].h]:null]));
    return {requested:[this.requestedNativeW,this.requestedNativeH],native:[this.nativeW,this.nativeH],resolutionScale:this.resolutionScale,renderScale:this.renderScale,
      renderQuality:this.renderQuality,qualityName:['Gentle effects','Balanced effects','Full reference'][this.renderQuality],referenceRendering:!!this.referenceRendering,lightSaturationAvailable:!!this.lightSaturatedProg,renderWorkError:this.renderWorkError||null,targets,
      targetBytes:Object.values(targets).reduce((n,d)=>n+(d?d[0]*d[1]*4:0),0),
      frameWork:this.frameWork?{...this.frameWork}:null,workScope:'WebGL draw submissions and supplied buffer/texture bytes; not shaded fragments, completed GPU time or scanout'};
  }
  updateWorkMeter(){
    const g=this.gl;
    if(!this.profileWorkEnabled){
      if(this._workMeter){for(const [name,old]of Object.entries(this._workMeter)){if(old.own)g[name]=old.fn;else delete g[name];}this._workMeter=null;}
      this.frameWork=null;return;
    }
    this.frameWork={drawCalls:0,submittedVertices:0,uploadBytes:0};
    if(this._workMeter)return;
    const renderer=this,names=['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','bufferData','bufferSubData','texImage2D','texSubImage2D'];
    this._workMeter=Object.fromEntries(names.map(k=>[k,{fn:g[k],own:Object.hasOwn(g,k)}]));
    for(const name of names){const old=this._workMeter[name].fn;g[name]=function(...args){
      const meter=renderer.profileWorkEnabled&&renderer.frameWork;
      if(meter){
        if(name.startsWith('draw')){meter.drawCalls++;const count=name.startsWith('drawArrays')?args[2]:args[1];const instances=name.endsWith('Instanced')?args[name.startsWith('drawArrays')?3:4]:1;meter.submittedVertices+=count*instances;}
        else if(name==='bufferData')meter.uploadBytes+=typeof args[1]==='number'?args[1]:args[1]?.byteLength||0;
        else if(name==='bufferSubData')meter.uploadBytes+=args[2]?.byteLength||0;
        else{const src=args[args.length-1];meter.uploadBytes+=src?.byteLength||(src?.width&&src?.height?src.width*src.height*4:0);}
      }
      return old.apply(this,args);
    };}
  }
  setBackground(canvas,maps=null){
    const g=this.gl,upload=(tex,src,label)=>perfMeasure(label,()=>{g.bindTexture(g.TEXTURE_2D,tex);this.backgroundUploadCalls=(this.backgroundUploadCalls||0)+1;this.backgroundUploadBytes=(this.backgroundUploadBytes||0)+(src?src.width*src.height*4:4);if(src)g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src);else g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]))});
    this.backgroundReady=false;g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);
    try{
      upload(this.bgTex,canvas,'static.upload.color');upload(this.bgNormalTex,maps?.normal||null,'static.upload.normal');upload(this.bgSpecTex,maps?.spec||null,'static.upload.specular');
      if(g.isContextLost?.()||(g.getError&&g.getError()!==g.NO_ERROR))throw new Error('Static background upload failed');
      this.backgroundSize=[canvas.width,canvas.height];this.backgroundReady=!!(maps?.normal&&maps?.spec);this.backgroundRevision=(this.backgroundRevision||0)+1;
    }finally{g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false)}
  }
  patchBackground(region,canvas){
    const g=this.gl,{x,y,width,height}=region;
    if(!this.backgroundReady||this.backgroundSize?.[0]!==this.nativeW||this.backgroundSize?.[1]!==this.nativeH||![x,y,width,height].every(Number.isInteger)||x<0||y<0||width<=0||height<=0||x+width>this.nativeW||y+height>this.nativeH)throw new Error('Stale or invalid static background patch');
    const rasterX=region.rasterX??x,rasterY=region.rasterY??y,rasterWidth=region.rasterWidth??width,rasterHeight=region.rasterHeight??height;
    if(![rasterX,rasterY,rasterWidth,rasterHeight].every(Number.isInteger)||rasterX<0||rasterY<0||rasterWidth<=0||rasterHeight<=0||rasterX+rasterWidth>this.nativeW||rasterY+rasterHeight>this.nativeH||rasterX>x||rasterY>y||rasterX+rasterWidth<x+width||rasterY+rasterHeight<y+height)throw new Error('Stale or invalid static background patch crop');
    const canvasX=region.canvasX??rasterX,canvasY=region.canvasY??rasterY,canvasWidth=region.canvasWidth??rasterWidth,canvasHeight=region.canvasHeight??rasterHeight;
    if(region.canvasMode!==undefined&&!['local','native-clip'].includes(region.canvasMode))throw new Error('Invalid static background canvas mode');
    if(![canvasX,canvasY,canvasWidth,canvasHeight].every(Number.isInteger)||canvasX<0||canvasY<0||canvasWidth<=0||canvasHeight<=0||canvasX+canvasWidth>this.nativeW||canvasY+canvasHeight>this.nativeH||canvasX>rasterX||canvasY>rasterY||canvasX+canvasWidth<rasterX+rasterWidth||canvasY+canvasHeight<rasterY+rasterHeight)throw new Error('Stale or invalid static background canvas');
    if(region.canvasMode==='local'&&(canvasX!==rasterX||canvasY!==rasterY||canvasWidth!==rasterWidth||canvasHeight!==rasterHeight))throw new Error('Incomplete local static raster');
    if(region.canvasMode==='native-clip'&&(canvasX!==0||canvasY!==0||canvasWidth!==this.nativeW||canvasHeight!==this.nativeH))throw new Error('Incomplete native static projection');
    if(!canvas||canvas.width!==canvasWidth||canvas.height!==canvasHeight)throw new Error('Incomplete static color patch');
    const flip=g.getParameter(g.UNPACK_FLIP_Y_WEBGL),skipPixels=g.getParameter(g.UNPACK_SKIP_PIXELS),skipRows=g.getParameter(g.UNPACK_SKIP_ROWS);
    const upload=(tex,src,label)=>perfMeasure(label,()=>{g.bindTexture(g.TEXTURE_2D,tex);this.backgroundUploadCalls=(this.backgroundUploadCalls||0)+1;this.backgroundUploadBytes=(this.backgroundUploadBytes||0)+width*height*4;g.texSubImage2D(g.TEXTURE_2D,0,x,this.nativeH-y-height,width,height,g.RGBA,g.UNSIGNED_BYTE,src)});
    this.backgroundReady=false;
    try{
      // Draw filtering away from the uploaded interior. WebGL2 selects the crop
      // directly from the actual canvas; its capacity can exceed the clip. With
      // flip enabled, skipped rows count from the source canvas's bottom.
      // No intermediate crop canvas or readback is required.
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.pixelStorei(g.UNPACK_SKIP_PIXELS,x-canvasX);g.pixelStorei(g.UNPACK_SKIP_ROWS,canvasHeight-(y-canvasY)-height);
      // Only a dependency-qualified terrain delta reaches this method. Both
      // material textures remain byte-for-byte identical to the full baseline.
      upload(this.bgTex,canvas,'static.patch.upload.color');
      if(g.isContextLost?.()||(g.getError&&g.getError()!==g.NO_ERROR))throw new Error('Static background subupload failed');
      this.backgroundReady=true;this.backgroundRevision=(this.backgroundRevision||0)+1;
    }finally{g.pixelStorei(g.UNPACK_SKIP_PIXELS,skipPixels);g.pixelStorei(g.UNPACK_SKIP_ROWS,skipRows);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,flip)}
  }
  renderBackground(settings=GRAPHICS_DEFAULTS){const g=this.gl;if(!this.materialEnabled){this.quadDraw(this.quadProg,this.bgTex);return}const p=this.bgMaterialProg;g.useProgram(p);this.quadGeometry(p);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.bgTex);g.uniform1i(g.getUniformLocation(p,'uTex'),0);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.bgNormalTex);g.uniform1i(g.getUniformLocation(p,'uNormalTex'),1);g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,this.bgSpecTex);g.uniform1i(g.getUniformLocation(p,'uSpecularTex'),2);g.uniform2f(g.getUniformLocation(p,'uMainLightPos'),this.mainLightPos[0],this.mainLightPos[1]);g.uniform2f(g.getUniformLocation(p,'uLogicalSize'),W,H);g.uniform1f(g.getUniformLocation(p,'uBumpStrength'),this.bumpStrength);g.uniform1f(g.getUniformLocation(p,'uSpecularStrength'),this.specularStrength);g.uniform1f(g.getUniformLocation(p,'uMaterialOn'),this.materialEnabled?1:0);g.drawArrays(g.TRIANGLES,0,6)}
  setWaterMask(canvas,signature='water',settings=GRAPHICS_DEFAULTS,delta=null){
    const g=this.gl,revision=String(signature),validRect=r=>r&&[r.x0,r.y0,r.x1,r.y1].every(Number.isInteger)&&r.x0>=0&&r.y0>=0&&r.x1<=W&&r.y1<=H&&r.x1>r.x0&&r.y1>r.y0;
    const requestedBounded=!!(this.waterMaskReady&&delta&&String(delta.fromRevision??'')===String(this.waterMaskRevision??'')&&String(delta.toRevision??'')===revision&&Array.isArray(delta.logicalRects)&&delta.logicalRects.length<=32&&delta.logicalRects.every(validRect));
    let legacyMode=requestedBounded?'bounded':'full',uploadBytes=0,uploadCalls=0;
    perfMeasure('water.upload',()=>{
      g.bindTexture(g.TEXTURE_2D,this.waterMaskTex);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);
      try{
        if(requestedBounded){
          try{const ctx=canvas.getContext('2d',{willReadFrequently:true});for(const r of delta.logicalRects){const image=perfMeasure('water.acquire.read-mask',()=>ctx.getImageData(r.x0,r.y0,r.x1-r.x0,r.y1-r.y0));perfMeasure('water.upload.texture',()=>g.texSubImage2D(g.TEXTURE_2D,0,r.x0,H-r.y1,r.x1-r.x0,r.y1-r.y0,g.RGBA,g.UNSIGNED_BYTE,image.data));uploadBytes+=image.data.byteLength;uploadCalls++}}
          catch(_e){legacyMode='full';uploadBytes=0;uploadCalls=0;g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,canvas);uploadBytes=W*H*4;uploadCalls=1}
        }else{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,canvas);uploadBytes=W*H*4;uploadCalls=1}
      }finally{g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false)}
    });
    this.waterMaskReady=true;this.waterMaskRevision=revision;this.waterMaskFullUploads=(this.waterMaskFullUploads||0)+(legacyMode==='full'?1:0);this.waterMaskBoundedUploads=(this.waterMaskBoundedUploads||0)+(legacyMode==='bounded'?1:0);
    const surface=perfMeasure('surface.water.total',()=>this.surfaceFX?.setWaterMask(canvas,revision,settings,legacyMode==='bounded'?delta:null)||null);
    this.lastWaterMaskUpdate={mode:legacyMode,revision,uploadBytes,uploadCalls,surfaceMode:surface?.mode||null,surfaceReason:surface?.reason||null};
    return{legacy:this.lastWaterMaskUpdate,surface};
  }
  setGrassDescriptor(desc,settings=GRAPHICS_DEFAULTS){return perfMeasure('surface.grass.refresh',()=>this.surfaceFX?.setGrassDescriptor(desc,settings))}
  setFoliageDescriptor(desc,settings=GRAPHICS_DEFAULTS){return perfMeasure('foliage.descriptor.refresh',()=>this.foliageFX?.setDescriptor(desc,settings))}
  quadGeometry(program){const g=this.gl;g.bindBuffer(g.ARRAY_BUFFER,this.quadBuf);const p=g.getAttribLocation(program,'aPos'),u=g.getAttribLocation(program,'aUV');if(p>=0){g.enableVertexAttribArray(p);g.vertexAttribPointer(p,2,g.FLOAT,false,16,0);g.vertexAttribDivisor(p,0)}if(u>=0){g.enableVertexAttribArray(u);g.vertexAttribPointer(u,2,g.FLOAT,false,16,8);g.vertexAttribDivisor(u,0)}}
  quadDraw(program,tex){const g=this.gl;g.useProgram(program);this.quadGeometry(program);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);const loc=g.getUniformLocation(program,'uTex');if(loc!==null)g.uniform1i(loc,0);g.drawArrays(g.TRIANGLES,0,6)}
  add(name,x,y,w,h,color,alpha=1,glow=false,rot=0){const s=this.atlas.s[name];if(!s)return;const [r,g,b]=Array.isArray(color)?color:hexRgb(color);this._pushQuad(glow?this.glow:this.normal,s,x,y,w,h,[r,g,b],alpha,rot)}
  addMutable(name,x,y,w,h,color,alpha=1,glow=false,rot=0){const s=this.atlas.s[name];if(!s)return;const [r,g,b]=Array.isArray(color)?color:hexRgb(color);this._pushQuad(glow?this.mutableGlow:this.mutableNormal,s,x,y,w,h,[r,g,b],alpha,rot)}
  addGround(name,x,y,w,h,color,alpha=1,glow=false,rot=0){const s=this.atlas.s[name];if(!s)return;const [r,g,b]=Array.isArray(color)?color:hexRgb(color);this._pushQuad(glow?this.groundGlow:this.groundNormal,s,x,y,w,h,[r,g,b],alpha,rot)}
  addRootedGrass(name,x,rootY,w,h,color,alpha=1,sway=0,front=false){const s=this.atlas.s[name];if(!s)return;const [r,g,b]=Array.isArray(color)?color:hexRgb(color);this._pushRootedQuad(front?this.grassFrontNormal:this.groundNormal,s,x,rootY,w,h,[r,g,b],alpha,sway)}
  addHDRootedGrass(name,x,rootY,w,h,tint=[1,1,1],alpha=1,sway=0,front=false,flip=false){if(!this.hdArt.regions[name])return;const arr=front?this.grassFrontHDNormal:this.groundHDGrassNormal,uv=this.hdArt.uv(name),rows=[[0,0],[.38,0],[.61,.14],[.82,.46],[1,.82]],u0=flip?uv.u1:uv.u0,u1=flip?uv.u0:uv.u1;for(let i=0;i<rows.length-1;i++){const [t0,k0]=rows[i],[t1,k1]=rows[i+1],y0=rootY-h*t0,y1=rootY-h*t1,l0=x-w/2+sway*k0,r0=x+w/2+sway*k0,l1=x-w/2+sway*k1,r1=x+w/2+sway*k1,v0=uv.v1+(uv.v0-uv.v1)*t0,v1=uv.v1+(uv.v0-uv.v1)*t1;for(const [px,py,u,v] of [[l0,y0,u0,v0],[r0,y0,u1,v0],[l1,y1,u0,v1],[l1,y1,u0,v1],[r0,y0,u1,v0],[r1,y1,u1,v1]])arr.push(px,py,u,v,...tint,alpha)}}

  addHDForeground(name,x,y,w,h=null,alpha=1,rot=0,tint=[1,1,1],flip=false){if(!this.hdArt.regions[name])return;const r=this.hdArt.region(name),uv=this.hdArt.uv(name);if(flip){const q=uv.u0;uv.u0=uv.u1;uv.u1=q}h=h??w*r[3]/r[2];this._pushQuad(this.foregroundHDNormal,uv,x,y,w,h,tint,alpha,rot)}
  addHDSubrectForeground(name,sx,sy,sw,sh,x,y,w,h,alpha=1,rot=0,tint=[1,1,1],flip=false){if(!this.hdArt.regions[name])return;const uv=this.hdArt.uvSubrect(name,sx,sy,sw,sh);if(flip){const q=uv.u0;uv.u0=uv.u1;uv.u1=q}this._pushQuad(this.foregroundHDFlat,uv,x,y,w,h,tint,alpha,rot)}
  addTop(name,x,y,w,h,color,alpha=1,glow=false,rot=0){const s=this.atlas.s[name];if(!s)return;const [r,g,b]=Array.isArray(color)?color:hexRgb(color);this._pushQuad(glow?this.topGlow:this.topNormal,s,x,y,w,h,[r,g,b],alpha,rot)}
  addHD(name,x,y,w,h=null,alpha=1,glow=false,rot=0,tint=[1,1,1],flip=false){if(!this.hdArt.regions[name])return;const r=this.hdArt.region(name),uv=this.hdArt.uv(name);if(flip){const q=uv.u0;uv.u0=uv.u1;uv.u1=q}h=h??w*r[3]/r[2];this._pushQuad(glow?this.hdGlow:this.hdNormal,uv,x,y,w,h,tint,alpha,rot)}
  addHDSubrect(name,sx,sy,sw,sh,x,y,w,h,alpha=1,glow=false,rot=0,tint=[1,1,1],flip=false){if(!this.hdArt.regions[name])return;const uv=this.hdArt.uvSubrect(name,sx,sy,sw,sh);if(flip){const q=uv.u0;uv.u0=uv.u1;uv.u1=q}this._pushQuad(glow?this.hdGlow:this.hdNormal,uv,x,y,w,h,tint,alpha,rot)}
  addHDTint(name,x,y,w,h=null,alpha=1,glow=false,rot=0,tint=[1,1,1]){if(!this.hdArt.regions[name])return;const r=this.hdArt.region(name),uv=this.hdArt.uv(name);h=h??w*r[3]/r[2];this._pushQuad(glow?this.hdTintGlow:this.hdTintNormal,uv,x,y,w,h,tint,alpha,rot)}
  addMutableHD(name,x,y,w,h=null,alpha=1,rot=0,tint=[1,1,1],flip=false,tintStrength=0){if(!this.hdArt.regions[name])return;const r=this.hdArt.region(name),uv=this.hdArt.uv(name);if(flip){const q=uv.u0;uv.u0=uv.u1;uv.u1=q}h=h??w*r[3]/r[2];this._pushMutableQuad(this.mutableHD,uv,x,y,w,h,tint,alpha,rot,tintStrength)}
  _pushQuad(arr,s,x,y,w,h,color,alpha,rot){const u0=s.u0,v0=s.v0,u1=s.u1,v1=s.v1,[r,g,b]=color,co=Math.cos(rot),si=Math.sin(rot),hw=w/2,hh=h/2;const pts=[[-hw,-hh,u0,v0],[hw,-hh,u1,v0],[-hw,hh,u0,v1],[-hw,hh,u0,v1],[hw,-hh,u1,v0],[hw,hh,u1,v1]];for(const [px,py,u,v] of pts)arr.push(x+px*co-py*si,y+px*si+py*co,u,v,r,g,b,alpha)}
  _pushMutableQuad(arr,s,x,y,w,h,color,alpha,rot,tintStrength){const u0=s.u0,v0=s.v0,u1=s.u1,v1=s.v1,[r,g,b]=color,co=Math.cos(rot),si=Math.sin(rot),hw=w/2,hh=h/2,ts=clamp(Number(tintStrength)||0,0,1),pts=[[-hw,-hh,u0,v0],[hw,-hh,u1,v0],[-hw,hh,u0,v1],[-hw,hh,u0,v1],[hw,-hh,u1,v0],[hw,hh,u1,v1]];for(const [px,py,u,v] of pts)arr.push(x+px*co-py*si,y+px*si+py*co,u,v,r,g,b,alpha,ts)}
  _pushRootedQuad(arr,s,x,rootY,w,h,color,alpha,sway){const u0=s.u0,v0=s.v0,u1=s.u1,v1=s.v1,[r,g,b]=color,hw=w/2,rows=[[0,0,1],[.34,0,.98],[.68,sway*.42,.94],[1,sway,.88]];const vAt=t=>v1+(v0-v1)*t;for(let k=0;k<rows.length-1;k++){const a=rows[k],b=rows[k+1],ya=rootY-h*a[0],yb=rootY-h*b[0],la=x-hw*a[2]+a[1],ra=x+hw*a[2]+a[1],lb=x-hw*b[2]+b[1],rb=x+hw*b[2]+b[1],va=vAt(a[0]),vb=vAt(b[0]);for(const [px,py,u,v] of [[la,ya,u0,va],[ra,ya,u1,va],[lb,yb,u0,vb],[lb,yb,u0,vb],[ra,ya,u1,va],[rb,yb,u1,vb]])arr.push(px,py,u,v,r,g,b,alpha)}}
  spriteFlush(data,program,tex,blendAdd=false,sortY=false,tintStrength=.18){if(!data.length)return;let upload=data;if(sortY&&data.length>=96){const stride=48,quads=[];for(let o=0;o+stride<=data.length;o+=stride){let bottom=-Infinity;for(let v=0;v<6;v++)bottom=Math.max(bottom,data[o+v*8+1]);quads.push({o,bottom,seq:o/stride})}quads.sort((a,b)=>a.bottom-b.bottom||a.seq-b.seq);upload=[];for(const q of quads)for(let i=0;i<stride;i++)upload.push(data[q.o+i])}const g=this.gl;g.useProgram(program);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);const ul=g.getUniformLocation(program,'uTex');if(ul!==null)g.uniform1i(ul,0);if(program===this.hdProg||program===this.hdTintProg||program===this.hdFlatProg){g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.normalTex);const bl=g.getUniformLocation(program,'uNormalTex');if(bl!==null)g.uniform1i(bl,1);g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,this.specTex);const sl=g.getUniformLocation(program,'uSpecularTex');if(sl!==null)g.uniform1i(sl,2);const as=g.getUniformLocation(program,'uAtlasSize');if(as!==null)g.uniform2f(as,this.hdArt.img.width,this.hdArt.img.height);const ml=g.getUniformLocation(program,'uMainLightPos');if(ml!==null)g.uniform2f(ml,this.mainLightPos[0],this.mainLightPos[1]);const bs=g.getUniformLocation(program,'uBumpStrength');if(bs!==null)g.uniform1f(bs,this.bumpStrength);const mo=g.getUniformLocation(program,'uMaterialOn');if(mo!==null)g.uniform1f(mo,this.materialEnabled?1:0);const ss=g.getUniformLocation(program,'uSpecularStrength');if(ss!==null)g.uniform1f(ss,this.specularStrength)}if(program===this.hdFlatProg){const ts=g.getUniformLocation(program,'uTintStrength');if(ts!==null)g.uniform1f(ts,tintStrength)}g.bindBuffer(g.ARRAY_BUFFER,this.spriteBuf);const f=new Float32Array(upload);g.bufferData(g.ARRAY_BUFFER,f,g.DYNAMIC_DRAW);const stride=8*4;for(const [name,size,off] of [['aPos',2,0],['aUV',2,8],['aColor',4,16]]){const loc=g.getAttribLocation(program,name);if(loc<0)continue;g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,size,g.FLOAT,false,stride,off);g.vertexAttribDivisor(loc,0)}g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFuncSeparate(g.SRC_ALPHA,blendAdd?g.ONE:g.ONE_MINUS_SRC_ALPHA,g.ONE,blendAdd?g.ONE:g.ONE_MINUS_SRC_ALPHA);g.drawArrays(g.TRIANGLES,0,f.length/8)}
  spriteFlushMutable(){if(!this.mutableHD.length)return;const g=this.gl,p=this.mutableHDProg;g.useProgram(p);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.hdTex);g.uniform1i(g.getUniformLocation(p,'uTex'),0);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.normalTex);g.uniform1i(g.getUniformLocation(p,'uNormalTex'),1);g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,this.specTex);g.uniform1i(g.getUniformLocation(p,'uSpecularTex'),2);const as=g.getUniformLocation(p,'uAtlasSize');if(as!==null)g.uniform2f(as,this.hdArt.img.width,this.hdArt.img.height);const ml=g.getUniformLocation(p,'uMainLightPos');if(ml!==null)g.uniform2f(ml,this.mainLightPos[0],this.mainLightPos[1]);const bs=g.getUniformLocation(p,'uBumpStrength');if(bs!==null)g.uniform1f(bs,this.bumpStrength);const mo=g.getUniformLocation(p,'uMaterialOn');if(mo!==null)g.uniform1f(mo,this.materialEnabled?1:0);const ss=g.getUniformLocation(p,'uSpecularStrength');if(ss!==null)g.uniform1f(ss,this.specularStrength);g.bindBuffer(g.ARRAY_BUFFER,this.spriteBuf);const f=new Float32Array(this.mutableHD),stride=9*4;g.bufferData(g.ARRAY_BUFFER,f,g.DYNAMIC_DRAW);for(const [name,size,off] of [['aPos',2,0],['aUV',2,8],['aColor',4,16],['aTintStrength',1,32]]){const loc=g.getAttribLocation(p,name);if(loc<0)continue;g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,size,g.FLOAT,false,stride,off);g.vertexAttribDivisor(loc,0)}g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);g.drawArrays(g.TRIANGLES,0,f.length/9)}
  flushWorldHD(){
    const queue=[],stride=48;for(const [data,program] of [[this.hdNormal,this.hdProg],[this.hdTintNormal,this.hdTintProg]])for(let o=0;o+stride<=data.length;o+=stride){let bottom=-Infinity;for(let v=0;v<6;v++)bottom=Math.max(bottom,data[o+v*8+1]);queue.push({data,o,bottom,program,seq:queue.length})}
    queue.sort((a,b)=>a.bottom-b.bottom||a.seq-b.seq);let program=null,batch=[];for(const q of queue){if(program&&q.program!==program){this.spriteFlush(batch,program,this.hdTex,false);batch=[]}program=q.program;for(let k=0;k<stride;k++)batch.push(q.data[q.o+k])}if(batch.length)this.spriteFlush(batch,program,this.hdTex,false);
  }
  renderWater(water,settings){if(!water||!settings.waterFX)return;const material={base:water.baseColor||water.color,foam:water.foamColor||water.color,highlight:water.highlightColor||water.color};if(settings.surfaceFX!==false&&(settings.waterQuality??2)>0&&this.surfaceFX?.renderWater(settings,material,water.time||0,this.bgTex,this.nativeW,this.nativeH))return;const g=this.gl;g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE);g.useProgram(this.waterProg);this.quadGeometry(this.waterProg);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.waterMaskTex);g.uniform1i(g.getUniformLocation(this.waterProg,'uMask'),0);g.uniform1f(g.getUniformLocation(this.waterProg,'uTime'),water.time||0);g.uniform1f(g.getUniformLocation(this.waterProg,'uStrength'),settings.waterStrength??.7);const c=water.color||water.baseColor;g.uniform3f(g.getUniformLocation(this.waterProg,'uColor'),c[0],c[1],c[2]);g.uniform2f(g.getUniformLocation(this.waterProg,'uLogicalSize'),W,H);g.drawArrays(g.TRIANGLES,0,6)}
  renderGrass(grass,settings){if(!grass||settings.surfaceFX===false||!settings.grassFX||settings.grassFineFX===false)return;this.surfaceFX?.renderGrass(settings,{base:grass.baseColor,tip:grass.tipColor,highlight:grass.highlightColor},grass.time||0,grass.interactions||[])}
  begin(){this.updateWorkMeter();this.groundNormal.length=0;this.groundGlow.length=0;this.groundHDGrassNormal.length=0;this.grassFrontNormal.length=0;this.grassFrontHDNormal.length=0;this.foregroundHDNormal.length=0;this.foregroundHDFlat.length=0;this.mutableNormal.length=0;this.mutableGlow.length=0;this.mutableHD.length=0;this.normal.length=0;this.glow.length=0;this.hdNormal.length=0;this.hdGlow.length=0;this.hdTintNormal.length=0;this.hdTintGlow.length=0;this.topNormal.length=0;this.topGlow.length=0}
  renderShadowOverlay(lights,casters,settings){
    const foliageContact=!!(settings.lighting&&settings.ao&&this.foliageFX?.ready&&this.foliageFX.instanceBuffer?.count);
    if(!(settings.lighting&&(settings.shadows||settings.ao)&&this.shadowMask&&(foliageContact||(casters.length&&lights.length))))return;
    const g=this.gl,L=lights[0]||{x:W*.5,y:H*.5},verts=[];const tri=(p,pa,q,qa,r,ra)=>verts.push(p[0],p[1],pa,q[0],q[1],qa,r[0],r[1],ra);const quad=(a,aa,b,ba,c,ca,d,da)=>{tri(a,aa,b,ba,c,ca);tri(c,ca,b,ba,d,da)};const fan=(ct,rx,ry,innerA,outerA=0,segments=14)=>{let prev=[ct[0]+rx,ct[1]];for(let i=1;i<=segments;i++){const ang=i/segments*TAU,p=[ct[0]+Math.cos(ang)*rx,ct[1]+Math.sin(ang)*ry];tri(ct,innerA,prev,outerA,p,outerA);prev=p}};
    for(const c of casters){const contactY=c.contactY??c.y,dx=c.x-L.x,dy=contactY-L.y,d=Math.hypot(dx,dy);if(d<12||d>560)continue;const nx=dx/d,ny=dy/d,footW=c.footW??c.w,footH=c.footH??c.h,cat=c.category||'smallDecor',widthMul=cat==='robot'?(settings.shadowWidthRobots??1):cat==='largeDecor'?(settings.shadowWidthLargeDecor??1.18):(settings.shadowWidthSmallDecor??.84),half=Math.max(1.2,footW*.31*widthMul),px=-ny*half,py=nx*half,fade=1-clamp((d-28)/532,0,1),len=(58+128*fade)*(settings.shadowLength??1),base=[c.x,contactY],a=[base[0]+px,base[1]+py],b=[base[0]-px,base[1]-py],cast=clamp(settings.shadowStrength??.22,0,1)*(.82*fade+.035);
      if(settings.shadows){const spotA=clamp(cast*1.28+.06,0,.56),spotRx=half,spotRy=Math.max(1.5,footH*.16*widthMul),ct=[c.x,contactY];fan(ct,spotRx*1.58,spotRy*1.70,spotA*.46,0,14);fan(ct,spotRx,spotRy,spotA,0,14);const neck=.12,a1=[a[0]+nx*len*neck,a[1]+ny*len*.70*neck],b1=[b[0]+nx*len*neck,b[1]+ny*len*.70*neck],aa=[a[0]+nx*len,a[1]+ny*len*.70],bb=[b[0]+nx*len,b[1]+ny*len*.70],startA=Math.max(.025,cast*.54);quad(a,startA,b,startA,a1,cast,b1,cast);quad(a1,cast,b1,cast,aa,.006,bb,.006);const soft=(1.6+4.4*(settings.shadowSoftness??1.0))*Math.sqrt(widthMul),sx=-ny*soft,sy=nx*soft;quad([a[0]+sx,a[1]+sy],0,a,startA,[aa[0]+sx*1.85,aa[1]+sy*1.85],0,aa,.006);quad(b,startA,[b[0]-sx,b[1]-sy],0,bb,.006,[bb[0]-sx*1.85,bb[1]-sy*1.85],0)}
      if(settings.ao){const A=clamp(settings.aoStrength??.18,0,.8),rx=Math.max(2.0,footW*.42*widthMul),ry=Math.max(1.1,footH*.14),ct=[c.x,contactY],p0=[ct[0]-rx,ct[1]],p1=[ct[0],ct[1]-ry],p2=[ct[0]+rx,ct[1]],p3=[ct[0],ct[1]+ry];tri(ct,A,p0,0,p1,0);tri(ct,A,p1,0,p2,0);tri(ct,A,p2,0,p3,0);tri(ct,A,p3,0,p0,0)}
    }
    if(!verts.length&&!foliageContact)return;
    // Pseudo-Z shadow composition: every caster writes to one half-resolution mask using MAX,
    // preventing stacked shadows from becoming unnaturally darker at overlaps.
    g.bindFramebuffer(g.FRAMEBUFFER,this.shadowMask.fbo);g.viewport(0,0,this.shadowMask.w,this.shadowMask.h);g.disable(g.DEPTH_TEST);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);g.blendEquation(g.MAX);g.blendFunc(g.ONE,g.ONE);if(verts.length){g.useProgram(this.shadowProg);g.bindBuffer(g.ARRAY_BUFFER,this.shadowBuf);g.bufferData(g.ARRAY_BUFFER,new Float32Array(verts),g.DYNAMIC_DRAW);const lp=g.getAttribLocation(this.shadowProg,'aPos'),la=g.getAttribLocation(this.shadowProg,'aAlpha');g.enableVertexAttribArray(lp);g.vertexAttribPointer(lp,2,g.FLOAT,false,12,0);g.enableVertexAttribArray(la);g.vertexAttribPointer(la,1,g.FLOAT,false,12,8);g.uniform1f(g.getUniformLocation(this.shadowProg,'uAlpha'),1.0);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.waterMaskTex);g.uniform1i(g.getUniformLocation(this.shadowProg,'uWaterMask'),0);g.uniform2f(g.getUniformLocation(this.shadowProg,'uLogicalSize'),W,H);g.drawArrays(g.TRIANGLES,0,verts.length/3)}if(foliageContact)this.foliageFX.renderContactMask(settings,this.waterMaskTex);g.blendEquation(g.FUNC_ADD);
    g.bindFramebuffer(g.FRAMEBUFFER,this.scene.fbo);g.viewport(0,0,this.nativeW,this.nativeH);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.useProgram(this.shadowCompositeProg);this.quadGeometry(this.shadowCompositeProg);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.shadowMask.tex);g.uniform1i(g.getUniformLocation(this.shadowCompositeProg,'uShadow'),0);g.drawArrays(g.TRIANGLES,0,6)
  }
  renderLightMap(lights,casters,settings){
    const g=this.gl,max=16,pos=new Float32Array(max*2),col=new Float32Array(max*3),rad=new Float32Array(max),inten=new Float32Array(max),count=Math.min(max,lights.length);let monotone=Number.isFinite(settings.ambient??.75);
    for(let i=0;i<count;i++){const L=lights[i];pos[i*2]=L.x;pos[i*2+1]=L.y;col[i*3]=L.color[0];col[i*3+1]=L.color[1];col[i*3+2]=L.color[2];rad[i]=L.radius*(settings.lightRadius??1);inten[i]=L.intensity*(settings.emissive??1);if(!Number.isFinite(pos[i*2])||!Number.isFinite(pos[i*2+1])||!Number.isFinite(rad[i])||!Number.isFinite(inten[i])||inten[i]<0||!Number.isFinite(col[i*3])||!Number.isFinite(col[i*3+1])||!Number.isFinite(col[i*3+2])||col[i*3]<0||col[i*3+1]<0||col[i*3+2]<0)monotone=false}
    const program=!settings.referenceRendering&&monotone&&this.lightSaturatedProg?this.lightSaturatedProg:this.lightProg;
    g.bindFramebuffer(g.FRAMEBUFFER,this.light.fbo);g.viewport(0,0,this.light.w,this.light.h);g.disable(g.BLEND);g.useProgram(program);this.quadGeometry(program);g.uniform1i(g.getUniformLocation(program,'uLightCount'),settings.lighting?count:0);g.uniform2fv(g.getUniformLocation(program,'uLightPos[0]'),pos);g.uniform3fv(g.getUniformLocation(program,'uLightColor[0]'),col);g.uniform1fv(g.getUniformLocation(program,'uLightRadius[0]'),rad);g.uniform1fv(g.getUniformLocation(program,'uLightIntensity[0]'),inten);g.uniform2f(g.getUniformLocation(program,'uLogicalSize'),W,H);g.uniform1f(g.getUniformLocation(program,'uAmbient'),settings.lighting?(settings.ambient??.75):1);g.drawArrays(g.TRIANGLES,0,6);
  }
  drawLocalEffect(x,y,radius,eligible){
    const g=this.gl,w=this.nativeW,h=this.nativeH;
    if(this.referenceRendering||!eligible||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(radius)||radius<=0){g.drawArrays(g.TRIANGLES,0,6);return;}
    // These margins retain the original shader and interpolation. Outside the
    // box the normalized additive tails are below an RGBA8 rounding step.
    const x0=Math.max(0,Math.floor((x-radius)*w/W)-2),x1=Math.min(w,Math.ceil((x+radius)*w/W)+2);
    const y0=Math.max(0,Math.floor((H-y-radius)*h/H)-2),y1=Math.min(h,Math.ceil((H-y+radius)*h/H)+2);
    if(x1<=x0||y1<=y0)return;
    try{g.enable(g.SCISSOR_TEST);g.scissor(x0,y0,x1-x0,y1-y0);g.drawArrays(g.TRIANGLES,0,6);}finally{g.disable(g.SCISSOR_TEST);}
  }
  renderGuideFX(guide){if(!guide)return;const g=this.gl;g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE);g.useProgram(this.guideProg);this.quadGeometry(this.guideProg);g.uniform2f(g.getUniformLocation(this.guideProg,'uPos'),guide.x,guide.y);g.uniform3f(g.getUniformLocation(this.guideProg,'uColor'),guide.color[0],guide.color[1],guide.color[2]);g.uniform2f(g.getUniformLocation(this.guideProg,'uLogicalSize'),W,H);g.uniform1f(g.getUniformLocation(this.guideProg,'uTime'),guide.time||0);this.drawLocalEffect(guide.x,guide.y,96,guide.color.every(c=>Number.isFinite(c)&&c>=0&&c<=1))}
  renderObjectiveMarker(marker){if(!marker)return;const g=this.gl;g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE);g.useProgram(this.objectiveProg);this.quadGeometry(this.objectiveProg);g.uniform2f(g.getUniformLocation(this.objectiveProg,'uPos'),marker.x,marker.y);g.uniform3f(g.getUniformLocation(this.objectiveProg,'uColor'),marker.color[0],marker.color[1],marker.color[2]);g.uniform2f(g.getUniformLocation(this.objectiveProg,'uLogicalSize'),W,H);g.uniform1f(g.getUniformLocation(this.objectiveProg,'uTime'),marker.time||0);g.uniform1f(g.getUniformLocation(this.objectiveProg,'uScale'),marker.scale??1);g.uniform1f(g.getUniformLocation(this.objectiveProg,'uAlpha'),marker.alpha??1);this.drawLocalEffect(marker.x,marker.y,128*(marker.scale??1),Number.isFinite(marker.scale??1)&&(marker.scale??1)>0&&Number.isFinite(marker.alpha??1)&&(marker.alpha??1)>=0&&(marker.alpha??1)<=1&&marker.color.every(c=>Number.isFinite(c)&&c>=0&&c<=1))}
  renderFX(effects){if(!effects?.length)return;const g=this.gl,max=16,pos=new Float32Array(max*2),col=new Float32Array(max*3),age=new Float32Array(max),kind=new Float32Array(max),params=new Float32Array(max*4),n=Math.min(max,effects.length);for(let i=0;i<n;i++){const e=effects[i];pos[i*2]=e.x;pos[i*2+1]=e.y;col[i*3]=e.color[0];col[i*3+1]=e.color[1];col[i*3+2]=e.color[2];age[i]=clamp(e.age/e.life,0,1);kind[i]=Number(e.kind??1);for(let j=0;j<4;j++)params[i*4+j]=Number(e.params?.[j]??0)}g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE);g.useProgram(this.fxProg);this.quadGeometry(this.fxProg);g.uniform1i(g.getUniformLocation(this.fxProg,'uFxCount'),n);g.uniform2fv(g.getUniformLocation(this.fxProg,'uFxPos[0]'),pos);g.uniform3fv(g.getUniformLocation(this.fxProg,'uFxColor[0]'),col);g.uniform1fv(g.getUniformLocation(this.fxProg,'uFxAge[0]'),age);g.uniform1fv(g.getUniformLocation(this.fxProg,'uFxKind[0]'),kind);g.uniform4fv(g.getUniformLocation(this.fxProg,'uFxParams[0]'),params);g.uniform2f(g.getUniformLocation(this.fxProg,'uLogicalSize'),W,H);g.uniform1f(g.getUniformLocation(this.fxProg,'uIntensity'),this.fxIntensity);g.drawArrays(g.TRIANGLES,0,6)}
  end(grade=[1,1,1],lights=[],casters=[],settings=GRAPHICS_DEFAULTS,effects=[],guide=null,water=null,objectiveMarker=null,grass=null,foliage=null){const g=this.gl;this.referenceRendering=!!settings.referenceRendering;this.mainLightPos=guide?[guide.x,guide.y]:[W*.5,H*.5];const materialState=RelaySpriteMaterial.materialState(settings);this.materialEnabled=materialState.enabled;this.bumpStrength=materialState.bump;this.specularStrength=materialState.specular;this.fxIntensity=settings.magicFX===false?0:(settings.fxIntensity??1);
    g.bindFramebuffer(g.FRAMEBUFFER,this.scene.fbo);g.viewport(0,0,this.nativeW,this.nativeH);g.disable(g.BLEND);this.renderBackground(settings);g.enable(g.BLEND);this.spriteFlush(this.mutableNormal,this.spriteProg,this.atlasTex,false);this.spriteFlushMutable();this.spriteFlush(this.mutableGlow,this.spriteProg,this.atlasTex,true);this.renderWater(water,settings);this.renderGrass(grass,settings);g.enable(g.BLEND);this.spriteFlush(this.groundNormal,this.spriteProg,this.atlasTex,false);this.spriteFlush(this.groundGlow,this.spriteProg,this.atlasTex,true);this.spriteFlush(this.groundHDGrassNormal,this.hdProg,this.hdTex,false);this.foliageFX?.beginFrame();this.renderShadowOverlay(lights,casters,settings);this.foliageFX?.render('background',settings,foliage,this.mainLightPos,this.hdTex,this.normalTex,this.specTex);this.spriteFlush(this.normal,this.spriteProg,this.atlasTex,false);this.flushWorldHD();this.spriteFlush(this.glow,this.spriteProg,this.atlasTex,true);this.spriteFlush(this.hdGlow,this.hdProg,this.hdTex,true);this.spriteFlush(this.hdTintGlow,this.hdTintProg,this.hdTex,true);this.spriteFlush(this.grassFrontNormal,this.spriteProg,this.atlasTex,false);this.spriteFlush(this.grassFrontHDNormal,this.hdProg,this.hdTex,false);this.foliageFX?.render('foreground',settings,foliage,this.mainLightPos,this.hdTex,this.normalTex,this.specTex);this.spriteFlush(this.foregroundHDFlat,this.hdFlatProg,this.hdTex,false,true,.18);this.spriteFlush(this.foregroundHDNormal,this.hdProg,this.hdTex,false,true);
    if(settings.bloom){g.bindFramebuffer(g.FRAMEBUFFER,this.bloomA.fbo);g.viewport(0,0,this.bloomA.w,this.bloomA.h);g.disable(g.BLEND);g.useProgram(this.brightProg);this.quadGeometry(this.brightProg);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.scene.tex);g.uniform1i(g.getUniformLocation(this.brightProg,'uTex'),0);g.uniform1f(g.getUniformLocation(this.brightProg,'uThreshold'),settings.bloomThreshold);g.drawArrays(g.TRIANGLES,0,6);g.bindFramebuffer(g.FRAMEBUFFER,this.bloomB.fbo);g.viewport(0,0,this.bloomB.w,this.bloomB.h);g.useProgram(this.blurProg);this.quadGeometry(this.blurProg);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.bloomA.tex);g.uniform1i(g.getUniformLocation(this.blurProg,'uTex'),0);g.uniform2f(g.getUniformLocation(this.blurProg,'uDir'),1/this.bloomA.w,0);g.drawArrays(g.TRIANGLES,0,6);g.bindFramebuffer(g.FRAMEBUFFER,this.bloomA.fbo);g.viewport(0,0,this.bloomA.w,this.bloomA.h);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.bloomB.tex);g.uniform2f(g.getUniformLocation(this.blurProg,'uDir'),0,1/this.bloomA.h);g.drawArrays(g.TRIANGLES,0,6)}else{g.bindFramebuffer(g.FRAMEBUFFER,this.bloomA.fbo);g.viewport(0,0,this.bloomA.w,this.bloomA.h);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT)}
    this.renderLightMap(lights,casters,settings);
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,this.nativeW,this.nativeH);g.disable(g.BLEND);g.useProgram(this.postProg);this.quadGeometry(this.postProg);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.scene.tex);g.uniform1i(g.getUniformLocation(this.postProg,'uScene'),0);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.bloomA.tex);g.uniform1i(g.getUniformLocation(this.postProg,'uBloom'),1);g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,this.light.tex);g.uniform1i(g.getUniformLocation(this.postProg,'uLight'),2);g.uniform3f(g.getUniformLocation(this.postProg,'uGrade'),grade[0],grade[1],grade[2]);g.uniform1f(g.getUniformLocation(this.postProg,'uBloomOn'),settings.bloom?1:0);g.uniform1f(g.getUniformLocation(this.postProg,'uBloomIntensity'),settings.bloomIntensity);g.uniform1f(g.getUniformLocation(this.postProg,'uSaturation'),settings.saturation);g.uniform1f(g.getUniformLocation(this.postProg,'uGradeMix'),settings.gradeMix);g.uniform1f(g.getUniformLocation(this.postProg,'uVignette'),settings.vignette);g.uniform1f(g.getUniformLocation(this.postProg,'uGrain'),settings.grain);g.uniform1f(g.getUniformLocation(this.postProg,'uExposure'),settings.exposure);g.uniform1f(g.getUniformLocation(this.postProg,'uLightingOn'),settings.lighting?1:0);g.uniform1f(g.getUniformLocation(this.postProg,'uBrightness'),settings.brightness??0);g.uniform1f(g.getUniformLocation(this.postProg,'uContrast'),settings.contrast??1);g.uniform1f(g.getUniformLocation(this.postProg,'uGamma'),settings.gamma??1);g.uniform1f(g.getUniformLocation(this.postProg,'uTemperature'),settings.gradeTemperature??0);g.uniform1f(g.getUniformLocation(this.postProg,'uTint'),settings.gradeTint??0);g.uniform1f(g.getUniformLocation(this.postProg,'uShadowLift'),settings.shadowLift??0);g.uniform1f(g.getUniformLocation(this.postProg,'uHighlightGain'),settings.highlightGain??0);g.drawArrays(g.TRIANGLES,0,6);
    g.enable(g.BLEND);this.renderFX(effects);this.spriteFlush(this.topGlow,this.spriteProg,this.atlasTex,true);this.spriteFlush(this.topNormal,this.spriteProg,this.atlasTex,false);this.renderObjectiveMarker(objectiveMarker);this.renderGuideFX(guide);this.foliageFX?.renderDebug(settings)
  }
}

class ParticleField{
  constructor(){this.p=[]}
  splash(x,y,intensity=.7){const n=clamp(Math.round(8+intensity*10),8,18);for(let i=0;i<n;i++){const side=(i/(Math.max(1,n-1)))*2-1,sp=26+Math.random()*42;this.p.push({x:x+side*2.8,y:y-1.6,vx:side*sp+(Math.random()-.5)*10,vy:-(24+Math.random()*40)*(.78+intensity*.42),life:.42+Math.random()*.50,age:0,element:'fx_water',idx:190+(i*9)%58,size:2.3+Math.random()*3.6,kind:'splash',top:true})}if(this.p.length>460)this.p.splice(0,this.p.length-460)}
  burst(kind,x,y,n=34){const colors={lamp:['fx_objective',230],lantern:['fx_magic',230],rivet:['fx_objective',190],pip:['fx_teleport',235],beacon:['fx_magic',225],bell:['fx_magic',205],star:['fx_magic',245],dawn:['fx_portal',245],pickup:['fx_magic',238]};const pair=colors[kind]||['moth_spark',220];for(let i=0;i<n;i++){const a=i/n*TAU+(Math.random()-.5)*.18,sp=25+Math.random()*75;this.p.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.65,life:.55+Math.random()*1.2,age:0,element:pair[0],idx:pair[1]+i%20,size:kind==='dawn'?12:kind==='pickup'?5:6,kind,top:false})}}
  pulse(x,y){const n=22;for(let i=0;i<n;i++){const a=i/n*TAU,sp=26+Math.random()*62;this.p.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.7,life:.34+Math.random()*.62,age:0,element:'fx_magic',idx:158+i*4,size:3.8,kind:'pulse',top:false})}if(this.p.length>360)this.p.splice(0,this.p.length-360)}
  mothTrail(x,y,vx,vy,colorIndex,variant=0){const n=Math.random()<.42?2:1;for(let j=0;j<n;j++)this.p.push({x:x+(Math.random()-.5)*2,y:y+(Math.random()-.5)*2,vx:vx+(Math.random()-.5)*4,vy:vy+(Math.random()-.5)*3,life:.46+Math.random()*.72,age:0,element:'moth_spark',idx:(colorIndex+variant*19+Math.floor(Math.random()*38))&255,size:1.7+Math.random()*2.5,kind:'mothTrail',top:false});if(this.p.length>480)this.p.splice(0,this.p.length-480)}
  teleport(x,y){for(let i=0;i<42;i++){const a=i/42*TAU+(Math.random()-.5)*.24,sp=18+Math.random()*92;this.p.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.62,life:.38+Math.random()*.85,age:0,element:i&1?'fx_teleport':'fx_magic',idx:175+(i*11)%78,size:5+Math.random()*5,kind:'teleport',top:true})}}
  update(dt){const a=[];for(const p of this.p){p.age+=dt;if(p.age>=p.life)continue;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.kind==='splash'){p.vx*=Math.pow(.32,dt);p.vy+=58*dt}else{p.vx*=Math.pow(.08,dt);p.vy*=Math.pow(.08,dt);if(p.kind==='star')p.vy-=20*dt}a.push(p)}this.p=a.slice(-300)}
  render(game){for(const p of this.p){const t=p.age/p.life,trail=p.kind==='mothTrail',alpha=(1-t)*(trail?.72:1),sz=p.size*(1-(trail?.56:.4)*t),c=game.luts.rgb(p.element,p.idx+Math.floor(p.age*(trail?112:60)));const add=p.top?'addTop':'add';game.renderer[add]('spark',p.x,p.y,sz,sz,c,alpha,true);if(trail&&t<.78)game.renderer[add]('orb',p.x,p.y,sz*2.5,sz*1.8,c,alpha*.14,true);if(p.kind==='teleport'&&t<.55)game.renderer[add]('orb',p.x,p.y,sz*2.4,sz*2.4,c,alpha*.16,true);if(p.kind==='splash')game.renderer[add]('orb',p.x,p.y,sz*1.35,sz*.72,c,alpha*.18,true)}}
}

class EffectsLibrary{
  constructor(data,luts){this.data=data||{presets:{},objective_map:{}};this.luts=luts}
  preset(name){return this.data.presets?.[name]||null}
  objective(kind){return this.data.objective_map?.[kind]||'objective_generic'}
  resolve(name,colour=null,life=null,params=null){const p=this.preset(name)||this.preset(name==='pickup'?'moth_pickup':name==='portal'?'portal_start':name==='objective'?'objective_generic':name)||{kind:1,life:1,element:'moth_spark',index:230,params:[1,0,0,0]};return{kind:Number(p.kind??1),life:life??Number(p.life??1),color:colour||this.luts.rgb(p.element||'moth_spark',p.index??230),params:(params||p.params||[1,0,0,0]).slice(0,4)}}
}
class ShaderFX{
  constructor(lib=null){this.items=[];this.lib=lib}
  add(name,x,y,color=null,life=null,params=null){const r=this.lib?this.lib.resolve(name,color,life,params):{kind:name,color:color||[1,1,1],life:life||1,params:params||[1,0,0,0]};this.items.push({name,kind:r.kind,x,y,color:r.color,life:r.life,params:r.params,age:0});if(this.items.length>18)this.items.splice(0,this.items.length-18)}
  objective(kind,x,y,params=null){this.add(this.lib?.objective(kind)||'objective_generic',x,y,null,null,params)}
  update(dt){this.items=this.items.filter(e=>(e.age+=dt)<e.life)}
  list(){return this.items}
}

class Flock{
  static FORMATIONS=['SWIRL','RIBBON','BLOSSOM','COMET'];
  constructor(x,y){this.m=[];this.form=0;this.gather=false;this.pulse=0;this.orbitSpeed=1;this.orbitDistance=1;this.chaos=.55;this.rebuild(x,y,[])}
  configure(g={}){this.orbitSpeed=clamp(Number(g.mothOrbitSpeed??1),.05,4);this.orbitDistance=clamp(Number(g.mothOrbitDistance??1),.35,2.5);this.chaos=clamp(Number(g.mothChaos??.55),0,2)}
  rebuild(x,y,collectedSpecs=[]){this.m=[];for(let i=0;i<STARTING_MOTHS;i++)this.addMoth({id:`starter_${i}`,variant:i,color_index:180+i*45},x,y,false);for(const spec of collectedSpecs)this.addMoth(spec,x,y,false);this.recenter(x,y)}
  addMoth(spec,gx,gy,animate=true){if(this.m.some(m=>m.id===spec.id))return false;const i=this.m.length,golden=2.399963229728653,a=i*golden+Math.random()*.18,r=16+Math.sqrt(i+1)*4;this.m.push({id:spec.id||`m${i}`,x:gx+Math.cos(a)*r,y:gy+Math.sin(a)*r*.66,vx:0,vy:0,phase:a,baseR:18+Math.sqrt(i+1)*5.2,orbit:.24+Math.random()*.10,idleOrbit:.105+Math.random()*.035,color:Number(spec.colour_index??(40+i*33))&255,variant:Number(spec.variant??i)%6,trailClock:Math.random()*.08,wingPhase:Math.random()*TAU});return true}
  recenter(x,y){for(let i=0;i<this.m.length;i++){const m=this.m[i],a=m.phase+i*.22,r=(13+Math.sqrt(i+1)*4.2)*this.orbitDistance;m.x=x+Math.cos(a)*r;m.y=y+Math.sin(a)*r*.66;m.vx=m.vy=0;m.trailClock=Math.random()*.08}}
  cycle(d=1){this.form=(this.form+d+4)%4;return Flock.FORMATIONS[this.form]}
  offset(m,i,now,gvx,gvy,moving){const n=Math.max(1,this.m.length),slow=m.idleOrbit,fast=m.orbit,rot=lerp(slow,fast,moving)*this.orbitSpeed,a=m.phase+now*rot,base=m.baseR*this.orbitDistance*lerp(.72,1.18,moving)*(this.gather?.72:1)*(1+this.pulse*.42);const chaos=this.chaos,micro=(1.2+moving*2.2)*(0.25+chaos*.75),jitter=Math.sin(now*(.31+chaos*.19)+m.phase*2.17)*chaos*2.2;
    if(this.form===0)return[Math.cos(a)*base+jitter,Math.sin(a)*base*.68+Math.cos(a*1.7)*jitter*.45];
    if(this.form===1){const order=i-(n-1)/2,bandAngle=now*.08*this.orbitSpeed;let ox=order*8.2*this.orbitDistance,oy=Math.sin(i*.84+now*.44*this.orbitSpeed+m.phase)*lerp(3.5,9.5,moving)*(0.55+chaos*.65);const co=Math.cos(bandAngle),si=Math.sin(bandAngle);return[ox*co-oy*si+Math.cos(a)*micro,ox*si+oy*co+Math.sin(a)*micro*.7]}
    if(this.form===2){const petal=i%5,ring=Math.floor(i/5),pa=petal/5*TAU+now*.10*this.orbitSpeed+ring*.34,pr=base*(.78+ring*.13)*(1+.08*Math.sin(now*.37+m.phase));return[Math.cos(pa)*pr+Math.cos(a)*micro,Math.sin(pa)*pr*.76+Math.sin(a)*micro*.7]}
    let dx=gvx,dy=gvy,d=Math.hypot(dx,dy);if(d<3){dx=Math.cos(now*.08*this.orbitSpeed);dy=Math.sin(now*.08*this.orbitSpeed)*.68;d=Math.hypot(dx,dy)}dx/=d;dy/=d;const sx=-dy,sy=dx,trail=i*6.6*this.orbitDistance,spread=((i%4)-1.5)*5.0*this.orbitDistance,wave=Math.sin(now*.31*this.orbitSpeed+m.phase)*2.6*(.5+chaos);return[-dx*trail+sx*(spread+wave)+Math.cos(a)*micro,-dy*trail+sy*(spread+wave)+Math.sin(a)*micro*.7]}
  update(dt,now,gx,gy,gvx,gvy,particles=null){const speed=Math.hypot(gvx,gvy),moving=clamp((speed-1)/52,0,1);this.pulse=Math.max(0,this.pulse-dt*1.7);
    for(let i=0;i<this.m.length;i++){const m=this.m[i],[ox,oy]=this.offset(m,i,now,gvx,gvy,moving),[ex,ey]=this.gather?[0,0]:(this.ecology?.flockOffset(m)||[0,0]),tx=gx+ox+ex,ty=gy+oy+ey;let ax=(tx-m.x)*7.2+(gvx-m.vx)*1.05,ay=(ty-m.y)*7.2+(gvy-m.vy)*1.05;
      for(let j=0;j<this.m.length;j++){if(i===j)continue;const o=this.m[j],dx=m.x-o.x,dy=m.y-o.y,d2=dx*dx+dy*dy;if(d2<900&&d2>.01){const d=Math.sqrt(d2),sep=14*this.orbitDistance;if(d<sep*2.15){const f=clamp((sep*2.15-d)/(sep*2.15),0,1),rep=(120*f*f+24*f)*(1+.25*this.chaos);ax+=dx/d*rep;ay+=dy/d*rep}if(d<sep){ax+=dx/d*210;ay+=dy/d*210}}}
      m.vx=(m.vx+ax*dt)*Math.pow(.055,dt);m.vy=(m.vy+ay*dt)*Math.pow(.055,dt);const max=88,s=Math.hypot(m.vx,m.vy);if(s>max){m.vx*=max/s;m.vy*=max/s}m.x=clamp(m.x+m.vx*dt,6,W-6);m.y=clamp(m.y+m.vy*dt,6,PLAY_H-6);
      m.trailClock-=dt;if(particles&&m.trailClock<=0){m.trailClock=lerp(.18,.082,moving)+Math.random()*.06;particles.mothTrail(m.x,m.y,-m.vx*.05,-m.vy*.05,m.color,m.variant)}
    }
    const minSep=13*this.orbitDistance;for(let pass=0;pass<3;pass++)for(let i=0;i<this.m.length;i++)for(let j=i+1;j<this.m.length;j++){const a=this.m[i],b=this.m[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.001;if(d<minSep){const q=(minSep-d)*.56,nx=dx/d,ny=dy/d;a.x=clamp(a.x-nx*q,6,W-6);a.y=clamp(a.y-ny*q,6,PLAY_H-6);b.x=clamp(b.x+nx*q,6,W-6);b.y=clamp(b.y+ny*q,6,PLAY_H-6)}}
  }
  render(game,now){const names=game.art.roles.moths||[];for(let i=0;i<this.m.length;i++){const m=this.m[i],name=names[m.variant%Math.max(1,names.length)]||'moth_purple',[ow,oh]=game.art.worldSize(name),scale=.34,beat=Math.sin(now*8.6+m.wingPhase),w=ow*scale*(1+.045*beat),h=oh*scale*(1-.085*beat),wing=game.luts.rgb('moth_wings',m.color),body=game.luts.rgb('moth_body',180+(m.color>>2)),spark=game.luts.rgb('moth_spark',m.color+46);game.renderer.add('orb',m.x,m.y,w*1.50,h*1.35,spark,.066,true);game.renderer.addHDTint(name,m.x,m.y,w,h,.96,false,Math.sin(now*.42+m.phase)*.018,wing);game.renderer.add('orb',m.x,m.y+1.2,1.8,1.8,body,.94,true);game.renderer.add('spark',m.x+Math.cos(now*.7+m.phase)*4,m.y+Math.sin(now*.7+m.phase)*2.5,2.0,2.0,spark,.86,true)}}
}

class Followers{
  constructor(catalog={}){this.units=[];this.catalog=catalog}
  desired(state){const d=[];if(state.isDone('pip'))d.push({id:'pip',variant:'cream',name:'Pip'});for(const id of state.robots){const r=this.catalog[id];if(r)d.push({id,variant:r.variant||'cream',name:r.name||id})}return d}
  sync(state,gx=320,gy=150,room=null,art=null){if(!room)return;const desired=this.desired(state),ids=new Set(desired.map(x=>x.id));this.units=this.units.filter(u=>ids.has(u.id));for(const d of desired)if(!this.units.find(u=>u.id===d.id)){let x=gx-48,y=gy+34;const t=room.nearestWalkable(room.tile(x,y));[x,y]=room.center(t);this.units.push(this.makeUnit(d,x,y))}}
  makeUnit(d,x,y){return{id:d.id,variant:d.variant||'cream',name:d.name||d.id,x,y,vx:0,vy:0,path:[],pathI:0,pathClock:0,stuck:0,lastX:x,lastY:y,phase:Math.random()*TAU,wanderSeed:Math.random()*10,failCount:0,fallback:null,fallbackClock:0,splashClock:Math.random()*.5,followThink:.35+Math.random()*1.15,followTargetX:x,followTargetY:y}}
  recruit(def,x,y){if(this.units.some(u=>u.id===def.id))return;this.units.push(this.makeUnit(def,x,y))}
  fallbackStep(room,u,attempt=1){const dirs=attempt<=1?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]];const start=hash32(Math.floor(u.x),Math.floor(u.y),attempt+Math.floor(performance.now()/250))%dirs.length,step=attempt<=1?15:22;for(let q=0;q<dirs.length;q++){const d=dirs[(start+q)%dirs.length],x=u.x+d[0]*step,y=u.y+d[1]*step;if(room.walkablePixel(x,y,4.6))return[x,y]}return null}
  casualSlot(u,i,total,gx,gy,guideVX=0,guideVY=0,room=null){const speed=Math.hypot(guideVX,guideVY),dirX=speed>7?guideVX/speed:0,dirY=speed>7?guideVY/speed:1,backX=-dirX,backY=-dirY,sideX=-backY,sideY=backX,centered=i-(total-1)*.5,base=61+Math.sin((u.wanderSeed+1)*1.71)*6,lateral=centered*13+Math.sin(u.wanderSeed*2.17+i)*5,depth=base+Math.abs(centered)*3;let tx=gx+backX*depth+sideX*lateral,ty=gy+backY*(depth*.72)+sideY*(lateral*.82);if(room){const q=room.nearestWalkable(room.tile(tx,ty));[tx,ty]=room.center(q)}return[tx,ty]}

  update(dt,now,gx,gy,room,particles,fx,game=null){const guideVX=game?.vx||0,guideVY=game?.vy||0,guideMoving=Math.hypot(guideVX,guideVY)>7,total=this.units.length||1;let gcx=0,gcy=0;for(const q of this.units){gcx+=q.x;gcy+=q.y}if(this.units.length){gcx/=this.units.length;gcy/=this.units.length}else{gcx=gx;gcy=gy}
    for(let i=0;i<this.units.length;i++){const u=this.units[i],distance=dist(u.x,u.y,gx,gy),groupD=dist(u.x,u.y,gcx,gcy);u.pathClock-=dt;u.fallbackClock=Math.max(0,u.fallbackClock-dt);u.followThink=(u.followThink??0)-dt;const moved=Math.hypot(u.x-u.lastX,u.y-u.lastY);u.stuck=(moved<.055&&distance>125)?u.stuck+dt:Math.max(0,u.stuck-dt*.55);u.lastX=u.x;u.lastY=u.y;
      const tooFar=distance>118,tooClose=distance<40,isolated=groupD>88,casualRefresh=u.followThink<=0&&(tooFar||isolated||(guideMoving&&distance>96));if(!Number.isFinite(u.followTargetX)||tooFar||tooClose||isolated||casualRefresh){[u.followTargetX,u.followTargetY]=this.casualSlot(u,i,total,gx,gy,guideVX,guideVY,room);u.followThink=(guideMoving?.62:1.25)+(.30+((i*17)%7)*.06);u.pathClock=0}
      if(u.followThink<=0)u.followThink=guideMoving?.88:1.55;
      if(u.stuck>1.15&&u.fallbackClock<=0){u.path=[];u.pathI=0;u.failCount=Math.min(3,Math.max(1,u.failCount+1));u.fallback=this.fallbackStep(room,u,u.failCount);u.fallbackClock=u.fallback?.52:0;u.pathClock=.44;u.stuck=.28}
      if(distance>690||(u.stuck>12.5&&distance>455)){particles.teleport(u.x,u.y);fx?.add('teleport',u.x,u.y,null,.95);const c=this.casualSlot(u,i,total,gx,gy,guideVX,guideVY,room),target=room.nearestWalkable(room.tile(c[0],c[1]));[u.x,u.y]=room.center(target);u.followTargetX=u.x;u.followTargetY=u.y;u.vx=u.vy=0;u.path=[];u.pathI=0;u.pathClock=0;u.stuck=0;u.failCount=0;u.fallback=null;particles.teleport(u.x,u.y);fx?.add('teleport',u.x,u.y,null,.95);continue}
      const rubber=distance>260?lerp(1,3.05,clamp((distance-260)/380,0,1)):1;
      if(u.pathClock<=0&&(tooFar||tooClose||isolated||dist(u.x,u.y,u.followTargetX,u.followTargetY)>34)){const raw=room.findPath(room.tile(u.x,u.y),room.nearestWalkable(room.tile(u.followTargetX,u.followTargetY)))||[];if(Array.isArray(raw)&&raw.length>=2){u.path=raw.map(t=>room.center(t));u.pathI=1;u.failCount=0;u.fallback=null}else{u.path=[];u.pathI=0;u.failCount=Math.min(3,u.failCount+1);u.fallback=this.fallbackStep(room,u,u.failCount);u.fallbackClock=.34}u.pathClock=distance>260?.12:(guideMoving?.38:.82)+i*.02}
      let tx=u.followTargetX,ty=u.followTargetY;if(u.path.length&&u.pathI>=0&&u.pathI<u.path.length){const wp=u.path[u.pathI];if(wp){tx=wp[0];ty=wp[1];if(dist(u.x,u.y,tx,ty)<7){u.pathI++;if(u.pathI>=u.path.length){u.path=[];u.pathI=0}}}}else if(u.fallback&&u.fallbackClock>0){tx=u.fallback[0];ty=u.fallback[1];if(dist(u.x,u.y,tx,ty)<5){u.fallback=null;u.fallbackClock=0}}
      const comfortable=distance>=46&&distance<=104&&groupD<=80&&!tooFar&&!tooClose&&!isolated,d=Math.hypot(tx-u.x,ty-u.y),desired=comfortable?0:(d>7?Math.min(212,20+d*1.06*rubber):0),dvx=d?(tx-u.x)/d*desired:0,dvy=d?(ty-u.y)/d*desired:0,response=1-Math.exp(-dt*((guideMoving?5.8:3.7)+rubber*1.40));u.vx+=(dvx-u.vx)*response;u.vy+=(dvy-u.vy)*response;
      if(groupD>80){const dx=gcx-u.x,dy=gcy-u.y,gd=Math.hypot(dx,dy)||1,pull=Math.min(12,(groupD-80)*.20);u.vx+=dx/gd*pull;u.vy+=dy/gd*pull}
      for(const o of this.units)if(o!==u){const rx=u.x-o.x,ry=u.y-o.y,rd=Math.hypot(rx,ry)||1;if(rd<29){u.vx+=rx/rd*(29-rd)*1.35;u.vy+=ry/rd*(29-rd)*1.35}}
      const [nx,ny]=room.move(u.x,u.y,u.vx*dt,u.vy*dt,4.8);if(Math.abs(nx-u.x)<.001&&Math.abs(u.vx)>1)u.vx*=.35;if(Math.abs(ny-u.y)<.001&&Math.abs(u.vy)>1)u.vy*=.35;u.x=nx;u.y=ny;u.splashClock=Math.max(0,(u.splashClock||0)-dt);const wi=game?nearestWaterInfo(room,u.x,u.y,21):null;if(game&&wi&&u.splashClock<=0&&Math.hypot(u.vx,u.vy)>12){game.waterSplash(u.x,u.y,.72);u.splashClock=.36+Math.random()*.28}
    }}

  render(game,now){const variants=game.art.roles.robot_variants||{};for(let i=0;i<this.units.length;i++){const u=this.units[i],speed=Math.hypot(u.vx,u.vy),frames=variants[u.variant]||variants.cream||{},walk=speed>6,blink=!walk&&((now/1000+u.phase)%4.2>3.88),frame=walk?(((now/1000*5+i)|0)&1?'walk_a':'walk_b'):blink?'blink':'idle',name=frames[frame]||frames.idle||'robot_warm',c=game.luts.rgb('robot_faces',205-i*13),[ow,oh]=game.art.worldSize(name),scale=.84,w=ow*scale,h=oh*scale,tint=game.hdTint(name,'robot_faces',200-i*9);game.renderer.add('orb',u.x,u.y,w*1.18,h*.68,c,.045,true);game.renderer.addHD(name,u.x,u.y,w,h,.99,false,0,tint);game.renderer.add('orb',u.x,u.y-h*.05,3.0,3.0,c,.035,true)}}
}

class MiniRobotGuides{ // non-colliding low-tick objective hint / completed-room social swarm
  constructor(){this.units=[];this.roomKey='';this.nextGroupId=1;this.encounters=[];this.groupClock=0;this.wasCompleted=false}
  init(room,state){this.units=[];this.roomKey=room.key;this.nextGroupId=1;this.encounters=[];this.groupClock=0;this.wasCompleted=false;if(!state.isDone('pip'))return;const roles=room.miniRobotGroups||[];for(const g of roles){const base=room.center(g.spawn||[4,4]),count=clamp(g.count||3,2,6);for(let i=0;i<count;i++){const a=i*TAU/count+h01(g.seed||0,i)*.5,[x,y]=safeActorPoint(room,base[0]+Math.cos(a)*18,base[1]+Math.sin(a)*13,g.seed||0);this.units.push({id:`${g.id}_${i}`,variant:g.variant||'teal',x,y,vx:0,vy:0,phase:h01(g.seed||1,i,7)*TAU,targetX:x,targetY:y,think:.05+h01(i,g.seed||1)*.35,groupId:null,encounterId:null,wanderSeed:hash32(g.seed||1,i,39953),splashClock:h01(i,g.seed||1,8)*.6,groupCooldown:0,homeX:base[0],homeY:base[1]})}}this.wasCompleted=!!state.roomComplete?.(room.spec);if(this.wasCompleted)this._seedGroups()}
  groups(){const m=new Map();for(const u of this.units)if(u.groupId!=null){if(!m.has(u.groupId))m.set(u.groupId,[]);m.get(u.groupId).push(u)}return m}
  _seedGroups(){let id=null;for(let i=0;i<this.units.length;i++){if(i%3===0)id=this.nextGroupId++;const u=this.units[i];u.groupId=id;u.encounterId=null;u.groupCooldown=0;u.think=0}}
  _groupSize(id){if(id==null)return 0;let n=0;for(const u of this.units)if(u.groupId===id)n++;return n}
  _mergeEncounteringGroups(){for(let i=0;i<this.units.length;i++)for(let j=i+1;j<this.units.length;j++){const a=this.units[i],b=this.units[j];if(a.encounterId||b.encounterId||dist(a.x,a.y,b.x,b.y)>29)continue;const ga=a.groupId,gb=b.groupId;if(ga==null&&gb==null){const id=this.nextGroupId++;a.groupId=b.groupId=id}else if(ga==null&&this._groupSize(gb)<3)a.groupId=gb;else if(gb==null&&this._groupSize(ga)<3)b.groupId=ga;else if(ga!==gb&&ga!=null&&gb!=null){const sa=this._groupSize(ga),sb=this._groupSize(gb);if(sa+sb<=3){const keep=Math.min(ga,gb),drop=Math.max(ga,gb);for(const u of this.units)if(u.groupId===drop)u.groupId=keep}}}}
  _startFullGroupEncounter(time,game){const groups=[...this.groups()].filter(([,a])=>a.length===3);for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){const [ga,A]=groups[i],[gb,B]=groups[j];if(A.some(u=>u.encounterId||u.groupCooldown>time)||B.some(u=>u.encounterId||u.groupCooldown>time))continue;const ca=[A.reduce((s,u)=>s+u.x,0)/3,A.reduce((s,u)=>s+u.y,0)/3],cb=[B.reduce((s,u)=>s+u.x,0)/3,B.reduce((s,u)=>s+u.y,0)/3];if(dist(ca[0],ca[1],cb[0],cb[1])>46)continue;const id=`e${Math.floor(time*1000)}_${ga}_${gb}`,cx=(ca[0]+cb[0])*.5,cy=(ca[1]+cb[1])*.5,e={id,groups:[ga,gb],phase:'circle',centerX:cx,centerY:cy,until:time+3.2+h01(ga,gb,7)*1.8};this.encounters.push(e);for(const u of [...A,...B])u.encounterId=id;return}}
  _updateEncounters(time,game){for(const e of this.encounters){const units=this.units.filter(u=>u.encounterId===e.id);if(time>=e.until){if(e.phase==='circle'){e.phase='scatter';e.until=time+2.4+h01(e.groups[0],e.groups[1],19)*2.2;for(let i=0;i<units.length;i++){const u=units[i],a=h01(u.wanderSeed,Math.floor(time*3),5)*TAU,r=34+h01(u.wanderSeed,9)*58;[u.targetX,u.targetY]=safeActorPoint(game.room,e.centerX+Math.cos(a)*r,e.centerY+Math.sin(a)*r*.72,u.wanderSeed)}}else{for(const u of units){u.encounterId=null;u.groupCooldown=time+5+h01(u.wanderSeed,3)*4}e.done=true}}if(e.phase==='circle'){for(let i=0;i<units.length;i++){const u=units[i],a=time*1.58+i*TAU/Math.max(1,units.length),r=29;[u.targetX,u.targetY]=safeActorPoint(game.room,e.centerX+Math.cos(a)*r,e.centerY+Math.sin(a)*r*.68,u.wanderSeed);u.desiredSpeed=38}}else if(e.phase==='scatter'){for(const u of units)u.desiredSpeed=31}}
    this.encounters=this.encounters.filter(e=>!e.done)
  }
  _completedTargets(dt,time,game){this.groupClock-=dt;if(this.groupClock<=0){this._mergeEncounteringGroups();this._startFullGroupEncounter(time,game);this.groupClock=.35}this._updateEncounters(time,game);const groups=this.groups();for(let i=0;i<this.units.length;i++){const u=this.units[i];if(u.encounterId)continue;u.think-=dt;if(u.think>0)continue;const mates=u.groupId!=null?(groups.get(u.groupId)||[]):[];if(mates.length>=2){const leader=mates[0],gi=mates.indexOf(u);if(leader===u||!Number.isFinite(leader.groupTargetX)||leader.groupTargetUntil<time){const a=h01(u.wanderSeed,Math.floor(time*.31),31)*TAU,r=90+110*h01(u.wanderSeed,Math.floor(time*.23),33);const [tx,ty]=safeActorPoint(game.room,W*.5+Math.cos(a)*r,PLAY_H*.5+Math.sin(a)*r*.65,u.wanderSeed);leader.groupTargetX=tx;leader.groupTargetY=ty;leader.groupTargetUntil=time+2.2+h01(u.wanderSeed,Math.floor(time),35)*3.2}const a=(gi-1)*2.35+u.phase,rr=gi?18:0;[u.targetX,u.targetY]=safeActorPoint(game.room,leader.groupTargetX+Math.cos(a)*rr,leader.groupTargetY+Math.sin(a)*rr*.7,u.wanderSeed);u.desiredSpeed=28+mates.length*2.5}else{const a=h01(u.wanderSeed,Math.floor(time*.37),41)*TAU,r=80+160*h01(u.wanderSeed,Math.floor(time*.29),43);[u.targetX,u.targetY]=safeActorPoint(game.room,W*.5+Math.cos(a)*r,PLAY_H*.5+Math.sin(a)*r*.62,u.wanderSeed);u.desiredSpeed=26}u.think=.75+h01(u.wanderSeed,Math.floor(time),47)*1.25}}
  update(dt,now,game){if(!this.units.length)return;const obj=game.currentObjective,completed=game.state.roomComplete(game.room.spec),ot=obj?game.room.objects[obj.object_id]:null,[ox,oy]=ot?game.room.center(ot):[game.x,game.y],time=now/1000;if(completed&&!this.wasCompleted){this._seedGroups();this.groupClock=0}this.wasCompleted=completed;if(completed)this._completedTargets(dt,time,game);for(let i=0;i<this.units.length;i++){const u=this.units[i];if(!completed){u.groupId=null;u.encounterId=null;u.think-=dt;if(u.think<=0){const mid=.50+.25*h01(i,Math.floor(time*.65),17),baseX=lerp(game.x,ox,mid),baseY=lerp(game.y,oy,mid),a=u.phase+time*.20+h01(i,Math.floor(time),81)*1.5,r=18+22*h01(i,Math.floor(time*.5),39);[u.targetX,u.targetY]=safeActorPoint(game.room,baseX+Math.cos(a)*r,baseY+Math.sin(a)*r*.72,u.wanderSeed);u.desiredSpeed=26+8*Math.sin(time*.21+u.phase);u.think=.34+h01(i,Math.floor(time),99)*.48}}
      let dx=u.targetX-u.x,dy=u.targetY-u.y,d=Math.hypot(dx,dy)||1,spd=u.desiredSpeed||26;u.vx+=(dx/d*spd-u.vx)*(1-Math.exp(-dt*4.2));u.vy+=(dy/d*spd-u.vy)*(1-Math.exp(-dt*4.2));const [avx,avy]=localObstacleRepulsion(game.room,u.x,u.y,30,3.5);u.vx+=avx*90*dt;u.vy+=avy*90*dt;
      const prx=u.x-game.x,pry=u.y-game.y,prd=Math.hypot(prx,pry)||1;if(prd<42){const repel=(42-prd)*2.1;u.vx+=prx/prd*repel;u.vy+=pry/prd*repel}for(const o of this.units)if(o!==u){const rx=u.x-o.x,ry=u.y-o.y,rd=Math.hypot(rx,ry)||1;if(rd<17){u.vx+=rx/rd*(17-rd)*1.45;u.vy+=ry/rd*(17-rd)*1.45}}
      let nx=clamp(u.x+u.vx*dt,7,W-7),ny=clamp(u.y+u.vy*dt,7,PLAY_H-7);const nt=game.room.tile(nx,ny),nk=`${nt[0]},${nt[1]}`,wet=game.room.water.has(nk)&&!game.room.bridgeOpen(nk);if(game.room.border.has(nk)||game.room.walls.has(nk)||wet){u.vx*=.24;u.vy*=.24;const [sx,sy]=safeActorPoint(game.room,u.x,u.y,u.wanderSeed);u.vx+=(sx-u.x)*dt*9;u.vy+=(sy-u.y)*dt*9;nx=u.x;ny=u.y}u.x=nx;u.y=ny;
      u.splashClock=Math.max(0,(u.splashClock||0)-dt);const wi=nearestWaterInfo(game.room,u.x,u.y,20);if(wi&&u.splashClock<=0&&Math.hypot(u.vx,u.vy)>12){game.waterSplash(u.x,u.y,.42);u.splashClock=.55+h01(u.wanderSeed,Math.floor(time*4),61)*.5}
    }}
  render(game,now){const roles=game.art.roles.mini_robots||{};for(let i=0;i<this.units.length;i++){const u=this.units[i],frames=roles[u.variant]||roles.teal||{},moving=Math.hypot(u.vx,u.vy)>3,fr=moving?((((now/1000*5+i)|0)&1)?'walk_a':'walk_b'):(((now/1000+u.phase)%5.1)>4.88?'blink':'idle'),name=frames[fr]||frames.idle;if(!name)continue;const [ow,oh]=game.art.worldSize(name),w=ow*1.52,h=oh*1.52,tint=game.hdTint(name,'robot_faces',178+i*9),spark=game.luts.rgb('discoveries',190+i*7);game.renderer.addHD(name,u.x,u.y,w,h,.99,false,0,tint);if(((now/260+i)|0)%7===0)game.renderer.add('spark',u.x+Math.cos(now/600+u.phase)*6,u.y-h*.30+Math.sin(now/720+u.phase)*4,1.4,1.4,spark,.45,true)}}
}

class FireflyField{
  constructor(){this.f=[]}
  init(room){this.f=[];for(let i=0;i<14;i++){const h=hash32(room.index,i,3909),t=room.nearestWalkable([2+h%(GRID_W-4),2+(h>>>8)%(GRID_H-4)]),[x,y]=room.center(t);this.f.push({x:x+(h>>>16)%12-6,y:y+(h>>>22)%10-5,phase:h01(h,7)*TAU,idx:150+(h%100),clock:h01(h,11)*.2})}}
  update(dt,now,game){const time=now/1000;for(const f of this.f){f.x=clamp(f.x+Math.cos(time*.37+f.phase)*dt*2.2,4,W-4);f.y=clamp(f.y+Math.sin(time*.43+f.phase)*dt*1.6,4,PLAY_H-4);f.clock-=dt;if(f.clock<=0){f.clock=.10+h01(Math.floor(time*4),f.idx)*.16;game.particles.mothTrail(f.x,f.y,-Math.cos(time+f.phase)*2,-Math.sin(time+f.phase)*2,f.idx,0)}}}
  render(game,now){for(const f of this.f){const c=game.luts.rgb('moth_spark',f.idx+Math.floor(now/120)%24),a=.58+.30*Math.sin(now/520+f.phase);game.renderer.add('orb',f.x,f.y,5.0,3.8,c,.032,true);game.renderer.add('spark',f.x,f.y,1.5,1.5,c,a,true)}}
}

class WoodlandCreatures{
  constructor(){this.units=[];this.roomKey=''}
  init(room){this.units=[];this.roomKey=room.key;for(const g of room.creatureGroups||[]){const base=room.center(g.spawn||[5,5]),count=clamp(g.count||1,1,8);for(let i=0;i<count;i++){const a=(i+.25)*TAU/count+h01(g.seed||0,i)*.5,[x,y]=safeActorPoint(room,base[0]+Math.cos(a)*20,base[1]+Math.sin(a)*15,g.seed||0);this.units.push({id:`${g.id}_${i}`,kind:g.kind||'rabbit',x,y,homeX:x,homeY:y,vx:0,vy:0,phase:h01(g.seed||1,i,91)*TAU,targetX:x,targetY:y,think:.05+h01(i,g.seed||2)*.6,idle:0,cornerCooldown:0,jumpTimer:0,catTargetId:null,catInterestUntil:0,catRestUntil:0,splashClock:h01(g.seed||1,i,12)*.7,wanderSeed:hash32(g.seed||1,i,9952)})}}}
  nearest(kind,u,maxD=1e9){let best=null,bd=maxD;for(const o of this.units){if(o===u||o.kind!==kind)continue;const d=dist(u.x,u.y,o.x,o.y);if(d<bd){best=o;bd=d}}return best}
  nearestAny(kinds,u,maxD=1e9){let best=null,bd=maxD;const set=new Set(kinds);for(const o of this.units){if(o===u||!set.has(o.kind))continue;const d=dist(u.x,u.y,o.x,o.y);if(d<bd){best=o;bd=d}}return best}
  byId(id){return this.units.find(u=>u.id===id)||null}
  groupCenter(kind){const list=this.units.filter(u=>u.kind===kind);if(!list.length)return null;let x=0,y=0;for(const u of list){x+=u.x;y+=u.y}return[x/list.length,y/list.length,list.length]}
  chooseWaypoint(u,i,t,game){const pd=dist(u.x,u.y,game.x,game.y),rnd=h01(i,Math.floor(t*.7),u.kind.length),idleR=12+18*rnd;let tx=u.homeX+Math.cos(t*.13+u.phase)*idleR,ty=u.homeY+Math.sin(t*.11+u.phase)*idleR*.68,spd=14;
    if(u.kind==='rabbit'){const cat=this.nearest('cat',u,100);if(pd<62||cat){const sx=cat?cat.x:game.x,sy=cat?cat.y:game.y,dx=u.x-sx,dy=u.y-sy,d=Math.hypot(dx,dy)||1;tx=u.x+dx/d*75;ty=u.y+dy/d*58;spd=58}else spd=22}
    else if(u.kind==='squirrel'){const cat=this.nearest('cat',u,125);if(cat||pd<54){const sx=cat?cat.x:game.x,sy=cat?cat.y:game.y,dx=u.x-sx,dy=u.y-sy,d=Math.hypot(dx,dy)||1;tx=u.x+dx/d*84;ty=u.y+dy/d*62;spd=51}else spd=25}
    else if(u.kind==='cat'){
      if(u.catTargetId&&t>=u.catInterestUntil){u.catTargetId=null;u.catRestUntil=t+1.6+h01(u.wanderSeed,Math.floor(t),71)*2.4}
      let prey=null;if(t>=u.catRestUntil){prey=u.catTargetId?this.byId(u.catTargetId):this.nearestAny(['squirrel','rabbit'],u,190);if(prey&&!u.catTargetId){u.catTargetId=prey.id;u.catInterestUntil=t+2.4+h01(u.wanderSeed,Math.floor(t*.5),73)*3.0}}
      if(prey){tx=prey.x+Math.cos(u.phase)*18;ty=prey.y+Math.sin(u.phase)*14;spd=48}
      else{const wi=nearestWaterInfo(game.room,u.x,u.y,120),play=(h01(u.wanderSeed,Math.floor(t*.20),97)>.68);if(wi&&play){const dx=u.x-wi.x,dy=u.y-wi.y,d=Math.hypot(dx,dy)||1;tx=wi.x+dx/d*(TILE*.78);ty=wi.y+dy/d*(TILE*.78);spd=31}else if(pd>75&&pd<185){tx=game.x+Math.cos(u.phase)*64;ty=game.y+Math.sin(u.phase)*46;spd=32}else spd=23}
    }
    else if(u.kind==='pixie'){const o=game.currentObjective&&game.room.objects[game.currentObjective.object_id];if(o){const [ox,oy]=game.room.center(o);tx=ox+Math.cos(t*.40+u.phase)*34;ty=oy+Math.sin(t*.43+u.phase)*24;spd=31}else spd=24}
    else if(u.kind==='mushroom_pixie'){const gnome=this.nearest('gnome',u,170),swirl=this.groupCenter('mushroom_pixie');let cx=u.homeX,cy=u.homeY;if(swirl){cx=swirl[0];cy=swirl[1]}if(gnome){cx=lerp(cx,lerp(gnome.homeX,gnome.x,.45),.48);cy=lerp(cy,lerp(gnome.homeY,gnome.y,.45),.48)}const r=(swirl&&swirl[2]>1)?18+4*Math.sin(t*.7+u.phase):12;tx=cx+Math.cos(t*1.25+u.phase)*r;ty=cy+Math.sin(t*1.45+u.phase)*r*.78;spd=(swirl&&swirl[2]>1)?35:24}
    else if(u.kind==='gnome'){const mp=this.nearest('mushroom_pixie',u,170);if(mp){tx=mp.x+Math.cos(u.phase)*18;ty=mp.y+Math.sin(u.phase)*12;spd=21}else{spd=13;tx=u.homeX+Math.cos(t*.09+u.phase)*12;ty=u.homeY+Math.sin(t*.11+u.phase)*9}}
    [u.targetX,u.targetY]=safeActorPoint(game.room,tx,ty,u.wanderSeed);u.desiredSpeed=spd
  }
  update(dt,now,game){const t=now/1000;for(let i=0;i<this.units.length;i++){const u=this.units[i];u.cornerCooldown=Math.max(0,(u.cornerCooldown||0)-dt);u.splashClock=Math.max(0,(u.splashClock||0)-dt);
      if((u.kind==='squirrel'||u.kind==='rabbit')&&u.cornerCooldown<=0){const cell=game.room.tile(u.x,u.y),edge=(cell[0]<=1||cell[0]>=GRID_W-2||cell[1]<=1||cell[1]>=GRID_H-2);if(edge){const dx=W*.5-u.x,dy=PLAY_H*.5-u.y,d=Math.hypot(dx,dy)||1;u.vx=dx/d*72;u.vy=dy/d*72;u.jumpTimer=.38;u.cornerCooldown=2.8;[u.targetX,u.targetY]=safeActorPoint(game.room,u.x+dx/d*54,u.y+dy/d*44,u.wanderSeed)}}
      u.think-=dt;if(u.think<=0&&u.jumpTimer<=0){this.chooseWaypoint(u,i,t,game);u.think=.28+h01(i,Math.floor(t),391)*.72}if(u.jumpTimer>0){u.jumpTimer=Math.max(0,u.jumpTimer-dt);u.desiredSpeed=72}
      const dx=u.targetX-u.x,dy=u.targetY-u.y,d=Math.hypot(dx,dy)||1,spd=u.desiredSpeed||16;u.vx+=(dx/d*spd-u.vx)*(1-Math.exp(-dt*(u.jumpTimer>0?7.2:3.6)));u.vy+=(dy/d*spd-u.vy)*(1-Math.exp(-dt*(u.jumpTimer>0?7.2:3.6)));
      const [avx,avy]=localObstacleRepulsion(game.room,u.x,u.y,34,4.1);u.vx+=avx*96*dt;u.vy+=avy*96*dt;
      for(const o of this.units)if(o!==u){const rx=u.x-o.x,ry=u.y-o.y,rd=Math.hypot(rx,ry)||1;if(rd<18){u.vx+=rx/rd*(18-rd)*1.25;u.vy+=ry/rd*(18-rd)*1.25}}
      let nx=clamp(u.x+u.vx*dt,6,W-6),ny=clamp(u.y+u.vy*dt,6,PLAY_H-6);const nt=game.room.tile(nx,ny),nk=`${nt[0]},${nt[1]}`,hard=game.room.border.has(nk)||game.room.walls.has(nk),wet=game.room.water.has(nk)&&!game.room.bridgeOpen(nk);if(hard){u.vx*=.28;u.vy*=.28;nx=u.x;ny=u.y;u.think=0}else if(wet){u.vx*=.78;u.vy*=.78;if(u.splashClock<=0&&Math.hypot(u.vx,u.vy)>10){game.waterSplash(nx,ny,.58);u.splashClock=.34+h01(u.wanderSeed,Math.floor(t*5),83)*.45}}u.x=nx;u.y=ny
    }}
  render(game,now){const roles=game.art.roles.creatures||{},time=now/1000;for(let i=0;i<this.units.length;i++){const u=this.units[i],frames=roles[u.kind]||{},moving=Math.hypot(u.vx,u.vy)>4,blink=!moving&&((time+u.phase)%5.3>5.02),fr=moving?((((time*4+i)|0)&1)?'walk_a':'walk_b'):blink?'blink':'idle',name=frames[fr]||frames.idle;if(!name)continue;const [ow,oh]=game.art.worldSize(name),scale=(u.kind==='pixie'||u.kind==='mushroom_pixie')?1.62:1.755,w=ow*scale,h=oh*scale,tint=game.hdTint(name,(u.kind==='pixie'||u.kind==='mushroom_pixie')?'fx_creature':'discoveries',175+i*11);game.renderer.addHD(name,u.x,u.y,w,h,.98,false,u.jumpTimer>0?Math.sin(time*12+u.phase)*.04:0,tint);if((u.kind==='pixie'||u.kind==='mushroom_pixie')&&((now/260+i)|0)%6===0){const c=game.luts.rgb('fx_creature',205+i*7);game.renderer.add('spark',u.x+Math.cos(time+u.phase)*8,u.y-h*.18+Math.sin(time*.8+u.phase)*5,1.5,1.5,c,.48,true)}}}
}

class GamepadInput{
  constructor(){this.index=null;this.label='';this.states=[];this.axisBaseline=[];this.padIdentity='';this.connectedAt=0;window.addEventListener('gamepadconnected',e=>{if(this.index==null)this.index=e.gamepad.index;this.label=e.gamepad.id||'controller';this.padIdentity='';this.states=[];this.axisBaseline=[]});window.addEventListener('gamepaddisconnected',e=>{if(this.index===e.gamepad.index){this.index=null;this.states=[];this.axisBaseline=[];this.padIdentity=''}})}
  _pad(){const pads=Array.from(navigator.getGamepads?.()||[]).filter(Boolean);let p=this.index!=null?pads.find(x=>x.index===this.index):null;if(!p&&pads.length){p=pads[0];this.index=p.index;this.label=p.id||'controller'}return p}
  _dead(v,d=.20){v=Number(v)||0;const a=Math.abs(v);return a<=d?0:Math.sign(v)*(a-d)/(1-d)}
  _axis(p,i){const raw=Number(p.axes?.[i])||0,base=p.mapping==='standard'?0:(this.axisBaseline[i]||0);return this._dead(clamp(raw-base,-1,1))}
  _value(p,i){return clamp(Number(p.buttons?.[i]?.value??(p.buttons?.[i]?.pressed?1:0))||0,0,1)}
  _pov(v){if(!Number.isFinite(v))return[0,0];const values=[[-1,0,-1],[-.714,1,-1],[-.428,1,0],[-.143,1,1],[.143,0,1],[.429,-1,1],[.714,-1,0],[1,-1,-1]];let best=null,bd=.13;for(const [q,x,y] of values){const d=Math.abs(v-q);if(d<bd){best=[x,y];bd=d}}return best||[0,0]}
  _seed(p,now){this.padIdentity=`${p.index}|${p.id}|${p.buttons?.length||0}|${p.axes?.length||0}`;this.states=[];this.axisBaseline=(p.mapping==='standard'?[]:Array.from(p.axes||[],v=>Number(v)||0));for(let i=0;i<(p.buttons?.length||0);i++){const raw=this._value(p,i)>.72;this.states[i]={raw,pressed:raw,changed:now,armed:!raw}}this.connectedAt=now}
  poll(now=performance.now()){
    const p=this._pad();if(!p)return{connected:false,x:0,y:0,gather:false,just:new Set(),held:new Set(),id:''};const identity=`${p.index}|${p.id}|${p.buttons?.length||0}|${p.axes?.length||0}`;if(identity!==this.padIdentity)this._seed(p,now);
    let x=0,y=0;const pairs=[[0,1],[2,3],[3,4]],first=[this._axis(p,0),this._axis(p,1)];let best=first,bm=Math.hypot(...best);if(p.mapping!=='standard'){for(const [a,b] of pairs){if(a>=p.axes.length||b>=p.axes.length)continue;const q=[this._axis(p,a),this._axis(p,b)],m=Math.hypot(...q);if(m>bm+.12&&m<=1.35){best=q;bm=m}}}x=best[0];y=best[1];
    const held=new Set(),just=new Set();for(let i=0;i<(p.buttons?.length||0);i++){let st=this.states[i];if(!st){st=this.states[i]={raw:false,pressed:false,changed:now,armed:true}}const v=this._value(p,i),press=p.mapping==='standard'?.72:.88,release=p.mapping==='standard'?.30:.24,raw=st.raw?v>release:v>press;if(raw!==st.raw){st.raw=raw;st.changed=now}if(raw!==st.pressed&&now-st.changed>=55){st.pressed=raw;if(!raw)st.armed=true;else if(st.armed){just.add(i);st.armed=false}}if(st.pressed)held.add(i)}
    if(held.has(14))x-=1;if(held.has(15))x+=1;if(held.has(12))y-=1;if(held.has(13))y+=1;if(p.mapping!=='standard'&&p.axes.length>4&&Math.abs(x)+Math.abs(y)<.05){const hi=p.axes.length-1,raw=Number(p.axes[hi])||0,base=this.axisBaseline[hi]||0;if(Math.abs(raw-base)>.12){const [px,py]=this._pov(raw);x+=px;y+=py}}
    const d=Math.hypot(x,y);if(d>1){x/=d;y/=d}return{connected:true,x,y,gather:held.has(1),just,held,id:p.id||'controller',mapping:p.mapping||'generic'}
  }
}

class Game{
  constructor(canvas,data,refImg,bumpImg,specImg,normalImg){
    this.canvas=canvas;this.maps=data.maps;this.storyData=data.story;this.sprites=data.sprites;
    this.luts=new LUTManager(data.luts);this.art=new HDArtSheet(refImg,data.hdAtlas,bumpImg,specImg,normalImg);this.painter=new StaticPainter(this.art,this.luts,{floorSnapshot:true});this.atlas=new SpriteAtlas(this.sprites);this.graphics=loadGraphicsSettings();this.renderer=new GLRenderer(canvas,this.atlas,this.art,bumpImg,specImg,normalImg,this.graphics);this.effects=new EffectsLibrary(data.effects,this.luts);
    this.state=new StoryState(this.storyData);this.rooms=this.storyData.rooms.map((sp,i)=>new Room(i,sp,this.maps));this.room=this.rooms[this.state.room];this.room.bridgeBuilt=this.room.key==='tin_stream'&&this.state.roomComplete(this.room.spec);this.levelMenuIndex=this.state.room;
    this.mothSpecs=new Map();for(const r of Object.values(this.maps.rooms))for(const m of r.moth_pickups||[])this.mothSpecs.set(m.id,m);this.totalMoths=STARTING_MOTHS+this.mothSpecs.size;
    const spawn=this.room.spawnFromSide(this.room.spec.previous_side,this.room.spec.previous_fraction);[this.x,this.y]=this.room.center(spawn);this.vx=this.vy=0;
    this.flock=new Flock(this.x,this.y);this.rebuildFlock();
    this.robotCatalog=this.buildRobotCatalog();
    this.followers=new Followers(this.robotCatalog);this.followers.sync(this.state,this.x,this.y,this.room,this.art);
    this.miniGuides=new MiniRobotGuides();this.miniGuides.init(this.room,this.state);this.creatures=new WoodlandCreatures();this.creatures.init(this.room);this.fireflies=new FireflyField();this.fireflies.init(this.room);
    this.particles=new ParticleField();this.fx=new ShaderFX(this.effects);this.gamepad=new GamepadInput();this.gamepadLabel='';
    this.keys=new Set();this.mousePath=[];this.mousePathI=0;this.mouseTarget=null;this.mouseControl=false;this.mouseStall=0;this.gatherMouse=false;this.lastManualPulse=-9999;this.pulseSource='';this.pulseLight=0;this.playerSplashClock=0;this.blockedRecoveryTime=0;this.lastKeyboardMoveAt=-9999;this.transitionCooldown=0;this.pendingRoomTransition=null;this.paused=false;this.last=performance.now();this.lastPresented=0;this.fpsSamples=[];this.bgKey='';this.currentStatic=null;this.toastTimer=0;this.uiDirty=true;this.currentObjective=null;this.activeObjectiveMarker=null;this.completionHud='';this.completionHudTimer=0;this.ambientLevel=Number(this.graphics.ambientInitial??.68);this.frameErrorCount=0;this.lastFrameError='';this.contextLost=false;this.recoveryTimer=0;this.updateFaultState=new Map();this.updateFaultLog=[];this.lastFaultBadgeAt=0;this.lastFaultPersistAt=0;window.relayMothDiagnostics=()=>this.diagnostics();this.flock.configure(this.graphics);
    this.initForest();this.bind();this.bindRendererRecovery();this.updateUI();this.ensureBackground(true);this.showRoomStoryIfNeeded();
    try{this.profiler=globalThis.RelayForestProfiler?.attach(this)||null}catch(e){console.warn('Local timing recorder unavailable',e)}
    requestAnimationFrame(t=>this.loop(t))
  }
  scheduleContextRecovery(reason='lost'){clearTimeout(this.recoveryTimer);let state={at:0,count:0};try{state=JSON.parse(sessionStorage.getItem('relayMothContextRecovery39951')||'null')||state}catch(_e){}const now=Date.now();state.count=(now-state.at<15000)?state.count+1:1;state.at=now;try{sessionStorage.setItem('relayMothContextRecovery39951',JSON.stringify(state))}catch(_e){}if(state.count>1){this.lastFrameError=`WebGL context ${reason}; automatic reload suppressed after repeated loss`;const badge=$('#runtimeStatus');if(badge){badge.textContent='WEBGL CONTEXT LOST · AUTO-RELOAD SUPPRESSED · PRESS F10 THEN REFRESH';badge.classList.add('show')}return}this.recoveryTimer=setTimeout(()=>location.reload(),2200)}
  bindRendererRecovery(){
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.contextLost=true;this.lastFrameError='WebGL context lost';this.persistFaultDiagnostic();this.toast('Graphics context reset — one recovery reload scheduled.',2.5);this.scheduleContextRecovery('lost')});
    this.canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(this.recoveryTimer);this.contextLost=false;this.scheduleContextRecovery('restored')});
    window.addEventListener('blur',()=>this.keys.clear());
    window.addEventListener('pagehide',()=>{this.rememberForest();this.state.save()});
  }
  diagnostics(){const rw=this.renderer?.nativeW||0,rh=this.renderer?.nativeH||0;return{version:'4.15',room:this.room?.key||null,position:[this.x,this.y],inputMode:this.inputMode||'none',keys:[...this.keys],frameErrorCount:this.frameErrorCount,lastFrameError:this.lastFrameError,updateFaults:Object.fromEntries([...this.updateFaultState].map(([k,v])=>[k,{total:v.total||0,consecutive:v.consecutive||0,last:v.last||'',lastAt:v.lastAt||0,suspendedUntil:v.suspendedUntil||0}])),recentFaults:this.updateFaultLog.slice(-24),renderer:{native:[rw,rh],requested:[this.renderer?.requestedNativeW||rw,this.renderer?.requestedNativeH||rh],renderScale:this.renderer?.renderScale??1,pixelBudget:MAX_FRAMEBUFFER_PIXELS,estimatedCoreTargetBytes:Math.round(rw*rh*15),shadowMask:[this.renderer?.shadowMask?.w||0,this.renderer?.shadowMask?.h||0],contextLost:this.contextLost,retainedStaticCanvas:!!this.currentStatic,staticRefresh:this.staticRefreshStats||null,waterMask:this.renderer?.lastWaterMaskUpdate||null},surfaceFX:this.renderer?.surfaceFX?.diagnostics?.()||null,foliageFX:this.renderer?.foliageFX?.diagnostics?.()||null,heroGrass:{rendered:0,front:0,authoredClumps:this.room?.grassClumps?.length||0,legacyPath:'shader-fallback-v3.999-compat'},floaterFX:{rendered:this.floaterRendered||0,authoredClumps:this.room?.floaterClumps?.length||0}}}
  persistFaultDiagnostic(){const now=performance.now();if(now-this.lastFaultPersistAt<750)return;this.lastFaultPersistAt=now;try{localStorage.setItem('relayMothLastFault399',JSON.stringify(this.diagnostics()))}catch(_e){}}
  showFaultBadge(label,msg=''){const now=performance.now();if(now-this.lastFaultBadgeAt<450)return;this.lastFaultBadgeAt=now;const badge=$('#runtimeStatus');if(badge){badge.textContent=`RECOVERED ${label}${msg?` · ${msg}`:''}`.slice(0,96);badge.classList.add('show');clearTimeout(this._faultBadgeTimer);this._faultBadgeTimer=setTimeout(()=>badge.classList.remove('show'),1800)}}
  noteUpdateFault(name,err,critical=false){const now=performance.now(),msg=String(err?.message||err),stack=String(err?.stack||'').slice(0,1800);let st=this.updateFaultState.get(name);if(!st){st={total:0,consecutive:0,last:'',lastAt:0,suspendedUntil:0};this.updateFaultState.set(name,st)}st.total++;st.consecutive++;st.last=msg;st.lastAt=now;this.frameErrorCount++;this.lastFrameError=`update/${name}: ${msg}`;this.updateFaultLog.push({time:Date.now(),room:this.room?.key||null,subsystem:name,message:msg,stack});if(this.updateFaultLog.length>48)this.updateFaultLog.splice(0,this.updateFaultLog.length-48);if(!critical){const delay=st.consecutive<=1?180:st.consecutive===2?500:st.consecutive===3?1400:Math.min(8000,2200+st.consecutive*650);st.suspendedUntil=now+delay}console.error(`Relay Moth Forest update fault [${name}]`,err);this.showFaultBadge(`UPDATE/${name.toUpperCase()}`,msg);this.persistFaultDiagnostic()}
  updateStep(name,fn,{critical=false}={}){let st=this.updateFaultState.get(name),now=performance.now();if(st&&!critical&&now<st.suspendedUntil)return false;try{fn();if(st&&st.consecutive){st.consecutive=0;st.suspendedUntil=0}return true}catch(err){this.noteUpdateFault(name,err,critical);return false}}
  frameFault(err,where){this.frameErrorCount++;this.lastFrameError=`${where}: ${err?.message||err}`;console.error('Relay Moth Forest frame fault',where,err);this.paused=false;/* Never clear held keys here. Clearing them caused held W/S to remain dead until key-up/key-down after any recovered update error. */const msg=String(err?.message||err);this.updateFaultLog.push({time:Date.now(),room:this.room?.key||null,subsystem:`frame/${where}`,message:msg,stack:String(err?.stack||'').slice(0,1800)});if(this.updateFaultLog.length>48)this.updateFaultLog.splice(0,this.updateFaultLog.length-48);this.showFaultBadge(`${where.toUpperCase()} FAULT`,msg);this.persistFaultDiagnostic()}
  resumeFromInput(){if(this.paused){this.paused=false;const b=$('#pauseBadge');if(b)b.classList.add('hidden');this.toast('PLAY',.8)}}
  sparkPulse(source='manual'){
    if(this.forestEncounters?.active){this.confirmForestEncounter();return true}
    if(this.forestEncounters?.finishFinale()){this.showEndingIfNeeded();this.updateUI();return true}
    const now=performance.now(),gap=source==='gamepad'?320:180;if(now-this.lastManualPulse<gap)return false;
    this.lastManualPulse=now;this.pulseSource=source;
    this.updateStep('pulse-objectives',()=>this.checkObjectives('pulse'),{critical:true});
    // Inspection pauses simulation. Keep the mechanism visible instead of
    // freezing a full pulse, particles and light over its route controls.
    if(this.forestEncounters?.active||(this.forestEncounters?.finale&&!this.forestEncounters.finale.ready))return true;
    this.flock.pulse=1;this.pulseLight=1;
    this.updateStep('forest-pulse',()=>this.forestLife?.pulse(this.x,this.y));
    this.updateStep('pulse-particles',()=>this.particles.pulse(this.x,this.y));
    this.updateStep('pulse-shader',()=>this.fx.add('pulse',this.x,this.y,null,.82,[1.15,0,0,0]));
    this.updateStep('pulse-water',()=>this.renderer.surfaceFX?.addWaterRipple(this.x,this.y,{radius:92,amplitude:.92,foam:.55,life:1.25}));return true;
  }
  waterSplash(x,y,intensity=.55){this.particles.splash(x,y,intensity);this.renderer.surfaceFX?.addWaterRipple(x,y,{radius:38+intensity*34,amplitude:.36+intensity*.58,foam:.64+intensity*.82,life:.78+intensity*.52})}
  recoverPlayerIfBlocked(dt=0){
    if(this.room.walkablePixel(this.x,this.y,PLAYER_COLLISION_R)){this.blockedRecoveryTime=0;return false}
    // First resolve a tiny numerical overlap locally. Do not snap to a tile centre just
    // because the circle was a fraction of a pixel inside a collision edge for one frame.
    const [rx,ry]=this.room.resolveCircle(this.x,this.y,PLAYER_COLLISION_R),localShift=dist(this.x,this.y,rx,ry);
    if(localShift<=3.2&&this.room.walkablePixel(rx,ry,PLAYER_COLLISION_R)){this.x=rx;this.y=ry;this.blockedRecoveryTime=0;return true}
    this.blockedRecoveryTime+=dt;if(this.blockedRecoveryTime<.38)return false;
    const t=this.room.nearestClearWalkable(this.room.tile(this.x,this.y),PLAYER_COLLISION_R),[x,y]=this.room.center(t);this.x=x;this.y=y;this.vx=this.vy=0;this.blockedRecoveryTime=0;this.mousePath=[];this.mousePathI=0;this.particles.teleport(x,y);this.fx.add('teleport',x,y,this.luts.rgb('moth_spark',230),.55);this.toast('Path recovered.',.8);return true
  }
  renderObjectiveHud(pending){
    const hud=$('#objectiveHud');hud.replaceChildren();const living=this.room.spec.pattern==='living_forest';hud.classList.toggle('living',living);
    const current=document.createElement('div');current.className='objectiveCurrent';
    const local=this.forestContext,finale=this.forestEncounters?.finaleLine();
    current.textContent=finale||local?.line||(pending?`${living?'':'OBJECTIVE · '}${pending.hint||this.room.spec.prompt}`:(this.room.spec.next_room==null?'FOREST RESTORED · keep exploring':this.room.key==='morning_garden'?'THE MORNING GARDEN IS COMPLETE · the optional forest continuation is through the east hedge gate':'OBJECTIVE COMPLETE · find the glowing gate'));
    hud.append(current);
    const control=finale?'Watch or keep walking · SPACE / A / ESC skips to the conclusion':local?.control||(pending?.interaction==='pulse'?'Pulse nearby · SPACE / controller A':'');
    if(control){const help=document.createElement('div');help.className='objectiveControl';help.textContent=control;hud.append(help)}
    const done=this.room.spec.objects.filter(o=>this.state.isDone(o.object_id));
    for(const obj of done.slice(living?-1:-4)){const line=document.createElement('div');line.className='objectiveDone';line.textContent=`${obj.optional?'◇':'✓'} ${this.completionText(obj)}`;if(this.completionHud===this.completionText(obj)&&this.completionHudTimer>0)line.classList.add('latest');hud.append(line)}
    hud.classList.toggle('success',!pending);
  }
  collectedMothSpecs(){const out=[];for(const id of this.state.moths){const m=this.mothSpecs.get(id);if(m)out.push(m)}return out}
  rebuildFlock(){this.flock.rebuild(this.x,this.y,this.collectedMothSpecs())}
  buildRobotCatalog(){const out={pip:{id:'pip',variant:'cream',name:'Pip',room:'fern_hollow'}};for(const [roomKey,r] of Object.entries(this.maps.rooms))for(const bot of r.decor_robots||[])if(bot.id)out[bot.id]={...bot,room:roomKey};return out}
  initForest(){
    this.forestContext=null;this.forestContextKey='';
    this.forestEncounters=globalThis.RelayForestEncounters?new RelayForestEncounters.System(this.room,this.state,this.storyData.campaign).enter(this.maps.rooms[this.room.key]):null;
    if(globalThis.RelayForestEncounters)RelayForestEncounters.renderPanel(this);
    if(!globalThis.RelayForestLife){this.forestLife=null;if(this.flock)this.flock.ecology=null;return}
    this.forestLife=new RelayForestLife.System();this.forestLife.restore(this.state.forestMemory);this.forestLife.enter(this.room,this.state,this.maps.rooms[this.room.key]);this.flock.ecology=this.forestLife;
  }
  rememberForest(){if(this.forestLife)this.state.forestMemory=this.forestLife.serialize()}
  refreshForest(){this.rememberForest();this.initForest();this.updateUI()}
  objectiveReady(obj){return this.state.ready(obj)}
  confirmForestEncounter(){
    const result=this.forestEncounters?.confirm({x:this.x,y:this.y});if(globalThis.RelayForestEncounters)RelayForestEncounters.renderPanel(this);
    this.keys.clear();if(!result)return false;
    this.toast(result.line,4);if(result.restoring)this.checkObjectives('pulse');this.updateUI();return true;
  }
  cancelForestEncounter(){const cancelled=this.forestEncounters?.cancel();if(globalThis.RelayForestEncounters)RelayForestEncounters.renderPanel(this);this.keys.clear();this.updateUI();return cancelled}
  updateForestEncounterContext(){
    const local=this.forestEncounters?.context({x:this.x,y:this.y})||null,finale=this.forestEncounters?.finaleLine()||'',key=[local?.obj?.object_id,local?.line,local?.control,finale].join('|');
    if(key===this.forestContextKey)return;this.forestContext=local;this.forestContextKey=key;this.updateUI();
  }
  forestEncounterInput(gp){
    const e=this.forestEncounters;if(!e?.active)return false;
    if(gp?.just?.has(1)){this.cancelForestEncounter();return true}
    if(gp?.just?.has(0)){this.confirmForestEncounter();return true}
    if(gp?.just?.has(12)||gp?.just?.has(14)){e.shift(-1);RelayForestEncounters.renderPanel(this)}
    if(gp?.just?.has(13)||gp?.just?.has(15)){e.shift(1);RelayForestEncounters.renderPanel(this)}
    const dpad=[12,13,14,15].some(button=>gp?.held?.has(button)),axis=dpad?0:Math.abs(gp?.x||0)>.55?Math.sign(gp.x):Math.abs(gp?.y||0)>.55?Math.sign(gp.y):0;
    if(axis&&axis!==this.forestEncounterAxis){e.shift(axis);RelayForestEncounters.renderPanel(this)}this.forestEncounterAxis=axis;
    return true;
  }
  showEndingIfNeeded(){
    const campaign=this.storyData.campaign,id=campaign?.completion_object;if(!id||!this.state.isDone(id)||this.state.endings.has(id))return false;
    if(this.room.key==='forest_heart'&&this.forestEncounters&&!this.forestEncounters.finale?.ready&&this.forestEncounters.beginFinale()){this.updateUI();return false}
    const ending=campaign.ending||{},title=ending.title||'THE FOREST KEEPS SINGING',lines=Array.isArray(ending.lines)?ending.lines:[];
    $('#storyBody').textContent=[title,...lines,'The paths remain open. Return to the places and friends you restored.'].join('\n\n');$('#storyModal').classList.remove('hidden');this.state.endings.add(id);this.rememberForest();this.state.save();return true;
  }
  initMiniRobots(){this.miniGuides?.init(this.room,this.state)}
  updateMiniRobots(dt,now){this.miniGuides?.update(dt,now,this)}
  renderMiniRobots(now){this.miniGuides?.render(this,now)}
  isModal(){return !!this.forestEncounters?.active||!!globalThis.rmfEditor?.active||!$('#storyModal').classList.contains('hidden')||!$('#helpModal').classList.contains('hidden')||!$('#graphicsMenu').classList.contains('hidden')||!$('#colourLab').classList.contains('hidden')||!$('#advancedLut').classList.contains('hidden')}
  levelMenuOpen(){return !$('#levelMenu').classList.contains('hidden')}
  showRoomStoryIfNeeded(){if(this.showEndingIfNeeded())return;const k=this.room.key;if(this.state.shown.has(k))return;this.state.shown.add(k);this.state.save();const intro=this.room.spec.intro||[];$('#storyBody').textContent=intro.slice(1).join(' ');$('#storyModal').classList.remove('hidden')}
  dismissStory(){if(!$('#storyModal').classList.contains('hidden'))$('#storyModal').classList.add('hidden')}
  toast(text,d=2.2){const e=$('#toast');e.textContent=text;e.classList.add('show');this.toastTimer=d}
  hdTint(name,elementOverride=null,index=170){const m=this.art.regionMeta(name),element=elementOverride||m.element;if(!element)return[1,1,1];return this.luts.rgb(element,index)}
  roomUnlocked(i){if(!Number.isInteger(i)||i<0||i>=this.storyData.rooms.length)return false;if(i===0)return true;const sp=this.storyData.rooms[i];if(this.state.shown.has(sp.key))return true;return this.roomUnlocked(i-1)&&this.state.roomComplete(this.storyData.rooms[i-1])}
  updateUI(){const sp=this.room.spec;$('#roomTitle').textContent=`${sp.index+1}/${this.storyData.rooms.length}  ${sp.title}`;$('#roomSubtitle').textContent=sp.subtitle||'';$('#roomLead').textContent=(sp.intro||[])[0]||'';const pending=this.state.pending(sp);this.forestContext=this.forestEncounters?.context({x:this.x,y:this.y})||null;this.currentObjective=this.forestContext&&!this.forestContext.done&&this.forestContext.ready?this.forestContext.obj:pending;this.renderObjectiveHud(pending);$('#mothHud').textContent=`✦ ${this.flock.m.length}/${this.totalMoths}`;this.uiDirty=false}
  bgSignature(){return`${this.room.key}|${this.luts.signature()}|${this.renderer.nativeW}x${this.renderer.nativeH}|${this.painter.colorPolicy}`}
  releaseCurrentStatic(){if(this.currentStatic){releaseCanvasBacking(this.currentStatic);this.currentStatic=null}}
  syncEditorRenderStage(){this.room.bridgeProgress=this.room.key==='tin_stream'?this.room.spec.objects.filter(o=>this.state.isDone(o.object_id)).length:0;this.room.bridgeBuilt=this.room.key==='tin_stream'&&this.state.roomComplete(this.room.spec)}
  editorBackgroundKey(){return this.bgSignature()}
  staticTerrainContext(){
    const imageKey=image=>image?[image.currentSrc||image.src||'',image.width,image.height]:null;
    return{renderWidth:this.renderer.nativeW,renderHeight:this.renderer.nativeH,logicalWidth:W,logicalHeight:H,tileSize:TILE,columns:GRID_W,rows:GRID_H,
      sourceRef:this.maps,rendererRef:this.renderer,artRef:this.art,atlasRef:this.art.img,normalRef:this.art.normalImg,specularRef:this.art.specImg,
      colorPolicy:this.painter.colorPolicy,
      // Theme names alone do not change when a color is edited in place.
      lutSignature:JSON.stringify([this.luts.signature(),this.luts.data,Array.from(this.luts.elementChannel||[])]),
      resourceSignature:JSON.stringify([this.art.regions,this.art.meta,this.art.roles,this.art.worldScale,imageKey(this.art.img),imageKey(this.art.normalImg),imageKey(this.art.specImg)])};
  }
  refreshEditorStatic({force=false}={}){
    this.painter.setFloorSnapshotEnabled(!this.graphics?.referenceRendering);
    this.syncEditorRenderStage();this.releaseCurrentStatic();this.art.trimTintCache?.(96);
    const planner=globalThis.RelayStaticTerrain,previous=this.staticTerrainSnapshot,renderer=this.renderer,startCalls=renderer.backgroundUploadCalls||0,startBytes=renderer.backgroundUploadBytes||0;
    let snapshot=null,plan;
    perfMeasure('static.plan',()=>{
      try{snapshot=planner?.capture(this.room,this.staticTerrainContext())||null;plan=planner?.plan(previous,snapshot)||{kind:'full',reason:'planner-unavailable'}}
      catch(_err){plan={kind:'full',reason:'invalid-context'}}
      if(force)plan={...plan,kind:'full',reason:'forced'};
      else if(previous&&(!renderer.backgroundReady||this.staticBackgroundRevision!==renderer.backgroundRevision))plan={...plan,kind:'full',reason:'stale-background'};
      if(plan.kind==='patch'){
        try{plan=planner.plan(previous,snapshot,{overlayBounds:this.painter.staticOverlayBounds(this.room,this.state)})}
        catch(_err){plan={...plan,kind:'full',reason:'invalid-overlay-bounds'}}
      }
    });
    // Asset replacement on an existing HDArtSheet must also discard derived
    // tint/normal tiles; their historical keys identify sprite names, not images.
    if(previous?.valid&&snapshot?.valid&&previous.references[2]===this.art&&(previous.resourceSignature!==snapshot.resourceSignature||previous.references.slice(3).some((ref,i)=>ref!==snapshot.references[i+3]))){
      for(const cache of [this.art.tintCache,this.art.normalTransformCache]){if(cache){for(const canvas of cache.values())releaseCanvasBacking(canvas);cache.clear()}}
    }
    const stats={mode:plan.kind,reason:plan.reason,colorPolicy:this.painter.colorPolicy,changedCells:plan.changedCellCount||0,rasterCells:0,rasterPixels:0,pixels:0,uploadCalls:0,uploadBytes:0,scratchMode:plan.kind==='patch'?plan.scratchMode:plan.kind==='noop'?'none':'full',scratchPixels:0,scratchBytes:0,scratchAllocationAttempts:0,scratchAllocations:0,scratchAllocationPixels:0,scratchAllocationBytes:0,colorSyncAttempts:0,colorSyncReads:0,colorSyncPixels:0,colorSyncMs:0,readbackPixels:0,floorReplayCells:0,floorSnapshotHits:0,floorSnapshotMisses:0,floorSnapshotCaptureReadbackPixels:0,floorSnapshotCaptureAttemptPixels:0,floorSnapshotCopiedBytes:0,floorSnapshotFailures:0,floorSnapshot:null,regions:[],retainedScratchPixels:0};
    this.staticRefreshStats=stats;
    const paint=build=>{
      this.painter.lastScratchAllocation=null;
      this.painter.lastColorSync=null;this.painter.lastFloorWork=null;
      try{return build()}
      finally{
        const a=this.painter.lastScratchAllocation;
        if(a){stats.scratchAllocationAttempts+=a.attempts;stats.scratchAllocations+=a.count;stats.scratchAllocationPixels+=a.pixels;stats.scratchAllocationBytes+=a.pixels*4;stats.scratchPixels=Math.max(stats.scratchPixels,a.maxMapPixels);stats.scratchBytes=Math.max(stats.scratchBytes,a.peakBytes)}
        const s=this.painter.lastColorSync;
        if(s){stats.colorSyncAttempts+=s.attempts;stats.colorSyncReads+=s.reads;stats.colorSyncPixels+=s.pixels;stats.colorSyncMs+=s.ms;stats.readbackPixels+=s.pixels}
        const f=this.painter.lastFloorWork;if(f){stats.floorReplayCells+=f.tileCalls;stats.floorSnapshotHits+=f.cacheHits;stats.floorSnapshotMisses+=f.cacheMisses;stats.floorSnapshotCaptureReadbackPixels+=f.captureReadbackPixels;stats.floorSnapshotCaptureAttemptPixels+=f.captureAttemptPixels;stats.floorSnapshotCopiedBytes+=f.copiedBytes;stats.floorSnapshotFailures+=f.keyFailures+f.captureFailures+f.copyFailures;stats.readbackPixels+=f.captureReadbackPixels;stats.floorSnapshot=this.painter.floorSnapshotDiagnostics()}
      }
    };
    const full=()=>{
      stats.mode='full';stats.scratchMode='full';stats.rasterCells+=GRID_W*GRID_H;stats.pixels+=renderer.nativeW*renderer.nativeH;stats.rasterPixels+=renderer.nativeW*renderer.nativeH;
      const staticCanvas=paint(()=>perfMeasure('static.build',()=>this.painter.build(this.room,this.state,renderer.nativeW,renderer.nativeH))),materialMaps=this.painter.lastMaterialMaps;
      try{renderer.setBackground(staticCanvas,materialMaps)}finally{releaseCanvasBacking(staticCanvas);releaseCanvasBacking(materialMaps?.normal);releaseCanvasBacking(materialMaps?.spec);this.painter.lastMaterialMaps=null}
    };
    try{
      // A no-op is valid only while the previous GPU contents still exist.
      // Context loss can occur without a terrain mutation or a revision bump.
      if(renderer.gl?.isContextLost?.())throw new Error('Static background context lost');
      if(plan.kind==='patch'){
        try{
          for(const region of plan.regions){
            const rasterPixels=(region.rasterWidth??region.width)*(region.rasterHeight??region.height);
            stats.rasterCells+=(region.tx1-region.tx0)*(region.ty1-region.ty0);stats.pixels+=region.width*region.height;stats.rasterPixels+=rasterPixels;stats.regions.push({...region});
            const staticCanvas=paint(()=>perfMeasure('static.patch.build',()=>this.painter.buildPatch(this.room,this.state,renderer.nativeW,renderer.nativeH,region)));
            try{renderer.patchBackground(region,staticCanvas)}finally{releaseCanvasBacking(staticCanvas);this.painter.lastMaterialMaps=null}
          }
        }catch(err){stats.reason='patch-failed';stats.repairError=String(err?.message||err);full()}
      }else if(plan.kind!=='noop')full();
      // The only retained authority is data. Commit after all color regions and
      // their unchanged material baseline are coherent, or full repair succeeds.
      this.staticTerrainSnapshot=snapshot;this.staticBackgroundRevision=renderer.backgroundRevision;this.bgKey=this.editorBackgroundKey();
    }catch(err){renderer.backgroundReady=false;this.staticTerrainSnapshot=null;this.staticBackgroundRevision=null;this.bgKey='';stats.reason='refresh-failed';this.painter.clearFloorSnapshot?.('refresh-failed');throw err}
    finally{stats.uploadCalls=(renderer.backgroundUploadCalls||0)-startCalls;stats.uploadBytes=(renderer.backgroundUploadBytes||0)-startBytes;stats.floorSnapshot=this.painter.floorSnapshotDiagnostics()}
    perfMeasure('ui.update',()=>this.updateUI());return stats;
  }
  effectiveWaterAuthority(){const out=new Uint8Array(GRID_W*GRID_H);for(const k of this.room.water){if(this.room.bridgeOpen(k))continue;const [tx,ty]=k.split(',').map(Number);if(tx>=0&&tx<GRID_W&&ty>=0&&ty<GRID_H)out[ty*GRID_W+tx]=1}return out}
  waterRevisionSignature(){return JSON.stringify([this.room.key,this.room.bridgeProgress,Array.from(this.room.water).sort()])}
  refreshEditorWater(){
    this.syncEditorRenderStage();
    const next=perfMeasure('water.authority.diff',()=>this.effectiveWaterAuthority()),revision=this.waterRevisionSignature(),sameBase=this.waterAuthorityRoomKey===this.room.key&&this.waterAuthority instanceof Uint8Array&&this.waterAuthority.length===next.length&&this.waterMaskCanvas;
    let changed=null;if(sameBase){changed=[];for(let i=0;i<next.length;i++)if(this.waterAuthority[i]!==next[i])changed.push(i)}
    let waterMask=this.waterMaskCanvas,logicalRects=[],oldCanvas=null;
    perfMeasure('water.mask.patch',()=>{if(!sameBase){oldCanvas=waterMask;waterMask=this.buildWaterMask()}else if(changed.length){const x=waterMask.getContext('2d');x.fillStyle='#fff';for(const i of changed){const tx=i%GRID_W,ty=Math.floor(i/GRID_W);x.clearRect(tx*TILE,ty*TILE,TILE,TILE);if(next[i])x.fillRect(tx*TILE,ty*TILE,TILE,TILE);logicalRects.push({x0:tx*TILE,y0:ty*TILE,x1:(tx+1)*TILE,y1:(ty+1)*TILE})}}});
    const delta=sameBase?{fromRevision:String(this.waterRevision||''),toRevision:revision,logicalRects,logicalChangedCells:changed.length}:null;
    const result=perfMeasure('water.refresh.total',()=>this.renderer.setWaterMask(waterMask,revision,this.graphics,delta));
    this.waterMaskCanvas=waterMask;this.waterAuthority=next;this.waterAuthorityRoomKey=this.room.key;this.waterRevision=revision;if(oldCanvas&&oldCanvas!==waterMask)releaseCanvasBacking(oldCanvas);return result;
  }
  refreshEditorFoliage(){this.syncEditorRenderStage();const grassDescriptor=perfMeasure('foliage.grass-descriptor.build',()=>this.buildGrassSurfaceDescriptor());this.renderer.setGrassDescriptor(grassDescriptor,this.graphics);perfMeasure('foliage.descriptor.build',()=>this.renderer.setFoliageDescriptor(this.buildFoliageDescriptor(grassDescriptor),this.graphics))}
  ensureBackground(force=false){this.syncEditorRenderStage();const k=this.editorBackgroundKey();if(!force&&k===this.bgKey)return;this.refreshEditorStatic({force:true});this.refreshEditorWater();this.refreshEditorFoliage();this.bgKey=k}
  buildWaterMask(){
    // The first context request selects the backing store. Bounded updates read
    // this mask on the CPU; requesting the hint later cannot undo GPU stalls.
    const c=new OffscreenCanvas(W,H),x=c.getContext('2d',{willReadFrequently:true});x.clearRect(0,0,W,H);x.fillStyle='#fff';for(const k of this.room.water){if(this.room.bridgeOpen(k))continue;const [tx,ty]=k.split(',').map(Number);x.fillRect(tx*TILE,ty*TILE,TILE,TILE)}return c
  }
  buildGrassSurfaceDescriptor(){const room=this.room;if(room.grassClumps?.length){return{logicalWidth:W,playHeight:PLAY_H,signature:JSON.stringify([room.key,room.grassClumps]),seed:room.index+9981,clumps:room.grassClumps.map((c,i)=>({x:c.x??room.center(c.tile||[3,3])[0],y:c.y??room.center(c.tile||[3,3])[1],radius:c.radius??22,seed:c.seed??hash32(room.index,i,9981),density:c.density??1}))}}const objects=new Set(Object.values(room.objects||{}).map(p=>p.join(','))),candidates=[];for(let ty=2;ty<GRID_H-2;ty++)for(let tx=2;tx<GRID_W-2;tx++){const k=`${tx},${ty}`;if(room.walls.has(k)||room.water.has(k)||room.border.has(k)||room.bridgeCells.has(k)||objects.has(k))continue;const score=hash32(tx,ty,room.index+9981);candidates.push({tx,ty,score})}candidates.sort((a,b)=>a.score-b.score);const clumps=[];for(const q of candidates){const x=q.tx*TILE+TILE/2+((q.score>>>9)%9)-4,y=q.ty*TILE+TILE/2+((q.score>>>15)%7)-3;if(clumps.some(c=>dist(c.x,c.y,x,y)<31))continue;clumps.push({x,y,radius:20+(q.score%14),seed:q.score,density:1});if(clumps.length>=10+(room.index%4))break}return{logicalWidth:W,playHeight:PLAY_H,signature:`${room.key}|fallback:${clumps.length}`,seed:room.index+9981,clumps}}
  buildFoliageDescriptor(base=null){const d=base||this.buildGrassSurfaceDescriptor(),objectiveRole=this.art.roles.objective||{},excludedSprites=[...new Set((this.room.spec.objects||[]).map(o=>objectiveRole[o.kind]).filter(Boolean))];return{...d,roomKey:this.room.key,signature:`${d.signature}|foliage-v414|exclude:${excludedSprites.join(',')}`,excludedSprites}}
  mutableSprite(name,x,y,opts={}){if(!name||!this.art.regions[name])return[0,0];const info=this.art.tintInfo(name,this.luts,opts.element||null,opts.tintIndex??156),meta=this.art.regionMeta(name),scale=this.painter.spriteScale(name,opts.scale??1),[w,h]=this.art.worldSize(name,scale),anchor=opts.anchor||'bottom',cy=anchor==='bottom'?y-h/2:anchor==='top'?y+h/2:y,hasTint=!!info?.colour,tint=hasTint?hexRgb(info.colour):[1,1,1],tintStrength=hasTint?(opts.tintStrength??info?.strength??meta.tint_strength??0):0;this.renderer.addMutableHD(name,x,cy,w,h,opts.alpha??1,Number(opts.rot)||0,tint,!!opts.flip,tintStrength);return[w,h]}
  mutableGlow(x,y,element,index,r=18,a=.26){this.renderer.addMutable('orb',x,y,r*2,r*2,this.luts.rgb(element,index),a,true)}
  renderMutablePattern(){const room=this.room,p=room.spec.pattern||room.spec.key,done=room.spec.objects.filter(o=>this.state.isDone(o.object_id)).length,cx=W/2,cy=PLAY_H*.54,skip=id=>room.patternExclusions?.has(id);
    if(p==='bridge'){const segs=room.bridgeSegments||[],stage=Math.min(room.bridgeProgress,segs.length),all=segs.flat(),pts=all.length?all:[[19,9],[20,9]],bx=pts.reduce((a,b)=>a+b[0],0)/pts.length*TILE+TILE/2,by=pts.reduce((a,b)=>a+b[1],0)/pts.length*TILE+TILE/2,br=this.art.roles.bridge||{},deck=br.deck||'bridge_deck_tile',island=br.island||'bridge_island_tile',complete=br.complete||'bridge_complete';if(stage>=segs.length&&this.art.regions[complete]){const xs=[...new Set([...all,...(room.bridgeIsland||[])].map(q=>q[0]))].sort((a,b)=>a-b),ys=[...new Set([...all,...(room.bridgeIsland||[])].map(q=>q[1]))].sort((a,b)=>a-b),mx=(xs[0]+xs[xs.length-1]+1)*TILE/2,my=(ys[0]+ys[ys.length-1]+1)*TILE/2,w=(xs[xs.length-1]-xs[0]+1)*TILE,h=(ys[ys.length-1]-ys[0]+1)*TILE;this.mutableSprite(complete,mx,my+h/2,{anchor:'bottom',element:'blockers',tintIndex:138,tintStrength:.025,alpha:1,scale:1})}else{for(const q of room.bridgeIsland||[]){const [ix,iy]=room.center(q);this.mutableSprite(island,ix,iy+TILE/2,{anchor:'bottom',element:'blockers',tintIndex:118,tintStrength:.035,alpha:.99,scale:1})}for(let si=0;si<segs.length;si++){const built=si<stage;for(const q of segs[si]){const [x,y]=room.center(q);if(built)this.mutableSprite(deck,x,y+TILE/2,{anchor:'bottom',element:'blockers',tintIndex:135+si*12,tintStrength:.035,alpha:.995,scale:1});else this.mutableGlow(x,y,'discoveries',125+si*25,14,.035)}}}this.mutableGlow(bx,by,'discoveries',170+stage*18,44,.08+.035*stage)}
    if(p==='orchard')for(let i=0;i<4;i++){if(skip(`orchard:lamp:${i}`))continue;this.mutableGlow(150+i*115,74,'discoveries',180+i*15+done*8,24,.17)}
    if(p==='battery'){const orbs=['orb_magenta','orb_green','orb_orange','orb_cyan','orb_purple'];for(let i=0;i<orbs.length;i++){if(skip(`battery:orb:${i}`))continue;const a=i/orbs.length*TAU-.5,r=82,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.52;this.mutableGlow(x,y,'stars',205+i*7+done*4,27,.20)}}
    if(p==='dawn'){if(!skip('dawn:orb'))this.mutableSprite('orb_orange',cx,150,{anchor:'center',element:'discoveries',alpha:done?1:.72,scale:1.25});if(done&&!skip('dawn:swirl')){this.mutableSprite('swirl_large',cx,cy+20,{anchor:'center',scale:1.45,alpha:.36,element:'moth_spark',tintStrength:.025});this.mutableGlow(cx,cy,'discoveries',248,70,.26)}}
  }
  renderMutableProceduralDecor(){for(const d of RelayProceduralDecor.enumerate(this.room,this.art.roles)){this.mutableSprite(d.sprite,d.x,d.y,{alpha:d.alpha,element:d.element,tintIndex:d.tintIndex,flip:!!d.flip,scale:d.scale??1});if(d.glow)this.mutableGlow(d.glow.x,d.glow.y,d.glow.element,d.glow.index,d.glow.radius,d.glow.alpha)}}
  renderMutableEditorDecor(){for(const d of this.room.editorDecor||[]){const name=d.sprite;if(!name||!this.art.regions[name])continue;const meta=this.art.regionMeta(name),element=d.element||meta.element||'far_forest',scale=clamp(Number(d.scale??1),.25,4),alpha=clamp(Number(d.alpha??1),0,1),x=Number(d.x)||0,y=Number(d.y)||0;this.mutableSprite(name,x,y,{anchor:'bottom',element,scale,alpha,flip:!!d.flip,rot:Number(d.rot)||0,tintIndex:d.tint_index??156,tintStrength:d.tint_strength??meta.tint_strength??.07});const g=d.glow;if(g)this.mutableGlow(x+Number(g.dx||0),y+Number(g.dy||0),g.element||element,Number(g.index??180),Number(g.radius??18),Number(g.alpha??.18))}}
  renderMutableRobots(){for(let i=0;i<(this.room.decorRobots||[]).length;i++){const d=this.room.decorRobots[i];if(d.id&&this.state.hasRobot(d.id))continue;const [x,y]=this.room.center(d.tile),name=this.painter.robotFrame(d.variant||'cream','idle'),[ow,oh]=this.art.worldSize(name),w=ow*.84,h=oh*.84;this.mutableSprite(name,x,y+10,{alpha:.96,element:'robot_faces',tintIndex:175+((i*19)%45),scale:.84});this.mutableGlow(x,y+8-h*.5,'robot_faces',205+(i*17)%38,16,.10)}}
  renderMutableCompletedObjectives(){const roomDone=this.state.roomComplete(this.room.spec),roles=this.art.roles.objective||{};for(const obj of this.room.spec.objects){if(!this.state.isDone(obj.object_id)||this.room.objectFxHidden?.has(obj.object_id)||obj.kind==='pip')continue;if(this.room.spec.pattern==='living_forest'&&globalThis.RelayForestPresentation)continue;const tile=this.room.objects[obj.object_id];if(!tile)continue;const [x,y]=this.room.center(tile),name=roles[obj.kind];if(name){this.mutableSprite(name,x,y+12,{element:'discoveries',alpha:.97});this.mutableGlow(x,y,'discoveries',225,obj.kind==='dawn'?50:26,.26)}if(roomDone)this.mutableGlow(x,y,'discoveries',245,23,.14)}}
  renderMutableGates(){const draw=(side,f,open)=>{if(!side)return;const t=this.room.doorTile(side,f,1),[x,y]=this.room.center(t),[,gh]=this.art.worldSize('gate');if(open){this.mutableGlow(x,y,'tree_lights',238,44,.31);this.mutableSprite('gate',x,y+gh*.42,{alpha:1,element:'blockers',tintStrength:.055})}else{this.mutableSprite('gate',x,y+gh*.42,{alpha:.82,element:'tree_shadow',tintIndex:138,tintStrength:.34});this.mutableGlow(x,y,'blockers',86,20,.10)}};draw(this.room.spec.previous_side,this.room.spec.previous_fraction,true);draw(this.room.spec.next_side,this.room.spec.next_fraction,this.state.roomComplete(this.room.spec))}
  renderMutablePresentation(){this.renderMutablePattern();this.renderMutableProceduralDecor();this.renderMutableEditorDecor();this.renderMutableRobots();this.renderMutableCompletedObjectives();this.renderMutableGates()}
  foliageInteractionSources(){const out=[],push=(id,type,priority,x,y,vx,vy,w,h,radius,strength=1)=>{w=Math.max(1,Number(w)||1);h=Math.max(1,Number(h)||1);const bottomY=y+h*.5,tileSpan=Math.max(1,Math.round(w/TILE)),footHalfW=Math.max(4.5,w*(type==='player'?.30:.28)),groupedHalfW=Math.min(Math.max(footHalfW,footHalfW+(tileSpan-1)*TILE*.34),Math.max(footHalfW,w*.46)),lowerRise=Math.min(h*.62,Math.max(7,h*(type==='player'?.44:.40)));out.push({id,type,priority,x,y:bottomY,vx:vx||0,vy:vy||0,radius,strength,halfW:groupedHalfW,halfH:lowerRise,spriteW:w,spriteH:h,groupSpan:tileSpan})};push('player','player',100,this.x,this.y,this.vx,this.vy,18,20,23,1.0);const rv=this.art.roles.robot_variants||{};for(let i=0;i<Math.min(3,this.followers.units.length);i++){const u=this.followers.units[i],frames=rv[u.variant]||rv.cream||{},name=frames.idle||'robot_warm',[ow,oh]=this.art.regions[name]?this.art.worldSize(name):[16,18],w=ow*.84,h=oh*.84;push(`follower:${u.id||i}`,'follower',80-i,u.x,u.y,u.vx||0,u.vy||0,w,h,19,.82)}const nearest=(units,type,limit,priority,radius,sizeFn,strength=.62)=>{const a=(units||[]).map((u,i)=>({u,i,d:dist(this.x,this.y,u.x,u.y)})).sort((a,b)=>a.d-b.d).slice(0,limit);for(const q of a){const u=q.u,[w,h]=sizeFn(u);push(`${type}:${u.id||u.kind||q.i}`,type,priority-q.i,u.x,u.y,u.vx||0,u.vy||0,w,h,radius,strength)}};if((this.graphics.foliageQuality??3)>=3){const mr=this.art.roles.mini_robots||{};nearest(this.miniGuides?.units,'mini',1,42,14,u=>{const f=mr[u.variant]||mr.teal||{},n=f.idle;const [ow,oh]=n&&this.art.regions[n]?this.art.worldSize(n):[10,12];return[ow*1.52,oh*1.52]});const cr=this.art.roles.creatures||{};nearest((this.creatures?.units||[]).filter(u=>!['pixie','mushroom_pixie'].includes(u.kind)),'wildlife',1,34,17,u=>{const f=cr[u.kind]||{},n=f.idle,base=n&&this.art.regions[n]?this.art.worldSize(n):[12,12],sc=(u.kind==='pixie'||u.kind==='mushroom_pixie')?1.62:1.755;return[base[0]*sc,base[1]*sc]})}
    // Residents share presentation's current body frame and .69 scale. Their
    // lower-edge sources are additive: the original six retain their order,
    // priority and budgets, including every quality setting below three.
    if((this.graphics.foliageQuality??3)===3&&Array.isArray(this.forestLife?.residents)){
      const residents=this.forestLife.residents,selected=[],time=Math.max(0,Number.isFinite(this.forestLife.time)?this.forestLife.time:0);
      for(let i=0;i<Math.min(24,residents.length);i++){
        const a=residents[i];
        if(!a||a.hidden||!Number.isFinite(a.x)||!Number.isFinite(a.y)||Math.abs(a.x)>=4096||Math.abs(a.y)>=4096)continue;
        const profile=a.profile||a.archetype||'gardener',fallback=profile==='gardener'?'ivy':profile==='mechanic'?'orange':profile==='surveyor'?'headset':profile==='lantern'?'cyan':profile==='scavenger'?'black':'cream';
        const frames=rv[a.variant||fallback]||rv[fallback]||rv.cream||{},vx=Number.isFinite(a.vx)?a.vx:0,vy=Number.isFinite(a.vy)?a.vy:0,phase=Number.isFinite(a.phase)?a.phase:0,gait=Number.isFinite(a.gait)?a.gait:time*7;
        const moving=Math.hypot(vx,vy)>.6,blink=((time+phase)%5.9)<.13||a.gesture==='sleep',frame=moving?((Math.floor(gait)&1)?'walk_a':'walk_b'):(blink?'blink':'idle'),name=frames[frame]||frames.idle||'robot_warm';
        if(typeof name!=='string'||!Object.prototype.hasOwnProperty.call(this.art.regions,name))continue;
        const wh=this.art.worldSize(name),w=wh?.[0]*.69,h=wh?.[1]*.69;
        if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)continue;
        const bob=moving?Math.sin(gait)*.5:Math.sin(time*.8+phase)*.22,bottom=a.y+8+bob;
        if(a.x+w*.5<=0||a.x-w*.5>=W||bottom<=0||bottom-h>=PLAY_H)continue;
        const d=(a.x-this.x)**2+(a.y-this.y)**2;if(!Number.isFinite(d))continue;
        let at=selected.findIndex(q=>d<q.d);if(at<0)at=selected.length;
        if(at<2){selected.splice(at,0,{a,i,d,vx,vy,w,h,centerY:bottom-h*.5});if(selected.length>2)selected.pop()}
      }
      for(let i=0;i<selected.length&&out.length<8;i++){
        const q=selected[i],id=typeof q.a.id==='string'&&q.a.id.length>0&&q.a.id.length<=96?q.a.id:q.i;
        push(`resident:${id}`,'resident',24-i,q.a.x,q.centerY,q.vx,q.vy,q.w,q.h,18,.54);
      }
    }
    return out.slice(0,8)}
  bind(){const c=this.canvas;c.addEventListener('contextmenu',e=>e.preventDefault());
    // v3.98: mouse remains visible and works for DOM menus, but the world canvas
    // intentionally has no pointer movement, pulse, gather, or wheel controls.
    // Keyboard/gamepad are the only gameplay input authorities.
    c.style.cursor='default';
    window.addEventListener('keydown',e=>this.keyDown(e));window.addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()));
    $('#gearButton').onclick=()=>toggleMixer();$('#fxButton').onclick=()=>toggleGraphics();$('#levelButton').onclick=()=>toggleLevelMenu();
    document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).classList.add('hidden'));$('#storyModal').addEventListener('pointerdown',()=>this.dismissStory())
  }
  keyDown(e){const k=e.key.toLowerCase();if(e.repeat&&[' ','f','u','g','l','h','p','f8'].includes(k)){if(k===' '||k==='f8')e.preventDefault();return}if(this.forestEncounters?.active){e.preventDefault();if(e.repeat)return;if(k==='tab'){const buttons=[document.querySelector('#forestEncounterOptions .selected'),$('#forestEncounterConfirm'),$('#forestEncounterCancel')].filter(Boolean);if(buttons.length){let i=buttons.indexOf(document.activeElement);i=(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length;buttons[i].focus()}return}if(['arrowleft','arrowup','a','w'].includes(k)){this.forestEncounters.shift(-1);RelayForestEncounters.renderPanel(this)}else if(['arrowright','arrowdown','d','s'].includes(k)){this.forestEncounters.shift(1);RelayForestEncounters.renderPanel(this)}else if([' ','enter'].includes(k)){if(document.activeElement?.id==='forestEncounterCancel')this.cancelForestEncounter();else this.confirmForestEncounter();}else if(k==='escape')this.cancelForestEncounter();return}if(k==='escape'&&this.forestEncounters?.finishFinale()){e.preventDefault();this.showEndingIfNeeded();this.updateUI();return}if(k==='f11'){e.preventDefault();document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();return}if(k==='u'){toggleMixer();return}if(k==='g'){if(e.target?.tagName==='SELECT'&&e.target.closest?.('#graphicsMenu'))return;toggleGraphics();return}if(k==='l'){toggleLevelMenu();return}
    if(this.levelMenuOpen()){if(k==='escape'){toggleLevelMenu();return}const buttons=[...document.querySelectorAll('#levelList .levelEntry:not(:disabled)')];if(['arrowleft','arrowup','arrowright','arrowdown'].includes(k)&&buttons.length){e.preventDefault();let i=Math.max(0,buttons.indexOf(document.activeElement));i=(i+(k==='arrowleft'||k==='arrowup'?-1:1)+buttons.length)%buttons.length;buttons[i].focus();return}if(k==='enter'&&buttons.length){(buttons.includes(document.activeElement)?document.activeElement:buttons[0]).click();return}return}
    /* v3.999 diagnostic basename compatibility marker: relay-moth-runtime-diagnostics-3999.json */
    if(k==='f2'){e.preventDefault();toggleWysiwygEditor();return}if(k==='f3'){e.preventDefault();toggleColourLab();return}if(k==='f4'){e.preventDefault();toggleAdvanced();return}if(k==='f8'){e.preventDefault();exportRaster();return}if(k==='f10'){e.preventDefault();download('relay-moth-runtime-diagnostics-415.json',JSON.stringify(this.diagnostics(),null,2)+'\n');this.toast('Runtime diagnostics saved.',1.4);return}if(k==='f5'){e.preventDefault();reloadLuts();return}if(k==='f6'){e.preventDefault();this.luts.download();return}if(e.ctrlKey&&k==='z'){if(this.luts.undoOne()){refreshEditors();this.bgKey='';this.ensureBackground(true);this.toast('hidden undo',1)}return}
    if(this.isModal()){if(!$('#storyModal').classList.contains('hidden')&&['escape',' ','enter'].includes(k))this.dismissStory();return}
    if(!$('#lutMixer').classList.contains('hidden'))return;if(k==='h'){toggleHelp();return}if(k==='p'){this.paused=!this.paused;const b=$('#pauseBadge');if(b)b.classList.toggle('hidden',!this.paused);this.toast(this.paused?'PAUSED · movement resumes too':'PLAY',1.2);return}if(k==='q'){this.toast('Close the browser tab to leave the forest.',2);return}
    if(k==='b'){this.graphics.forceCompleteLight=!this.graphics.forceCompleteLight;saveGraphicsSettings(this.graphics);syncGraphicsMenu();this.toast(this.graphics.forceCompleteLight?'FULL-LIGHT OVERRIDE ON':'FULL-LIGHT OVERRIDE OFF',1.4);return}
    if(k===' '){e.preventDefault();if(!e.repeat)this.sparkPulse('keyboard');return}
    if(k==='f'){if(!e.repeat)this.toast(this.flock.cycle(),1);return}
    if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(k)){this.resumeFromInput();this.mouseControl=false;this.mousePath=[];this.lastKeyboardMoveAt=performance.now()}this.keys.add(k)
  }
  setMouseDestination(x,y){this.mouseTarget=[x,y];const start=this.room.tile(this.x,this.y),target=this.room.nearestClearWalkable(this.room.tile(x,y),PLAYER_COLLISION_R),tiles=this.room.findPathClear(start,target,PLAYER_COLLISION_R);this.mousePath=tiles.map(t=>this.room.center(t));this.mousePathI=Math.min(1,this.mousePath.length-1);this.mouseStall=0}
  inputVector(){
    let kx=0,ky=0;if(this.keys.has('a')||this.keys.has('arrowleft'))kx--;if(this.keys.has('d')||this.keys.has('arrowright'))kx++;if(this.keys.has('w')||this.keys.has('arrowup'))ky--;if(this.keys.has('s')||this.keys.has('arrowdown'))ky++;const keyboardActive=Math.abs(kx)+Math.abs(ky)>0;
    const gp=this.gamepad.poll(performance.now());if(gp.connected){if(gp.id!==this.gamepadLabel){this.gamepadLabel=gp.id;this.toast(`${gp.mapping==='standard'?'XBOX/STANDARD':'GENERIC HID'} · ${gp.id.slice(0,34)}`,1.8)}
      if(this.levelMenuOpen()){const buttons=[...document.querySelectorAll('#levelList .levelEntry:not(:disabled)')];if(gp.just.has(9)){toggleLevelMenu();return[0,0]}if(gp.just.has(0)&&buttons.length){(buttons.includes(document.activeElement)?document.activeElement:buttons[0]).click();return[0,0]}if(buttons.length&&(gp.just.has(12)||gp.just.has(13)||gp.just.has(14)||gp.just.has(15))){let i=Math.max(0,buttons.indexOf(document.activeElement)),delta=(gp.just.has(12)||gp.just.has(14))?-1:1;i=(i+delta+buttons.length)%buttons.length;buttons[i].focus()}return[0,0]}
      if(gp.just.has(0))this.sparkPulse('gamepad');if(gp.just.has(2))this.toast(this.flock.cycle(),1);if(gp.just.has(3)&&$('#lutMixer').classList.contains('hidden'))toggleMixer();if(gp.just.has(9))toggleLevelMenu();if(gp.just.has(8))toggleHelp();this.flock.gather=this.keys.has('c')||gp.gather
    }else this.flock.gather=this.keys.has('c');if(this.levelMenuOpen()||this.isModal())return[0,0];
    // Keyboard owns movement while any movement key is held. Never sum noisy gamepad
    // axes into WASD/arrow input: that was capable of changing the movement vector every frame.
    let x=kx,y=ky;if(keyboardActive)this.inputMode='keyboard';else if(gp.connected&&(Math.abs(gp.x)+Math.abs(gp.y)>.0001)){x=gp.x;y=gp.y;this.inputMode='gamepad'}else{this.inputMode='none';x=0;y=0}
    const d=Math.hypot(x,y);if(keyboardActive&&d>0)return[x/d,y/d];return d>1?[x/d,y/d]:[x,y]
  }
  update(dt,now){
    if(this.forestEncounters?.active){this.forestEncounterInput(this.gamepad.poll(performance.now()));return}
    if(this.isModal()){const gp=this.gamepad.poll(performance.now());if(!$('#storyModal').classList.contains('hidden')&&(gp.just.has(0)||gp.just.has(1)))this.dismissStory();return}
    if(this.paused||!$('#lutMixer').classList.contains('hidden'))return;
    if(this.pendingRoomTransition){this.pendingRoomTransition.t-=dt;if(this.pendingRoomTransition.t<=0){const p=this.pendingRoomTransition;this.pendingRoomTransition=null;this.enterRoom(p.target,p.entrySide);return}}
    this.profiler?.guard('simulationStep',dt);
    this.room.bridgeProgress=this.room.key==='tin_stream'?this.room.spec.objects.filter(o=>this.state.isDone(o.object_id)).length:0;
    this.room.bridgeBuilt=this.room.key==='tin_stream'&&this.state.roomComplete(this.room.spec);
    this.transitionCooldown=Math.max(0,this.transitionCooldown-dt);this.toastTimer=Math.max(0,this.toastTimer-dt);if(this.toastTimer<=0)$('#toast').classList.remove('show');
    if(this.completionHudTimer>0){const before=this.completionHudTimer;this.completionHudTimer=Math.max(0,this.completionHudTimer-dt);if(before>0&&this.completionHudTimer===0){this.completionHud='';this.updateUI()}}
    this.flock.configure(this.graphics);this.pulseLight=Math.max(0,this.pulseLight-dt*1.45);
    const roomLit=this.graphics.forceCompleteLight||this.state.roomComplete(this.room.spec),ambientTarget=Number(roomLit?this.graphics.ambientComplete:this.graphics.ambientInitial);
    this.ambientLevel+=((Number.isFinite(ambientTarget)?ambientTarget:.75)-this.ambientLevel)*(1-Math.exp(-dt*.72));

    // Player movement is isolated from every decorative simulation. A creature/firefly/
    // follower fault can no longer abort the frame or destroy held keyboard state.
    this.updateStep('player',()=>{
      const [ix,iy]=this.inputVector(),desiredVx=ix*PLAYER_SPEED,desiredVy=iy*PLAYER_SPEED;
      const px=this.x,py=this.y,[nx,ny]=this.room.movePlayer(px,py,desiredVx*dt,desiredVy*dt,PLAYER_COLLISION_R);
      this.x=nx;this.y=ny;if(dt>1e-6){this.vx=(nx-px)/dt;this.vy=(ny-py)/dt}else{this.vx=0;this.vy=0}
      if(this.inputMode==='none'){this.vx=0;this.vy=0}
    },{critical:true});
    this.playerSplashClock=Math.max(0,this.playerSplashClock-dt);if(this.playerSplashClock<=0&&Math.hypot(this.vx,this.vy)>18&&!waterAt(this.room,this.x,this.y)){const wi=nearestWaterInfo(this.room,this.x,this.y,24);if(wi){const dx=this.x-wi.x,dy=this.y-wi.y,d=Math.hypot(dx,dy)||1,sx=wi.x+dx/d*(TILE*.48),sy=wi.y+dy/d*(TILE*.48);this.waterSplash(sx,sy,.62);this.playerSplashClock=.38+Math.random()*.24}}

    this.updateStep('moth-pickups',()=>this.checkMothPickups(),{critical:true});
    this.updateStep('robot-pickups',()=>this.checkRobotPickups(),{critical:true});
    this.updateStep('forest-encounters',()=>this.forestEncounters?.update(dt,{x:this.x,y:this.y}),{critical:true});
    this.updateStep('objectives',()=>this.checkObjectives(),{critical:true});
    this.updateStep('encounter-guidance',()=>this.updateForestEncounterContext());
    if(this.forestEncounters?.finale?.ready)this.updateStep('forest-conclusion',()=>this.showEndingIfNeeded(),{critical:true});
    this.updateStep('doors',()=>this.checkDoors(),{critical:true});
    this.updateStep('flock',()=>this.flock.update(dt,now/1000,this.x,this.y,this.vx,this.vy,this.particles));
    this.updateStep('followers',()=>{this.followers.sync(this.state,this.x,this.y,this.room,this.art);this.followers.update(dt,now,this.x,this.y,this.room,this.particles,this.fx,this)});
    this.updateStep('forest-life',()=>this.forestLife?.update(dt,{player:{x:this.x,y:this.y,vx:this.vx,vy:this.vy,gather:this.flock.gather},followers:this.followers.units,moths:this.flock.m}));
    this.updateStep('mini-robots',()=>this.updateMiniRobots(dt,now));
    this.updateStep('creatures',()=>this.creatures?.update(dt,now,this));
    this.updateStep('fireflies',()=>this.fireflies.update(dt,now,this));
    this.updateStep('particles',()=>this.particles.update(dt));
    this.updateStep('shader-fx',()=>this.fx.update(dt));
    this.updateStep('surface-fx',()=>this.renderer.surfaceFX?.update(dt,this.graphics));
    this.updateStep('foliage-fx',()=>this.renderer.foliageFX?.update(dt,this.foliageInteractionSources(),this.graphics,now/1000));
  }
  checkMothPickups(){for(const m of this.room.mothPickups){if(this.state.hasMoth(m.id))continue;const [mx,my]=this.room.center(m.tile);if(dist(this.x,this.y,mx,my)<17){this.state.collectMoth(m.id);this.flock.addMoth(m,this.x,this.y);const color=this.luts.rgb('moth_spark',m.colour_index??220);this.particles.burst('pickup',mx,my,34);this.fx.add('pickup',mx,my,color,1.15);this.completionHud='A relay moth joined your sparkling flock.';this.completionHudTimer=3.5;this.updateUI();this.toast(`Relay moth collected · ${this.flock.m.length}/${this.totalMoths}`,1.6);break}}}
  checkRobotPickups(){for(const r of this.room.decorRobots||[]){if(!r.id||this.state.hasRobot(r.id))continue;const [rx,ry]=this.room.center(r.tile);if(dist(this.x,this.y,rx,ry)<30){const perf=RelayPerfProbe.begin('robot-recruit',{room:this.room.key,robotId:r.id});try{this.state.recruitRobot(r.id);this.followers.recruit({...r,name:r.name||r.id},rx,ry);this.particles.teleport(rx,ry);this.fx.add('teleport',rx,ry,null,1.05);this.completionHud=`${r.name||'A forest robot'} joins your walk.`;this.completionHudTimer=3.8;perfMeasure('ui.update.trigger',()=>this.updateUI());this.toast(`${r.name||'Robot'} is following you.`,1.5)}finally{RelayPerfProbe.end(perf)}break}}}
  checkObjectives(){
    const trigger=arguments[0]||'arrival';
    for(const obj of this.room.spec.objects){
      if(this.state.isDone(obj.object_id)||!this.state.ready(obj))continue;
      if((obj.interaction==='pulse')!==(trigger==='pulse'))continue;
      const tile=this.room.objects[obj.object_id];if(!tile)continue;const [ox,oy]=this.room.center(tile),radius=clamp(Number(obj.interaction_radius)||18,12,32);
      if(dist(this.x,this.y,ox,oy)>=radius)continue;
      if(this.forestEncounters&&!this.forestEncounters.allows(obj)){
        if(trigger==='pulse'&&this.forestEncounters.inspect(obj,{x:this.x,y:this.y})){this.keys.clear();RelayForestEncounters.renderPanel(this);this.updateUI();break}
        continue;
      }
      const perf=RelayPerfProbe.begin('objective-complete',{room:this.room.key,objectId:obj.object_id,kind:obj.kind});
      try{
        if(!this.state.complete(obj.object_id))continue;
        this.forestEncounters?.completed(obj);
        if(obj.optional&&obj.discovery_response)this.updateStep('forest-discovery',()=>this.forestLife?.noticeDiscovery?.(obj.object_id,ox,oy,obj.discovery_response));
        this.room.bridgeProgress=this.room.key==='tin_stream'?this.room.spec.objects.filter(o=>this.state.isDone(o.object_id)).length:0;
        this.room.bridgeBuilt=this.room.key==='tin_stream'&&this.state.roomComplete(this.room.spec);
        // Synchronous authority: collision and water before optional celebration.
        if(this.room.key==='tin_stream')perfMeasure('water.bridge.commit.total',()=>this.refreshEditorWater());
        this.completionHud=this.completionText(obj);this.completionHudTimer=5.2;
        if(obj.kind==='pip'){
          this.updateStep('objective-followers',()=>perfMeasure('followers.sync',()=>this.followers.sync(this.state,this.x,this.y,this.room,this.art)),{critical:true});
          this.updateStep('objective-mini-robots',()=>perfMeasure('mini-robots.init',()=>this.miniGuides.init(this.room,this.state)),{critical:true});
        }
        this.updateStep('objective-ui',()=>perfMeasure('ui.update.trigger',()=>this.updateUI()),{critical:true});
        this.updateStep('objective-ending',()=>this.showEndingIfNeeded(),{critical:true});
        this.updateStep('objective-celebration',()=>{
          // The expanded conclusion settles into its authored machinery and
          // nearby residents. Keep the original Dawn celebration untouched.
          if(obj.object_id===this.storyData.campaign?.completion_object){this.forestLife?.noticeDiscovery?.(obj.object_id,ox,oy,'seed');return;}
          this.particles.burst(obj.kind,ox,oy,obj.kind==='dawn'?90:obj.kind==='rivet'?70:48);
          let params=null;
          if(obj.kind==='rivet'){
            const si=Math.max(0,this.room.bridgeProgress-1),seg=this.room.bridgeSegments?.[si]||[];
            if(seg.length){let sx=0,sy=0;for(const t of seg){const c=this.room.center(t);sx+=c[0];sy+=c[1]}sx/=seg.length;sy/=seg.length;params=[si/Math.max(1,this.room.bridgeSegments.length-1),1,si<2?0:1,seg.length];this.fx.add('objective_generic',ox,oy,null,.82);this.fx.add('bridge_build',sx,sy,null,null,params);this.renderer.surfaceFX?.addWaterRipple(sx,sy,{radius:118,amplitude:1.15,foam:1.15,life:1.55});for(const t of seg){const c=this.room.center(t);this.particles.burst('rivet',c[0],c[1],10)}}
          }else this.fx.objective(obj.kind,ox,oy,params);
        },{critical:true});
      }finally{RelayPerfProbe.end(perf)}
      break;
    }
  }
  completionText(obj){if(obj.complete_line)return obj.complete_line;const map={lamp:'Relay lamp awake — the branches glow warm again.',lantern:'Lantern tree restored — another part of the morning song returns.',rivet:'Bridge anchor restored — a new section of the crossing unfolds.',pip:'Pip is awake — the little robot joins your journey.',beacon:'Home beacon lit — Pip has found the warm signal.',bell:'Bell-fruit ringing — its note travels through the orchard.',star:'Ground-star gathered — the battery constellation grows brighter.',dawn:'Dawn core restored — morning light spreads across the forest.'};return map[obj.kind]||this.room.spec.complete_line||'The forest remembers another light.'}
  beginRoomTransition(target,entrySide){if(this.pendingRoomTransition)return;const delay=this.graphics.portalFX?.42:0;if(delay>0){this.fx.add('portal_end',this.x,this.y,null,1.38);this.particles.pulse(this.x,this.y);this.pendingRoomTransition={target,entrySide,t:delay};this.transitionCooldown=.95}else this.enterRoom(target,entrySide)}
  checkDoors(){if(this.transitionCooldown>0||this.pendingRoomTransition)return;const sp=this.room.spec;const tryDoor=(side,f,target,entrySide,requires)=>{if(side==null||target==null)return false;if(requires&&!this.state.roomComplete(sp))return false;const [dx,dy]=this.room.center(this.room.doorTile(side,f,1));if(dist(this.x,this.y,dx,dy)<18){this.beginRoomTransition(target,entrySide);return true}return false};if(sp.next_room!=null){const ts=this.rooms[sp.next_room].spec.previous_side||({EAST:'WEST',WEST:'EAST',NORTH:'SOUTH',SOUTH:'NORTH'}[sp.next_side]);if(tryDoor(sp.next_side,sp.next_fraction,sp.next_room,ts,true))return}if(sp.previous_room!=null){const ts=this.rooms[sp.previous_room].spec.next_side||({EAST:'WEST',WEST:'EAST',NORTH:'SOUTH',SOUTH:'NORTH'}[sp.previous_side]);tryDoor(sp.previous_side,sp.previous_fraction,sp.previous_room,ts,false)}}
  enterRoom(index,entrySide){if(!Number.isInteger(index)||!this.rooms[index])return false;this.pendingRoomTransition=null;globalThis.rmfEditor?.beforeRoomChange?.();this.rememberForest();this.state.room=index;this.state.save();this.room=this.rooms[index];globalThis.rmfEditor?.onRoomChanged?.();this.room.bridgeProgress=this.room.key==='tin_stream'?this.room.spec.objects.filter(o=>this.state.isDone(o.object_id)).length:0;this.room.bridgeBuilt=this.room.key==='tin_stream'&&this.state.roomComplete(this.room.spec);const sp=this.room.spec;let f=.5;if(entrySide&&sp.previous_side===entrySide)f=sp.previous_fraction;else if(entrySide&&sp.next_side===entrySide)f=sp.next_fraction;let [x,y]=this.room.center(this.room.spawnFromSide(entrySide||sp.previous_side,f));if(!this.room.walkablePixel(x,y,PLAYER_COLLISION_R)){const safe=this.room.nearestClearWalkable(this.room.tile(x,y),PLAYER_COLLISION_R);[x,y]=this.room.center(safe)}this.x=x;this.y=y;this.vx=this.vy=0;this.blockedRecoveryTime=0;this.ambientLevel=Number(this.graphics.ambientInitial??.68);this.flock.recenter(x,y);this.followers.sync(this.state,this.x,this.y,this.room,this.art);for(let i=0;i<this.followers.units.length;i++){const u=this.followers.units[i],[sx,sy]=this.followers.casualSlot(u,i,this.followers.units.length,x,y,0,0,this.room);[u.x,u.y]=[sx,sy];u.vx=u.vy=0;u.path=[];u.pathI=0;u.pathClock=0;u.stuck=0;u.failCount=0;u.fallback=null}this.initMiniRobots();this.creatures?.init(this.room);this.fireflies.init(this.room);this.initForest();this.mousePath=[];this.mousePathI=0;this.transitionCooldown=.9;this.completionHud='';this.completionHudTimer=0;this.bgKey='';this.ensureBackground(true);if(this.graphics.portalFX)this.fx.add('portal_start',x,y,null,1.35);this.showRoomStoryIfNeeded()}
  gotoRoom(index){if(!this.roomUnlocked(index)){this.toast('That level has not awakened yet.',1.5);return}this.paused=false;$('#pauseBadge')?.classList.add('hidden');$('#levelMenu').classList.add('hidden');this.keys.clear();this.mousePath=[];const side=this.rooms[index].spec.previous_side||null;this.enterRoom(index,side);this.toast(`LEVEL ${index+1} · ${this.rooms[index].spec.title}`,1.5)}
  resetCurrentRoom(){
    if(!confirm(`Reset objectives and collected moths in ${this.room.spec.title}?`))return;
    this.paused=false;$('#pauseBadge')?.classList.add('hidden');this.pendingRoomTransition=null;this.transitionCooldown=.9;
    this.state.resetRoom(this.room.spec,this.maps.rooms[this.room.key]);this.syncEditorRenderStage();
    // An explicit reset closes Tin Stream's bridges. Start on the entry bank so
    // neither a player on a bridge nor one beyond it loses the first anchor.
    // Ordinary swept movement remains unchanged and never performs this jump.
    if(this.room.key==='tin_stream'||!this.room.walkablePixel(this.x,this.y,PLAYER_COLLISION_R)){
      const sp=this.room.spec,spawn=this.room.spawnFromSide(sp.previous_side,sp.previous_fraction);let [x,y]=this.room.center(spawn);
      if(!this.room.walkablePixel(x,y,PLAYER_COLLISION_R))[x,y]=this.room.center(this.room.nearestClearWalkable(spawn,PLAYER_COLLISION_R));
      this.x=x;this.y=y;
    }
    this.vx=this.vy=0;this.blockedRecoveryTime=0;this.mousePath=[];this.mousePathI=0;
    this.rebuildFlock();this.followers.sync(this.state,this.x,this.y,this.room,this.art);this.initMiniRobots();this.creatures?.init(this.room);this.fireflies.init(this.room);this.forestLife=null;this.initForest();this.bgKey='';this.ensureBackground(true);this.updateUI();buildLevelMenu();this.toast('Current level reset.',1.5);
  }
  resetAllProgress(){if(!confirm('Reset ALL objectives, moths, story flags and level progress?'))return;this.paused=false;$('#pauseBadge')?.classList.add('hidden');globalThis.rmfEditor?.beforeRoomChange?.();this.pendingRoomTransition=null;this.transitionCooldown=.9;this.state.resetAll();this.rooms=this.storyData.rooms.map((sp,i)=>new Room(i,sp,this.maps));this.room=this.rooms[0];globalThis.rmfEditor?.onRoomChanged?.();let spawn=this.room.spawnFromSide(null,.5);[this.x,this.y]=this.room.center(spawn);if(!this.room.walkablePixel(this.x,this.y,PLAYER_COLLISION_R)){spawn=this.room.nearestClearWalkable(this.room.tile(this.x,this.y),PLAYER_COLLISION_R);[this.x,this.y]=this.room.center(spawn)}this.vx=this.vy=0;this.blockedRecoveryTime=0;this.robotCatalog=this.buildRobotCatalog();this.followers=new Followers(this.robotCatalog);this.rebuildFlock();this.followers.sync(this.state,this.x,this.y,this.room,this.art);this.initMiniRobots();this.creatures?.init(this.room);this.fireflies.init(this.room);this.forestLife=null;this.initForest();this.bgKey='';this.ensureBackground(true);this.updateUI();$('#levelMenu').classList.add('hidden');this.showRoomStoryIfNeeded();this.toast('New forest story started.',1.7)}
  collectLights(){
    // Priority ordered: gameplay-critical emissives first so the 16-light shader cap
    // cannot be consumed by a large moth/wildlife population.
    const out=[{x:this.x,y:this.y,radius:150,intensity:1.02,color:this.luts.rgb('moth_spark',235)}];
    if(this.pulseLight>0)out.push({x:this.x,y:this.y,radius:245,intensity:1.85*this.pulseLight,color:this.luts.rgb('fx_pulse',244)});
    if(this.currentObjective){const tile=this.room.objects[this.currentObjective.object_id];if(tile){const [x,y]=this.room.center(tile);out.push({x,y,radius:this.room.spec.pattern==='living_forest'?110:205,intensity:this.room.spec.pattern==='living_forest'?.34:.72,color:this.luts.rgb('fx_objective',248)})}}
    for(const u of this.followers.units.slice(0,3))out.push({x:u.x,y:u.y-3,radius:84,intensity:.22,color:this.luts.rgb('robot_faces',210)});
    if(this.forestLife&&globalThis.RelayForestPresentation)out.push(...RelayForestPresentation.lights(this,this.forestLife,performance.now()/1000));
    for(const m of this.room.mothPickups){if(out.length>=(this.forestLife?.nodes.length?12:8))break;if(this.state.hasMoth(m.id))continue;const [x,y]=this.room.center(m.tile);out.push({x,y,radius:82,intensity:.25,color:this.luts.rgb('moth_spark',m.colour_index??220)})}
    const moths=this.flock.m;if(moths.length){const want=Math.min(6,moths.length);for(let i=0;i<want;i++){const m=moths[Math.floor(i*moths.length/want)];out.push({x:m.x,y:m.y,radius:66,intensity:.15,color:this.luts.rgb('moth_spark',m.color+35)})}}
    for(const c of this.creatures?.units||[]){if(out.length>=15)break;if(c.kind==='pixie'||c.kind==='mushroom_pixie')out.push({x:c.x,y:c.y,radius:56,intensity:.09,color:this.luts.rgb('fx_creature',220)})}
    if(out.length<16&&this.fireflies?.f?.length){const f=this.fireflies.f[(Math.floor(performance.now()/900))%this.fireflies.f.length];out.push({x:f.x,y:f.y,radius:34,intensity:.05,color:this.luts.rgb('moth_spark',f.idx)})}
    return out.slice(0,16)
  }
  collectCasters(){const a=[];for(const key of this.room.walls){const [tx,ty]=key.split(',').map(Number),x=tx*TILE+TILE/2,style=this.room.blockerStyles[key]||{},tree=style.kind==='tree',rootY=ty*TILE+TILE+2,footW=tree?15:8,footH=tree?10:6,contactY=rootY-footH*(tree?.34:.30),y=contactY;if(dist(x,y,this.x,this.y)>390)continue;if(!tree&&hash32(tx,ty,this.room.index)%2!==0)continue;a.push({x,y,contactY,w:tree?18:9,h:tree?14:7,footW,footH,category:tree?'largeDecor':'smallDecor'});if(a.length>=48)break}const variants=this.art.roles.robot_variants||{};for(const u of this.followers.units){const frames=variants[u.variant]||variants.cream||{},name=frames.idle||'robot_warm',[ow,oh]=this.art.worldSize(name),h=oh*.84,footW=7,footH=5,contactY=u.y+h*.24;a.push({x:u.x,y:u.y,contactY,w:9,h:8,footW,footH,category:'robot'})}/* Mini guides/wildlife remain non-shadow-casting ambience. */if(this.forestLife&&globalThis.RelayForestPresentation)a.push(...RelayForestPresentation.casters(this,this.forestLife).slice(0,8));return a}
  renderTreesBack(){const trunks=this.art.roles.tree_trunks||{};for(const t of this.room.largeTrees){const name=t.sprite,trunk=trunks[name]||name;if(!this.art.regions[trunk])continue;const [tx,ty]=t.tile,x=tx*TILE+TILE/2,rootY=ty*TILE+TILE+2,[w,h]=this.art.worldSize(trunk),cy=rootY-h/2,tint=this.hdTint(name,'tree_metal',132+((tx*17+ty*13)&55));this.renderer.addHD(trunk,x,cy,w,h,.997,false,0,tint)}}
  renderForegroundScenery(){const canopies=this.art.roles.tree_canopies||{},trunks=this.art.roles.tree_trunks||{};for(const t of this.room.largeTrees){const name=t.sprite,canopy=canopies[name],trunk=trunks[name]||name;if(!canopy||!this.art.regions[canopy]||!this.art.regions[trunk]||!this.art.regions[name])continue;const [tx,ty]=t.tile,x=tx*TILE+TILE/2,rootY=ty*TILE+TILE+2,[fw,fh]=this.art.worldSize(name),[cw,ch]=this.art.worldSize(canopy),cy=rootY-fh+ch/2,tint=this.hdTint(name,'tree_metal',132+((tx*17+ty*13)&55));this.renderer.addHDForeground(canopy,x,cy,cw,ch,.997,0,tint)}
    for(const key of this.room.walls){const style=this.room.blockerStyles[key]||{};if(style.kind==='tree')continue;const name=style.sprite;if(!name||!this.art.regions[name])continue;const [w,h]=this.art.worldSize(name);if(h<18||h<w*.55)continue;const [tx,ty]=key.split(',').map(Number),seed=hash32(tx,ty,this.room.index+811),rootY=ty*TILE+TILE+2,src=this.art.region(name),sh=Math.max(1,Math.min(src[3]-1,Math.round(src[3]*BLOCKER_FOREGROUND_FRACTION))),frac=sh/src[3],ch=h*frac,cy=rootY-h+ch/2,tint=this.hdTint(name,'blockers',145);this.renderer.addHDSubrectForeground(name,0,0,src[2],sh,tx*TILE+TILE/2,cy,w,ch,.94,0,tint,!!(seed&1))}}
  buildGrassDepthGrid(){const cell=40,bins=new Map(),add=(a)=>{const gx=Math.floor(a.x/cell),gy=Math.floor(a.y/cell),k=`${gx},${gy}`;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(a)},actor=(x,y,w,h,vx=0,vy=0)=>add({x,y,w,h,left:x-w*.5,right:x+w*.5,top:y-h*.5,bottom:y+h*.5,vx,vy});actor(this.x,this.y,18,20,this.vx,this.vy);const rv=this.art.roles.robot_variants||{};for(const u of this.followers.units){const f=rv[u.variant]||rv.cream||{},n=f.idle||'robot_warm',[ow,oh]=this.art.worldSize(n);actor(u.x,u.y,ow*.84,oh*.84,u.vx,u.vy)}const mr=this.art.roles.mini_robots||{};for(const u of this.miniGuides?.units||[]){const f=mr[u.variant]||mr.teal||{},n=f.idle;if(!n)continue;const [ow,oh]=this.art.worldSize(n);actor(u.x,u.y,ow*1.52,oh*1.52,u.vx,u.vy)}const cr=this.art.roles.creatures||{};for(const u of this.creatures?.units||[]){const f=cr[u.kind]||{},n=f.idle;if(!n)continue;const [ow,oh]=this.art.worldSize(n),sc=(u.kind==='pixie'||u.kind==='mushroom_pixie')?1.62:1.755;actor(u.x,u.y,ow*sc,oh*sc,u.vx,u.vy)}return{cell,bins}}
  grassShouldFront(x,rootY,w,h,grid){const {cell,bins}=grid,gx=Math.floor(x/cell),gy=Math.floor((rootY-h*.45)/cell),left=x-w*.55,right=x+w*.55,top=rootY-h,bottom=rootY;for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const list=bins.get(`${gx+ox},${gy+oy}`);if(!list)continue;for(const a of list){if(right<a.left||left>a.right||bottom<a.top||top>a.bottom)continue;const sx=Math.abs(a.vx),sy=Math.abs(a.vy),speed=sx+sy;if(speed>5&&sy>sx*.65)return true;if(rootY>=a.bottom-2)return true}}return false}
  renderHeroGrass(now){this.heroGrassRendered=0;this.heroGrassFront=0;if(this.graphics.surfaceFX===false||!this.graphics.grassFX)return;const q=clamp(Math.round(Number(this.graphics.grassQuality)||0),0,4);if(q<=0)return;const clumps=this.room.grassClumps||[];if(!clumps.length)return;const basePool=[...(this.art.roles.foliage_v391||[]),...(this.art.roles.foliage_v401_ground||[]),...(this.art.roles.foliage_v401_grove||[]),...(this.art.roles.foliage_v401_meadow||[]),...(this.art.roles.foliage_v401_reed||[]),'grass_patch','leaf_plant','foliage_hd_fern','foliage_hd_moss','foliage_hd_spiral'].filter(n=>this.art.regions[n]);if(!basePool.length)return;const density=clamp(Number(this.graphics.grassDensity??2.15),0,4),hero=clamp(Number(this.graphics.grassHeroStrength??1),0,3),time=now/1000,maxCount=q===1?48:q===2?84:q===3?132:184,grid=this.buildGrassDepthGrid();let count=0,frontCount=0;for(let ci=0;ci<clumps.length&&count<maxCount;ci++){const c=clumps[ci],cx=Number(c.x??this.room.center(c.tile||[3,3])[0]),cy=Number(c.y??this.room.center(c.tile||[3,3])[1]),radius=clamp(Number(c.radius)||22,8,38),seed=(Number(c.seed)||hash32(this.room.index,ci,999))>>>0,local=clamp(Number(c.density??1),.4,2.4),n=Math.max(3,Math.round((2.2+radius*.085)*local*(.62+density*.26)*(q===1?.58:q===2?.78:q===3?1:1.20)));for(let i=0;i<n&&count<maxCount;i++){const a=h01(seed,i,41)*TAU,r=Math.sqrt(h01(seed,i,42))*radius,x=cx+Math.cos(a)*r,rootY=cy+Math.sin(a)*r*.76,phase=h01(seed,i,43)*TAU,wind=Math.sin(time*(.48+this.graphics.grassWindSpeed*.27)+phase+x*.009),sway=clamp(wind*this.graphics.grassWindStrength*hero*.95,-2.8,2.8),name=basePool[hash32(seed,i,44)%basePool.length],[ow,oh]=this.art.worldSize(name),fxMeta=this.art.regionMeta(name)?.foliage_fx||{},scale=(.54+h01(seed,i,45)*.34)*(.88+hero*.12),w=ow*scale*clamp(Number(fxMeta.width_scale??1),.8,1.6),h=oh*scale*clamp(Number(fxMeta.height_scale??1),.8,1.7),idx=118+Math.floor(h01(seed,i,46)*82),tint=this.hdTint(name,'far_forest',idx),front=this.grassShouldFront(x,rootY,w,h,grid),flip=!!(hash32(seed,i,47)&1);this.renderer.addHDRootedGrass(name,x,rootY,w,h,tint,1.0,sway,front,flip);count++;if(front)frontCount++}}this.heroGrassRendered=count;this.heroGrassFront=frontCount}
  renderFloaterFX(now){this.floaterRendered=0;if(this.graphics.floaterFX===false)return;const q=clamp(Math.round(Number(this.graphics.grassQuality)||0),0,4),clumps=this.room.floaterClumps||[];if(q<=0||!clumps.length)return;const density=clamp(Number(this.graphics.grassDensity??2.65),0,4),strength=clamp(Number(this.graphics.floaterStrength??1),0,3),time=now/1000,maxCount=q===1?110:q===2?220:q===3?380:520;let count=0;for(let ci=0;ci<clumps.length&&count<maxCount;ci++){const c=clumps[ci],cx=Number(c.x??this.room.center(c.tile||[3,3])[0]),cy=Number(c.y??this.room.center(c.tile||[3,3])[1]),radius=clamp(Number(c.radius)||22,8,38),seed=(Number(c.seed)||hash32(this.room.index,ci,9980))>>>0,local=clamp(Number(c.density??1),.4,2.4),n=Math.max(5,Math.round((5+radius*.20)*density*local*(q===1?.52:q===2?.72:q===3?.92:1.12)));for(let i=0;i<n&&count<maxCount;i++){const a=h01(seed,i,21)*TAU,r=Math.sqrt(h01(seed,i,22))*radius,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*.78,phase=h01(seed,i,23)*TAU,sway=Math.sin(time*(1.15+this.graphics.grassWindSpeed*.42)+phase+x*.018)*this.graphics.grassWindStrength*strength*1.7,blade=h01(seed,i,24)>.36?'grassTuft':'grassBlade',baseH=(blade==='grassTuft'?6.4:7.4)+(h01(seed,i,25)*4.8),h=baseH*(.90+strength*.20),w=(blade==='grassTuft'?5.8:2.5)*(1+h01(seed,i,26)*.38)*(.92+strength*.14),idx=82+Math.floor(h01(seed,i,27)*92),col=this.luts.rgb('fx_magic',idx),rot=sway*.018+(h01(seed,i,28)-.5)*.12;this.renderer.addGround(blade,x+sway,y-h*.46,w,h,col,clamp(.46+strength*.14,.30,.82),false,rot);if(blade==='grassTuft'&&h01(seed,i,29)>.72){const tip=this.luts.rgb('moth_wings',100+Math.floor(h01(seed,i,30)*90));this.renderer.addGround('grassBlade',x+sway*.72,y-h*.57,w*.30,h*.62,tip,.40,false,rot*.8)}count++}}this.floaterRendered=count}

  renderMothPickups(now){const names=this.art.roles.moths||[];for(const m of this.room.mothPickups){if(this.state.hasMoth(m.id))continue;const [x,y]=this.room.center(m.tile),name=names[(m.variant||0)%Math.max(1,names.length)]||'moth_purple',[ow,oh]=this.art.worldSize(name),scale=.36,beat=Math.sin(now*.012+(m.variant||0)*1.7),w=ow*scale*(1+.06*beat),h=oh*scale*(1-.10*beat),wing=this.luts.rgb('moth_wings',m.colour_index??210),spark=this.luts.rgb('moth_spark',(m.colour_index??210)+35),bob=Math.sin(now/480+(m.variant||0))*2.4;this.renderer.add('orb',x,y+bob,w*1.7,h*1.45,spark,.13,true);this.renderer.addHDTint(name,x,y+bob,w,h,.98,false,Math.sin(now/700+(m.variant||0))*.08,wing);for(let i=0;i<3;i++){const a=now/900+i*TAU/3+(m.variant||0);this.renderer.add('spark',x+Math.cos(a)*9,y+bob+Math.sin(a)*6,2,2,spark,.65,true)}}}
  render(now){this.renderer.configureQuality(this.graphics);if(this.renderer.resizeToDisplaySize()){this.bgKey='';this.ensureBackground(true)}else this.ensureBackground();this.renderer.begin();this.activeObjectiveMarker=null;this.renderMutablePresentation();this.renderFloaterFX(now);if(this.renderer.foliageFX?.ready){this.heroGrassRendered=0;this.heroGrassFront=0}else this.renderHeroGrass(now);this.renderTreesBack();this.renderObjectives(now);this.renderMothPickups(now);if(this.forestLife&&globalThis.RelayForestPresentation)this.updateStep('forest-presentation',()=>RelayForestPresentation.render(this,this.forestLife,now/1000));this.renderMiniRobots(now);this.fireflies.render(this,now);this.creatures?.render(this,now);this.followers.render(this,now);this.flock.render(this,now/1000);this.particles.render(this);this.renderForegroundScenery();const time=now/1000,grade=this.luts.rgb('tree_lights',175).map(v=>.94+v*.12),guide={x:this.x,y:this.y,color:this.luts.rgb('moth_spark',235),time},water={time,color:this.luts.rgb('fx_water',180),baseColor:this.luts.rgb('fx_water',148),foamColor:this.luts.rgb('fx_water',232),highlightColor:this.luts.rgb('fx_water',252)},grass={time,baseColor:this.luts.rgb('far_forest',176),tipColor:this.luts.rgb('far_forest',250),highlightColor:this.luts.rgb('tree_lights',244),interactions:[{x:this.x,y:this.y,radius:24},...this.followers.units.slice(0,3).map(u=>({x:u.x,y:u.y,radius:20}))]},foliage={time,baseColor:this.luts.rgb('far_forest',176),highlightColor:this.luts.rgb('tree_lights',210)},renderSettings={...this.graphics,ambient:this.ambientLevel};this.renderer.end(grade,this.collectLights(),this.collectCasters(),renderSettings,this.fx.list(),guide,water,this.activeObjectiveMarker,grass,foliage)}
  renderObjectives(now){
    const roles=this.art.roles.objective||{};let oi=0;
    for(const obj of this.room.spec.objects){
      if(this.state.isDone(obj.object_id))continue;const tile=this.room.objects[obj.object_id];if(!tile)continue;
      if(this.room.objectFxHidden?.has(obj.object_id))continue;
      if(this.room.spec.pattern==='living_forest'&&globalThis.RelayForestPresentation){
        const [x,y]=this.room.center(tile),focus=this.currentObjective?.object_id===obj.object_id,near=dist(this.x,this.y,x,y)<86;
        if(!this.state.ready(obj)||(obj.optional&&!near))continue;
        const color=this.luts.rgb(obj.optional?'stars':'fx_objective',obj.optional?195:240),t=now/1000,node=this.forestLife?.nodes.find(n=>n.objective===obj.object_id);
        const sprite=node&&(node.sprite||this.art.roles.forest_environment?.[node.kind]),height=sprite?this.art.worldSize(sprite,node.scale||1)[1]:16;
        this.renderer.add('orb',x,y,focus?24:12,focus?14:9,color,focus?.065:.035,true);
        for(let i=0;i<(focus?4:2);i++){const a=t*.32+i*TAU/(focus?4:2);this.renderer.addTop('spark',x+Math.cos(a)*(focus?14:7),y+Math.sin(a)*(focus?8:4),obj.optional?1.6:2,obj.optional?1.6:2,color,focus?.65:.32,true)}
        if(focus)this.activeObjectiveMarker={x,y:y-height-6,color,time:t,scale:.48,alpha:.44};
        continue;
      }
      const focus=this.currentObjective?.object_id===obj.object_id,[x,y]=this.room.center(tile),g=this.luts.rgb('fx_objective',focus?248:220),name=roles[obj.kind]||'orb_cyan',[w,h]=this.art.worldSize(name),tint=this.hdTint(name,'discoveries',focus?246:218),t=now/1000;
      const breath=focus?1+.025*Math.sin(t*2.2):1;this.renderer.add('orb',x,y,w*(focus?2.3:1.55)*breath,h*(focus?2.0:1.35)*breath,g,focus?.12:.07,true);this.renderer.addHD(name,x,y,w,h,.99,false,0,tint);
      const count=focus?10:4,rad=focus?18:10;for(let i=0;i<count;i++){const a=i/count*TAU+t*(focus?.40:.18)+(oi*.7),sz=focus?(i%3===0?3.8:2.5):2.1;this.renderer.addTop('spark',x+Math.cos(a)*rad,y+Math.sin(a)*rad*.68,sz,sz,g,focus?.82:.38,true,a)}
      if(focus){this.activeObjectiveMarker={x,y:y-h*.60-10,color:g,time:t};if(obj.kind==='rivet')this.renderer.addTop('orb',x,y+2,31,18,this.luts.rgb('fx_objective',205),.12,true);if(obj.kind==='pip')this.renderer.addTop('orb',x,y+2,30,20,this.luts.rgb('fx_teleport',235),.12,true)}oi++
    }
  }
  loop(t){
    requestAnimationFrame(x=>this.loop(x));
    const cap=clamp(Number(this.graphics.maxFPS)||60,15,240),frameMS=1000/cap;if(this.lastPresented&&t-this.lastPresented<frameMS-.25)return;
    const dt=Math.min(.05,Math.max(0,(t-this.last)/1000));this.last=t;this.lastPresented=t;
    if(this.contextLost)return;
    this.profiler?.guard('beginFrame',t,dt);
    try{this.update(dt,t)}catch(e){this.frameFault(e,'update')}
    this.profiler?.guard('updated');
    try{this.render(t)}catch(e){this.frameFault(e,'render')}
    this.profiler?.guard('endFrame');
    // Display actual presentation cadence, independently of the .05s simulation
    // safeguard above. Average bounded recent wall durations, not reciprocal dt.
    const wallFrameMS=Number.isFinite(this.fpsLastPresented)?t-this.fpsLastPresented:0;this.fpsLastPresented=t;
    if(Number.isFinite(wallFrameMS)&&wallFrameMS>0){
      this.fpsSamples.push(wallFrameMS);let elapsed=this.fpsSamples.reduce((a,b)=>a+b,0);
      while(this.fpsSamples.length>60||(this.fpsSamples.length>1&&elapsed-this.fpsSamples[0]>=1000))elapsed-=this.fpsSamples.shift();
      if(!Number.isFinite(this.fpsHudAt)||t-this.fpsHudAt>=500){
        this.fpsHudAt=t;const fps=1000*this.fpsSamples.length/elapsed;
        $('#fps').textContent=`${fps<10?fps.toFixed(1):Math.round(fps)} FPS · WEBGL2 · ${this.renderer.nativeW}×${this.renderer.nativeH}${this.frameErrorCount?` · RECOVERED ${this.frameErrorCount}${this.lastFrameError?` · ${this.lastFrameError.split(':')[0]}`:''}`:''}`;
      }
    }
    RelayPerfProbe.framePresented()
  }
}

let game=null, DATA=null;

function toggleMixer(){if(!game)return;const e=$('#lutMixer');e.classList.toggle('hidden');buildMixer();}
function buildMixer(){if(!game)return;const box=$('#channelRows');box.innerHTML='';for(const ch of game.luts.channels()){const row=document.createElement('div');row.className='channelRow';row.dataset.channel=ch;const n=document.createElement('div');n.className='channelName';n.textContent=ch;const b=document.createElement('div');b.className='bankName';b.textContent=displayTheme(game.luts.themeForChannel(ch));const prev=document.createElement('button');prev.className='miniBtn';prev.textContent='◀';const next=document.createElement('button');next.className='miniBtn';next.textContent='▶';prev.onclick=()=>{game.luts.cycleTheme(ch,-1);game.bgKey='';game.ensureBackground(true);buildMixer()};next.onclick=()=>{game.luts.cycleTheme(ch,1);game.bgKey='';game.ensureBackground(true);buildMixer()};row.append(n,b,prev,next);box.append(row)}}
function displayTheme(t){return({'Moonlit Copper':'DREAM','Mint Circuit':'FOREST','Berry Starlight':'BERRY','Sunrise Tin':'SUNSET','Winter Relay':'WINTER'})[t]||t.toUpperCase()}
function toggleHelp(){$('#helpModal').classList.toggle('hidden')}
function toggleColourLab(){$('#colourLab').classList.toggle('hidden');refreshColourLab()}
function toggleAdvanced(){$('#advancedLut').classList.toggle('hidden');refreshAdvanced()}
function toggleGraphics(){$('#graphicsMenu').classList.toggle('hidden');syncGraphicsMenu()}
function toggleLevelMenu(){const e=$('#levelMenu');e.classList.toggle('hidden');buildLevelMenu();if(!e.classList.contains('hidden'))setTimeout(()=>document.querySelector('#levelList .levelEntry:not(:disabled)')?.focus(),0)}

function refreshColourLab(){if(!game)return;const tabs=$('#paletteTabs');tabs.innerHTML='';game.luts.themes().forEach((t,i)=>{const b=document.createElement('button');b.textContent=`${i+1} ${displayTheme(t)}`;b.className=i===colourLabTheme?'active':'';b.onclick=()=>{colourLabTheme=i;refreshColourLab()};tabs.append(b)});const p=$('#labPreview');p.innerHTML='';const theme=game.luts.themes()[colourLabTheme],l=game.luts.data.themes[theme].luts.moth_wings;for(let i=0;i<256;i+=8){const d=document.createElement('div');d.style.background=l[i];p.append(d)}}
let colourLabTheme=0;
const NAME_COLORS={PINK:'#FF69CE',PURPLE:'#833EFF',BLUE:'#387BFF',SKY:'#5FE6FF',TEAL:'#18B9B0',MINT:'#78F7C1',GREEN:'#57C96B',YELLOW:'#FFE66E',ORANGE:'#FF9B55',RED:'#FF5C67',WHITE:'#FFF9F4',BLACK:'#080712'};
function parseColourText(s){s=s.trim().toUpperCase();if(NAME_COLORS[s])return NAME_COLORS[s];if(/^#[0-9A-F]{6}$/.test(s))return s;return null}
function mixHex(a,b,t){const A=hexRgb(a).map(v=>v*255),B=hexRgb(b).map(v=>v*255);return rgbHex(lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t))}
function generateChildPalette(mode='normal'){if(!game)return;let a=parseColourText($('#colourA').value)||'#FF69CE',b=parseColourText($('#colourB').value);if(!b){const A=hexRgb(a).map(v=>v*255);b=rgbHex(255-A[0]*.5,255-A[1]*.5,255-A[2]*.5)}const theme=game.luts.themes()[colourLabTheme];game.luts.pushUndo();const luts=game.luts.data.themes[theme].luts;for(const [name,lut] of Object.entries(luts)){const seed=hash32(name.length,colourLabTheme,mode.length),reverse=(mode==='order'&&seed&1);for(let i=0;i<256;i++){let t=i/255;if(mode==='pattern')t=(Math.sin(t*TAU*(2+seed%5)+seed)+1)/2;if(mode==='colour'){const r=h01(seed,i,5)*.22-.11;t=clamp(t+r,0,1)}if(reverse)t=1-t;let c=mixHex(a,b,t);const rgb=hexRgb(c).map(v=>v*255);const dark=name==='sky'||name==='tree_shadow'||name==='ui'||name==='blockers'?0.42:0.72;const br=lerp(dark,1,Math.pow(i/255,.55));lut[i]=rgbHex(rgb[0]*br,rgb[1]*br,rgb[2]*br)}}game.bgKey='';game.ensureBackground(true);refreshColourLab();buildMixer();game.toast('Palette generated',1.5)}

function refreshAdvanced(){if(!game)return;const ts=$('#advancedTheme'),es=$('#advancedElement');if(!ts.options.length){for(const t of game.luts.themes())ts.add(new Option(displayTheme(t),t));for(const e of Object.keys(game.luts.data.themes[game.luts.themes()[0]].luts))es.add(new Option(e.toUpperCase(),e));ts.onchange=refreshAdvanced;es.onchange=drawLutGrid}drawLutGrid()}
function drawLutGrid(){if(!game)return;const theme=$('#advancedTheme').value||game.luts.themes()[0],element=$('#advancedElement').value||'sky',lut=game.luts.data.themes[theme].luts[element];const c=$('#lutGrid'),ctx=c.getContext('2d');for(let i=0;i<256;i++){ctx.fillStyle=lut[i];ctx.fillRect((i%32)*16,Math.floor(i/32)*32,16,32)}}
function setAdvancedCell(i){$('#advancedIndex').value=i;const theme=$('#advancedTheme').value,element=$('#advancedElement').value;$('#advancedColour').value=game.luts.data.themes[theme].luts[element][i]}

async function reloadLuts(){try{const d=await loadJSON('relay_moth_pixel_luts.json?'+Date.now());game.luts=new LUTManager(d);game.painter.luts=game.luts;game.bgKey='';game.ensureBackground(true);refreshEditors();game.toast('LUT file reloaded',1.5)}catch(e){game.toast('LUT reload rejected: '+e.message,3)}}
function refreshEditors(){buildMixer();refreshColourLab();refreshAdvanced()}
function buildRasterSnapshot(source){
  const {room,state,luts}=source,art=Object.create(source.art);
  // Export can request more tint variants than the runtime cache holds. Give
  // those derived surfaces their own bounded owner while sharing the loaded
  // images and current atlas metadata. Borrowed cache canvases must not be
  // evicted or released by a one-shot export.
  art.tintCache=new Map();art.normalTransformCache=new Map();art.normalTransformGeneration=0;
  const painter=new StaticPainter(art,luts);let canvas=null;
  try{
    canvas=painter.build(room,state,W,H);
    // PERF-002 moved persistent presentation out of the runtime static cache.
    // Reuse its placement/state/suppression authority in the exported background,
    // without touching the runtime painter, GL queues or texture/cache ownership.
    const ctx=canvas.getContext('2d'),presentation=Object.create(source),glows=[];
    presentation.art=art;presentation.painter=painter;
    presentation.mutableSprite=(name,x,y,opts={})=>{
      if(!name||!art.regions[name])return[0,0];
      // Runtime mutable quads convert anchors before rotating about their
      // center. Canvas sprites otherwise rotate about the supplied anchor.
      const [,h]=art.worldSize(name,painter.spriteScale(name,opts.scale??1)),anchor=opts.anchor||'bottom',cy=anchor==='bottom'?y-h/2:anchor==='top'?y+h/2:y;
      return painter.sprite(ctx,name,x,cy,{...opts,anchor:'center'});
    };
    presentation.mutableGlow=(...args)=>glows.push(args);
    presentation.renderMutablePresentation();
    if(source.forestLife&&globalThis.RelayForestPresentation)RelayForestPresentation.raster(presentation,source.forestLife,painter,ctx);
    // The live renderer batches mutable HD sprites before their glow pass.
    for(const args of glows)painter.glow(ctx,...args);
    const semantic={
      schema:'relay-moth-raster/v3.9952',resolution:[W,H],room:room.key,
      completed:room.spec.objects.filter(o=>state.isDone(o.object_id)).map(o=>o.object_id),
      recruited_robots:(room.decorRobots||[]).filter(r=>r.id&&state.hasRobot(r.id)).map(r=>r.id),
      channels:Object.fromEntries(luts.channels().map(c=>[c,luts.themeForChannel(c)])),
      exported_layers:['static_room','generated_decor','editor_decor','unrecruited_robots','completed_objectives','gate_state','bridge_and_pattern_state',...(source.forestLife?.nodes.length?['persistent_forest_machinery']:[])],
      live_layer:['water_effects','fine_grass','foliage','spark_cursor','relay_moths','followers','ambient_actors','foreground_scenery','uncompleted_objectives','completion_particles','UI/dialogue','lighting_and_postprocessing']
    };
    return {canvas,semantic,basename:`${room.key}-pretty39952-static`};
  }catch(e){releaseCanvasBacking(canvas);throw e}
  finally{
    // Only the colour canvas is needed while the PNG encoder is pending.
    releaseCanvasBacking(painter.lastMaterialMaps?.normal);releaseCanvasBacking(painter.lastMaterialMaps?.spec);
    releaseCanvasBacking(painter.materialNormalCtx?.canvas);releaseCanvasBacking(painter.materialSpecCtx?.canvas);
    painter.materialNormalCtx=null;painter.materialSpecCtx=null;painter.lastMaterialMaps=null;
    for(const cache of [art.tintCache,art.normalTransformCache]){
      for(const derived of cache.values())releaseCanvasBacking(derived);
      cache.clear();
    }
  }
}
let rasterExportInFlight=false;
async function exportRaster(){
  if(!game)return false;const source=game;
  if(rasterExportInFlight){source.toast('A raster export is already in progress.',1.5);return false}
  rasterExportInFlight=true;let snapshot=null;
  try{
    if(globalThis.rmfEditor?.game===source)globalThis.rmfEditor.flushForPersistence();
    snapshot=buildRasterSnapshot(source);
    const sidecar=JSON.stringify(snapshot.semantic,null,2)+'\n',blob=await snapshot.canvas.convertToBlob({type:'image/png'});
    downloadBlob(snapshot.basename+'.png',blob);download(snapshot.basename+'.json',sidecar);
    source.toast('Raster background exported.',1.5);return true;
  }catch(e){source.toast('Raster export failed: '+e.message,3);return false}
  finally{releaseCanvasBacking(snapshot?.canvas);rasterExportInFlight=false}
}

function buildLevelMenu(){if(!game)return;const box=$('#levelList');box.innerHTML='';game.storyData.rooms.forEach((r,i)=>{const b=document.createElement('button'),done=game.state.roomComplete(r),unlocked=game.roomUnlocked(i),moths=(game.maps.rooms[r.key].moth_pickups||[]).filter(m=>game.state.hasMoth(m.id)).length,total=(game.maps.rooms[r.key].moth_pickups||[]).length;b.className=unlocked?'levelEntry':'levelEntry locked';b.disabled=!unlocked;b.innerHTML=`<b>${i+1}. ${r.title}</b><span>${done?'OBJECTIVES ✓':'OBJECTIVES ···'} · MOTHS ${moths}/${total}</span>`;b.onclick=()=>game.gotoRoom(i);box.append(b)});$('#saveSummary').textContent=`OBJECTIVES ${game.state.completed.size} · RELAY MOTHS ${game.flock.m.length}/${game.totalMoths}`}


function syncGraphicsMenu(){if(!game)return;for(const el of document.querySelectorAll('[data-gfx]')){const k=el.dataset.gfx;if(el.type==='checkbox')el.checked=!!game.graphics[k];else el.value=game.graphics[k];const out=document.querySelector(`[data-gfx-out="${k}"]`);if(out)out.textContent=typeof game.graphics[k]==='number'?Number(game.graphics[k]).toFixed(k==='grain'?3:2):(game.graphics[k]?'ON':'OFF')}}
function setupGraphicsMenu(){const syncSurface=(rebuildFoliage=false)=>{game.renderer.surfaceFX?.water?.setQuality(game.graphics.waterQuality??2);game.renderer.surfaceFX?.grass?.rebuild(game.graphics);if(rebuildFoliage)game.renderer.foliageFX?.rebuild(game.graphics)};for(const el of document.querySelectorAll('[data-gfx]')){const apply=()=>{const k=el.dataset.gfx;if(el.type==='checkbox')game.graphics[k]=el.checked;else{let v=Number(el.value);if(!Number.isFinite(v))return;if(typeof el.min==='string'&&el.min!=='')v=Math.max(Number(el.min),v);if(typeof el.max==='string'&&el.max!=='')v=Math.min(Number(el.max),v);game.graphics[k]=v}game.painter?.setFloorSnapshotEnabled(!game.graphics.referenceRendering);game.flock?.configure(game.graphics);syncSurface(k==='foliageQuality');saveGraphicsSettings(game.graphics);syncGraphicsMenu()};el.addEventListener('change',apply);el.addEventListener('blur',apply)}$('#resetGraphics').onclick=()=>{game.graphics={...GRAPHICS_DEFAULTS};game.ambientLevel=Number(game.graphics.ambientInitial);game.painter?.setFloorSnapshotEnabled(!game.graphics.referenceRendering);game.flock?.configure(game.graphics);syncSurface(true);saveGraphicsSettings(game.graphics);syncGraphicsMenu();game.toast('Graphics defaults restored',1.4)};syncGraphicsMenu()}

function setupEditors(){document.addEventListener('keydown',e=>{if(e.key==='Escape'){for(const id of ['lutMixer','graphicsMenu','colourLab','advancedLut','helpModal','levelMenu'])$('#'+id).classList.add('hidden')}if(!$('#lutMixer').classList.contains('hidden')){const chs=game.luts.channels();let active=document.querySelector('.channelRow.active'),idx=active?chs.indexOf(active.dataset.channel):0;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();idx=(idx+(e.key==='ArrowDown'?1:-1)+chs.length)%chs.length;document.querySelectorAll('.channelRow').forEach(x=>x.classList.toggle('active',x.dataset.channel===chs[idx]))}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();game.luts.cycleTheme(chs[idx],e.key==='ArrowRight'?1:-1);game.bgKey='';game.ensureBackground(true);buildMixer();setTimeout(()=>document.querySelector(`[data-channel="${chs[idx]}"]`)?.classList.add('active'),0)}}if(!$('#colourLab').classList.contains('hidden')&&/^[1-5]$/.test(e.key)){colourLabTheme=Number(e.key)-1;refreshColourLab()}});
  $('#generatePalette').onclick=()=>generateChildPalette('normal');$('#orderRandom').onclick=()=>generateChildPalette('order');$('#colourRandom').onclick=()=>generateChildPalette('colour');$('#patternRandom').onclick=()=>generateChildPalette('pattern');$('#colourA').addEventListener('keydown',e=>{if(e.key==='Enter')generateChildPalette('normal')});$('#colourB').addEventListener('keydown',e=>{if(e.key==='Enter')generateChildPalette('normal')});
  $('#lutGrid').onclick=e=>{const r=e.target.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*512,y=(e.clientY-r.top)/r.height*256,i=Math.floor(x/16)+Math.floor(y/32)*32;setAdvancedCell(clamp(i,0,255))};$('#advancedIndex').oninput=e=>setAdvancedCell(Number(e.target.value));$('#applyAdvanced').onclick=()=>{const theme=$('#advancedTheme').value,element=$('#advancedElement').value,i=Number($('#advancedIndex').value),c=parseColourText($('#advancedColour').value);if(!c)return;game.luts.pushUndo();game.luts.data.themes[theme].luts[element][i]=c;game.bgKey='';game.ensureBackground(true);drawLutGrid()};
  $('#resetObjectives').onclick=()=>game.resetCurrentRoom();$('#resetSave').onclick=()=>game.resetAllProgress();
}

async function loadImage(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url})}
async function main(){try{const [maps,story,sprites,luts,hdAtlas,effects]=await Promise.all([loadJSON('relay_moth_maps.json'),loadJSON('relay_moth_story.json'),loadJSON('relay_moth_sprites.json'),loadJSON('relay_moth_pixel_luts.json'),loadJSON('hd_remake_atlas.json'),loadJSON('relay_moth_effects.json')]);const [ref,spec,normal]=await Promise.all([loadImage(hdAtlas.image),loadImage(hdAtlas.specular_image),loadImage(hdAtlas.normal_image)]);DATA={maps,story,sprites,luts,hdAtlas,effects};game=new Game($('#game'),DATA,ref,null,spec,normal);setupEditors();setupGraphicsMenu();buildMixer();refreshColourLab();refreshAdvanced();setupWysiwygEditor(game);window.game=game;document.body.dataset.ready='1'}catch(e){console.error(e);document.body.innerHTML=`<pre style="color:#fff;padding:30px">Relay Moth Forest could not start.

${e.stack||e}

Run through the supplied Python launcher so JSON/assets are served over localhost.</pre>`}}
main();
