function usedBytes(data) {
  const deleted = (data.trash ?? []).filter(row => row.kind === "files").map(row => row.entry);
  return [...data.files, ...deleted].reduce((sum, entry) => sum + entry.size + 28, 0);
}

function favorites(data) {
  return ["files", ...entryTypes().map(([kind]) => kind)].flatMap(kind =>
    data[kind].filter(entry => entry.favorite).map(entry => ({kind, entry})));
}

function HomeTiles({sections, data, go, prefs, order, setOrder, editing, edit, change}) {
  const keys = [...new Set([...order, ...sections.map(([key]) => key)])].filter(key => sections.some(row => row[0] === key));
  const [dragging, drag] = state(null);
  function move(key, target) {
    if (!keys.includes(key) || !keys.includes(target) || key === target) return;
    const next = keys.filter(other => other !== key);
    next.splice(keys.indexOf(target), 0, key);
    setOrder(next);
  }
  const photos = data.files.filter(item => fileKind(item) === "photos").length;
  const counts = {
    library: entryTypes().reduce((sum,[kind]) => sum + data[kind].length, 0),
    photos, files: data.files.length - photos, starred: favorites(data).length, trash: data.trash?.length ?? 0
  };
  return <div className="menuBuilder">
    <div className="menuControls">
      <button type="button" aria-pressed={editing} onClick={() => edit(!editing)}>
        {editing ? <Check/> : <LayoutDashboard/>}{translate(editing ? "Готово" : "Настроить меню")}
      </button>
      {editing && <>
        <button onClick={() => change("compactHome", !prefs.compactHome)}>{translate(prefs.compactHome ? "Крупнее" : "Компактнее")}</button>
        <button onClick={() => setOrder([])}><RotateCcw/>{translate("Сбросить порядок")}</button>
      </>}
    </div>
    <div className={"tiles dashboard hubTiles " + prefs.layout + (prefs.compactHome ? " dense" : "")}>
      {keys.map((key, index) => {
        const [,label,Symbol] = sections.find(row => row[0] === key);
        return <div key={key} className={"tileSlot" + (dragging === key ? " moving" : "")}
          draggable={editing} onDragStart={e => { e.dataTransfer.setData("text/plain", key); drag(key); }}
          onDragOver={e => { if (editing) e.preventDefault(); }}
          onDrop={e => { e.preventDefault(); if (editing) move(dragging, key); drag(null); }}
          onDragEnd={() => drag(null)}>
          <button type="button" className="tileMain" aria-label={label} onClick={() => !editing && go(key)}>
            <Symbol className="large" strokeWidth={1.6}/><span>{label}</span>
            {editing ? <GripVertical/> : counts[key] != null && <small>{counts[key]}</small>}
          </button>
          {editing && <div className="moveControls">
            <button disabled={!index} aria-label={translate("Раньше")+" "+label} onClick={() => move(key, keys[index-1])}><ArrowUp/></button>
            <button disabled={index === keys.length-1} aria-label={translate("Позже")+" "+label} onClick={() => move(key, keys[index+1])}><ArrowDown/></button>
          </div>}
        </div>;
      })}
    </div>
  </div>;
}

function toTrash(data, kind, id) {
  const entry = data[kind].find(item => item.id === id);
  if (!entry) throw Error(translate("Обновите раздел"));
  const provider = kind === "externalFiles" ? data.externalSources?.find(row => row.id === entry.sourceId) : undefined;
  return {...data, [kind]: data[kind].filter(row => row.id !== id),
    trash: [{kind, entry, provider, deleted: Date.now()}, ...(data.trash ?? [])]};
}

function SavedItems({data, trash, run, save, busy, mask, openSearchResult, session}) {
  const rows = trash ? data.trash ?? [] : favorites(data);
  const [query, search] = state("");
  const filtered = rows.filter(row => normalized(row.entry.title).includes(normalized(query)));
  function restore(row) {
    const {entry, kind} = row;
    if (data[kind].some(item => item.id === entry.id)) throw Error(translate("Обновите раздел"));
    const restored = {...data, [kind]:[entry,...data[kind]], trash:data.trash.filter(item => item !== row)};
    if (row.provider && !data.externalSources?.some(item => item.id === row.provider.id)) {
      restored.externalSources = [row.provider,...(data.externalSources ?? [])];
      restored.trash = restored.trash.filter(item => item.entry.id !== row.provider.id);
    }
    return save(restored);
  }
  async function purge(row) {
    await save({...data, trash:data.trash.filter(item => item !== row)});
    if (row.kind === "files") await session.store.remove(row.entry.id);
  }
  return <div className="hubList">
    <label className="search"><Search/><input placeholder={translate("Поиск")} value={query} onChange={e => search(e.target.value)}/></label>
    {!filtered.length && <p>{translate(query ? "Ничего не найдено" : "Здесь пока пусто")}</p>}
    {filtered.map(row => {
      const {entry,kind} = row;
      const page = kind === "files" ? fileKind(entry) === "photos" ? "photos" : "files" : "library";
      const label = kind === "files" ? translate(page === "photos" ? "Фото" : "Файлы")
        : entryTypes().find(([key]) => key === kind)?.[1] ?? translate("Внешние источники");
      return <div key={entry.id} className="hubRow">
        <div><strong>{mask("hideNames",entry.title)}</strong><small>{label} · {stamp(row.deleted || entry.updated)}</small></div>
        {trash ? <>
          <button disabled={busy} onClick={() => run(() => restore(row))}><RotateCcw/>{translate("Вернуть")}</button>
          <DeleteAction target={row} label="Удалить навсегда" title={mask("hideNames",entry.title)}
            disabled={busy} compact onDelete={() => run(() => purge(row))}/>
        </> : <button onClick={() => openSearchResult({id:entry.id,page})}>{translate("Открыть")}<ChevronRight/></button>}
      </div>;
    })}
  </div>;
}

