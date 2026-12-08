/* Relay Moth Forest — bounded living forest ecology.
 * Recovery implementation, reconstructed after the development host reset.
 * Ambient actors have presentation authority only: no collisions, objectives,
 * navigation meshes, static textures, storage writes, or collected-moth IDs.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.RelayForestLife=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const SCHEMA='relay-moth-environment/v1', MEMORY_SCHEMA='relay-moth-life-memory/v1';
  const LIMITS=Object.freeze({nodes:24,residents:24,habitats:12,wildlife:24,moths:48,signals:48,events:32,interactions:8,companions:16,rooms:24,links:4,localResidents:12});
  const NODE_KINDS=Object.freeze(['nursery','relay','pump','observatory','automaton','sluice','heart','plant','lamp']);
  const INITIAL_STATES=Object.freeze(['dormant','restored']);
  const PROFILE_NAMES=Object.freeze(['gardener','mechanic','surveyor','lantern','guardian','scavenger']);
  const HABITAT_KINDS=Object.freeze(['moth','firefly','rabbit','squirrel','cat','gnome','pixie','mushroom_pixie']);
  const PROFILES=Object.freeze({
    gardener:Object.freeze({speed:12,curiosity:.65,work:'tend',gesture:'water',rest:2.8}),
    mechanic:Object.freeze({speed:15,curiosity:.45,work:'maintain',gesture:'repair',rest:2.2}),
    surveyor:Object.freeze({speed:19,curiosity:.95,work:'observe',gesture:'scan',rest:1.4}),
    lantern:Object.freeze({speed:13,curiosity:.8,work:'illuminate',gesture:'raise_lantern',rest:2.3}),
    guardian:Object.freeze({speed:8,curiosity:.25,work:'guard',gesture:'wake',rest:5.2}),
    scavenger:Object.freeze({speed:22,curiosity:.75,work:'forage',gesture:'search',rest:1.7})
  });
  const SPECIES=Object.freeze({
    rabbit:Object.freeze({speed:19,rest:2.3,ground:true}), squirrel:Object.freeze({speed:28,rest:.9,ground:true}),
    cat:Object.freeze({speed:11,rest:6.5,ground:true}),gnome:Object.freeze({speed:8,rest:3.2,ground:true}),
    pixie:Object.freeze({speed:17,rest:1.2,ground:false}),mushroom_pixie:Object.freeze({speed:11,rest:2.2,ground:false})
  });
  const MOTH_VARIETIES=Object.freeze({
    amber:Object.freeze({speed:1.2,orbit:12,color:'#ffd891',likes:Object.freeze(['lamp','nursery','heart'])}),
    leaf:Object.freeze({speed:.8,orbit:17,color:'#bce4a8',likes:Object.freeze(['plant','nursery'])}),
    ripple:Object.freeze({speed:1,orbit:21,color:'#9ddedb',likes:Object.freeze(['pump','sluice'])}),
    signal:Object.freeze({speed:1.6,orbit:10,color:'#c9bbf4',likes:Object.freeze(['relay','observatory','heart'])})
  });
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const finite=(v,f=0)=>Number.isFinite(v)?v:f;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const id=v=>typeof v==='string'&&v.length>0&&v.length<=96?v:'';
  const list=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
  const dist2=(a,b)=>{const x=a.x-b.x,y=a.y-b.y;return x*x+y*y;};
  const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0||1;};
  const rnd=a=>{a.rng=(Math.imul(a.rng,1664525)+1013904223)>>>0;return a.rng/4294967296;};
  const tile=v=>Array.isArray(v)&&v.length===2&&Number.isInteger(v[0])&&Number.isInteger(v[1])&&v[0]>=1&&v[0]<=38&&v[1]>=1&&v[1]<=17?v.slice():null;
  const label=(v,f)=>typeof v==='string'?v.slice(0,96):f;
  const approach=(a,b,dt,k)=>a+(b-a)*(1-Math.exp(-k*dt));
  const enumValue=(v,vals,f)=>vals.includes(v)?v:f;
  const ACTIVE_TASKS=new Set(['rest','travel','tend','inspect','maintain','repair','observe','illuminate','guard','sleep','forage','offer','wander','shelter','graze','return','greet','social','watch','investigate']);
  const TRANSIENT=new Set(['social','greet','watch','investigate']);
  function knownObjectives(state,room,catalog){
    const out=new Set();
    const scan=v=>{for(const x of list(v,256)){if(x){const key=id(x.object_id)||id(x.id);if(key)out.add(key);}}};
    scan(room&&room.objects);scan(room&&room.spec&&room.spec.objects);scan(catalog&&catalog.objects);
    const story=state&&(state.story||state.data||state.def);
    if(story){scan(story.objects);for(const r of list(story.rooms,64))scan(r&&r.objects);}
    if(state&&Array.isArray(state.rooms))for(const r of state.rooms)scan(r&&r.objects);
    return out;
  }
  class System {
    get time(){return this.clock;}
    constructor(){
      this.room=null;this.state=null;this.catalog=null;this.roomKey='';this.clock=0;this.tick=0;
      this.nodes=[];this.residents=[];this.wildlife=[];this.moths=[];this.signals=[];this.events=[];this.interactions=[];this.companionActivities=[];
      this.diagnostics=[];this.memory=new Map();this.nodeById=new Map();this.residentById=new Map();
      this.observer=0;this.pulseAt=-Infinity;this.worldLight=0;this.weather='calm';this.atmosphere='';this.flockInfluence=0;this.flockFocus=null;
      this.stats={updates:0,decisions:0,clearQueries:0,recoveries:0,signals:0};this._context={};
    }
    _diagnostic(message){if(this.diagnostics.length<32)this.diagnostics.push(message);}
    _clear(x,y){
      this.stats.clearQueries++;
      if(!Number.isFinite(x)||!Number.isFinite(y)||x<18||x>622||y<18||y>286)return false;
      if(this.room&&typeof this.room.circleClear==='function')return !!this.room.circleClear(x,y,2.2);
      if(this.room&&typeof this.room.walkable==='function')return !!this.room.walkable(Math.floor(x/16),Math.floor(y/16));
      return true;
    }
    _recover(actor){
      const candidates=[[actor.spawnX,actor.spawnY],[actor.homeX,actor.homeY]];
      for(let ring=1;ring<=3;ring++)for(let k=0;k<8;k++){const a=k*Math.PI/4;candidates.push([actor.homeX+Math.cos(a)*ring*8,actor.homeY+Math.sin(a)*ring*8]);}
      for(const [x,y] of candidates){if(this._clear(x,y)){actor.x=x;actor.y=y;actor.tx=x;actor.ty=y;actor.vx=0;actor.vy=0;actor.stuck=0;actor.hidden=false;actor.task='rest';actor.taskUntil=this.clock+.8;this.stats.recoveries++;return true;}}
      actor.hidden=true;actor.vx=actor.vy=0;actor.think=this.clock+1;return false;
    }
    _target(actor,x,y){
      x=clamp(finite(x,actor.homeX),18,622);y=clamp(finite(y,actor.homeY),18,286);
      const dx=x-actor.homeX,dy=y-actor.homeY,d=Math.hypot(dx,dy),r=actor.homeRadius;
      if(d>r){x=actor.homeX+dx*r/d;y=actor.homeY+dy*r/d;}
      if(this._clear(x,y)){actor.tx=x;actor.ty=y;return true;}
      for(let k=0;k<8;k++){const a=(k/8)*Math.PI*2;if(this._clear(x+Math.cos(a)*7,y+Math.sin(a)*7)){actor.tx=x+Math.cos(a)*7;actor.ty=y+Math.sin(a)*7;return true;}}
      return false;
    }
    _wander(a,radius=a.homeRadius){const angle=rnd(a)*Math.PI*2,r=Math.sqrt(rnd(a))*radius;return this._target(a,a.homeX+Math.cos(angle)*r,a.homeY+Math.sin(angle)*r);}
    _event(type,data={}){if(this.events.length===LIMITS.events)this.events.shift();this.events.push({type,time:this.clock,...data});}
    _done(node){
      if(!node.objective)return node.initialState==='restored';
      if(!node.validObjective||!this.state)return false;
      return typeof this.state.isDone==='function'?!!this.state.isDone(node.objective):false;
    }
    enter(room,state,catalog){
      if(this.room)this._remember();
      this.room=room||null;this.state=state||null;this.catalog=catalog||room||{};
      this.roomKey=id(room&&room.key)||id(this.catalog.id)||id(room&&room.id)||String(finite(room&&(room.index??room.roomIndex),finite(state&&state.room)));
      this.nodes=[];this.residents=[];this.wildlife=[];this.moths=[];this.signals=[];this.events=[];this.interactions=[];this.companionActivities=[];
      this.nodeById=new Map();this.residentById=new Map();this.diagnostics=[];this.clock=0;this.tick=0;this.observer=0;this.pulseAt=-Infinity;this.flockInfluence=0;
      const env=this.catalog.environment||room&&room.environment;
      if(!env||typeof env!=='object')return this;
      if(env.schema!==SCHEMA){this._diagnostic('Unsupported environment schema');return this;}
      this.weather=enumValue(env.weather,['calm','mist','drizzle','spores'],'calm');this.atmosphere=label(env.atmosphere,'');
      const objectives=knownObjectives(state,room,this.catalog);
      for(const raw of list(env.nodes,LIMITS.nodes)){
        if(!raw||!id(raw.id)||this.nodeById.has(raw.id)||!NODE_KINDS.includes(raw.kind)||!tile(raw.tile)){this._diagnostic('Invalid or duplicate environmental node');continue;}
        const t=tile(raw.tile),objective=id(raw.objective),n={id:raw.id,kind:raw.kind,tile:t,x:t[0]*16+8,y:t[1]*16+8,objective,validObjective:!objective||objectives.has(objective),initialState:enumValue(raw.initial_state,INITIAL_STATES,'dormant'),radius:clamp(finite(raw.radius,48),8,128),sprite:label(raw.sprite,''),scale:clamp(finite(raw.scale,1),.25,4),links:list(raw.links,LIMITS.links).filter(x=>id(x)),requires:[],active:false,level:0,activation:0,signal:0,phase:hash(raw.id)%6283/1000,state:'dormant',activity:0,bloom:0,care:0};
        if(objective&&!n.validObjective)this._diagnostic('Unknown objective '+objective);
        n.active=this._done(n);n.level=n.activation=n.active?1:0;n.state=n.active?'restored':'dormant';
        this.nodes.push(n);this.nodeById.set(n.id,n);
      }
      for(const n of this.nodes)n.links=n.links.filter(x=>this.nodeById.has(x)&&x!==n.id);
      const remembered=this.memory.get(this.roomKey),records=new Map(list(remembered&&remembered.residents,LIMITS.residents).map(x=>[x.id,x]));
      for(const raw of list(env.residents,LIMITS.residents)){
        if(!raw||!id(raw.id)||this.residentById.has(raw.id)||!own(PROFILES,raw.profile)||!tile(raw.tile)){this._diagnostic('Invalid or duplicate resident');continue;}
        const t=tile(raw.tile),p=PROFILES[raw.profile],a={id:raw.id,name:label(raw.name,raw.id),profile:raw.profile,archetype:raw.profile,variant:label(raw.variant,'ivy'),homeX:t[0]*16+8,homeY:t[1]*16+8,spawnX:t[0]*16+8,spawnY:t[1]*16+8,homeRadius:clamp(finite(raw.home_radius,38),8,112),workNode:id(raw.work_node),x:t[0]*16+8,y:t[1]*16+8,vx:0,vy:0,tx:t[0]*16+8,ty:t[1]*16+8,lookX:t[0]*16+8,lookY:t[1]*16+8,rng:hash(this.roomKey+raw.id),phase:(hash(raw.id)%6283)/1000,gait:0,state:'rest',task:'rest',intent:'',gesture:'',carrying:'',partner:'',think:0,taskUntil:0,reactUntil:0,cooldown:0,socialCooldown:0,watchCooldown:0,stuck:0,decision:0,hidden:false,lastX:t[0]*16+8,lastY:t[1]*16+8,speed:p.speed,curiosity:p.curiosity,routineStage:'rest',stageElapsed:0,stageDuration:1,taskStarted:0,workCycles:0,returningHome:false};
        a.think=rnd(a)*.4;a.taskUntil=.3+rnd(a);
        const saved=records.get(a.id);
        if(saved&&saved.spawnX===a.spawnX&&saved.spawnY===a.spawnY&&saved.profile===a.profile&&saved.workNode===a.workNode&&this._clear(saved.x,saved.y)){
          for(const key of ['x','y','tx','ty','rng','decision','task','intent','gesture','carrying'])a[key]=saved[key];
          a.taskUntil=clamp(finite(saved.remaining),0,30);a.state=a.task;
        }
        if(!this._clear(a.x,a.y))this._recover(a);
        this.residents.push(a);this.residentById.set(a.id,a);
      }
      const seenHabitats=new Set();
      for(const raw of list(env.habitats,LIMITS.habitats)){
        if(!raw||!id(raw.id)||seenHabitats.has(raw.id)||!HABITAT_KINDS.includes(raw.kind)||!tile(raw.tile)){this._diagnostic('Invalid or duplicate habitat');continue;}
        seenHabitats.add(raw.id);const t=tile(raw.tile),count=clamp(Math.floor(finite(raw.count,3)),0,12),radius=clamp(finite(raw.radius,30),5,100);
        for(let i=0;i<count;i++){
          const a={id:raw.id+':'+i,kind:raw.kind,variant:label(raw.variant,raw.kind),homeX:t[0]*16+8,homeY:t[1]*16+8,spawnX:t[0]*16+8,spawnY:t[1]*16+8,homeRadius:radius,homeNode:id(raw.node),targetNode:id(raw.node),x:t[0]*16+8,y:t[1]*16+8,vx:0,vy:0,tx:t[0]*16+8,ty:t[1]*16+8,rng:hash(String(raw.seed||this.roomKey)+raw.id+i),phase:0,gait:0,hop:0,state:'rest',task:'rest',gesture:'',carrying:'',think:0,taskUntil:0,stuck:0,hidden:false,age:0,wing:0,mode:'orbit',transferUntil:0,visitResident:'',visitUntil:0};
          a.phase=rnd(a)*Math.PI*2;a.think=rnd(a)*1.5;a.taskUntil=a.think+.3;
          if(raw.kind==='moth'||raw.kind==='firefly'){
            if(this.moths.length>=LIMITS.moths)break;
            a.variety=own(MOTH_VARIETIES,raw.variety)?raw.variety:'amber';a.color=MOTH_VARIETIES[a.variety].color;a.variant=a.variety;
            a.x+=Math.cos(a.phase)*radius*.4;a.y+=Math.sin(a.phase)*radius*.25;this.moths.push(a);
          }else{
            if(this.wildlife.length>=LIMITS.wildlife)break;
            a.speed=SPECIES[a.kind].speed;
            if(SPECIES[a.kind].ground&&!this._clear(a.x,a.y))this._recover(a);
            this.wildlife.push(a);
          }
        }
      }
      this.worldLight=this.nodes.length?this.nodes.filter(n=>n.active).length/this.nodes.length:0;
      return this;
    }
    _observe(){
      let active=0;
      for(const n of this.nodes){
        const next=this._done(n);if(next!==n.active){n.active=next;n.level=next?1:0;n.state=next?'restored':'dormant';n.signal=1;this._event(next?'restored':'dormant',{node:n.id});
          if(next){this._emit(n);let count=0;for(const a of this.residents){if(count>=3)break;if(dist2(a,n)<n.radius*n.radius*2.25){a.reactUntil=this.clock+1.5;a.lookX=n.x;a.lookY=n.y;a.task='investigate';a.state=a.task;a.gesture='look';a.taskUntil=this.clock+1.2;count++;}}}
        }if(next)active++;
      }
      this.worldLight=this.nodes.length?active/this.nodes.length:0;
    }
    _emit(n,visited=[]){
      const done=new Set(visited);done.add(n.id);
      for(const key of n.links){if(this.signals.length>=LIMITS.signals)break;if(done.has(key))continue;const to=this.nodeById.get(key);if(!to)continue;
        this.signals.push({from:n.id,to:key,x:n.x,y:n.y,fromX:n.x,fromY:n.y,toX:to.x,toY:to.y,progress:0,duration:clamp(Math.hypot(to.x-n.x,to.y-n.y)/75,.4,3),visited:[...done],active:true});this.stats.signals++;
      }
    }
    pulse(x,y){
      if(!Number.isFinite(x)||!Number.isFinite(y))return null;
      this.pulseAt=this.clock;let nearest=null,range=Infinity;
      for(const n of this.nodes){const d=(n.x-x)**2+(n.y-y)**2;if(d<range&&d<(n.radius+26)**2){range=d;nearest=n;}if(d<128**2)n.signal=1;}
      if(nearest)this._emit(nearest);
      let count=0;
      for(const a of this.residents){if(count>=4)break;const d=(a.x-x)**2+(a.y-y)**2;if(d>105**2)continue;a.reactUntil=this.clock+1.4;a.lookX=x;a.lookY=y;a.task='investigate';a.state=a.task;a.gesture='look';a.taskUntil=this.clock+1.2;count++;}
      for(const a of this.moths){if((a.x-x)**2+(a.y-y)**2<150**2){a.mode='disperse';a.transferUntil=this.clock+1.25;a.visitResident='';a.phase+=.9;}}
      this._event('pulse',{x,y,node:nearest&&nearest.id});return nearest?nearest.id:null;
    }
    _move(a,dt,ground=true){
      const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy),step=Math.min(d,a.speed*dt);
      if(d<1){a.vx=approach(a.vx,0,dt,10);a.vy=approach(a.vy,0,dt,10);a.stuck=0;return true;}
      const vx=dx/d*step,vy=dy/d*step,ox=a.x,oy=a.y;
      if(!ground||this._clear(a.x+vx,a.y+vy)){a.x+=vx;a.y+=vy;}
      else if(this._clear(a.x+vx,a.y))a.x+=vx;
      else if(this._clear(a.x,a.y+vy))a.y+=vy;
      a.vx=(a.x-ox)/dt;a.vy=(a.y-oy)/dt;a.gait+=Math.hypot(a.vx,a.vy)*dt*.13;
      if(Math.hypot(a.x-ox,a.y-oy)<step*.2){a.stuck+=dt;if(a.stuck>1.2){if(!this._wander(a,a.homeRadius*.5)||a.stuck>2.4)this._recover(a);a.think=this.clock+.25;}}
      else a.stuck=Math.max(0,a.stuck-dt*2);
      return false;
    }
    _setTask(a,task,seconds,gesture=''){a.task=a.state=task;a.taskUntil=this.clock+seconds;a.taskStarted=this.clock;a.gesture=gesture;a.think=this.clock+.25;}
    _workTarget(a,node){
      // Stable work approach: a bounded ring, nearest clear reachable side.
      const preferred=hash(a.id+node.id)%8,candidates=[];
      for(let k=0;k<8;k++){const angle=((preferred+k)%8)*Math.PI/4,x=node.x+Math.cos(angle)*17,y=node.y+Math.sin(angle)*17;
        if(Math.hypot(x-a.homeX,y-a.homeY)<=a.homeRadius&&this._clear(x,y))candidates.push({x,y,d:Math.hypot(x-a.x,y-a.y)+k*.12});}
      candidates.sort((x,y)=>x.d-y.d);if(!candidates.length)return false;
      a.tx=candidates[0].x;a.ty=candidates[0].y;return true;
    }
    _routinePose(a){
      const elapsed=Math.max(0,this.clock-finite(a.taskStarted,this.clock)),duration=Math.max(.01,a.taskUntil-finite(a.taskStarted,this.clock));
      const work=['tend','maintain','repair','observe','illuminate','guard','inspect','forage','offer'].includes(a.task);
      if(a.task==='travel'){a.routineStage='approach';a.stageElapsed=elapsed;a.stageDuration=duration;}
      else if(work){const prepare=Math.min(.45,duration*.2),settle=Math.min(.5,duration*.22);
        if(elapsed<prepare){a.routineStage='prepare';a.stageElapsed=elapsed;a.stageDuration=prepare;}
        else if(elapsed<duration-settle){a.routineStage='work';a.stageElapsed=elapsed-prepare;a.stageDuration=Math.max(.01,duration-prepare-settle);}
        else{a.routineStage='settle';a.stageElapsed=Math.max(0,elapsed-duration+settle);a.stageDuration=settle;}
      }else{a.routineStage=a.task==='sleep'?'rest':a.task;a.stageElapsed=elapsed;a.stageDuration=duration;}
    }
    noticeDiscovery(objective,x,y,kind){
      if(!id(objective)||!Number.isFinite(x)||!Number.isFinite(y)||!['seed','listen','greet','chime','rest'].includes(kind))return false;
      let count=0;
      for(const a of this.residents){if(count>=2)break;if(a.hidden||a.partner||Math.hypot(a.x-x,a.y-y)>96)continue;
        a.lookX=x;a.lookY=y;a.reactUntil=this.clock+2.1;
        this._setTask(a,'watch',2.1,kind==='rest'?'sleep':kind==='listen'?'scan':kind==='chime'?'nod':kind==='seed'?'look':'wave');count++;
      }
      // Local responses leave actor identity and carried ownership untouched.
      for(const n of this.nodes)if(Math.hypot(n.x-x,n.y-y)<56){n.signal=1;this._emit(n);break;}
      this._event('discovery',{objective,kind,residents:count});return true;
    }
    _beginSocial(a){
      if(this.interactions.length>=LIMITS.interactions||a.socialCooldown>this.clock||a.partner||a.reactUntil>this.clock)return false;
      let probes=0;
      for(const b of this.residents){if(++probes>LIMITS.localResidents)break;if(a===b||b.hidden||b.partner||b.socialCooldown>this.clock||b.reactUntil>this.clock||dist2(a,b)>24**2||Math.hypot(b.vx,b.vy)>3)continue;
        const payload=a.carrying==='seed'||a.carrying==='copper'?a.carrying:'',duration=1.4+rnd(a)*.4;
        a.partner=b.id;b.partner=a.id;a.lookX=b.x;a.lookY=b.y;b.lookX=a.x;b.lookY=a.y;
        this._setTask(a,'social',duration,payload?'offer':'wave');this._setTask(b,'social',duration,payload?'receive':'nod');
        a.socialCooldown=b.socialCooldown=this.clock+10+rnd(a)*8;
        this.interactions.push({id:a.id+'>'+b.id+':'+this.tick,kind:payload==='seed'?'seed_exchange':payload==='copper'?'copper_exchange':'greeting',from:a.id,to:b.id,x:a.x,y:a.y,fromX:a.x,fromY:a.y,toX:b.x,toY:b.y,progress:0,payload,started:this.clock,duration});return true;
      }return false;
    }
    _residentThink(a){
      this.stats.decisions++;a.decision++;a.think=this.clock+.25+rnd(a)*.35;
      if(a.hidden){this._recover(a);return;}
      const p=PROFILES[a.profile],node=this.nodeById.get(a.workNode),near=node&&dist2(a,node)<24**2;
      if(a.partner||a.reactUntil>this.clock||a.taskUntil>this.clock)return;
      if(a.task==='travel'&&Math.hypot(a.tx-a.x,a.ty-a.y)>3){a.taskUntil=this.clock+.5;return;}
      // Pulses and social gestures may pause a trip. Keep its target and intent:
      // a scavenger must reach home before handing over its carried fragment.
      if(a.intent&&Math.hypot(a.tx-a.x,a.ty-a.y)>3){this._setTask(a,'travel',.5);return;}
      if(a.intent){const intent=a.intent;a.intent='';if(intent==='forage'){if(!a.carrying){a.carrying='copper';this._event('found',{resident:a.id,payload:'copper'});}this._setTask(a,'forage',2,'search');return;}if(intent==='observe'){this._setTask(a,'observe',3,'scan');return;}if(intent==='return'){if(a.carrying)this._event('delivered',{resident:a.id,payload:a.carrying});a.carrying='';this._setTask(a,'offer',1.8,'offer');return;}}
      if(a.returningHome){a.returningHome=false;this._setTask(a,'rest',p.rest+1,'rest');return;}
      if(['tend','maintain','repair','inspect'].includes(a.task)&&++a.workCycles%3===0&&Math.hypot(a.x-a.homeX,a.y-a.homeY)>6){
        if(this._target(a,a.homeX,a.homeY)){a.returningHome=true;this._setTask(a,'travel',.7,a.carrying?'carry':'');return;}
      }
      const player=this._context.player;
      if(player&&a.cooldown<=this.clock&&dist2(a,player)<40**2&&!this.residents.some(b=>b!==a&&b.task==='greet')){a.cooldown=this.clock+14+rnd(a)*9;a.lookX=player.x;a.lookY=player.y;this._setTask(a,'greet',1.1,'wave');return;}
      if(rnd(a)<.2&&this._beginSocial(a))return;
      if(a.profile==='guardian'&&(!node||!node.active)){a.tx=a.x;a.ty=a.y;this._setTask(a,'sleep',4+rnd(a)*3,'sleep');return;}
      if(node&&!near&&a.profile!=='surveyor'&&a.profile!=='scavenger'){
        if(this._workTarget(a,node)){a.lookX=node.x;a.lookY=node.y;this._setTask(a,'travel',.7,'');return;}
        this._setTask(a,'rest',2,'look');return;
      }
      if(a.profile==='surveyor'){
        if(rnd(a)<.65&&this._wander(a)){a.intent='observe';this._setTask(a,'travel',.7);}
        else this._setTask(a,'observe',2.5,'scan');return;
      }
      if(a.profile==='scavenger'){
        if(a.carrying){this._target(a,a.homeX,a.homeY);a.intent='return';this._setTask(a,'travel',.6,'carry');}
        else{this._wander(a);a.intent='forage';this._setTask(a,'travel',.7,'search');}return;
      }
      if(a.profile==='lantern'){
        if(a.watchCooldown<=this.clock){a.watchCooldown=this.clock+9;let n=0;for(const m of this.moths){if(n>=3)break;if(dist2(m,a)<70**2){m.visitResident=a.id;m.visitUntil=this.clock+3.2;m.mode='visit';n++;}}this._setTask(a,'illuminate',3.2,'raise_lantern');}
        else if(this._wander(a,a.homeRadius*.55))this._setTask(a,'travel',.7,'carry_lantern');return;
      }
      if(node){a.lookX=node.x;a.lookY=node.y;}
      if(node&&node.active){
        if(a.profile==='gardener'){if(a.carrying==='seed'){this._event('planted',{resident:a.id,node:node.id,payload:'seed'});a.carrying='';}else if(!a.carrying&&rnd(a)<.35)a.carrying='seed';node.care=clamp(node.care+.08,0,1);this._setTask(a,'tend',2.8+rnd(a)*2,'water');}
        else this._setTask(a,p.work,2+rnd(a)*2,p.gesture);
      }else if(a.profile==='gardener')this._setTask(a,'inspect',2.2,'look');
      else if(a.profile==='mechanic')this._setTask(a,'repair',2.4,'repair');
      else this._setTask(a,'rest',p.rest,'rest');
    }
    _wildlifeThink(a){
      a.think=this.clock+.4+rnd(a)*.5;if(a.hidden){this._recover(a);return;}if(a.taskUntil>this.clock)return;
      const s=SPECIES[a.kind],home=this.nodeById.get(a.homeNode);
      if(this.weather==='drizzle'&&s.ground){this._target(a,a.homeX,a.homeY);this._setTask(a,'shelter',4+rnd(a)*3,'shelter');return;}
      if(a.kind==='cat'&&rnd(a)<.8){if(home&&home.active)this._target(a,home.x+12,home.y+8);else{a.tx=a.x;a.ty=a.y;}this._setTask(a,'rest',s.rest+rnd(a)*4,'sleep');return;}
      if(a.kind==='squirrel'&&a.carrying){this._target(a,a.homeX,a.homeY);a.carrying='';this._setTask(a,'return',2,'carry');return;}
      if(rnd(a)<.4){a.tx=a.x;a.ty=a.y;this._setTask(a,a.kind==='rabbit'?'graze':'rest',s.rest+rnd(a)*2,a.kind==='rabbit'?'nibble':'look');}
      else{if(s.ground)this._wander(a);else{const q=rnd(a)*Math.PI*2;a.tx=clamp(a.homeX+Math.cos(q)*a.homeRadius,18,622);a.ty=clamp(a.homeY+Math.sin(q)*a.homeRadius,18,286);}if(a.kind==='squirrel')a.carrying='seed';this._setTask(a,'wander',1.5+rnd(a)*2,a.kind==='squirrel'?'forage':'');}
    }
    _updateMoth(a,dt){
      a.age+=dt;a.wing=(Math.sin(a.age*28+a.phase)+1)*.5;
      const v=MOTH_VARIETIES[a.variety];let cx=a.homeX,cy=a.homeY,orbit=v.orbit,mode='orbit';
      const visiting=this.residentById.get(a.visitResident);
      if(visiting&&!visiting.hidden&&this.clock<a.visitUntil){cx=visiting.x+7;cy=visiting.y-12;orbit=7;mode='visit';}
      else{
        a.visitResident='';
        if(this.clock>=a.think){
          a.think=this.clock+1.8+rnd(a)*2;
          let candidates=this.nodes.filter(n=>n.active&&v.likes.includes(n.kind)&&((n.x-a.homeX)**2+(n.y-a.homeY)**2<(a.homeRadius+110)**2));
          const current=this.nodeById.get(a.targetNode),linked=current&&current.links.map(k=>this.nodeById.get(k)).filter(n=>n&&n.active);
          if(linked&&linked.length&&rnd(a)<.55)candidates=linked;
          if(candidates.length)a.targetNode=candidates[Math.floor(rnd(a)*candidates.length)].id;
        }
        const n=this.nodeById.get(a.targetNode);if(n){cx=n.x;cy=n.y-8;orbit=n.active?v.orbit:v.orbit*.55;mode=n.active?'relay':'dormant';}
      }
      if(a.transferUntil>this.clock){orbit+=28*(a.transferUntil-this.clock)/1.25;mode='disperse';}
      const angle=a.age*v.speed+a.phase,tx=clamp(cx+Math.cos(angle)*orbit,8,632),ty=clamp(cy+Math.sin(angle*1.31)*orbit*.48+Math.sin(angle*2.3)*3,8,296),ox=a.x,oy=a.y;
      a.x=approach(a.x,tx,dt,mode==='disperse'?3:1.8);a.y=approach(a.y,ty,dt,1.8);a.vx=(a.x-ox)/dt;a.vy=(a.y-oy)/dt;a.mode=mode;
    }
    _companions(dt){
      const followers=list(this._context.followers,LIMITS.companions),old=new Map(this.companionActivities.map(x=>[x.id,x])),player=this._context.player;
      this.companionActivities=[];
      for(let i=0;i<followers.length;i++){const f=followers[i];if(!f||!Number.isFinite(f.x)||!Number.isFinite(f.y))continue;
        const key=id(f.id)||id(f.variant)||String(i),a=old.get(key)||{id:key,phase:hash(key)%6283/1000,until:0};a.x=f.x;a.y=f.y;a.gesture='';a.node='';a.state='follow';
        const distance=player?Math.hypot(player.x-f.x,player.y-f.y):0;
        if(distance>90||Math.hypot(f.vx||0,f.vy||0)>8)a.state='catch_up';
        else if(player&&Math.hypot(player.vx||0,player.vy||0)<6){
          let nearest=null,best=36**2;for(const n of this.nodes){const d=dist2(n,f);if(d<best){best=d;nearest=n;}}
          if(nearest){a.state=nearest.active?'help':'inspect';a.node=nearest.id;a.gesture=nearest.active?'repair':'look';a.until=this.clock+.5;}
        }
        a.phase+=dt;this.companionActivities.push(a);
      }
      let target=0,focus=null;
      if(player&&!player.gather&&Math.hypot(player.vx||0,player.vy||0)<5&&this.clock-this.pulseAt>1.6){let best=64**2;for(const n of this.nodes){const d=dist2(n,player);if(n.active&&d<best){best=d;focus=n;}}if(focus)target=1;}
      this.flockInfluence=approach(this.flockInfluence,target,dt,3);if(focus)this.flockFocus=focus;
    }
    flockOffset(moth){
      const p=this._context.player,n=this.flockFocus;if(!p||!n||p.gather||!Number.isFinite(p.x)||!Number.isFinite(p.y))return [0,0];
      const dx=n.x-p.x,dy=n.y-p.y,d=Math.hypot(dx,dy);if(!d)return [0,0];const phase=hash(moth&&moth.id||'moth')*.0001,amplitude=Math.min(14,d*.22)*this.flockInfluence*(.85+.15*Math.sin(this.clock*.7+phase));return [dx/d*amplitude,dy/d*amplitude];
    }
    update(dt,context={}){
      if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,.1);this.clock+=dt;this.tick++;this.stats.updates++;
      this._context=context&&typeof context==='object'?context:{};
      const p=this._context.player;if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))this._context={...this._context,player:null};
      this.observer-=dt;if(this.observer<=0){this.observer+=.25;this._observe();}
      for(const n of this.nodes){n.activation=approach(n.activation,n.active?1:0,dt,1.7);n.signal=Math.max(0,n.signal-dt*.6);n.activity=approach(n.activity,n.active?1:0,dt,.7);n.bloom=approach(n.bloom,n.active?1:0,dt,.4);n.phase+=dt*(.15+n.activation*.7);n.care=Math.max(0,n.care-dt*.01);}
      const completed=[];
      for(let i=this.signals.length-1;i>=0;i--){const s=this.signals[i];s.progress=Math.min(1,s.progress+dt/s.duration);s.x=s.fromX+(s.toX-s.fromX)*s.progress;s.y=s.fromY+(s.toY-s.fromY)*s.progress;if(s.progress>=1){this.signals.splice(i,1);const n=this.nodeById.get(s.to);if(n){n.signal=1;if(n.active)completed.push([n,s.visited]);}}}
      for(const [n,v]of completed)this._emit(n,v);
      for(const a of this.residents){if(this.clock>=a.think)this._residentThink(a);if(!a.hidden){if(a.task==='travel')this._move(a,dt);else{a.vx=approach(a.vx,0,dt,12);a.vy=approach(a.vy,0,dt,12);}a.phase+=dt;this._routinePose(a);}}
      for(let i=this.interactions.length-1;i>=0;i--){const e=this.interactions[i],a=this.residentById.get(e.from),b=this.residentById.get(e.to);e.progress=clamp((this.clock-e.started)/e.duration,0,1);
        const valid=a&&b&&!a.hidden&&!b.hidden&&a.task==='social'&&b.task==='social'&&a.reactUntil<=this.clock&&b.reactUntil<=this.clock&&dist2(a,b)<30**2;
        if(a&&b){e.fromX=a.x;e.fromY=a.y;e.toX=b.x;e.toY=b.y;e.x=a.x+(b.x-a.x)*e.progress;e.y=a.y+(b.y-a.y)*e.progress;}
        if(!valid||e.progress>=1){if(valid&&e.payload&&a.carrying===e.payload&&!b.carrying){a.carrying='';b.carrying=e.payload;this._event('exchange',{from:a.id,to:b.id,payload:e.payload});}if(a)a.partner='';if(b)b.partner='';this.interactions.splice(i,1);}
      }
      for(const a of this.wildlife){if(this.clock>=a.think)this._wildlifeThink(a);if(!a.hidden){const s=SPECIES[a.kind];this._move(a,dt,s.ground);a.phase+=dt;a.hop=a.kind==='rabbit'?Math.max(0,Math.sin(a.gait*2))*Math.min(3,Math.hypot(a.vx,a.vy)*.2):a.kind==='squirrel'?Math.sin(a.gait)*1.1:!s.ground?Math.sin(a.phase*2)*3:0;}}
      for(const a of this.moths)this._updateMoth(a,dt);
      this._companions(dt);
      return this;
    }
    _remember(){
      if(!this.roomKey)return;
      const records=this.residents.map(a=>({id:a.id,profile:a.profile,workNode:a.workNode,spawnX:a.spawnX,spawnY:a.spawnY,x:a.x,y:a.y,tx:a.tx,ty:a.ty,rng:a.rng>>>0,decision:a.decision,task:TRANSIENT.has(a.task)?'rest':a.task,intent:a.intent,remaining:TRANSIENT.has(a.task)?0:clamp(a.taskUntil-this.clock,0,30),gesture:TRANSIENT.has(a.task)?'':a.gesture,carrying:a.carrying}));
      this.memory.delete(this.roomKey);this.memory.set(this.roomKey,{residents:records});while(this.memory.size>LIMITS.rooms)this.memory.delete(this.memory.keys().next().value);
    }
    serialize(){this._remember();return {schema:MEMORY_SCHEMA,rooms:Object.fromEntries([...this.memory].map(([key,value])=>[key,{residents:value.residents.map(x=>({...x}))}]))};}
    restore(value){
      if(!value||value.schema!==MEMORY_SCHEMA||!value.rooms||typeof value.rooms!=='object'||Array.isArray(value.rooms))return false;
      this.memory.clear();for(const key of Object.keys(value.rooms).slice(-LIMITS.rooms)){
        if(!id(key))continue;const room=value.rooms[key],records=[],seen=new Set();
        for(const r of list(room&&room.residents,LIMITS.residents)){
          if(!r||!id(r.id)||seen.has(r.id)||!own(PROFILES,r.profile)||!Number.isFinite(r.x)||!Number.isFinite(r.y)||r.x<18||r.x>622||r.y<18||r.y>286||!Number.isFinite(r.spawnX)||!Number.isFinite(r.spawnY))continue;
          seen.add(r.id);const task=ACTIVE_TASKS.has(r.task)&&!TRANSIENT.has(r.task)?r.task:'rest';records.push({id:r.id,profile:r.profile,workNode:id(r.workNode),spawnX:clamp(r.spawnX,18,622),spawnY:clamp(r.spawnY,18,286),x:r.x,y:r.y,tx:clamp(finite(r.tx,r.x),18,622),ty:clamp(finite(r.ty,r.y),18,286),rng:finite(r.rng,hash(r.id))>>>0,decision:clamp(Math.floor(finite(r.decision)),0,1e9),task,intent:['observe','forage','return'].includes(r.intent)?r.intent:'',remaining:task==='rest'?0:clamp(finite(r.remaining),0,30),gesture:label(r.gesture,''),carrying:['seed','copper'].includes(r.carrying)?r.carrying:''});
        }this.memory.set(key,{residents:records});
      }return true;
    }
    snapshot(){return {room:this.roomKey,clock:this.clock,weather:this.weather,worldLight:this.worldLight,nodes:this.nodes.map(x=>({...x,links:x.links.slice()})),residents:this.residents.map(x=>({...x})),wildlife:this.wildlife.map(x=>({...x})),moths:this.moths.map(x=>({...x})),signals:this.signals.map(x=>({...x,visited:x.visited.slice()})),interactions:this.interactions.map(x=>({...x})),companionActivities:this.companionActivities.map(x=>({...x})),events:this.events.map(x=>({...x})),diagnostics:this.diagnostics.slice(),stats:{...this.stats}};}
  }
  return Object.freeze({SCHEMA,MEMORY_SCHEMA,System,LIMITS,NODE_KINDS,INITIAL_STATES,PROFILE_NAMES,HABITAT_KINDS,PROFILES,SPECIES,MOTH_VARIETIES});
});
