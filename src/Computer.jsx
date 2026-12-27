function fileDigest(file,signal,progress=()=>{}){
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const url=URL.createObjectURL(new Blob([KYSTIK_PACK_SOURCE],{type:"text/javascript"}));
    let thread;
    try{thread=new Worker(url)}finally{URL.revokeObjectURL(url)}
    function abort(){end(null,signal.reason)}
    function end(value,error){
      thread.terminate();signal.removeEventListener("abort",abort);
      if(value)resolve(value);else reject(error||Error(translate("Ошибка проверки файла")));
    }
    signal.addEventListener("abort",abort,{once:true});
    thread.onerror=()=>end();
    thread.onmessage=({data})=>{
      if(data.progress!=null)progress(Math.floor(data.progress*100/Math.max(1,file.size)));
      else end(data.digest);
    };
    thread.postMessage({checkFile:file});
  });
}
function pcCall(command,progress){
  return new Promise((resolve,reject)=>{
    const id=uuid();
    const timeout=command.startsWith("backup:")?null:setTimeout(()=>end(null),command.startsWith("install:")?1210000:120000);
    function end(data){
      clearTimeout(timeout);
      desktop.removeEventListener("message",receive);
      if(!data||data.error)reject(Error(translate("Операция Windows не выполнена")));
      else resolve(data.result);
    }
    function receive({data}){
      if(data?.copyProgress===id)progress?.(data);
      if(data?.pcRequest===id)end(data);
    }
    desktop.addEventListener("message",receive);
    native("pc:"+id+":"+command);
  });
}
const validPackage=id=>typeof id==="string"&&/^[a-z0-9][a-z0-9_.+-]{1,149}$/i.test(id);
function windowsApps({programs,packages,folders},time=Date.now()){
  const apps=[],seen=new Set();
  function add(id,version="",suggested=false){
    if(!validPackage(id)||seen.has(id.toLowerCase()))return;
    seen.add(id.toLowerCase());
    apps.push({id,version:String(version).slice(0,100),suggested});
  }
  if(packages)for(const source of JSON.parse(packages).Sources||[]){
    if(source.SourceDetails?.Name!=="winget")continue;
    for(const entry of source.Packages||[]){
      add(entry.PackageIdentifier,entry.Version||"");
    }
  }
  for(const [name,id] of [["Brave","Brave.Brave"],["Bun","Oven-sh.Bun"],["Discord","Discord.Discord"]]){
    const match=programs.find(p=>p.title===name);
    if(match)add(id,match.version,true);
  }
  return {time,programs,folders,apps,available:!!packages};
}
async function scanComputer(){
  const scan=await pcCall("scan");
  return {...windowsApps(scan),wingetInstalled:scan.wingetInstalled,settings:snapshotSettings().prefs};
}
function ComputerTools(props){
  const [dialog,ask]=state(null);
  const [info,status]=state("");
  const control=ref(null);
  effect(()=>()=>control.current?.abort(),[]);
  const task=(label,fn)=>props.run(async()=>{
    const job=control.current=new AbortController();
    status(translate(label));
    try{await fn(job.signal)}
    catch(e){if(e.name!=="AbortError")throw e}
    finally{status("");control.current=null}
  });
  const context={...props,task,status,ask};
  return <section className="pcTools">
    {info&&<div role="status" className="toolBusy"><RefreshCw className="checking"/>{info}</div>}
    {props.panel==="inspect"?<CheckFile {...context}/>:props.panel==="computer"?<MoveComputer {...context}/>:<ArchiveDesk {...context}/>}
    {dialog&&<AskAction {...dialog} cancel={()=>ask(null)}/>}
  </section>;
}
function CheckFile({task,notify,busy}){
  const [expected,setExpected]=state(""),[record,set]=state(null);
  const hash=expected.trim().toUpperCase();
  const valid=/^[0-9A-F]{64}$/.test(hash);
  return <div className="inspect">
    <h3>{translate("Проверка установщика")}</h3>
    <p>{translate("Файл остаётся на устройстве. Вставьте SHA-256 с официальной страницы разработчика.")}</p>
    <Field label="SHA-256" autoComplete="off" placeholder={translate("Контрольная сумма разработчика")} value={expected} onChange={e=>setExpected(e.target.value)}/>
    {desktop?<button className="primary" disabled={busy} onClick={()=>task("Проверка",async signal=>{
      set(null);
      const result=await pcCall("inspect");
      if(!signal.aborted&&result)set(result);
    })}><ShieldCheck/>{translate("Выбрать установщик")}</button>:
    <label className="backupPicker"><FolderClosed/>{translate("Выбрать файл")}
      <input hidden type="file" onChange={event=>{
        const file=event.target.files[0];event.target.value="";if(!file)return;
        task("Проверка",async signal=>{
          set(null);
          const hash=await fileDigest(file,signal);
          if(!signal.aborted)set({title:file.name,details:{hash}});
        });
      }}/>
    </label>}
    {record&&<div className="hashResult">
      <strong>{record.title}</strong>
      <code>{record.details.hash}</code>
      <button onClick={()=>navigator.clipboard.writeText(record.details.hash).then(()=>notify(translate("Скопировано")))}><Copy/>SHA-256</button>
      {hash&&<b data-ok={valid&&hash===record.details.hash}>{translate(!valid?"Нужно 64 шестнадцатеричных символа":hash===record.details.hash?"Сумма совпадает":"Сумма не совпадает")}</b>}
      <span>{translate("Цифровая подпись")} · {record.details.status||translate("Только Windows")}</span>
      {record.details.signer&&<small>{record.details.signer}</small>}
    </div>}
  </div>
}
function MoveComputer({session,current,data,save,task,ask,status,notify,busy}){
  const previous=data.computer;
  const [fresh,show]=state(null),[chosen,pick]=state([]),[q,search]=state(""),[report,finish]=state([]);
  const plan=previous||fresh;
  const [missing,setMissing]=state(true);
  const present=new Map(fresh?.apps.map(x=>[x.id,x.version]));
  const matches=s=>normalized(s).includes(normalized(q));
  const pending=(previous?.apps||[]).filter(app=>!present.has(app.id)&&validPackage(app.id));
  const compare=()=>task("Сканирование программ",async signal=>{
    const scan=await scanComputer();signal.throwIfAborted();show(scan);pick([]);finish([]);
  });
  async function remember(){
    await save({...data,computer:fresh,previousComputer:previous});
    notify(translate("Список сохранён"));
  }
  const install=()=>task("Установка",async signal=>{
    const results=[];
    for(const id of chosen){
      signal.throwIfAborted();
      if(current.current!==session||!pending.some(p=>p.id===id))break;
      status(translate("Установка")+" · "+id);
      const result=await pcCall("install:"+id);
      results.push({id,ok:result.success});
      finish([...results]);
    }
    pick([]);
  });
  const folders=(fresh?.folders||plan?.folders||[]).filter(name=>!data.files.some(f=>normalized(f.album||"").split("/")[0]===normalized(name)));
  return <>
    <div className="pcHeading"><div><h3>{translate("Переезд на новый ПК")}</h3>
      <small>{previous?stamp(previous.time):translate("Сохраните список на старом ПК. На новом сравните его с Windows.")}</small></div>
      {desktop&&<button className="primary" disabled={busy} onClick={compare}><Monitor/>{translate(previous?"Сравнить с ПК":"Найти программы")}</button>}
    </div>
    {desktop?<RecoveryButton busy={busy}/>:<small>{translate("Сканирование и установка доступны в Windows")}</small>}
    {plan&&<>
      <div className="actions">
        {fresh&&<button disabled={busy} onClick={()=>previous?ask({title:translate("Заменить список программ?"),body:translate("Сохранится список с этого ПК."),onConfirm:()=>task("Сохранение",remember)}):task("Сохранение",remember)}>
        <Download/>{translate("Сохранить список")}</button>}
        {previous&&<button disabled={busy} onClick={()=>ask({title:translate("Перенести оформление?"),body:sharedPrefs.filter(k=>previous.settings?.[k]!==undefined&&previous.settings[k]!==snapshotSettings().prefs[k]).map(k=><div key={k}>{k} · {String(snapshotSettings().prefs[k])} → {String(previous.settings[k])}</div>),onConfirm:()=>{applySettings({prefs:previous.settings});window.dispatchEvent(new CustomEvent("kystik-change",{detail:"prefs"}));notify(translate("Сохранено"))}})}>{translate("Настройки Kystik")}</button>}
      </div>
      {folders.length>0&&<div className="pcWarning">{translate("В каталоге нет копии этих папок")} · {folders.join(" · ")}<small>{translate("Добавьте их через «Файлы → Папка». Проверка по названию папки.")}</small></div>}
      <input type="search" placeholder={translate("Поиск")} value={q} onChange={e=>search(e.target.value)}/>
      <details open><summary>WinGet · {plan.apps.length}</summary>
        {!plan.apps.length&&<p>{translate("WinGet не нашёл пакеты или недоступен. Ниже список Windows для ручной установки.")}</p>}
        {previous&&fresh&&!fresh.apps.length&&<p>{translate("WinGet не нашёл пакеты или недоступен. Ниже список Windows для ручной установки.")}</p>}
        {previous&&fresh&&<div className="actions">
          <button onClick={()=>setMissing(!missing)}>{translate(missing?"Показать все":"Только недостающие")}</button>
          <button disabled={!pending.length||busy} onClick={()=>pick(chosen.length?[]:pending.filter(x=>!x.suggested).map(x=>x.id))}>{translate(chosen.length?"Снять выбор":"Выбрать недостающие")}</button>
          <button className="primary" disabled={busy||!chosen.length} onClick={()=>ask({title:translate("Установить через WinGet?"),body:<>{translate("Будут установлены доступные версии. Уже установленные программы пропускаются.")} {translate("Подтверждая, вы принимаете условия источника и выбранных пакетов.")}{chosen.map(id=><div key={id}>{id}</div>)}</>,onConfirm:install})}>{translate("Установить")} · {chosen.length}</button>
        </div>}
        {report.map(r=><p key={r.id}>{r.id} · {translate(r.ok?"Установлено":"Не установлено")}</p>)}
        {(previous&&fresh&&missing?pending:plan.apps).filter(x=>matches(x.id)).map(x=>
          <button key={x.id} className="pcLine" disabled={!previous||!fresh||present.has(x.id)||busy} aria-pressed={chosen.includes(x.id)} onClick={()=>pick(chosen.includes(x.id)?chosen.filter(i=>i!==x.id):[...chosen,x.id])}>
          {chosen.includes(x.id)&&<Check/>}{x.id}<small>{x.version}{present.has(x.id)&&" → "+present.get(x.id)}</small></button>)}
      </details>
      <details><summary>{translate("Список Windows")} · {plan.programs.length}</summary>
        {plan.programs.filter(x=>matches(x.title)).map(x=><div className="pcLine" key={x.title}>{x.title}<small>{x.version}{fresh&&previous&&" → "+(fresh.programs.find(i=>i.title===x.title)?.version||"—")}</small></div>)}
      </details>
    </>}
    <p>{translate("Сохранения, моды и папки конфигурации выберите в разделе «Архив». Установка программ выполняется отдельно.")}</p>
  </>
}
function ArchiveDesk({session,data,task,save,busy,status,ask,notify,remote}){
  const [query,search]=state(""),[view,tab]=state("journal"),[profile,pick]=state(""),[selection,select]=state([]);
  const q=normalized(query);
  const [category,group]=state("Сохранения");
  const profiles=data.profiles||[];
  const active=profiles.find(p=>p.id===profile);
  const filtered=data.files.filter(f=>(!active||active.ids.includes(f.id))&&normalized((f.album||"")+"/"+f.title).includes(q));
  const selected=data.files.filter(f=>selection.includes(f.id));
  const logs=data.archiveLogs||[];
  const available=data.files.reduce((sum,f)=>sum+f.size,0);
  function toggle(id){select(selection.includes(id)?selection.filter(k=>k!==id):[...selection,id])}
  const extract=()=>task("Сохранение",async signal=>{
    await exportEntries(session,selected,signal,(i,f,n)=>status((i+1)+"/"+selected.length+" · "+f.title+" · "+n+"%"));
    notify(translate("Файлы сохранены"));
  });
  const verify=log=>task("Проверка",async signal=>{
    let bad=0;
    for(const [i,row] of log.items.entries()){
      const file=data.files.find(entry=>entry.id===row.id);
      if(!file){bad++;continue}
      status((i+1)+"/"+log.items.length+" · "+file.title);
      try{for await(const part of plainParts(session,file,signal)){signal.throwIfAborted()}}
      catch{bad++}
    }
    signal.throwIfAborted();
    const result=bad?translate("Недоступно или повреждено")+" · "+bad:"Проверено";
    await save({...data,archiveLogs:logs.map(l=>l.id===log.id?{...l,result,checked:Date.now()}:l)});
    notify(translate(result));
  });
  function verifyCopy(log,event){
    const file=event.target.files[0];event.target.value="";
    if(!file)return;
    task("Проверка",async signal=>{
      const hash=await fileDigest(file,signal,n=>status("SHA-256 · "+n+"%"));
      const result=log.digest===hash?"Сумма совпадает":"Сумма не совпадает";
      signal.throwIfAborted();
      await save({...data,archiveLogs:logs.map(l=>l.id===log.id?{...l,result,checked:Date.now()}:l)});
      notify(translate(result));
    });
  }
  function newProfile(event){
    event.preventDefault();
    const name=event.currentTarget.profile.value.trim();
    if(!name||!selection.length)return;
    const next={id:uuid(),category,name,ids:selection};
    task("Сохранение",async()=>{await save({...data,profiles:[next,...profiles]});pick(next.id);select([])});
  }
  return <>
    <div className="pcHeading"><div><h3>{translate("Резервные копии")}</h3><small>{data.files.length} · {formatSize(available)}</small></div>
      <Choice label={translate("Раздел")} value={view} onChange={v=>{tab(v);search("");select([]);pick("")}} options={[["journal",translate("Журнал")],["selection",translate("Профили и файлы")],["storage",translate("Диски и облака")]]}/>
    </div>
    {view!=="storage"&&<label className="search"><Search/><input placeholder={translate("Поиск по каталогу")} value={query} onChange={e=>search(e.target.value)}/></label>}
    {view==="journal"&&<>
      {!logs.length&&<p>{translate("Здесь появятся копии, созданные после обновления.")}</p>}
      {logs.map(log=>{
        const list=(log.items||[]).filter(f=>!q||normalized([f.title,f.album,log.place,log.kind].join(" ")).includes(q));
        if(q&&!list.length)return null;
        return <details key={log.id} open={q?true:undefined}>
          <summary>{translate(log.kind)} · {stamp(log.time)} · {formatSize(log.size)}<small>{log.place} · {translate(log.result)}{log.checked?" · "+stamp(log.checked):""}</small></summary>
          {log.digest&&<label className="backupPicker"><ShieldCheck/>{translate("Сверить файл копии")}<input type="file" hidden disabled={busy} onChange={event=>verifyCopy(log,event)}/></label>}
          {log.kind==="Загрузка"&&<button disabled={busy} onClick={()=>verify(log)}><ShieldCheck/>{translate("Проверить копию")}</button>}
          {list.map((f,i)=><div className="pcLine" key={i}>{f.album?f.album+"/":""}{f.title}<small>{f.size?formatSize(f.size):""}</small></div>)}
        </details>
      })}
    </>}
    {view==="storage"&&<>
      <p>{translate("Облака используют папки синхронизации на этом ПК. Для доступа к папке на новом ПК выберите её повторно.")}</p>
      {["","device",...Object.keys(driveNames).filter(id=>id!=="device"&&(window.showDirectoryPicker||data.driveIds?.[id]))].map(id=>{
        const rows=data.files.filter(f=>(f.drive||"")===id);
        return <div key={id} className="pcLine"><Cloud/><div>{driveName(id,remote)}<small>{rows.length} · {formatSize(rows.reduce((s,f)=>s+f.size,0))}{!id&&remote?" / 1 GB":""}</small></div>
          {id&&id!=="device"&&<button disabled={busy||!window.showDirectoryPicker} onClick={()=>task("Подключение",async()=>{
            const marker=await linkDrive(session,id);
            if(!data.driveIds?.[id])await save({...data,driveIds:{...data.driveIds,[id]:marker}});
            notify(translate("Папка подключена"));
          })}>{translate(data.driveIds?.[id]?"Переподключить":"Подключить")}</button>}
        </div>
      })}
    </>}
    {view==="selection"&&<>
      <div className="actions">
        <Choice label={translate("Профиль")} value={profile} options={[["",translate("Все файлы")],...profiles.map(p=>[p.id,translate(p.category)+" · "+p.name])]} onChange={id=>{pick(id);select([])}}/>
        <button onClick={()=>select(selection.length?[]:filtered.map(f=>f.id))}>{translate(selection.length?"Снять выбор":"Выбрать все")}</button>
        <button disabled={busy||!selected.length||!window.showDirectoryPicker} onClick={()=>ask({title:translate("Восстановить в новую папку?"),body:<>{translate("Файлы не будут запущены. Существующие файлы останутся на месте.")}{selected.map(f=><div key={f.id}>{f.album?f.album+"/":""}{f.title} · {formatSize(f.size)}</div>)}</>,onConfirm:extract})}><FolderClosed/>{translate("Восстановить")} · {selected.length}</button>
        {active&&<Icon icon={Trash2} disabled={busy} title={translate("Удалить профиль")} action={()=>ask({title:translate("Удалить профиль"),body:translate("Файлы останутся на месте."),onConfirm:()=>task("Сохранение",async()=>{await save({...data,profiles:profiles.filter(p=>p!==active)});pick("");select([])})})}/>}
      </div>
      {selection.length>0&&<form className="profileForm" onSubmit={newProfile}>
        <Choice value={category} label={translate("Тип")} onChange={group} options={["Сохранения","Моды","Настройки","Программы"].map(v=>[v,translate(v)])}/>
        <input required name="profile" maxLength="70" placeholder={translate("Имя профиля")}/>
        <button className="primary" disabled={busy}>{translate("Создать профиль")}</button>
      </form>}
      {!filtered.length&&<p>{translate("Добавьте файлы или папку в хранилище.")}</p>}
      {filtered.map(f=><button key={f.id} className="pcLine" aria-pressed={selection.includes(f.id)} onClick={()=>toggle(f.id)}>
        {selection.includes(f.id)?<Check/>:<FileDown/>}<div>{f.album?f.album+"/":""}{f.title}<small>{driveName(f.drive,remote)} · {stamp(f.updated)}</small></div><small>{formatSize(f.size)}</small></button>)}
    </>}
  </>
}