function Generator({prefs, notify}) {
  const [length, setLength] = state(24);
  const [symbols, setSymbols] = state(true);
  const [value, setValue] = state("");
  function generate() {
    const alphabet = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789" + (symbols ? "!@#$%&*+-_?" : "");
    let password = "";
    while (password.length < length) {
      for (const byte of crypto.getRandomValues(new Uint8Array(64))) {
        if (byte < 256 - 256 % alphabet.length) password += alphabet[byte % alphabet.length];
        if (password.length === length) break;
      }
    }
    setValue(password);
  }
  effect(() => { if (!prefs.stream) generate(); else setValue(""); }, [length,symbols,prefs.stream]);
  if (prefs.stream) return <p>{translate("Редактор скрыт в режиме стрима.")}</p>;
  return <div className="hubList generator">
    <code>{value}</code>
    <div className="row">{translate("Длина")}<span className="spacer"/>
      <Choice label={translate("Длина")} value={length} options={[12,16,20,24,32,48,64].map(n => [n,String(n)])} onChange={setLength}/>
    </div>
    <Toggle value={symbols} change={setSymbols}>{translate("Спецсимволы")}</Toggle>
    <div className="actions">
      <button onClick={generate}><RefreshCw/>{translate("Создать заново")}</button>
      <button className="primary" onClick={async () => {
        try { await navigator.clipboard.writeText(value); notify(translate("Скопировано")); }
        catch { notify(translate("Буфер обмена недоступен")); }
      }}><Copy/>{translate("Копировать")}</button>
    </div>
  </div>;
}

function Devices({session, remote, logout, run, busy, notify}) {
  const [devices, setDevices] = state([]);
  const [error,setError] = state(false);
  const [confirm, ask] = state(false);
  const client = session.store.client;
  async function reload() {
    if (!client) return;
    const response = await client.rpc("kystik_devices");
    setDevices(response.data ?? []);
    setError(!!response.error);
  }
  effect(() => { reload(); }, [client]);
  async function disconnect() {
    const {error} = await client.auth.signOut({scope:"others"});
    if (error) throw error;
    ask(false);
    notify(translate("Другие сеансы завершены"));
    await reload();
  }
  return <div className="hubList">
    {!remote && <p>{translate("Локальное хранилище доступно на этом устройстве.")}</p>}
    {error && <p>{translate("Не удалось получить список устройств")}</p>}
    {devices.map((row,i) => <div key={i} className="hubRow">
      <Laptop/><div><strong>{row.device}{row.is_current ? " · "+translate("Это устройство") : ""}</strong>
      <small>{translate("Последнее обновление")} · {stamp(row.last_seen)}</small></div>
    </div>)}
    {remote && <small>{translate("После выхода на других устройствах доступ может сохраняться до истечения текущего токена.")}</small>}
    <div className="actions">
      {remote && <>
        <button disabled={busy} onClick={() => run(reload)}><RefreshCw/>{translate("Обновить")}</button>
        <button disabled={busy} onClick={() => confirm ? run(disconnect) : ask(true)}>{translate(confirm ? "Подтвердить выход" : "Завершить другие сеансы")}</button>
        {confirm && <button onClick={() => ask(false)}>{translate("Отмена")}</button>}
      </>}
      <button disabled={busy} onClick={logout}><LogOut/>{translate("Выйти")}</button>
    </div>
  </div>;
}

function TransferCode({address}) {
  const canvas = ref();
  const [failed,setFailed] = state(false);
  effect(() => {
    setFailed(false);
    QRCode.toCanvas(canvas.current,address,{width:440,margin:4,errorCorrectionLevel:"M"}).catch(() => setFailed(true));
  },[address]);
  return failed ? <small>{translate("Используйте ссылку")}</small> : <canvas className="transferCode" ref={canvas} aria-label="QR"/>;
}
