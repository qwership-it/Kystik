import {createPortal} from "react-dom";

function recoveryText(ru,en){return document.documentElement.lang==="en"?en:ru}
function RecoveryButton({busy}){
  const [open,setOpen]=state(false);
  return <>
    <button type="button" className="pcRecoveryOpen" disabled={busy} onClick={()=>setOpen(true)}>
      <Monitor/>{recoveryText("Перенос Windows","Windows migration")}
    </button>
    {open&&createPortal(<RecoveryPanel close={()=>setOpen(false)}/>,document.querySelector(".app"))}
  </>
}

async function readPCPlan(file){
  if(file.size>8388608)throw Error();
  const raw=JSON.parse(await file.text());
  const plan=raw.format==="Kystik-PC/1"?raw.scan:
    Array.isArray(raw.Sources)?{programs:[],folders:[],packages:JSON.stringify(raw)}:null;
  if(!plan||!Array.isArray(plan.programs)||plan.programs.length>15000||
    !plan.programs.every(p=>typeof p?.title==="string"&&typeof p.version==="string"))throw Error();
  const result=windowsApps(plan,Number(raw.time)||Date.parse(raw.CreationDate)||Date.now());
  result.installers=Array.isArray(raw.installers)?raw.installers.filter(x=>typeof x==="string").slice(0,2000):[];
  if(!result.apps.length&&!result.programs.length&&!result.installers.length&&!plan.folders?.length)throw Error();
  return result;
}

