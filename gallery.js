'use strict';
const gate = document.getElementById('gate');
const statusText = document.getElementById('status');
const modalError = (reason) => {
  statusText.textContent = reason;
  document.getElementById('again').hidden = false;
};
document.getElementById('again').onclick = () => location.reload();
addEventListener('hashchange', () => location.reload());

async function openGallery() {
  const part = location.hash.slice(1);
  if (!/^[A-Za-z0-9_-]{43}$/.test(part)) {
    statusText.textContent = 'Open de volledige deellink, inclusief alles na het #-teken.';
    return;
  }
  if (!globalThis.crypto?.subtle) {
    modalError('Open de link in een recente versie van Safari, Chrome, Edge of Firefox via HTTPS.');
    return;
  }
  const bytes = Uint8Array.from(atob(part.replace(/-/g,'+').replace(/_/g,'/')+'='), c=>c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
  async function getFile(name) {
    if(!/^(?:index|[0-9]+)\.bin$/.test(name)) throw new Error('Invalid asset');
    const req = await fetch('images/'+name, {credentials:'omit', referrerPolicy:'no-referrer',redirect:'error'});
    if (!req.ok) throw new Error('Missing asset');
    const buf = new Uint8Array(await req.arrayBuffer());
    return crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)}, key, buf.slice(12));
  }
  const {meta,palette} = JSON.parse(new TextDecoder().decode(await getFile('index.bin')));
  const cache = new Map();
  let currentRequest = 0;
  async function display(name) {
    const id = ++currentRequest;
    const message = document.getElementById('loading');
    const retry = document.getElementById('retry');
    message.hidden = false;
    retry.hidden = true;
    photo.style.visibility = 'hidden';
    $('save').removeAttribute('href');
    $('save').hidden = true;
    try {
      if (!cache.has(name)) {
        const buf = await getFile(name);
        if(id !== currentRequest) return;
        cache.set(name, URL.createObjectURL(new Blob([buf], {type:'image/webp'})));
      }
      if(id !== currentRequest) return;
      photo.src = cache.get(name);
      await photo.decode();
      if(id !== currentRequest) return;
      photo.style.visibility = 'visible';
      message.hidden = true;
      $('save').href = photo.src;
      $('save').hidden = false;
    } catch {
      if(id !== currentRequest) return;
      message.hidden = true;
      retry.hidden = false;
      retry.onclick = () => display(name);
    }
  }
  gate.hidden = true;
  document.querySelector('main').hidden = false;

const $=id=>document.getElementById(id),stage=$('stage'),plane=$('canvas'),photo=$('photo'),files=$('files'),strip=$('strip');
let selected=0,base=false,magnification=1,drag=null,ignore=false;
const fmt=i=>(i+1).toString().padStart(2,'0');
function zoom(m,x=.5,y=.5){
 const cx=(stage.scrollLeft+x*stage.clientWidth)/plane.offsetWidth,cy=(stage.scrollTop+y*stage.clientHeight)/plane.offsetHeight;
 magnification=Math.min(5,Math.max(1,m));plane.style.width=plane.style.height=(100*magnification)+'%';stage.dataset.big=magnification>1?'yes':'no';
 stage.scrollLeft=cx*plane.offsetWidth-stage.clientWidth*.5;stage.scrollTop=cy*plane.offsetHeight-stage.clientHeight*.5;
 $('size').textContent=Math.round(100*magnification)+'%';$('minus').disabled=magnification<=1;$('plus').disabled=magnification>=5;
}
function setMode(current){
 const a=meta[selected];base=!!(a.unlit&&current);void display(base?a.unlit:a.lit);photo.alt=a.title+(base?' base colour':' with lighting');
 $('base').disabled=!a.unlit;$('base').setAttribute('aria-pressed',String(base));$('lit').setAttribute('aria-pressed',String(!base));
 $('save').download='Ludra-'+a.file+(base?'-base':'')+'.webp';
 $('note').textContent=(base?'The base texture shows the underlying paint before light and glow. The last two samples show the lit crystal.':a.unlit?'Choose Base colour to see this angle without lighting and glow. The last two samples show the lit crystal.':'This angle is available with lighting only. The last two samples show the lit crystal.');
}
function view(i){
 selected=(i+meta.length)%meta.length;const a=meta[selected];files.value=selected;$('pos').textContent=fmt(selected)+' / '+meta.length;
 $('view').textContent=a.title;$('tag').textContent=a.body?'Wings hidden for clarity':'Eternal Ludra';$('guide').textContent=a.note;
 setMode(base);zoom(1);Array.from(strip.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===selected)));
 const active=strip.children[selected];strip.scrollLeft+=active.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-active.offsetWidth)/2;
}
meta.forEach((a,i)=>{files.add(new Option(fmt(i)+'   '+a.title,i));const b=document.createElement('button'),img=new Image();img.loading='lazy';img.src=a.thumb;img.alt='';b.append(img,fmt(i)+'  '+a.title);b.onclick=()=>view(i);strip.append(b)});
palette.forEach(([hex,label])=>{const box=document.createElement('div'),c=document.createElement('span'),code=document.createElement('code');c.style.background='#'+hex;code.textContent='#'+hex;box.append(c,label,code);$('palette').append(box)});
$('prev').onclick=()=>view(selected-1);$('next').onclick=()=>view(selected+1);files.onchange=()=>view(Number(files.value));$('base').onclick=()=>setMode(true);$('lit').onclick=()=>setMode(false);
$('bg').onchange=()=>stage.style.background=$('bg').value;
$('plus').onclick=()=>zoom(magnification+.5);$('minus').onclick=()=>zoom(magnification-.5);$('fit').onclick=()=>zoom(1);
plane.onclick=e=>{if(ignore){ignore=false;return}const r=stage.getBoundingClientRect();if(magnification>1)zoom(1);else zoom(2.5,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)};
plane.onpointerdown=e=>{ignore=false;if(magnification===1||e.pointerType==='touch'||e.button!==0)return;drag=[e.clientX,e.clientY,stage.scrollLeft,stage.scrollTop];plane.setPointerCapture(e.pointerId)};
plane.onpointermove=e=>{if(!drag)return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.abs(dx)+Math.abs(dy)>4)ignore=true;stage.scrollLeft=drag[2]-dx;stage.scrollTop=drag[3]-dy};
plane.onpointercancel=plane.onpointerup=()=>drag=null;
document.onkeydown=e=>{if(e.target.tagName==='SELECT')return;if(e.key==='ArrowRight')view(selected+1);if(e.key==='ArrowLeft')view(selected-1);if(e.key==='Escape')zoom(1)};view(0)

}
openGallery().catch(() => modalError("De galerij kon niet openen. Controleer je verbinding en gebruik de volledige deellink."));
