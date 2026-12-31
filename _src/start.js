import {setupExtras,fx,resetDemo} from './extras.js';
const $=s=>document.querySelector(s);
const surface=$('.surface'), dialog=$('#viewer'), thumbs=[...document.querySelectorAll('.thumbs button')];
const projects=thumbs.map(btn=>({title:btn.title,src:btn.dataset.large,small:btn.firstElementChild.src,alt:btn.firstElementChild.alt,image:btn.firstElementChild}));
const prefers=matchMedia('(prefers-reduced-motion: reduce)');
let index=0,motion=!prefers.matches,engine,gesture,skip=false;
function setMotion(value){
 motion=value;
 document.documentElement.classList.toggle('still',!value);
 window.mewRun?.motion(value);
 engine?.refresh();
}
setMotion(motion);
prefers.addEventListener('change',e=>setMotion(!e.matches));
const original=$('.original'), game=$('.game'), swap=$('.swap'), tones=['#1a5f9b','#7e4088','#08477c','#6248a1'];
$('.count .total').textContent=String(projects.length).padStart(2,'0');
let art;
function fullSize(live=index===0){
 const p=projects[index];$('#viewer strong').textContent=p.title;
 resetDemo();
 dialog.style.setProperty('--glow',tones[index]);
 original.alt=p.alt;original.src=p.src;
 original.hidden=live;game.hidden=!live;
 swap.hidden=index!==0;swap.textContent=live?'Screenshot':'Try it';
 if(live){
  if(!art){
   game.style.setProperty('--art','url("'+p.src+'")');
   art=new Image();
   art.onload=()=>game.style.setProperty('--art','url("'+art.src+'")');
   art.src=game.dataset.art;
  }
  requestAnimationFrame(fit);
 }
 if(motion&&dialog.open){
  $('.media').animate([{opacity:.35,transform:'scale(.975)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});
  $('.viewer-cat').animate([{translate:'0 0'},{translate:'0 -7px',rotate:'-12deg'},{translate:'0 0'}],{duration:335});
 }
}
function fit(){
 if(game.hidden||!dialog.open)return;
 const scale=Math.min(game.clientWidth/867,game.clientHeight/652);
 game.style.setProperty('--fit',scale);
}
new ResizeObserver(fit).observe(game);
swap.onclick=()=>{fx('click');fullSize(game.hidden)};
function select(target,direction){
 const next=(target+projects.length)%projects.length, prev=index;
 index=next;
 const p=projects[index];
 $('.controls h2').textContent=p.title;
 $('.count span').textContent=String(index+1).padStart(2,'0');
 $('.ambient').style.setProperty('--aura',tones[index]);
 $('.fallback img').src=p.small;
 $('.try').hidden=index!==0;
 surface.setAttribute('aria-label',index===0?'Try Play Menu':'Open '+p.title+' at full size');
 if(prev!==index)fx('slide');
 thumbs.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(index===i)));
 if(dialog.open) fullSize();
 if(prev!==index)engine?.switchTo(index,direction || Math.sign(index-prev));
}
select(0);
function openPreview(live){
 if(skip||dialog.open)return;
 const from=surface.getBoundingClientRect();
 fullSize(live);dialog.showModal();fit();engine?.refresh();fx('slide');
 if(!motion)return;
 const to=dialog.getBoundingClientRect();
 const dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;
 dialog.animate([{opacity:.28,transform:'translate('+dx+'px,'+dy+'px) perspective(1100px) rotateY(-13deg) rotateZ(-2deg) scale('+from.width/to.width+')'},{opacity:1,transform:'none'}],{duration:470,easing:'cubic-bezier(.17,.85,.21,1)'});
}
surface.onclick=()=>openPreview(index===0);$('.maximize').onclick=()=>openPreview(false);
$('.try').onclick=()=>openPreview(true);
$('#viewer .close').onclick=$('.game-x').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>{resetDemo();engine?.switchTo(index,1,true);fx('tick')});
setupExtras(()=>motion);
thumbs.forEach((btn,i)=>btn.onclick=()=>select(i));
for(const btn of document.querySelectorAll('.prev,.next')){
 const n=btn.classList.contains('next')?1:-1;btn.onclick=()=>select(index+n,n);
}
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||window.mewRun?.active||$('#estimate').open)return;
 const bounds=surface.getBoundingClientRect();
 if(!dialog.open&&(bounds.bottom<0||bounds.top>innerHeight))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();const step=e.key==='ArrowRight'?1:-1; select(index+step,step);
  if(thumbs.includes(document.activeElement))thumbs[index].focus({preventScroll:true});
 }
});
for(const el of [surface,original]){
 el.ondragstart=()=>false;
 el.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  skip=false;gesture={x:e.clientX,id:e.pointerId};el.setPointerCapture(e.pointerId);
 };
 el.onpointermove=e=>{
  if(gesture?.id===e.pointerId&&!dialog.open)engine?.drag((e.clientX-gesture.x)/surface.clientWidth);
 };
 el.onpointerup=e=>{
  if(gesture?.id!==e.pointerId)return;
  const diff=e.clientX-gesture.x;gesture=null;engine?.drag(0);
  if(Math.abs(diff)>32){
   skip=true;setTimeout(()=>skip=false,180);
   const step=diff>0?-1:1;select(index+step,step);
  }
 };
 el.onpointercancel=()=>{gesture=null;engine?.drag(0)};
}
if('IntersectionObserver' in window){
 const format=new Intl.NumberFormat('en-US');
 const prices=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting,intersectionRatio} of entries){
   if(!isIntersecting||intersectionRatio<0.2)continue;
   prices.unobserve(target);
   if(!motion)continue;
   const total=Number(target.textContent.replaceAll(',',''));
   const start=performance.now();
   function count(now){
    const t=motion?Math.min(1,Math.max(0,(now-start)/900)):1;
    target.textContent=format.format(Math.floor(total*t*(2-t)));
    if(t<1)requestAnimationFrame(count);
   }
   count(start);
  }
 },{threshold:0.2});
 function watchPrices(){
  document.querySelectorAll('.amount .value').forEach(el=>prices.observe(el));
 }
 if(window.mewRun?.active)document.addEventListener('mew:open',watchPrices,{once:true});
 else watchPrices();
 const reveal=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   if(motion)entry.target.animate([{opacity:.1,transform:'translateY(46px) rotateX(-11deg)'},{opacity:1,transform:'none'}],
    {duration:680,delay:entry.target.matches('article:nth-child(2)')?80:0,easing:'cubic-bezier(.2,.82,.2,1)',fill:'backwards'});
   reveal.unobserve(entry.target);
  });
 },{threshold:.12});
 document.querySelectorAll('article,.review').forEach(el=>reveal.observe(el));
}
async function init(){
 const intro=window.mewRun;
 try{
  const wasm=await intro?.ready;
  if(!wasm)return;
  const deck=await import('./deck.js');
  engine=await deck.createDeck($('#stage'),projects,()=>motion,()=>dialog.open||intro.active,wasm);
  engine.switchTo(index,1,true);
  $('.fallback').style.display='none';
  document.addEventListener('mew:open',engine.refresh);
 }catch(e){console.warn('3D unavailable. Using image viewer.',e)}
 finally{intro?.sceneReady()}
}
init();
