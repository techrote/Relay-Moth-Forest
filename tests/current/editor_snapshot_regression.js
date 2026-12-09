'use strict';

// Compatibility and mutation tests for synchronous editor status snapshots.
// The legacy oracle below is the pre-optimization canonical format, retained
// deliberately: a faster status path must not change saved/dirty identities.
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const vm=require('vm');
const ROOT=path.resolve(__dirname,'../..');
const clone=v=>JSON.parse(JSON.stringify(v));
const plain=clone;
const read=name=>fs.readFileSync(path.join(ROOT,name),'utf8');
function legacyCanonical(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(legacyCanonical).join(',')+']';
  return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+legacyCanonical(value[k])).join(',')+'}';
}
function legacySnapshot(maps){
  const rooms={};
  for(const key of Object.keys(maps?.rooms||{}).sort())rooms[key]=legacyCanonical(maps.rooms[key]);
  return{project:legacyCanonical(maps),rooms};
}
function legacyDirty(maps,baseline,currentRoomKey=null){
  const now=legacySnapshot(maps),dirtyRooms=[];
  const keys=[...new Set([...Object.keys(baseline?.rooms||{}),...Object.keys(now.rooms)])].sort();
  for(const key of keys)if(now.rooms[key]!==baseline?.rooms?.[key])dirtyRooms.push(key);
  return{project:now.project!==baseline?.project,room:currentRoomKey?dirtyRooms.includes(currentRoomKey):false,dirtyRooms,fingerprint:now.project};
}

function loadEditor({validationSource=read('editor_validation.js'),editorSource=read('editor.js'),observe=true}={}){
  const buttons={'#editorSave':{textContent:'SAVE TO PROJECT'},'#editorDownload':{textContent:'DOWNLOAD JSON'}};
  const context={console,RelayEditorIdentity:require('../../editor_identity.js'),RelayForestValidation:require('../../forest_validation.js'),
    document:{querySelector:s=>buttons[s]||null,querySelectorAll:()=>[],body:{classList:{toggle(){},remove(){},contains(){return false}}}}};
  vm.createContext(context);
  vm.runInContext(validationSource,context,{filename:'editor_validation.js'});
  const Validation=context.RelayEditorValidation,counts={fingerprint:0,dirtyState:0,validate:0};
  if(observe){
    context.RelayEditorValidation={...Validation};
    for(const name of Object.keys(counts))context.RelayEditorValidation[name]=(...args)=>{counts[name]++;return Validation[name](...args)};
  }
  vm.runInContext(editorSource,context,{filename:'editor.js'});
  return{Validation,Editor:context.WysiwygEditor,context,buttons,counts};
}

function makeEditor(runtime,maps,story,atlas){
  const roomKey=story.rooms[0].key,e=Object.create(runtime.Editor.prototype),toasts=[];
  Object.assign(e,{
    game:{maps,storyData:story,room:{key:roomKey},state:{room:0},art:{roles:atlas.roles||{},regions:atlas.regions||{}},toast:m=>toasts.push(String(m))},
    active:true,activeRoomKey:roomKey,selection:[],clipboard:null,history:new Map(),transaction:null,inspectorEdit:null,
    overlapCycle:null,pointerDown:false,pointerId:null,dragMode:null,dragStart:null,dragNow:null,moveOriginal:null,
    paintVisited:new Set(),showSuppressed:false,showGrid:false,tool:'select',choice:{label:'Path'},
    status:{textContent:''},inspector:null,validationState:{textContent:'',className:'',title:''},diagnosticsPanel:null,diagnostics:null,
    validationReferenceMaps:clone(maps),savedBaseline:runtime.Validation.snapshot(maps),validationCache:null,
    pendingPersistenceOverride:null,lastSavedAt:null,overlay:{hasPointerCapture:()=>false}
  });
  // Only canvas painting is absent. Transactions, invalidation, status, dirty
  // tracking, diagnostics, persistence gates and history are production methods.
  e.renderOverlay=()=>{};
  return{e,maps,story,toasts,roomKey};
}

