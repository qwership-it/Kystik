function HomeTiles({sections, prefs, go, order, setOrder}) {
  const keys = [...new Set([...order, ...sections.map(([key]) => key)])].filter(key => sections.some(row => row[0] === key));
  const pointer = ref(null);
  const suppress = ref(false);
  const [target, setTarget] = state(null);
  const [held, setHeld] = state(null);
  function swap(a,b) {
    const next = [...keys];
    [next[a],next[b]] = [next[b],next[a]];
    setOrder(next);
  }
  const before=ref(null);
  const grid=ref();
  React.useLayoutEffect(()=>{
    const rects=before.current;
    before.current=null;
    if(!rects||!prefs.motion||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    for(const slot of grid.current.children){
      const a=rects.get(slot), b=slot.getBoundingClientRect();
      if(!a)continue;
      const dx=a.left-b.left,dy=a.top-b.top;
      if(Math.hypot(dx,dy)>1)slot.animate([{transform:"translate("+dx+"px,"+dy+"px)"},{transform:"none"}],
        {duration:320,easing:"cubic-bezier(.2,.72,.24,1)"});
    }
  },[order]);
  function cancel(e) {
    const drag=pointer.current;
    if(!drag||(e?.pointerId!=null&&e.pointerId!==drag.id))return;
    pointer.current=null;
    clearTimeout(drag.timer);
    cancelAnimationFrame(drag.frame);
    delete drag.node.dataset.holding;
    drag.node.style.removeProperty("translate");
    if(drag.node.hasPointerCapture(drag.id))drag.node.releasePointerCapture(drag.id);
    setHeld(null);setTarget(null);
  }
  effect(()=>{
    const reset=()=>{if(pointer.current){suppress.current=true;cancel()}};
    const escape=e=>{if(e.key==="Escape"&&pointer.current){e.preventDefault();e.stopImmediatePropagation();reset()}};
    window.addEventListener("keydown",escape,true);
    window.addEventListener("blur",reset);
    window.addEventListener("resize",reset);
    document.addEventListener("visibilitychange",reset);
    return ()=>{
      window.removeEventListener("keydown",escape,true);
      window.removeEventListener("blur",reset);
      window.removeEventListener("resize",reset);
      document.removeEventListener("visibilitychange",reset);
      reset();
    };
  },[]);
  function destination(drag){
    return drag.rects.findIndex(r=>drag.x>=r.left&&drag.x<=r.right&&drag.y>=r.top&&drag.y<=r.bottom);
  }
  function paint(drag){
    drag.frame=0;
    if(pointer.current!==drag||!drag.active)return;
    drag.node.style.translate=(drag.x-drag.startX)+"px "+(drag.y-drag.startY)+"px";
    const next=destination(drag);
    if(next!==drag.to){drag.to=next;setTarget(next)}
  }
  function start(e,index) {
    if(e.button!==0||!e.isPrimary||pointer.current)return;
    suppress.current=false;
    const node=e.currentTarget;
    node.setPointerCapture(e.pointerId);
    const drag={node,index,id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};
    pointer.current=drag;
    node.dataset.holding="true";
    drag.timer=setTimeout(()=>{
      if(pointer.current!==drag)return;
      if(!node.isConnected||!node.hasPointerCapture(drag.id)||document.hidden)return cancel();
      delete node.dataset.holding;
      drag.active=true;
      drag.rects=Array.from(grid.current.children,slot=>slot.getBoundingClientRect());
      suppress.current=true;
      setHeld(index);paint(drag);
    },1100);
  }
  function move(e) {
    const drag=pointer.current;
    if(!drag||drag.id!==e.pointerId)return;
    if(!(e.buttons&1)){suppress.current=true;cancel();return}
    drag.x=e.clientX;drag.y=e.clientY;
    if(!drag.active){
      if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>10)suppress.current=true;
      return;
    }
    if(!drag.frame)drag.frame=requestAnimationFrame(()=>paint(drag));
  }
  function end(e){
    const drag=pointer.current;
    if(!drag||e.pointerId!==drag.id)return;
    drag.x=e.clientX;drag.y=e.clientY;
    if(drag.active){
      const to=destination(drag);
      if(to>=0&&to!==drag.index){
        before.current=new Map(Array.from(grid.current.children,(node,i)=>[node,i===drag.index?drag.node.getBoundingClientRect():drag.rects[i]]));
        swap(drag.index,to);
      }
    }
    cancel();
  }
  return <div ref={grid} className={"launchTiles"+(prefs.layout==="list"?" list":"")}>
    {keys.map((key,i) => {
      const [,label,Symbol]=sections.find(row=>row[0]===key);
      return <div className={"launchSlot"+(target===i && i!==held?" receiving":"")} key={key}>
        <button type="button" className={"launchTile"+(held===i?" picked":"")} aria-label={label}
          onPointerDown={e=>start(e,i)} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel}
          onLostPointerCapture={cancel} onDragStart={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()}
          onKeyDown={e=>{
            if(!e.altKey || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
            e.preventDefault();
            const j=i+(["ArrowLeft","ArrowUp"].includes(e.key)?-1:1);
            if(j>=0 && j<keys.length) swap(i,j);
          }}
          onClick={e=>{ if (!suppress.current || e.detail===0) go(key); suppress.current=false; }}>
          <Symbol strokeWidth={1.45}/><span>{label}</span>
        </button>
      </div>;
    })}
  </div>;
}

