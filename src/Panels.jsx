const getThemes = () => ({
  terra: { name: translate("Терра"), color:"#76dafa", round:20, stars:true, tone:"#0b4054" },
  express: { name: translate("Экспресс"), color:"#f2b3dc", round:16, stars:false, tone:"#4c2548" },
  titania: { name: translate("Титания"), color: "#77edf1", round: 22, stars: true, tone: "#103b50" },
  vulcan: { name: translate("Вулкан"), color: "#ff976c", round: 10, stars: true, tone: "#542425" },
  wave: { name: translate("Синтвейв"), color: "#ff9acc", round: 12, stars: true, tone: "#502455" },
  signal: { name: translate("Маяк"), color: "#ffda99", round: 14, stars: true, tone: "#284051" },
  pearl: { name: translate("Перламутр"), color: "#a7e6ff", round: 26, stars: false, tone: "#303e66" },
  lotus: { name: translate("Лотос"), color: "#ffb9cf", round: 22, stars: false, tone: "#542440" },
  sand: { name: translate("Барханы"), color: "#efcb91", round: 16, stars: false, tone: "#51362f" },
  rain: { name: translate("Матрица"), color: "#7ff6b0", round: 5, stars: false, tone: "#0f3828" },
  orbit: {
    name: translate("Орбита"),
    color: "#98c8ff",
    round: 18,
    stars: true,
  },
  aurora: {
    name: translate("Сияние"),
    color: "#77ebcd",
    round: 25,
    stars: true,
  },
  sunset: {
    name: translate("Закат"),
    color: "#ffbb91",
    round: 12,
    stars: false,
  },
  dunes: { name: translate("Шёлк"), color: "#cfb3ff", round: 28, stars: false },
  nebula: { name: translate("Туманность"), color: "#e5a9ff", round: 21, stars: true, tone: "#482346" },
  eclipse: { name: translate("Затмение"), color: "#ffc28b", round: 14, stars: true, tone: "#45281d" },
  ocean: { name: translate("Глубина"), color: "#89e8ea", round: 24, stars: false, tone: "#184753" },
  glacier: { name: translate("Ледник"), color: "#ceeaff", round: 10, stars: false, tone: "#35536d" },
  forest: { name: translate("Лес"), color: "#b1dca6", round: 18, stars: false, tone: "#284639" },
  ember: { name: translate("Угли"), color: "#ff9d87", round: 16, stars: false, tone: "#513037" },
  city: { name: translate("Ночной город"), color: "#b1c7ff", round: 12, stars: false, tone: "#2b3455" },
  blossom: { name: translate("Сакура"), color: "#fac1d4", round: 24, stars: false, tone: "#512d47" },
  moonlake: { name: translate("Лунное озеро"), color: "#c5d5fc", round: 20, stars: false, tone: "#2f3d58" },
  topography: { name: translate("Топография"), color: "#97e3c9", round: 9, stars: false, tone: "#243e40" },
  obsidian: { name: translate("Обсидиан"), color: "#d0baff", round: 7, stars: false, tone: "#392e4e" },
  fireflies: { name: translate("Светлячки"), color: "#e7df9d", round: 21, stars: false, tone: "#344132" },
  black: {
    name: translate("Графит"),
    color: "#eeeef2",
    round: 6,
    stars: false,
  },
});
const themeGroups = {
  "Новые": ["terra", "express", "titania", "vulcan", "wave", "signal", "pearl", "lotus", "sand", "rain"],
  "Космос": ["terra", "titania", "vulcan", "orbit", "nebula", "eclipse", "aurora"],
  "Природа": ["forest", "glacier", "blossom", "moonlake", "ocean", "sunset", "ember", "fireflies"],
  "Стиль": ["city", "dunes", "obsidian", "topography", "black"],
};

const designs = [
  ["glass", "Стекло", Layers],
  ["studio", "Студия", Columns2],
  ["console", "Терминал", SquareTerminal],
  ["classic", "Классика", PanelsTopLeft],
  ["neon", "Неон", Zap],
  ["folio", "Атлас", BookOpen],
  ["compact", "Компакт", List],
  ["arc", "Капсула", Orbit],
  ["vista", "Панорама", GalleryHorizontal],
  ["outline", "Контур", Scan],
  ["dock", "Док", PanelBottom],
  ["mosaic", "Мозаика", LayoutDashboard],
];

