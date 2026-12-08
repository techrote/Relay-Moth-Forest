'use strict';
// Production editor/Room/model qualification; DOM pixels and GPU submission
// remain separate real-browser gates. No browser mock is called a playtest.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.resolve(__dirname,'../..'),args=process.argv.slice(2),gi=args.indexOf('--game-root'),GAME=gi>=0?path.resolve(args[gi+1]):ROOT;
require(path.join(GAME,'procedural_decor.js'));require(path.join(GAME,'editor_identity.js'));require(path.join(GAME,'forest_life.js'));
require(path.join(GAME,'editor.js'));require(path.join(ROOT,'forest_editor.js'));require(path.join(GAME,'forest_presentation.js'));
const Editor=globalThis.WysiwygEditor,Policy=globalThis.RelayEditorPolicy,Identity=globalThis.RelayEditorIdentity;
assert(globalThis.RelayForestEditor.installed);
globalThis.document={querySelector(){return null},querySelectorAll(){return[]},body:{classList:{toggle(){},remove(){},contains(){return false}}}};
const source=fs.readFileSync(path.join(GAME,'game.js'),'utf8'),a=source.indexOf('class Room{'),b=source.indexOf('// Low-cost steering helpers',a);
const ctx={Math,W:640,H:360,TILE:16,PLAY_H:304,GRID_W:40,GRID_H:19,FLOOR_TILE:4,PLAYER_COLLISION_R:2.4,WALL_COLLISION_INSET:4.1,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t};
vm.createContext(ctx);vm.runInContext(source.slice(a,b)+'\n;this.Room=Room;',ctx);globalThis.Room=ctx.Room;globalThis.PLAYER_COLLISION_R=2.4;
const atlas=JSON.parse(fs.readFileSync(path.join(GAME,'hd_remake_atlas.json'))),clone=v=>JSON.parse(JSON.stringify(v));let cases=0;
function test(name,fn){fn();cases++;console.log('  PASS '+name)}
function fixture(){
 const one={walls:[],water:[],path_cells:[],blocker_styles:{},large_trees:[],grass_clumps:[],decor_lamps:[],decor_robots:[],creature_groups:[],mini_robot_groups:[],object_fx_hidden:[],decor_exclusions:[],pattern_exclusions:[],
  editor_decor:[{editor_id:'fixture_decor',sprite:'forest_seed_lantern',x:96.5,y:100.25,scale:.8,alpha:1}],moth_pickups:[{id:'fixture_moth',tile:[3,4],variant:0,colour_index:160}],objects:{fixture_objective:[12,12]},
  environment:{schema:'relay-moth-environment/v1',nodes:[
   {id:'node_a',kind:'relay',sprite:'forest_signal_dish',tile:[8,8],objective:'fixture_objective',links:['node_b']},
   {id:'node_b',kind:'pump',tile:[11,8],objective:'',initial_state:'restored',links:['node_a']}],
   residents:[{id:'resident_a',profile:'gardener',variant:'ivy',tile:[9,9],work_node:'node_a',home_radius:60},{id:'resident_b',profile:'mechanic',variant:'orange',tile:[12,9],work_node:'node_b',home_radius:60}],
   habitats:[{id:'habitat_a',kind:'moth',tile:[8,9],count:3,node:'node_a',seed:17},{id:'habitat_b',kind:'rabbit',tile:[11,9],count:2,node:'node_b',seed:19}]}};
 const two=clone(one);two.objects={other_objective:[12,12]};two.editor_decor[0].editor_id='other_decor';two.moth_pickups[0].id='other_moth';
 for(const n of two.environment.nodes){n.id='other_'+n.id;n.links=n.links.map(id=>'other_'+id);if(n.objective)n.objective='other_objective'}
 for(const r of two.environment.residents){r.id='other_'+r.id;r.work_node='other_'+r.work_node}for(const h of two.environment.habitats){h.id='other_'+h.id;h.node='other_'+h.node}
 two.environment.nodes[0].id='forest_machine_1';two.environment.nodes[1].links=['forest_machine_1'];two.environment.residents[0].work_node=two.environment.habitats[0].node='forest_machine_1';
 const maps={schema:'relay-moth-maps/v3.99',grid:{width:40,height:19,tile:8},rooms:{room_a:one,room_b:two}},specs=[{key:'room_a',index:0,pattern:'none',objects:[{object_id:'fixture_objective',kind:'beacon',label:'A'}]},{key:'room_b',index:1,pattern:'none',objects:[{object_id:'other_objective',kind:'beacon',label:'B'}]}];
 const rooms=specs.map((s,i)=>new Room(i,s,maps)),toasts=[],draws=[],counts={forest:0,static:0};
 const game={maps,rooms,room:rooms[0],storyData:{rooms:specs},state:{room:0,isDone(){return false},roomComplete(){return false}},x:40,y:40,
  art:{roles:atlas.roles,regions:atlas.regions,worldSize(name,scale=1){const r=atlas.regions[name],s=.18*(atlas.region_meta[name]?.world_scale??1)*scale;return[r[2]*s,r[3]*s]},draw(...args){draws.push(args)}},painter:{spriteScale(_name,s=1){return s}},creatures:{units:[]},miniGuides:{units:[]},
  refreshForest(){counts.forest++},refreshEditorStatic(){counts.static++;throw Error('Forest edit requested static room rebuild')},toast(message){toasts.push(String(message))}};
 const e=Object.create(Editor.prototype);Object.assign(e,{game,active:true,activeRoomKey:'room_a',tool:'object',category:'forest',choice:{label:'Forest'},selection:[],clipboard:null,history:new Map(),transaction:null,inspectorEdit:null,overlapCycle:null,showSuppressed:false,showGrid:false,
  pointerDown:false,pointerButton:0,pointerId:null,dragMode:null,dragStart:null,dragNow:null,moveOriginal:null,paintVisited:new Set(),hover:{x:260,y:180},nextDecorId:20,status:null,overlay:{style:{}},inspector:null});
 e.renderOverlay=()=>{};e.updateStatus=()=>{};e.buildInspector=()=>{};const ref=(type,id)=>e.collectItems().find(it=>it.type===type&&it.id===id),changeRoom=index=>{e.beforeRoomChange();game.state.room=index;game.room=game.rooms[index];e.onRoomChanged()};return{e,maps,game,toasts,draws,counts,ref,changeRoom};
}
function assertUnique(maps){const report=Identity.scan(maps);assert.equal(report.crossTypeDuplicates.length,0);for(const d of Object.values(report.duplicates))assert.equal(d.length,0)}

