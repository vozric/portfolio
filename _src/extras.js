const $=s=>document.querySelector(s);
const all=s=>document.querySelectorAll(s);
const root=document.documentElement;
let context,buffer,loading,enabled=false,moves=()=>false;
const voices=new Set();
const clips={
 tick:[.108,.151,.35,1],slide:[3.87,.233,.31,1.35],
 click:[2.64,.31,.29,1],lock:[2.65,.143,.3,.73],
 finish:[3.868,.96,.52,1],unlock:[3.872,1.04,.45,.77]
};
export function fx(name,pitch=1){
 if(!enabled||!buffer||context.state!=='running'||voices.size>6)return;
 const [offset,length,level,rate]=clips[name];
 const node=context.createBufferSource(),gain=context.createGain(),now=context.currentTime;
 node.buffer=buffer;
 node.playbackRate.value=rate*pitch;
 const duration=length/(rate*pitch);
 gain.gain.setValueAtTime(level,now);
 gain.gain.setValueAtTime(level,now+Math.max(.01,duration-.047));
 gain.gain.linearRampToValueAtTime(0,now+duration);
 node.connect(gain).connect(context.destination);
 voices.add(node);
 node.onended=()=>{voices.delete(node);node.disconnect();gain.disconnect()};
 node.start(now,offset,length);
}
function soundState(){
 all('.sound').forEach(b=>{
  b.setAttribute('aria-pressed',String(enabled));
  b.title=enabled?'Mute sound':'Turn on sound';
 });
}
async function toggleSound(){
 enabled=!enabled;soundState();
 if(!enabled){voices.forEach(v=>v.stop());return}
 try{
  context??=new AudioContext();
  await context.resume();
  loading??=fetch($('#sounds').src).then(r=>r.arrayBuffer()).then(bytes=>context.decodeAudioData(bytes));
  buffer=await loading;
  if(enabled)fx('click');
 }catch{
  enabled=false;loading=null;soundState();
  all('.sound').forEach(b=>b.title='Sound unavailable. Click to retry.');
 }
}

function cats(){
 let taps=0,notice;
 function pet(e){
  const button=e.currentTarget;
  const shape=button.classList.contains('face')?button:button.querySelector('svg');
  if(moves()){
   shape.getAnimations().forEach(a=>a.cancel());
   shape.animate([{scale:'1'},{scale:'1.25 .79',offset:.24},{scale:'.9 1.17',rotate:'-9deg',offset:.59},{scale:'1'}],{duration:385});
   const sparkle=document.createElement('i');
   sparkle.textContent='♥';sparkle.className='heart';button.append(sparkle);
   sparkle.animate([{transform:'translate(-50%,0) scale(.3)'},{offset:.37,opacity:1,transform:'translate(-20%,-15px) scale(1.1)'},{opacity:0,transform:'translate(-55%,-31px) scale(.7)'}],{duration:560,fill:'both'}).onfinish=()=>sparkle.remove();
  }
  taps++;
  if(taps!==5){fx('click',.82+taps*.15);return}
  taps=0;
  const red=root.classList.toggle('red');
  try{localStorage.setItem('mew-theme',red?'red':'lime')}catch{}
  document.dispatchEvent(new Event('mew:color'));fx('unlock');
  const status=$('#theme-status');
  status.textContent=red?'Red unlocked':'Back to lime';
  status.classList.add('visible');
  clearTimeout(notice);notice=setTimeout(()=>status.classList.remove('visible'),1600);
  if(moves()){
   const r=button.getBoundingClientRect(), x=r.x+r.width/2,y=r.y+r.height/2;
   const ring=document.createElement('i');ring.className='wave-ring';
   ring.style.left=x+'px';ring.style.top=y+'px';document.body.append(ring);
   ring.animate([{transform:'scale(.05)',opacity:.85},{transform:'scale(1)',opacity:0}],{duration:750,easing:'ease-out',fill:'both'}).onfinish=()=>ring.remove();
  }
 }
 all('.pet').forEach(b=>b.onclick=pet);
 const gaze=all('.gaze');
 document.addEventListener('pointermove',e=>{
  if(!moves()||e.pointerType==='touch')return;
  gaze.forEach(el=>{
   const r=el.closest('button').getBoundingClientRect();
   if(r.bottom<0||r.top>innerHeight)return;
   const x=Math.tanh((e.clientX-r.left-r.width/2)/260)*3;
   const y=Math.tanh((e.clientY-r.top-r.height/2)/230)*3;
   el.setAttribute('transform','translate('+x+' '+y+')');
  });
 },{passive:true});
}

