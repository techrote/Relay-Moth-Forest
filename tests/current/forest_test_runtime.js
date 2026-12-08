'use strict';
// Native production classes with controlled storage/DOM boundaries. No browser claim.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
module.exports=function loadRuntime(root){
  root=path.resolve(root);const code=fs.readFileSync(path.join(root,'game.js'),'utf8'),storage=new Map(),elements=new Map(),faults=[];
  let clock=1000;
  function element(key){if(!elements.has(key))elements.set(key,{textContent:'',classList:{add(){},remove(){},toggle(){},contains(){return true}},replaceChildren(){this.children=[]},append(...items){(this.children||(this.children=[])).push(...items)},setAttribute(k,v){(this.attributes||(this.attributes={}))[k]=String(v)},style:{},addEventListener(){}});return elements.get(key);}
  const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
  const context={console:{log(){},warn(){},error:(...v)=>faults.push(v)},Math,Date,Map,Set,JSON,Uint8Array,Float32Array,performance:{now:()=>clock},localStorage,sessionStorage:localStorage,document:{querySelector:element,querySelectorAll:()=>[],createElement:()=>element('new'+elements.size)},window:{addEventListener(){}},setTimeout:()=>0,clearTimeout(){},requestAnimationFrame(){},RelayForestLife:require(path.join(root,'forest_life.js')),RelayForestEncounters:require(path.join(root,'forest_encounters.js')),globalThis:null};
  context.globalThis=context;vm.createContext(context);const end=code.indexOf('let game=null');if(end<0)throw Error('Game startup marker not found');vm.runInContext(code.slice(0,end)+'\nglobalThis.__classes={Game,Room,StoryState,Flock,Followers};',context);
  return {...context.__classes,context,storage,elements,faults,localStorage,advance:ms=>clock+=ms,code};
};