const thumbnails = new Map();
function ThemePreview({ scene, animate, speed }) {
  const canvas = ref();
  effect(() => {
    const target = canvas.current;
    let cancel;
    const paint = () => {
      const cached = thumbnails.get(scene);
      target.width = cached.width;
      target.height = cached.height;
      target.getContext("2d").drawImage(cached, 0, 0);
    };
    if (thumbnails.has(scene)) { paint(); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      cancel=paintSky(scene,.16,false,image=>{
        thumbnails.set(scene,image);
        paint();
      });
    }, { root: target.closest(".options"), rootMargin: "60px" });
    observer.observe(target);
    return () => { observer.disconnect(); cancel?.(); };
  }, [scene]);
  effect(() => {
    if (!animate || !isPlanet(scene)) return;
    const target = canvas.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const globe = document.createElement("canvas");
    const ringLayer = scene === "orbit" ? document.createElement("canvas") : null;
    const ringPreview = ringLayer && ringField(ringLayer,true,true);
    let draw, frame, last = 0;
    function tick(time) {
      if (reduced.matches) return;
      const cached = thumbnails.get(scene);
      if (cached && time - last >= 40) {
        draw ??= planetRenderer(globe, scene, 110);
        draw((time * speed / 48000) % 1);
        const ctx = target.getContext("2d");
        ctx.drawImage(cached, 0, 0);
        if (ringPreview) {
          ringPreview(time * speed / 1000);
          ctx.save();
          ctx.scale(.16,.16);
          ctx.translate(1580,867);
          ctx.rotate(-.43);
          ctx.drawImage(ringLayer,-864,-126,1728,252);
          ctx.restore();
        }
        ctx.drawImage(globe, 195, 81, 115.5, 115.5);
        last = time;
      }
      frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(target);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [animate, scene, speed]);
  return <span aria-hidden="true"><canvas ref={canvas} /></span>;
}

function Gallery({ prefs, setPrefs, photo }) {
  const themes = getThemes();
  const [group, setGroup] = useSetting("backgroundGroup","Все");

  const all = [...new Set(Object.values(themeGroups).flat())];
  const visible = group === "Все" ? all : themeGroups[group];
  function apply(id) {
    const { color, stars, round } = themes[id];
    setPrefs({ ...prefs, scene: id, accent: color, stars, round });
  }
  function surprise() {
    const choices = visible.filter(id => id !== prefs.scene);
    if (choices.length) apply(choices[Math.floor(Math.random() * choices.length)]);
  }
  return <>
    <div className="designs">
      {designs.map(([id, label, Symbol]) =>
        <button key={id} aria-pressed={prefs.design === id} onClick={() => setPrefs({ ...prefs, design: id })}>
          <Symbol />{translate(label)}
        </button>
      )}
    </div>
    <div className="galleryTools">
      <Choice label={translate("Категория фонов")} value={group} onChange={setGroup}
        options={["Все", ...Object.keys(themeGroups)].map(name => [name, translate(name)])} />
      <span className="spacer" />
      <Icon icon={Shuffle} title={translate("Случайная тема")} action={surprise}
        disabled={!visible.some(id => id !== prefs.scene)} />
      <button onClick={() => photo.current.click()} aria-pressed={prefs.scene === "photo"}>
        <Upload />{translate("Свой фон")}
      </button>
    </div>
    {!visible.length && <small>{translate("Нажмите звезду на понравившейся теме")}</small>}
    <div className="scenes">
      {visible.map(id => {
        const theme = themes[id];

        return <div className="sceneCard" key={id}>
          <button aria-pressed={prefs.scene === id} className="scene" onClick={() => apply(id)}>
            <ThemePreview scene={id} animate={prefs.motion && prefs.scene === id && !prefs.lightweight} speed={prefs.speed} />
            <strong><i style={{ background: theme.color }} />{theme.name}</strong>
            {prefs.scene === id && <Check />}
          </button>
        </div>;
      })}
    </div>
  </>;
}

function Settings({
  excluded,
  prefs,
  change,
  session,
  setPrefs,
  pin,
  setPin,
  busy,
  notify,
  run,
  tab,
}) {
  const photo = ref();
  const [lastView, setLastView] = useSetting("settingsTab","style");
  const [view, showView] = state(tab === "cloud" ? "sync" : lastView);
  function setView(key) { setLastView(key); showView(key); }
  const tabs = [
    ["style", translate("Темы"), Palette],
    ["menu", translate("Интерфейс"), Settings2],
    ["lock", translate("Вход"), LockKeyhole],
    ["privacy", translate("Стрим"), ShieldCheck],
    ["sync", translate("Облако"), Cloud],
  ];
  const toggle = (key, label) => (
    <Toggle value={prefs[key]} change={(v) => change(key, v)}>
      {label}
    </Toggle>
  );
  function step(key, label, min, max, delta, suffix) {
    const value = prefs[key];
    return (
      <div className="setting" key={key}>
        <span>{label}</span>
        <div className="stepper">
          <button
            aria-label={translate("Уменьшить —") + " " + label}
            disabled={value <= min}
            onClick={() => change(key, Math.max(min, value - delta))}
          >
            <Minus />
          </button>
          <NumberBox {...{value,min,max,label,suffix}} commit={v=>change(key,v)}/>
          <button
            aria-label={translate("Увеличить —") + " " + label}
            disabled={value >= max}
            onClick={() => change(key, Math.min(max, value + delta))}
          >
            <Plus />
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="settingsBody">
      <nav>
        {tabs.map(([key, title, Symbol]) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => setView(key)}
          >
            <Symbol />
            {title}
          </button>
        ))}
      </nav>
      <div className="options" key={view}>
        <h3>{tabs.find((t) => t[0] === view)[1]}</h3>
        {view === "style" && (
          <>
            <div className="motionTools">
              {toggle("motion", translate("Анимации"))}
              {toggle("lightweight", translate("Лёгкий режим"))}
            </div>
            {prefs.motion &&
              step("speed", translate("Скорость движения"), 0.25, 3, 0.25, "×")}
            <Gallery prefs={prefs} setPrefs={setPrefs} photo={photo} />
              <input
                ref={photo}
                hidden
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const image = e.target.files[0];
                  e.target.value = "";
                  if (!image) return;
                  run(async () => {
                    if (
                      !["image/png", "image/jpeg", "image/webp"].includes(
                        image.type,
                      ) ||
                      image.size > 12 * 1024 * 1024
                    )
                      throw Error(
                        translate("Выберите PNG, JPEG или WebP до 12 МБ"),
                      );
                    const preview = await createImageBitmap(image);
                    preview.close();
                    await vault.setWallpaper(image);
                    setPrefs({
                      ...prefs,
                      scene: "photo",
                      wallVersion: Date.now(),
                    });
                  });
                }}
              />
            {prefs.scene === "photo" && (
              <>
                <small>
                  {translate(
                    "Фон хранится на этом устройстве и виден до входа.",
                  )}
                </small>
                <DeleteAction label="Удалить свой фон" target="photo" title={translate("Свой фон")}
                  onDelete={() => run(async () => {
                    await vault.local.remove("background");
                    change("scene", "orbit");
                  })} />
              </>
            )}
            <div className="row colors">
              {translate("Акцент")} <span className="spacer" />
              {["#98c8ff", "#bda9ff", "#80ebcb", "#ffbf83", "#f6f7fa"].map(
                (color) => (
                  <button
                    aria-label={color}
                    key={color}
                    onClick={() => change("accent", color)}
                    style={{ background: color }}
                  >
                    {prefs.accent === color && <Check size={16} />}
                  </button>
                ),
              )}
              <input
                type="color"
                aria-label={translate("Свой цвет")}
                value={prefs.accent}
                onChange={(e) => change("accent", e.target.value)}
              />
            </div>
            {step("brightness", translate("Яркость фона"), 10, 120, 5, "%")}
            {toggle("stars", translate("Звёздная пыль"))}
            <button
              onClick={() =>
                setPrefs({
                  ...prefs,
                  ...Object.fromEntries(
                    [
                      "design",
                      "layout",
                      "round",
                      "size",
                      "accent",
                      "scene",
                      "stars",
                      "motion",
                      "lightweight",
                      "speed",
                      "brightness",
                      "glass",
                      "space",
                      "blur",
                      "typography",
                      "showClock",
                      "showDate",
                      "showStatus",
                      "seconds",
                    ].map((k) => [k, defaults[k]]),
                  ),
                })
              }
            >
              {translate("Вернуть исходный вид")}
            </button>
          </>
        )}
        {view === "menu" && (
          <>
            <div className="setting">
              {translate("Меню")}
              <div className="seg">
                {["tiles", "list"].map((k) => (
                  <button
                    key={k}
                    className={prefs.layout === k ? "selected" : ""}
                    onClick={() => change("layout", k)}
                  >
                    {k === "tiles" ? translate("Плитки") : translate("Список")}
                  </button>
                ))}
              </div>
            </div>
            <div className="setting">
              {translate("Шрифт")}
              <Choice label={translate("Шрифт")} value={prefs.typography} fonts
                onChange={value => change("typography", value)}
                options={["Manrope Variable", "Segoe UI", "Arial", "Georgia", "Consolas", "Tahoma", "Verdana", "Trebuchet MS"]
                  .map(font => [font, font === "Manrope Variable" ? "Manrope" : font])} />
            </div>
            <ShortcutSetting value={prefs.deleteKey} change={key => change("deleteKey",key)} />
            {step("round", translate("Скругление"), 0, 36, 3, " px")}
            {step("size", translate("Масштаб меню"), 80, 115, 5, "%")}
            {step("space", translate("Интервал плиток"), 6, 30, 2, " px")}
            {step("glass", translate("Плотность плиток"), 20, 100, 5, "%")}
            {step("blur", translate("Размытие под плитками"), 0, 36, 3, " px")}
            {toggle("showDate", translate("Дата над приветствием"))}
            {toggle("showStatus", translate("Статус подключения"))}
            {toggle("showClock", translate("Часы"))}
            {toggle("autoUpdate", translate("Уведомления об обновлениях"))}
            <UpdateCheck/>
            {prefs.showClock && toggle("seconds", translate("Секунды"))}
          </>
        )}
        {view === "lock" && (
          <>
            <div className="setting">
              {translate("Блокировка")}
              <Choice label={translate("Блокировка")} value={prefs.idle}
                onChange={value => change("idle", value)}
                options={[0, 1, 3, 5, 10, 15, 30, 60].map(n =>
                  [n, n ? n + " " + translate("мин") : translate("Вручную")])} />
            </div>
            {toggle("away", translate("Блокировать при сворачивании"))}
            <div className="setting">
              {translate("Очистка пароля из буфера")}
              <Choice label={translate("Очистка пароля из буфера")} value={prefs.clipboardSeconds}
                onChange={value => change("clipboardSeconds",value)}
                options={[10,15,30,60,120].map(n=>[n,n+" "+translate("с")])}/>
            </div>
            <p>
              {translate(
                "После простоя хранилище просит мастер-пароль или PIN. После пяти неверных PIN быстрый вход отключится.",
              )}
            </p>
            {session ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.target;
                  const code = form.pin.value;
                  const master=form.confirmMaster.value;
                  form.reset();
                  run(async () => {
                    await vault.unlock(master,session.row.box);
                    await setPin(await vault.wrap(code, session.raw));
                    notify(translate(quick.supported?"PIN сохранён на устройстве":"PIN установлен на этот сеанс"));
                  });
                }}
              >
                <Field name="confirmMaster" label={translate("Мастер-пароль")} type="password" autoComplete="off" required />
                <Field
                  label={translate("PIN из 4 или 6 цифр")}
                  name="pin"
                  inputMode="numeric"
                  pattern="[0-9]{4}([0-9]{2})?"
                  type="password"
                  required
                />
                <button className="primary" disabled={busy}>
                  {pin ? translate("Сменить PIN") : translate("Установить PIN")}
                </button>
                {pin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={()=>run(async()=>{await setPin(null);notify(translate("PIN выключен"))})}
                  >
                    {translate("Отключить PIN")}
                  </button>
                )}
              </form>
            ) : (
              <small>{translate("Настройка PIN доступна после входа.")}</small>
            )}
          </>
        )}
        {view === "privacy" && (
          <>
            {toggle("stream", translate("Режим стрима"))}
            {toggle("hideMail", translate("Скрывать почту и телефон"))}
            {toggle("hideNames", translate("Скрывать ник и названия"))}
            {toggle("hideTexts", translate("Скрывать тексты и ссылки"))}
            {desktop ? (
              <div className="setting">
                {translate("Защита окна")}
                <Choice label={translate("Защита окна")} value={prefs.mode}
                  onChange={value => change("mode", value)}
                  options={[["fields", translate("Только маскировка")],
                    ["sensitive", translate("В разделах и при входе")], ["window", translate("Только на моём экране")]]} />
              </div>
            ) : null}
            <p>
              {translate(
                desktop&&prefs.mode==="window"?(excluded?"Windows подтвердила защиту окна. Вы видите данные. Некоторые способы записи и системные диалоги могут обойти защиту.":"После включения Windows исключит окно из поддерживаемых записей. Если защита недоступна, останутся маски."):"Маски видны и вам. Буфер обмена и системные диалоги не защищены.",
              )}
            </p>
          </>
        )}
        {view === "sync" && (
          <>
            <strong>Supabase · Free</strong>
            <small>{translate("Тема, язык, меню и параметры генератора синхронизируются в облачном профиле. Защита и личный фон настраиваются на устройстве.")}</small>
            {step(
              "interval",
              translate("Интервал обновления"),
              6,
              60,
              6,
              " " + translate("с"),
            )}
            <p>
              {translate(
                "Для доступа с нескольких устройств выберите «Облако» при входе. Используйте один аккаунт и мастер-пароль на всех устройствах. Синхронизация открытого профиля идёт каждые",
              )}{" "}
              {prefs.interval} {translate("с.")}
            </p>
            <p>
              {translate(
                "Локальный профиль хранится отдельно на этом устройстве. Сервер получает зашифрованные записи и файлы. Почту для входа обрабатывает Supabase Auth.",
              )}
            </p>
            <p>
              {translate(
                "Хранилище файлов 1 ГБ, до 49 МиБ на файл. При низкой активности возможна пауза проекта.",
              )}
            </p>
            <button
              onClick={() => {
                navigator.clipboard
                  .writeText(configs.site)
                  .then(() => notify(translate("Адрес скопирован")))
                  .catch(() => notify(translate("Буфер обмена недоступен")));
              }}
            >
              {translate("Скопировать адрес веб-версии")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Profile({backup,clearBackup,
  data,
  session,
  save,
  run,
  remote,
  logout,
  notify,
  prefs,
  busy,
}) {
  const [edit, setEdit] = state(backup?"backup":"main");
  const [avatar, setAvatar] = state(data.avatar || "");
  const plans=['Developer','Unlimited · $99','Founder','Owner','Pro','Creator','VIP','Lifetime','Premium','Beta Tester']
  const [plan,setPlan]=state(plans.includes(data.plan)?data.plan:'custom')
  const [account, setAccount] = state("");
  effect(() => {
    if (remote)
      session.store.client.auth
        .getUser()
        .then((r) => setAccount(r.data.user?.email || ""));
  }, []);
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    run(async () => {
      if (edit === "main") {
        if(plan==='custom') f.plan=f.plan.trim()
        if(!f.plan) throw Error(translate("Введите статус"))
        if (!f.name.trim()) throw Error(translate("Введите ник"));
        if (remote && f.email !== account) {
          await session.store.update({ email: f.email });
          notify(translate("Подтвердите смену почты по письму"));
        }
        await save({ ...data, ...f, avatar, name: f.name.trim() });
        if (!remote || f.email === account)
          notify(translate("Профиль сохранён"));
      } else {
        if (f.pass !== f.confirm) throw Error(translate("Пароли различаются"));
        if (edit === "master") {
          await vault.unlock(f.old, session.row.box);
          await save(data, await vault.wrap(f.pass, session.raw));
        } else await session.store.update({ password: f.pass });
        notify(translate("Пароль изменён"));
        setEdit("main");
      }
    });
  }
  return (
    <>
      {prefs.stream ? (
        <p>{translate("Для редактирования профиля отключите режим стрима.")}</p>
      ) : (
        edit === "devices" ? <Devices {...{session,run,busy,notify}} back={() => setEdit("main")}/> :
        edit === "backup" ? <Backups {...{session,run,busy,notify,save,backup,clearBackup}} back={() => {clearBackup();setEdit("main")}}/> :
        <form onSubmit={submit} key={edit + account}>
          {edit === "main" ? (
            <>
              <AvatarEditor value={avatar} update={setAvatar} run={run} busy={busy} />
              <Field
                label={translate("Ник")}
                name="name"
                defaultValue={data.name}
                required
                maxLength={36}
              />
              <Field
                label={translate("Почта")}
                type="email"
                name="email"
                required
                defaultValue={remote ? account : data.email}
              />
              <Field
                label={translate("Телефон · по желанию")}
                type="tel"
                name="phone"
                defaultValue={data.phone}
                maxLength={30}
              />
              <div className="setting">
                {translate("Статус профиля")}
                <Choice label={translate("Статус профиля")} name={plan === "custom" ? undefined : "plan"}
                  value={plan} onChange={setPlan}
                  options={[...plans.map(p => [p, p]), ["custom", translate("Свой статус")]]} />
              </div>
              {plan==='custom'&&<Field name="plan" label={translate("Свой статус")} defaultValue={plans.includes(data.plan)?'':data.plan} maxLength={32} required/>}
              <small>{translate("Декоративный статус без оплаты")}</small>
            </>
          ) : (
            <>
              {edit === "master" && (
                <Field
                  name="old"
                  label={translate("Текущий мастер-пароль")}
                  type="password"
                  required
                />
              )}
              <Field
                name="pass"
                strength
                label={
                  edit === "master"
                    ? translate("Новый мастер-пароль")
                    : translate("Новый пароль аккаунта")
                }
                type="password"
                required
                minLength={6}
              />
              <Field
                name="confirm"
                label={translate("Повторите пароль")}
                type="password"
                required
                minLength={6}
              />
            </>
          )}
          <button className="primary" disabled={busy || (remote && !account)}>
            {translate("Сохранить")}
          </button>
          {edit === "main" ? (
            <>
              {remote && <button type="button" onClick={() => setEdit("devices")}><Laptop/>{translate("Устройства")}</button>}
              <button type="button" onClick={() => setEdit("backup")}><FolderClosed/>{translate("Резервные копии")}</button>
              <button type="button" onClick={() => setEdit("master")}>
                {translate("Сменить мастер-пароль")}
              </button>
              {remote && (
                <button type="button" onClick={() => setEdit("account")}>
                  {translate("Сменить пароль аккаунта")}
                </button>
              )}
            </>
          ) : (
            <button type="button" onClick={() => setEdit("main")}>
              {translate("Назад")}
            </button>
          )}
        </form>
      )}
      {edit==="main"&&<button className="danger" onClick={logout}>
        <LogOut /> {translate("Выйти")}
      </button>}
    </>
  );
}

function formatSize(bytes){
 if(bytes<1024)return bytes+" B"
 return bytes<1048576?(bytes/1024).toFixed(1)+' KiB':(bytes/1048576).toFixed(2)+' MiB'
}
function ScriptList({prefs,mask}){
 const [scripts,setScripts]=state([])
 const [id,setId]=state(null)
 effect(()=>{
   function receive({data}){
     if(!Array.isArray(data?.scripts))return
     setScripts(data.scripts)
     setId(data.selected||data.scripts[0]?.id)
   }
   desktop.addEventListener('message',receive)
   native("scripts")
   return ()=>desktop.removeEventListener('message',receive)
 },[])
 const selected=scripts.find(s=>s.id===id)
 return <div className="split"><aside>
  <button className="primary" onClick={()=>native('choose')}><Plus/>{translate('Добавить сценарий')}</button>
  <div className="entries">{scripts.map(script=><button key={script.id} className={id===script.id?'selected':''} onClick={()=>setId(script.id)}><strong>{mask('hideNames',script.name)}</strong><small>{script.ext}</small></button>)}</div>
 </aside><article>
 {selected?<><div className="fileBanner"><FileCode2/><div><h3>{mask('hideNames',selected.name)}</h3><small>{prefs.stream?'•••••':selected.path}</small></div></div>
 <div className="actions">
 <button className="primary" onClick={()=>native('run:'+id)}><Play/>{translate('Запустить')}</button>
 <button onClick={()=>native('admin:'+id)}><Shield/>{translate('От имени администратора')}</button>
 <button onClick={()=>native('edit:'+id)}><Pencil/>{translate('Изменить')}</button>
 <DeleteAction target={selected} hotkey={prefs.deleteKey} label="Убрать из списка"
   title={mask("hideNames",selected.name)} description="Файл останется на компьютере." onDelete={()=>native('forget:'+id)}/>
 </div></>:<div className="empty"><SquareTerminal size={42}/><h3>{translate('Сценарии Windows')}</h3><p>BAT · CMD · PS1</p></div>}
 </article></div>
}
const storagePresets = [
  { id: "mega", title: "MEGA", url: "https://mega.nz/" },
  { id: "filen", title: "Filen", url: "https://filen.io/" },
  { id: "mediafire", title: "MediaFire", url: "https://www.mediafire.com/" },
  { id: "drive", title: "Google Drive", url: "https://drive.google.com/" },
  { id: "dropbox", title: "Dropbox", url: "https://www.dropbox.com/" },
  { id: "onedrive", title: "OneDrive", url: "https://onedrive.live.com/" },
];

function normalized(text) {
  return text.normalize("NFKC").toLowerCase().replaceAll("ё", "е");
}

function fileKind(file) {
  const name = file.title.toLowerCase();
  if (file.imageType || /\.(jpe?g|png|gif|webp|avif)$/.test(name)) return "photos";
  if (/\.(mp4|mov|mkv|avi|webm|m4v)$/.test(name)) return "videos";
  if (/\.(mp3|wav|flac|ogg|m4a|aac)$/.test(name)) return "audio";
  if (/\.(pdf|docx?|xlsx?|pptx?|od[stp]|txt|md|csv|rtf)$/.test(name)) return "docs";
  if (/\.(zip|7z|rar|tar|gz|bz2|xz)$/.test(name)) return "archives";
  return "other";
}

const fileGroups = [
  ["photos", "Фотографии"], ["videos", "Видео"], ["audio", "Аудио"],
  ["docs", "Документы"], ["archives", "Архивы"], ["other", "Другие файлы"],
];
const PAGE_SIZE = 12;

function VaultSearch({ data, onSelect }) {
  const [query, setQuery] = state("");
  const [kind, setKind] = state("all");
  const [active, setActive] = state(0);
  const hits = ref();
  const categories = [...entryTypes().map(([key, label]) => [key, label]),
    ...fileGroups.map(([key, label]) => [key, translate(label)]),
    ["external", translate("Внешние источники")]];
  const index = memo(() => {
    const rows = [];
    function add(entry, page, label, fields = [], extra = {}) {
      rows.push({
        id: entry.id,
        title: entry.title,
        page,
        label,
        updated: entry.updated ?? 0,
        text: normalized([entry.title, label, ...fields].join(" ")),
        ...extra,
      });
    }
    for (const [kind, label] of entryTypes()) {
      for (const entry of data[kind]) {
        const fields = kind === "notes" ? [entry.body]
          : kind === "threads" ? entry.messages.map(message => message.text)
          : kind === "links" ? [entry.url] : [];
        add(entry, "library", label, fields, { kind });
      }
    }
    for (const file of data.files) {
      const kind = fileKind(file);
      const label = fileGroups.find(([key]) => key === kind)[1];
      add(file, kind === "photos" ? "photos" : "files", translate(label), [file.album, label, kind === "photos" ? "фото photo pictures" : ""], { kind });
    }
    const sources = [...storagePresets, ...(data.externalSources ?? [])];
    for (const source of sources) {
      add(source, "files", translate("Внешние источники"), [source.url],
        { external: true, sourceId: source.id, kind: "external" });
    }
    for (const file of data.externalFiles ?? []) {
      const source = sources.find(item => item.id === file.sourceId);
      add(file, "files", source?.title ?? translate("Внешние источники"), [file.url, source?.title],
        { external: true, sourceId: file.sourceId, kind: "external" });
    }
    return rows;
  }, [data]);

  const terms = normalized(query.trim()).split(/\s+/).filter(Boolean);
  const searching = terms.length > 0 || kind !== "all";
  const matching = searching ? index.filter(row =>
    (kind === "all" || row.kind === kind) && terms.every(term => row.text.includes(term))) : [];
  matching.sort((a, b) => {
    const term = terms[0];
    const starts = row => normalized(row.title).startsWith(term);
    return Number(starts(b)) - Number(starts(a)) || b.updated - a.updated;
  });
  const results = matching.slice(0, 60);
  const current = Math.min(active, Math.max(0, results.length - 1));

  function move(e) {
    if (!results.length || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const next = (current + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
    setActive(next);
    hits.current?.children[next]?.scrollIntoView({ block: "nearest" });
  }

  return (
    <form className="vaultSearch" onSubmit={e => {
      e.preventDefault();
      if (results[current]) onSelect(results[current]);
    }}>
      <label className="search vaultSearchField">
        <Search />
        <input type="search" aria-label={translate("Поиск по хранилищу")} autoFocus
          value={query} maxLength={200} placeholder={translate("Название, текст или ссылка")}
          onKeyDown={move} onChange={e => { setQuery(e.target.value); setActive(0); }} />
      </label>
      <Choice label={translate("Тип")} value={kind}
        options={[["all", translate("Все типы")], ...categories]}
        onChange={value => { setKind(value); setActive(0); }} />
      {results.length > 0 ? (
        <div className="searchResults" ref={hits}>
          {results.map((result, index) => (
            <button type="button" key={result.id} className={index === current ? "selected" : ""}
              onClick={() => onSelect(result)}>
              <span><strong>{result.title}</strong><small>{result.label}</small></span>
              <ChevronRight />
            </button>
          ))}
        </div>
      ) : <p>{translate(searching ? "Ничего не найдено" : "Введите запрос для поиска")}</p>}
      {matching.length > results.length && <small>{translate("Уточните запрос, чтобы увидеть больше результатов")}</small>}
    </form>
  );
}

function externalUrl(text) {
  let url;
  try { url = new URL(text); } catch {}
  if (!url || url.protocol !== "https:" || url.username || url.password)
    throw Error(translate("Нужна ссылка HTTPS"));
  return url.href;
}

function FilesPanel(props) {
  const [rememberExternal, remember] = useSetting("external",false);
  const [external, pickExternal] = state(props.selection ? !!props.selection.external : rememberExternal);
  function setExternal(next) { remember(next); pickExternal(next); }
  const tabs = (
      <div className="seg fileTabs" role="group" aria-label={translate("Файлы")}>
        <button className={!external ? "selected" : ""} aria-pressed={!external}
          disabled={props.busy} onClick={() => setExternal(false)}>
          <span>{translate("Хранилище")}</span>
        </button>
        <button className={external ? "selected" : ""} aria-pressed={external}
          title={translate("Внешние источники")} aria-label={translate("Внешние источники")}
          disabled={props.busy} onClick={() => setExternal(true)}>
          <span className="sourceFull">{translate("Внешние источники")}</span>
          <span className="sourceShort">{translate("Источники")}</span>
        </button>
      </div>
  );
  return <div className="fileDeck" data-side={external?"right":"left"}>
    {tabs}
    {external ? <ExternalFiles {...props} /> : <Workspace {...props} page="files" selectedId={props.selection?.external ? undefined : props.selection?.id} />}
  </div>;
}

function ExternalFiles({ tabs, data, save, run, prefs, mask, busy, selection, current, notify }) {
  const customSources = data.externalSources ?? [];
  const files = data.externalFiles ?? [];
  const sources = [...storagePresets, ...customSources];
  const [sourceId, setSourceId] = state(selection?.sourceId ?? storagePresets[0].id);
  const [selectedId, setSelectedId] = state(selection?.id ?? null);
  const [externalQuery, setExternalQuery] = state("");
  const [editor, setEditor] = state(null);
  const source = sources.find(entry => entry.id === sourceId) ?? storagePresets[0];
  const entries = files.filter(entry => entry.sourceId === source.id);
  const visible = entries.filter(entry => normalized(entry.title).includes(normalized(externalQuery.trim())));
  const selected = visible.find(entry => entry.id === selectedId) ?? visible[0];
  const custom = customSources.some(entry => entry.id === source.id);
  const hide = prefs.stream && (prefs.hideTexts || prefs.hideNames);

  effect(() => {
    if (hide) {
      setEditor(null);
      setExternalQuery("");
    }
  }, [hide]);

  function selectSource(id) {
    setExternalQuery("");
    setSourceId(id);
    setSelectedId(null);
    setEditor(null);
  }

  function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      const title = form.title.trim();
      if (!title) throw Error(translate("Введите название"));
      const item = { id: editor.entry?.id ?? uuid(), title, url: externalUrl(form.url) };
      if (editor.type === "source") {
        await save({ ...data, externalSources: [item, ...customSources.filter(entry => entry.id !== item.id)] });
        selectSource(item.id);
      } else {
        const file = { ...item, sourceId: source.id };
        await save({ ...data, externalFiles: [file, ...files.filter(entry => entry.id !== item.id)] });
        setExternalQuery("");
        setSelectedId(item.id);
        setEditor(null);
      }
    });
  }

  function remove(kind) {
    run(async () => {
      if (kind === "source") {
        if (entries.length) return;
        await save(toTrash(data,"externalSources",source.id));
        selectSource(storagePresets[0].id);
      } else if (selected) {
        await save(toTrash(data,"externalFiles",selected.id));
        setSelectedId(null);
      }
    });
  }

  function edit(type, entry) {
    setEditor({ type, entry });
  }

  function open(url, label) {
    return <a className="externalOpen" href={url} target="_blank" rel="noopener noreferrer">
      <ExternalLink /> {translate(label)}
    </a>;
  }

  return (
    <div className="split externalFiles filesLayout">
      <aside>
        {tabs}
        <button className="primary" disabled={busy || hide || !!editor} onClick={() => edit("source")}>
          <Plus /> {translate("Свой источник")}
        </button>
        <div className="externalPicker">
          {translate("Источник")}
          <Choice label={translate("Источник")} value={source.id} disabled={busy || !!editor}
            onChange={selectSource} options={sources.map(entry => [
              entry.id, storagePresets.includes(entry) ? entry.title : mask("hideNames", entry.title),
            ])} />
        </div>
        {entries.length > 0 && !hide && <label className="search">
          <Search size={16} />
          <input type="search" aria-label={translate("Поиск по источнику")}
            placeholder={translate("Поиск")} value={externalQuery}
            onChange={e => setExternalQuery(e.target.value)} />
        </label>}
        <div className="entries">
          {visible.map(entry => (
            <button key={entry.id} className={selected?.id === entry.id ? "selected" : ""}
              disabled={busy || !!editor} onClick={() => { setSelectedId(entry.id); }}>
              <strong>{mask("hideNames", entry.title)}</strong>
            </button>
          ))}
        </div>
      </aside>
      <article>
        {hide ? <p>{translate("Редактор скрыт в режиме стрима.")}</p> : editor ? (
          <form onSubmit={submit} key={editor.type + (editor.entry?.id ?? "")}>
            <Field label={translate("Название")} name="title" defaultValue={editor.entry?.title}
              maxLength={120} required autoFocus />
            <Field label={translate(editor.type === "source" ? "Адрес источника" : "Ссылка на файл")}
              type="url" name="url" defaultValue={editor.entry?.url} placeholder="https://" required />
            <div className="actions">
              <button className="primary" disabled={busy}>{translate("Сохранить")}</button>
              <button type="button" disabled={busy} onClick={() => setEditor(null)}>{translate("Отмена")}</button>
            </div>
          </form>
        ) : (
          <>
            <div className="row">
              <h3>{source.title}</h3>
              <span className="spacer" />
              {custom && <Icon icon={Pencil} title={translate("Изменить источник")}
                disabled={busy} action={() => edit("source", source)} />}
              {custom && !entries.length && <DeleteAction compact label="Удалить источник" target={source} title={source.title}
                hotkey={prefs.deleteKey} description="Можно восстановить из корзины." disabled={busy} onDelete={() => remove("source")} />}
            </div>
            <div className="actions">
              {open(source.url, "Открыть источник")}
              <button className="primary" disabled={busy} onClick={() => edit("file")}>
                <Plus /> {translate("Добавить ссылку")}
              </button>
            </div>

            {!prefs.stream && <CloudPack {...{current,save,run,notify}} location={source.title}/>}
            {selected ? <div className="externalEntry">
              <strong>{selected.title}</strong>
              <div className="actions">
                {open(selected.url, "Открыть файл")}
                <Icon icon={Pencil} title={translate("Изменить ссылку")}
                  disabled={busy} action={() => edit("file", selected)} />
                <DeleteAction label="Удалить ссылку" target={selected} title={selected.title}
                  hotkey={prefs.deleteKey} disabled={busy} onDelete={() => remove("file")}
                  description="Можно восстановить из корзины." />
              </div>
            </div> : <p>{translate(entries.length ? "Ничего не найдено" : "Загрузите файл в своём облаке и добавьте ссылку сюда.")}</p>}
          </>
        )}
      </article>
    </div>
  );
}

function Workspace({
  tabs,
  current,
  page:section,
  selectedId,
  data,
  session,
  save,
  run,
  notify,
  prefs,
  mask,
  remote,
  busy,
  config,
}) {
  const photoSection = section === "photos";
  const passwords=section==="secrets";
  const library=section==="library" || passwords;
  const types=entryTypes().filter(([key])=>(key==="secrets")===passwords);
  const [drive,switchDrive]=state(()=>data.files.find(f=>f.id===selectedId)?.drive||"");
  const [multi,multiMode]=state(false),[marked,mark]=state([]),[question,ask]=state(null);
  const records = library
    ? types.flatMap(([kind]) => data[kind].map(row => ({ ...row, kind })))
    : data.files.filter(entry => (entry.drive||"")===drive && (fileKind(entry) === "photos") === photoSection);
  const items = records.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated - a.updated);
  const [picker,setPicker]=state(false)
  const [transfer,setTransfer]=state(null)
  const [stage,setStage]=state("")
  const control=ref(null)
  effect(()=>()=>control.current?.abort(),[])
  const [copied,setCopied]=state(false)
  const [chosen, select] = state(selectedId ?? items[0]?.id),
    [draft, setDraft] = state(null),
    [query, setQuery] = state("");
  const [reveal, setReveal] = state(false),
    [share, setShare] = state(""),
    [message, setMessage] = state("");
  useConceal(reveal, setReveal);
  const [preview, setPreview] = state(null);
  const [galleryId, setGalleryId] = state(null);
  const [albumEdit, setAlbumEdit] = state(false);
  const [filter, setFilter] = state("all");
  const [listPage, setListPage] = state(() =>
    Math.floor(Math.max(0, items.findIndex(entry => entry.id === selectedId)) / PAGE_SIZE));
  const [previewUrl,setPreviewUrl] = state("");
  effect(() => {
    if (!preview) { setPreviewUrl(""); return; }
    const url = URL.createObjectURL(preview.blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [preview]);
  const streaming = ref(prefs.stream);
  streaming.current = prefs.stream;
  effect(() => {
    if (prefs.stream) { setPreview(null); setGalleryId(null); }
  }, [prefs.stream]);
  const fileRef = ref(),
    scroll = ref();
  const item = items.find((a) => a.id === chosen);
  const page=library?(draft?.kind||item?.kind):"files"
  const secret = page === "secrets",
    chat = page === "threads",
    file = page === "files",
    link = page === "links";
  const hidden = prefs.stream && prefs.hideTexts;
  const privateEdit =
    prefs.stream && (secret || prefs.hideTexts || prefs.hideNames);
  const labels = {
    notes: translate("Новая заметка"),
    threads: translate("Новая переписка"),
    links: translate("Новая ссылка"),
    secrets: translate("Новый пароль"),
    files: translate("Загрузить файл"),
  };
  effect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [chosen, item?.messages?.length]);
  effect(() => {
    setReveal(false);
    setShare("");
    setQuery("");
  }, [prefs.stream]);
  function choose(id) { setPicker(false);setCopied(false);setPreview(null);
    setAlbumEdit(false);
    select(id);
    setDraft(null);
    setReveal(false);
    setMessage("");
    setShare("");
  }
  function edit(record,kind=page) {
    if (prefs.stream&&(kind==='secrets'||prefs.hideTexts||prefs.hideNames))
      return notify(translate("Отключите маскировку для редактирования"));
    setPicker(false);setDraft(
      record || {kind,
        id: uuid(),
        title: "",
        body: "",
        user: "",
        url: "",
        messages: [],
      },
    );
  }
  function put(record) {
    const {kind,...entry}=record;
    if(kind==="secrets"){
      const old=data.secrets.find(r=>r.id===entry.id);
      if(old&&old.body!==entry.body)entry.history=[{body:old.body,date:old.updated},...(old.history||[]).filter(h=>h.body!==entry.body)].slice(0,10);
    }
    return save({
      ...data,
      [page]: [
        { ...entry, updated: Date.now() },
        ...data[page].filter((a) => a.id !== record.id),
      ],
    });
  }
  async function copy(value) {
    try {
      if(window.KystikAndroid)window.KystikAndroid.copy(value)
      else try {await navigator.clipboard.writeText(value)} catch(error){
        const field=document.createElement("textarea")
        field.value=value
        field.readOnly=true
        field.style.cssText="position:fixed;inset:0;opacity:0;pointer-events:none"
        const prev=document.activeElement
        document.body.append(field)
        try{field.select();if(!document.execCommand("copy"))throw error}
        finally{field.remove();prev?.focus()}
      }
      setCopied(true);setTimeout(()=>setCopied(false),1800)
      notify(translate("Скопировано"));
    } catch {
      notify(translate("Буфер обмена недоступен"));
    }
  }
  function submit(e) {
    e.preventDefault();
    run(async () => {
      if (!draft.title.trim()) throw Error(translate("Введите название"));
      if (
        draft.updated &&
        draft.updated !== items.find((a) => a.id === draft.id)?.updated
      )
        throw Error(
          translate(
            "Запись уже изменена. Скопируйте правки и откройте её заново.",
          ),
        );
      if (link && new URL(draft.url).protocol !== "https:")
        throw Error(translate("Нужна ссылка HTTPS"));
      await put({ ...draft, title: draft.title.trim() });
      choose(draft.id);
    });
  }
  async function transferFiles(queue, sending) {
    const controller = new AbortController();
    const signal = controller.signal;
    if(remote&&!drive)controller.manager=vault.manager(signal,setStage);
    control.current = controller;
    let count = 0;
    let skipped = 0;
    let latest = session;
    try {
      if(!sending){
        await exportEntries(session,queue,signal,(index,entry,percent)=>setTransfer({queue,index,direction:"download",title:entry.title,label:(index+1)+"/"+queue.length+" · "+translate("Скачивание"),percent,canCancel:true}),controller.manager);
        notify(translate("Файл сохранён")+" · "+queue.length);
        return;
      }
      const logs=[],batchId=uuid();
      for (const [index,entry] of queue.entries()) {
        signal.throwIfAborted();
        const id = sending ? uuid() : entry.id;
        const title = sending ? entry.name : entry.title;
        function update(label, percent, canCancel = true) {
          setTransfer({queue,index,direction:sending ? "upload" : "download",title,label: (queue.length > 1 ? (index+1)+"/"+queue.length+" · " : "") + translate(label),percent,canCancel});
        }
        let painted=0;
        const progress = (done,total) => {if(done&&done!==total&&performance.now()-painted<65)return;painted=performance.now();update(sending ? "Отправка" : "Скачивание",Math.min(99,Math.round(100*done/(total || entry.size+28))));};
        const imageType = await photoType(entry);
        if (photoSection && !imageType) { skipped++; continue; }
        update("Шифрование",0);
        const {key,blob} = drive?{}:await vault.encodeFile(entry);
        signal.throwIfAborted();
        progress(0,blob?.size||entry.size);
        let committing = false,parts;
        try {
          if(drive)parts=await putExtra(session,drive,id,entry,signal,progress);
          else await session.store.upload(id,blob,signal,progress,controller.manager);
          signal.throwIfAborted();
          update("Сохранение",100,false);
          if (current.current !== latest) throw Error(translate("Сеанс заблокирован"));
          const album = entry.webkitRelativePath?.split("/").slice(0,-1).join("/");
          const thumb=imageType ? await thumbnail(entry).catch(() => undefined) : undefined;
          signal.throwIfAborted();
          const record = {id,title,key,drive,parts,size:entry.size,updated:Date.now(),imageType,thumb,
            album:album || (photoSection && filter.startsWith("album:") ? filter.slice(6) : "")};
          committing = true;
          logs.push({id,title,album:record.album,size:entry.size});
          const next={...latest.data,files:[record,...latest.data.files]};
          const history=archiveLog({...next,archiveLogs:(next.archiveLogs||[]).filter(l=>l.batch!==batchId)},
            {batch:batchId,kind:"Загрузка",place:driveName(drive,remote),size:logs.reduce((sum,f)=>sum+f.size,0),items:[...logs],result:"Записано без проверки"});
          latest = await save(history,undefined,latest);
          count++;
          if ((fileKind(record) === "photos") === photoSection) {
            setFilter("all"); setQuery(""); changePage(0); choose(id);
            if (photoSection && !streaming.current) setPreview({id,blob:entry.slice(0,entry.size,imageType)});
          }
        } catch (error) {
          if(drive&&parts&&!committing)await removeExtra(session,{id,drive,parts}).catch(()=>{});
          if (!drive&&(!committing || !remote)) await session.store.remove(id).catch(() => notify(translate("Проверьте хранилище после сбоя")));
          throw error;
        }
      }
      if (skipped) notify(translate("Пропущено")+": "+skipped);
      if (count) notify(translate("Загружено")+": "+count);
    } catch (error) {
      if (error.name === "AbortError") notify(translate("Передача отменена"));
      else throw error;
    } finally { control.current=null; setTransfer(null);setStage(""); }
  }
  function uploadSelection(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if(!files.length)return;
    const existing=new Set(items.map(f=>normalized(f.title)));
    const hits=files.filter(f=>existing.has(normalized(f.name))).length;
    const begin=()=>run(()=>transferFiles(files,true));
    if(hits>=5||hits>=2&&hits>=items.length*.4)ask({title:translate("Массовое изменение"),body:hits+" · "+translate("Совпали имена. Сохранить как новые версии? Старые останутся."),onConfirm:begin});
    else begin();
  }
  const [sharedId,shared]=state(null);
  effect(()=>{
    if(!remote||drive||!file||!item||prefs.stream)return;
    let active=true;
    const poll=async()=>{
      const {data:drop,error}=await session.store.client.from("kystik_drops").select("expires").eq("file_id",item.id).maybeSingle();
      if(active&&!error){
        const valid=drop&&Date.parse(drop.expires)>Date.now();
        shared(valid?item.id:null);
        if(!valid)setShare("");
      }
    };
    if(!share)poll().catch(()=>{});
    const timer=setInterval(()=>poll().catch(()=>{}),15000);
    return ()=>{active=false;clearInterval(timer)};
  },[item?.id,share,prefs.stream,session.store]);
  function makeLink() {
    run(async () => {
      const address=await createDrop(session.store,item);
      if(streaming.current||current.current!==session)return;
      shared(item.id);setShare(address);
      await copy(address);
    });
  }
  function remove() {
    run(async () => {
      if(remote&&file&&!drive)await revokeDrop(session.store,chosen);
      await save(toTrash(data,page,chosen));
      choose(items.find((a) => a.id !== chosen)?.id);

    });
  }
  function send(e) {
    e.preventDefault();
    if (!message.trim()) return;
    run(async () => {
      await put({
        ...item,
        messages: [
          ...item.messages,
          { id: uuid(), text: message, time: Date.now() },
        ],
      });
      setMessage("");
    });
  }

  const input = (key, label, type = "text") => (
    <Field
      label={label}
      type={type}
      strength={type==="password"}
      required
      value={draft[key]}
      onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
    />
  );
  const used=drive?items.reduce((n,f)=>n+f.size,0):usedBytes(data)
  const groups = file ? fileGroups.filter(([key]) => key !== "photos").map(([key, label]) => [key, translate(label)])
    : types.map(([key, label]) => [key, label]);
  const getKind = file ? fileKind : entry => entry.kind;
  const matching = items.filter(entry => normalized([entry.title, entry.album].join(" ")).includes(normalized(query.trim())));
  const albums = [...new Set(items.map(item => item.album).filter(Boolean))];
  const visible = matching.filter(entry => {
    if (filter === "all") return true;
    if (!photoSection) return getKind(entry) === filter;

    if (filter === "unsorted") return !entry.album;
    return entry.album === filter.slice(6);
  });
  effect(() => {
    if (filter.startsWith("album:") && !albums.includes(filter.slice(6))) setFilter("all");
  }, [filter, data.files]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(listPage, pageCount - 1);
  const photos = photoSection ? visible : [];
  const photoIndex = photos.findIndex(entry => entry.id === chosen);
  const folderRef = ref();
  const [previewError, setPreviewError] = state(false);
  const [retry, setRetry] = state(0);
  const photo = photos[photoIndex];
  effect(() => {
    if (!photo || prefs.stream || preview?.id === photo.id) return;
    const abort = new AbortController();
    setPreviewError(false);
    async function readPhoto() {
      const plain = await plainFile(session,photo,abort.signal);
      const type = await photoType(plain);
      if (!type) throw Error();
      if (!abort.signal.aborted && !streaming.current)
        setPreview({ id: photo.id, blob: plain.slice(0,plain.size,type) });
    }
    readPhoto().catch(() => { if (!abort.signal.aborted) setPreviewError(true); });
    return () => abort.abort();
  }, [photo?.id, prefs.stream, retry]);
  function showPhoto(entry) {
    if (!entry || busy || streaming.current) return;
    if (entry.id !== chosen) choose(entry.id);
    changePage(Math.floor(photos.indexOf(entry) / PAGE_SIZE));
    setGalleryId(entry.id);
  }
  const lastWheel = ref(0);
  function scrollPhoto(event) {
    if (busy || !photo || Math.abs(event.deltaY) < 3 || prefs.stream) return;
    if (performance.now() - lastWheel.current < 240) return;
    lastWheel.current = performance.now();
    const next = photos[photoIndex + Math.sign(event.deltaY)];
    if (!next) return;
    if (galleryId) showPhoto(next);
    else { choose(next.id); changePage(Math.floor(photos.indexOf(next) / PAGE_SIZE)); }
  }
  effect(() => {
    if (draft || busy || !items.length || visible.some(row => row.id === chosen)) return;
    choose(visible[0]?.id);
  },[query,filter,chosen,busy,items.length,draft]);
  function changePage(next) {
    setListPage(next);
    if (entryList.current) entryList.current.scrollTop = 0;
  }
  const entryList = ref(null);
  return (
    <div className={file ? "split filesLayout" : "split"}>
      <aside>
        {tabs}
        {file&&<DriveSwitch {...{session,remote,drive,busy,run,save,notify}} change={id=>{
          switchDrive(id);mark([]);multiMode(false);setFilter("all");setQuery("");changePage(0);
          choose(data.files.find(f=>(f.drive||"")===id&&(fileKind(f)==="photos")===photoSection)?.id);
        }}/>}
        {file && <div className="fileAdd">
          <button type="button" className="primary" aria-label={photoSection ? translate("Добавить фото") : labels.files} disabled={busy} onClick={() => fileRef.current.click()}>
            {photoSection ? <ImagePlus/> : remote ? <CloudUpload/> : <Upload/>}{translate(photoSection ? "Фото" : "Файл")}
          </button>
          {!window.KystikAndroid && <button type="button" disabled={busy} onClick={() => folderRef.current.click()}><FolderUp/>{translate("Папка")}</button>}
        </div>}
        {!file && <button
          className="primary"
          disabled={busy || !!draft}
          onClick={() => passwords ? edit(null,"secrets") : setPicker(!picker)}
        >
          {picker?<X/>:<Plus/>}
          {translate(passwords ? "Новый пароль" : "Создать")}
        </button>}
        {picker&&<div className="typePicker">{types.map(([kind,name,Symbol])=><button key={kind} onClick={()=>edit(null,kind)}><Symbol/>{labels[kind]}</button>)}</div>}
        {file&&<div className="usage"><small>{formatSize(used)}{remote&&!drive?' / 1 GB':''}</small>{remote&&!drive&&<div className="meter"><i style={{width:Math.min(100,used/1e7)+'%'}}/></div>}</div>}
        {file && <><input type="file" multiple hidden ref={fileRef} accept={photoSection ? photoAccept : undefined} onChange={uploadSelection}/>
          <input type="file" multiple webkitdirectory="" hidden ref={folderRef} onChange={uploadSelection}/></>}
        {items.length > 0 && (
          <div className="search">
            <Search size={16} />
            <input
              aria-label={translate("Поиск")}
              placeholder={translate("Поиск")}
              type={prefs.stream ? "password" : "search"}
              value={query}
              onChange={(e) => { setQuery(e.target.value); changePage(0); }}
            />
          </div>
        )}
        {items.length > 0 && !passwords && <div className="typeFilters">
          <Choice label={translate("Тип")} value={filter} disabled={!!draft || busy}
            options={photoSection ? [["all",translate("Все фото")],["unsorted",translate("Без альбома")],...albums.map(album => ["album:"+album,mask("hideNames",album)])] : [["all", translate("Все типы")], ...groups]}
            onChange={value => {
              setFilter(value);
              changePage(0);
              if (!photoSection && (!item || (value !== "all" && getKind(item) !== value)))
                choose(matching.find(entry => value === "all" || getKind(entry) === value)?.id);
            }} />
          {photos.length > 0 && !prefs.stream &&
            <button type="button" disabled={busy} onClick={() => showPhoto(photos.find(entry => entry.id === chosen) ?? photos[0])}>
              <ImagePlus />{translate("Галерея")} <small>{photos.length}</small>
            </button>}
        </div>}
        {file&&items.length>0&&<div className="multiBar">
          <button type="button" disabled={busy} onClick={()=>{mark([]);multiMode(!multi)}}>{translate(multi?"Готово":"Выбрать")}{multi?" · "+marked.length:""}</button>
          {multi&&<><button disabled={busy} onClick={()=>mark(visible.every(f=>marked.includes(f.id))?[]:visible.map(f=>f.id))}>{translate("Все")}</button>
            <Icon title={translate("Скачать")} icon={Download} disabled={busy||!marked.length} action={()=>run(()=>transferFiles(items.filter(f=>marked.includes(f.id)),false))}/>
            <Icon title={translate("Удалить")} icon={Trash2} disabled={busy||!marked.length} action={()=>ask({title:translate("В корзину")+" · "+marked.length,
            body:translate("Ссылки на выбранные файлы будут отозваны."),onConfirm:()=>run(async()=>{
              const chosenFiles=items.filter(f=>marked.includes(f.id));
              if(remote&&!drive)for(const f of chosenFiles)await revokeDrop(session.store,f.id);
              await save({...data,files:data.files.filter(f=>!marked.includes(f.id)),trash:[...chosenFiles.map(entry=>({kind:"files",entry,deleted:Date.now()})),...(data.trash||[])]});
              mark([]);multiMode(false);choose(items.find(f=>!marked.includes(f.id))?.id)
            })})}/></>}
          {!multi&&<button disabled={busy||!visible.length} onClick={()=>run(()=>transferFiles(visible,false))}><Download/>{translate("Скачать все")}</button>}
        </div>}
        {question&&<AskAction {...question} cancel={()=>ask(null)}/>}
        <div className={photoSection ? "entries photoGrid" : "entries"} ref={entryList}>
          {visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
            .map((a) => (
              <button
                key={a.id}
                disabled={!!draft||busy}
                className={multi?(marked.includes(a.id)?"selected marked":""):chosen === a.id ? "selected" : ""}
                aria-pressed={multi?marked.includes(a.id):undefined}
                onClick={() => multi?mark(marked.includes(a.id)?marked.filter(id=>id!==a.id):[...marked,a.id]):choose(a.id)}
              >
                {photoSection ? <PhotoTile entry={a} session={session} store={session.store} hidden={prefs.stream}
                  preview={preview?.id===a.id ? preview.blob : null} title={mask("hideNames",a.title)}/> : <>
                  <strong>{a.pinned && <Pin size={13} />}{mask("hideNames", a.title)}</strong>
                  <small>{passwords ? (prefs.stream ? "••••••" : a.user) : groups.find(([key]) => key === getKind(a))?.[1]} · {stamp(a.updated)}</small>
                </>}
              </button>
            ))}
          {items.length > 0 && visible.length === 0 && <small>{translate("Ничего не найдено")}</small>}
        </div>
        {pageCount > 1 && <div className="entryPaging">
          <button type="button" aria-label={translate("Назад")} disabled={!currentPage} onClick={() => changePage(currentPage - 1)}>‹</button>
          <span aria-live="polite">{currentPage + 1} / {pageCount}</span>
          <button type="button" aria-label={translate("Далее")} disabled={currentPage + 1 === pageCount} onClick={() => changePage(currentPage + 1)}>›</button>
        </div>}
      </aside>
      <article>
        {transfer?<div className="transfer"><div className="row">{transfer.direction==='upload'?<CloudUpload/>:<FileDown/>}<strong>{transfer.label}</strong><span className="spacer"/>{transfer.percent}%</div>
         <p>{mask('hideNames',transfer.title)}</p><div className="meter"><i style={{width:transfer.percent+'%'}}/></div>
         <div className="actions">{stage&&<button onClick={()=>control.current.manager.toggle()}>{stage==="active"?<Pause/>:<Play/>}{translate(stage==="active"?"Пауза":stage==="retry"?"Повторить":"Продолжить")}</button>}
         {stage==="retry"&&<small>{translate("Ожидание сети…")}</small>}
         {transfer.canCancel&&<button onClick={()=>control.current.abort()}><X/>{translate("Отмена")}</button>}</div>
         {transfer.queue.length>1&&<div className="pendingFiles">
           {transfer.queue.map((entry,i)=><div className="row" key={i} aria-current={i===transfer.index}>
              {i<transfer.index?<Check/>:<FileDown/>}<span>{mask('hideNames',entry.name)}</span><small>{formatSize(entry.size)}</small>
           </div>)}
         </div>}
        </div>:draft ? (
          <form onSubmit={submit}>
            {privateEdit ? (
              <p>{translate("Редактор скрыт в режиме стрима.")}</p>
            ) : (
              <>
                {input("title", translate("Название"))}
                {secret && (
                  <>
                    {input("user", translate("Логин"))}
                    {input("body", translate("Пароль"), "password")}
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          body: generatePassword(load("passwordOptions",generatorDefaults)),
                        })
                      }
                    >
                      {translate("Создать случайный пароль")}
                    </button>
                  </>
                )}
                {link && input("url", translate("Адрес HTTPS"), "url")}
                {page === "notes" && (
                  <textarea
                    placeholder={translate("Текст заметки")}
                    value={draft.body}
                    onChange={(e) =>
                      setDraft({ ...draft, body: e.target.value })
                    }
                  />
                )}
                <button disabled={busy} className="primary">
                  {translate("Сохранить")}
                </button>
              </>
            )}
            <button type="button" onClick={() => setDraft(null)}>
              {translate("Отмена")}
            </button>
          </form>
        ) : item ? (
          <>
            <div className="row">
              <h3>{mask("hideNames", item.title)}</h3>
              <Icon icon={item.pinned ? PinOff : Pin} disabled={busy}
                title={translate(item.pinned ? "Открепить" : "Закрепить")}
                action={() => run(() => save({ ...data, [page]: data[page].map(row =>
                  row.id === item.id ? { ...row, pinned: !row.pinned } : row) }))} />
              <span className="spacer" />
              {!file && (
                <Icon
                  icon={Pencil}
                  title={translate("Изменить")}
                  action={() => edit(item)}
                />
              )}
              <DeleteAction target={data[page].find(row => row.id === chosen)}
                title={mask("hideNames", item.title)} hotkey={prefs.deleteKey}
                disabled={busy || picker || albumEdit || !visible.some(entry => entry.id === chosen)}
                description="Можно восстановить из корзины."
                onDelete={remove} />
            </div>
            {page === "notes" && (
              <div className="text">{mask("hideTexts", item.body)}</div>
            )}
            {chat && (
              <>
                <div className="messages" ref={scroll}>
                  {item.messages.length === 0 && (
                    <p>
                      {translate(
                        "Личная переписка с собой на ваших устройствах.",
                      )}
                    </p>
                  )}
                  {item.messages.map((m) => (
                    <div key={m.id}>
                      {mask("hideTexts", m.text)}
                      <small>{stamp(m.time)}</small>
                    </div>
                  ))}
                </div>
                {!hidden && (
                  <form className="compose" onSubmit={send}>
                    <input
                      aria-label={translate("Сообщение")}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={translate("Сообщение")}
                    />
                    <button
                      aria-label={translate("Отправить")}
                      className="primary"
                      disabled={busy}
                    >
                      <Send />
                    </button>
                  </form>
                )}
              </>
            )}
            {secret && (
              <>
                <small>{translate("Логин")}</small>
                <div className="row">
                  <strong>{prefs.stream ? "••••••" : item.user}</strong>
                  <Icon
                    icon={Copy}
                    title={translate("Копировать логин")}
                    action={() => copy(item.user)}
                  />
                </div>
                <small>{translate("Пароль")}</small>
                <div className="row">
                  <code>
                    {reveal && !prefs.stream ? item.body : "••••••••••"}
                  </code>
                  {!prefs.stream && (
                    <Icon
                      icon={reveal ? EyeOff : Eye}
                      title={translate("Показать или скрыть")}
                      action={() => setReveal(!reveal)}
                    />
                  )}
                  <Icon
                    icon={Copy}
                    title={translate("Копировать пароль")}
                    action={() => copyPassword(item.body,prefs.clipboardSeconds,notify)}
                  />
                </div>
                {!prefs.stream&&<SecretHistory key={item.id} {...{item,put,run,busy,notify}}/>}
              </>
            )}
            {file && (
              <>
                <p>
                  {formatSize(item.size)} ·{" "}
                  {driveName(drive,remote)}
                </p>
                {!prefs.stream&&<VersionList {...{items,item,choose,run,save,data,busy,session,notify}}/>}
                {!prefs.stream && photoSection && <div className="inlinePhoto" onWheel={scrollPhoto}>
                  {previewUrl && preview?.id === item.id ? <button onClick={() => showPhoto(item)} aria-label={translate("Увеличить фото")}><img key={item.id} alt={translate("Фото")} src={previewUrl}/></button>
                    : previewError ? <button onClick={() => setRetry(retry+1)}>{translate("Повторить")}</button> : <small>{translate("Загрузка фото…")}</small>}
                </div>}
                {photoSection && !prefs.stream && albumEdit && <form className="albumForm" onSubmit={event => {
                  event.preventDefault();
                  const album = event.currentTarget.elements.album.value.trim();
                  run(async () => {
                    await save({...data, files:data.files.map(row => row.id === chosen ? {...row,album} : row)});
                    setFilter("all");
                    setAlbumEdit(false);
                  });
                }}>
                  <input name="album" autoFocus defaultValue={item.album || ""} maxLength={200} placeholder={translate("Название альбома")} />
                  <button disabled={busy}>{translate("Сохранить")}</button>
                </form>}
                <div className="actions"><button className="primary" disabled={busy} onClick={()=>run(()=>transferFiles([item],false))}>
                  <Download />
                  {translate("Скачать")}
                </button>
                {photoSection && !prefs.stream && <button onClick={()=>setAlbumEdit(!albumEdit)}><FolderClosed/>{translate("Альбом")}</button>}
                {remote&&!drive&&!prefs.stream&&(sharedId===item.id ?
                  <button disabled={busy} onClick={()=>run(async()=>{await revokeDrop(session.store,item.id);shared(null);setShare("");notify(translate("Ссылка отозвана"))})}><Link2Off/>{translate("Отозвать ссылку")}</button> :
                  <button disabled={busy} onClick={makeLink}><QrCode/>{translate("Одноразовая ссылка")}</button>)}
                </div>
                {remote&&!drive&&!prefs.stream&&share&&<>
                  <strong>{translate("Ссылка на час")}</strong>
                  <TransferCode address={share}/>
                  <div className="copyBox"><input aria-label={translate("Ссылка на файл")} readOnly value={share} onClick={e=>e.target.select()}/>
                  <button onClick={()=>copy(share)}>{copied?<ClipboardCheck/>:<Copy/>}{translate(copied?"Скопировано":"Копировать")}</button></div>
                  <small>{translate("Без входа · один получатель. Отозвать можно до получения файла.")}</small>
                </>}
              </>
            )}
            {link && (
              <>
                <p>{mask("hideTexts", item.url)}</p>
                <button onClick={() => copy(item.url)}>
                  <Copy />
                  {translate("Копировать")}
                </button>
                {!hidden && item.url.startsWith("https://") && (
                  <a href={item.url} target="_blank" rel="noreferrer">
                    <ExternalLink />
                    {translate("Открыть")}
                  </a>
                )}
              </>
            )}
          </>
        ) : (
          <div className="empty">
            {items.length
              ? translate("Выберите запись")
              : translate("Здесь пока пусто")}
          </div>
        )}
      </article>
      {!prefs.stream && galleryId === chosen && galleryId && photoIndex >= 0 &&
        <PhotoGallery title={mask("hideNames", photos[photoIndex].title)} position={photoIndex}
          total={photos.length} busy={busy || (!previewError && preview?.id !== galleryId)} transfer={transfer} onWheel={scrollPhoto}
          blob={preview?.id === galleryId ? preview.blob : null}
          onMove={step => showPhoto(photos[photoIndex + step])}
          onClose={() => {
            if (transfer?.direction === "preview") control.current?.abort();
            setGalleryId(null);
          }} />}
    </div>
  );
}

