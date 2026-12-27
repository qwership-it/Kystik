import {sha256} from "@noble/hashes/sha256";
import {bytesToHex} from "@noble/hashes/utils";
import { ZipWriter, BlobReader, configure } from "@zip.js/zip.js/index-native.js";

// One outstanding write at a time, even for multi-gigabyte installers.
self.onmessage=async({data:{files,password,checkFile}})=>{
  try{
    const hash=sha256.create();
    if(checkFile){
      for(let offset=0;offset<checkFile.size;offset+=4194304){
        hash.update(new Uint8Array(await checkFile.slice(offset,offset+4194304).arrayBuffer()));
        self.postMessage({progress:Math.min(checkFile.size,offset+4194304)});
      }
      self.postMessage({digest:bytesToHex(hash.digest()).toUpperCase()});
      return;
    }
    let size=0;
    const sink=new WritableStream({
      write(bytes){
        hash.update(bytes);size+=bytes.length;
        return new Promise(resolve=>{
          self.onmessage=()=>resolve();
          self.postMessage({bytes});
        });
      }
    });
    configure({maxWorkers:2});
    const outer=new ZipWriter(sink,{useWebWorkers:false,level:0,zipCrypto:false,encryptionStrength:3,password});
    const channel=new TransformStream();
    const archive=new ZipWriter(channel.writable,{useWebWorkers:false,level:0});
    const envelope=outer.add("Kystik.zip",channel.readable,{zip64:true});
    envelope.catch(()=>self.postMessage({failed:true}));
    const names=new Set();
    let done=0,last=0;
    for(const file of files){
      const base=file.name.replace(/[\\/:*?"<>|\x00-\x1f]/g,"_").replace(/[. ]+$/,"")||"file";
      const prefix=(file.webkitRelativePath||"").split("/").slice(0,-1).filter(part=>part&&part!=="."&&part!=="..").map(part=>part.replace(/[\\:]/g,"_")+"/").join("");
      let name=prefix+base;
      for(let n=2;names.has(name.toLowerCase());n++)name=prefix+n+"-"+base;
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
    await envelope;
    await outer.close();
    self.postMessage({done:true,digest:bytesToHex(hash.digest()).toUpperCase(),size});
  }catch{self.postMessage({failed:true})}
};