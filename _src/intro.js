// Browser bridge. Rust computes the wave surface, the belt, the logo and load progress.
window.mewRun=(()=>{
 const $=s=>document.querySelector(s);
 const root=document.documentElement, cover=$('#curtain'), canvas=$('#field');
 const ctx=canvas.getContext('2d'), belt=$('.belt'), tape=$('.belt .tape');
 const face=$('.face svg'), eyes=$('.eyes'), track=$('.track'), fill=$('.track i');
 const output=$('.readout output'), replay=$('.replay'), skip=$('.skip');
 const page=[$('header'),$('main'),$('footer')];
 let moving=!cover.hidden, visible=true, wasm, mask=0, pending=0, last=0, active=!cover.hidden;
 let width=0,height=0,period=0, cached=-1, releaseTimer=0, watchdog=0;
 let restoring=false,drag=null;
 const thumbnails=document.querySelectorAll('.thumbs img');
 const assetReady=bit=>{mask|=1<<bit};
 const measure=()=>{
  width=canvas.clientWidth; height=canvas.clientHeight;
  const scale=Math.min(1.5,devicePixelRatio||1);
  canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
  if(active)period=tape.firstElementChild.offsetWidth||1;
 };
 function schedule(){
  if(!pending&&wasm&&moving&&!document.hidden&&(active||(visible&&!$('dialog').open)))pending=requestAnimationFrame(draw);
 }
 function reset(){
  clearTimeout(watchdog);clearTimeout(releaseTimer);releaseTimer=0;
  active=false;drag=null;
  wasm?.drag_belt(0,1,false);
  root.classList.remove('loading');
  page.forEach(el=>el.inert=false);
  cover.hidden=true;cover.classList.remove('leaving');
  $('.ambient').append(canvas);canvas.hidden=!moving;
  measure();schedule();
  if(restoring)replay.focus({preventScroll:true});
  restoring=false;
  document.dispatchEvent(new Event('mew:open'));
 }
 function show(){
  clearTimeout(releaseTimer);releaseTimer=0;
  active=true;cover.hidden=false;root.classList.add('loading');
  cover.prepend(canvas);canvas.hidden=false;
  page.forEach(el=>el.inert=true);
  output.textContent='0%';fill.style.transform='scaleX(0)';
  track.setAttribute('aria-valuenow','0');cached=0;
  wasm?.restart();last=performance.now();measure();schedule();
  watchdog=setTimeout(reset,8000);
 }
 function draw(now){
  pending=0;
  if(!moving||(!active&&!visible)||!wasm)return;
  if(!active&&now-last<31){schedule();return}
  const dt=Math.max(0,(now-last)/1000);last=now;
  const ptr=wasm.field(dt,width,height,mask,active,thumbnails.length+3);
  const data=new Float32Array(wasm.memory.buffer,ptr);
  ctx.clearRect(0,0,width,height);
 ctx.fillStyle=root.classList.contains('red')?(active?'#ff5264':'#ee8a91'):(active?'#c7ed65':'#abbcce');
  const end=10+data[9]*4;
  for(let i=10;i<end;i+=4){
   const size=data[i+2];
   ctx.globalAlpha=data[i+3];
   ctx.fillRect(data[i],data[i+1],size,size);
  }
  if(active){
   const pct=Math.floor(data[0]*100);
   if(pct!==cached){
    cached=pct;
    track.setAttribute('aria-valuenow',String(pct));
    output.textContent=pct+'%';
    fill.style.transform='scaleX('+data[0]+')';
   }
   const shift=data[1]%period;
   tape.style.transform='translate3d('+(shift>0?shift-period:shift)+'px,0,0)';
   belt.style.transform='translateY(-50%) rotate('+data[2]+'deg)';
   belt.style.clipPath='inset(0 '+((1-data[7])*100)+'% 0 0)';
   face.style.transform='perspective(500px) translate('+data[3]+'px,'+data[4]+'px) rotateY('+data[5]+'deg) rotateX('+data[6]+'deg) scale('+data[7]+')';
   eyes.style.transform='translate('+data[3]*0.28+'px,'+data[4]*0.34+'px) scaleY('+data[8]+')';
   if(pct===100&&!releaseTimer){
    releaseTimer=setTimeout(()=>{
     cover.classList.add('leaving');
     root.classList.remove('loading');
     document.dispatchEvent(new Event('mew:open'));
     releaseTimer=setTimeout(reset,550);
    },90);
   }
  }
  schedule();
 }
 function aim(event){
  if(!moving||!wasm||!visible&&!active)return;
  const r=canvas.getBoundingClientRect();
  const x=event.clientX-r.left,y=event.clientY-r.top;
  if(y<0||y>height)return;
  wasm.point(x*2/width-1,y*2/height-1);
  if(event.type==='pointerdown')wasm.tap(x,y);
 }
 document.addEventListener('pointermove',aim,{passive:true});
 document.addEventListener('pointerdown',aim,{passive:true});
 belt.onpointerdown=e=>{
  if(!active||!wasm||!e.isPrimary)return;
  belt.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,time:e.timeStamp};
  wasm.drag_belt(0,0,true);
 };
 belt.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  wasm.drag_belt(e.clientX-drag.x,(e.timeStamp-drag.time)/1000,true);
  drag.x=e.clientX;drag.time=e.timeStamp;
 };
 belt.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return;
  wasm.drag_belt(0,(e.timeStamp-drag.time)/1000,false);
  drag=null;
 };
 document.addEventListener('pointerleave',()=>wasm?.point(0,0));
 new ResizeObserver(measure).observe(canvas);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;schedule()}).observe($('.hero'));
 document.addEventListener('visibilitychange',schedule);
 $('dialog').addEventListener('close',schedule);
 skip.onclick=reset;
 document.addEventListener('keydown',e=>{if(active&&e.key==='Escape')reset()});
 replay.onclick=()=>{if(moving&&wasm&&!active){restoring=true;show()}};
 replay.disabled=true;
 if(active)show();else reset();
 clearTimeout(window.introFallback);
 document.fonts.load('700 20px Space').catch(()=>{}).then(()=>{measure();assetReady(1)});
 thumbnails.forEach((img,i)=>{
  img.decode().catch(()=>{}).then(()=>assetReady(i+2));
 });
 const ready=(async()=>{
  try{
   const response=await fetch('mew.wasm');
   if(!response.ok)throw new Error('Could not load motion module');
   const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
   wasm=instance.exports;
   replay.disabled=false;
   root.dataset.engine='rust';
   assetReady(0);measure();schedule();
   return wasm;
  }catch(error){
   console.warn('Motion is unavailable',error);
   reset();return null;
  }
 })();
 return {
  ready,get active(){return active&&!cover.classList.contains('leaving')},
  sceneReady(){assetReady(thumbnails.length+2)},
  motion(value){
   moving=value;canvas.hidden=!value;
   if(!value&&active)reset();
   if(value){measure();schedule()}
  }
 };
})();
