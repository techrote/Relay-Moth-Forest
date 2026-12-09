#!/usr/bin/env node
'use strict';

// Supplementary hosted CPU evidence, not a browser/GPU qualification.
// Run: node tools/editor_snapshot_benchmark.js --output /absolute/result.json
// Both implementations run in fresh V8 contexts. Every measured call receives
// a fresh JSON clone; setup, cloning and initial diagnostic warming are untimed.
const fs=require('fs');
const path=require('path');
const os=require('os');
const crypto=require('crypto');
const {execFileSync}=require('child_process');
const {performance}=require('perf_hooks');
const {ROOT,read,loadEditor,makeEditor}=require('../tests/current/editor_snapshot_regression.js');
const args=process.argv.slice(2);
function arg(name,fallback){const i=args.indexOf(name);return i<0?fallback:args[i+1]}
const beforeRef=arg('--before-ref','b841b5fe2a03424800cb1b4ed566431961ccd879');
const oldRef='789488e672c9bce6980adb4c856e0d0c264a8abb';
const samples=Number(arg('--samples','40')),warmups=8;
if(!Number.isInteger(samples)||samples<10||samples>1000)throw Error('--samples must be an integer from 10 through 1000');
const git=(ref,file)=>execFileSync('git',['show',ref+':'+file],{cwd:ROOT,encoding:'utf8',maxBuffer:16*1024*1024});
const hash=text=>crypto.createHash('sha256').update(text).digest('hex');
const beforeSource={validationSource:git(beforeRef,'editor_validation.js'),editorSource:git(beforeRef,'editor.js')};
const afterSource={validationSource:read('editor_validation.js'),editorSource:read('editor.js')};
const before=loadEditor({...beforeSource,observe:false}),after=loadEditor({...afterSource,observe:false});
const atlas=JSON.parse(read('hd_remake_atlas.json'));
const payloads=[
  {name:'original9',mapsText:git(oldRef,'relay_moth_maps.json'),storyText:git(oldRef,'relay_moth_story.json'),source:oldRef},
  {name:'expanded17',mapsText:read('relay_moth_maps.json'),storyText:read('relay_moth_story.json'),source:'current working tree'}
];
const stats=values=>{const sorted=[...values].sort((a,b)=>a-b),percentile=p=>sorted[Math.min(sorted.length-1,Math.ceil(p*sorted.length)-1)];return{count:values.length,median_ms:percentile(.5),p95_ms:percentile(.95),max_ms:sorted.at(-1),mean_ms:values.reduce((a,b)=>a+b,0)/values.length,samples_ms:values}};
let checksum=0;
function task(runtime,payload,operation){
  const maps=JSON.parse(payload.mapsText);
  if(operation==='snapshot')return()=>runtime.Validation.snapshot(maps).project.length;
  const story=JSON.parse(payload.storyText),{e,roomKey}=makeEditor(runtime,maps,story,atlas);
  e.currentValidation(false);
  if(operation==='status_after_edit')maps.rooms[roomKey].foliage_density=(maps.rooms[roomKey].foliage_density??1)+.01;
  return()=>{e.updateStatus(true);return e.validationCache.signature.length};
}
const report={
  schema:'relay-editor-snapshot-cpu/v1',
  method:'Hosted Node/V8 CPU-only comparison of the actual before/after editor modules. No browser, rendering, raster or physical GPU timing. Each invocation receives a fresh JSON clone; fixture setup, cloning and initial diagnostics are outside the timed interval. Baseline/candidate order alternates. Status calls use production updateStatus(true), validation chrome and validation; DOM query/text targets are lightweight adapters and canvas painting is absent. No persistent dirty-cache shortcut is used.',
  node:process.version,platform:process.platform,cpu:os.cpus()[0]?.model,
  before_ref:beforeRef,before_sha256:{'editor.js':hash(beforeSource.editorSource),'editor_validation.js':hash(beforeSource.validationSource)},
  after_sha256:{'editor.js':hash(afterSource.editorSource),'editor_validation.js':hash(afterSource.validationSource)},
  samples_per_variant:samples,warmups_per_variant:warmups,payloads:[],results:[]
};
for(const payload of payloads){
  const map=JSON.parse(payload.mapsText),left=before.Validation.snapshot(map),right=after.Validation.snapshot(map);
  if(left.project!==right.project||JSON.stringify(left.rooms)!==JSON.stringify(right.rooms))throw Error('Snapshot bytes changed for '+payload.name);
  report.payloads.push({name:payload.name,source:payload.source,rooms:Object.keys(map.rooms).length,map_sha256:hash(payload.mapsText),story_sha256:hash(payload.storyText),json_bytes:Buffer.byteLength(payload.mapsText),canonical_chars:left.project.length});
  for(const operation of ['snapshot','status_cached_diagnostics','status_after_edit']){
    const times={before:[],after:[]};
    for(let i=-warmups;i<samples;i++){
      const tasks={before:task(before,payload,operation),after:task(after,payload,operation)};
      for(const name of i%2===0?['before','after']:['after','before']){
        const start=performance.now(),result=tasks[name](),elapsed=performance.now()-start;
        checksum=(checksum+result)>>>0;if(i>=0)times[name].push(elapsed);
      }
    }
    const b=stats(times.before),a=stats(times.after),row={payload:payload.name,operation,before:b,after:a,median_reduction_percent:100*(1-a.median_ms/b.median_ms),p95_reduction_percent:100*(1-a.p95_ms/b.p95_ms)};
    report.results.push(row);
    process.stdout.write(`${payload.name} ${operation}: ${b.median_ms.toFixed(3)} -> ${a.median_ms.toFixed(3)} ms median; ${b.p95_ms.toFixed(3)} -> ${a.p95_ms.toFixed(3)} ms p95\n`);
  }
}
report.checksum=checksum;
const out=arg('--output',null);
if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');process.stdout.write('Evidence: '+path.resolve(out)+'\n')}
else process.stdout.write(JSON.stringify(report,null,2)+'\n');
