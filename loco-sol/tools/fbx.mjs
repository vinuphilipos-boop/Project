// Reads an FBX pack (meshes named ..._01, _02 and so on) into the raw folder people.py wants. Needs: npm i three
// node fbx.mjs pack.fbx
import fs from "fs"; import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js"; import * as THREE from "three";
globalThis.window=globalThis; globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};
const b=fs.readFileSync(process.argv[2]); const o=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),""); o.updateMatrixWorld(true);
fs.mkdirSync("raw",{recursive:true}); const list=[];
o.traverse(m=>{ if(!m.isMesh) return; const g=m.geometry.clone().applyMatrix4(m.matrixWorld), p=g.attributes.position, uv=g.attributes.uv; const id=m.name.slice(-2); g.computeBoundingBox(); const B=g.boundingBox;
 const mat=[].concat(m.material)[0]; list.push({id,tris:p.count/3,min:B.min.toArray(),max:B.max.toArray(),map:mat.map?.name,groups:g.groups.length});
 const P=new Float32Array(p.array), N=new Float32Array(g.attributes.normal.array), U=new Float32Array(uv.array); let ux=[9,-9],uy=[9,-9]; for(let i=0;i<U.length;i+=2){ux=[Math.min(ux[0],U[i]),Math.max(ux[1],U[i])];uy=[Math.min(uy[0],U[i+1]),Math.max(uy[1],U[i+1])];} list.at(-1).uv=[ux,uy].flat().map(v=>+v.toFixed(2)).join();
 fs.writeFileSync(`raw/${id}.pos`,P); fs.writeFileSync(`raw/${id}.nor`,N); fs.writeFileSync(`raw/${id}.uv`,U); });
fs.writeFileSync("raw/list.json",JSON.stringify(list)); for(const l of list) console.log(l.id,l.tris,l.map,"uv",l.uv);