test('machine deletion retires only local visual references, with exact atomic undo/redo',()=>{
 const {e,maps,game,counts,ref}=fixture(),before=clone(maps.rooms.room_a),other=clone(maps.rooms.room_b),storyBefore=clone(game.storyData);e.selection=[ref('machine','node_a')];e.deleteSelection();
 const after=clone(maps.rooms.room_a),env=after.environment;assert(!env.nodes.some(n=>n.id==='node_a'));assert.deepStrictEqual(env.nodes[0].links,[]);assert.equal(env.residents[0].work_node,'');assert.equal(env.habitats[0].node,'');assert.equal(env.residents[1].work_node,'node_b');assert.equal(env.habitats[1].node,'node_b');
 assert.deepStrictEqual(after.objects,before.objects);assert.deepStrictEqual(game.storyData,storyBefore);assert.deepStrictEqual(maps.rooms.room_b,other);assert.equal(e.historyFor('room_a').undo.length,1);assert(e.undoOne());assert.deepStrictEqual(maps.rooms.room_a,before);assert(e.redoOne());assert.deepStrictEqual(maps.rooms.room_a,after);assert.equal(counts.static,0);assert(counts.forest>=3);
});
test('moving a machine preserves relationships during temporary removal',()=>{
 const {e,maps,ref}=fixture(),before=clone(maps.rooms.room_a);e.selection=[ref('machine','node_a')];e.beginTransaction('move machine');e.dragStart={x:0,y:0};e.moveOriginal=e.captureSelectionState();assert(e.applyMove({x:32,y:16}));e.commitTransaction();
 const env=maps.rooms.room_a.environment,a=env.nodes.find(n=>n.id==='node_a'),b=env.nodes.find(n=>n.id==='node_b');assert.deepStrictEqual(a.tile,[10,9]);assert.deepStrictEqual(a.links,['node_b']);assert.deepStrictEqual(b.links,['node_a']);assert.equal(env.residents[0].work_node,'node_a');assert.equal(env.habitats[0].node,'node_a');assert.equal(e.selection[0].obj,a);assert(!e._forestMoving);assert(e.undoOne());assert.deepStrictEqual(maps.rooms.room_a,before);
});
for(const [type,field,cap] of [['machine','nodes',24],['resident','residents',24],['habitat','habitats',12]])test(type+' capacity refuses entire mixed paste without history or partial mutation',()=>{
 const {e,maps,toasts,ref}=fixture(),arr=maps.rooms.room_a.environment[field];while(arr.length<cap){const d=clone(arr[0]);d.id='capacity_'+type+'_'+arr.length;arr.push(d)}e.selection=[ref(type,arr[0].id),ref('decor','fixture_decor'),ref('moth','fixture_moth')];e.copySelection();const before=clone(maps),selection=e.selection.slice(),hover=e.hover;
 assert.strictEqual(e.pasteClipboard(),false);assert.deepStrictEqual(maps,before);assert.deepStrictEqual(e.selection,selection);assert.equal(e.historyFor('room_a').undo.length,0);assert.equal(e.transaction,null);assert.strictEqual(e.hover,hover);assert(toasts.at(-1).includes('no items pasted'));assert.strictEqual(e.pasteDataItem(e.clipboard.items.find(c=>c.type===type),1,1,false),null);assert.deepStrictEqual(maps,before);
});
test('mixed graph copy remaps links and homes, preserves legacy clipboard and global IDs',()=>{
 const {e,maps,ref}=fixture(),original=clone(maps.rooms.room_a.environment);e.selection=[ref('machine','node_a'),ref('machine','node_b'),ref('resident','resident_a'),ref('habitat','habitat_a'),ref('decor','fixture_decor'),ref('moth','fixture_moth')];e.copySelection();assert.equal(e.clipboard.items.length,6);e.hover={x:500,y:230};e.pasteClipboard();
 const env=maps.rooms.room_a.environment,newA=env.nodes.find(n=>n.id!=='node_a'&&n.kind==='relay'),newB=env.nodes.find(n=>n.id!=='node_b'&&n.kind==='pump');assert(newA&&newB);assert.notEqual(newA.id,'forest_machine_1');assert.deepStrictEqual(newA.links,[newB.id]);assert.deepStrictEqual(newB.links,[newA.id]);assert.equal(env.residents.at(-1).work_node,newA.id);assert.equal(env.habitats.at(-1).node,newA.id);assert.equal(newA.objective,'fixture_objective');assert.deepStrictEqual(env.nodes.slice(0,2),original.nodes);assert.equal(maps.rooms.room_a.editor_decor.length,2);assert.equal(maps.rooms.room_a.moth_pickups.length,2);assert.equal(e.selection.length,6);for(const r of e.selection)assert.strictEqual(ref(r.type,r.id)?.obj,r.obj);assertUnique(maps);assert.equal(e.historyFor('room_a').undo.length,1);
});
test('cross-room copies clear foreign story/work bindings and remap selected links',()=>{
 const {e,maps,ref,changeRoom}=fixture();e.selection=[ref('machine','node_a'),ref('machine','node_b'),ref('resident','resident_a'),ref('habitat','habitat_a')];e.copySelection();changeRoom(1);e.hover={x:300,y:180};e.pasteClipboard();const env=maps.rooms.room_b.environment,nodes=env.nodes.slice(-2);assert(nodes.every(n=>!n.objective));assert.deepStrictEqual(nodes[0].links,[nodes[1].id]);assert.deepStrictEqual(nodes[1].links,[nodes[0].id]);assert.equal(env.residents.at(-1).work_node,nodes[0].id);assert.equal(env.habitats.at(-1).node,nodes[0].id);assertUnique(maps);
 const g=fixture();g.e.selection=[g.ref('resident','resident_a'),g.ref('habitat','habitat_a')];g.e.copySelection();g.changeRoom(1);g.e.pasteClipboard();assert.equal(g.maps.rooms.room_b.environment.residents.at(-1).work_node,'');assert.equal(g.maps.rooms.room_b.environment.habitats.at(-1).node,'');
});
test('appearance override is authorable, defaults follow kind, invalid choices and ID writes refused',()=>{
 const {e,maps,ref,draws}=fixture();e.selection=[ref('machine','node_a')];const key=e.inspectorRefKey(e.selection[0]),appearance=e.inspectorModel(e.selection[0]).fields.find(f=>f.key==='sprite');assert(appearance.options.some(o=>o.value==='')&&appearance.options.some(o=>o.value==='forest_signal_dish'));assert.strictEqual(e.applyInspectorProperty(key,'sprite','missing_sprite'),false);assert.strictEqual(e.applyInspectorProperty(key,'id','changed'),false);
 e.beginInspectorEdit(key,'sprite');assert(e.applyInspectorProperty(key,'sprite',''));e.commitInspectorEdit();assert(!Object.prototype.hasOwnProperty.call(maps.rooms.room_a.environment.nodes[0],'sprite'));assert(e.undoOne());assert.equal(maps.rooms.room_a.environment.nodes[0].sprite,'forest_signal_dish');assert(e.redoOne());assert(!maps.rooms.room_a.environment.nodes[0].sprite);
 e.selection=[ref('machine','node_a')];assert(e.applyInspectorProperty(key,'kind','plant'));e.flushInvalidation();e.drawMoveGhost({}, {state:{ref:ref('machine','node_a')},tx:8,ty:8});assert.equal(draws.at(-1)[1],atlas.roles.forest_environment.plant);assert(e.applyInspectorProperty(key,'sprite','forest_signal_dish'));assert(e.applyInspectorProperty(key,'kind','observatory'));assert.equal(maps.rooms.room_a.environment.nodes[0].sprite,'forest_signal_dish');assert(e.applyInspectorProperty(key,'scale',5));assert.equal(maps.rooms.room_a.environment.nodes[0].scale,4);assert(e.applyInspectorProperty(key,'scale',.1));assert.equal(maps.rooms.room_a.environment.nodes[0].scale,.25);
});
test('room-keyed undo and interrupted inspector edit cannot contaminate another room',()=>{
 const {e,maps,ref,changeRoom}=fixture(),a0=clone(maps.rooms.room_a),b0=clone(maps.rooms.room_b);e.selection=[ref('resident','resident_a')];let key=e.inspectorRefKey(e.selection[0]);e.beginInspectorEdit(key,'name');e.applyInspectorProperty(key,'name','Thimble');e.commitInspectorEdit();const changedA=clone(maps.rooms.room_a);changeRoom(1);assert.strictEqual(e.undoOne(),false);assert.deepStrictEqual(maps.rooms.room_a,changedA);assert.deepStrictEqual(maps.rooms.room_b,b0);changeRoom(0);assert(e.undoOne());assert.deepStrictEqual(maps.rooms.room_a,a0);
 e.selection=[ref('machine','node_a')];key=e.inspectorRefKey(e.selection[0]);e.beginInspectorEdit(key,'scale');e.applyInspectorProperty(key,'scale',2.5);changeRoom(1);assert.deepStrictEqual(maps.rooms.room_a,a0);assert.deepStrictEqual(maps.rooms.room_b,b0);assert.equal(e.transaction,null);assert.equal(e.inspectorEdit,null);
});
test('paint and group move/paste keep forest placements inside the playable interior',()=>{
 const {e,maps,ref}=fixture();for(const choice of [{kind:'machine',nodeKind:'lamp'},{kind:'resident',profile:'guardian',variant:'cream'},{kind:'habitat',habitatKind:'moth'}]){e.choice=choice;e.paintVisited.clear();e.beginTransaction('boundary brush');e.paintAt({x:-500,y:800});e.paintAt({x:-500,y:800});e.commitTransaction();const field=globalThis.RelayForestEditor.types[choice.kind];assert.deepStrictEqual(maps.rooms.room_a.environment[field].at(-1).tile,[1,17])}
 e.selection=[ref('machine','node_a'),ref('machine','node_b'),ref('resident','resident_a')];e.beginTransaction('move graph');e.dragStart={x:0,y:0};e.moveOriginal=e.captureSelectionState();assert(e.movementPlan({x:10000,y:-10000}).every(m=>m.tx>=1&&m.tx<=38&&m.ty>=1&&m.ty<=17));assert(e.applyMove({x:10000,y:-10000}));e.commitTransaction();const a=maps.rooms.room_a.environment.nodes.find(n=>n.id==='node_a'),b=maps.rooms.room_a.environment.nodes.find(n=>n.id==='node_b');assert.deepStrictEqual([b.tile[0]-a.tile[0],b.tile[1]-a.tile[1]],[3,0]);e.copySelection();e.hover={x:-10000,y:10000};e.pasteClipboard();assert(e.selection.every(r=>r.tile[0]>=1&&r.tile[0]<=38&&r.tile[1]>=1&&r.tile[1]<=17));assertUnique(maps);
});
test('OBJECT scope and serialization reopen the same native living contract',()=>{
 const {e,maps,ref}=fixture(),machine=ref('machine','node_a');assert(Policy.allows(machine,'object'));assert(!Policy.allows(machine,'select'));assert(!Policy.allows(machine,'right-click'));const reopened=JSON.parse(JSON.stringify(maps)),r=new Room(0,e.game.storyData.rooms[0],reopened),life=new globalThis.RelayForestLife.System().enter(r,e.game.state,reopened.rooms.room_a);assert.deepStrictEqual(reopened.rooms.room_a.environment,maps.rooms.room_a.environment);assert.equal(life.nodes[0].id,'node_a');assert.equal(life.nodes[0].objective,'fixture_objective');assert.equal(life.residents[0].workNode,'node_a');assert.deepStrictEqual(life.diagnostics,[]);assert.equal(r.objects.fixture_objective.join(','),'12,12');
});
test('machine selection and preview contain actual presentation geometry at the same anchor/scale',()=>{
 for(const rawScale of [.1,.25,.3,1.7,3,4,5]){
  const scale=Math.max(.25,Math.min(4,rawScale)),{e,game,maps,ref,draws}=fixture();maps.rooms.room_a.environment.nodes[0].scale=rawScale;
  const machine=ref('machine','node_a'),life=new globalThis.RelayForestLife.System().enter(game.room,game.state,maps.rooms.room_a),quads=[];
  Object.assign(game,{renderer:{addHD(...a){quads.push(a)},add(){},addGround(){}},luts:{rgb(){return[.7,.8,.9]}},graphics:{forestDetail:0,forestAtmosphere:false}});globalThis.RelayForestPresentation.render(game,life,0);
  const q=quads.find(a=>a[0]==='forest_signal_dish'),near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);assert(q);near(q[1],136);near(q[2]+q[4]/2,136+10*scale);
  const size=game.art.worldSize('forest_signal_dish',scale);near(q[3],size[0]);near(q[4],size[1]);
  assert(machine.bbox.x0<=q[1]-q[3]/2+1e-9&&machine.bbox.x1>=q[1]+q[3]/2-1e-9);assert(machine.bbox.y0<=q[2]-q[4]/2+1e-9&&machine.bbox.y1>=q[2]+q[4]/2-1e-9);
  e.drawMoveGhost({}, {state:{ref:machine},tx:10,ty:9});const ghost=draws.at(-1);assert.equal(ghost[1],q[0]);near(ghost[2],168);near(ghost[3],152+10*scale);assert.equal(ghost[6].anchor,'bottom');near(ghost[6].scale,scale);
  const pump=ref('machine','node_b'),bound=globalThis.RelayForestPresentation.nodeBounds(game,pump.obj);
  assert(pump.bbox.x0<=bound.x0&&pump.bbox.x1>=bound.x1&&pump.bbox.y0<=bound.y0&&pump.bbox.y1>=bound.y1,'composite machine parts remain selectable');
 }
});
test('forest brushes preview clamped placements through production overlay without mutating maps',()=>{
 const {e,maps,draws}=fixture(),before=clone(maps),circles=[];e.ctx={clearRect(){},save(){},restore(){},beginPath(){},arc(...a){circles.push(a)},fill(){}};e.tool='brush';e.hover={x:-400,y:800};
 for(const [choice,offset,scale,anchor] of [[{kind:'machine',nodeKind:'pump'},10,1,'bottom'],[{kind:'resident',profile:'mechanic',variant:'cream'},8,.69,'bottom'],[{kind:'habitat',habitatKind:'moth'},0,.16,'center'],[{kind:'habitat',habitatKind:'rabbit'},5,1.42,'bottom']]){e.choice=choice;const count=draws.length;Editor.prototype.renderOverlay.call(e);assert.equal(draws.length,count+1);const d=draws.at(-1);assert.equal(d[2],24);assert.equal(d[3],280+offset);assert.equal(d[6].scale,scale);assert.equal(d[6].anchor,anchor)}
 e.choice={kind:'habitat',habitatKind:'firefly'};Editor.prototype.renderOverlay.call(e);assert.deepStrictEqual(circles.at(-1).slice(0,2),[24,280]);e.choice={kind:'machine',nodeKind:'pump'};e.pointerDown=true;const count=draws.length;Editor.prototype.renderOverlay.call(e);assert.equal(draws.length,count);e.pointerDown=false;e.active=false;Editor.prototype.renderOverlay.call(e);assert.equal(draws.length,count);assert.deepStrictEqual(maps,before);
});
console.log(`FOREST EDITOR REGRESSION PASS (${cases} production editor/transaction scenarios)`);
