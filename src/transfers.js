import { Upload as TusUpload } from "tus-js-client";
import { translate } from "./language";

export function manager(signal,render){
  let mode="",wake,attempt;
  function change(state){mode=state;render(state)}
  function resume(){change("active");wake?.()}
  return {
    toggle(){
      if(mode==="active"){change("paused");attempt?.abort()}
      else if(mode)resume();
    },
    async perform(task){
      let failures=0;
      const stop=()=>{attempt?.abort();wake?.()};
      const online=()=>{if(mode==="retry")resume()};
      signal.addEventListener("abort",stop);
      window.addEventListener("online",online);
      change("active");
      try{
        while(true){
          signal.throwIfAborted();
          if(mode!=="active"){
            await new Promise(done=>{
              let timer;
              wake=()=>{clearTimeout(timer);wake=null;done()};
              if(mode==="retry")timer=setTimeout(resume,Math.min(15000,1000*2**Math.min(failures,4)));
            });
            continue;
          }
          attempt=new AbortController();
          try{return await task(attempt.signal)}
          catch(err){
            signal.throwIfAborted();
            if(attempt.signal.aborted)continue;
            const code=err.originalResponse?.getStatus()||err.status;
            if(code&&code<500&&![408,429].includes(code))throw Error(translate("Ошибка передачи")+" ("+code+")");
            if(!code&&!(err instanceof TypeError)&&!err.originalRequest&&navigator.onLine)throw err;
            failures++;change("retry");
          }
        }
      }finally{
        change("");attempt=null;signal.removeEventListener("abort",stop);window.removeEventListener("online",online);
      }
    }
  };
}

export function managed(client,config,path,blob,progress,control){
  let upload,finish;
  const pieces=[];
  let offset=0,reported=0;
  const direct=config.url.replace(".supabase.co",".storage.supabase.co");
  return control.perform(async signal=>{
    const {data,error}=await client.auth.getSession();
    if(error||!data?.session)throw Error(translate("Сеанс заблокирован"));
    const headers={authorization:"Bearer "+data.session.access_token,apikey:config.anon};
    signal.throwIfAborted();
    if(blob){
      return new Promise((resolve,reject)=>{
        const abort=()=>upload.abort(false).then(()=>reject(signal.reason),reject);
        finish=err=>{
          signal.removeEventListener("abort",abort);
          if(err)reject(err);else resolve();
        };
        if(!upload){
          upload=new TusUpload(blob,{
            endpoint:direct+"/storage/v1/upload/resumable",headers,
            chunkSize:6*1024*1024,retryDelays:null,storeFingerprintForResuming:false,
            metadata:{bucketName:"noctis-private",objectName:path,contentType:"application/octet-stream",cacheControl:"0"},
            onBeforeRequest:req=>{
              const origin=new URL(req.getURL()).origin;
              if(origin!==direct&&origin!==config.url)throw Error("Invalid upload host");
            },
            onProgress:(sent,total)=>progress(sent,total),
            onSuccess:()=>finish(),onError:err=>finish(err)
          });
        }
        upload.options.headers=headers;
        signal.addEventListener("abort",abort,{once:true});
        upload.start();
      });
    }
    const response=await fetch(config.url+"/storage/v1/object/noctis-private/"+path,{
      headers:{...headers,...(offset?{Range:"bytes="+offset+"-"}:{})},signal,cache:"no-store"
    });
    if(!response.ok)throw Object.assign(Error(),{status:response.status});
    if(response.status===200){pieces.length=0;offset=0}
    const range=response.headers.get("content-range");
    if(range&&!range.startsWith("bytes "+offset+"-"))throw Error(translate("Ошибка передачи"));
    const length=Number(response.headers.get("content-length"));
    const total=range?Number(range.split("/")[1]):length?offset+length:0;
    const reader=response.body.getReader();
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      pieces.push(value);offset+=value.byteLength;
      if(performance.now()-reported>80){progress(offset,total);reported=performance.now()}
    }
    if(total&&offset!==total)throw new TypeError("incomplete");
    return new Blob(pieces);
  });
}