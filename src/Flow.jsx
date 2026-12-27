import "./flow.css";
import { History, Pause, Link2Off } from "lucide-react";

function NumberBox({value,commit,min,max,label,suffix=""}){
 const [draft,set]=state(null);
 function finish(e){
   const text=e.currentTarget.value.trim().replace(",",".");
   const next=Number(text);
   set(null);
   if(text&&Number.isFinite(next)&&next!==value)commit(Math.min(max,Math.max(min,Number.isInteger(max)&&Number.isInteger(min)?Math.round(next):Math.round(next*100)/100)));
 }
 return <label className="num"><input inputMode="decimal" aria-label={label} maxLength={6} value={draft??String(value)}
   onChange={e=>set(e.target.value)} onFocus={e=>e.target.select()} onBlur={finish}
   onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur()} if(e.key==="Escape"){e.stopPropagation();set(null);e.currentTarget.value=value;e.currentTarget.blur()}}}/>{suffix}</label>
}

function SecretHistory({item,put,run,busy,notify}){
 const [pick,set]=state(-1);
 const rows=item.history||[];
 if(!rows.length)return null;
 return <details className="prior" onToggle={()=>set(-1)}>
  <summary><History/>{translate("История паролей")} · {rows.length}</summary>
  {rows.map((entry,i)=><div className="row" key={i}>
    <small>{stamp(entry.date)}</small><span className="spacer"/>
    {pick===i ? <><button disabled={busy} onClick={()=>set(-1)}>{translate("Отмена")}</button>
    <button className="primary" disabled={busy} onClick={()=>run(async()=>{
      await put({...item,body:entry.body});set(-1);notify(translate("Пароль восстановлен"));
    })}>{translate("Подтвердить")}</button></> :
    <button disabled={busy} onClick={()=>set(i)}>{translate("Восстановить")}</button>}
  </div>)}
  <small>{translate("Меняется только запись в Kystik.")}</small>
 </details>
}

const dropOrigin="https://kystik-drop-a7219.velvetraspberry65.chatgpt.site";
async function createDrop(store,file){
 const signed=await store.link(file.id);
 const ticket=uuid();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ticket))),n=>n.toString(16).padStart(2,"0")).join("");
 const {key,blob}=await vault.encodeFile(new Blob([JSON.stringify({signed,title:file.title,key:file.key})]));
 const envelope=vault.base64(new Uint8Array(await blob.arrayBuffer()));
 const {error}=await store.client.from("kystik_drops").upsert({owner:store.owner,file_id:file.id,digest,envelope,expires:new Date(Date.now()+3550000).toISOString()},{onConflict:"owner,file_id"});
 if(error)throw error;
 return dropOrigin+"/#"+ticket+"."+key.replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}
async function revokeDrop(store,id){
 const {error}=await store.client.from("kystik_drops").delete().eq("file_id",id);
 if(error)throw error;
}

function deviceKey(){
 const id=window.kystikDevice||load("device23",null)||uuid();
 if(!window.kystikDevice)localStorage.setItem("n-device23",JSON.stringify(id));
 return id;
}
function useDevices(store,notify,logout){
 effect(()=>{
   if(!store?.client)return;
   let stopped=false,working=false,registered=false;
   const client=store.client, id=deviceKey(), key="known-"+store.owner;
   const platform=desktop?"Windows":/Android/.test(navigator.userAgent)?"Android":/iPhone|iPad/.test(navigator.userAgent)?"iOS":/Macintosh/.test(navigator.userAgent)?"macOS":/Windows/.test(navigator.userAgent)?"Windows":/Linux/.test(navigator.userAgent)?"Linux":"Web";
   async function check(){
    if(working||stopped)return;
    working=true;
    try{
     const active=await client.rpc("kystik_session_active");
     if(stopped)return;
     if(active.data===false){logout();notify(translate("Сеанс завершён"));return}
     if(active.error)return;
     if(!registered){
       const {error}=await client.rpc("kystik_register",{device_id:id,platform});
       if(error||stopped)return;
       registered=true;
     }
     const {data,error}=await client.from("kystik_devices").select("device_key,system_name,first_seen").order("first_seen");
     if(error||!data?.length||stopped)return;
     const previous=load(key,null);
     const fresh=data.filter(row=>row.device_key!==id&&previous&&!previous.includes(row.device_key));
     localStorage.setItem("n-"+key,JSON.stringify(data.map(r=>r.device_key)));
     if(fresh.length){
       const label=fresh.map(row=>row.system_name+" "+row.device_key.slice(0,6)).join(", ");
       const message=translate("Вход с нового устройства")+" · "+label;
       notify(message,12000);
       if(desktop)native("device-alert");
     }
    }catch{}finally{working=false}
   }
   check();
   const interval=setInterval(check,20000);
   window.addEventListener("focus",check);
   return ()=>{stopped=true;clearInterval(interval);window.removeEventListener("focus",check)};
 },[store]);
}
function useMouseNavigation(session,page,modal,setModal,go,busy){
 const nav=ref({pages:["home"],at:0});
 effect(()=>{
  const n=nav.current;
  if(!session){nav.current={pages:["home"],at:0};return}
  if(n.pages[n.at]!==page){
   n.pages=n.pages.slice(0,n.at+1).concat(page).slice(-60);
   n.at=n.pages.length-1;
  }
 },[page,!!session]);
 effect(()=>{
  function move(e){
   if(e.button!==3&&e.button!==4)return;
   e.preventDefault();
   if(e.type!=="mouseup"||busy||document.querySelector("dialog[open]"))return;
   if(modal){if(e.button===3)setModal("");return}
   if(!session)return;
   const n=nav.current,next=n.at+(e.button===3?-1:1);
   if(n.pages[next])go(n.pages[n.at=next]);
  }
  const events=["mousedown","mouseup","auxclick"];
  events.forEach(name=>window.addEventListener(name,move,true));
  return ()=>events.forEach(name=>window.removeEventListener(name,move,true));
 });
}

function ExternalPrompt(){
 const dialog=ref();
 const [request,set]=state(null);
 effect(()=>{
  function message({data}){if(data?.external)set(data)}
  desktop?.addEventListener("message",message);
  return ()=>desktop?.removeEventListener("message",message);
 },[]);
 effect(()=>{if(request)dialog.current.showModal()},[request]);
 return <dialog ref={dialog} className="externalPrompt" onClose={()=>set(null)}>
  <ExternalLink/><h3>{translate("Открыть в браузере?")}</h3>
  <p dir="ltr">{request?.external}</p>
  <div className="actions"><button autoFocus onClick={()=>dialog.current.close()}>{translate("Отмена")}</button>
  <button className="primary" onClick={()=>{native("external:"+request.token);dialog.current.close()}}>{translate("Открыть")}</button></div>
 </dialog>
}