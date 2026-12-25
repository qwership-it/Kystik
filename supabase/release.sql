create or replace function public.kystik_release()
returns integer language sql stable security invoker set search_path = ''
as $$ select 20200 $$;
grant execute on function public.kystik_release() to anon, authenticated;

create or replace function public.kystik_changelog()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('number',20200,'tag','v2.2.0','notes',$notes$Kystik 2.2.0

• В коллекции появилась вкладка «Пароли». Сохранённые пароли перенесены автоматически. Новую запись можно создать прямо из генератора.
• Оценка стойкости при создании и изменении пароля выполняется локально.
• Пароль убирается из буфера через 30 секунд. В настройках входа можно выбрать от 10 до 120 секунд.
• Галерея показывает миниатюры, включая ранее загруженные фото. Режим стрима скрывает их.
• В облачном профиле синхронизируются тема, язык, порядок плиток и настройки генератора.
• Новая версия показывает журнал изменений перед установкой. Windows загружает подписанное обновление после подтверждения. На Android доступна ссылка на APK.
• Исправлена проверка обновлений при смене версии между уведомлением и загрузкой.$notes$::text);
$$;
grant execute on function public.kystik_changelog() to anon, authenticated;
