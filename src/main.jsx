import { translate } from "./language";
import QRCode from "qrcode";
import { Images, Laptop, ArrowUp, ArrowDown, RotateCcw, GripVertical, FolderUp, QrCode } from "lucide-react";
import React, {
  useState as state,
  useEffect as effect,
  useRef as ref,
  useMemo as memo,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ImagePlus, GalleryHorizontal, LayoutDashboard, PanelBottom, Scan, Zap, BookOpen, Orbit, List, Settings2, Star, Shuffle, Pin, PinOff, PanelsTopLeft, Layers, Columns2,
  Minus,
  X,
  Maximize2,
  LockKeyhole,
  UserRound,
  ArrowLeft,
  Check,
  Cloud,
  Monitor,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldOff,
  NotebookPen,
  MessagesSquare,
  FolderClosed,
  KeyRound,
  SquareTerminal,
  Link2,
  Plus,
  Trash2,
  Copy,
  ExternalLink,
  Upload,
  Download,
  Send,
  LogOut,
  RefreshCw,
  Palette,
  ChevronRight,
  Search,
  Pencil,
  Languages, Library, CloudUpload, FileCode2, Play, Shield, FileDown, ClipboardCheck,
} from "lucide-react";
import { paintSky } from "./paint-sky";
import { DeleteAction, ShortcutSetting } from "./DeleteAction";
import { Choice } from "./Choice";
import { ringField } from "./Rings";
import { LiveScene } from "./Motion";
import { planetRenderer, isPlanet } from "./planet";
import * as vault from "./vault";
import * as quick from "./quick";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/oswald/latin-700.css";
import "./style.css";
import "./motion.css";
import "./skins.css";
import { AvatarEditor, PhotoGallery, thumbnail, photoType, photoAccept } from "./Photos";
import { zxcvbn, zxcvbnOptions } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary } from "@zxcvbn-ts/language-common";
import "./personal.css";
import "./files.css";
import "./hub.css";
import "./launch.css";