function Utilities(props) {
  const [tab, select] = useSetting("utility","password");
  const tabs=[["password","Пароли",KeyRound],["qr","QR-код",QrCode]];
  if (desktop) tabs.push(["scripts","Команды",SquareTerminal]);
  tabs.push(["backup","Архив",History],["computer","Переезд",Monitor],["inspect","Проверка",ShieldCheck]);
  const active=tabs.some(([id])=>id===tab)?tab:"password";
  return <>
    <nav className="subNav">
      {tabs.map(([id,label,Symbol])=><button key={id} aria-pressed={id===active} disabled={props.busy} onClick={()=>select(id)}><Symbol/>{translate(label)}</button>)}
    </nav>
    {active==="scripts" ? <ScriptList {...props}/> : props.prefs.stream ? <p>{translate("Редактор скрыт в режиме стрима.")}</p>
      : ["backup","computer","inspect"].includes(active)?<ComputerTools key={active} panel={active} {...props}/> : active==="qr" ? <QrMaker {...props}/> : <Generator {...props}/>}
  </>;
}

const alphabets = [
  ["lower","Строчные","abcdefghijklmnopqrstuvwxyz"],
  ["upper","Заглавные","ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
  ["numbers","Цифры","0123456789"],
  ["symbols","Спецсимволы","!@#$%&*+-_?=,.:;()[]{}"]
];

function generatePassword(options) {
  const pools=alphabets.filter(([key])=>options[key]).map(([, ,pool])=>
    options.clear ? pool.replace(/[iIlLoO01]/g,"") : pool);
  const alphabet=pools.join("");
  const numbers=new Uint32Array(256);
  let index=numbers.length;
  function randomBelow(limit) {
    let n;
    do {
      if(index===numbers.length) {crypto.getRandomValues(numbers);index=0;}
      n=numbers[index++];
    } while (n>=4294967296-4294967296%limit);
    return n%limit;
  }
  const choose=pool=>pool[randomBelow(pool.length)];
  const chars=pools.map(choose);
  while(chars.length<options.length) chars.push(choose(alphabet));
  for(let i=chars.length-1;i>0;i--) {
    const j=randomBelow(i+1);
    [chars[i],chars[j]]=[chars[j],chars[i]];
  }
  return chars.join("");
}

const generatorDefaults={length:24,lower:true,upper:true,numbers:true,symbols:true,clear:true};
function Generator({notify,run,save,data,busy,prefs}) {
  const [options,setOptions]=useSetting("passwordOptions",generatorDefaults);
  const [saving,setSaving]=state(false);
  const [value,setValue]=state(()=>generatePassword(options));
  function update(key,v) {
    const next={...options,[key]:v};
    if (!alphabets.some(([name])=>next[name])) return notify(translate("Выберите хотя бы один набор"));
    setOptions(next);
    setValue(generatePassword(next));
  }
  return <div className="hubList generator">
    <code>{value}</code>
    <Strength value={value}/>
    {saving ? <form onSubmit={event=>{
      event.preventDefault();
      const fields=new FormData(event.currentTarget);
      const title=fields.get("title").trim(),user=fields.get("user").trim();
      if (!title || !user) return notify(translate("Укажите название и логин"));
      run(async()=>{
        await save({...data,secrets:[{id:uuid(),title,user,body:value,updated:Date.now()},...data.secrets]});
        setSaving(false);
        notify(translate("Сохранено в паролях"));
      });
    }}>
      <Field name="title" label={translate("Название")} required autoFocus/>
      <Field name="user" label={translate("Логин")} required/>
      <div className="actions">
        <button className="primary" disabled={busy}>{translate("Сохранить")}</button>
        <button type="button" disabled={busy} onClick={()=>setSaving(false)}>{translate("Отмена")}</button>
      </div>
    </form> : <>
    <div className="setting">{translate("Длина")}
      <div className="stepper">
        <button aria-label="−" disabled={options.length<=6} onClick={()=>update("length",options.length-1)}><Minus/></button>
        <NumberBox value={options.length} min={6} max={128} label={translate("Длина")} commit={n=>update("length",n)}/>
        <button aria-label="+" disabled={options.length>=128} onClick={()=>update("length",options.length+1)}><Plus/></button>
      </div>
    </div>
    {[...alphabets,["clear","Исключить похожие символы"]].map(([key,label])=>
      <Toggle key={key} value={options[key]} change={v=>update(key,v)}>{translate(label)}</Toggle>)}
    <div className="actions">
      <button onClick={()=>setValue(generatePassword(options))}><RefreshCw/>{translate("Создать заново")}</button>
      <button onClick={()=>setSaving(true)}>{translate("Сохранить")}</button>
      <button className="primary" onClick={()=>copyPassword(value,prefs.clipboardSeconds,notify)}><Copy/>{translate("Копировать")}</button>
    </div>
    </>}
  </div>;
}

function QrMaker({run,busy}) {
  const [value,edit]=state("");
  const canvas=ref();
  const [ready,setReady]=state(false);
  effect(()=>{
    if(!value) return;
    const node=canvas.current;
    let active=true;
    QRCode.toCanvas(node,value,{width:640,margin:4,errorCorrectionLevel:"M"})
      .then(()=>{if(active)setReady(true)}).catch(()=>setReady(false));
    return ()=>{active=false;};
  },[value]);
  return <div className="hubList generator qrMaker">
    <textarea placeholder={translate("Текст или ссылка")} maxLength={500} value={value}
      onChange={event=>{if(!event.target.value)setReady(false);edit(event.target.value)}}/>
    <canvas className="transferCode" ref={canvas} hidden={!ready} aria-label="QR"/>
    <button className="primary" disabled={!ready || busy} onClick={()=>run(async()=>{
      const handle=await chooseSavePath("Kystik-QR.png");
      const image=await new Promise(resolve=>canvas.current.toBlob(resolve));
      await vault.saveBlob(image,"Kystik-QR.png",handle);
    })}><Download/>{translate("Скачать PNG")}</button>
  </div>;
}

function Devices({session,run,busy,notify,back}) {
  const [devices,setDevices]=state([]);
  const [loading,setLoading]=state(false);
  const [error,setError]=state(false);
  const [selected,select]=state(null);
  const client=session.store.client;
  async function reload() {
    setLoading(true);
    try{
     const [response,bindings]=await Promise.all([client.rpc("kystik_session_list"),client.from("kystik_bindings").select("session_key,device_key")]);
     setDevices((response.data??[]).map(row=>({...row,code:bindings.data?.find(b=>b.session_key===row.session_key)?.device_key||row.session_key})));
     setError(!!response.error);
    }finally{setLoading(false)}
  }
  effect(()=>{reload()},[client]);
  async function disconnect() {
    const response=await client.rpc("kystik_end_session",{target_session:selected.session_key});
    if(response.error) throw response.error;
    notify(translate(response.data ? "Сеанс завершён" : "Сеанс уже закрыт"));
    select(null);
    await reload();
  }
  const label=row=>row.device+" · "+row.browser_name+" · "+row.code.slice(0,6);
  return <div className="hubList deviceList">
    <div className="row"><button onClick={back}><ArrowLeft/>{translate("Назад")}</button>
      <span className="spacer"/><button disabled={busy||loading} onClick={()=>run(reload)}><RefreshCw/>{translate("Обновить")}</button></div>
    {error && <p>{translate("Не удалось получить список устройств")}</p>}
    <div className="deviceScroll">{devices.map(row=><div key={row.session_key} className="hubRow">
      <Laptop/><div><strong>{label(row)}</strong><small>{stamp(row.last_seen)}</small></div>
      {row.is_current ? <small>{translate("Это устройство")}</small>
        : <button disabled={busy} onClick={()=>select(row)}>{translate("Завершить")}</button>}
    </div>)}</div>
    {selected && <div className="confirmRow" role="alert">
      <div><strong>{translate("Завершить сеанс?")}</strong><small>{label(selected)}</small></div>
      <button disabled={busy} onClick={()=>select(null)}>{translate("Отмена")}</button>
      <button className="danger" disabled={busy} onClick={()=>run(disconnect)}>{translate("Подтвердить выход")}</button>
    </div>}
  </div>;
}