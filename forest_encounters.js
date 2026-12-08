/* Calm, bounded restoration encounters. Story owns configuration and completion;
 * map nodes own positions. This module never writes saves, collision or progress.
 * Unfinished inspections are transient; previously completed objectives always
 * retain their established meaning when an older journey is opened.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.RelayForestEncounters=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const SCHEMA='relay-moth-encounter/v1',LIMITS=Object.freeze({encounters:24,options:3,events:48,conclusion:6});
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const near=(a,b,r)=>Number.isFinite(a?.x)&&Number.isFinite(a?.y)&&Math.hypot(a.x-b.x,a.y-b.y)<r;
  function errors(config,nodes,obj){
    const out=[];
    if(!config||typeof config!=='object'||Array.isArray(config)||config.schema!==SCHEMA)return ['Unknown encounter schema.'];
    if(!['selector','observe'].includes(config.kind))out.push('Encounter kind must be selector or observe.');
    if(typeof config.node!=='string'||!nodes.has(config.node))out.push('Encounter needs a local machine node.');
    if(config.kind==='selector'){
      if(obj?.interaction!=='pulse')out.push('A selector must use the pulse interaction.');
      if(!Array.isArray(config.options)||config.options.length<2||config.options.length>LIMITS.options)out.push('A selector needs two or three options.');
      else{
        const ids=new Set();let exits=0;
        for(const option of config.options){
          if(!option||typeof option!=='object'||typeof option.id!=='string'||!option.id||option.id.length>64||ids.has(option.id)){out.push('Option IDs must be local and unique.');continue;}
          ids.add(option.id);
          if(typeof option.label!=='string'||!option.label.trim()||option.label.length>96)out.push('Each option needs a short label.');
          if(typeof option.result!=='string'||!option.result.trim()||option.result.length>280)out.push('Each route needs an observable result.');
          if(option.target!=null&&(typeof option.target!=='string'||!nodes.has(option.target)))out.push('Option destinations must be local node IDs.');
          if(typeof option.completes!=='boolean')out.push('Options must explicitly declare completion.');
          if(option.completes)exits++;
        }
        if(exits!==1)out.push('A selector needs exactly one restoring route.');
      }
    }
    if(config.kind==='observe'){
      if(obj?.interaction==='pulse')out.push('Observation remains an approach interaction.');
      if(!Number.isFinite(config.duration)||config.duration<.3||config.duration>2)out.push('Observation duration must be 0.3–2 simulation seconds.');
      if(!Array.isArray(config.lines)||config.lines.length<2||config.lines.length>4||config.lines.some(v=>typeof v!=='string'||!v.trim()||v.length>160))out.push('Observation needs two to four concise stages.');
    }
    if(typeof config.prompt!=='string'||!config.prompt.trim()||config.prompt.length>280)out.push('Encounter needs a concise prompt.');
    return out;
  }
  class System{
    constructor(room,state,campaign){
      this.room=room;this.state=state;this.campaign=campaign||{};this.clock=0;this.records=new Map();this.invalid=new Set();this.byNode=new Map();this.active=null;this.events=[];this.diagnostics=[];this.finale=null;
      this.nodeIds=new Set();
    }
    enter(mapRoom){
      const rawNodes=mapRoom?.environment?.nodes;this.nodeIds=new Set((Array.isArray(rawNodes)?rawNodes:[]).slice(0,24).map(n=>n?.id));
      for(const obj of (this.room?.spec?.objects||[]).slice(0,256)){
        if(!obj.encounter)continue;
        const invalid=errors(obj.encounter,this.nodeIds,obj);
        if(invalid.length){this.invalid.add(obj.object_id);this.diagnostics.push(...invalid.slice(0,4).map(message=>({id:obj.object_id,message})));continue;}
        if(this.records.size>=LIMITS.encounters)break;
        const config=obj.encounter,selected=this.state.isDone(obj.object_id)&&config.kind==='selector'?config.options.findIndex(o=>o.completes):-1;
        const r={id:obj.object_id,obj,config,node:config.node,kind:config.kind,state:this.state.isDone(obj.object_id)?'settled':'idle',selectedIndex:selected,committedIndex:selected,elapsed:0,age:0,progress:this.state.isDone(obj.object_id)?1:0,ready:false};
        this.records.set(r.id,r);this.byNode.set(r.node,r);
      }
      this.diagnostics=this.diagnostics.slice(0,32);return this;
    }
    _event(type,r,extra={}){if(this.events.length>=LIMITS.events)this.events.shift();this.events.push({type,time:this.clock,id:r?.id||null,...extra});}
    position(obj){const tile=this.room?.objects?.[obj.object_id];return tile?{x:tile[0]*16+8,y:tile[1]*16+8}:null;}
    radius(obj){return clamp(Number(obj?.interaction_radius)||18,12,32);}
    inspect(obj,player){
      const r=this.records.get(obj?.object_id),p=this.position(obj||{});
      if(!r||r.kind!=='selector'||this.state.isDone(r.id)||!this.state.ready(obj)||!p||!near(player,p,this.radius(obj)))return false;
      this.active=r;r.selectedIndex=r.committedIndex<0?0:r.committedIndex;r.state='inspect';r.age=0;this._event('inspect',r);return true;
    }
    select(index){
      const r=this.active;if(!r||!Number.isInteger(index))return false;
      r.selectedIndex=((index%r.config.options.length)+r.config.options.length)%r.config.options.length;r.state='preview';r.age=0;
      this._event('preview',r,{option:r.config.options[r.selectedIndex].id});return true;
    }
    shift(delta){return this.active?this.select(this.active.selectedIndex+(delta<0?-1:1)):false;}
    confirm(player){
      const r=this.active,p=r&&this.position(r.obj);
      if(!r||!p||!near(player,p,this.radius(r.obj))||!this.state.ready(r.obj)){this.cancel();return null;}
      const option=r.config.options[r.selectedIndex];r.committedIndex=r.selectedIndex;r.ready=option.completes;r.state=option.completes?'working':'preview';r.age=0;this.active=null;
      this._event('route',r,{option:option.id,target:option.target||null,restoring:option.completes});
      return {id:r.id,restoring:option.completes,line:option.result};
    }
    cancel(){
      const r=this.active;if(!r)return false;r.selectedIndex=r.committedIndex;r.state=r.committedIndex<0?'idle':'preview';r.ready=false;this.active=null;this._event('cancel',r);return true;
    }
    allows(obj){if(this.invalid.has(obj.object_id)&&!this.state.isDone(obj.object_id))return false;const r=this.records.get(obj.object_id);return !r||this.state.isDone(r.id)||r.ready;}
    completed(obj){const r=this.records.get(obj.object_id);if(r){r.state='settled';r.progress=1;r.ready=false;r.age=0;this._event('completed',r);}}
    update(dt,player){
      if(!Number.isFinite(dt)||dt<=0)return false;dt=Math.min(dt,.1);this.clock+=dt;let changed=false;
      for(const r of this.records.values()){
        r.age+=dt;
        if(this.state.isDone(r.id)){if(r.state!=='settled'){r.state='settled';r.progress=1;changed=true;}continue;}
        if(r.kind!=='observe'||!this.state.ready(r.obj))continue;
        const p=this.position(r.obj),oldStage=Math.floor(r.progress*r.config.lines.length);
        if(p&&near(player,p,this.radius(r.obj))){
          r.state='observing';r.elapsed=Math.min(r.config.duration,r.elapsed+dt);r.progress=r.elapsed/r.config.duration;
          if(r.elapsed>=r.config.duration-1e-9&&!r.ready){r.ready=true;this._event('observed',r);changed=true;}
        }else if(r.state==='observing')r.state='waiting';
        if(Math.floor(r.progress*r.config.lines.length)!==oldStage)changed=true;
      }
      if(this.finale&&!this.finale.ready){const before=this.finale.index;this.finale.elapsed+=dt;const lines=this.finale.lines;this.finale.index=Math.min(lines.length-1,Math.floor(this.finale.elapsed/this.finale.step));this.finale.ready=this.finale.elapsed>=this.finale.step*lines.length;if(before!==this.finale.index||this.finale.ready)changed=true;}
      return changed;
    }
    context(player){
      let chosen=null,best=34;
      for(const obj of this.room?.spec?.objects||[]){
        const p=this.position(obj);if(!p)continue;const d=Math.hypot(player.x-p.x,player.y-p.y);
        if(d>=best)continue;
        if(this.state.isDone(obj.object_id)&&!obj.optional)continue;
        chosen=obj;best=d;
      }
      if(!chosen)return null;
      const r=this.records.get(chosen.object_id),ready=this.state.ready(chosen),done=this.state.isDone(chosen.object_id);
      let line=chosen.hint||chosen.label,control='';
      if(this.invalid.has(chosen.object_id)&&!done){line='This mechanism needs an authoring repair. Your saved journey is unchanged.';control='Check F2 semantic diagnostics.';}
      else if(done){line=chosen.complete_line||chosen.label;control='Remembered · continue exploring';}
      else if(!ready){
        const missing=(chosen.requires||[]).filter(id=>!this.state.isDone(id)).map(id=>this.room.spec.objects.find(o=>o.object_id===id)?.label||id);
        line=chosen.label+' is waiting for '+missing.join(' and ').toLowerCase()+'.';control='Both paths stay open; take your time.';
      }else if(r?.kind==='selector'){
        line=r.committedIndex>=0?r.config.options[r.committedIndex].result:r.config.prompt;control=r.committedIndex>=0?'Pulse to inspect or redirect · SPACE / A':'Pulse to inspect · SPACE / A';
      }else if(r?.kind==='observe'){
        line=r.config.lines[Math.min(r.config.lines.length-1,Math.floor(r.progress*r.config.lines.length))];control='Stay nearby and watch · no pulse needed';
      }else{line=chosen.hint||chosen.label;control=chosen.interaction==='pulse'?'Pulse nearby · SPACE / controller A':'Approach and observe';}
      if(!done&&ready&&best>=this.radius(chosen))control='Step closer to '+chosen.label.toLowerCase()+'.';
      return {obj:chosen,line,control,ready,done};
    }
    visual(nodeId){
      const r=this.byNode.get(nodeId);if(!r)return null;
      const option=r.kind==='selector'&&r.selectedIndex>=0?r.config.options[r.selectedIndex]:null;
      return {id:r.id,node:r.node,kind:r.kind,state:r.state,progress:r.progress,age:r.age,selectedIndex:r.selectedIndex,selectedTarget:option?.target||null,correct:!!option?.completes,observation:r.kind==='observe'};
    }
    beginFinale(){
      if(this.finale)return true;
      const sequence=this.campaign?.ending?.sequence;
      if(!Array.isArray(sequence)||sequence.length<2||sequence.length>LIMITS.conclusion||sequence.some(s=>typeof s!=='string'||!s.trim()||s.length>180))return false;
      this.finale={lines:sequence.slice(),elapsed:0,index:0,step:1.8,ready:false,skipped:false};this._event('conclusion',null);return true;
    }
    finishFinale(){if(!this.finale||this.finale.ready)return false;this.finale.ready=true;this.finale.skipped=true;this._event('conclusion-skip',null);return true;}
    finaleLine(){return this.finale&&!this.finale.ready?this.finale.lines[this.finale.index]:'';}
    snapshot(){return{schema:SCHEMA,room:this.room?.key||null,clock:this.clock,active:this.active?.id||null,records:[...this.records.values()].map(r=>({id:r.id,...this.visual(r.node),ready:r.ready})),events:this.events.map(e=>({...e})),diagnostics:this.diagnostics.map(e=>({...e})),finale:this.finale?{...this.finale,lines:this.finale.lines.slice()}:null};}
  }
  function renderPanel(game){
    const panel=typeof document==='undefined'?null:document.querySelector('#forestEncounterPanel');if(!panel)return;
    const system=game.forestEncounters,r=system?.active,wasOpen=!panel.classList.contains('hidden');panel.classList.toggle('hidden',!r);document.querySelector('#frame')?.classList.toggle('forestInspecting',!!r);if(!r){if(wasOpen)game.canvas?.focus?.({preventScroll:true});return;}
    const get=id=>document.querySelector('#'+id);get('forestEncounterTitle').textContent=r.obj.label;get('forestEncounterPrompt').textContent=r.config.prompt;
    const options=get('forestEncounterOptions');options.replaceChildren();
    r.config.options.forEach((option,i)=>{const b=document.createElement('button');b.type='button';b.textContent=option.label;b.className=i===r.selectedIndex?'selected':'';b.tabIndex=i===r.selectedIndex?0:-1;b.setAttribute('aria-pressed',String(i===r.selectedIndex));b.onclick=()=>{system.select(i);renderPanel(game);};options.append(b);});
    get('forestEncounterResult').textContent=r.config.options[r.selectedIndex].preview||'Choose a route, then set the mechanism. You can inspect it again.';
    get('forestEncounterConfirm').onclick=()=>game.confirmForestEncounter();get('forestEncounterCancel').onclick=()=>game.cancelForestEncounter();
    options.children[r.selectedIndex]?.focus?.({preventScroll:true});
  }
  return Object.freeze({SCHEMA,LIMITS,System,errors,renderPanel});
});

