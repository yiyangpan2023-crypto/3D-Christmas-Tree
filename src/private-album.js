// Photos, captions and the custom letter are encrypted before publication.
export const PHOTOS = [];
const label = new TextEncoder().encode('Christmas 2026');
function decode64(s) { const normal=s.replace(/-/g,'+').replace(/_/g,'/'); return Uint8Array.from(atob(normal.padEnd(Math.ceil(normal.length/4)*4,'=')), c=>c.charCodeAt(0)); }
export async function unlockAlbum(secret) {
  if(!/^[A-Za-z0-9_-]{43}$/.test(secret||'')) throw new Error('请使用完整的专属链接');
  if(!crypto.subtle) throw new Error('请通过 HTTPS 或新版浏览器开启');
  const key=await crypto.subtle.importKey('raw',decode64(secret),{name:'AES-GCM'},false,['decrypt']);
  const base=Array.from({length:17},(_,i)=>new URL(`album/part-${String(i).padStart(2,'0')}`,document.baseURI));
  const chunks=await Promise.all(base.map(async url=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error('相册加载失败，请刷新再试');return new Uint8Array(await r.arrayBuffer());}));
  const pack=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let pos=0;for(const c of chunks){pack.set(c,pos);pos+=c.length;}
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:pack.slice(0,12),additionalData:label},key,pack.slice(12));
  const data=JSON.parse(new TextDecoder().decode(plain));
  if(!Array.isArray(data.photos)||data.photos.length!==27) throw new Error('相册数据不完整');
  PHOTOS.splice(0,PHOTOS.length,...data.photos.map(({jpeg,...item})=>({...item,src:URL.createObjectURL(new Blob([decode64(jpeg)],{type:'image/jpeg'}))})));
  return data;
}
