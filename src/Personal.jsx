let strengthReady=false;
function Strength({value}) {
  const [level,setLevel]=state(null);
  effect(()=>{
    if(!value){setLevel(null);return}
    const timer=setTimeout(()=>{
      if(!strengthReady) {
        zxcvbnOptions.setOptions({dictionary:{...dictionary,commonRu:["пароль","привет","йцукен","любовь","клавиатура","секрет"]},graphs:adjacencyGraphs});
        strengthReady=true;
      }
      setLevel(zxcvbn(value.slice(0,64)).score);
    },180);
    return ()=>clearTimeout(timer);
  },[value]);
  if(!value || level===null)return null;
  return <div className="strength" role="status" data-score={level}>
    <div>{[0,1,2,3,4].map(n=><i key={n} className={n<=level?"full":""}/>)}</div>
    {translate(["Очень слабый","Слабый","Средний","Надёжный","Очень надёжный"][level])}
  </div>;
}

let clearWebCopy;
async function copyPassword(password,seconds,notify) {
  try {
    if(desktop) {
      native("secret-copy:"+seconds+":"+password);
      return;
    }
    if(window.KystikAndroid?.copySecret) {
      window.KystikAndroid.copySecret(password,seconds);
    } else {
      await navigator.clipboard.writeText(password);
      clearWebCopy?.();
      let stopped=false;
      const timer=setTimeout(clear,seconds*1000);
      const expiry=setTimeout(stop,(seconds+180)*1000);
      function stop(){
        stopped=true;
        clearTimeout(timer);
        clearTimeout(expiry);
        window.removeEventListener("focus",clear);
      }
      async function clear(){
        if(!document.hasFocus()){
          window.addEventListener("focus",clear,{once:true});
          return;
        }
        try {
          const content=await navigator.clipboard.readText();
          if(!stopped && content===password) await navigator.clipboard.writeText("");
        }catch{
          notify(translate("Браузер не разрешил очистить буфер"));
        }finally{stop();if(clearWebCopy===stop)clearWebCopy=null}
      }
      clearWebCopy=stop;
    }
    notify(translate("Скопировано")+" · "+seconds+" "+translate("с"));
  }catch{notify(translate("Буфер обмена недоступен"))}
}

const thumbJobs=[];
let working=0;
function drainThumbs(){
  while(working<2 && thumbJobs.length){
    const job=thumbJobs.shift();
    if(job.signal.aborted)continue;
    working++;
    job.render().catch(()=>{}).finally(()=>{working--;drainThumbs()});
  }
}
function PhotoTile({entry,store,hidden,preview,title}){
  const [src,setSrc]=state("");
  const embedded=entry.thumb?.startsWith("data:image/jpeg;base64,") ? entry.thumb : "";
  effect(()=>{
    if(hidden || embedded || src)return;
    const controller=new AbortController();
    const signal=controller.signal;
    thumbJobs.push({signal,async render(){
      let plain=preview;
      if(!plain){
        const encrypted=await store.download(entry.id,signal,()=>{});
        signal.throwIfAborted();
        plain=await vault.decodeFile(entry,encrypted);
      }
      signal.throwIfAborted();
      const url=await thumbnail(plain);
      if(!signal.aborted)setSrc(url);
    }});
    drainThumbs();
    return ()=>controller.abort();
  },[entry.id,preview,hidden,embedded,src,store]);
  if(hidden)return <LockKeyhole aria-label={translate("Фото скрыто")}/>;
  return <>
    {embedded||src ? <img src={embedded||src} alt={title} title={title} decoding="async"/> : <Images aria-label={title}/>}
    {entry.pinned && <Pin className="photoPin"/>}
  </>;
}

const sharedPrefs=["accent","stars","scene","design","speed","brightness","glass","space","showClock","showDate","showStatus","seconds","typography","blur","round","size","motion","layout"];
function snapshotSettings(){
  const local={...defaults,...load("prefs",{})};
  const prefs=Object.fromEntries(sharedPrefs.filter(key=>key!=="scene" || local.scene!=="photo").map(key=>[key,local[key]]));
  return {prefs,lang:load("lang","ru"),tileOrder:load("tileOrder",[]),passwordOptions:load("passwordOptions",generatorDefaults)};
}
function applySettings(values){
  for(const key of ["prefs","lang","tileOrder","passwordOptions"]) {
    if(values[key]==null)continue;
    const value=key==="prefs" ? {...load("prefs",{}),...Object.fromEntries(sharedPrefs
      .filter(k=>Object.hasOwn(values.prefs,k)).map(k=>[k,values.prefs[k]]))} : values[key];
    localStorage.setItem("n-"+key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("kystik-preference",{detail:{key,value}}));
  }
}
function usePreferenceSync({session,current,save,run,remote,busy,refresh}){
  const store=session?.store;
  const sync=!!store?.client && remote;
  const pending=ref(null);
  const last=ref(null);
  const retryDelay=ref(0);
  const [changeCount,changed]=state(0);
  const received=session?.data.settings;
  effect(()=>{
    pending.current=null;
    last.current=null;
    retryDelay.current=0;
    if(!sync)return;
    function queue(event){
      if(event && !["prefs","lang","tileOrder","passwordOptions"].includes(event.detail))return;
      const settings=snapshotSettings();
      if(JSON.stringify(settings)===last.current && !pending.current)return;
      pending.current=settings;
      changed(n=>n+1);
    }
    if(!received)queue();
    window.addEventListener("kystik-change",queue);
    return ()=>window.removeEventListener("kystik-change",queue);
  },[store,sync]);
  effect(()=>{
    if(!sync||!received)return;
    const incoming=JSON.stringify(received);
    if(pending.current && JSON.stringify(pending.current)!==incoming)return;
    if(incoming!==last.current)applySettings(received);
    last.current=incoming;
  },[received,store,sync]);
  effect(()=>{
    if(!sync||busy||!pending.current)return;
    const timeout=setTimeout(()=>{
      const settings=pending.current;
      if(!settings || current.current!==session)return;
      run(async()=>{
        try {
          await save({...session.data,settings});
          retryDelay.current=0;
          if(pending.current===settings)pending.current=null;
        }catch{
          retryDelay.current=Math.min(60000,Math.max(3000,retryDelay.current*2));
          setTimeout(()=>{if(current.current?.store===store)refresh()},200);
        }
      });
    },retryDelay.current||700);
    return ()=>clearTimeout(timeout);
  },[changeCount,session,busy,sync]);
}
