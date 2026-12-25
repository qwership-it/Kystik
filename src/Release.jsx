const version="v2.2.0";
const githubReleases="https://github.com/qwership-it/Kystik/releases";
const installedNotes="Kystik 2.2.0\n\n• В коллекции появилась вкладка «Пароли». Сохранённые пароли перенесены автоматически. Новую запись можно создать прямо из генератора.\n• Оценка стойкости при создании и изменении пароля выполняется локально.\n• Пароль убирается из буфера через 30 секунд. В настройках входа можно выбрать от 10 до 120 секунд.\n• Галерея показывает миниатюры, включая ранее загруженные фото. Режим стрима скрывает их.\n• В облачном профиле синхронизируются тема, язык, порядок плиток и настройки генератора.\n• Новая версия показывает журнал изменений перед установкой. Windows загружает подписанное обновление после подтверждения. На Android доступна ссылка на APK.\n• Исправлена проверка обновлений при смене версии между уведомлением и загрузкой.";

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
      if(desktop){native("update-check");return}
      try {
        const response=await fetch(config.url+"/rest/v1/rpc/kystik_changelog",{method:"POST",
          headers:{apikey:config.anon,"Content-Type":"application/json"},body:"{}"});
        if(!response.ok)throw Error();
        const release=await response.json();
        if(!active)return;
        if(release.number>20200 && /^v\d+\.\d+\.\d+$/.test(release.tag)){
          setOffer(release);
          open();
        }else if(manual.current)open();
      }catch{if(manual.current)notify(translate("Не удалось проверить обновления"))}
      finally{checking.current=false;manual.current=false}
    }
    function receive(event){
      const result=event.data?.update;
      if(!result)return;
      const requested=manual.current||downloading.current;
      checking.current=false;
      downloading.current=false;
      setPending(false);
      if(result==="installed"){
        setInstalled(true);
        notify(translate("Обновление готово. Перезапустите Kystik."));
      }else if(/^v\d+\.\d+\.\d+$/.test(result)){
        setOffer({tag:result,notes:event.data.notes});
        open();
      }else if(requested){
        if(result==="current")open();
        else notify(translate("Войдите в GitHub CLI для обновления"));
      }
      manual.current=false;
    }
    function manualCheck(){if(installed)return open();manual.current=true;check()}
    desktop?.addEventListener("message",receive);
    window.addEventListener("kystik-check",manualCheck);
    if(prefs.autoUpdate)check();
    const timer=prefs.autoUpdate?setInterval(check,6*3600000):null;
    return ()=>{
      active=false;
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
      <div className="releaseNotes">{offer ? offer.notes || translate("Журнал изменений доступен на GitHub") : installedNotes}</div>
      <div className="actions">
        <a href={githubReleases+"/tag/"+tag} target="_blank" rel="noreferrer">GitHub</a>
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