let lockTimer,chosen=null;
export function resetDemo(){
 clearTimeout(lockTimer);chosen=null;
 $('.game').classList.remove('confirmed','blue');
 $('.finish').hidden=true;$('.mode-panel').inert=false;
 $('.lock-status').textContent='';
 $('.team').classList.remove('shake');
}
function modes(){
 const game=$('.game'),finish=$('.finish'),again=$('.again');
 for(const button of all('.mode')){
  button.onpointerenter=e=>{if(e.pointerType==='mouse')fx('tick')};
  button.onclick=()=>{
   const choice=button.dataset.choice;
   if(!choice){
    fx('lock');clearTimeout(lockTimer);button.classList.add('shake');
    $('.lock-status').textContent='Team Match is locked';
    lockTimer=setTimeout(()=>{button.classList.remove('shake');$('.lock-status').textContent=''},1250);
    return;
   }
   if(chosen)return;
   chosen=button;
   fx('finish');clearTimeout(lockTimer);$('.lock-status').textContent='';
   $('.result h3').textContent=choice+' Match';
   game.classList.toggle('blue',choice==='Ranked');
   game.classList.add('confirmed');
   finish.hidden=false;
   $('.mode-panel').inert=true;
   again.focus({preventScroll:true});
  };
 }
 again.onclick=()=>{
  const button=chosen;
  resetDemo();button?.focus({preventScroll:true});fx('slide');
 };
}

function calculator(){
 const modal=$('#estimate'), input=$('#frames'),total=$('#total'),hint=$('.quote small');
 const [minus,plus]=all('.stepper button');
 const fmt=new Intl.NumberFormat('en-US');
 let frame=0,current=2000;
 function update(){
  cancelAnimationFrame(frame);
  const qty=input.valueAsNumber;
  const rate=Number($('input[name=service]:checked').value);
  minus.disabled=!Number.isFinite(qty)||qty<=1;
  plus.disabled=qty>=Number.MAX_SAFE_INTEGER/rate;
  if(!input.validity.valid||!Number.isSafeInteger(qty*rate)){
   total.textContent='—';hint.textContent='Enter a whole number of frames, starting at 1.';return;
  }
  const target=qty*rate,from=current,start=performance.now();
  hint.textContent=fmt.format(qty)+(qty===1?' frame':' frames')+' × R$ '+fmt.format(rate);
  function render(t){
   const p=moves()?Math.min(1,Math.max(0,(t-start)/260)):1;
   current=p===1?target:Math.round(from+(target-from)*(1-(1-p)**3));
   total.textContent='R$ '+fmt.format(current)+'+';
   if(p<1)frame=requestAnimationFrame(render);
  }
  render(start);
 }
 $('#calculate').onclick=()=>{modal.showModal();update();fx('slide')};
 $('#estimate .close').onclick=()=>modal.close();
 modal.addEventListener('click',e=>{
  const b=modal.getBoundingClientRect();
  if(e.target===modal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))modal.close();
 });
 modal.onclose=()=>{cancelAnimationFrame(frame);fx('tick')};
 modal.oninput=update;
 modal.onchange=e=>{if(e.target.type==='radio')fx('click')};
 function step(n){
  input.value=String(Math.max(1,Math.trunc(input.valueAsNumber||0)+n));
  fx('tick',n>0?1.1:.9);update();
 }
 minus.onclick=()=>step(-1);plus.onclick=()=>step(1);
}
export function setupExtras(allow){
 moves=allow;
 all('.sound').forEach(b=>b.onclick=toggleSound);
 cats();modes();calculator();
 $('.replay').addEventListener('click',()=>fx('slide'));
 $('.skip').addEventListener('click',()=>fx('tick'));
}
