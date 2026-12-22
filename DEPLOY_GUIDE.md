# Размещение prosetskaya.pro на Timeweb Cloud Apps с обходом блокировок Supabase

Составлено на основе инструкций `SUPABASE_PROXY_DEPLOY_GUIDE.md` и `TIMEWEB_DEPLOY_GUIDE.md` и адаптировано под этот проект.

## Чем этот проект отличается от исходных инструкций

Исходные инструкции описывают сайт без серверной части (Vite SPA, статика в nginx). Этот сайт — TanStack Start: заявки, оплата ЮKassa, статистика и админские операции выполняются на сервере. Поэтому:

| В исходной инструкции | Здесь |
|---|---|
| `app` = nginx со статикой | `app` = сервер Node (порт 3000) |
| прокси на Supabase внутри `app` | прокси на Supabase внутри `edge` |
| адрес Supabase берётся из `VITE_SUPABASE_URL` | адрес подставляется при сборке образа (`PUBLIC_SUPABASE_URL`) |
| секреты только в Edge Functions | секреты нужны контейнеру `app` (переменные Timeweb) |
| Edge Functions | не используются |

## 1. Схема

```text
Браузер (РФ)
   │  https://prosetskaya.pro      https://api.prosetskaya.pro
   ▼
Timeweb (SSL) ──► edge (nginx, порт 8082→8080, всегда онлайн)
                    ├─ prosetskaya.pro      ──► app:3000 (сайт, Node)
                    │                            при 502/503/504 → заглушка
                    ├─ www.prosetskaya.pro  ──► 301 на prosetskaya.pro
                    └─ api.prosetskaya.pro  ──► https://tylslxpcilxrhrhaxmhs.supabase.co
                                                 (Auth / REST / Storage / Realtime)
```

Браузер обращается только к `prosetskaya.pro` и `api.prosetskaya.pro`; к Supabase ходит сервер.

## 2. Файлы в репозитории

| Файл | Назначение |
|---|---|
| `docker-compose.yml` | сервисы `edge` (порт `8082:8080`) и `app` (`expose: 3000`) |
| `Dockerfile` | сборка сайта (`NITRO_PRESET=node-server`) и запуск на Node |
| `.dockerignore` | исключает `node_modules`, `.git` и служебные папки |
| `edge/Dockerfile` | nginx + проверка `/__edge_health` |
| `edge/nginx.conf` | сайт, заглушка, прокси на Supabase, CORS, WebSocket |
| `edge/maintenance.html` | страница «Обновляем сайт» |

Публикация через Lovable продолжает работать как раньше: эти файлы её не затрагивают.

## 3. Переменные в Timeweb (Настройки → Переменные)

| Переменная | Значение | Обязательна |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | секретный ключ Supabase (Dashboard → Project Settings → API Keys) | да |
| `SUPABASE_PUBLISHABLE_KEY` | публичный ключ; уже есть в `.env` репозитория, задавать не нужно | нет |
| `YOOKASSA_SECRET_KEY` | секретный ключ ЮKassa | для онлайн-оплаты |
| `TIMEWEB_SMTP_PASSWORD` | пароль от ящика `info@prosetskaya.ru` для уведомлений о заявках и сообщениях | для писем |
| `TELEGRAM_BOT_TOKEN` | токен бота от @BotFather; после деплоя нажать «Активировать Telegram» в панели | для входа и уведомлений в Telegram |
| `PUBLIC_SITE_URL` | единственный адрес сайта для canonical, og:url, карты сайта, robots.txt и ссылок в письмах; по умолчанию `https://prosetskaya.pro` | по желанию |
| `PUBLIC_SUPABASE_URL` | по умолчанию `https://api.prosetskaya.pro` | нет |

Секретные ключи в репозиторий не добавлять.

## 4. Шаги

1. Подключить проект к GitHub (в Lovable: значок GitHub → Connect) — Timeweb собирает сайт из репозитория.
2. В Timeweb Cloud Apps создать приложение типа **Docker Compose**, выбрать репозиторий и ветку `main`.
3. Внешний порт приложения — **8082** (`edge`). Контейнер `app` наружу не открывать.
4. Проверка состояния: `GET /__edge_health` → `200 ok`.
5. Добавить переменные из раздела 3.
6. DNS у регистратора домена:
   - `A  prosetskaya.pro      → <IP Timeweb>`
   - `A  www.prosetskaya.pro  → <IP Timeweb>`
   - `A  api.prosetskaya.pro  → <IP Timeweb>` — без этой записи сайт не сможет работать с базой