async function chooseSavePath(name){
 if(desktop||window.KystikAndroid||!window.showSaveFilePicker)return null
 try{return await window.showSaveFilePicker({suggestedName:name})}
 catch(e){if(e.name==="SecurityError"||e.name==="TypeError")return null;throw e}
}
function Receive() {
  const [info] = state(() => {
    try {
      const obj = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(location.hash.slice(9)), (c) => c.charCodeAt(0)),
        ),
      );
      const url = new URL(obj.signed);
      if (
        url.origin === configs.url &&
        url.pathname.startsWith("/storage/v1/object/sign/noctis-private/")
      )
        return obj;
    } catch {}
  });
  const [message, setMessage] = state("");
  const [active, setActive]=state(null)
  return (
    <div className="receive">
      <section className="dialog">
        <h2>Kystik</h2>
        <p>
          {info
            ? translate("Зашифрованный файл")
            : translate("Ссылка недействительна")}
        </p>
        {info && (
          <button
            className="primary"
            disabled={!!active}
            onClick={async () => {
              const controller=new AbortController()
              setActive(controller)
              setMessage(translate("Скачивание"))
              try {
                const handle=await chooseSavePath(info.title)
                const response = await fetch(info.signed, {
                  signal:controller.signal,
                  redirect: "error",
                  referrerPolicy: "no-referrer",
                });
                if (!response.ok) throw Error();
                const blob=await vault.decodeFile(info, await response.blob())
                controller.signal.throwIfAborted()
                await vault.saveBlob(blob,info.title,handle)
                setMessage(translate("Файл расшифрован"));
              } catch(e) {
                setMessage(translate(e.name==="AbortError"?"Передача отменена":"Ссылка истекла или файл недоступен"));
              }finally{setActive(null)}
            }}
          >
            {translate("Скачать файл")}
          </button>
        )}
        {active&&<button onClick={()=>active.abort()}>{translate("Отмена")}</button>}
        <small>{message}</small>
        <button
          onClick={() => {
            location.replace(location.pathname);
            location.reload();
          }}
        >
          {translate("Войти в Kystik")}
        </button>
      </section>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  location.hash.startsWith("#receive=") ? <Receive /> : <App />,
);