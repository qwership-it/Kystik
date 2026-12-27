const version="v2.6.0";
const githubReleases="https://github.com/qwership-it/Kystik/releases";
const installedNotes="Перенос программ и папок Windows доступен на экране входа и в инструментах. Добавлена проверка файлов после копирования.";
const updateLabels={checking:"Проверяю обновления…",current:"Установлена последняя версия",ahead:"Локальная сборка новее опубликованной",private:"Релиз закрыт или ещё не опубликован",unavailable:"Ошибка проверки. Проверьте сеть и повторите.",client:"Для установки нужен GitHub CLI",ready:"Доступно обновление",installed:"Перезапустите Kystik"};
let updateState="";
function updateStatus(key){
  updateState=key;
  window.dispatchEvent(new Event("kystik-update-state"));
}
function UpdateCheck(){
  const [status,set]=state(updateState);
  effect(()=>{
    const update=()=>set(updateState);
    window.addEventListener("kystik-update-state",update);
    return ()=>window.removeEventListener("kystik-update-state",update)
  },[]);
  return <div className="checkPanel">
    <button disabled={status==="checking"} onClick={()=>window.dispatchEvent(new Event("kystik-check"))}>
      <RefreshCw className={status==="checking"?"checking":""}/>{translate(status==="checking"?updateLabels.checking:"Проверить обновления")}
    </button>
    {status&&status!=="checking"&&<small key={status} role="status">{translate(updateLabels[status]||updateLabels.unavailable)}</small>}
  </div>
}

function UpdateNotice({prefs,config,notify}){
  const [offer,setOffer]=state(null);
  const [pending,setPending]=state(false);
  const [installed,setInstalled]=state(false);
  const [read,markRead]=useSetting("releaseRead","");
  const panel=ref();
  const manual=ref(false);
  const checking=ref(false);
  const downloading=ref(false);
  function open(){
    if(!panel.current.open)panel.current.showModal();
    markRead(version);
  }
  effect(()=>{native("accent:"+prefs.accent)},[prefs.accent]);
  effect(()=>{
    let active=true;
    async function check(){
      if(checking.current || downloading.current || installed)return;
      checking.current=true;
      if(manual.current)updateStatus("checking");
      if(desktop){native("update-check");return}
      try {
        const response=await fetch(config.url+"/rest/v1/rpc/kystik_changelog",{method:"POST",signal:AbortSignal.timeout(16000),
          headers:{apikey:config.anon,"Content-Type":"application/json"},body:"{}"});
        if(!response.ok)throw Error();
        const release=await response.json();
        if(!active)return;
        if(!Number.isInteger(release?.number))throw Error();
        if(release.number>20600 && /^v\d+\.\d+\.\d+$/.test(release.tag)){
          updateStatus("ready");setOffer(release);
          open();
        }else {setOffer(null);updateStatus(release.number===20600?"current":"ahead")}
      }catch{if(!active)return;updateStatus("unavailable");if(manual.current)notify(translate("Не удалось проверить обновления"))}
      finally{checking.current=false;manual.current=false}
    }
    function receive(event){
      const result=event.data?.update;
      if(!result)return;
      const requested=manual.current||downloading.current;
      checking.current=false;
      downloading.current=false;
      setPending(false);
      updateStatus(result.startsWith("v")?"ready":result);
      if(result==="installed"){
        setInstalled(true);
        notify(translate("Обновление готово. Перезапустите Kystik."));
      }else if(/^v\d+\.\d+\.\d+$/.test(result)){
        setOffer({tag:result,notes:event.data.notes});
        open();
      }else if(requested){
        if(result==="current"||result==="ahead")setOffer(null);
        notify(translate(updateLabels[result]||updateLabels.unavailable));
      }
      manual.current=false;
    }
    function manualCheck(){if(installed)return open();manual.current=true;updateStatus("checking");check()}
    desktop?.addEventListener("message",receive);
    window.addEventListener("kystik-check",manualCheck);
    if(prefs.autoUpdate)check();
    const timer=prefs.autoUpdate?setInterval(check,6*3600000):null;
    return ()=>{
      active=false;checking.current=false;manual.current=false;
      if(updateState==="checking")updateStatus("");
      clearInterval(timer);
      desktop?.removeEventListener("message",receive);
      window.removeEventListener("kystik-check",manualCheck);
    };
  },[prefs.autoUpdate,installed]);
  const tag=offer?.tag??version;
  return <>
    {(offer || read!==version) && <button className="updateBadge" onClick={open}>
      <Download/>{installed?translate("Перезапустите Kystik"):offer?translate("Доступно обновление"):translate("Что нового")} {tag}
    </button>}
    <dialog className="releaseDialog" ref={panel}>
      <div className="row"><h2>Kystik {tag}</h2><span className="spacer"/>
        <Icon icon={X} title={translate("Закрыть панель")} action={()=>panel.current.close()}/>
      </div>
      <h3>{translate(offer?"Доступно обновление":"Что нового")}</h3>
      <div className="releaseNotes">{offer ? offer.notes || translate("Журнал изменений доступен на GitHub") : translate(installedNotes)}</div>
      <div className="actions">
        {offer&&<a href={githubReleases+"/tag/"+tag} target="_blank" rel="noreferrer">GitHub</a>}
        {installed ? <strong>{translate("Перезапустите Kystik")}</strong> : offer && <>
          <button onClick={()=>panel.current.close()}>{translate("Позже")}</button>
          {desktop ? <button className="primary" disabled={pending} onClick={()=>{
            downloading.current=true;
            setPending(true);
            native("update-install:"+tag);
          }}>{translate(pending?"Скачивание":"Скачать и установить")}</button> :
          window.KystikAndroid ? <a href={githubReleases+"/download/"+tag+"/Kystik.apk"} target="_blank" rel="noreferrer">{translate("Скачать APK")}</a>
          : <button className="primary" onClick={()=>location.reload()}>{translate("Обновить")}</button>}
        </>}
      </div>
    </dialog>
  </>;
}