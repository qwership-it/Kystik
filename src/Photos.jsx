import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Maximize2, UserRound, X } from "lucide-react";
import { translate as t } from "./language";

export const photoAccept = "image/jpeg,image/png,image/webp,image/gif,image/avif";
export async function photoType(blob) {
  const b = new Uint8Array(await blob.slice(0,32).arrayBuffer());
  const s = String.fromCharCode(...b);
  if (b[0]===255 && b[1]===216 && b[2]===255) return "image/jpeg";
  if (s.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (s.startsWith("GIF87a") || s.startsWith("GIF89a")) return "image/gif";
  if (s.startsWith("RIFF") && s.slice(8,12)==="WEBP") return "image/webp";
  if (s.slice(4,8)==="ftyp" && /avif|avis/.test(s.slice(8))) return "image/avif";
  return "";
}

export async function thumbnail(file, size=144) {
  if(file.size > 49*1024*1024)throw Error(t("Размер файла превышает 49 МиБ"));
  if(!await photoType(file))throw Error(t("Формат фото не поддерживается"));
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const c=document.createElement("canvas");
    c.width=c.height=size;
    const ctx=c.getContext("2d");
    ctx.fillStyle="#101725";
    ctx.fillRect(0,0,size,size);
    const side=Math.min(bitmap.width,bitmap.height);
    ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,size,size);
    return c.toDataURL("image/jpeg",size === 224 ? 0.88 : 0.67);
  } catch { throw Error(t("Не удалось открыть фото")); }
  finally { bitmap?.close(); }
}

export function AvatarEditor({value,update,busy,run}) {
  const input=useRef(null);
  const show=value.startsWith("data:image/jpeg;base64,");
  return <div className="avatarEditor">
    {show ? <img alt={t("Фото профиля")} src={value}/> : <UserRound size={28}/>}
    <input hidden ref={input} type="file" accept={photoAccept} onChange={e=>{
      const file=e.target.files[0];e.target.value="";
      if(file)run(async()=>update(await thumbnail(file,224)));
    }}/>
    <button type="button" disabled={busy} onClick={()=>input.current.click()}>
      <ImagePlus/>{t(show?"Изменить фото":"Добавить фото")}
    </button>
    {show && <button className="icon" type="button" disabled={busy} aria-label={t("Убрать фото")} onClick={()=>update("")}><X /></button>}
  </div>;
}

export function PhotoViewer({blob,onHide}) {
  const [url,setUrl]=useState("");
  const [error,setError]=useState(false);
  const [large,setLarge]=useState(false);
  const dialog=useRef(null);
  useEffect(()=>{
    const next=URL.createObjectURL(blob);
    setUrl(next);setError(false);
    return ()=>URL.revokeObjectURL(next);
  },[blob]);
  useEffect(()=>{
    if(!large)return;
    const node=dialog.current;
    node.showModal();
    const back=e=>{
      if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();setLarge(false)}
    };
    window.addEventListener("keydown",back,true);
    return ()=>{window.removeEventListener("keydown",back,true);node.close()};
  },[large]);
  if(error)return <small>{t("Не удалось открыть фото")}</small>;
  if(!url)return null;
  return <div className="photoView">
    <button type="button" aria-label={t("Увеличить фото")} onClick={()=>setLarge(true)}>
      <img src={url} alt={t("Фото")} onError={()=>setError(true)}/><Maximize2/>
    </button>
    <button type="button" className="icon" aria-label={t("Скрыть фото")} onClick={onHide}><X/></button>
    {large && <dialog ref={dialog} className="photoZoom" aria-label={t("Фото")} onCancel={()=>setLarge(false)} onClick={()=>setLarge(false)}>
      <img alt={t("Фото")} src={url}/>
      <button className="icon" aria-label={t("Закрыть фото")} type="button"><X/></button>
    </dialog>}
  </div>;
}

export function PhotoGallery({title, position, total, busy, transfer, blob, onMove, onClose, onWheel}) {
  const dialog = useRef(null);
  const [image, setImage] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    setFailed(false);
    if (!blob) { setImage(null); return; }
    const url = URL.createObjectURL(blob);
    setImage({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  function navigate(e) {
    if (!["ArrowLeft", "ArrowRight", "Escape"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") onClose();
    else if (!busy) onMove(e.key === "ArrowLeft" ? -1 : 1);
  }

  return <dialog ref={dialog} className="photoGallery" aria-label={t("Галерея")} onWheel={onWheel}
    onMouseUp={e=>{if(!busy&&(e.button===3||e.button===4))onMove(e.button===3?-1:1)}}
    onCancel={e => { e.preventDefault(); onClose(); }} onKeyDown={navigate}>
    <header>
      <strong>{title}</strong>
      <span aria-live="polite">{position + 1} / {total}</span>
      <button type="button" className="icon" aria-label={t("Закрыть фото")} onClick={onClose}><X /></button>
    </header>
    <div className="galleryStage">
      {image && image.blob === blob && !failed
        ? <img src={image.url} alt={title} onError={() => setFailed(true)} />
        : <p role="status">{busy && !failed
          ? `${transfer?.label ?? t("Загрузка фото…")} ${transfer ? transfer.percent + "%" : ""}`
          : t("Не удалось открыть фото")}</p>}
    </div>
    <footer>
      <button type="button" aria-label={t("Предыдущее фото")} disabled={!position || busy} onClick={() => onMove(-1)}><ChevronLeft /></button>
      <button type="button" aria-label={t("Следующее фото")} disabled={position + 1 === total || busy} onClick={() => onMove(1)}><ChevronRight /></button>
    </footer>
  </dialog>;
}