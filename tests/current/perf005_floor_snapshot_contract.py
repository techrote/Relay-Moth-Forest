#!/usr/bin/env python3
"""Execute the isolated floor snapshot's cache-key and single-entry contract.

This does not substitute for browser pixel parity, full-event timing, failure
repair or the full production terrain matrix. It executes the actual temporary
candidate closure with the production buildSurface method and a small readback
boundary stub, so stale keys and retention can be rejected before browser work.
"""
from __future__ import annotations
import ast,json,subprocess,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def main():
 source=(ROOT/'game.js').read_text()
 start=source.index('  buildSurface(room,state,renderW,renderH,region){')
 end=source.index('\n}\n\nclass SpriteAtlas',start)
 method=source[start:end]
 module=ast.parse((ROOT/'tools/perf005_floor_snapshot_diagnostic.py').read_text())
 install=next(ast.literal_eval(node.value)for node in module.body if isinstance(node,ast.Assign)and any(isinstance(t,ast.Name)and t.id=='INSTALL'for t in node.targets))
 environment="const GRID_W=40,GRID_H=19,W=640,H=360;const Room={normalizeFloorMicrotile:v=>[4,8,16].includes(v)?v:4};const perfMeasure=(n,f)=>f();let releaseCanvasBacking=()=>{};const game={renderer:{gl:{getError(){return 0;}}}};const window=globalThis;const StaticPainter=class {"+method+'\n};\n'
 tests=r"""
__floorDiagnostic.begin();
const state=__nativeFloorSnapshotExperiment,room={index:0,floorMicrotile:4,border:new Set(),walls:new Set(),paths:new Set(),water:new Set(),bridgeCells:new Set(),bridgeOpen:()=>false};
let paletteVersion=0;const painter={col:(e,i)=>e+':'+i+':'+paletteVersion},key=()=>state.key(painter,room,2,2);const ctx={getImageData:()=>({data:new Uint8ClampedArray(16)}),putImageData(p){this.bytes=p.data.byteLength;}};
const first=key();state.capture(ctx,first,2,2);if(!state.restore(ctx,first)||ctx.bytes!==16)throw Error('exact reuse missing');
for(const field of ['walls','paths','water','border']){state.capture(ctx,key(),2,2);room[field].add('4,4');if(state.restore(ctx,key()))throw Error('stale '+field);room[field].clear();}
state.capture(ctx,key(),2,2);room.index++;if(state.restore(ctx,key()))throw Error('stale seed');
state.capture(ctx,key(),2,2);room.floorMicrotile=8;if(state.restore(ctx,key()))throw Error('stale microtile');
state.capture(ctx,key(),2,2);paletteVersion++;if(state.restore(ctx,key()))throw Error('stale palette');
state.capture(ctx,key(),2,2);if(state.restore(ctx,state.key(painter,room,3,2)))throw Error('stale dimensions');
state.capture(ctx,key(),2,2);room.bridgeOpen=()=>true;if(state.restore(ctx,key()))throw Error('stale bridge state');
state.capture(ctx,key(),2,2);if(state.key(painter,room,999999,999999)!==null)throw Error('size cap');
const result=__floorDiagnostic.end();if(result.cacheBytesAfter!==0)throw Error('invalid dimensions retained cache');if(__floorDiagnostic.clear().cacheBytes!==0)throw Error('release');
console.log('Floor snapshot source compiles; byte cap, exact reuse, all key dependencies and release PASS');
"""
 js="const vm=require('node:vm');const context=vm.createContext({console,Uint8ClampedArray,performance});\n"
 for code in [environment,'('+install+')("native_floor_snapshot")',tests]:js+='vm.runInContext('+json.dumps(code)+',context);\n'
 subprocess.run(['node','-e',js],check=True)
if __name__=='__main__':main()
