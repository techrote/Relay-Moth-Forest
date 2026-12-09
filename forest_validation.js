'use strict';
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;root.RelayForestValidation=api})(typeof globalThis!=='undefined'?globalThis:window,function(){
  const SCHEMA='relay-moth-environment/v1';
  const encounters=typeof RelayForestEncounters!=='undefined'?RelayForestEncounters:(typeof require==='function'?require('./forest_encounters.js'):null);
  const kinds=['nursery','relay','pump','observatory','automaton','sluice','heart','plant','lamp'];
  const profiles=['gardener','mechanic','surveyor','lantern','guardian','scavenger'];
  const habitats=['moth','firefly','rabbit','squirrel','cat','gnome','pixie','mushroom_pixie'];
  const varieties=['amber','leaf','ripple','signal'];
  const tile=t=>Array.isArray(t)&&t.length===2&&Number.isInteger(t[0])&&Number.isInteger(t[1])&&t[0]>=1&&t[0]<=38&&t[1]>=1&&t[1]<=17;
  function validate(maps,story,meta={}){
    const out=[],all=new Map(),specs=Array.isArray(story?.rooms)?story.rooms:[],roles=meta.roles||{},regions=meta.regions||{};
    const emit=(code,roomKey,message,ref=null)=>out.push({severity:'error',code,roomKey:roomKey??null,message,ref});
    for(const sp of specs)for(const obj of Array.isArray(sp.objects)?sp.objects:[]){
      const id=obj?.object_id;if(typeof id!=='string'||!id||all.has(id))emit('FOREST_OBJECTIVE_ID',sp.key,'Story objective IDs must be nonempty and unique.',{type:'objective',id});else all.set(id,{obj,room:sp.key});
      if(obj?.interaction!=null&&!['visit','pulse'].includes(obj.interaction))emit('FOREST_INTERACTION',sp.key,'Interaction must be visit or pulse.',{type:'objective',id});
      if(obj?.optional!=null&&typeof obj.optional!=='boolean')emit('FOREST_OPTIONAL',sp.key,'Optional flag must be boolean.',{type:'objective',id});
      if(obj?.discovery_response!=null&&(!obj.optional||!['seed','listen','greet','chime','rest'].includes(obj.discovery_response)))emit('FOREST_DISCOVERY_RESPONSE',sp.key,'Discovery responses must use a supported local gesture on an optional encounter.',{type:'objective',id});
      if(obj?.encounter){const rawNodes=maps?.rooms?.[sp.key]?.environment?.nodes,nodes=new Set((Array.isArray(rawNodes)?rawNodes:[]).map(n=>n?.id));for(const message of encounters?.errors(obj.encounter,nodes,obj)||['Encounter validator unavailable.'])emit('FOREST_ENCOUNTER',sp.key,message,{type:'objective',id});}
      if(obj?.requires!=null&&!Array.isArray(obj.requires))emit('FOREST_PREREQUISITES',sp.key,'Prerequisites must be an explicit list.',{type:'objective',id});
    }
    for(const [id,{obj,room}] of all)for(const dep of Array.isArray(obj.requires)?obj.requires:[]){
      if(typeof dep!=='string'||!all.has(dep))emit('FOREST_UNKNOWN_PREREQUISITE',room,`Unknown prerequisite ${String(dep)}.`,{type:'objective',id});
      else if(!obj.optional&&all.get(dep).obj.optional)emit('FOREST_OPTIONAL_GATE',room,'A required restoration cannot depend on an optional discovery.',{type:'objective',id});
    }
    const visiting=new Set(),visited=new Set();
    function visit(id){if(visiting.has(id)){emit('FOREST_PREREQUISITE_CYCLE',all.get(id)?.room,'Restoration prerequisites contain a cycle.',{type:'objective',id});return}if(visited.has(id)||!all.has(id))return;visiting.add(id);for(const dep of Array.isArray(all.get(id).obj.requires)?all.get(id).obj.requires:[])if(typeof dep==='string')visit(dep);visiting.delete(id);visited.add(id)}
    for(const id of all.keys())visit(id);
    if(story?.campaign){if(story.campaign.schema!=='relay-moth-campaign/v1')emit('FOREST_CAMPAIGN_SCHEMA',null,'Unknown campaign schema.');if(!all.has(story.campaign.completion_object))emit('FOREST_ENDING',null,'Campaign ending must refer to a story objective.')}
    const sequence=story?.campaign?.ending?.sequence;if(sequence!=null&&(!Array.isArray(sequence)||sequence.length<2||sequence.length>6||sequence.some(s=>typeof s!=='string'||!s.trim()||s.length>180)))emit('FOREST_CONCLUSION_SEQUENCE',null,'Conclusion needs two to six concise stages.');
    const persistent=new Map();
    for(const [roomKey,room] of Object.entries(maps?.rooms||{})){
      const env=room?.environment;if(env==null)continue;
      if(!env||typeof env!=='object'||Array.isArray(env)||env.schema!==SCHEMA){emit('FOREST_SCHEMA',roomKey,'Environment must use '+SCHEMA+'.');continue}
      const lists={};for(const [type,field,cap] of [['machine','nodes',24],['resident','residents',24],['habitat','habitats',12]]){
        const value=env[field];if(!Array.isArray(value)){emit('FOREST_ARRAY',roomKey,`${field} must be an array.`);lists[field]=[];continue}lists[field]=value;
        if(value.length>cap)emit('FOREST_CAPACITY',roomKey,`${field} exceeds its ${cap} item budget.`);
        for(const d of value){
          const ref={type,id:d?.id,tile:d?.tile};
          if(!d||typeof d!=='object'||Array.isArray(d)){emit('FOREST_ITEM',roomKey,'An environment item must be an object.',ref);continue}
          if(typeof d.id!=='string'||!d.id||d.id.length>96)emit('FOREST_ID',roomKey,'Persistent IDs must contain 1–96 characters.',ref);
          else if(persistent.has(d.id))emit('FOREST_DUPLICATE_ID',roomKey,`Persistent forest ID ${d.id} is already used in ${persistent.get(d.id)}.`,ref);else persistent.set(d.id,roomKey);
          if(!tile(d.tile))emit('FOREST_TILE',roomKey,'Forest homes must be interior map tiles (1–38, 1–17).',ref);
        }
      }
      const nodes=new Set(lists.nodes.filter(n=>n&&typeof n.id==='string').map(n=>n.id));
      const number=(d,key,min,max,type)=>{if(d[key]!=null&&(!Number.isFinite(d[key])||d[key]<min||d[key]>max))emit('FOREST_NUMBER',roomKey,`${key} must be a finite number from ${min} to ${max}.`,{type,id:d.id})};
      for(const n of lists.nodes){if(!n||typeof n!=='object')continue;const ref={type:'machine',id:n.id};
        if(!kinds.includes(n.kind))emit('FOREST_NODE_KIND',roomKey,'Unknown machinery kind.',ref);
        if(n.objective&&(typeof n.objective!=='string'||all.get(n.objective)?.room!==roomKey))emit('FOREST_OBJECTIVE_BINDING',roomKey,'Machine restoration must refer to an objective in the same room.',ref);
        if(n.initial_state!=null&&!['dormant','restored'].includes(n.initial_state))emit('FOREST_INITIAL_STATE',roomKey,'Initial state must be dormant or restored.',ref);
        if(n.links!=null&&(!Array.isArray(n.links)||n.links.length>4||n.links.some(id=>!nodes.has(id)||id===n.id)))emit('FOREST_LINK',roomKey,'Relay links must be at most four other local node IDs.',ref);
        if(n.sprite&&(!(typeof n.sprite==='string')||!Object.prototype.hasOwnProperty.call(regions,n.sprite)))emit('FOREST_SPRITE',roomKey,'Machine appearance is not in the active atlas.',ref);
        number(n,'scale',.25,4,'machine');number(n,'radius',8,128,'machine');
      }
      for(const r of lists.residents){if(!r||typeof r!=='object')continue;const ref={type:'resident',id:r.id};
        if(!profiles.includes(r.profile))emit('FOREST_PROFILE',roomKey,'Unknown resident behavior profile.',ref);
        if(r.variant&&Object.keys(roles.robot_variants||{}).length&&!Object.prototype.hasOwnProperty.call(roles.robot_variants,r.variant))emit('FOREST_ROBOT_VARIANT',roomKey,'Unknown robot appearance.',ref);
        if(r.work_node&&!nodes.has(r.work_node))emit('FOREST_WORK_NODE',roomKey,'Resident work node is not in this room.',ref);
        number(r,'home_radius',8,112,'resident');
      }
      let mothCount=0,wildCount=0;
      for(const h of lists.habitats){if(!h||typeof h!=='object')continue;const ref={type:'habitat',id:h.id};
        if(!habitats.includes(h.kind))emit('FOREST_HABITAT_KIND',roomKey,'Unknown habitat species.',ref);
        if(h.node&&!nodes.has(h.node))emit('FOREST_HABITAT_NODE',roomKey,'Habitat node is not in this room.',ref);
        if(h.variety!=null&&!varieties.includes(h.variety))emit('FOREST_MOTH_VARIETY',roomKey,'Unknown moth variety.',ref);
        if(h.count!=null&&(!Number.isInteger(h.count)||h.count<0||h.count>12))emit('FOREST_HABITAT_COUNT',roomKey,'Habitat count must be an integer from 0 to 12.',ref);
        const count=Number.isInteger(h.count)?h.count:3;if(['moth','firefly'].includes(h.kind))mothCount+=count;else wildCount+=count;
        number(h,'radius',8,128,'habitat');number(h,'seed',0,4294967295,'habitat');
      }
      if(mothCount>48||wildCount>24)emit('FOREST_ACTOR_BUDGET',roomKey,'Habitats exceed the 48 flying / 24 wildlife actor room budgets.');
    }
    return out;
  }
  return Object.freeze({SCHEMA,validate});
});
