function UpdateNotice({prefs,config,notify}) {
  const [status,setStatus]=state("");
  const [available,setAvailable]=state(false);
  const manual=ref(false);
  effect(()=>{native("accent:"+prefs.accent)},[prefs.accent]);
  effect(()=>{
    let active=true;
    async function check() {
      if(desktop)native(prefs.autoUpdate ? "update-auto" : "update-check");
      try {
        const response=await fetch(config.url+"/rest/v1/rpc/kystik_release",{method:"POST",
          headers:{apikey:config.anon,"Content-Type":"application/json"},body:"{}"});
        if(response.ok && active) setAvailable((await response.json())>20100);
      }catch{}
    }
    function receive(event){
      const result=event.data?.update;
      if(!result)return;
      if(result==="installed")notify(translate("Обновление готово. Перезапустите Kystik."));
      else if(result.startsWith("v"))setAvailable(true);
      else if(manual.current) notify(translate(result==="current"?"Установлена последняя версия":"Войдите в GitHub CLI для обновления"));
      setStatus(result);
      manual.current=false;
    }
    function manualCheck() {manual.current=true;check()}
    desktop?.addEventListener("message",receive);
    window.addEventListener("kystik-check",manualCheck);
    check();
    const timer=setInterval(check,6*3600000);
    return ()=>{
      active=false;
      clearInterval(timer);
      desktop?.removeEventListener("message",receive);
      window.removeEventListener("kystik-check",manualCheck);
    };
  },[prefs.autoUpdate]);
  if(status==="installed")return <small>{translate("Перезапустите Kystik")}</small>;
  if(!available)return null;
  return <a target="_blank" rel="noreferrer" href="https://github.com/qwership-it/Kystik/releases/latest">{translate("Доступно обновление")}</a>;
}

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
  function cancel() {
    const drag = pointer.current;
    if (!drag) return;
    clearTimeout(drag.timer);
    drag.node.style.removeProperty("translate");
    pointer.current = null;
    setHeld(null);
    setTarget(null);
  }
  effect(() => {
    window.addEventListener("blur", cancel);
    return () => { window.removeEventListener("blur",cancel); clearTimeout(pointer.current?.timer); };
  },[]);
  function start(e,index) {
    if (e.button !== 0 || !e.isPrimary || pointer.current) return;
    suppress.current = false;
    const node = e.currentTarget;
    node.setPointerCapture(e.pointerId);
    const drag = {node, index, x:e.clientX, y:e.clientY, id:e.pointerId};
    pointer.current = drag;
    drag.timer = setTimeout(() => {
      drag.active = true;
      suppress.current = true;
      setHeld(index);
    },1100);
  }
  function destination(e) {
    return [...e.currentTarget.closest(".launchTiles").children].findIndex(node => {
      const r=node.getBoundingClientRect();
      return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;
    });
  }
  function move(e) {
    const drag=pointer.current;
    if (!drag || drag.id !== e.pointerId) return;
    const x=e.clientX-drag.x, y=e.clientY-drag.y;
    if (!drag.active) {
      if (Math.hypot(x,y)>12) { suppress.current=true; cancel(); }
      return;
    }
    drag.node.style.translate=x+"px "+y+"px";
    setTarget(destination(e));
  }
  function end(e) {
    const drag=pointer.current;
    if (!drag || e.pointerId!==drag.id) return;
    const to=destination(e);
    if (drag.active && to>=0 && to!==drag.index) swap(drag.index,to);
    cancel();
  }
  return <div className={"launchTiles"+(prefs.layout==="list"?" list":"")}>
    {keys.map((key,i) => {
      const [,label,Symbol]=sections.find(row=>row[0]===key);
      return <div className={"launchSlot"+(target===i && i!==held?" receiving":"")} key={key}>
        <button type="button" className={"launchTile"+(held===i?" picked":"")} aria-label={label}
          onPointerDown={e=>start(e,i)} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel}
          onLostPointerCapture={cancel} onContextMenu={e=>e.preventDefault()}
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
  const active=tabs.some(([id])=>id===tab)?tab:"password";
  return <>
    <nav className="subNav">
      {tabs.map(([id,label,Symbol])=><button key={id} aria-pressed={id===active} onClick={()=>select(id)}><Symbol/>{translate(label)}</button>)}
    </nav>
    {active==="scripts" ? <ScriptList {...props}/> : props.prefs.stream ? <p>{translate("Редактор скрыт в режиме стрима.")}</p>
      : active==="qr" ? <QrMaker {...props}/> : <Generator {...props}/>}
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

function Generator({notify}) {
  const [options,setOptions]=useSetting("passwordOptions",{length:24,lower:true,upper:true,numbers:true,symbols:true,clear:true});
  const [value,setValue]=state(()=>generatePassword(options));
  function update(key,v) {
    const next={...options,[key]:v};
    if (!alphabets.some(([name])=>next[name])) return notify(translate("Выберите хотя бы один набор"));
    setOptions(next);
    setValue(generatePassword(next));
  }
  return <div className="hubList generator">
    <code>{value}</code>
    <div className="setting">{translate("Длина")}
      <div className="stepper">
        <button aria-label="−" disabled={options.length<=8} onClick={()=>update("length",options.length-1)}><Minus/></button>
        <output>{options.length}</output>
        <button aria-label="+" disabled={options.length>=128} onClick={()=>update("length",options.length+1)}><Plus/></button>
      </div>
    </div>
    {[...alphabets,["clear","Исключить похожие символы"]].map(([key,label])=>
      <Toggle key={key} value={options[key]} change={v=>update(key,v)}>{translate(label)}</Toggle>)}
    <div className="actions">
      <button onClick={()=>setValue(generatePassword(options))}><RefreshCw/>{translate("Создать заново")}</button>
      <button className="primary" onClick={async()=>{
        try {await navigator.clipboard.writeText(value);notify(translate("Скопировано"));}
        catch {notify(translate("Буфер обмена недоступен"));}
      }}><Copy/>{translate("Копировать")}</button>
    </div>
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
  return <div className="hubList generator">
    <textarea placeholder={translate("Текст или ссылка")} maxLength={500} value={value}
      onChange={event=>{setReady(false);edit(event.target.value)}}/>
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
  const [error,setError]=state(false);
  const [selected,select]=state(null);
  const client=session.store.client;
  async function reload() {
    const response=await client.rpc("kystik_session_list");
    setDevices(response.data??[]);
    setError(!!response.error);
  }
  effect(()=>{reload()},[client]);
  async function disconnect() {
    const response=await client.rpc("kystik_end_session",{target_session:selected.session_key});
    if(response.error) throw response.error;
    notify(translate(response.data ? "Сеанс завершён" : "Сеанс уже закрыт"));
    select(null);
    await reload();
  }
  const label=row=>row.device+" · "+row.browser_name+" · "+row.session_key.slice(0,6);
  return <div className="hubList deviceList">
    <div className="row"><button onClick={back}><ArrowLeft/>{translate("Назад")}</button>
      <span className="spacer"/><button disabled={busy} onClick={()=>run(reload)}><RefreshCw/>{translate("Обновить")}</button></div>
    {error && <p>{translate("Не удалось получить список устройств")}</p>}
    {devices.map(row=><div key={row.session_key} className="hubRow">
      <Laptop/><div><strong>{label(row)}</strong><small>{stamp(row.last_seen)}</small></div>
      {row.is_current ? <small>{translate("Это устройство")}</small>
        : <button disabled={busy} onClick={()=>select(row)}>{translate("Завершить")}</button>}
    </div>)}
    {selected && <div className="hubRow" role="alert">
      <div><strong>{translate("Завершить сеанс?")}</strong><small>{label(selected)}</small></div>
      <button disabled={busy} onClick={()=>select(null)}>{translate("Отмена")}</button>
      <button className="danger" disabled={busy} onClick={()=>run(disconnect)}>{translate("Подтвердить выход")}</button>
    </div>}
  </div>;
}