function RecoveryPanel({close}){
  const t=recoveryText,dialog=ref(),file=ref(),stop=ref(false);
  const [mode,tab]=state("restore"),[folders,select]=state([]);
  const [inventory,setInventory]=state(null),[include,setInclude]=state([]),[manual,setManual]=state([]);
  const [installers,addFiles]=state(false),[query,search]=state("");
  const [github,user]=state("");
  const repo=/^[a-z0-9][a-z0-9-]{0,38}$/i.test(github.trim())?"https://github.com/"+github.trim()+"/Kystik-Backup/releases/latest":"";
  function prepare(){
    tab("copy");fail("");
    if(inventory)return;
    run("scan",async()=>{
      const scan=await scanComputer();
      setInventory(scan);
      setInclude(scan.apps.filter(a=>!a.suggested).map(a=>a.id));
      setManual(scan.programs.map(p=>p.title));
    });
  }
  function choices(label,items,selection,set){
    const filtered=items.filter(name=>normalized(name).includes(normalized(query)));
    const all=filtered.every(id=>selection.includes(id));
    return <details open={!!query||undefined}>
      <summary>{label} · {selection.length} / {items.length}</summary>
      <button disabled={!!busy||!filtered.length} onClick={()=>set(all?selection.filter(id=>!filtered.includes(id)):[...new Set([...selection,...filtered])])}>
        {translate(all?"Снять выбор":"Выбрать все")}</button>
      {filtered.map(id=><button className="pcLine" key={id} disabled={!!busy} aria-pressed={selection.includes(id)}
        onClick={()=>set(selection.includes(id)?selection.filter(x=>x!==id):[...selection,id])}>
        {selection.includes(id)&&<Check/>}{id}</button>)}
    </details>
  }
  const [busy,work]=state(""),[progress,show]=state(""),[error,fail]=state("");
  const [result,report]=state(null),[plan,load]=state(null),[picked,pick]=state([]),[confirm,ask]=state(null);
  const [results,update]=state([]),[stopping,setStopping]=state(false);
  effect(()=>{
    const node=dialog.current;
    node.showModal();
    return ()=>{stop.current=true;node.close()};
  },[]);
  const names={Desktop:t("Рабочий стол","Desktop"),Documents:t("Документы","Documents"),Pictures:t("Изображения","Pictures"),
    "Saved Games":t("Сохранения","Saved games"),Downloads:t("Загрузки","Downloads"),Music:t("Музыка","Music"),Videos:t("Видео","Videos")};
  async function run(name,fn){
    if(busy)return;
    work(name);show("");fail("");stop.current=false;setStopping(false);
    try{await fn()}catch{
      fail(name==="scan"?t("Проверьте файл и доступность WinGet.","Check the file and WinGet availability."):
        t("Операция не завершена. Проверьте место, доступ к папке и WinGet.","Incomplete. Check disk space, folder permissions and WinGet."));
    }finally{work("");show("")}
  }
  function backup(){
    run("copy",async()=>{
      report(null);
      const data=await pcCall("backup:"+JSON.stringify({folders,packages:include,programs:manual,installers}),p=>show(p.count+" · "+formatSize(p.bytes)));
      if(!data)return;
      if(data.systemDrive)return fail(t("Выберите другой диск. Раздел Windows будет очищен при форматировании.","Choose another drive. Formatting Windows removes its files."));
      if(data.cancelled)return fail(t("Прервано. В папке может остаться неполная копия.","Stopped. The folder may contain an incomplete copy."));
      report(data);
    });
  }
  function compare(input){
    if(!input)return;
    run("scan",async()=>{
      load(null);pick([]);update([]);
      const before=await readPCPlan(input);
      const after=await scanComputer();
      const present=new Set(after.apps.map(a=>a.id.toLowerCase()));
      const missing=before.apps.filter(a=>!present.has(a.id.toLowerCase()));
      load({...before,missing,ready:after.available||after.wingetInstalled,unverified:!after.available});
      pick(after.available?missing.filter(a=>!a.suggested).map(a=>a.id):[]);
    });
  }
  function install(){
    run("install",async()=>{
      const rows=[];update([]);
      for(const id of picked){
        if(stop.current)break;
        show((rows.length+1)+" / "+picked.length+" · "+id);
        try{
          const answer=await pcCall("install:"+id);
          rows.push({id,ok:answer.success});
        }catch{rows.push({id,ok:false});stop.current=true}
        update([...rows]);
      }
      const installed=rows.filter(r=>r.ok).map(r=>r.id);
      pick(picked.filter(id=>!installed.includes(id)));
      load({...plan,missing:plan.missing.filter(a=>!installed.includes(a.id))});
    });
  }
  function cancel(){
    setStopping(true);stop.current=true;
    if(busy==="copy")native("pc:"+uuid()+":stopcopy");
  }
  const copying=mode==="copy";
  return <dialog ref={dialog} className="archiveDialog pcRecovery" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="pcHeading"><h3>{t("Перенос Windows","Windows migration")}</h3>
      <Icon title={translate("Закрыть")} icon={X} action={close} disabled={!!busy}/></div>
    <div className="seg">
      {["copy","restore"].map(key=><button key={key} className={mode===key?"selected":""} disabled={!!busy}
        onClick={()=>{if(key==="copy")prepare();else{tab(key);fail("")}}}>{key==="copy"?t("Создать копию","Back up"):t("Восстановить","Restore")}</button>)}
    </div>
    <div className="pcTools" key={mode}>
    {copying?<>
      <p>{t("WinGet скачает отмеченные пакеты после переустановки. Список Windows нужен для сверки вручную.","WinGet downloads selected packages after reinstalling. The Windows list is for manual reference.")}</p>
      {inventory&&<>
        {!inventory.available&&<p className="pcWarning">{t("Нет экспорта WinGet. Сохраните установщики отдельно.","WinGet export unavailable. Include your installers separately.")}</p>}
        <input type="search" value={query} placeholder={translate("Поиск")} onChange={e=>search(e.target.value)}/>
        {choices("WinGet",inventory.apps.filter(a=>!a.suggested).map(a=>a.id),include,setInclude)}
        {choices(translate("Список Windows"),inventory.programs.map(p=>p.title),manual,setManual)}
      </>}
      <div className="recoveryGrid"><button disabled={!!busy} aria-pressed={installers} onClick={()=>addFiles(!installers)}>
        {installers?<Check/>:<FolderClosed/>}{t("Добавить установщики при сохранении","Choose installers when saving")}</button></div>
      <details><summary>{t("Личные папки","Personal folders")} · {folders.length}</summary>
      <p>{t("Файлы сохраняются без шифрования на доверенном диске.","Files are saved unencrypted on a trusted drive.")}</p>
      <div className="recoveryGrid">{Object.entries(names).map(([id,label])=>
        <button key={id} disabled={!!busy} aria-pressed={folders.includes(id)} onClick={()=>select(folders.includes(id)?folders.filter(f=>f!==id):[...folders,id])}>
          {folders.includes(id)?<Check/>:<FolderClosed/>}{label}</button>)}</div></details>
      <p className="pcWarning">{t("Лучше выбрать внешний диск. Если удалить раздел с копией, восстановление будет невозможно. Это не образ Windows. Настройки из AppData и лицензии не входят.","Use an external drive. Deleting its partition destroys the backup. This is not a Windows image. AppData and licenses are excluded.")}</p>
      <button className="primary" disabled={!!busy||!(include.length||manual.length||folders.length||installers)} onClick={backup}><Download/>{t("Выбрать диск и сохранить","Choose drive and save")}</button>
      {result&&<>
        <strong>{result.path}</strong>
        <p>{t("Проверено файлов","Files verified")} · {result.files} · {formatSize(result.bytes)}</p>
        <p>{t("Для восстановления откройте Kystik-PC.json. Личные файлы находятся в папке Files.","Open Kystik-PC.json to restore. Personal files are in Files.")}</p>
        {!!result.skipped&&<b className="pcWarning">{t("Пропущено","Skipped")} · {result.skipped} · SHA256.txt</b>}
        {!result.winget&&<b className="pcWarning">{t("WinGet недоступен. Сохранён только список Windows и выбранные файлы.","WinGet unavailable. Only the Windows list and selected files were saved.")}</b>}
      </>}
    </>:<>
      <p>{t("Откройте Kystik-PC.json или экспорт WinGet со старого ПК. Сравним программы с этой Windows. Личные файлы можно скопировать из папки Files.","Open Kystik-PC.json or an exported WinGet file to compare apps. Copy personal files from Files.")}</p>
      <input hidden ref={file} type="file" accept=".json" onChange={e=>{compare(e.target.files[0]);e.target.value=""}}/>
      <button className={plan?"":"primary"} disabled={!!busy} onClick={()=>file.current.click()}><FolderClosed/>{t("Открыть список программ","Open app list")}</button>
      {!plan&&<details>
        <summary>{t("Копия на GitHub","Backup on GitHub")}</summary>
        <p>{t("Если вы сохранили копию в релизе Kystik-Backup, введите логин владельца. Войдите в GitHub в браузере, скачайте Kystik-PC.json и откройте его кнопкой выше.","For a Kystik-Backup release, enter the owner's username. Sign in to GitHub in your browser, download Kystik-PC.json and open it above.")}</p>
        <div className="actions"><input autoComplete="off" maxLength={39} value={github} placeholder={t("Логин GitHub","GitHub username")} onChange={event=>user(event.target.value)}/>
          <button disabled={!repo||!!busy} onClick={()=>window.open(repo,"_blank","noopener,noreferrer")}><ExternalLink/>GitHub</button></div>
      </details>}
      {plan&&<>
        <small>{stamp(plan.time)} · WinGet {plan.apps.length}{!plan.unverified&&" · "+t("Отсутствуют","Missing")+" "+plan.missing.length}</small>
        {plan.ready&&plan.unverified&&<p className="pcWarning">{t("Не удалось сравнить с WinGet. Выберите нужные пакеты вручную. Обновление существующих программ отключено.","WinGet comparison failed. Select packages manually. Installed apps will not be upgraded.")}</p>}
        {!!plan.installers.length&&<details><summary>{t("Установщики вручную","Manual installers")} · {plan.installers.length}</summary>
          <p>{t("Папка Installers рядом со списком. Перед запуском проверьте источник и подпись.","See Installers next to the list. Check the source and signature before running.")}</p>
          {plan.installers.map((name,i)=><div className="pcLine" key={i}>{name}</div>)}</details>}
        {!plan.ready&&<p className="pcWarning">{t("Установите или обновите «Установщик приложений» в Microsoft Store и заново откройте список. Файл Windows.txt доступен без WinGet.","Install or update App Installer in Microsoft Store and reopen the list. Windows.txt is readable without WinGet.")}</p>}
        {plan.ready&&plan.missing.some(a=>a.suggested)&&<p>{t("Совпадения по названию выберите вручную.","Select name matches manually.")}</p>}
        {plan.ready&&plan.missing.length>0&&<>
          <div className="actions">
            <button disabled={!!busy} onClick={()=>pick(picked.length?[]:plan.missing.map(a=>a.id))}>{translate(picked.length?"Снять выбор":"Выбрать все")}</button>
            <button disabled={!!busy||!picked.length} className="primary" onClick={()=>ask({title:translate("Установить через WinGet?"),
              body:<>{translate("Будут установлены доступные версии. Уже установленные программы пропускаются.")} {translate("Подтверждая, вы принимаете условия источника и выбранных пакетов.")}{picked.map(id=><div key={id}>{id}</div>)}</>,onConfirm:install})}>{translate("Установить")} · {picked.length}</button>
          </div>
        </>}
        {results.length>0&&<div role="status">{results.map(r=><p key={r.id}>{r.id} · {translate(r.ok?"Установлено":"Не установлено")}</p>)}</div>}
        {plan.ready&&<div>{plan.missing.map(({id,suggested,version})=>
          <button key={id} className="pcLine" disabled={!!busy} aria-pressed={picked.includes(id)} onClick={()=>pick(picked.includes(id)?picked.filter(x=>x!==id):[...picked,id])}>
            {picked.includes(id)&&<Check/>}{id}<small>{suggested?t("По названию","Name match"):version}</small></button>)}</div>}
        {!!plan.programs.length&&<details><summary>{translate("Список Windows")} · {plan.programs.length}</summary>
          <p>{t("Сверьте этот список вручную. Не все программы доступны в WinGet.","Check this list manually. Some programs are unavailable in WinGet.")}</p>
          {plan.programs.map((p,i)=><div className="pcLine" key={i}>{p.title}<small>{p.version}</small></div>)}</details>}
      </>}
    </>}
    {error&&<p role="alert" className="pcWarning">{error}</p>}
    </div>
    {busy&&<div className="toolBusy" role="status"><RefreshCw className="checking"/>{progress||translate(busy==="copy"?"Сохранение":"Сканирование программ")}
      {busy!=="scan"&&<button disabled={stopping} onClick={cancel}>{busy==="copy"?translate("Отмена"):t("После текущей","Stop after current")}</button>}</div>}
    {confirm&&<AskAction {...confirm} cancel={()=>ask(null)}/>}
  </dialog>
}
