const backupKinds=["notes","threads","links","secrets","files","externalSources","externalFiles"];

function useTrashCleanup({session,current,save,run,clock,busy}) {
  const tried=ref(0);
  effect(()=>{
    if (!session || busy || Date.now()-tried.current<60000) return;
    const {data,store}=session;
    const trash=data.trash??[];
    const expired=trash.filter(row=>row.deleted <= Date.now()-30*86400000);
    if(!expired.length && !data.pendingRemoval?.length&&!data.extraRemoval?.length)return;
    tried.current=Date.now();
    run(async()=>{
      let next=session;
      if(expired.length) {
        const ids=expired.filter(row=>row.kind==="files"&&!row.entry.drive).map(row=>row.entry.id);
        const extra=expired.filter(row=>row.kind==="files"&&row.entry.drive).map(({entry})=>({id:entry.id,drive:entry.drive,parts:Array(entry.parts.length).fill(null)}));
        next=await save({...data,trash:trash.filter(row=>!expired.includes(row)),extraRemoval:[...(data.extraRemoval||[]),...extra],
          pendingRemoval:[...(data.pendingRemoval??[]),...ids]});
      }
      const pending=next.data.pendingRemoval??[];
      for (const id of pending) {
        if (current.current!==next) return;
        if(!next.data.files.some(entry=>entry.id===id)) await store.remove(id);
      }
      const remaining=[];
      for(const row of next.data.extraRemoval||[]){
        if(current.current!==next)return;
        if(next.data.files.some(f=>f.id===row.id))continue;
        try{
          if(row.drive==="device"&&!await vault.local.download(objectName(row.id,0))){remaining.push(row);continue}
          await removeExtra(next,row);
        }catch{remaining.push(row)}
      }
      if((pending.length||remaining.length!==(next.data.extraRemoval||[]).length)&&current.current===next)
        await save({...next.data,pendingRemoval:[],extraRemoval:remaining},undefined,next);
    });
  },[session,clock,busy]);
}

