import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export function Choice({ label, value, options, onChange, name, disabled, fonts }) {
  const button = useRef(null);
  const popup = useRef(null);
  const listId = useId();
  const [active, setActive] = useState(-1);
  const selected = Math.max(0, options.findIndex(item => item[0] === value));
  const open = active >= 0 && !disabled;
  const search = useRef({ time: 0, text: "" });

  function select(index) {
    setActive(-1);
    button.current.focus({ preventScroll: true });
    onChange(options[index][0]);
  }

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = button.current;
    const menu = popup.current;
    const position = () => {
      const box = trigger.getBoundingClientRect();
      const width = Math.min(innerWidth - 24, Math.max(198, box.width));
      const below = innerHeight - box.bottom - 16;
      const above = box.top - 16;
      const up = below < Math.min(316, menu.scrollHeight) && above > below;
      menu.style.width = width + "px";
      menu.style.maxHeight = Math.max(50, Math.min(316, up ? above : below)) + "px";
      menu.style.left = Math.max(12, Math.min(box.right - width, innerWidth - width - 12)) + "px";
      menu.style.top = (up ? box.top - menu.offsetHeight - 6 : box.bottom + 6) + "px";
      menu.style.transformOrigin = up ? "bottom" : "top";
    };
    const closeOutside = e => {
      if (!trigger.contains(e.target) && !menu.contains(e.target)) setActive(-1);
    };
    const escape = e => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setActive(-1);
      }
    };
    position();
    window.addEventListener("keydown", escape, true);
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("focusin", closeOutside, true);
    document.addEventListener("scroll", closeOutside, true);
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("keydown", escape, true);
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("focusin", closeOutside, true);
      document.removeEventListener("scroll", closeOutside, true);
      window.removeEventListener("resize", position);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open) popup.current.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function keydown(e) {
    const key = e.key;
    if (key === "Tab") { setActive(-1); return; }
    if (key === "Enter" || key === " ") {
      e.preventDefault();
      if (open) select(active);
      else setActive(selected);
      return;
    }
    const last = options.length - 1;
    const next = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (Object.hasOwn(next, key)) {
      e.preventDefault();
      setActive(!open && key.startsWith("Arrow") ? selected : next[key]);
    } else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = performance.now();
      const text = (now - search.current.time < 700 ? search.current.text : "") + key.toLowerCase();
      search.current = { time: now, text };
      const index = options.findIndex(([, title]) => title.toLowerCase().startsWith(text));
      if (index >= 0) setActive(index);
    }
  }

  return <>
    {name && <input type="hidden" name={name} value={value} />}
    <button ref={button} type="button" className="choiceButton" role="combobox"
      aria-label={label} aria-controls={open ? listId : undefined}
      aria-expanded={open} aria-haspopup="listbox" disabled={disabled}
      aria-activedescendant={open ? listId + active : undefined}
      onClick={() => setActive(open ? -1 : selected)} onKeyDown={keydown}>
      <span style={fonts ? { fontFamily: value } : undefined}>{options[selected][1]}</span>
      <ChevronDown />
    </button>
    {open && createPortal(
      <div className="choiceList" ref={popup} role="listbox" aria-label={label} id={listId}>
        {options.map(([id, title], index) =>
          <div key={id} role="option" id={listId + index} aria-selected={value === id}
            className={index === active ? "highlight" : ""}
            style={fonts ? { fontFamily: id } : undefined}
            onMouseDown={e => e.preventDefault()} onClick={() => select(index)}>
            <span>{title}</span>{value === id && <Check size={16} />}
          </div>)}
      </div>, button.current.closest(".app"))}
  </>;
}