function run(){
  const runtime=loadEditor(),V=runtime.Validation;
  const maps0=JSON.parse(read('relay_moth_maps.json')),story0=JSON.parse(read('relay_moth_story.json')),atlas=JSON.parse(read('hd_remake_atlas.json'));
  let equivalent=0;
  function assertSnapshot(value,label){
    const expected=legacySnapshot(value),actual=V.snapshot(value);
    assert.strictEqual(V.fingerprint(value),expected.project,label+' standalone bytes');
    assert.strictEqual(actual.project,expected.project,label+' project bytes');
    assert.deepStrictEqual(Object.keys(actual.rooms),Object.keys(expected.rooms),label+' ordered room keys');
    for(const k of Object.keys(expected.rooms))assert.strictEqual(actual.rooms[k],expected.rooms[k],label+' room '+k);
    assert(Object.isFrozen(actual)&&Object.isFrozen(actual.rooms),label+' immutable snapshot');
    equivalent++;
  }
  assertSnapshot(maps0,'full seventeen-room payload');
  assertSnapshot({rooms:Object.fromEntries(story0.rooms.slice(0,9).map(s=>[s.key,maps0.rooms[s.key]]))},'original nine-room payload');
  for(const value of [null,undefined,{},[],{rooms:null},{rooms:{empty:null,number:3,text:'room',array:[1,2],absent:undefined}}])assertSnapshot(value,'malformed/minimal data');
  const holes=[];holes.length=4;holes[1]=undefined;holes[3]=null;
  assertSnapshot({rooms:{odd:{'quote"\\\n':'雪\ud800',z:undefined,a:holes,nan:NaN,inf:Infinity,negativeZero:-0}},schema:'special'},'existing non-JSON edge semantics');
  const shared={objects:{thing:[3,4]},nested:[{a:1,b:undefined}]};
  const alias={metadata:{room:shared},rooms:{z:shared,a:shared}};
  assertSnapshot(alias,'shared room and metadata references');

  // Seeded arbitrary JSON catches ordering, strings, nested arrays and nulls
  // without making the oracle depend on the optimized implementation.
  let seed=0x71f43a29;
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296};
  function value(depth){
    const pick=Math.floor(random()*(depth?7:4));
    if(pick===0)return null;if(pick===1)return random()<.5;if(pick===2)return Math.round((random()-.5)*1e5)/7;
    if(pick===3)return ['','z\n"\\','leaf 🌱','Ω','\u0000'][Math.floor(random()*5)];
    if(pick===4)return Array.from({length:Math.floor(random()*5)},()=>value(depth-1));
    const out={};for(let i=0,n=Math.floor(random()*5);i<n;i++)out[['10','2','z','a','petal'][i]+Math.floor(random()*9)]=value(depth-1);return out;
  }
  for(let i=0;i<200;i++)assertSnapshot({metadata:value(2),rooms:{z:value(3),a:value(3)}},'seeded JSON '+i);

  // A room is read once per snapshot; nothing survives into the next call.
  let reads=0;const tile=[2,3],room={get objects(){reads++;return{marker:tile}}},tracked={rooms:{one:room}};
  const baseline=V.snapshot(tracked);assert.strictEqual(reads,1,'project must reuse the already fingerprinted room');
  tile[0]=9;const changed=V.snapshot(tracked);assert.strictEqual(reads,2,'fresh snapshot must reread the same room identity');
  assert.notStrictEqual(changed.project,baseline.project);assert.notStrictEqual(changed.rooms.one,baseline.rooms.one);

  // Aliases, direct nested edits, equal replacement, addition/removal and
  // metadata-only edits must preserve exact dirty-room lists and project state.
  const mutable={version:1,rooms:{b:{objects:{marker:[2,3]}},a:{objects:{marker:[4,5]}}}};
  const saved=V.snapshot(mutable),savedPlain=plain(saved);
  const checkDirty=label=>{for(const key of [null,'a','b','removed'])assert.deepStrictEqual(plain(V.dirtyState(mutable,saved,key)),legacyDirty(mutable,savedPlain,key),label)};
  mutable.rooms.b.objects.marker[0]=7;checkDirty('in-place remote mutation');
  mutable.rooms.a=clone(mutable.rooms.a);checkDirty('equal room replacement');
  mutable.rooms.c=mutable.rooms.b;checkDirty('aliased addition');
  delete mutable.rooms.a;checkDirty('deleted room');
  mutable.version++;checkDirty('project metadata mutation');
  const metaOnly={version:2,rooms:{b:{objects:{marker:[2,3]}},a:{objects:{marker:[4,5]}}}};
  assert.deepStrictEqual(plain(V.dirtyState(metaOnly,saved,'a')).dirtyRooms,[]);
  assert.strictEqual(V.dirtyState(metaOnly,saved,'a').project,true);

  const fixture=()=>makeEditor(runtime,clone(maps0),clone(story0),atlas);
  const resetCounts=()=>{for(const k of Object.keys(runtime.counts))runtime.counts[k]=0};

  // Exercise actual updateStatus, not a reimplementation of its result. One
  // status call takes one fresh dirty snapshot and no separate fingerprint.
  {
    const {e,maps,roomKey}=fixture();resetCounts();e.updateStatus(true);
    assert.deepStrictEqual(runtime.counts,{fingerprint:0,dirtyState:1,validate:1});
    assert(e.status.textContent.includes('CLEAN'));
    e.updateStatus(true);assert.deepStrictEqual(runtime.counts,{fingerprint:0,dirtyState:2,validate:1});
    const remote=story0.rooms.at(-1).key;
    maps.rooms[remote].floor_microtile=99;e.updateStatus(true);
    assert.strictEqual(runtime.counts.validate,2,'external mutation invalidates diagnostics without editor invalidation');
    assert(e.validationCache.diagnostics.some(d=>d.code==='INVALID_FLOOR_MICROTILE'&&d.roomKey===remote));
    const state=e.currentValidation();assert.strictEqual(state.dirty.room,false);
    assert.deepStrictEqual(plain(state.dirty.dirtyRooms),[remote]);
    assert(e.validationState.title.includes(remote));
    delete maps.rooms[remote].floor_microtile;
    if(Object.prototype.hasOwnProperty.call(maps0.rooms[remote],'floor_microtile'))maps.rooms[remote].floor_microtile=maps0.rooms[remote].floor_microtile;
    e.updateStatus(true);assert.strictEqual(e.currentValidation().dirty.project,false);
    assert.strictEqual(e.roomKey(),roomKey);
  }

  // Direct diagnostics still take their own fresh fingerprint. Force paths
  // rerun semantic validation even if map bytes did not change (e.g. story edit).
  {
    const {e,maps,story}=fixture();e.currentValidation();resetCounts();
    const remote=story.rooms.at(-1).key;maps.rooms[remote].floor_microtile=2;
    assert(e.currentDiagnostics().some(d=>d.code==='INVALID_FLOOR_MICROTILE'));
    assert.deepStrictEqual(runtime.counts,{fingerprint:1,dirtyState:0,validate:1});
    maps.rooms[remote].floor_microtile=maps0.rooms[remote].floor_microtile;
    if(maps0.rooms[remote].floor_microtile===undefined)delete maps.rooms[remote].floor_microtile;
    e.currentValidation();
    story.rooms[0].objects.push({object_id:'external_story_object',kind:'lamp'});
    const before=runtime.counts.validate;
    assert(e.currentValidation(true).diagnostics.some(d=>d.code==='MISSING_OBJECTIVE_PLACEMENT'&&d.ref.id==='external_story_object'));
    assert.strictEqual(runtime.counts.validate,before+1);
    assert.strictEqual(e.preparePersistence('save'),false,'save must force validation despite equal map bytes');
    assert.strictEqual(e.preparePersistence('save'),true,'explicit signature-bound override remains supported');
    maps.rooms[remote].foliage_density=(maps.rooms[remote].foliage_density??1)+.1;
    e.updateValidationChrome();assert.strictEqual(e.pendingPersistenceOverride,null,'external edit invalidates save override');
    assert.strictEqual(e.preparePersistence('save'),false);
  }

  // Production transaction/undo/redo replaces room objects. No WeakMap state
  // may outlive a snapshot or contaminate history or another room's dirty flag.
  {
    const {e,maps,roomKey}=fixture(),original=V.fingerprint(maps),remote=story0.rooms.at(-1).key;
    e.beginTransaction('snapshot movement regression');
    maps.rooms[roomKey].foliage_density=(maps.rooms[roomKey].foliage_density??1)+.125;
    e.commitTransaction();assert(e.currentValidation().dirty.room);
    assert(e.undoOne());assert.strictEqual(V.fingerprint(maps),original);assert(!e.currentValidation().dirty.project);
    assert(e.redoOne());assert.deepStrictEqual(plain(e.currentValidation().dirty.dirtyRooms),[roomKey]);
    const previousRoom=maps.rooms[roomKey];
    e.game.room={key:remote};e.game.state.room=story0.rooms.length-1;e.syncRoomContext();
    assert.strictEqual(e.undoOne(),false,'other room has no transaction to undo');
    assert.strictEqual(maps.rooms[roomKey],previousRoom);
    assert.strictEqual(e.currentValidation().dirty.room,false);
    e.markSavedBaseline('download');assert(!e.currentValidation().dirty.project);
    maps.rooms[roomKey].foliage_density+=.01;
    assert.deepStrictEqual(plain(e.currentValidation().dirty.dirtyRooms),[roomKey]);
  }
  console.log('EDITOR SNAPSHOT REGRESSION PASS '+JSON.stringify({canonicalEquivalenceCases:equivalent,seededPayloads:200,actualStatus:true,externalMutation:true,forceSave:true,roomSafeHistory:true}));
}

module.exports={ROOT,read,clone,legacyCanonical,legacySnapshot,legacyDirty,loadEditor,makeEditor};
if(require.main===module)run();
