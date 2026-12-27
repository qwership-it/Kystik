import { managed } from "./transfers";
export {manager} from "./transfers";
import { translate } from "./language";
import { createClient } from "@supabase/supabase-js";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const random = (size) => crypto.getRandomValues(new Uint8Array(size));
export function base64(bytes) {
  let raw = "";
  for (let n = 0; n < bytes.length; n += 16384)
    raw += String.fromCharCode(...bytes.subarray(n, n + 16384));
  return btoa(raw);
}
const bytes = (str) => Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0));
const keyFrom = (raw) =>
  crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
export async function derive(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytes(salt), hash: "SHA-256", iterations: 600000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function encrypt(key, data) {
  const iv = random(12);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    data,
  );
  return new Blob([iv, cipher]);
}
async function decrypt(key, data) {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: data.subarray(0, 12) },
    key,
    data.subarray(12),
  );
  return new Uint8Array(plain);
}
export async function seal(key, object) {
  const blob = await encrypt(key, encoder.encode(JSON.stringify(object)));
  return base64(new Uint8Array(await blob.arrayBuffer()));
}
export async function open(key, cipher) {
  return JSON.parse(decoder.decode(await decrypt(key, bytes(cipher))));
}
export async function wrap(password, raw = base64(random(32))) {
  const salt = base64(random(16));
  const key = await derive(password, salt);
  return { salt, wrapped: await seal(key, raw) };
}
export async function unlock(password, box) {
  try {
    const raw = await open(await derive(password, box.salt), box.wrapped);
    return { raw, key: await keyFrom(bytes(raw)) };
  } catch {
    throw Error(translate("Неверный мастер-пароль или повреждённое хранилище"));
  }
}
export async function encodeFile(file) {
  if (file.size > 49 * 1024 * 1024)
    throw Error(translate("Размер файла превышает 49 МиБ"));
  const raw = random(32);
  return {
    key: base64(raw),
    blob: await encrypt(await keyFrom(raw), await file.arrayBuffer()),
  };
}
export async function decodeFile(file, blob) {
  return new Blob([
    await decrypt(
      await keyFrom(bytes(file.key)),
      new Uint8Array(await blob.arrayBuffer()),
    ),
  ]);
}
export async function saveBlob(blob, name, handle) {
  if (handle){
    const writer=await handle.createWritable()
    try{await writer.write(blob); await writer.close()}catch(e){await writer.abort().catch(()=>{});throw e}
    return
  }
  if (window.KystikAndroid) {
    const bridge=window.KystikAndroid
    if(!bridge.beginSave(name,blob.size)) throw Error(translate("Сохранение уже выполняется"))
    try{
      for(let offset=0;offset<blob.size;offset+=196608){
        const part=new Uint8Array(await blob.slice(offset,offset+196608).arrayBuffer())
        if(!bridge.appendSave(base64(part)))throw Error(translate("Ошибка записи"))
      }
      return await new Promise((resolve,reject)=>{
        window.kystikSaved=success=>{delete window.kystikSaved;success?resolve():reject(new DOMException("Cancelled","AbortError"))}
        bridge.finishSave()
      })
    }catch(e){bridge.cancelSave();throw e}
  }
  if(window.chrome?.webview){
    return new Promise((resolve,reject)=>{
      function listener({data}){
        if(!data?.saved)return
        window.chrome.webview.removeEventListener('message',listener)
        if(data.saved==='done')resolve()
        else if(data.saved==='cancel')reject(new DOMException("Cancelled","AbortError"))
        else reject(Error(translate('Ошибка записи')))
      }
      window.chrome.webview.addEventListener('message',listener)
      saveAnchor(blob,name)
    })
  }
  saveAnchor(blob,name)
}
function saveAnchor(blob,name){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

const localDb = new Promise((resolve, reject) => {
  const req = indexedDB.open("noctis-1", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("vault");
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
async function transaction(action) {
  const db = await localDb;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("vault", "readwrite");
    let value;
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(tx.error || Error(conflict()));
    action(
      tx.objectStore("vault"),
      (data) => {
        value = data;
      },
      () => tx.abort(),
    );
  });
}
const conflict = () =>
  translate(
    "Данные изменились на другом устройстве. Обновите раздел и повторите.",
  );
const read = (id) =>
  transaction((store, done) => {
    store.get(id).onsuccess = (e) => done(e.target.result);
  });
export const setWallpaper = (image) =>
  transaction((store) => store.put(image, "background"));
export const rememberDirectory=(slot,root)=>transaction(store=>store.put(root,slot));
export const local = {
  read: () => read("main"),
  async write(row, expected) {
    await transaction((store, done, abort) => {
      store.get("main").onsuccess = (e) => {
        if (e.target.result?.revision !== expected) return abort();
        store.put(row, "main");
      };
    });
  },
  upload: (id, blob) => transaction((store) => store.add(blob, id)),
  download: (id) => read(id),
  remove: (id) => transaction((store) => store.delete(id)),
};
function checked(result) {
  if (result.error) throw Error(result.error.message);
  return result.data;
}
export function cloudClient(config) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url) || !config.anon)
    throw Error(translate("Укажите URL проекта и публичный ключ в настройках"));
  return createClient(config.url, config.anon, {
    auth: { persistSession: false, detectSessionInUrl: false },
  });
}
async function transfer(client,config,path,blob,signal,progress){
 const session=checked(await client.auth.getSession()).session
 signal.throwIfAborted()
 if(!session)throw Error(translate("Сеанс заблокирован"))
 return new Promise((resolve,reject)=>{
   const xhr=new XMLHttpRequest()
   const upload=!!blob
   xhr.open(upload?'POST':'GET',config.url+'/storage/v1/object/'+'noctis-private/'+path)
   xhr.setRequestHeader('apikey',config.anon)
   xhr.setRequestHeader('Authorization','Bearer '+session.access_token)
   if(upload)xhr.setRequestHeader('Content-Type','application/octet-stream')
   xhr.responseType='blob'
   const abort=()=>xhr.abort()
   signal.addEventListener('abort',abort,{once:true})
   xhr.onloadend=()=>signal.removeEventListener('abort',abort)
   const target=upload?xhr.upload:xhr
   target.onprogress=e=>progress(e.loaded,e.total||blob?.size)
   xhr.onload=async()=>{
      if(xhr.status>=200&&xhr.status<300)return resolve(xhr.response)
      let details
      try{details=JSON.parse(await xhr.response.text()).message}catch{}
      reject(Error(details||translate('Ошибка передачи')+' ('+xhr.status+')'))
   }
   xhr.onabort=()=>reject(new DOMException("Cancelled","AbortError"))
   xhr.onerror=()=>reject(Error(translate("Нет связи")))
   xhr.send(blob||null)
 })
}
export async function cloudLogin(config, email, password, signup) {
  const client = cloudClient(config);
  const auth = checked(
    await client.auth[signup ? "signUp" : "signInWithPassword"]({
      email,
      password,
    }),
  );
  if (!auth.session)
    throw Error(
      translate(
        "Подтвердите почту по ссылке из письма, затем войдите и создайте хранилище.",
      ),
    );
  return accountStore(client,config,auth.user.id);
}
export async function reconnect(config,owner,tokens){
  const client=cloudClient(config);
  const {data,error}=await client.auth.setSession(tokens);
  if(error||data?.user?.id!==owner||!data?.session){
    client.auth.stopAutoRefresh();
    throw Object.assign(Error(translate("Не удалось восстановить сеанс")),{
      expired:!error||[400,401,403].includes(error.status)
    });
  }
  return accountStore(client,config,owner);
}
function accountStore(client,config,owner){
  const files = client.storage.from("noctis-private");
  const path = (id) => owner + "/" + id;
  const table = () => client.from("noctis_vaults");
  return {
    client,
    owner,
    async read() {
      return checked(
        await table().select("box,revision").eq("owner", owner).maybeSingle(),
      );
    },
    async write(row, expected) {
      const query = expected
        ? table().update(row).eq("owner", owner).eq("revision", expected)
        : table().insert({ ...row, owner });
      if (!checked(await query.select("revision")).length)
        throw Error(conflict());
    },
    upload:(id,blob,signal,progress,control)=>control?managed(client,config,path(id),blob,progress,control):transfer(client,config,path(id),blob,signal,progress),
    download:(id,signal,progress,control)=>control?managed(client,config,path(id),null,progress,control):transfer(client,config,path(id),null,signal,progress),
    async remove(id) {
      checked(await files.remove([path(id)]));
    },
    async link(id) {
      return checked(await files.createSignedUrl(path(id), 3600)).signedUrl;
    },
    async update(fields) {
      checked(await client.auth.updateUser(fields));
    },
    close() {
      client.auth.stopAutoRefresh();
      client.auth.signOut({ scope: "local" }).catch(() => {});
    },
  };
}
export function emptyVault(name, email) {
  return {
    name,
    email,
    phone: "",
    plan: "Developer",
    notes: [],
    threads: [],
    files: [],
    secrets: [],
    links: [],
  };
}
export async function commit(session, data, wrapper = session.row?.box) {
  const { salt, wrapped } = wrapper;
  const row = {
    revision: crypto.randomUUID(),
    box: { salt, wrapped, cipher: await seal(session.key, data) },
  };
  await session.store.write(row, session.row?.revision);
  return { ...session, row, data };
}
export async function login(store, password, name, email, create) {
  const row = await store.read();
  if (row && create)
    throw Error(translate("Хранилище уже существует. Выберите вход."));
  if (!row && !create)
    throw Error(
      translate("Хранилище пока не создано. Выберите создание профиля."),
    );
  const wrapper = row?.box || (await wrap(password));
  const session = { store, row, ...(await unlock(password, wrapper)) };
  if (!row) return commit(session, emptyVault(name, email), wrapper);
  return { ...session, data: await open(session.key, wrapper.cipher) };
}