import {translate as t} from "./language";

const host=window.chrome?.webview;
const slot="kystik.quick.v1";
export const supported=!!(host||window.KystikAndroid?.deviceSeal);
const failed=()=>Error(t("Быстрый вход недоступен. Войдите заново."));
const channel=(mode,text)=>{
  if(window.KystikAndroid?.deviceSeal)return window.KystikAndroid.deviceSeal(mode,text);
  if(!host)throw failed();
  return new Promise((resolve,reject)=>{
    const id=crypto.randomUUID();
    function finish(value){
      clearTimeout(timer);
      host.removeEventListener("message",receive);
      if(value)resolve(value);else reject(failed());
    }
    function receive({data}){if(data?.deviceRequest===id)finish(data.result)}
    const timer=setTimeout(()=>finish(null),8000);
    host.addEventListener("message",receive);
    host.postMessage("quick:"+id+":"+mode+":"+text);
  });
};
const tokens=auth=>({access_token:auth.access_token,refresh_token:auth.refresh_token});
let packet=null,active=null,watch=null,chain=Promise.resolve(),generation=0;
let release;
function claim(){
  if(!navigator.locks||release)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    navigator.locks.request(slot,{ifAvailable:true},lock=>{
      if(!lock){reject(Error(t("Быстрый вход уже открыт в другом окне")));return}
      return new Promise(done=>{release=done;resolve()});
    }).catch(reject);
  });
}
function persist(){
  const rev=generation;
  const snapshot=JSON.stringify(packet);
  chain=chain.catch(()=>{}).then(async()=>{
    if(rev!==generation)return;
    const value=await channel("seal",snapshot);
    if(!value)throw failed();
    if(rev===generation)localStorage.setItem(slot,value);
  });
  return chain;
}
export function clear(){
  generation++;
  watch?.unsubscribe();watch=null;
  packet=null;active=null;
  if(release||!navigator.locks)localStorage.removeItem(slot);
  release?.();release=null;
}
export function pending(){return supported&&!!localStorage.getItem(slot)}
export async function restore(){
  if(!pending())return;
  await claim();
  try{
    const record=JSON.parse(await channel("open",localStorage.getItem(slot)));
    if(!record?.pin?.wrapped||!record.master?.wrapped||!Number.isInteger(record.failures)||record.failures<0||record.failures>=5||
      (record.owner&&!record.tokens?.refresh_token))throw failed();
    packet=record;
    return {pin:record.pin,remote:!!record.owner,attempts:record.failures,box:record.master};
  }catch{clear();throw failed()}
}
export async function attach(store,notify){
  if(!store.client||!packet)return;
  if(store.owner!==packet.owner)throw failed();
  const rev=generation;
  const {data,error}=await store.client.auth.getSession();
  if(rev!==generation)return;
  if(error||!data?.session)throw failed();
  watch?.unsubscribe();
  active=store;
  packet.tokens=tokens(data.session);
  watch=store.client.auth.onAuthStateChange((event,auth)=>{
    if(!packet||active!==store||generation!==rev)return;
    if(event==="SIGNED_OUT"){clear();return}
    if(!auth||auth.user?.id!==packet.owner||packet.tokens.refresh_token===auth.refresh_token)return;
    packet.tokens=tokens(auth);
    persist().catch(()=>{if(rev===generation){clear();notify(failed().message)}});
  }).data.subscription;
  await persist();
}
export async function enable(session,pin,notify){
  if(!supported)return;
  await claim();
  generation++;
  watch?.unsubscribe();watch=null;
  const {wrapped,salt}=session.row.box;
  packet={master:{wrapped,salt},pin,owner:session.store.owner||null,failures:0};
  try{
    if(packet.owner)await attach(session.store,notify);
    else await persist();
  }catch(e){clear();throw e}
}
export async function count(value){
  if(!packet)return;
  packet.failures=value;
  await persist();
}
export function credentials(){
  if(!packet?.tokens)throw failed();
  return [packet.owner,packet.tokens];
}