'use strict';
// Living Forest uses existing editor transactions, room histories, identities
// and persistence. Environment placements remain in relay_moth_maps.json.
(function(root){
  const types=Object.freeze({machine:'nodes',resident:'residents',habitat:'habitats'});
  const policies=Object.freeze(Object.fromEntries(Object.keys(types).map((type,i)=>[type,{layer:'gameplay',hitPriority:45+i,select:true,move:true,remove:true,copy:true,property:true,visibility:false}])));
  const api={types,policies};root.RelayForestEditor=api;
  const Editor=root.WysiwygEditor;if(!Editor)return;
  const p=Editor.prototype,base={},wrap=(name,fn)=>{base[name]=p[name];p[name]=fn};
  const isForest=type=>Object.prototype.hasOwnProperty.call(types,type);
  const list=(editor,type)=>editor.rawRoom()?.environment?.[types[type]]||[];
  const data=(editor,ref)=>list(editor,ref.type).find(x=>String(x.id)===String(ref.id))||null;
  const ensure=editor=>{const r=editor.rawRoom();if(!r.environment)r.environment={schema:'relay-moth-environment/v1',nodes:[],residents:[],habitats:[]};for(const field of Object.values(types))if(!Array.isArray(r.environment[field]))r.environment[field]=[];return r.environment};
  const invalidate=()=>root.RelayEditorInvalidation.PRESENTATION|root.RelayEditorInvalidation.ROOM_DATA;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),clone=x=>JSON.parse(JSON.stringify(x));
  const nodeKinds=()=>root.RelayForestLife?.NODE_KINDS||['nursery','relay','pump','observatory','automaton','sluice','heart','plant','lamp'];
  const profiles=()=>root.RelayForestLife?.PROFILE_NAMES||Object.keys(root.RelayForestLife?.PROFILES||{gardener:1,mechanic:1,surveyor:1,lantern:1,guardian:1,scavenger:1});
  const habitats=()=>root.RelayForestLife?.HABITAT_KINDS||['moth','firefly','rabbit','squirrel','cat','gnome','pixie','mushroom_pixie'];
  const pretty=s=>String(s).replaceAll('_',' ').replace(/\b\w/g,x=>x.toUpperCase());
  const sprite=(editor,type,d)=>type==='machine'?(d.sprite||editor.game.art.roles.forest_environment?.[d.kind]):type==='resident'?editor.game.art.roles.robot_variants?.[d.variant||'cream']?.idle:d.kind==='moth'?(editor.game.art.roles.moths||[])[0]:editor.game.art.roles.creatures?.[d.kind]?.idle;
  const idFor=(editor,type,prefix)=>editor.nextPersistentId(type,prefix||`forest_${type}`);
  const capacity=type=>root.RelayForestLife?.LIMITS?.[types[type]]??({machine:24,resident:24,habitat:12}[type]);
  const placement=(editor,type,d,tile)=>{
    const x=tile[0]*16+8,y=tile[1]*16+8,name=sprite(editor,type,d);
    if(type==='machine'){const scale=clamp(Number(d.scale)||1,.25,4);return{name,x,y:y+10*scale,scale,bottom:true}}
    if(type==='resident')return{name,x,y:y+8,scale:.69,bottom:true};
    const flying=d.kind==='moth'||d.kind==='firefly';return{name,x,y:y+(flying?0:5),scale:flying?.16:['pixie','mushroom_pixie'].includes(d.kind)?1.30:1.42,bottom:!flying};
  };
  p.drawForestGhost=function(ctx,type,d,tile,alpha=.56){const q=placement(this,type,d,tile);if(q.name&&this.game.art.regions[q.name])this.game.art.draw(ctx,q.name,q.x,q.y,null,null,{anchor:q.bottom?'bottom':'center',scale:q.scale,alpha});else{ctx.save();ctx.fillStyle=`rgba(210,244,161,${alpha})`;ctx.beginPath();ctx.arc(q.x,q.y,2.5,0,Math.PI*2);ctx.fill();ctx.restore()}};
  wrap('entries',function(){
    const old=base.entries.call(this);if(this.category==='decor')for(const name of this.game.art.roles.forest_decor||[])old.push({kind:'decor',label:pretty(name.replace(/^forest_/,'')),sprite:name});if(this.category!=='forest')return old;
    const out=[];for(const kind of nodeKinds())out.push({kind:'machine',nodeKind:kind,label:pretty(kind),sprite:sprite(this,'machine',{kind}),swatch:'#bd9e67'});
    for(const profile of profiles())out.push({kind:'resident',profile,variant:'cream',label:pretty(profile)+' resident',sprite:sprite(this,'resident',{}),swatch:'#a6d4b1'});
    for(const kind of habitats())out.push({kind:'habitat',habitatKind:kind,label:pretty(kind)+' habitat',sprite:sprite(this,'habitat',{kind}),swatch:'#b0b4e1'});return out;
  });
  wrap('paintAt',function(point){
    const c=this.choice;if(!isForest(c?.kind))return base.paintAt.call(this,point);
    const raw=this.tileAt(point),tile=[clamp(raw[0],1,38),clamp(raw[1],1,17)],visit=`${c.kind}:${tile.join(',')}`;if(this.paintVisited.has(visit))return;
    this.paintVisited.add(visit);const env=ensure(this),arr=env[types[c.kind]],cap=capacity(c.kind);if(arr.length>=cap){this.game.toast(`${pretty(c.kind)} limit reached (${cap}).`,1.8);return}
    const d={id:idFor(this,c.kind),tile};if(c.kind==='machine')Object.assign(d,{kind:c.nodeKind,objective:'',initial_state:'restored',links:[],radius:72});
    if(c.kind==='resident')Object.assign(d,{profile:c.profile,variant:c.variant||'cream',name:pretty(c.profile),home_radius:64,work_node:''});
    if(c.kind==='habitat')Object.assign(d,{kind:c.habitatKind,count:3,seed:arr.length*7919+17,node:''});arr.push(d);this.queueInvalidation(invalidate());
  });
  for(const name of ['invalidationForType','invalidationForChoice','invalidationForInspector'])wrap(name,function(value,...args){const type=name==='invalidationForType'?value:name==='invalidationForChoice'?value?.kind:value?.type;return isForest(type)?invalidate():base[name].call(this,value,...args)});
  wrap('applyInvalidation',function(mask,...args){const result=base.applyInvalidation.call(this,mask,...args);if(mask&(root.RelayEditorInvalidation.ROOM_DATA|root.RelayEditorInvalidation.OBJECTS|root.RelayEditorInvalidation.TERRAIN))this.game.refreshForest?.();return result});
  wrap('collectItems',function(){
    const items=base.collectItems.call(this);
    for(const type of Object.keys(types))for(const [i,d] of list(this,type).entries()){
      if(!Array.isArray(d.tile))continue;const [x,y]=this.game.room.center(d.tile),q=placement(this,type,d,d.tile),bbox=this.spriteBBox(q.name,q.x,q.y,q.bottom,q.scale);
      const composite=type==='machine'&&root.RelayForestPresentation?.nodeBounds?.(this.game,d);
      if(composite){bbox.x0=Math.min(bbox.x0,composite.x0);bbox.x1=Math.max(bbox.x1,composite.x1);bbox.y0=Math.min(bbox.y0,composite.y0);bbox.y1=Math.max(bbox.y1,composite.y1)}
      bbox.x0=Math.min(bbox.x0,x-8);bbox.x1=Math.max(bbox.x1,x+8);bbox.y0=Math.min(bbox.y0,y-8);bbox.y1=Math.max(bbox.y1,y+8);
      items.push(root.RelayEditorPolicy.describe({type,id:String(d.id||`${type}:${i}`),index:i,obj:d,tile:[...d.tile],bbox}));
    }return items;
  });
  wrap('inspectorData',function(ref){return isForest(ref?.type)?data(this,ref):base.inspectorData.call(this,ref)});
  wrap('removeRef',function(ref){
    if(!isForest(ref?.type))return base.removeRef.call(this,ref);const env=ensure(this),arr=env[types[ref.type]],i=arr.findIndex(d=>String(d.id)===String(ref.id));if(i<0)return;const removed=arr.splice(i,1)[0];
    // Moves temporarily remove/reinsert; only deletion retires relationships.
    if(ref.type==='machine'&&!this._forestMoving){const id=String(removed.id);for(const n of env.nodes)if(Array.isArray(n.links))n.links=n.links.filter(link=>String(link)!==id);for(const r of env.residents)if(String(r.work_node)===id)r.work_node='';for(const h of env.habitats)if(String(h.node)===id)h.node=''}
  });
  wrap('applyMove',function(...args){const previous=this._forestMoving;this._forestMoving=true;try{return base.applyMove.apply(this,args)}finally{this._forestMoving=previous}});
  wrap('captureSelectionState',function(){const old=base.captureSelectionState.call(this);return this.selection.map(ref=>isForest(ref.type)?{ref,kind:'tile',tx:ref.tile[0],ty:ref.tile[1]}:old.find(x=>this.sameRef(x.ref,ref))).filter(Boolean)});
  wrap('movementPlan',function(point){const plan=base.movementPlan.call(this,point),forest=plan.filter(m=>isForest(m.state.ref.type));if(!forest.length)return plan;const first=forest[0],dx=clamp(first.tdx,Math.max(...forest.map(m=>1-m.state.tx)),Math.min(...forest.map(m=>38-m.state.tx))),dy=clamp(first.tdy,Math.max(...forest.map(m=>1-m.state.ty)),Math.min(...forest.map(m=>17-m.state.ty)));return plan.map(m=>m.kind==='tile'?{...m,tx:m.state.tx+dx,ty:m.state.ty+dy,tdx:dx,tdy:dy,dx:dx*16,dy:dy*16}:m)});
  wrap('copySelectionData',function(refs){return refs.flatMap(ref=>{if(!isForest(ref.type))return base.copySelectionData.call(this,[ref]);const d=data(this,ref);return d?[{type:ref.type,kind:'tile',data:clone(d),tx:d.tile[0],ty:d.tile[1]}]:[]})});
  wrap('pasteClipboard',function(){
    const incoming={machine:0,resident:0,habitat:0};for(const c of this.clipboard?.items||[])if(isForest(c.type))incoming[c.type]++;
    for(const type of Object.keys(types))if(incoming[type]&&list(this,type).length+incoming[type]>capacity(type)){this.game.toast(`Paste refused · ${type} limit (${capacity(type)}) would be exceeded; no items pasted.`,2.4);return false}
    const remap=new Map(),used=root.RelayEditorIdentity.usedIds(this.game.maps);for(const c of this.clipboard?.items||[])if(isForest(c.type)&&c.data?.id){let n=1,id;do{id=`forest_${c.type}_${n++}`}while(used.has(id));used.add(id);remap.set(c.data.id,id)}
    this._forestPasteRemap=remap;const hover=this.hover,forest=(this.clipboard?.items||[]).filter(c=>isForest(c.type));
    if(forest.length){const anchor=this.clipboard.anchor,dx=clamp(Math.round((hover.x-anchor.x)/16),Math.max(...forest.map(c=>1-c.tx)),Math.min(...forest.map(c=>38-c.tx))),dy=clamp(Math.round((hover.y-anchor.y)/16),Math.max(...forest.map(c=>1-c.ty)),Math.min(...forest.map(c=>17-c.ty)));this.hover={x:anchor.x+dx*16,y:anchor.y+dy*16}}
    try{return base.pasteClipboard.call(this)}finally{this._forestPasteRemap=null;this.hover=hover}
  });
  wrap('pasteDataItem',function(c,dx,dy,moving=false){
    if(!isForest(c.type))return base.pasteDataItem.call(this,c,dx,dy,moving);if(!moving&&list(this,c.type).length>=capacity(c.type)){this.game.toast(`Paste refused · ${c.type} limit (${capacity(c.type)}) reached.`,1.8);return null}
    const env=ensure(this),d=clone(c.data);d.tile=[clamp(c.tx+dx,1,38),clamp(c.ty+dy,1,17)];
    if(!moving){d.id=this._forestPasteRemap?.get(c.data.id)||idFor(this,c.type);const validNodes=new Set([...env.nodes.map(n=>n.id),...(this.clipboard?.items||[]).filter(c=>c.type==='machine').map(c=>this._forestPasteRemap?.get(c.data.id)).filter(Boolean)]),mapped=id=>this._forestPasteRemap?.get(id)||id;
      if(Array.isArray(d.links))d.links=d.links.map(mapped).filter(id=>validNodes.has(id));for(const field of ['node','work_node'])if(d[field]){d[field]=mapped(d[field]);if(!validNodes.has(d[field]))d[field]=''}
      if(d.objective&&!this.game.room.spec.objects.some(o=>o.object_id===d.objective))d.objective='';
    }env[types[c.type]].push(d);return{type:c.type,id:d.id,obj:d,tile:d.tile};
  });
  wrap('inspectorModel',function(ref){
    if(!isForest(ref?.type))return base.inspectorModel.call(this,ref);const d=data(this,ref);if(!d)return{title:'FOREST OBJECT',summary:'Missing placement',fields:[],actions:[]};
    const f=(...a)=>this.inspectorField(...a),select=(key,label,value,options)=>f(key,label,'select',value,{options:options.map(x=>typeof x==='string'?{value:x,label:pretty(x)||'None'}:x)});
    const fields=[f('id','Persistent ID','text',d.id,{readOnly:true}),f('tile_x','Tile x','number',d.tile[0],{min:1,max:38,step:1,integer:true}),f('tile_y','Tile y','number',d.tile[1],{min:1,max:17,step:1,integer:true})],nodes=[{value:'',label:'None'},...list(this,'machine').map(n=>({value:n.id,label:n.id}))];
    if(ref.type==='machine')fields.push(select('kind','Machine / plant',d.kind,nodeKinds()),select('sprite','Appearance',d.sprite||'',[{value:'',label:'Default for machine / plant'},...Object.keys(this.game.art.regions||{}).sort().map(name=>({value:name,label:pretty(name)}))]),select('objective','Restored by',d.objective||'',[{value:'',label:'No story binding'},...this.game.room.spec.objects.map(o=>({value:o.object_id,label:o.label||o.object_id}))]),select('initial_state','Unbound state',d.initial_state||'dormant',['dormant','restored']),f('links','Relay links (IDs)','text',(d.links||[]).join(', ')),f('radius','Influence radius','number',d.radius??72,{min:16,max:128,step:1}),f('scale','Visual scale','number',d.scale??1,{min:.25,max:4,step:.05}));
    if(ref.type==='machine'&&d.objective){const encounter=this.game.room.spec.objects.find(o=>o.object_id===d.objective)?.encounter;if(encounter){
      fields.push(f('encounter_kind','Story interaction','text',encounter.kind,{readOnly:true}),f('encounter_node','Story source machine','text',encounter.node,{readOnly:true}),f('encounter_prompt','Story guidance','text',encounter.prompt,{readOnly:true}));
      if(encounter.options)fields.push(f('encounter_routes','Story routes','text',encounter.options.map(o=>`${o.label} → ${o.target||'local return'}`).join(' | '),{readOnly:true}));
      fields.push(f('encounter_authority','Interaction source','text','relay_moth_story.json · copy/move retains the existing story binding',{readOnly:true}));
    }}
    if(ref.type==='resident')fields.push(select('profile','Routine',d.profile,profiles()),select('variant','Robot appearance',d.variant||'cream',Object.keys(this.game.art.roles.robot_variants||{})),f('name','Name','text',d.name||''),select('work_node','Tends to',d.work_node||'',nodes),f('home_radius','Home radius','number',d.home_radius??64,{min:16,max:112,step:1}));
    if(ref.type==='habitat')fields.push(select('kind','Inhabitants',d.kind,habitats()),f('count','Count','number',d.count??3,{min:1,max:12,step:1,integer:true}),f('seed','Seed','number',d.seed??17,{min:0,max:4294967295,step:1,integer:true}),select('node','Home machine',d.node||'',nodes),select('variety','Moth variety',d.variety||'amber',['amber','leaf','ripple','signal']));
    return{title:pretty(ref.type),summary:ref.type==='machine'?(d.objective?'Restored by the selected story objective. Its interaction marker has a separate placement.':'Unbound visual state; choose a story objective to connect restoration.'):'Independent local activity; this object never blocks a path.',fields,actions:[]};
  });
  wrap('applyInspectorProperty',function(keyRef,field,raw){
    if(!isForest(keyRef?.type))return base.applyInspectorProperty.call(this,keyRef,field,raw);const ref=this.resolveInspectorRef(keyRef),d=ref&&data(this,ref);if(!d||field==='id')return false;
    const f=this.inspectorModel(ref).fields.find(x=>x.key===field);if(!f||f.readOnly)return false;let value=raw;
    if(f.type==='number'){value=Number(raw);if(!Number.isFinite(value))return false;value=clamp(f.integer?Math.round(value):value,f.min??-Infinity,f.max??Infinity)}else if(f.type==='select'){value=String(raw);if(!f.options.some(x=>x.value===value))return false}else value=String(raw).slice(0,240);
    if(field==='tile_x')d.tile=[value,d.tile[1]];else if(field==='tile_y')d.tile=[d.tile[0],value];else if(field==='links')d.links=[...new Set(value.split(',').map(x=>x.trim()).filter(Boolean))].slice(0,4);else if(field==='sprite'&&!value)delete d.sprite;else d[field]=value;
    this.queueInvalidation(invalidate(),{skipInspector:true});return true;
  });
  wrap('drawMoveGhost',function(ctx,m){if(!isForest(m.state.ref.type))return base.drawMoveGhost.call(this,ctx,m);const d=data(this,m.state.ref);if(d)this.drawForestGhost(ctx,m.state.ref.type,d,[m.tx,m.ty],.38)});
  wrap('renderOverlay',function(...args){const result=base.renderOverlay.apply(this,args),c=this.choice;if(this.overlay&&this.active&&!this.pointerDown&&this.tool==='brush'&&isForest(c?.kind)){const raw=this.tileAt(this.hover),tile=[clamp(raw[0],1,38),clamp(raw[1],1,17)],d={kind:c.nodeKind||c.habitatKind,profile:c.profile,variant:c.variant||'cream',scale:1};this.drawForestGhost(this.ctx,c.kind,d,tile)}return result});
  api.installed=true;
})(typeof globalThis!=='undefined'?globalThis:window);
