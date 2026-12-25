const backupKinds=["notes","threads","links","secrets","files","externalSources","externalFiles"];

function useTrashCleanup({session,current,save,run,clock,busy}) {
  const tried=ref(0);
  effect(()=>{
    if (!session || busy || Date.now()-tried.current<60000) return;
    const {data,store}=session;
    const trash=data.trash??[];
    const expired=trash.filter(row=>row.deleted <= Date.now()-30*86400000);
    if(!expired.length && !data.pendingRemoval?.length)return;
    tried.current=Date.now();
    run(async()=>{
      let next=session;
      if(expired.length) {
        const ids=expired.filter(row=>row.kind==="files").map(row=>row.entry.id);
        next=await save({...data,trash:trash.filter(row=>!expired.includes(row)),
          pendingRemoval:[...(data.pendingRemoval??[]),...ids]});
      }
      const pending=next.data.pendingRemoval??[];
      for (const id of pending) {
        if (current.current!==next) return;
        if(!next.data.files.some(entry=>entry.id===id)) await store.remove(id);
      }
      if(pending.length && current.current===next) await save({...next.data,pendingRemoval:[]},undefined,next);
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
  const [progress,setProgress]=state("");
  const active=ref(true);
  const controller=ref(new AbortController());
  effect(()=>()=>{active.current=false;controller.current.abort()},[]);
  const signal=controller.current.signal;
  const {store,data}=session;
  async function createBackup() {
    const name="Kystik-"+new Date().toISOString().slice(0,10)+".kystik";
    const handle=await chooseSavePath(name);
    const wrapper=await vault.wrap(password);
    const {key}=await vault.unlock(password,wrapper);
    const snapshot=Object.fromEntries(backupKinds.map(kind=>[kind,data[kind]??[]]));
    const cipher=await vault.seal(key,snapshot);
    const header=new TextEncoder().encode(JSON.stringify({version:1,...wrapper,cipher}));
    const length=new DataView(new ArrayBuffer(4));
    length.setUint32(0,header.length);
    const parts=[length.buffer,header];
    for(const [i,entry] of data.files.entries()) {
      setProgress((i+1)+" / "+data.files.length);
      signal.throwIfAborted();
      const blob=await store.download(entry.id,signal,()=>{});
      await vault.decodeFile(entry,blob);
      parts.push(blob);
    }
    signal.throwIfAborted();
    const backup=new Blob(parts,{type:"application/octet-stream"});
    if(window.KystikAndroid && backup.size>49*1024*1024)throw Error(translate("Размер файла превышает 49 МиБ"));
    await vault.saveBlob(backup,name,handle);
    notify(translate("Копия сохранена"));
  }
  async function restoreBackup() {
    const invalid=()=>Error(translate("Не удалось открыть копию"));
    if(file.size<4)throw invalid();
    const length=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0);
    if(length>file.size-4 || length>64*1024*1024)throw invalid();
    let offset=4+length;
    const header=JSON.parse(await file.slice(4,offset).text());
    if(header.version!==1)throw invalid();
    const {key}=await vault.unlock(password,header);
    const snapshot=await vault.open(key,header.cipher);
    const next={...data};
    const uploads=[];
    const existing=new Set([...(data.pendingRemoval??[]),...(data.trash??[]).map(row=>row.entry.id)]);
    for(const kind of backupKinds) for(const record of data[kind]??[]) existing.add(record.id);
    let count=0;
    for(const kind of backupKinds) {
      const additions=[];
      if(!Array.isArray(snapshot[kind]))throw invalid();
      for(const row of snapshot[kind]) {
        if(!/^[a-f0-9-]{36}$/i.test(row.id)||typeof row.title!=="string")throw invalid();
        if(["links","externalSources","externalFiles"].includes(kind))externalUrl(row.url);
        if(kind==="files") {
          if(!Number.isSafeInteger(row.size)||row.size<0||row.size>49*1024*1024)throw invalid();
          const end=offset+row.size+28;
          if(end>file.size)throw invalid();
          if(!existing.has(row.id))uploads.push([row,file.slice(offset,end)]);
          offset=end;
        }
        if(existing.has(row.id))continue;
        additions.push(row);
        existing.add(row.id);
        count++;
      }
      next[kind]=[...additions,...(data[kind]??[])];
    }
    if(offset!==file.size)throw invalid();
    if(!count)return notify(translate("Нет новых записей"));
    const written=[];
    let committing=false;
    try {
      for(const [i,[row,blob]] of uploads.entries()) {
        setProgress((i+1)+" / "+uploads.length);
        signal.throwIfAborted();
        await vault.decodeFile(row,blob);
        await store.upload(row.id,blob,signal,()=>{});
        written.push(row.id);
      }
      signal.throwIfAborted();
      committing=true;
      await save(next);
      notify(translate("Восстановлено")+" · "+count);clearBackup();setFile(null);
    } catch(error) {
      if(!committing || !store.client)await Promise.allSettled(written.map(id=>store.remove(id)));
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
      onClick={()=>{mode(value);setPassword("");if(!value){clearBackup();setFile(null)}}}>{value?<Upload/>:<Download/>}{translate(value?"Импорт":"Экспорт")}</button>)}</div>
    <small>{translate("Копия включает записи, фото и файлы вне корзины. При восстановлении добавятся только отсутствующие элементы.")}</small>
    {importing&&<label className="backupPicker">
      <input hidden type="file" accept=".kystik" onChange={e=>{setFile(e.target.files[0]??null);e.target.value=""}}/>
      <FolderClosed/>{file?.name??translate("Выбрать копию для восстановления")}
    </label>}
    {file&&<button type="button" disabled={busy} onClick={()=>{clearBackup();setFile(null)}}>{translate("Отмена")}</button>}
    <Field type="password" strength={!importing} autoComplete="new-password" label={translate("Пароль копии · от 12 символов")}
      required minLength={12} value={password} onChange={e=>setPassword(e.target.value)}/>
    <button className="primary" disabled={busy||(importing&&!file)}>{progress||translate(importing?"Восстановить":"Создать копию")}</button>
  </form>;
}