function Backups({backup,clearBackup,session,run,busy,notify,save,back}) {
  const [file,setFile]=state(null);
  const [importing,mode]=state(!!backup);
  effect(()=>{
    if(!desktop||!backup)return;
    const c=new AbortController();
    fetch("https://kystik.local/restore",{signal:c.signal}).then(response=>{
      if(!response.ok)throw Error();
      return response.blob()
    }).then(blob=>{if(!c.signal.aborted)setFile(new File([blob],backup))})
    .catch(()=>{if(!c.signal.aborted)notify(translate("Не удалось открыть копию"))});
    return ()=>c.abort();
  },[backup]);
  const [password,setPassword]=state("");
  const [review,preview]=state(null);
  const [skipped,skip]=state([]);
  const [approved,allow]=state(false);
  const [where,place]=state("");
  const countSelected=review?review.rows.length-skipped.length:0;
  const included=id=>!skipped.includes(id);
  const resetPreview=()=>{preview(null);skip([]);allow(false)};
  const [progress,setProgress]=state("");
  const active=ref(true);
  const controller=ref(new AbortController());
  effect(()=>()=>{active.current=false;controller.current.abort()},[]);
  const signal=controller.current.signal;
  const {store,data}=session;
  async function createBackup() {
    const name="Kystik-"+new Date().toISOString().slice(0,10)+"-"+uuid().slice(0,6)+".kystik";
    const handle=await chooseSavePath(name);
    const wrapper=await vault.wrap(password);
    const {key}=await vault.unlock(password,wrapper);
    const snapshot=Object.fromEntries(backupKinds.map(kind=>[kind,data[kind]??[]]));
    snapshot.files=snapshot.files.filter(f=>!f.drive||f.drive==="device");
    snapshot.catalog={computer:data.computer,profiles:data.profiles,driveIds:data.driveIds,attached:data.files.filter(f=>f.drive&&f.drive!=="device"),archiveLogs:data.archiveLogs};
    const cipher=await vault.seal(key,snapshot);
    const header=new TextEncoder().encode(JSON.stringify({version:snapshot.files.some(f=>f.drive)?2:1,...wrapper,cipher}));
    const length=new DataView(new ArrayBuffer(4));
    length.setUint32(0,header.length);
    const parts=[length.buffer,header];
    for(const [i,entry] of snapshot.files.entries()) {
      setProgress((i+1)+" / "+snapshot.files.length);
      signal.throwIfAborted();
      if(entry.drive==="device"){
        for(const [index,key] of entry.parts.entries()){
          signal.throwIfAborted();
          const block=await vault.local.download(objectName(entry.id,index));
          if(!block)throw Error(translate("Файл отсутствует на этом устройстве"));
          await vault.decodeFile({key},block);
          parts.push(block);
        }
        continue;
      }
      const blob=await store.download(entry.id,signal,()=>{});
      await vault.decodeFile(entry,blob);
      parts.push(blob);
    }
    signal.throwIfAborted();
    const backup=new Blob(parts,{type:"application/octet-stream"});
    if(window.KystikAndroid && backup.size>49*1024*1024)throw Error(translate("Размер файла превышает 49 МиБ"));
    const digest=await fileDigest(backup,signal,n=>setProgress("SHA-256 · "+n+"%"));
    signal.throwIfAborted();
    await vault.saveBlob(backup,name,handle);
    await save(archiveLog(data,{kind:"Kystik",digest,place:[where.trim(),handle?.name||name].filter(Boolean).join(" · "),size:backup.size,result:"Проверено при сборке",items:backupKinds.flatMap(kind=>snapshot[kind].map(row=>({title:row.title,size:row.size||0,kind})))}));
    notify(translate("Копия сохранена"));
  }
  async function restoreBackup() {
    const invalid=()=>Error(translate("Не удалось открыть копию"));
    if(file.size<4)throw invalid();
    const length=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0);
    if(length>file.size-4 || length>64*1024*1024)throw invalid();
    let offset=4+length;
    const header=JSON.parse(await file.slice(4,offset).text());
    if(![1,2].includes(header.version))throw invalid();
    const snapshot=review?.snapshot||await vault.open((await vault.unlock(password,header)).key,header.cipher);
    const rows=[];
    const next={...data};
    const uploads=[];
    const existing=new Set([...(data.extraRemoval||[]).map(r=>r.id),...(data.pendingRemoval??[]),...(data.trash??[]).map(row=>row.entry.id)]);
    for(const kind of backupKinds) for(const record of data[kind]??[]) existing.add(record.id);
    let count=0;
    for(const kind of backupKinds) {
      const additions=[];
      if(!Array.isArray(snapshot[kind]))throw invalid();
      for(const row of snapshot[kind]) {
        if(!/^[a-f0-9-]{36}$/i.test(row.id)||typeof row.title!=="string")throw invalid();
        if(["links","externalSources","externalFiles"].includes(kind))externalUrl(row.url);
        if(kind==="files") {
          const local=header.version===2&&row.drive==="device";
          if(row.drive&&!local||!Number.isSafeInteger(row.size)||row.size<0||!local&&row.size>49*1024*1024)throw invalid();
          if(local&&(!Array.isArray(row.parts)||row.parts.length!==Math.max(1,Math.ceil(row.size/16777216))))throw invalid();
          const end=offset+row.size+28*(local?row.parts.length:1);
          if(end>file.size)throw invalid();
          if(!existing.has(row.id)&&included(row.id))uploads.push([row,file.slice(offset,end)]);
          offset=end;
        }
        if(existing.has(row.id))continue;
        rows.push({id:row.id,title:row.title});
        if(!included(row.id))continue;
        additions.push(row);
        existing.add(row.id);
        count++;
      }
      next[kind]=[...additions,...(data[kind]??[])];
    }
    if(offset!==file.size)throw invalid();
    if(snapshot.catalog){
      const names={computer:"Список Windows",profiles:"Профили и файлы",archiveLogs:"Журнал"};
      for(const field of Object.keys(names))if(next[field]==null&&snapshot.catalog[field]){
        rows.push({id:field,title:translate(names[field])});
        if(included(field)){next[field]=snapshot.catalog[field];count++}
      }
      for(const row of snapshot.catalog.attached||[]){
        if(existing.has(row.id)||!Object.hasOwn(driveNames,row.drive)||!Array.isArray(row.parts)||!/^[a-f0-9-]{36}$/i.test(row.id)||typeof row.title!=="string")continue;
        const marker=snapshot.catalog.driveIds?.[row.drive];
        if(!marker||!/^[a-f0-9-]{36}$/i.test(marker)||next.driveIds?.[row.drive]&&next.driveIds[row.drive]!==marker)continue;
        rows.push({id:row.id,title:row.title+" · "+driveName(row.drive,true)});
        if(!included(row.id))continue;
        next.driveIds={...next.driveIds,[row.drive]:marker};
        next.files.push(row);existing.add(row.id);count++;
      }
    }
    if(!count)return notify(translate("Нет новых записей"));
    if(!review){preview({snapshot,rows});return}
    if(count!==countSelected){resetPreview();throw Error(translate("Обновите раздел"))}
    const blocks=[];
    const written=[];
    let committing=false;
    try {
      for(const [i,[row,blob]] of uploads.entries()) {
        setProgress((i+1)+" / "+uploads.length);
        signal.throwIfAborted();
        if(row.drive==="device"){
          let start=0;
          for(const [n,key] of row.parts.entries()){
            signal.throwIfAborted();
            const block=blob.slice(start,start+16777216+28);
            await vault.decodeFile({key},block);
            start+=block.size;
            const name=objectName(row.id,n);
            const old=await vault.local.download(name);
            if(old)await vault.decodeFile({key},old);
            else {await vault.local.upload(name,block);blocks.push(name)}
          }
          continue;
        }
        await vault.decodeFile(row,blob);
        await store.upload(row.id,blob,signal,()=>{});
        written.push(row.id);
      }
      signal.throwIfAborted();
      committing=true;
      await save(next);resetPreview();
      notify(translate("Восстановлено")+" · "+count);clearBackup();setFile(null);
    } catch(error) {
      if(!committing || !store.client)await Promise.allSettled([...written.map(id=>store.remove(id)),...blocks.map(id=>vault.local.remove(id))]);
      throw error;
    }
  }
  return <form onSubmit={event=>{
    event.preventDefault();
    if(importing&&!file)return;
    run(async()=>{
      try { await (file?restoreBackup():createBackup()); }
      finally {if(active.current){setPassword("");setProgress("")}}
    });
  }}>
    <button type="button" disabled={busy} onClick={back}><ArrowLeft/>{translate("Назад")}</button>
    <div className="backupTabs">{[false,true].map(value=><button type="button" disabled={busy} key={String(value)} aria-pressed={importing===value}
      onClick={()=>{resetPreview();mode(value);setPassword("");if(!value){clearBackup();setFile(null)}}}>{value?<Upload/>:<Download/>}{translate(value?"Импорт":"Экспорт")}</button>)}</div>
    <small>{translate("В копию входят записи, основные и локальные файлы. Для подключённых папок сохраняются каталог и ключи. Импорт не заменяет существующее.")}</small>
    {importing&&<label className="backupPicker">
      <input hidden type="file" accept=".kystik" onChange={e=>{resetPreview();setFile(e.target.files[0]??null);e.target.value=""}}/>
      <FolderClosed/>{file?.name??translate("Выбрать копию для восстановления")}
    </label>}
    {file&&<button type="button" disabled={busy} onClick={()=>{resetPreview();clearBackup();setFile(null)}}>{translate("Отмена")}</button>}
    {!importing&&<Field label={translate("Куда сохраняю")} placeholder={translate("Например, USB или MEGA")} value={where} maxLength={70} onChange={e=>place(e.target.value)}/>}
    {review?<div className="restorePlan"><strong>{translate("Будет добавлено")} · {countSelected}</strong>
      <button type="button" onClick={()=>{skip(skipped.length?[]:review.rows.map(r=>r.id));allow(false)}}>{translate(skipped.length?"Выбрать все":"Снять выбор")}</button>
      {review.rows.map(r=><button type="button" key={r.id} aria-pressed={included(r.id)} onClick={()=>{allow(false);skip(included(r.id)?[...skipped,r.id]:skipped.filter(id=>id!==r.id))}}>{included(r.id)&&<Check/>}{r.title}</button>)}
      {countSelected>=10&&<button type="button" aria-pressed={approved} onClick={()=>allow(!approved)}>{approved&&<Check/>}{translate("Подтверждаю массовое восстановление")}</button>}
    </div>:<Field type="password" strength={!importing} autoComplete="new-password" label={translate("Пароль копии · от 6 символов")}
      required minLength={6} value={password} onChange={e=>setPassword(e.target.value)}/>}
    <button className="primary" disabled={busy||(importing&&!file)||!!review&&(!countSelected||countSelected>=10&&!approved)}>{progress||translate(importing?review?"Восстановить":"Предпросмотр":"Создать копию")}</button>
  </form>;
}