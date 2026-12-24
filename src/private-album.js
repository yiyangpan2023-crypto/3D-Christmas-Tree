// Photos, captions and the custom letter are encrypted before publication.
export const PHOTOS = [];
const enc = new TextEncoder();
const label = enc.encode('Christmas 2026');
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
  const revisionFiles=Array.from({length:4},(_,i)=>new URL(`album/revision-${String(i).padStart(2,'0')}`,document.baseURI));
  const revisionChunks=await Promise.all(revisionFiles.map(async url=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw new Error('专属礼物加载失败');return new Uint8Array(await r.arrayBuffer());}));
  const revisionPack=new Uint8Array(revisionChunks.reduce((n,c)=>n+c.length,0));let q=0;for(const c of revisionChunks){revisionPack.set(c,q);q+=c.length;}
  const revisionPlain=await crypto.subtle.decrypt({name:'AES-GCM',iv:revisionPack.slice(0,12),additionalData:enc.encode('Christmas 2026 revision 2')},key,revisionPack.slice(12));
  const revision=JSON.parse(new TextDecoder().decode(revisionPlain));
  data.photos.push(...revision.extraPhotos);
  const end=50;
  const extras=await Promise.all(Array.from({length:end-30},(_,i)=>i+31).map(async n=>{
    const r=await fetch(new URL(`album/extra-${n}`,document.baseURI),{cache:'no-cache'});if(!r.ok)throw new Error('回忆照片加载失败');
    const pack=new Uint8Array(await r.arrayBuffer());
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:pack.slice(0,12),additionalData:enc.encode(`Christmas 2026 extra ${n}`)},key,pack.slice(12));
    return JSON.parse(new TextDecoder().decode(plain));
  }));data.photos.push(...extras);Object.assign(data,{heading:revision.heading,salutation:revision.salutation,letter:revision.letter,sign:revision.sign,signline:revision.signline,cover:URL.createObjectURL(new Blob([decode64(revision.cover)],{type:'image/webp'}))});
  const titleResponse=await fetch(new URL('album/titles-v1',document.baseURI),{cache:'no-cache'});if(!titleResponse.ok)throw new Error('标题加载失败');
  const titlesPack=new Uint8Array(await titleResponse.arrayBuffer());
  const titlesPlain=await crypto.subtle.decrypt({name:'AES-GCM',iv:titlesPack.slice(0,12),additionalData:enc.encode('Christmas 2026 title overrides')},key,titlesPack.slice(12));
  const titles=JSON.parse(new TextDecoder().decode(titlesPlain));for(const photo of data.photos) if(titles[photo.id])photo.title=titles[photo.id];
  const coverResponse=await fetch(new URL('album/cover-v2',document.baseURI),{cache:'no-cache'});if(!coverResponse.ok)throw new Error('封面加载失败');
  const coverPack=new Uint8Array(await coverResponse.arrayBuffer());
  const coverBytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:coverPack.slice(0,12),additionalData:enc.encode('Christmas 2026 cover v2')},key,coverPack.slice(12));
  URL.revokeObjectURL(data.cover);data.cover=URL.createObjectURL(new Blob([coverBytes],{type:'image/jpeg'}));
  const codaResponse=await fetch(new URL('album/letter-coda-v1',document.baseURI),{cache:'no-cache'});if(!codaResponse.ok)throw new Error('信件加载失败');
  const codaPack=new Uint8Array(await codaResponse.arrayBuffer());
  const codaBytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:codaPack.slice(0,12),additionalData:enc.encode('Christmas 2026 letter coda')},key,codaPack.slice(12));data.letter.push(new TextDecoder().decode(codaBytes));
  PHOTOS.splice(0,PHOTOS.length,...data.photos.map(({jpeg,...item})=>({...item,src:URL.createObjectURL(new Blob([decode64(jpeg)],{type:'image/jpeg'}))})));
  return data;
}
