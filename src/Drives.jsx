import "./storage.css";
const driveNames={device:"На этом устройстве",mega:"MEGA",filen:"Filen",drive:"Google Drive",onedrive:"OneDrive",disk:"Внешний диск"};
const driveName=(id,remote)=>translate(driveNames[id]||(remote?"Облако Kystik":"Основное хранилище"));
const driveSlot=(session,id)=>"directory:"+(session.store.owner||"local")+":"+id;
async function linkDrive(session,id){
  const folder=await window.showDirectoryPicker({id:"kystik-"+id,mode:"readwrite"});
  const root=folder.name==="Kystik.vault"?folder:await folder.getDirectoryHandle("Kystik.vault",{create:!session.data.driveIds?.[id]}).catch(e=>{
    if(e.name==="NotFoundError")throw Error(translate("Выберите исходную папку этого хранилища"));
    throw e;
  });
  const slot=driveSlot(session,id);
  const marker=session.data.driveIds?.[id];
  const label=marker||uuid();
  if(marker){
    try{await root.getFileHandle(label+".volume")}
    catch{throw Error(translate("Выберите исходную папку этого хранилища"))}
  }else await root.getFileHandle(label+".volume",{create:true});
  await vault.rememberDirectory(slot,root);
  return label;
}
async function rootFor(session,id,ask=false){
  if(!id||id==="device")return null;
  if(!Object.hasOwn(driveNames,id))throw Error(translate("Обновите раздел"));
  const dir=await vault.local.download(driveSlot(session,id));
  const options={mode:"readwrite"};
  if(dir&&(await dir.queryPermission(options)==="granted"||ask&&await dir.requestPermission(options)==="granted")){
    await dir.getFileHandle(session.data.driveIds?.[id]+".volume");
    return dir;
  }
  throw Error(translate("Подключите папку этого облака на устройстве"));
}
const objectName=(id,n)=>id+"-"+n+".bin";
async function removeExtra(session,entry){
  if(!entry.drive)return session.store.remove(entry.id);
  const dir=await rootFor(session,entry.drive);
  for(let n=0;n<entry.parts.length;n++){
    const name=objectName(entry.id,n);
    if(dir)await dir.removeEntry(name).catch(e=>{if(e.name!=="NotFoundError")throw e});
    else await vault.local.remove(name);
  }
}
async function putExtra(session,drive,id,file,signal,progress){
  const dir=await rootFor(session,drive,true);
  const parts=[],block=16*1024*1024;
  try{
    for(let offset=0;offset<file.size||!parts.length;offset+=block){
      signal.throwIfAborted();
      const {blob,key}=await vault.encodeFile(file.slice(offset,offset+block));
      signal.throwIfAborted();
      const name=objectName(id,parts.length);
      parts.push(key);
      if(dir){
        const target=await dir.getFileHandle(name,{create:true});
        await vault.saveBlob(blob,name,target);
      }else await vault.local.upload(name,blob);
      progress(Math.min(file.size,offset+block),file.size);
    }
    return parts;
  }catch(e){await removeExtra(session,{id,drive,parts}).catch(()=>{});throw e}
}
async function* plainParts(session,entry,signal,progress=()=>{},manager){
  if(!entry.drive){
    const blob=await session.store.download(entry.id,signal,progress,manager);
    signal.throwIfAborted();
    yield await vault.decodeFile(entry,blob);
    return;
  }
  const dir=await rootFor(session,entry.drive);
  let length=0;
  for(const [index,key] of entry.parts.entries()){
    signal.throwIfAborted();
    const name=objectName(entry.id,index);
    const blob=dir?await (await dir.getFileHandle(name)).getFile():await vault.local.download(name);
    if(!blob)throw Error(translate("Файл отсутствует на этом устройстве"));
    const plain=await vault.decodeFile({key},blob);
    length+=plain.size;
    progress(length,entry.size);
    yield plain;
  }
  if(length!==entry.size)throw Error(translate("Неверный размер файла"));
}
async function plainFile(session,entry,signal,progress,manager){
  const parts=[];
  for await(const part of plainParts(session,entry,signal,progress,manager))parts.push(part);
  return new Blob(parts,{type:entry.imageType||"application/octet-stream"});
}
const cleanName=name=>{
  const result=String(name).replace(/[\\/:*?"<>|\x00-\x1f]/g,"_").replace(/[. ]+$/g,"").slice(0,200);
  if(!result||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(result))return "_"+result;
  return result;
};
async function freshDirectory(){
  const dir=await window.showDirectoryPicker({mode:"readwrite"});
  return dir.getDirectoryHandle("Kystik-"+new Date().toISOString().slice(0,10)+"-"+uuid().slice(0,12),{create:true});
}
async function exportEntries(session,entries,signal,status,manager){
  const batch=entries.length>1;
  const folder=batch&&window.showDirectoryPicker&&!window.KystikAndroid?await freshDirectory():null;
  const used=new Set();
  for(const [i,entry] of entries.entries()){
    signal.throwIfAborted();
    let dir=folder;
    if(dir&&entry.album)for(const component of entry.album.split("/").slice(0,32))dir=await dir.getDirectoryHandle(cleanName(component),{create:true});
    const base=cleanName(entry.title);
    let name=base;
    for(let n=2;used.has(name.toLowerCase());n++)name=n+"-"+base;
    used.add(name.toLowerCase());
    const handle=dir?await dir.getFileHandle(name,{create:true}):entry.drive&&window.showSaveFilePicker&&!window.KystikAndroid?await window.showSaveFilePicker({suggestedName:name}):await chooseSavePath(name);
    const progress=(done,total)=>status(i,entry,Math.floor(done*100/Math.max(1,total)));
    progress(0,entry.size);
    if(handle){
      const sink=await handle.createWritable();
      try{
        for await(const part of plainParts(session,entry,signal,progress,manager)){
          signal.throwIfAborted();await sink.write(part);
        }
        signal.throwIfAborted();await sink.close();
      }catch(e){await sink.abort().catch(()=>{});if(dir)await dir.removeEntry(name).catch(()=>{});throw e}
    }else{
      const blob=await plainFile(session,entry,signal,progress,manager);
      signal.throwIfAborted();await vault.saveBlob(blob,name);
    }
  }
}
function DriveSwitch({session,drive,change,remote,busy,run,save,notify}){
  const [linked,mark]=state(false);
  const [space,setSpace]=state(null);
  const folder=drive&&drive!=="device";
  effect(()=>{
    let live=true;mark(false);
    if(folder)rootFor(session,drive).then(()=>{if(live)mark(true)}).catch(()=>{});
    if(drive==="device")navigator.storage?.estimate?.().then(v=>{if(live)setSpace(v.quota-v.usage)}).catch(()=>{});
    return ()=>{live=false};
  },[drive,session.store]);
  const options=["",...Object.keys(driveNames).filter(id=>id==="device"||window.showDirectoryPicker||session.data.driveIds?.[id])];
  return <div className="driveSelector">
    <Choice label={translate("Место хранения")} value={drive} disabled={busy} options={options.map(id=>[id,driveName(id,remote)])} onChange={change}/>
    {folder&&<button disabled={busy||!window.showDirectoryPicker} onClick={()=>run(async()=>{
      try{
        const marker=await linkDrive(session,drive);
        if(!session.data.driveIds?.[drive])await save({...session.data,driveIds:{...session.data.driveIds,[drive]:marker}});
        mark(true);notify(translate("Папка подключена"));
      }catch(e){if(e.name!=="AbortError")throw e}
    })}><FolderClosed/>{translate(linked?"Подключено":"Выбрать папку")}</button>}
    {folder&&!linked&&<small>{translate("Выберите папку синхронизации или внешний диск.")}</small>}
    {drive==="device"&&<small>{translate("Только здесь")}{space>0?" · ≈ "+formatSize(space)+" "+translate("свободно"):""}</small>}
  </div>
}
function AskAction({title,body,onConfirm,cancel}){
  const node=ref();
  effect(()=>{const dialog=node.current;dialog.showModal();return ()=>dialog.close()},[]);
  return <dialog ref={node} className="archiveDialog" onCancel={e=>{e.preventDefault();cancel()}}>
    <h3>{title}</h3><div className="askBody">{body}</div>
    <div className="actions"><button autoFocus onClick={cancel}>{translate("Отмена")}</button>
    <button className="primary" onClick={()=>{cancel();onConfirm()}}>{translate("Подтвердить")}</button></div>
  </dialog>
}
function archiveLog(data,entry){
  return {...data,archiveLogs:[{id:uuid(),time:Date.now(),...entry},...(data.archiveLogs||[])].slice(0,300)};
}
function VersionList({items,item,choose,busy,run,save,data,notify}){
  const versions=items.filter(f=>normalized(f.title)===normalized(item.title)&&(f.album||"")===(item.album||"")).sort((a,b)=>b.updated-a.updated);
  if(versions.length<2)return null;
  return <details className="versionList"><summary>{translate("Версии")} · {versions.length}</summary>
    {versions.map((f,i)=><div className="row" key={f.id}>
      <button disabled={busy} aria-pressed={item===f} onClick={()=>choose(f.id)}>{i===0?"● ":""}{stamp(f.created||f.updated)} · {formatSize(f.size)}</button>
      {i>0&&<Icon icon={RotateCcw} title={translate("Восстановить")} disabled={busy} action={()=>run(async()=>{
        await save({...data,files:data.files.map(row=>row.id===f.id?{...row,created:row.created||row.updated,updated:Date.now()}:row)});
        choose(f.id);notify(translate("Версия восстановлена"));
      })}/>}
    </div>)}
  </details>
}