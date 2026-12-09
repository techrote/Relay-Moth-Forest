/* Owner timing observer: bounded memory, no simulation authority or GPU waits. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.RelayForestProfiler=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const SCHEMA='relay-moth-owner-timing/v1',RECENT_CAP=1800,RECORD_CAP=18000,EVENT_CAP=192;
  const FIELDS=['rafTimeMs','intervalMs','updateCpuMs','renderCpuMs','simulationSeconds','drawCalls','submittedVertices','uploadBytes'];
  const finite=(v,fallback=0)=>Number.isFinite(v)?v:fallback,clone=v=>JSON.parse(JSON.stringify(v));
  const clock=()=>typeof performance!=='undefined'?performance.now():Date.now();
  class Ring{
    constructor(capacity){this.capacity=capacity;this.data=new Float64Array(capacity*FIELDS.length);this.total=0;}
    push(row){const at=(this.total++%this.capacity)*FIELDS.length;for(let i=0;i<FIELDS.length;i++)this.data[at+i]=finite(row[i]);}
    rows(){const n=Math.min(this.total,this.capacity),rows=[],first=this.total-n;for(let i=0;i<n;i++){const at=((first+i)%this.capacity)*FIELDS.length;rows.push(Array.from(this.data.subarray(at,at+FIELDS.length)));}return rows;}
    clear(){this.total=0;}
  }
  function stats(values){
    const v=values.filter(Number.isFinite).sort((a,b)=>a-b),n=v.length;
    if(!n)return{count:0,min:null,median:null,p95:null,p99:null,max:null,mean:null};
    const q=p=>{const i=(n-1)*p,lo=Math.floor(i);return v[lo]+(v[Math.min(lo+1,n-1)]-v[lo])*(i-lo);};
    return{count:n,min:v[0],median:q(.5),p95:q(.95),p99:q(.99),max:v[n-1],mean:v.reduce((a,b)=>a+b,0)/n};
  }
  class Recorder{
    constructor(game,now=clock){
      this.game=game;this.now=now;this.hudVisible=false;this.recording=false;this.recent=new Ring(RECENT_CAP);this.capture=new Ring(RECORD_CAP);
      this.events=[];this.eventCount=0;this.lastRaf=null;this.frame=null;this.startedMs=null;this.stoppedMs=null;this.startedAt=null;
      this.totalSimulationSeconds=0;this.totalFrames=0;this.totalIntervalMs=0;this.recordSimulationSeconds=0;this.recordFrames=0;this.recordIntervalMs=0;
      this.hidden=typeof document!=='undefined'&&!!document.hidden;this.lastHudAt=-Infinity;this.lastIdentity='';
    }
    get active(){return this.hudVisible||this.recording;}
    syncMeter(){if(this.game.renderer)this.game.renderer.profileWorkEnabled=this.active&&!this.hidden;}
    showHud(value){const was=this.active;this.hudVisible=!!value;if(!was&&this.active||!this.active)this.lastRaf=null;this.syncMeter();this.refreshUI?.();}
    start(){
      this.capture.clear();this.events=[];this.eventCount=0;this.recordFrames=0;this.recordSimulationSeconds=0;this.recordIntervalMs=0;
      this.startedMs=this.now();this.stoppedMs=null;this.startedAt=new Date().toISOString();this.recording=true;this.lastRaf=null;this.lastIdentity='';
      this.mark('recording-start',this.scene());this.syncMeter();this.refreshUI?.();
    }
    stop(){if(this.recording){this.mark('recording-stop',this.scene());this.stoppedMs=this.now();}this.recording=false;this.syncMeter();this.refreshUI?.();}
    visibility(hidden){this.hidden=!!hidden;this.lastRaf=null;this.frame=null;this.mark(hidden?'document-hidden':'document-visible');this.syncMeter();}
    beginFrame(rafTimeMs,requestedDt){
      if(!this.active||this.hidden||!Number.isFinite(rafTimeMs)){this.frame=null;return false;}
      const interval=this.lastRaf===null?0:Math.max(0,rafTimeMs-this.lastRaf);this.lastRaf=rafTimeMs;
      this.frame={rafTimeMs,interval,requestedDt,start:this.now(),updated:null,simulated:0};return true;
    }
    // This is called only after production pause/modal/transition early exits.
    simulationStep(dt){if(this.frame&&Number.isFinite(dt)&&dt>=0)this.frame.simulated+=dt;}
    updated(){if(this.frame)this.frame.updated=this.now();}
    endFrame(){
      const f=this.frame;this.frame=null;if(!f)return;
      const end=this.now(),updated=f.updated??end,w=this.game.renderer?.frameWork||{};
      const row=[f.rafTimeMs,f.interval,Math.max(0,updated-f.start),Math.max(0,end-updated),f.simulated,w.drawCalls,w.submittedVertices,w.uploadBytes];
      this.recent.push(row);this.totalFrames++;this.totalSimulationSeconds+=f.simulated;this.totalIntervalMs+=f.interval;
      if(this.recording){this.capture.push(row);this.recordFrames++;this.recordSimulationSeconds+=f.simulated;this.recordIntervalMs+=f.interval;}
      const r=this.game.renderer,identity=[this.game.room?.key,r?.nativeW,r?.nativeH,this.game.graphics?.resolutionScale,this.game.graphics?.renderQuality].join('|');
      if(identity!==this.lastIdentity){this.lastIdentity=identity;this.mark('scene-or-quality',this.scene());}
      if(end-this.lastHudAt>=500){this.lastHudAt=end;this.refreshUI?.();}
    }
    mark(kind,detail={}){if(!this.recording)return;this.events.push({kind,elapsedWallSeconds:Math.max(0,(this.now()-this.startedMs)/1000),detail:clone(detail)});this.eventCount++;if(this.events.length>EVENT_CAP)this.events.shift();}
    beginRoomEntry(){return this.recording?{at:this.now(),from:this.game.room?.key}:null;}
    endRoomEntry(measurement){if(measurement&&this.recording)this.mark('room-entry',{from:measurement.from,to:this.game.room?.key,synchronousMs:Math.max(0,this.now()-measurement.at),native:[this.game.renderer?.nativeW,this.game.renderer?.nativeH]});}
    beginStaticRefresh(){return this.recording?{at:this.now(),room:this.game.room?.key}:null;}
    endStaticRefresh(measurement,completed){
      if(!measurement||!this.recording)return;
      const s=this.game.staticRefreshStats||{},cache=s.floorSnapshot||{},work={};
      for(const key of ['changedCells','rasterCells','rasterPixels','uploadCalls','uploadBytes','scratchAllocations','scratchAllocationBytes','colorSyncReads','readbackPixels','floorReplayCells','floorSnapshotHits','floorSnapshotMisses','floorSnapshotCaptureReadbackPixels','floorSnapshotCopiedBytes','floorSnapshotFailures'])work[key]=finite(s[key]);
      this.mark('static-refresh',{room:this.game.room?.key||measurement.room||null,completed:!!completed,synchronousMs:Math.max(0,this.now()-measurement.at),
        mode:String(s.mode||'unknown').slice(0,64),reason:String(s.reason||'').slice(0,160),native:[this.game.renderer?.nativeW||0,this.game.renderer?.nativeH||0],work,
        retainedFloor:{entries:finite(cache.entries),bytes:finite(cache.bytes),maxBytes:finite(cache.maxBytes),enabled:!!cache.enabled},
        timingScope:'Synchronous refreshEditorStatic call including its uploads, validation and cleanup; not the whole input event, GPU completion or scanout.'});
    }
    graphicsChanged(){this.mark('graphics-change',this.scene());}
    scene(){
      const g=this.game,r=g.renderer,gl=r?.gl;let backend=null,gpuTimerAvailable=false;
      if(gl)try{const debug=gl.getExtension('WEBGL_debug_renderer_info');backend={version:gl.getParameter(gl.VERSION),renderer:gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),vendor:gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL??gl.VENDOR)};gpuTimerAvailable=!!gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch(_){backend={unavailable:true};}
      return{room:g.room?.key||null,logical:[640,360],native:[r?.nativeW||0,r?.nativeH||0],graphics:{...g.graphics},paused:!!g.paused,modal:typeof g.isModal==='function'?!!g.isModal():null,editor:typeof globalThis!=='undefined'&&!!globalThis.rmfEditor?.active,encounter:!!g.forestEncounters?.active,backend,
        gpuTiming:{extensionAvailable:gpuTimerAvailable,measured:false,reason:'Recorder inserts no completion wait or timestamp query.'},renderer:typeof r?.diagnostics==='function'?r.diagnostics():null,runtimeErrors:g.frameErrorCount||0};
    }
    summary(rows=this.recent.rows()){
      const intervals=rows.map(r=>r[1]).filter(v=>v>0);
      return{retainedFrames:rows.length,frameIntervalMs:stats(intervals),updateCpuMs:stats(rows.map(r=>r[2])),renderSubmissionCpuMs:stats(rows.map(r=>r[3])),
        simulationSeconds:rows.reduce((s,r)=>s+r[4],0),over16_67ms:intervals.filter(v=>v>1000/60).length,over33_33ms:intervals.filter(v=>v>1000/30).length,over100ms:intervals.filter(v=>v>100).length,
        drawCalls:stats(rows.map(r=>r[5])),uploadBytes:stats(rows.map(r=>r[7]))};
    }
    report(){
      const recorded=this.startedMs!==null,rows=recorded?this.capture.rows():this.recent.rows();
      return{schema:SCHEMA,capturedAt:new Date().toISOString(),startedAt:this.startedAt,
        method:'Accepted production requestAnimationFrame intervals; separate CPU update/render submission scopes; applied simulation steps after pause/modal guards. No GPU completion or display scanout claim.',
        browser:typeof navigator!=='undefined'?navigator.userAgent:'test-runtime',wallSeconds:recorded?Math.max(0,((this.stoppedMs??this.now())-this.startedMs)/1000):null,
        totalFrames:recorded?this.recordFrames:this.totalFrames,totalSimulationSeconds:recorded?this.recordSimulationSeconds:this.totalSimulationSeconds,totalVisibleFrameIntervalSeconds:(recorded?this.recordIntervalMs:this.totalIntervalMs)/1000,
        sampleScope:{capacity:recorded?RECORD_CAP:RECENT_CAP,retained:rows.length,droppedOldest:Math.max(0,(recorded?this.capture.total:this.recent.total)-rows.length),percentilesDescribe:'retained frame window only; whole-session counters remain separate',hiddenIntervalsExcluded:true,firstIntervalAfterStartOrVisibilityExcluded:true},
        summary:this.summary(rows),fields:FIELDS.slice(),samples:rows,events:clone(this.events),droppedOldestEvents:Math.max(0,this.eventCount-this.events.length),current:this.scene(),sourceIdentity:null};
    }
    guard(method,...args){try{return this[method](...args);}catch(error){this.frame=null;this.recording=false;this.hudVisible=false;if(this.game.renderer)this.game.renderer.profileWorkEnabled=false;this.failure=String(error?.message||error);return false;}}
  }
  function observeRoomEntry(game,p){
    const enter=game.enterRoom;if(typeof enter!=='function')return;
    game.enterRoom=function(...args){
      const measurement=p.guard('beginRoomEntry');
      try{return enter.apply(this,args);}finally{p.guard('endRoomEntry',measurement);}
    };
  }
  function observeStaticRefresh(game,p){
    const refresh=game.refreshEditorStatic;if(typeof refresh!=='function')return;
    game.refreshEditorStatic=function(...args){
      const measurement=p.guard('beginStaticRefresh');let completed=false;
      try{const result=refresh.apply(this,args);completed=true;return result;}
      finally{p.guard('endStaticRefresh',measurement,completed);}
    };
  }
  function attach(game){
    const p=new Recorder(game);if(typeof document==='undefined'||!document.createElement)return p;
    const host=document.querySelector('#graphicsMenu .settingsGrid'),frame=document.querySelector('#frame');if(!host||!frame)return p;
    const section=document.createElement('section');section.id='forestProfilerControls';
    section.innerHTML='<h3>LOCAL TIMING</h3><div class="forestProfilerActions"><button type="button" data-profiler="hud">SHOW TIMING · F9</button><button type="button" data-profiler="record">START RECORDING</button><button type="button" data-profiler="save" disabled>STOP + SAVE JSON</button></div><div class="settingsNote">Frame intervals, simulation time and CPU submission are measured separately. Record walking, room entries or editor work, then save the local report. Recording does not change graphics quality.</div><div id="forestProfilerStatus" role="status">Recorder idle.</div>';
    host.append(section);const hud=document.createElement('pre');hud.id='forestProfilerHud';hud.className='hidden';hud.setAttribute('aria-label','Local frame timing');frame.append(hud);
    const button=key=>section.querySelector('[data-profiler="'+key+'"]'),status=section.querySelector('#forestProfilerStatus'),fmt=n=>n===null?'—':n.toFixed(1);
    p.refreshUI=()=>{
      hud.classList.toggle('hidden',!p.hudVisible);button('hud').textContent=p.hudVisible?'HIDE TIMING · F9':'SHOW TIMING · F9';button('record').disabled=p.recording;button('save').disabled=p.startedMs===null;
      status.textContent=p.recording?`Recording ${p.recordFrames} frames · ${p.recordSimulationSeconds.toFixed(1)} simulated seconds.`:p.startedMs===null?'Recorder idle.':'Recording stopped; report remains available.';
      if(p.hudVisible){const s=p.summary(),i=s.frameIntervalMs;hud.textContent=`FRAME ${fmt(i.median)} ms · p95 ${fmt(i.p95)} ms\nCPU update ${fmt(s.updateCpuMs.median)} · submit ${fmt(s.renderSubmissionCpuMs.median)} ms\nSIM ${s.simulationSeconds.toFixed(2)} s · ${s.retainedFrames} recent frames${p.recording?'\nRECORDING':''}`;}
    };
    button('hud').onclick=()=>p.guard('showHud',!p.hudVisible);button('record').onclick=()=>p.guard('start');
    button('save').onclick=async()=>{
      p.guard('stop');const report=p.report();
      // Package identity is read locally only on explicit export, with no upload.
      try{const r=await fetch('EVALUATION.json',{cache:'no-store'});if(r.ok){const m=await r.json();if(m.schema==='relay-moth-evaluation/v1')report.sourceIdentity={commit:m.source_commit,tree:m.source_tree,mission:m.mission};}}catch(_){}
      const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='relay-moth-local-timing-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),0);
    };
    document.addEventListener('visibilitychange',()=>p.guard('visibility',document.hidden));
    window.addEventListener('keydown',e=>{if(e.key==='F9'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();p.guard('showHud',!p.hudVisible);}});
    document.querySelector('#graphicsMenu')?.addEventListener('change',()=>p.guard('graphicsChanged'));
    observeRoomEntry(game,p);observeStaticRefresh(game,p);
    p.refreshUI();return p;
  }
  return{Recorder,Ring,stats,attach,observeRoomEntry,observeStaticRefresh,SCHEMA,RECENT_CAP,RECORD_CAP,EVENT_CAP,FIELDS};
});
