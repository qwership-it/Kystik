import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trash2, RotateCcw, Keyboard } from "lucide-react";
import { translate as t } from "./language";
import "./delete.css";

function shortcut(e) {
  const match = /^(?:Key([A-Z])|Digit([0-9])|(Delete))$/.exec(e.code);
  if (!match || e.isComposing || e.metaKey || e.getModifierState?.("AltGraph")) return "";
  return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", match[1] || match[2] || match[3]].filter(Boolean).join("+");
}
function Keys({ value }) {
  return <span className="eraseKeys">{value.split("+").map(k => <kbd key={k}>{k}</kbd>)}</span>;
}
export function ShortcutSetting({ value, change }) {
  const [record, setRecord] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!record) return;
    function listen(e) {
      if (e.key === "Tab") { setRecord(false); return; }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") { setRecord(false); return; }
      if (e.repeat || ["Shift","Control","Alt","Meta"].includes(e.key)) return;
      const key = shortcut(e);
      if (!key || /^Ctrl\+(K|L|R|W|N|T|P|F|S|O|A|C|X|V|Z|Y)$/.test(key)) { setError(true); return; }
      change(key);
      setRecord(false);
    }
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, [record, change]);
  return <div className="setting shortcutSetting">
    <span>{t("Клавиша удаления")}</span>
    <div>
      <button type="button" aria-label={t("Клавиша удаления")} aria-pressed={record}
        onBlur={() => setRecord(false)} onClick={() => {setError(false);setRecord(!record)}}>
        <Keyboard size={16} />{record ? t(error ? "Другая клавиша" : "Нажмите клавиши") : <Keys value={value} />}
      </button>
      {value !== "E" && <button type="button" aria-label={t("Вернуть E")} title={t("Вернуть E")} onClick={() => change("E")}><RotateCcw size={15}/></button>}
    </div>
    {record && <small>{t("A–Z, 0–9 или Delete. Можно добавить Alt, Shift или Ctrl. Esc отменяет выбор.")}</small>}
  </div>;
}

export function DeleteAction({ label = "Удалить", target, title, hotkey, disabled, onDelete, description = "Отменить это действие нельзя.", compact = false }) {
  const [pending, setPending] = useState(null);
  const button = useRef(null);
  const dialog = useRef(null);
  const timer = useRef(null);
  const open = !!pending && pending === target && !disabled;
  const cancelHold = () => {
    clearTimeout(timer.current);
    timer.current = null;
    dialog.current?.removeAttribute("data-holding");
  };
  function accept() {
    cancelHold();
    setPending(null);
    if (open && dialog.current?.open) onDelete();
  }
  useLayoutEffect(() => {
    if (!open) { if (pending) setPending(null); return; }
    const node = dialog.current;
    node.showModal();
    node.querySelector("button").focus({preventScroll:true});
    return () => { cancelHold(); node.close(); };
  }, [open, pending]);
  const action = useRef(accept);
  useLayoutEffect(() => { action.current = accept; });
  useEffect(() => {
    if (disabled || !target || (!hotkey && !open)) return;
    const matches = e => shortcut(e) === hotkey;
    function down(e) {
      if (open && e.key === "Escape") {
        e.preventDefault(); e.stopImmediatePropagation(); setPending(null); return;
      }
      if (!matches(e)) { if (open) cancelHold(); return; }
      if (!e.isTrusted || e.defaultPrevented || document.hidden) return;
      if (!open && (document.querySelector(".app[data-modal],.choiceList,.languageMenu,dialog[open]") ||
        e.target.closest?.("input,textarea,select,[contenteditable=true],[role=combobox]"))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (!open) { setPending(target); return; }
      if (timer.current !== null) return;
      dialog.current.dataset.holding = "true";
      timer.current = setTimeout(() => action.current(), 900);
    }
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", cancelHold, true);
    window.addEventListener("blur", cancelHold);
    document.addEventListener("visibilitychange", cancelHold);
    return () => {
      cancelHold();
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", cancelHold, true);
      window.removeEventListener("blur", cancelHold);
      document.removeEventListener("visibilitychange", cancelHold);
    };
  }, [open, target, disabled, hotkey]);
  return <>
    <button className="eraseTrigger" ref={button} type="button" disabled={disabled}
      aria-label={t(label)} aria-keyshortcuts={hotkey || undefined} title={t(label) + (hotkey ? " · " + hotkey : "")}
      onClick={() => setPending(target)}>
      <Trash2 size={16} />{!compact && <>{t(label)}{hotkey && <Keys value={hotkey} />}</>}
    </button>
    {open && createPortal(<dialog className="eraseDialog" ref={dialog} aria-labelledby="eraseTitle"
      aria-describedby="eraseDetails" onCancel={() => setPending(null)}>
      <section>
        <div className="eraseSymbol"><Trash2 size={32} /></div>
        <h2 id="eraseTitle">{t(label)}?</h2>
        <strong dir="auto">{title}</strong>
        <p id="eraseDetails">{t(description)}</p>
        <div className="eraseButtons">
          <button type="button" onClick={() => setPending(null)}>{t("Отмена")}<kbd aria-hidden="true">Esc</kbd></button>
          <button type="button" onClick={accept}><Trash2 size={17}/>{t(label)}</button>
        </div>
        {hotkey && <div className="eraseHint">{t("Для подтверждения удерживайте")} <Keys value={hotkey} /></div>}
      </section>
    </dialog>, button.current.closest(".app"))}
  </>;
}
