import * as THREE from 'three';
import { paint, merge, glow, frameGeometry } from '../../_shared/builders';
import { bevelBox } from './optimizedGeometry';
import { makeClay, boxUV, pool, blob, FX_LAYER } from '../../_shared/clay';
import { PAL } from '../palette';
export { glow, pool, blob, FX_LAYER, frameGeometry };
export const rbox=bevelBox;
const cache=new Map();
export const clay=(color,options={})=>{
  const key=color+JSON.stringify(options);if(cache.has(key))return cache.get(key);
  const m=makeClay(color,{...options,cached:false});m.bumpScale=0.008;m.roughness=0.92;m.envMapIntensity=0.65;
  if(m.sheenColor)m.sheenColor.set('#5C6496');cache.set(key,m);return m;
};
export const mesh=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(boxUV(g),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o;};
export const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
export const ball=(r,w=12,h=8)=>new THREE.SphereGeometry(r,w,h);
export const lathe=pts=>new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),16);
export const parts=()=>{
  const all=[];return {add(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0){const q=g.clone();q.rotateX(rx);q.rotateY(ry);q.rotateZ(rz);q.translate(x,y,z);all.push(paint(q,c));return this;},geometry(){return merge(all);},mesh(mat=clay('#ffffff',{vertexColors:true})){return mesh(merge(all),mat);}};
};
export const tube=(points,r,color,k=1.8,closed=false)=>{
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed,'centripetal');
  const m=mesh(new THREE.TubeGeometry(path,Math.max(16,points.length*5),r,5,closed),glow(color,k));m.castShadow=false;return m;
};
export function outline(w,h,r,y=0,z=0){const points=[];for(const [cx,cy,base] of [[w/2-r,h/2-r,0],[-w/2+r,h/2-r,90],[-w/2+r,-h/2+r,180],[w/2-r,-h/2+r,270]])for(let i=0;i<=5;i++){const a=(base+i*18)*Math.PI/180;points.push([cx+Math.cos(a)*r,y+cy+Math.sin(a)*r,z]);}return points;}
const textures=new Map();
export function fabric(color,type){
  const key=color+type;if(textures.has(key))return textures.get(key);
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,128,128);x.strokeStyle='rgba(232,220,194,.12)';x.fillStyle='rgba(232,220,194,.1)';x.lineWidth=2;
  if(type==='check'){for(let i=0;i<128;i+=22){x.fillRect(i,0,7,128);x.fillRect(0,i,128,7);}}
  else {for(let i=-128;i<256;i+=24){x.beginPath();x.moveTo(i,0);x.bezierCurveTo(i+20,40,i-20,88,i,128);x.stroke();for(let y=8;y<128;y+=16){x.beginPath();x.arc(i+y*0.15,y,2,0,Math.PI*2);x.fill();}}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
  const m=clay('#ffffff').clone();m.map=t;textures.set(key,m);return m;
}
const iconCache=new Map();
export function icon(name,size=1,color=PAL.glow){
  if(!iconCache.has(name)){
    const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.strokeStyle=x.fillStyle='#ffffff';x.lineCap=x.lineJoin='round';x.lineWidth=7;
    const line=(pts)=>{x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke();};
    if(name==='store'){line([[25,55],[25,104],[103,104],[103,55]]);line([[18,53],[30,24],[98,24],[110,53]]);for(let i=0;i<5;i++)line([[26+i*18,52],[26+i*18,36]]);x.strokeRect(42,70,20,34);x.strokeRect(73,70,18,16);}
    if(name==='warehouse'){line([[16,51],[64,16],[112,51]]);line([[25,48],[25,108],[103,108],[103,48]]);x.strokeRect(43,63,42,45);line([[45,74],[82,74]]);line([[45,86],[82,86]]);}
    if(name==='truck'){x.strokeRect(14,38,62,51);line([[76,52],[98,52],[112,70],[112,89],[76,89]]);for(const u of [34,93]){x.beginPath();x.arc(u,96,10,0,Math.PI*2);x.stroke();}}
    if(name==='list')for(let y=32;y<100;y+=26){x.beginPath();x.arc(29,y,3,0,Math.PI*2);x.fill();line([[48,y],[99,y]]);}
    if(name==='check')line([[25,64],[52,88],[104,35]]);
    if(name==='star'){const pts=[];for(let i=0;i<=10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?20:44;pts.push([64+Math.cos(a)*r,64+Math.sin(a)*r]);}line(pts);}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;iconCache.set(name,t);
  }
  const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map:iconCache.get(name),color:new THREE.Color(color).multiplyScalar(1.8),transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}));m.layers.set(FX_LAYER);return m;
}
export function createCrate(scale=1){const p=parts();
  for(const side of [-1,1]){for(let j=0;j<3;j++){p.add(box(.48,.075,.035),PAL.crate,0,.065+j*.1,side*.2);p.add(box(.035,.075,.42),PAL.crate,side*.23,.065+j*.1,0);}for(const z of [-.19,.19])p.add(rbox(.045,.35,.045,.01),PAL.crateDark,side*.225,.16,z);}
  p.add(box(.46,.04,.4),PAL.crateDark,0,.025,0);for(let i=0;i<4;i++)p.add(box(.17,.19,.15),PAL.goods[i%2],(i%2-.5)*.21,.3,(Math.floor(i/2)-.5)*.18);
  const m=p.mesh();m.scale.setScalar(scale);return m;
}
export function plant(){const p=parts().add(new THREE.CylinderGeometry(.15,.11,.25,12),PAL.pot,0,.13,0);for(let i=0;i<7;i++){const a=i*2.4;p.add(ball(.105,8,5).scale(.55,1.8,.6),PAL.leaf,Math.sin(a)*.09,.34+(i%3)*.04,Math.cos(a)*.09,Math.sin(a)*.4,0,Math.cos(a)*.4);}return p.mesh();}