const desktop = window.chrome?.webview;
const native = (action) => desktop?.postMessage(action);
const uuid = () => crypto.randomUUID();
const stamp = (time) =>
  new Date(time).toLocaleString(document.documentElement.lang, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const load = (key, fallback) =>
  JSON.parse(localStorage.getItem("n-" + key) || "null") ?? fallback;
function useSetting(key, initial) {
  const [value, set] = state(() => load(key, initial));
  effect(() => {
    function receive(event) { if (event.detail.key === key) set(event.detail.value); }
    window.addEventListener("kystik-preference", receive);
    return () => window.removeEventListener("kystik-preference", receive);
  }, [key]);
  return [
    value,
    (next) => {
      localStorage.setItem("n-" + key, JSON.stringify(next));
      set(next);
      window.dispatchEvent(new CustomEvent("kystik-change", {detail:key}));
    },
  ];
}
const entryTypes = () => [
  ["links", translate("Ссылки"), Link2],
  ["secrets", translate("Пароли"), KeyRound],
  ["notes", translate("Заметки"), NotebookPen],
  ["threads", translate("Переписки"), MessagesSquare],
];
const allSections = () => [
  ["library", translate("Коллекция"), Library],
  ["files", translate("Файлы"), FolderClosed],
  ["utilities", translate("Инструменты"), Settings2],
];
const defaults = {
  accent: "#98c8ff",
  stars: true,
  scene: "orbit",
  design: "glass",
  autoUpdate: true,
  clipboardSeconds: 30,
  speed: 1,
  brightness: 85,
  glass: 75,
  space: 14,
  showClock: true,
  showDate: true,
  showStatus: true,
  seconds: false,
  typography: "Manrope Variable",
  blur: 18,
  away: false,
  interval: 12,
  round: 18,
  size: 100,
  motion: true,
  lightweight: false,
  deleteKey: "E",
  layout: "tiles",
  idle: 5,
  stream: false,
  mode: desktop?"window":"fields",
  hideMail: true,
  hideTexts: true,
  hideNames: true,
};
const configs = {
  url: "https://padfgotuyaxsdlkpjqyy.supabase.co",
  anon: "sb_publishable_Mf_co50Cv3yhYmymHJUXGg__kg3mIcn",
  site: "https://kystik-orbit-a7219.velvetraspberry65.chatgpt.site",
};
function Icon({
  icon: Symbol,
  title,
  action,
  active = false,
  disabled = false,
}) {
  return (
    <button
      type="button"
      className={"icon " + (active ? "active" : "")}
      aria-label={title}
      title={title}
      onClick={action}
      disabled={disabled}
    >
      <Symbol size={18} />
    </button>
  );
}
function Toggle({ value, change, children }) {
  return (
    <button
      type="button"
      className="toggle"
      role="switch"
      aria-checked={value}
      onClick={() => change(!value)}
    >
      {children}
      <i />
    </button>
  );
}
function Field({ label, icon: Symbol, type = "text", strength = false, ...props }) {
  const [typed, setTyped] = state("");
  return (
    <label className="field">
      {label}
      <span>
        {Symbol && <Symbol size={17} />}
        <input type={type} {...props} onInput={strength ? e => setTyped(e.target.value) : undefined}/>
      </span>
      {strength && <Strength value={props.value ?? typed}/>}
    </label>
  );
}
function useConceal(visible, setVisible) {
  effect(() => {
    if (!visible) return;
    const hide = () => setVisible(false);
    const timer = setTimeout(hide, 15000);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  },[visible, setVisible]);
}
function PasswordField({ label, allowReveal, strength, ...props }) {
  const [typed, setTyped] = state("");
  const [visible, setVisible] = state(false);
  const input = ref(null);
  const id = React.useId();
  const shown = allowReveal && visible;
  useConceal(shown, setVisible);
  effect(() => {
    if (!allowReveal) setVisible(false);
  }, [allowReveal]);
  effect(() => {
    const conceal = () => setVisible(false);
    const form = input.current.form;
    form.addEventListener("submit", conceal);
    return () => {
      form.removeEventListener("submit", conceal);
    };
  }, []);
  return (
    <div className="field passwordField" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setVisible(false);
    }}>
      <label htmlFor={id}>{label}</label>
      <span>
        <LockKeyhole size={17} />
        <input {...props} id={id} ref={input} type={shown ? "text" : "password"} onInput={strength ? e=>setTyped(e.target.value) : undefined}
          spellCheck={false} autoCapitalize="none" autoCorrect="off" />
        {allowReveal && (
          <button type="button" className="revealPassword"
            aria-label={translate(shown ? "Скрыть пароль" : "Показать пароль")}
            aria-pressed={shown}
            onMouseDown={event => event.preventDefault()}
            onClick={() => {
              setVisible(!visible);
              input.current.focus({ preventScroll: true });
            }}>
            {shown ? <EyeOff /> : <Eye />}
          </button>
        )}
      </span>
      {strength && allowReveal && <div className="passwordScore"><Strength value={typed}/></div>}
    </div>
  );
}

