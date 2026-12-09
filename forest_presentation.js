/* Living-forest presentation. Ambient descriptors never own collision/progression.
 * All physical objects use the existing, globally ordered HD material queue.
 * Revision 002: shared physical poses, calm work gestures and essential cues.
 */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const LIMITS = Object.freeze({nodes:24,residents:24,wildlife:24,moths:48,signals:48,
    companions:16,interactions:8,lights:6,casters:12,hd:224,fx:112});
  const DEFAULT_SPRITES = Object.freeze({nursery:'forest_nursery_bed',
    relay:'forest_relay_tower',pump:'forest_pump_house',observatory:'forest_observatory',
    automaton:'forest_automaton',sluice:'forest_sluice',heart:'forest_heart_cradle',
    plant:'forest_sapling',lamp:'forest_lantern_stalk'});
  const MOTH_INDEX = Object.freeze({amber:0,leaf:4,ripple:5,signal:3});
  const PROFILE_VARIANT = {gardener:'ivy',mechanic:'orange',surveyor:'headset',
    lantern:'cyan',guardian:'cream',scavenger:'black'};
  const cache = new WeakMap();
  const finite = Number.isFinite;
  const number = (v,d=0) => finite(Number(v)) ? Number(v) : d;
  const clamp = (v,a,b) => Math.max(a,Math.min(b,number(v,a)));
  const smooth = v => {const x=clamp(v,0,1);return x*x*(3-2*x);};
  const point = a => a && finite(a.x) && finite(a.y) && Math.abs(a.x)<4096 && Math.abs(a.y)<4096;
  const count = (a,cap) => Array.isArray(a) ? Math.min(a.length,cap) : 0;
  function context(life,now) {
    const time = Math.max(0,number(life.time,now));
    let c=cache.get(life);
    if(!c || c.nodes!==life.nodes) {
      c={nodes:life.nodes,phases:new Map(),time,hd:0,fx:0};
      cache.set(life,c);
    }
    const dt=clamp(time-c.time,0,.1);c.time=time;
    for(let i=0;i<count(life.nodes,LIMITS.nodes);i++){
      const n=life.nodes[i];if(!n)continue;
      let a=c.phases.get(n.id);
      if(!a){if(c.phases.size>=LIMITS.nodes)c.phases.delete(c.phases.keys().next().value);a={angle:number(n.phase),activation:0,speed:0};c.phases.set(n.id,a);}
      const target=clamp(n.activation??(n.active?1:0),0,1)*.86;
      a.speed+=(target-a.speed)*(1-Math.exp(-dt*2.8));
      a.angle=(a.angle+dt*a.speed)%TAU;
      a.activation=clamp(n.activation,n.active?1:0,1);
    }
    return c;
  }
  function existing(game,name) {return !!name&&!!game.art?.regions?.[name];}
  function spriteName(game,n) {
    const authored=typeof n.sprite==='string'&&n.sprite.trim()?n.sprite:DEFAULT_SPRITES[n.kind];
    return existing(game,authored)?authored:null;
  }
  function size(game,name,scale=1) {
    const wh=game.art.worldSize(name);
    return [number(wh?.[0])*scale,number(wh?.[1])*scale];
  }
  function emitter(game,n,time=0) {
    const name=spriteName(game,n),s=clamp(n.scale??1,.25,4);
    const [w,h]=name?size(game,name,s):[24*s,24*s];
    const p=name?game.art.regionMeta?.(name)?.forest_emitter:null;
    const u=Array.isArray(p)?clamp(p[0],0,1):.5;
    const v=Array.isArray(p)?clamp(p[1],0,1):.47;
    const dx=(n.flip?-1:1)*(u-.5)*w,dy=(v-.5)*h;
    const rot=(n.kind==='lamp'||n.kind==='automaton')?Math.sin(time*.55+number(n.phase))*.012:0;
    return{x:n.x+dx*Math.cos(rot)-dy*Math.sin(rot),
      y:n.y+10*s-h*.5+dx*Math.sin(rot)+dy*Math.cos(rot),scale:s};
  }
  // Shared submission authority: callback receives centers, matching WebGL's
  // rotation origin. F8's private Canvas painter consumes the same descriptors.
  function drawNodes(game,life,c,emit) {
    const t=number(life.time,c?.time);
    for(let i=0;i<count(life.nodes,LIMITS.nodes);i++){
      const n=life.nodes[i];if(!point(n)||n.hidden)continue;
      const name=spriteName(game,n);if(!name)continue;
      const scale=clamp(n.scale??1,.25,4),base=n.y+10*scale;
      const active=clamp(n.activation??(n.active?1:0),0,1);
      const phase=c?.phases?.get(n.id)?.angle??number(n.phase);
      const submit=(part,x,bottom,mul=1,alpha=1,rot=0,center=false,sweep=null)=>{
        if(alpha<=.001||!existing(game,part))return;
        const sc=scale*mul,[w,h]=size(game,part,sc);
        emit({name:part,x,y:center?bottom:bottom-h*.5,w,h,scale:sc,
          alpha,rot,flip:!!n.flip,node:n,part:part===name?'body':part,sweep});
      };
      // The shared renderer sorts by the rotated quad's lowest corner. Keep
      // rotary parts entirely behind their housing for every angle, including
      // transparent square corners, without changing the global depth policy.
      const rotorCenter=(part,mul)=>{
        if(!existing(game,part))return base;
        const [w,h]=size(game,part,scale*mul);
        return base-Math.hypot(w,h)*.5-2*scale;
      };
      if(n.kind==='pump'){
        submit('forest_millwheel',n.x-27*scale,rotorCenter('forest_millwheel',.95),.95,1,phase,true);
        submit(name,n.x,base);
        submit('forest_piston',n.x+25*scale,base-12*scale+Math.sin(phase)*2.5*scale,.62);
      }else if(n.kind==='heart'){
        submit('forest_heart_rotor',n.x,rotorCenter('forest_heart_rotor',1.7),1.7,1,phase*.45,true);
        submit(name,n.x,base);
      }else if(n.kind==='nursery'&&name===DEFAULT_SPRITES.nursery){
        submit('forest_nursery_dormant',n.x,base);
        submit(name,n.x,base,1,active);
      }else if(n.kind==='plant'&&name===DEFAULT_SPRITES.plant){
        submit('forest_sapling_dormant',n.x,base);
        submit(name,n.x,base,1,active);
      }else{
        const nod=(n.kind==='lamp'||n.kind==='automaton')?Math.sin(t*.55+number(n.phase))*.012:0;
        submit(name,n.x,base,1,1,nod);
        if(n.kind==='automaton'&&active>.01){
          // Eyes live on the original head plate; sleep remains a distinct pose.
          submit('forest_automaton_eye',n.x,base,1,active,nod);
        }
        // The winding shaft belongs at the source-art gear hub (64,16).
        // Rotate the handle around its actual shaft tip (64,104), not its
        // transparent quad center. Its travel stays above/left of the housing.
        if(n.kind==='sluice'&&existing(game,'forest_winding_key')){
          const mul=1.4,[kw,kh]=size(game,'forest_winding_key',scale*mul);
          const [,bodyHeight]=size(game,name,scale),pivotY=base-bodyHeight*(1-16/128);
          const turn=(n.flip?1:-1)*(.15+smooth(active)*1.5),shaft=kh*(104/128-.5);
          const x=n.x+Math.sin(turn)*shaft,y=pivotY-Math.cos(turn)*shaft;
          submit('forest_winding_key',x,y,mul,1,turn,true,
            {x:n.x,y:pivotY,radius:Math.hypot(kw*.5,kh*104/128)});
        }
      }
    }
  }
  function atmosphere(game,life) {
    const name=typeof life.atmosphere==='string'?life.atmosphere:
      life.environment?.atmosphere||game.maps?.rooms?.[game.room?.key]?.environment?.atmosphere||'nursery';
    return game.effects?.data?.forest_atmospheres?.presets?.[name]||
      {element:'tree_lights',index:220,secondary:'far_forest',secondary_index:190,spores:10,mist:.08,radius:42};
  }
  function rgb(game,element,index) {
    const c=game.luts?.rgb?.(element,index);
    return Array.isArray(c)&&c.length>=3?c:[.72,.88,.72];
  }
  function tint(game,name) {
    return game.hdTint?.(name,null,190)||[1,1,1];
  }
  function render(game,life,nowSeconds=0) {
    if(!life||!game?.art||!game.renderer)return;
    const has=count(life.nodes,LIMITS.nodes)+count(life.residents,LIMITS.residents)+
      count(life.wildlife,LIMITS.wildlife)+count(life.moths,LIMITS.moths);
    if(!has)return;
    const c=context(life,nowSeconds);c.hd=0;c.fx=0;
    const renderer=game.renderer,time=c.time,quality=Math.round(clamp(game.graphics?.forestDetail??2,0,3));
    const cosmetics=game.graphics?.forestAtmosphere!==false&&quality>0;
    const fxLimit=cosmetics?[0,36,72,112][quality]:0;
    const hd=(name,x,y,w,h,alpha=1,rot=0,flip=false,colour=null)=>{
      if(c.hd>=LIMITS.hd||!existing(game,name)||![x,y,w,h,alpha,rot].every(finite)||w<=0||h<=0)return;
      renderer.addHD(name,x,y,w,h,alpha,false,rot,colour||tint(game,name),flip);c.hd++;
    };
    const bottom=(name,x,y,scale=1,alpha=1,rot=0,flip=false)=>{
      if(!existing(game,name))return;const [w,h]=size(game,name,scale);hd(name,x,y-h*.5,w,h,alpha,rot,flip);
    };
    const fx=(name,x,y,w,h,colour,alpha=1,rot=0,ground=false)=>{
      if(c.fx>=fxLimit||![x,y,w,h,alpha,rot].every(finite))return;
      const f=ground?(renderer.addGround||renderer.add):renderer.add;
      f.call(renderer,name,x,y,w,h,colour,alpha,!ground,rot);c.fx++;
    };
    drawNodes(game,life,c,d=>hd(d.name,d.x,d.y,d.w,d.h,d.alpha,d.rot,d.flip));
    const mood=atmosphere(game,life),baseColour=rgb(game,mood.element,mood.index);
    // Inspect/preview cues are physical source-material sprites. They are not
    // atmosphere particles: reducing detail must never erase a selected route.
    // Only the encounter module owns the selected node and resulting state.
    let essential=0;
    for(let i=0;i<count(life.nodes,LIMITS.nodes)&&essential<8;i++){
      const n=life.nodes[i];if(!point(n)||n.hidden)continue;
      const cue=game.forestEncounters?.visual?.(n.id);
      if(!cue||!['inspect','preview','working','observing','waiting'].includes(cue.state))continue;
      const from=emitter(game,n,time);
      const marker=cue.kind==='observe'?'forest_paper_moth':'forest_seed_lantern';
      bottom(marker,from.x,from.y-6,.20,1,Math.sin(time*.65)*.035);essential++;
      let to=null;
      for(let j=0;j<count(life.nodes,LIMITS.nodes);j++)if(life.nodes[j]?.id===cue.selectedTarget){to=life.nodes[j];break;}
      if(!point(to)||to.hidden){
        // The Nursery's harmless return loop is a real local preview, with
        // physical droplets even when atmospheric particles are disabled.
        if(cue.kind==='selector'&&cue.selectedIndex>=0)for(let j=0;j<3&&essential<8;j++){
          const angle=time*.8+j*TAU/3;
          bottom('forest_seed_lantern',from.x+Math.cos(angle)*7,from.y+Math.sin(angle)*3+4,.09,.72);
          essential++;
        }
        continue;
      }
      const destination=emitter(game,to,time);
      const travel=(time*.22)%1;
      for(let j=0;j<3&&essential<8;j++){
        const q=(travel+j/3)%1;
        bottom('forest_seed_lantern',from.x+(destination.x-from.x)*q,
          from.y+(destination.y-from.y)*q-4,.10,.55+.30*Math.sin(q*Math.PI));essential++;
      }
    }
    if(cosmetics)for(let i=0;i<count(life.nodes,LIMITS.nodes);i++){
      const n=life.nodes[i];if(!point(n)||n.hidden)continue;
      const a=clamp(n.activation??(n.active?1:0),0,1),s=clamp(n.scale??1,.25,4);
      if(a<.01)continue;
      const {x,y}=emitter(game,n,time);
      fx('orb',x,y,24*s,20*s,baseColour,.06+a*.08);
      if(n.kind==='pump'||n.kind==='sluice'){
        const phase=(time*.22+number(n.phase))%1;
        fx('orb',n.x+16*s,n.y+9*s,10+phase*17,3+phase*5,rgb(game,'fx_water',214),a*(1-phase)*.16,0,true);
      }
      if(n.kind==='relay'||n.kind==='observatory'||n.kind==='heart'){
        const angle=time*.23+number(n.phase);
        fx('spark',x+Math.cos(angle)*13*s,y+Math.sin(angle)*6*s,2.4,2.4,baseColour,.56);
      }
    }
    const rv=game.art.roles?.robot_variants||{};
    for(let i=0;i<count(life.residents,LIMITS.residents);i++){
      const a=life.residents[i];if(!point(a)||a.hidden)continue;
      const profile=a.profile||a.archetype||'gardener',variant=a.variant||PROFILE_VARIANT[profile]||'cream';
      const frames=rv[variant]||rv[PROFILE_VARIANT[profile]]||rv.cream||{};
      const moving=Math.hypot(number(a.vx),number(a.vy))>.6;
      const blink=((time+number(a.phase))%5.9)<.13||a.gesture==='sleep';
      const frame=moving?((Math.floor(number(a.gait,time*7))&1)?'walk_a':'walk_b'):(blink?'blink':'idle');
      const name=frames[frame]||frames.idle||'robot_warm';
      const face=number(a.vx)<-.1||(Math.abs(number(a.vx))<=.1&&finite(a.lookX)&&a.lookX<a.x);
      const stage=a.routineStage||'',stageProgress=number(a.stageElapsed)/Math.max(.01,number(a.stageDuration,1));
      const work=stage==='prepare'?smooth(stageProgress):stage==='settle'?1-smooth(stageProgress):
        stage==='work'?1:stage?0:1;
      const gesture=a.gesture==='repair'?'tap':a.gesture==='raise_lantern'?'raise':a.gesture||'';
      const working=['water','tap','scan','raise','search','wake'].includes(gesture)&&!moving;
      const cycle=time*(gesture==='tap'?4.2:1.9)+number(a.phase),direction=face?-1:1;
      const bob=moving?Math.sin(number(a.gait,time*7))*.5:
        Math.sin(time*.8+number(a.phase))*.22+(gesture==='search'?1.6*work:0);
      const tilt=gesture==='tilt'?.065:gesture==='sleep'?.035:
        Math.sin(time*.7+number(a.phase))*.006+(working?direction*work*.022:0);
      bottom(name,a.x,a.y+8+bob,.69,1,tilt,face);
      const handX=a.x+direction*(8+(working?work*.9:0)),handY=a.y+2+bob;
      const tool=a.carrying==='seed'?'forest_seed_lantern':
        a.carrying==='tool'?'forest_winding_key':a.carrying==='copper'?'forest_winding_key':
        a.carrying==='lantern'||profile==='lantern'?'forest_hand_lantern':
        gesture==='water'?'forest_watering_can':gesture==='scan'?'forest_survey_flag':
        gesture==='tap'?'forest_winding_key':null;
      const lift=gesture==='raise'?6*work:gesture==='scan'?2*work:
        gesture==='tap'?(.7+.7*Math.sin(cycle))*work:0;
      const turn=gesture==='tap'?Math.sin(cycle)*.30*work:
        gesture==='water'?direction*(.35+.035*Math.sin(cycle))*work:
        gesture==='scan'?Math.sin(time*.6+number(a.phase))*.12*work:
        ['offer','receive','wave'].includes(gesture)?direction*.15*Math.sin(time*2.1+number(a.phase)):0;
      if(tool)bottom(tool,handX,handY-lift,.58,1,turn,face);
      if(gesture==='water'&&work>.05)for(let j=0;j<3;j++){
        const q=(time*.7+j/3)%1;
        fx('spark',handX+direction*(3+q*7),handY+q*q*9,1.3,1.8,rgb(game,'fx_water',218),(1-q)*.7*work);
      }
      if(gesture==='sleep'&&cosmetics){
        const q=(time*.19+number(a.phase))%1;
        fx('spark',a.x+4+q*4,a.y-13-q*9,1.5,1.5,baseColour,(1-q)*.22);
      }
    }
    const cr=game.art.roles?.creatures||{};
    for(let i=0;i<count(life.wildlife,LIMITS.wildlife);i++){
      const a=life.wildlife[i];if(!point(a)||a.hidden)continue;
      const moving=Math.hypot(number(a.vx),number(a.vy))>.7;
      const frame=moving&&((Math.floor(number(a.gait,time*8))&1))?'walk_a':'idle';
      const f=cr[a.kind]||cr[a.kind==='mushroom'?'mushroom_pixie':a.kind]||{};
      const name=a.kind==='beetle'||a.kind==='clockwork_beetle'?'forest_clockwork_beetle':f[frame]||f.idle;
      if(!name)continue;
      bottom(name,a.x,a.y+4-clamp(a.hop,0,5),a.kind==='beetle'?.82:1.3,1,
        a.kind==='beetle'?Math.sin(time*7+number(a.phase))*.025:0,number(a.vx)<0);
    }
    const names=game.art.roles?.moths||[];
    for(let i=0;i<count(life.moths,LIMITS.moths);i++){
      const m=life.moths[i];if(!point(m)||m.hidden)continue;
      if(m.kind==='firefly'){
        fx('spark',m.x,m.y,1.8,1.8,rgb(game,'moth_spark',number(m.color,220)),.4+.3*Math.sin(time*2+number(m.phase)));
        continue;
      }
      const variant=MOTH_INDEX[m.variety]??MOTH_INDEX[m.variant]??number(m.variant);
      const name=names[Math.abs(Math.floor(variant))%Math.max(1,names.length)]||'moth_mint';
      if(!existing(game,name))continue;
      const sc=m.variety==='lantern'?.22:.19,[w,h]=size(game,name,sc);
      const wing=clamp(m.wing??Math.sin(time*13+number(m.phase)),-1,1);
      hd(name,m.x,m.y,w*(.72+.24*Math.abs(wing)),h*(1-.12*wing),.86,
        clamp(number(m.vx)*.009,-.25,.25),false,rgb(game,'moth_wings',number(m.color,208)));
    }
    for(let i=0;i<count(life.interactions,LIMITS.interactions);i++){
      const a=life.interactions[i];if(!point(a))continue;
      if(a.payload==='seed'||a.payload==='copper'){
        const name=a.payload==='seed'?'forest_seed_lantern':'forest_winding_key';
        bottom(name,a.x,a.y-4,.45,1,Math.sin(clamp(a.progress,0,1)*Math.PI)*.18);
      }else fx('spark',a.x,a.y-8,2,2,baseColour,.32);
    }
    for(let i=0;i<count(life.signals,LIMITS.signals);i++){
      const a=life.signals[i];if(!point(a))continue;
      if(i<6)bottom('forest_seed_lantern',a.x,a.y-3,.09,.72);
      fx('spark',a.x,a.y-5,2.6,2.6,baseColour,.55);
    }
    for(let i=0;i<count(life.companionActivities,LIMITS.companions);i++){
      const a=life.companionActivities[i];if(!point(a)||!a.gesture)continue;
      const q=(time*.8+i*.2)%1;
      fx('spark',a.x+Math.sin(q*TAU)*4,a.y-8-q*5,1.4,1.4,baseColour,(1-q)*.35);
    }
    if(cosmetics&&count(life.nodes,LIMITS.nodes)){
      const n=count(life.nodes,LIMITS.nodes),spores=Math.min(quality*6,Math.round(clamp(mood.spores,0,24)));
      for(let i=0;i<spores;i++){
        const a=life.nodes[i%n];if(!point(a)||a.hidden)continue;
        const phase=time*(.10+(i%3)*.012)+i*2.3999;
        const x=a.x+Math.sin(phase*.73+i)*25,y=a.y-13+Math.cos(phase)*16;
        fx('spark',x,y,1.1+(i%3)*.25,1.1,baseColour,.10+.10*Math.sin(phase*.9)**2);
      }
      if(quality>=2){
        for(let i=0;i<Math.min(n,3);i++){
          const a=life.nodes[i];if(!point(a))continue;
          fx('orb',a.x+Math.sin(time*.07+i)*18,a.y+7,54,9,
            rgb(game,mood.secondary,mood.secondary_index),clamp(mood.mist,0,.18)*.3,0,true);
        }
      }
    }
  }
  function lights(game,life,nowSeconds=0) {
    if(!life||game.graphics?.forestAtmosphere===false||number(game.graphics?.forestDetail,2)<=0)return [];
    const mood=atmosphere(game,life),out=[];
    for(let i=0;i<count(life.nodes,LIMITS.nodes)&&out.length<LIMITS.lights;i++){
      const n=life.nodes[i];if(!point(n)||n.hidden)continue;
      const a=clamp(n.activation??(n.active?1:0),0,1);if(a<.03)continue;
      const {x,y,scale:s}=emitter(game,n,number(life.time,nowSeconds));
      out.push({x,y,
        radius:clamp(mood.radius??42,24,62)*s,intensity:(.06+.16*a)*(n.kind==='heart'?1.3:1),
        color:rgb(game,mood.element,mood.index)});
    }
    return out;
  }
  function casters(game,life) {
    const out=[];if(!life)return out;
    for(let i=0;i<count(life.nodes,LIMITS.nodes)&&out.length<LIMITS.casters;i++){
      const n=life.nodes[i];if(!point(n)||n.hidden||!['pump','heart','automaton','observatory','sluice'].includes(n.kind))continue;
      const s=clamp(n.scale??1,.25,4),y=n.y+8*s;
      out.push({x:n.x,y,contactY:y,w:16*s,h:9*s,footW:20*s,footH:7*s,category:'largeDecor'});
    }
    return out;
  }
  function raster(game,life,painter,ctx) {
    if(!life||!game?.art||!painter||!ctx)return;
    // Never create or advance a runtime cache during a read-only export.
    const c=cache.get(life)||{time:number(life.time),phases:new Map()};
    drawNodes(game,life,c,d=>painter.sprite(ctx,d.name,d.x,d.y,{
      anchor:'center',scale:d.scale,alpha:d.alpha,rot:d.rot,flip:d.flip,tintIndex:190}));
  }
  function nodeBounds(game,raw) {
    if(!raw||!game?.art)return null;
    const n={...raw};
    if(!point(n)&&Array.isArray(n.tile)){n.x=number(n.tile[0])*16+8;n.y=number(n.tile[1])*16+8;}
    if(!point(n))return null;
    n.activation=1;n.active=true;
    let b=null;
    drawNodes(game,{nodes:[n],time:0},{time:0,phases:new Map()},d=>{
      let hw=d.w*.5,hh=d.h*.5,cx=d.x,cy=d.y;
      if(d.sweep){hw=hh=d.sweep.radius;cx=d.sweep.x;cy=d.sweep.y;}
      else if(['forest_millwheel','forest_heart_rotor','forest_winding_key'].includes(d.name))hw=hh=Math.hypot(hw,hh);
      else if(n.kind==='lamp'||n.kind==='automaton'){
        const w=hw,h=hh;hw=w*Math.cos(.012)+h*Math.sin(.012);hh=h*Math.cos(.012)+w*Math.sin(.012);
      }
      if(d.name==='forest_piston'){const travel=2.5*clamp(n.scale??1,.25,4);cy-=Math.sin(number(n.phase))*travel;hh+=travel;}
      const q={x0:cx-hw,y0:cy-hh,x1:cx+hw,y1:cy+hh};
      if(!b)b=q;else{b.x0=Math.min(b.x0,q.x0);b.y0=Math.min(b.y0,q.y0);b.x1=Math.max(b.x1,q.x1);b.y1=Math.max(b.y1,q.y1);}
    });
    return b;
  }
  function diagnostics(life) {
    const c=life&&cache.get(life);
    return {cachedNodes:c?.phases.size||0,hd:c?.hd||0,fx:c?.fx||0,time:c?.time??null,limits:LIMITS};
  }
  const api=Object.freeze({version:1,edition:'living-forest-002',LIMITS,DEFAULT_SPRITES,
    render,raster,lights,casters,nodeBounds,diagnostics});
  root.RelayForestPresentation=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
