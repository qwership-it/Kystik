// The destination is chosen locally. No credentials or file data go to the
// external source URL. Its sync client handles the completed encrypted ZIP.
async function exportPack(files,password,name,signal,progress){
  let sink,worker;
  const chunks=[];
  try{
    if(window.showSaveFilePicker&&!window.KystikAndroid){
      const file=await window.showSaveFilePicker({suggestedName:name,types:[{description:"ZIP",accept:{"application/zip":[".zip"]}}]});
      if(files.some(input=>input.name.toLowerCase()===file.name.toLowerCase()))throw Error();
      signal.throwIfAborted();
      sink=await file.createWritable();
    }
    signal.throwIfAborted();
    const url=URL.createObjectURL(new Blob([KYSTIK_PACK_SOURCE],{type:"text/javascript"}));
    try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
    await new Promise((resolve,reject)=>{
      signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
      worker.onerror=()=>reject(Error());
      worker.onmessage=async({data})=>{
        try{
          if(data.failed)throw Error();
          if(data.done)return resolve();
          if(data.bytes){
            if(sink)await sink.write(data.bytes);
            else chunks.push(data.bytes);
            worker.postMessage(true);
          }else progress(data.progress);
        }catch(error){reject(error)}
      };
      worker.postMessage({files,password});
    });
    signal.throwIfAborted();
    if(sink)await sink.close();
    else await vault.saveBlob(new Blob(chunks,{type:"application/zip"}),name);
  }catch(error){
    if(sink)await sink.abort().catch(()=>{});
    throw error;
  }finally{worker?.terminate()}
}

function CloudPack(){
  const [files,choose]=state([]),[status,message]=state(""),[percent,update]=state(null);
  const task=ref(),picker=ref();
  const total=files.reduce((sum,file)=>sum+file.size,0);
  const limit=window.KystikAndroid?46:window.showSaveFilePicker?Infinity:128;
  const tooLarge=total>limit*1048576||files.length>1000;
  effect(()=>()=>task.current?.abort(),[]);
  async function submit(event){
    event.preventDefault();
    if(task.current||!files.length||tooLarge)return;
    const form=event.currentTarget;
    const password=form.archivePassword.value;
    if(password!==form.repeatPassword.value){message(translate("Пароли не совпадают"));return}
    const job=task.current=new AbortController();
    message("");update(0);
    const name="Kystik-"+new Date().toISOString().slice(0,10)+"-"+crypto.randomUUID().slice(0,8)+".zip";
    try{
      await exportPack(files,password,name,job.signal,n=>update(Math.min(99,Math.floor(100*n/Math.max(1,total)))));
      form.reset();choose([]);message(translate("Архив создан"));
    }catch(error){
      message(translate(job.signal.aborted||error.name==="AbortError"?"Отменено":"Не удалось записать ZIP. Проверьте имя и свободное место."));
    }finally{task.current=null;update(null)}
  }
  return <details className="cloudPack">
    <summary><LockKeyhole />{translate("Зашифрованный ZIP")}</summary>
    <p>{translate("Сохраните ZIP в папку синхронизации облака или на внешний диск. Имена файлов видны. Для распаковки нужен пароль и 7-Zip.")}</p>
    <form onSubmit={submit}>
      <input hidden ref={picker} type="file" multiple onChange={event=>{choose([...event.target.files]);message("")}} />
      <button type="button" disabled={percent!=null} onClick={()=>picker.current.click()}><FolderUp />{translate("Выбрать файлы")}{!!files.length&&" · "+files.length+" · "+(total/1048576).toFixed(1)+" MB"}</button>
      {tooLarge?<small>{files.length>1000?translate("До 1000 файлов за один раз"):translate("Лимит на этом устройстве")+" · "+limit+" MB"}</small>:!!files.length&&<>
        <Field name="archivePassword" type="password" autoComplete="new-password" label={translate("Пароль архива · от 12 символов")} disabled={percent!=null} minLength={12} required strength />
        <Field name="repeatPassword" type="password" autoComplete="new-password" label={translate("Повторите пароль")} disabled={percent!=null} required />
        {percent==null?<button className="primary">{translate("Сохранить ZIP")}</button>:
        <button type="button" onClick={()=>task.current?.abort()}><X/>{translate("Отмена")} · {percent}%</button>}
      </>}
      {status&&<small role="status">{status}</small>}
    </form>
  </details>
}