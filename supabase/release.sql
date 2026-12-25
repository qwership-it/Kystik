create or replace function public.kystik_release()
returns integer language sql stable security invoker set search_path = ''
as $$ select 20300 $$;
grant execute on function public.kystik_release() to anon, authenticated;

create or replace function public.kystik_changelog()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('number',20300,'tag','v2.3.0','notes',$notes$Kystik 2.3.0

• Вход с нового устройства вызывает оповещение в приложении и в трее Windows. Установленная версия запоминает идентификатор устройства в реестре.
• В «Коллекции → Пароли» можно вернуть одно из десяти предыдущих значений. Изменения касаются только записи в Kystik.
• Файлы и фотографии можно передавать без входа. Одноразовая ссылка действует до часа, её можно отозвать до получения.
• Облачные передачи поддерживают очередь, паузу и возобновление после обрыва в открытом разделе.
• Импорт и экспорт копий разделены. Установленная версия Windows открывает файлы .kystik двойным щелчком.
• Боковые кнопки мыши переключают разделы и фотографии. Числа в настройках и генераторе можно вводить с клавиатуры.
• Выровнены вкладки файлов и QR-код. Подтверждение открытия ссылок в Windows оформлено в стиле приложения. Окно сеансов сохраняет размер.
• Исправлены края градиентов, оживлены «Матрица» и волны. Смягчены переходы и добавлена анимация обновления.$notes$::text);
$$;
grant execute on function public.kystik_changelog() to anon, authenticated;
