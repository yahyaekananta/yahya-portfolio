import * as THREE from 'three';
// A bevelled box has six flat faces, twelve bevel strips and eight rounded-normal
// corner triangles. Unlike a subdivided grid on every flat face this is 44 triangles.
// All dimensions and the bevel radius match the original modelling API.
export function bevelBox(w,h,d,r=.05){
  const half=[w/2,h/2,d/2],radius=Math.max(.0001,Math.min(r,...half)-.0001),inner=half.map(v=>v-radius),positions=[],normals=[];
  const normal=(axis,sign)=>{const n=[0,0,0];n[axis]=sign;return n;};
  const tri=(points,ns)=>{const a=new THREE.Vector3(...points[0]),b=new THREE.Vector3(...points[1]),c=new THREE.Vector3(...points[2]),out=new THREE.Vector3(...ns[0]).add(new THREE.Vector3(...ns[1])).add(new THREE.Vector3(...ns[2]));const order=b.sub(a).cross(c.sub(a)).dot(out)<0?[0,2,1]:[0,1,2];for(const i of order){positions.push(...points[i]);normals.push(...ns[i]);}};
  const quad=(ps,ns)=>{tri([ps[0],ps[1],ps[2]],[ns[0],ns[1],ns[2]]);tri([ps[0],ps[2],ps[3]],[ns[0],ns[2],ns[3]]);};
  for(let a=0;a<3;a++)for(const sign of [-1,1]){const b=(a+1)%3,c=(a+2)%3,ps=[];for(const [sb,sc] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const p=[0,0,0];p[a]=half[a]*sign;p[b]=inner[b]*sb;p[c]=inner[c]*sc;ps.push(p);}quad(ps,ps.map(()=>normal(a,sign)));}
  for(let a=0;a<3;a++)for(let b=a+1;b<3;b++){const c=3-a-b;for(const sa of [-1,1])for(const sb of [-1,1]){const ps=[],ns=[];for(const [axis,sc] of [[a,-1],[b,-1],[b,1],[a,1]]){const p=[0,0,0];p[a]=(axis===a?half[a]:inner[a])*sa;p[b]=(axis===b?half[b]:inner[b])*sb;p[c]=inner[c]*sc;ps.push(p);ns.push(normal(axis,axis===a?sa:sb));}quad(ps,ns);}}
  for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){const signs=[sx,sy,sz],ps=[],ns=[];for(let a=0;a<3;a++){const p=inner.map((v,i)=>(i===a?half[i]:v)*signs[i]);ps.push(p);ns.push(normal(a,signs[a]));}tri(ps,ns);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(positions.length/3*2),2));return g;
}
// Preserve every articulated pose, while drawing all opaque vinyl-toy parts as a
// single batch. Shared worlds and their materials are not modified.
export function batchFigures(figures,parent,material){
  const items=[];figures.forEach((r,figure)=>r.root.traverse(o=>{if(o.isMesh&&o.material.vertexColors&&!o.material.map)items.push({mesh:o,figure});}));
  const vertexCount=items.reduce((n,{mesh})=>n+mesh.geometry.attributes.position.count,0);
  const batch=new THREE.BatchedMesh(items.length,vertexCount,0,material.clone());batch.castShadow=batch.receiveShadow=true;batch.frustumCulled=false;batch.perObjectFrustumCulled=false;batch.sortObjects=false;
  const hidden=new THREE.MeshBasicMaterial({visible:false});
  for(const item of items){item.instance=batch.addInstance(batch.addGeometry(item.mesh.geometry));item.mesh.material=hidden;}
  parent.add(batch);const tint=new THREE.Color();
  return {batch,update(){parent.updateMatrixWorld(true);for(const item of items){let visible=true;for(let p=item.mesh;p&&p!==parent;p=p.parent)if(!p.visible)visible=false;batch.setVisibleAt(item.instance,visible);if(visible)batch.setMatrixAt(item.instance,item.mesh.matrixWorld);}},highlight(figure){for(const item of items){tint.setRGB(item.figure===figure?1.25:1,item.figure===figure?1.25:1,item.figure===figure?1.25:1);batch.setColorAt(item.instance,tint);}},dispose(){hidden.dispose();batch.material.dispose();batch.dispose();}};
}
