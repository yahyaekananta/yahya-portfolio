// Pure mathematical centripetal Catmull-Rom, sampled once and traversed by arc length.
// Rendering uses these exact samples for the ribbon and service lane.
import { LOOP_POINTS } from './layout';
export const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
export const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
export function curve(points, closed=false) {
  const p = points.map(a => Array.isArray(a) ? {x:a[0],z:a[1]} : a);
  const first=p[0],last=p[p.length-1];
  const knots=closed ? [p[p.length-1],...p,p[0],p[1]] : [{x:2*first.x-p[1].x,z:2*first.z-p[1].z},...p,{x:2*last.x-p[p.length-2].x,z:2*last.z-p[p.length-2].z}];
  const samples=[]; let len=0;
  for(let i=1;i<knots.length-2;i++) {
    const [a,b,c,d]=knots.slice(i-1,i+3);
    const t=[0,Math.sqrt(Math.hypot(b.x-a.x,b.z-a.z))];
    t.push(t[1]+Math.sqrt(Math.hypot(c.x-b.x,c.z-b.z)));t.push(t[2]+Math.sqrt(Math.hypot(d.x-c.x,d.z-c.z)));
    const count=Math.max(8,Math.ceil(Math.hypot(c.x-b.x,c.z-b.z)/0.04));
    for(let j=0;j<count;j++) {
      const v=t[1]+(t[2]-t[1])*j/count;
      const mix=(u,w,ta,tb) => {const k=(v-ta)/(tb-ta||1e-6);return {x:u.x+(w.x-u.x)*k,z:u.z+(w.z-u.z)*k};};
      const A=mix(a,b,t[0],t[1]), B=mix(b,c,t[1],t[2]), C=mix(c,d,t[2],t[3]);
      const q=mix(mix(A,B,t[0],t[2]),mix(B,C,t[1],t[3]),t[1],t[2]);
      const prev=samples[samples.length-1];if(prev)len+=Math.hypot(q.x-prev.x,q.z-prev.z);
      samples.push({...q,s:len,yaw:0});
    }
  }
  const end=closed?first:last, prev=samples[samples.length-1];len+=Math.hypot(end.x-prev.x,end.z-prev.z);samples.push({...end,s:len,yaw:0});
  samples.forEach((q,i)=>{const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)];q.yaw=Math.atan2(b.x-a.x,b.z-a.z);});
  return {samples,len,at(s,out={}) {
    const v=clamp(s,0,len);let lo=0,hi=samples.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(samples[mid].s<=v)lo=mid;else hi=mid;}
    const a=samples[lo],b=samples[hi],k=(v-a.s)/(b.s-a.s||1);
    out.x=a.x+(b.x-a.x)*k;out.z=a.z+(b.z-a.z)*k;out.yaw=a.yaw+angle(b.yaw-a.yaw)*k;return out;
  },nearest(q){let dist=Infinity,s=0;for(const a of samples){const d=Math.hypot(q.x-a.x,q.z-a.z);if(d<dist){dist=d;s=a.s;}}return s;}};
}
export const LOOP = curve(LOOP_POINTS,true);
export function routeBetween(from,to) {return curve([from,{x:(from.x+to.x)/2,z:(from.z+to.z)/2},to]);}
export function pointBoxDist(px,pz,b) {const dx=px-b.x,dz=pz-b.z,f=dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw),s=dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw);return Math.hypot(Math.max(0,Math.abs(f)-b.hl),Math.max(0,Math.abs(s)-b.hw));}
// Exact convex rectangle separating-axis test + edge distance, not only centre radii.
export function boxGap(a,b) {
  const corners=o=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z])=>({x:o.x+Math.cos(o.yaw)*x*o.hw+Math.sin(o.yaw)*z*o.hl,z:o.z-Math.sin(o.yaw)*x*o.hw+Math.cos(o.yaw)*z*o.hl}));
  const A=corners(a),B=corners(b);let separate=false;
  for(const o of [a,b])for(const r of [o.yaw,o.yaw+Math.PI/2]){const dx=Math.cos(r),dz=Math.sin(r),pa=A.map(p=>p.x*dx+p.z*dz),pb=B.map(p=>p.x*dx+p.z*dz);if(Math.max(...pa)<Math.min(...pb)||Math.max(...pb)<Math.min(...pa))separate=true;}
  if(!separate)return 0;
  const seg=(p,u,v)=>{const x=v.x-u.x,z=v.z-u.z,t=clamp(((p.x-u.x)*x+(p.z-u.z)*z)/(x*x+z*z),0,1);return Math.hypot(p.x-u.x-x*t,p.z-u.z-z*t);};
  let d=Infinity;for(let i=0;i<4;i++)for(let j=0;j<4;j++)d=Math.min(d,seg(A[i],B[j],B[(j+1)%4]),seg(B[i],A[j],A[(j+1)%4]));return d;
}
