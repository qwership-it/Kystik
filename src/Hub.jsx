function usedBytes(data) {
  const deleted = (data.trash ?? []).filter(row => row.kind === "files").map(row => row.entry);
  return [...data.files, ...deleted].filter(entry=>!entry.drive).reduce((sum, entry) => sum + entry.size + 28, 0);
}

function toTrash(data, kind, id) {
  const entry = data[kind].find(item => item.id === id);
  if (!entry) throw Error(translate("Обновите раздел"));
  const provider = kind === "externalFiles" ? data.externalSources?.find(row => row.id === entry.sourceId) : undefined;
  return {...data, [kind]: data[kind].filter(row => row.id !== id),
    trash: [{kind, entry, provider, deleted: Date.now()}, ...(data.trash ?? [])]};
}

function SavedItems({data, run, save, busy, mask, session}) {
  const rows = data.trash ?? [];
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
    if(row.entry.drive)await rootFor(session,row.entry.drive,true);
    await save({...data, trash:data.trash.filter(item => item !== row)});
    if (row.kind === "files") await removeExtra(session,row.entry);
  }
  return <div className="hubList">
    <small>{translate("Автоочистка через 30 дней")}</small>
    <label className="search"><Search/><input placeholder={translate("Поиск")} value={query} onChange={e => search(e.target.value)}/></label>
    {!filtered.length && <p>{translate(query ? "Ничего не найдено" : "Здесь пока пусто")}</p>}
    {filtered.map(row => {
      const {entry,kind} = row;
      const page = kind === "files" ? fileKind(entry) === "photos" ? "photos" : "files" : "library";
      const label = kind === "files" ? translate(page === "photos" ? "Фото" : "Файлы")
        : entryTypes().find(([key]) => key === kind)?.[1] ?? translate("Внешние источники");
      return <div key={entry.id} className="hubRow">
        <div><strong>{mask("hideNames",entry.title)}</strong><small>{label} · {stamp(row.deleted || entry.updated)}</small></div>
        <>
          <button disabled={busy} onClick={() => run(() => restore(row))}><RotateCcw/>{translate("Вернуть")}</button>
          <DeleteAction target={row} label="Удалить навсегда" title={mask("hideNames",entry.title)}
            disabled={busy} compact onDelete={() => run(() => purge(row))}/>
        </>
      </div>;
    })}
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