7. В Timeweb привязать к приложению все три домена и выпустить SSL (Let's Encrypt) для каждого.
8. Нажать **Deploy**. Первая сборка занимает несколько минут.

## 5. Настройки Supabase (Dashboard)

- **Authentication → URL Configuration → Site URL**: `https://prosetskaya.pro`
- **Redirect URLs**: `https://prosetskaya.pro/**`, `https://www.prosetskaya.pro/**`
- JWT и ключи менять не нужно.

## 6. ЮKassa

Адрес для уведомлений в кабинете ЮKassa: `https://prosetskaya.pro/api/public/yookassa-webhook`. Номер магазина задаётся в панели администратора, раздел «Оплата».

## 7. Заглушка на время обновления

Пока `app` пересобирается или недоступен, `edge` сам отдаёт `maintenance.html` со статусом 503 и `Retry-After: 900`.

Вручную:

```bash
docker exec <edge_container> touch /etc/nginx/flags/maintenance.enabled   # включить
docker exec <edge_container> rm    /etc/nginx/flags/maintenance.enabled   # выключить
```

Обхода заглушки по ссылке (`?bypass_maintenance=1`) здесь нет.

## 8. Проверка после размещения

```bash
curl -s  https://prosetskaya.pro/__edge_health                 # ok
curl -sI https://prosetskaya.pro/ | head -1                    # HTTP/2 200
curl -sI https://prosetskaya.pro/maintenance.html | grep -i cache-control
curl -sI https://www.prosetskaya.pro/ | grep -i location       # https://prosetskaya.pro/

curl -s -o /dev/null -w '%{http_code}\n' -H "apikey: <публичный ключ>" \
  https://api.prosetskaya.pro/auth/v1/health                   # 200

curl -sI -X OPTIONS https://api.prosetskaya.pro/auth/v1/token \
  -H "Origin: https://prosetskaya.pro" \
  -H "Access-Control-Request-Method: POST"                     # 204, один Access-Control-Allow-Origin
```

В браузере: главная открывается без ошибок CORS в консоли; вход и регистрация; заявка с загрузкой фото; картинки групповых тем; панель администратора; оплата.

## 9. Что проверено и что нет

Проверено до размещения (локально, без Docker): сборка для Node и запуск; сайт через edge; заглушка при остановленном сайте и по флагу; перенаправление с `www`; запросы к базе, CORS и Realtime (101) через прокси; чужой сайт не получает разрешения CORS.

Проверить после размещения:

- сборку образов на Timeweb;
- вход, регистрацию и загрузку файлов из браузера через `api.prosetskaya.pro`;
- ссылки в письмах Supabase (подтверждение почты, сброс пароля): они могут вести на адрес `*.supabase.co`, который у части посетителей не открывается;
- письма владельцу о заявках и сообщениях через `smtp.timeweb.ru` (`TIMEWEB_SMTP_PASSWORD`) с сервера Timeweb;
- обращение контейнера `app` к `https://api.prosetskaya.pro` (сервер ходит в базу через тот же адрес, чтобы ссылки на картинки открывались у посетителей).

## 10. Типичные проблемы

| Симптом | Причина | Решение |
|---|---|---|
| Заглушка не исчезает после сборки | `app` не запустился | `docker logs <app_container>`; чаще всего не задан `SUPABASE_SERVICE_ROLE_KEY` |
| Ошибка сервера при отправке заявки | нет секретного ключа Supabase | добавить переменную и пересобрать |
| `multiple values for Access-Control-Allow-Origin` | изменён блок `proxy_hide_header` | вернуть его в `edge/nginx.conf` |
| `526` или `404` от `api.` | убран SNI/Host | `proxy_ssl_server_name on`, `proxy_set_header Host $supabase_upstream` |
| Вход «крутится» бесконечно | Site URL в Supabase указывает на другой адрес | раздел 5 |
| 502 без заглушки | внешний порт направлен на `app` | переключить на 8082 |
| Сборка падает из-за памяти | мало памяти у сборщика | увеличить тариф сборки; `NODE_OPTIONS` в `Dockerfile` уже задан |
| Загрузка файла: 413 | лимит размера | `client_max_body_size` в `edge/nginx.conf` |

При смене проекта Supabase обновить `$supabase_upstream` в `edge/nginx.conf`.
