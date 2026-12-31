import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export async function createDeck(canvas,projects,moving,paused,wasm){
 await Promise.all(projects.map(p=>p.image.decode()));
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(33,1,.1,70);
 const pointer=new T.Vector2();
 const group=new T.Group();scene.add(group);
 const lime=0xdfff39;
 const basic=color=>new T.MeshBasicMaterial({color});
 const metal=(color,shine=.4)=>new T.MeshStandardMaterial({color,roughness:shine,metalness:.38});
 function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
 }
 function light(color,power,x,y,z){
  const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);return l;
 }
 const key=light(0xfffaff,3.3,-3,7,5);
 light(0x84affa,3.1,6,-3,-2);const sideLight=light(0xe9ff57,2.3,-4,-2,1);
 scene.add(new T.HemisphereLight(0xffffff,0x525164,1.55));
 const textures=projects.map(p=>{
  const map=new T.Texture(p.image);
  map.needsUpdate=true;
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return map;
 });
 const frame=new RoundedBoxGeometry(6.30,3.61,.16,3,.078),rim=new RoundedBoxGeometry(6.32,3.63,.042,2,.02);
 const face=new T.PlaneGeometry(6.12,3.4425),edge=metal(0x252932,.24),highlight=basic(lime);
 const boards=Array.from({length:3},()=>{
  const board=new T.Group();group.add(board);
  mesh(board,frame,edge);
  mesh(board,rim,highlight,0,0,-.057);
  const screen=mesh(board,face,new T.MeshBasicMaterial({map:textures[0]}),0,0,.083);
  for(const side of [-1,1]){
   mesh(board,new T.BoxGeometry(.37,.023,.008),highlight,side*2.79,side*1.756,.082);
   for(let i=0;i<3;i++)mesh(board,new T.BoxGeometry(.026,.085,.012),highlight,side*3.10,side*(1.33-i*.13),.081);
  }
  return {board,screen};
 });
 function starGeometry(){
  const vertices=[],shape=[[0,1],[.09,.32],[.18,.18],[.32,.09],[1,0],[.32,-.09],[.18,-.18],[.09,-.32],[0,-1],[-.09,-.32],[-.18,-.18],[-.32,-.09],[-1,0],[-.32,.09],[-.18,.18],[-.09,.32]];
  for(let i=0;i<shape.length;i++){
   const a=shape[i],b=shape[(i+1)%shape.length];
   vertices.push(0,0,.29,...b,0,...a,0,0,0,-.29,...a,0,...b,0);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
 }
 const gem=starGeometry(),yellow=metal(0xd9fb24,.18),silver=metal(0xced8ef,.19);
 function palette(){
  const red=document.documentElement.classList.contains('red');
  yellow.color.setHex(red?0xff2539:0xd9fb24);
  highlight.color.setHex(red?0xff4253:lime);
  sideLight.color.setHex(red?0xff6478:0xe9ff57);
 }
 palette();
 document.addEventListener('mew:color',()=>{palette();refresh()});
 const stars=[.42,.47,.21,.14].map((s,i)=>{
  const obj=mesh(scene,gem,i>=2?silver:yellow);obj.scale.setScalar(s);return obj;
 });
 const motes=[];
 for(let i=0;i<94;i++){
  const x=Math.cos(i*4.9)*(3.2+i%13*.13),y=Math.sin(i*4.9)*(2.2+i%9*.1);
  motes.push(x,y,-1+Math.sin(i)*.67);
 }
 const dustGeo=new T.BufferGeometry();
 dustGeo.setAttribute('position',new T.Float32BufferAttribute(motes,3));
 const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xd6ecff,transparent:true,opacity:.48,size:.019}));
 scene.add(dust);
 let current=0,transition=null,visible=true,req=0,last=0,swipe=0,dead=false;
 function display(i,project){
  boards[i].screen.material.map=textures[(project+projects.length)%projects.length];
 }
 function settle(){
  transition=null;for(let i=0;i<3;i++)display(i,current+i);
 }
 function switchTo(target,dir,instant=false){
  if(instant||!moving()){current=target;settle()}
  else{
   transition={dir,t:0};display(0,current);display(1,target);display(2,target+1);current=target;
  }
  refresh();
 }
 function refresh(){if(!req&&!dead&&visible&&!paused()&&!document.hidden)req=requestAnimationFrame(render)}
 function render(now){
  req=0;if(!visible||paused()||document.hidden||dead)return;
  const dt=Math.min(.05,(now-last)/1000);last=now;
  const animate=moving();
  if(!animate)settle();
  if(transition){
   transition.t+=dt/.66;
   if(transition.t>=1)settle();
  }
  const s=transition?.t||0,dir=transition?.dir||1;
  const scrolled=animate?Math.min(1,scrollY/innerHeight):0;
  const ptr=wasm.pose(dt,animate,pointer.x,pointer.y,swipe,scrolled,s,dir);
  const pose=new Float32Array(wasm.memory.buffer,ptr,56);
  function apply(obj,k){
   obj.position.fromArray(pose,k);
   obj.rotation.set(pose[k+3],pose[k+4],pose[k+5]);
  }
  apply(group,0);
  for(let i=0;i<3;i++){
   const {board,screen}=boards[i];
   const k=6+i*8;
   apply(board,k);
   board.scale.setScalar(pose[k+7]);board.visible=pose[k+7]>0;
   screen.material.color.setScalar(pose[k+6]);
  }
  stars.forEach((obj,i)=>apply(obj,30+i*6));
  key.position.x=pose[54];dust.rotation.z=pose[55];
  renderer.render(scene,camera);
  if(animate)refresh();
 }
 const resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,1750/w));
  renderer.setSize(w,h,false);camera.aspect=w/h;
  camera.position.z=9.15/(2*camera.aspect*Math.tan(camera.fov*Math.PI/360));
  camera.updateProjectionMatrix();refresh();
 };
 new ResizeObserver(resize).observe(canvas);resize();
 if(renderer.extensions.has('KHR_parallel_shader_compile'))await renderer.compileAsync(scene,camera);
 else renderer.compile(scene,camera);
 if(canvas.width>1150){
  projects.slice(0,2).forEach((project,i)=>{
   const image=new Image();
   image.onload=()=>{textures[i].image=image;textures[i].needsUpdate=true;refresh()};
   image.src=project.src;
  });
 }
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()}).observe(canvas);
 document.addEventListener('visibilitychange',refresh);
 document.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch')return;
  pointer.set(2*e.clientX/innerWidth-1,2*e.clientY/innerHeight-1)
 });
 document.addEventListener('pointerleave',()=>pointer.set(0,0));
 canvas.addEventListener('webglcontextlost',()=>{
  dead=true;canvas.hidden=true;document.querySelector('.fallback').style.display='flex';
 });
 return {refresh,switchTo,drag:n=>{swipe=T.MathUtils.clamp(n,-.65,.65)}};
}
