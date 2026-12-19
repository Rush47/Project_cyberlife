import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
export default function GeneratedScene({points,angle,zoom}:{points:{label:string;value:number}[];angle:number;zoom:number}){
 const host=useRef<HTMLDivElement>(null);const [failed,setFailed]=useState(false);const signature=JSON.stringify(points);
 useEffect(()=>{const el=host.current;if(!el)return;let renderer:THREE.WebGLRenderer|undefined;let scene:THREE.Scene|undefined;
 try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));renderer.setSize(Math.max(240,el.clientWidth),240);el.appendChild(renderer.domElement);
 scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(42,Math.max(240,el.clientWidth)/240,.1,100);camera.position.set(Math.sin(angle)*12/zoom,8/zoom,Math.cos(angle)*12/zoom);camera.lookAt(0,0,0);scene.add(new THREE.AmbientLight(0xffffff,1.8));const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(4,8,4);scene.add(light);
 const center=new THREE.Mesh(new THREE.SphereGeometry(.55,20,16),new THREE.MeshStandardMaterial({color:0xfbbf24,emissive:0x8a4000}));scene.add(center);
 (JSON.parse(signature) as typeof points).slice(0,20).forEach((p,i)=>{const radius=1.3+i*.24;const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.012,6,64),new THREE.MeshBasicMaterial({color:0x315675}));ring.rotation.x=Math.PI/2;scene!.add(ring);const a=i*2.4;const sphere=new THREE.Mesh(new THREE.SphereGeometry(.12+Math.min(.35,Math.abs(p.value)/100),16,12),new THREE.MeshStandardMaterial({color:[0x38bdf8,0xfca5a5,0xa7f3d0,0xc4b5fd][i%4]}));sphere.position.set(Math.cos(a)*radius,0,Math.sin(a)*radius);scene!.add(sphere);});
 renderer.render(scene,camera);setFailed(false);
 }catch{setFailed(true);}return()=>{scene?.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});renderer?.dispose();renderer?.forceContextLoss();if(renderer?.domElement.parentNode===el)el.removeChild(renderer.domElement);};
 },[signature,angle,zoom]);
 return <div><div ref={host} className="w-full min-h-[240px] overflow-hidden rounded-lg bg-slate-950"/>{failed&&<p role="status">WebGL niedostępny na tym urządzeniu. Użyj mapy 2D.</p>}</div>;
}