function ink(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255);
  return 0.2126 * r ** 2.2 + 0.7152 * g ** 2.2 + 0.0722 * b ** 2.2 > 0.2
    ? "#070a10"
    : "#fff";
}
function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      <i />
    </span>
  );
}
function App() {
  const [language, setLanguage] = useSetting("lang", "ru");
  const [choosing, setChoosing] = state(false);
  document.documentElement.lang = language;
  const sections = allSections();
  const [tileOrder, setTileOrder] = useSetting("tileOrder", []);
  const [collectionTab, setCollectionTab] = useSetting("collectionTab","library");
  const [stored, setPrefs] = useSetting("prefs", defaults);
  const prefs = { ...defaults, ...stored };
  const [excluded,setExcluded]=state(false);
  const blind=!!(desktop && prefs.mode==="window" && excluded);
  const hide = prefs.stream&&!blind;
  const forceMasks=!!desktop&&hide&&prefs.mode==="window";
  const displayPrefs=forceMasks?{...prefs,hideNames:true,hideTexts:true,hideMail:true}:hide===prefs.stream?prefs:{...prefs,stream:hide};
  const config = configs;
  const [remember, setRemember] = useSetting("remember", false);
  const [remote, setRemote] = state(() => load("last", {}).remote ?? true);
  const [session, setSession] = state(null),
    current = ref(null);
  const [exists, setExists] = state(null),
    [create, setCreate] = state(false);
  const [page, setPage] = state("home"),
    [modal, setModal] = state(""),
    [selection, setSelection] = state(null),
    [busy, setBusy] = state(false);
  const [pin, setPin] = state(null),
    [locked, setLocked] = state(null),
    [useMaster, setUseMaster] = state(false),
    [attempts, setAttempts] = state(0);
  const [notices, setNotices] = state([]),
    [online, setOnline] = state(true),
    [clock, setClock] = state(Date.now());
  const [cloudAuth, setCloudAuth] = state(null);
  const timeoutMs = ref(0);
  timeoutMs.current = prefs.idle * 60000;
  const canvas = ref(),
    running = ref(false),
    activity = ref(Date.now()),
    epoch = ref(0);
  function dismiss(id) {
    setNotices((list) =>
      list.map((n) => (n.id === id ? { ...n, leaving: true } : n)),
    );
    setTimeout(
      () => setNotices((list) => list.filter((n) => n.id !== id)),
      360,
    );
  }
  function notify(message,delay=3800) {
    const id = uuid();
    setNotices(list=>[...list.filter(n=>n.message!==message).slice(-1),{id,message}]);
    setTimeout(() => dismiss(id), delay);
  }
  effect(() => {
    function outside(e) {
      if (!e.target.closest(".languages")) setChoosing(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  React.useLayoutEffect(() => {
    const node=canvas.current;
    return paintSky(prefs.scene,prefs.lightweight ? .63 : 1,prefs.motion,image=>{
      node.width=image.width;
      node.height=image.height;
      node.getContext("2d").drawImage(image,0,0);
      image.close?.();
    });
  }, [prefs.scene, prefs.lightweight,prefs.motion]);
  const [wall, setWall] = state("");
  effect(() => {
    let active = true,
      url;
    setWall("");
    if (prefs.scene === "photo")
      vault.local.download("background").then((blob) => {
        if (blob && active) {
          url = URL.createObjectURL(blob);
          setWall(url);
        }
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [prefs.scene, prefs.wallVersion]);
  function go(next) {
    setPage(next);
    setSelection(null);
    setModal("");
  }
  function openSearchResult(result) {
    if (result.page === "library" || result.page === "photos") setCollectionTab(result.kind === "secrets" ? "secrets" : result.page);
    go(result.page === "photos" ? "library" : result.page);
    setSelection({ ...result, navigationId: uuid() });
  }
  function assign(next) {
    current.current = next;
    setSession(next);
  }
  const [restoring,setRestoring]=state(()=>quick.pending());
  effect(()=>{
    if(!restoring)return;
    const token=epoch.current;
    quick.restore().then(record=>{
      if(!record||token!==epoch.current)return;
      setRemote(record.remote);
      setPin(record.pin);
      setAttempts(record.attempts);
      setLocked({store:record.remote?null:vault.local,row:{box:record.box},resume:record.remote});
    }).catch(error=>notify(error.message)).finally(()=>setRestoring(false));
  },[]);
  function logout(explicit=false) {
    if(explicit===true && locked?.resume && !locked.store && quick.pending()){
      // Revoke this remembered cloud session if reachable. Always clear locally.
      try{vault.reconnect(config,...quick.credentials()).then(store=>store.close()).catch(()=>{})}catch{}
    }
    quick.clear();
    native("clearScripts");
    epoch.current++;
    current.current?.store.close?.();
    locked?.store?.close?.();
    cloudAuth?.close?.();
    setCloudAuth(null);
    assign(null);
    go("home");
    setPin("");
    setLocked(false);
    setAttempts(0);
    setNotices([]);
    setCreate(false);
  }
  function lock() {
    const open = current.current;
    if (!open) return;
    native("clearScripts");
    epoch.current++;
    setLocked({ store: open.store, row: open.row });
    setUseMaster(false);
    assign(null);
    setNotices([]);
    go("home");
  }

  async function unlockVault(e) {
    e.preventDefault();
    const code = e.currentTarget.elements.unlock.value;
    e.currentTarget.reset();
    const byPin = !!pin && !useMaster;
    const token = epoch.current;
    await run(async () => {
      let store=locked.store;
      // Use the latest master wrapper if another device rotated it while locked.
      const currentRow=!byPin && store ? await store.read() : null;
      if(epoch.current!==token)return;
      // Charge an attempt before trying the PIN. Closing the window cannot reset it.
      if(byPin)await quick.count(attempts+1);
      let keys;
      try{
        keys=await vault.unlock(code,byPin?pin:(currentRow||locked.row).box);
      }catch(error){
        if(!byPin)throw error;
        if(attempts>=4){
          quick.clear();setPin(null);setUseMaster(true);
          if(!store){logout();notify(translate("Войдите заново"));return}
          notify(translate("Введите мастер-пароль"));
        }else{
          setAttempts(attempts+1);notify(translate("Неверный PIN"));
        }
        return;
      }
      if(epoch.current!==token)return;
      await quick.count(0);setAttempts(0);
      if(!store){
        try{
          store=await vault.reconnect(config,...quick.credentials());
          if(epoch.current!==token){store.close();return}
          const status=await store.client.rpc("kystik_session_active");
          if(epoch.current!==token){store.close();return}
          if(status.data===false){store.close();logout();notify(translate("Сеанс завершён"));return}
          await quick.attach(store,notify);
          if(status.data!==true){
            store.client.auth.stopAutoRefresh();
            throw Error(translate("Хранилище недоступно"));
          }
          if(epoch.current!==token){store.close();return}
          setLocked({...locked,store,resume:false});
        }catch(error){
          if(error.expired){logout();notify(translate("Сеанс завершён"));return}
          throw error;
        }
      }
      const row=currentRow||await store.read();
      if(epoch.current!==token)return;
      if(!row){
        if(store.client){
          const status=await store.client.rpc("kystik_session_active");
          if(status.data===false&&token===epoch.current){logout();notify(translate("Сеанс завершён"));return}
        }
        throw Error(translate("Хранилище недоступно"));
      }
      if(row.box.wrapped!==locked.row.box.wrapped||row.box.salt!==locked.row.box.salt){
        quick.clear();setPin(null);setUseMaster(true);
        if(!currentRow){
          setLocked({store,row});
          notify(translate("Мастер-пароль изменился. Введите новый пароль."));
          return;
        }
      }
      const data = await vault.open(keys.key, row.box.cipher);
      if (epoch.current !== token) return;
      activity.current = Date.now();
      assign({ store, row, ...keys, data });
      setLocked(null);
      setUseMaster(false);
      setAttempts(0);
      setNotices([]);
      setOnline(true);
    });
  }
  function change(key, value) {
    setPrefs({ ...prefs, [key]: value });
  }
  async function run(task) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } catch (err) {
      notify(err.message || translate("Ошибка операции"));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function save(data, wrapper, expected = session) {
    const old = current.current;
    if (!old || old !== expected) throw Error(translate("Сеанс заблокирован"));
    const next = await vault.commit(old, data, wrapper);
    if(wrapper){quick.clear();setPin(null);setAttempts(0)}
    if (current.current === old) assign(next);
    setOnline(true);
    return next;
  }
  async function refresh() {
    const old = current.current;
    if (!old || running.current) return;
    try {
      const row = await old.store.read();
      if (!row) throw Error(translate("Хранилище недоступно"));
      if (row.revision !== old.row.revision) {
        if (old.row.box.wrapped !== row.box.wrapped || old.row.box.salt !== row.box.salt) {
          if (current.current === old) {
            quick.clear();setPin(null);
            lock();
            setLocked({store:old.store,row});
          }
          return;
        }
        const data = await vault.open(old.key, row.box.cipher);
        if (current.current === old && !running.current)
          assign({ ...old, row, data });
      }
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }
  effect(() => {
    vault.local
      .read()
      .then((row) => {
        setExists(!!row);
        if (!row && !remote) setCreate(true);
      })
      .catch(() => notify(translate("Недоступно локальное хранилище")));

    const expired = { current: false };
    const active = () => {
      const now = Date.now();
      const timeout = timeoutMs.current;
      if (current.current && timeout && now - activity.current >= timeout) {
        if (!expired.current) { expired.current = true; setClock(now); }
        return;
      }
      expired.current = false;
      activity.current = now;
    };
    const events = ["pointerdown", "keydown", "wheel", "pointermove"];
    for (const event of events) window.addEventListener(event, active, { passive: true });
    const onMessage = e => { if (typeof e.data === "string") notify(translate(e.data)); };
    desktop?.addEventListener("message", onMessage);
    return () => {
      for (const event of events) window.removeEventListener(event, active);
      desktop?.removeEventListener("message", onMessage);
    };
  }, []);
  effect(() => {
    const interval = prefs.showClock && prefs.seconds ? 1000 : 60000;
    let displayed = Math.floor(clock / interval);
    function tick() {
      const now = Date.now();
      if (Math.floor(now / interval) !== displayed ||
          (current.current && timeoutMs.current && now - activity.current >= timeoutMs.current)) {
        displayed = Math.floor(now / interval);
        setClock(now);
      }
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [prefs.seconds, prefs.showClock]);
  effect(() => {
    if (session && !locked && prefs.idle && clock - activity.current >= prefs.idle * 60000) lock();
  }, [clock, prefs.idle]);
  effect(() => {
    if (!session || locked) return;
    const id = setInterval(refresh, remote ? prefs.interval * 1000 : 4500);
    return () => clearInterval(id);
  }, [!!session, locked, remote, prefs.interval]);
  effect(() => {
    const away = () => {
      if (document.hidden && prefs.away && current.current) lock();
    };
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  });
  effect(() => {
    const onKey = (e) => {
      if (document.querySelector("dialog[open]") && !(e.ctrlKey && e.code === "KeyL")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && session && !hide && !modal && !busy) {
        e.preventDefault();
        setModal("search");
      }
      if (e.key === "Escape") {
        if (choosing) {
          setChoosing(false);
          return;
        }
        if (modal) setModal("");
        else if(!busy)go("home");
      }
      if (e.ctrlKey && e.key.toLowerCase() === "l" && session && !locked) {
        e.preventDefault();
        lock();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  effect(() => {
    if (hide && modal === "search") setModal("");
  }, [hide, modal]);

  const mask = (kind, value) => (hide && displayPrefs[kind] ? "••••••••" : value);
  const protect =
    prefs.stream &&
    (prefs.mode === "window" ||
      (prefs.mode === "sensitive" && !!(modal || page !== "home" || !session)));
  React.useLayoutEffect(()=>{
    function result({data}){if(typeof data?.captureGuard==="boolean")setExcluded(protect&&data.captureGuard)}
    desktop?.addEventListener("message",result);
    if(!protect)setExcluded(false);
    native(protect?"protect":"unprotect");
    window.KystikAndroid?.protect(prefs.stream);
    return ()=>desktop?.removeEventListener("message",result);
  },[protect,prefs.stream]);
  async function enter(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    const token = epoch.current;
    await run(async () => {
      let store = cloudAuth || vault.local;
      if (remote && !cloudAuth) {
        store = await vault.cloudLogin(
          config,
          fields.email,
          fields.account,
          create,
        );
        const row = await store.read();
        setCloudAuth(store);
        setCreate(!row);
        return;
      }
      const mail = remote
        ? (await store.client.auth.getUser()).data.user.email
        : fields.email || "";
      const next = await vault.login(
        store,
        fields.master,
        fields.name?.trim() || "Developer",
        mail,
        create,
      );
      if (
        !remote &&
        !create &&
        fields.email &&
        fields.email.toLowerCase() !== next.data.email.toLowerCase() &&
        fields.email !== next.data.name
      )
        throw Error(translate("Проверьте почту или ник"));
      if (epoch.current !== token) return;
      if (remember)
        localStorage.setItem(
          "n-last",
          JSON.stringify({ remote, email: mail || next.data.email }),
        );
      else localStorage.removeItem("n-last");
      if (!remote) setExists(true);
      setCloudAuth(null);
      assign(next);
      setOnline(true);
      setCreate(false);
      activity.current = Date.now();
    });
  }
  const data = session?.data;
  useDevices(session?.store||locked?.store||cloudAuth,notify,logout);
  useMouseNavigation(session,page,modal,setModal,go,busy);
  const [backup,setBackup]=state(window.kystikBackup||null);
  effect(()=>{if(session&&backup&&!hide)setModal("profile")},[!!session,backup,hide]);
  const [spinning,spin]=state(false);
  async function manualRefresh(){
    if(spinning||busy)return;
    spin(true);
    try{await Promise.all([refresh(),new Promise(done=>setTimeout(done,680))])}
    finally{spin(false)}
  }
  effect(() => {
    if (!desktop) return;
    native("capacity:" + (!data ? "locked" : (remote ? "cloud:" : "local:") + usedBytes(data)));
    const receive = event => {
      if (event.data?.tray === "lock" && current.current) lock();
    };
    desktop.addEventListener("message", receive);
    return () => desktop.removeEventListener("message", receive);
  }, [data, remote]);
  useTrashCleanup({session,current,save,run,clock,busy});
  usePreferenceSync({session,current,save,run,remote,busy,refresh});
  const title = sections.find((s) => s[0] === page)?.[1];
  const context = {
    openSearchResult,
    logout,
    current,
    session,
    data,
    notify,
    run,
    save,
    mask,
    prefs:displayPrefs,
    config,
    busy,
    go,
    setModal,
    remote,
  };
  function switchStore(r) {
    if (running.current) return;
    setRemote(r);
    setCreate(!r && !exists);
    cloudAuth?.close?.();
    setCloudAuth(null);
    setNotices([]);
  }
  return (
    <div
      className={"app " + (prefs.motion ? "" : "still")}
      data-design={prefs.design}
      data-lite={prefs.lightweight || undefined}
      data-modal={modal || undefined}
      style={{
        "--accent":
          ink(prefs.accent) === "#fff"
            ? "color-mix(in srgb," + prefs.accent + ",white 65%)"
            : prefs.accent,
        "--raw": prefs.accent,
        "--theme-surface": getThemes()[prefs.scene]?.tone || "color-mix(in srgb, var(--accent) 18%, #090e18)",
        "--glass": prefs.glass + "%",
        "--space": prefs.space + "px",
        "--blur": prefs.blur + "px",
        fontFamily: prefs.typography + ",sans-serif",
        "--font": prefs.typography + ",sans-serif",
        "--radius": prefs.round + "px",
        "--scale": prefs.size / 100,
        "--speed": prefs.speed,
        "--brightness": prefs.brightness / 100,
        "--ink": ink(prefs.accent),
      }}
    >
      <div className={"scenery " + prefs.scene}>
        <div className="stage">
          <canvas ref={canvas} />
          <LiveScene scene={prefs.scene} motion={prefs.motion} speed={prefs.speed}
            lightweight={prefs.lightweight} paused={false} />
        </div>
        {prefs.scene === "photo" && wall && <img src={wall} alt="" />}
        {prefs.scene === "aurora" && <div className="borealis" />}
        {prefs.stars && <div className="stars" />}
        {prefs.motion && isPlanet(prefs.scene) && (
          <div className="meteors">
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
      <div className="shade" /><ExternalPrompt/>
      <header
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && e.button === 0) native("drag");
        }}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) native("max");
        }}
      >
        <button className="brand" disabled={busy} onClick={() => go("home")}>
          <Logo /> Kystik
        </button>
        <div className="toolbar">
          {session && !locked && (
            <>
              <button className="accountBadge" aria-label={translate("Профиль")} onClick={() => setModal("profile")}>
                {!hide && data.avatar?.startsWith("data:image/jpeg;base64,")
                  ? <img src={data.avatar} alt=""/> : <UserRound size={17}/>}
                <span>{mask("hideNames",data.plan)}</span>
              </button>
              {prefs.showStatus && (
                <span className={"status " + (!online ? "offline" : "")}>
                  <i />
                  {online
                    ? remote
                      ? translate("В облаке")
                      : translate("На устройстве")
                    : translate("Нет связи")}
                </span>
              )}
              {!hide && (
                <Icon icon={Search} title={translate("Поиск по хранилищу")}
                  action={() => setModal("search")} disabled={busy} />
              )}
              <Icon
                icon={LockKeyhole}
                title={translate("Заблокировать")}
                action={lock}
                disabled={busy}
              />
            </>
          )}
          <Icon
            icon={prefs.stream ? ShieldCheck : ShieldOff}
            active={prefs.stream}
            title={
              prefs.stream
                ? translate("Отключить режим стрима")
                : translate("Включить режим стрима")
            }
            action={() => {
              change("stream", !prefs.stream);
              notify(
                prefs.stream
                  ? translate("Маскировка отключена")
                  : translate("Режим стрима включён"),
              );
            }}
          />
          <div className="languages">
            <Icon
              icon={Languages}
              title={language === "en" ? "Language" : "Язык"}
              active={choosing}
              action={() => setChoosing(!choosing)}
            />
            {choosing && (
              <div className="languageMenu">
                {[
                  ["ru", "Русский"],
                  ["en", "English"],
                ].map(([id, name]) => (
                  <button
                    key={id}
                    lang={id}
                    aria-pressed={id === language}
                    onClick={() => {
                      setLanguage(id);
                      setChoosing(false);
                    }}
                  >
                    {name}
                    {id === language && <Check />}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!locked && (
            <Icon
              icon={Settings2}
              title={translate("Настройки")}
              action={() => setModal("settings")}
            />
          )}
          {desktop && (
            <>
              <b className="divider" />
              <Icon
                icon={Minus}
                title={translate("Свернуть")}
                action={() => native("min")}
              />
              <Icon
                icon={Maximize2}
                title={translate("Развернуть")}
                action={() => native("max")}
              />
              <Icon
                icon={X}
                title={translate("Закрыть")}
                action={() => native("close")}
              />
            </>
          )}
        </div>
      </header>
      <main>
        {restoring ? <LockKeyhole className="restoring" size={38}/> : locked ? (
          <form className="auth" onSubmit={unlockVault}>
            <LockKeyhole size={38} />
            <h2>{translate("Заблокировано")}</h2>
            <PasswordField
              allowReveal={!hide && (!pin || useMaster)}
              label={translate(pin && !useMaster ? "PIN-код" : "Мастер-пароль")}
              name="unlock"
              key={String(useMaster)}

              inputMode={pin && !useMaster ? "numeric" : undefined}
              autoFocus
              required
            />
            <button className="primary" disabled={busy}>{translate("Открыть")}</button>
            {pin && (
              <button type="button" disabled={busy} onClick={() => setUseMaster(!useMaster)}>
                {translate(useMaster ? "Ввести PIN" : "Ввести мастер-пароль")}
              </button>
            )}
            <button type="button" className="quiet" disabled={busy} onClick={()=>logout(true)}>
              {translate("Выйти из аккаунта")}
            </button>
          </form>
        ) : !session ? (
          <form
            className="auth"
            key={String(remote) + create + !!cloudAuth}
            onSubmit={enter}
            autoComplete="off"
          >
            <h1>Kystik</h1>
            <div className="seg">
              <button
                type="button"
                className={!remote ? "selected" : ""}
                onClick={() => switchStore(false)}
              >
                <Monitor />
                {translate("Локально")}
              </button>
              <button
                type="button"
                className={remote ? "selected" : ""}
                onClick={() => switchStore(true)}
              >
                <Cloud />
                {translate("Облако")}
              </button>
            </div>
            {
              <>
                {create && (!remote || cloudAuth) && (
                  <Field
                    icon={UserRound}
                    label={translate("Ник")}
                    name="name"
                    type={hide && prefs.hideNames ? "password" : "text"}
                    required
                    maxLength={36}
                    placeholder={translate("Ваше имя")}
                  />
                )}
                {!cloudAuth && (
                  <Field
                    icon={UserRound}
                    label={
                      remote || create
                        ? translate("Электронная почта")
                        : translate("Ник или почта")
                    }
                    name="email"
                    type={
                      hide && displayPrefs.hideMail
                        ? "password"
                        : remote || create
                          ? "email"
                          : "text"
                    }
                    required
                    defaultValue={hide ? "" : load("last", {}).email || ""}
                    placeholder={
                      remote || create
                        ? "name@example.com"
                        : translate("Ваш логин")
                    }
                  />
                )}
                {remote && !cloudAuth ? (
                  <PasswordField
                    allowReveal={!hide}
                    label={translate("Пароль аккаунта")}
                    name="account"
                    strength={create}

                    minLength={create ? 6 : 1}
                    required
                    placeholder={
                      create
                        ? translate("От 6 символов")
                        : translate("Введите пароль")
                    }
                  />
                ) : (
                  <PasswordField
                    allowReveal={!hide}
                    label={translate("Мастер-пароль")}
                    name="master"
                    strength={create}
                    required

                    minLength={create ? 6 : 1}
                    placeholder={
                      create
                        ? translate("От 6 символов")
                        : translate("Введите пароль")
                    }
                  />
                )}
                {create && (!remote || cloudAuth) && (
                  <small>
                    {translate(
                      "Сохраните мастер-пароль. Он нужен для расшифровки данных и не восстанавливается.",
                    )}
                  </small>
                )}
                {!cloudAuth && (
                  <button
                    type="button"
                    aria-pressed={remember}
                    className={"remember " + (remember ? "on" : "")}
                    onClick={() => {
                      setRemember(!remember);
                      if (remember) localStorage.removeItem("n-last");
                    }}
                  >
                    <i>{remember && <Check size={13} strokeWidth={3} />}</i>
                    {translate("Запомнить логин")}
                  </button>
                )}
                <button className="primary" disabled={busy}>
                  {busy
                    ? translate("Подождите…")
                    : create
                      ? remote && !cloudAuth
                        ? translate("Регистрация")
                        : translate("Создать хранилище")
                      : cloudAuth
                        ? translate("Открыть")
                        : translate("Войти")}
                </button>
                {cloudAuth ? (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => switchStore(true)}
                  >
                    {translate("Сменить аккаунт")}
                  </button>
                ) : (
                  (remote || !exists) && (
                    <button
                      type="button"
                      className="quiet"
                      onClick={() => setCreate(!create)}
                    >
                      {create
                        ? translate("Уже есть аккаунт? Войти")
                        : translate("Создать аккаунт")}
                    </button>
                  )
                )}
              </>
            }
            {desktop&&!cloudAuth&&<RecoveryButton busy={busy}/>}
          </form>
        ) : page === "home" ? (
          <section className="launchpad">
            <div className="salute">
              {prefs.showDate && <div className="eyebrow">{new Date(clock).toLocaleDateString(language,{weekday:"long",day:"numeric",month:"long"})}</div>}
              <h2>{translate("Привет,")} <span>{mask("hideNames",data.name)}</span></h2>
            </div>
            <HomeTiles {...context} sections={sections} order={tileOrder} setOrder={setTileOrder}/>
          </section>
        ) : (
          <section className="workspace" key={page}>
            <div className="row">
              <Icon
                icon={ArrowLeft}
                title={translate("Меню")} disabled={busy}
                action={() => go("home")}
              />
              <h2>{title}</h2>
              <span className="spacer" />
              <Icon
                icon={RefreshCw}
                title={translate("Обновить")}
                action={manualRefresh} disabled={spinning||busy}
              />
            </div>
            {page === "library" ? <>
              <nav className="subNav" aria-label={title}>
                {[["library","Записи",Library],["photos","Фото",Images],["secrets","Пароли",KeyRound],["trash","Корзина",Trash2]].map(([key,label,Symbol]) =>
                  <button key={key} disabled={busy} aria-pressed={collectionTab===key} onClick={() => {setSelection(null);setCollectionTab(key)}}><Symbol/>{translate(label)}</button>)}
              </nav>
              {collectionTab === "trash" ? <SavedItems {...context}/> :
                <Workspace {...context} key={selection?.navigationId ?? collectionTab} page={collectionTab} selectedId={selection?.id}/>}
            </> : page === "utilities" ? <Utilities {...context}/> :
              <FilesPanel key={selection?.navigationId ?? "files"} {...context} selection={selection}/>}
          </section>
        )}
      </main>
      <footer>
        <span>
          <LockKeyhole size={13} />{" "}
          {locked
            ? translate("Сеанс заблокирован")
            : session
              ? translate("Хранилище открыто")
              : remote
                ? translate("Облачный профиль")
                : translate("Локальный профиль")}
        </span>
        <UpdateNotice {...context}/>
        {prefs.showClock && (
          <time>
            {new Date(clock).toLocaleTimeString(document.documentElement.lang, {
              hour: "2-digit",
              minute: "2-digit",
              second: prefs.seconds ? "2-digit" : undefined,
            })}
          </time>
        )}
      </footer>
      {modal && !locked && (modal !== "search" || (session && !hide)) && (
        <div
          className="backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal("");
          }}
        >
          <section
            className={modal === "search" ? "dialog searchDialog" : modal === "profile" ? "dialog" : "dialog preferences"}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-heading"
          >
            <div className="row">
              <h2 id="modal-heading">
                {translate(modal === "search" ? "Поиск" : modal === "profile" ? "Профиль" : "Настройки")}
              </h2>
              <span className="spacer" />
              <Icon
                icon={X}
                title={translate("Закрыть панель")}
                action={() => setModal("")}
              />
            </div>
            {modal === "search" ? (
              <VaultSearch data={data} onSelect={openSearchResult} />
            ) : modal === "profile" ? (
              <Profile {...context} backup={backup} clearBackup={()=>setBackup(null)} logout={logout} />
            ) : (
              <Settings
                {...context} prefs={prefs} excluded={blind}
                tab={modal}
                setPrefs={setPrefs}
                change={change}
                pin={pin}
                setPin={async(next) => {
                  if(current.current!==session)throw Error(translate("Сеанс заблокирован"));
                  if(next)await quick.enable(session,next,notify);else quick.clear();
                  if(current.current!==session){quick.clear();return}
                  setPin(next);setAttempts(0);
                }}
                logout={logout}
              />
            )}
          </section>
        </div>
      )}
      <div className="notifications" aria-live="polite">
        {notices.map((n) => (
          <div
            key={n.id}
            className={"toast" + (n.leaving ? " leaving" : "")}
            role="status"
            onClick={() => dismiss(n.id)}
          >
            <div>
              <span>{n.message}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
