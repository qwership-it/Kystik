import { ZipWriter, BlobReader } from "@zip.js/zip.js/index-native.js";

// One outstanding write at a time, even for multi-gigabyte installers.
self.onmessage=async({data:{files,password}})=>{
  try{
    const sink=new WritableStream({
      write(bytes){
        return new Promise(resolve=>{
          self.onmessage=()=>resolve();
          self.postMessage({bytes});
        });
      }
    });
    const archive=new ZipWriter(sink,{useWebWorkers:false,level:0,zipCrypto:false,encryptionStrength:3,password});
    const names=new Set();
    let done=0,last=0;
    for(const file of files){
      const base=file.name.replace(/[\\/:*?"<>|\x00-\x1f]/g,"_").replace(/[. ]+$/,"")||"file";
      let name=base;
      for(let n=2;names.has(name.toLowerCase());n++)name=n+"-"+base;
      names.add(name.toLowerCase());
      await archive.add(name,new BlobReader(file),{
        lastModDate:new Date(file.lastModified),
        onprogress(value){
          if(performance.now()-last<100)return;
          last=performance.now();
          self.postMessage({progress:done+value});
        }
      });
      done+=file.size;
    }
    await archive.close();
    self.postMessage({done:true});
  }catch{self.postMessage({failed:true})}
};