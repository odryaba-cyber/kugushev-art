# Передача проекта другому агенту — полная инструкция

> Файл самодостаточен: прочитав его, агент может запустить проект на другой
> машине, вносить правки, публиковать сайт, обслуживать домен и перенести всё
> в другой репозиторий/аккаунт. Актуально на 27.12.2026, ~20:45 МСК.
> Краткая версия — `AGENTS.md`, описание для людей — `README.md`.

## 0. Самое главное (TL;DR)

| Что | Значение |
|---|---|
| Проект на машине владельца | `C:\Users\casha\Desktop\kugushev-art` |
| GitHub-репозиторий | https://github.com/odryaba-cyber/kugushev-art (ветка `main`, публичный) |
| Боевой сайт | **https://kugushev-art.ru/** (HTTPS, GitHub Pages + свой домен) |
| Старый адрес | https://odryaba-cyber.github.io/kugushev-art/ → 301 на kugushev-art.ru |
| Стек | Vite 7 + React 19 + three.js, статическое SPA, без бэкенда и БД |
| Домен | `kugushev-art.ru`, зарегистрирован на Beget, оплачен до 27.12.2027 |
| Деплой | автоматически при push в `main` (GitHub Actions → GitHub Pages) |
| Секреты | токены в репозитории НЕ хранятся; запрашивать у пользователя через env |

Быстрый локальный запуск:

```powershell
git clone https://github.com/odryaba-cyber/kugushev-art.git
cd kugushev-art
npm ci
npm run dev        # http://127.0.0.1:5173/
```

## 1. Что это за проект

Интерактивная 3D-галерея художника Ярослава Кугушева «Тихая сила цвета»:
три зала (Атриум · Образы, Тёмный зал · Живопись, Синий зал · Цвет и форма),
41 работа, свободная прогулка от первого лица (WASD/мышь, на тач-устройствах —
джойстик/свайпы), карточки работ с описанием и ссылками на VK автора,
процедурный свет, тени, звук и эмбиент. Интерфейс на русском языке.

- Полностью статический сайт: бэкенда, базы данных, API и серверной логики нет.
- Все ресурсы локальные: 41 картинка (полная/превью/текстура) лежит в
  `public/artworks/`, шрифты (`@fontsource/cormorant-garamond`, `manrope`) — в
  сборке, Three.js — в бандле. Внешних запросов, кроме ссылок на VK в карточках,
  нет.
- Сборка `dist/` ≈ 35 МБ, почти весь объём — картинки. `dist/` в git не
  коммитится: GitHub Pages собирает сайт из исходников.
- Тексты, названия работ и атрибуция — авторский контент. Не менять их и не
  «улучшать» без прямой просьбы пользователя.

## 2. Требования и запуск на другой машине

Нужны:
- Node.js **20.19+** (рекомендуется 22.12+ или 24 LTS; на машине владельца
  проверено на 24.13.0), npm (идёт в комплекте);
- браузер с WebGL 2 (Chrome/Chromium, Firefox, Safari; проверялось в Chromium);
- Git (или можно скачать ZIP репозитория и работать без него).

```powershell
git clone https://github.com/odryaba-cyber/kugushev-art.git
cd kugushev-art
npm ci
npm run dev
```

Открыть http://127.0.0.1:5173/ в браузере. Без Git: скачать
https://github.com/odryaba-cyber/kugushev-art/archive/refs/heads/main.zip,
распаковать, открыть терминал в папке и выполнить `npm ci` и `npm run dev`.

| Команда | Что делает |
|---|---|
| `npm run dev` | dev-сервер Vite на `http://127.0.0.1:5173/` |
| `npm run build` | `tsc -b` + `vite build` через `scripts/build.mjs` → `dist/` |
| `npm run preview` | предпросмотр production-сборки на `http://127.0.0.1:4173/` |
| `npm run typecheck` | только проверка типов (`tsc -b --noEmit`) |

Особенности:
- `scripts/build.mjs` кроссплатформенный: запускает `tsc` и `vite`, подставляя
  `TEMP`/`TMP`/`TMPDIR` = локальная папка `.tmp/` проекта. Это обход ошибки
  esbuild на Windows «Access is denied» при удалении временного файла в
  системном `%TEMP%`. Скрипт не переписывать.
- `vite.config.ts` задаёт `server.host = '127.0.0.1'` и `preview.host = '127.0.0.1'`,
  поэтому по умолчанию сайт доступен только на этой машине. Чтобы открыть с
  телефона/другого ПК в той же сети: `npx vite --host 0.0.0.0` (или
  `npx vite preview --host 0.0.0.0` после сборки). `npx playwright`/Playwright
  не нужен для работы сайта — только для автотестов.
- Если порт занят: `npx vite --port 5174` / `npx vite preview --port 4174`.
- После `npm ci` появляется `node_modules/` (~), в git не попадает.
- Тесты в проекте — только ручные/Playwright-сценарии, описанные в `README.md`
  (в репозитории нет unit-тестов). Минимум перед пушем: `npm run typecheck` и
  `npm run build`.

### Если проект передан архивом

Рядом с архивом `kugushev-art.zip` лежит копия этого файла (`AGENT_HANDOFF.md`).
Внутри архива — все файлы репозитория из последнего коммита (`git archive`):
исходники, `public/` с картинками, `package.json`/`package-lock.json`,
`scripts/`, `.github/workflows/`, `README.md`, `AGENTS.md`, этот файл.
Внутри **нет** `.git/`, `node_modules/`, `dist/`, `.tmp/` — это нормально.

```powershell
# распаковать kugushev-art.zip в папку kugushev-art и открыть терминал в ней
npm ci
npm run dev        # http://127.0.0.1:5173/
```

Архив не привязан к git. Если потом нужно пушить изменения в существующий
репозиторий: проще всего `git clone` (раздел 2) и перенести в клон свои
изменения. Либо `git init -b main`, `git add -A`, коммит,
`git remote add origin https://github.com/<владелец>/<репо>.git`, но push в
уже существующую ветку без общей истории потребует `--force` (перезапишет
историю) — делать только осознанно. Сайт и домен `kugushev-art.ru` от способа
передачи файлов не зависят: прод обновляется только при push в `main` в
`odryaba-cyber/kugushev-art` (или в тот репозиторий, куда перенесёте проект,
см. раздел 7).

## 3. Структура проекта

```
index.html                  HTML-точка входа, meta/OG, title
src/main.tsx                рендер React-приложения
src/App.tsx                 экраны, состояние, переходы, горячие клавиши
src/types.ts                типы Artwork, ArtworkDataFile
src/data/artworks.json      метаданные 41 работы; пути картинок абсолютные (/artworks/...)
src/data/artworks.ts        galleryData/artworks + assetUrl() с учётом BASE_URL
src/engine/GalleryEngine.ts Three.js: сцена, камера, ввод, коллизии, свет, фокус
src/engine/layout.ts        координаты залов, стен, перегородок, 41 работы
src/engine/textures.ts      процедурные текстуры (дерево, бетон, штукатурка, небо, таблички)
src/ui/                     оверлей: интро, HUD, список работ, лайтбокс, пауза, справка
src/audio/AmbientAudio.ts   процедурный эмбиент и шаги (Web Audio API)
src/styles/                 CSS
public/favicon.svg          иконка
public/artworks/<id>.jpg    полноразмерные изображения
public/artworks/thumbs/     превью для списков и карточек
public/artworks/tex/        текстуры работ на стенах 3D-сцены
scripts/build.mjs           сборка (tsc + vite) с локальным TEMP
docs/screenshots/           скриншоты для README
.github/workflows/deploy.yml  workflow публикации на GitHub Pages
vite.config.ts              Vite: base = process.env.VITE_BASE_PATH || '/', порты dev/preview
package.json / package-lock.json  зависимости и lock-файл
README.md                   человекочитаемое описание, управление, как добавить работу
AGENTS.md                   краткая шпаргалка для агента
AGENT_HANDOFF.md            этот файл
```

Скрипта `npm test` нет. `npm run build` запускает `scripts/build.mjs`.

### Как добавить/заменить работу
1. Положить три файла: `public/artworks/<id>.jpg` (полное),
   `public/artworks/thumbs/<id>.jpg`, `public/artworks/tex/<id>.jpg`.
2. Добавить запись в `src/data/artworks.json` (поля — в `src/types.ts`).
3. Добавить размещение в `src/engine/layout.ts` (хелпер `framed(...)`): зал,
   координаты на стене, поворот, размер, рама, табличка.
4. Проверить `npm run typecheck`, `npm run build`, запустить dev и убедиться,
   что работа видна и открывается.

### Правило путей (критично!)
- В `artworks.json` пути абсолютные: `/artworks/xxx.jpg`. В коде они
  пропускаются через `assetUrl()` из `src/data/artworks.ts` (добавляет
  `import.meta.env.BASE_URL`). `GalleryEngine.ts` грузит текстуры стен через
  `assetUrl('/artworks/tex/<id>.jpg')`.
- Если добавляете новый абсолютный путь к файлу из `public/` — используйте
  `assetUrl()`. Иначе сайт сломается при публикации в подпапке (`github.io/<repo>/`).
- `index.html` Vite сам переписывает под `base` (favicon, js, css).
- `vite.config.ts`: `base: process.env.VITE_BASE_PATH || '/'`.
  - Свой домен или корень хостинга: `VITE_BASE_PATH` не задан → `'/'`.
  - Проект-сайт GitHub Pages (`https://<owner>.github.io/<repo>/`): собрать с
    `VITE_BASE_PATH=/<repo>/` (workflow использует
    `/${{ github.event.repository.name }}/`).
- Не задавайте `VITE_BASE_PATH` в постоянную переменную окружения машины — это
  сломает локальный запуск из корня.

## 4. Git и правила работы

- Ветка `main`. В репозитории есть локальные настройки автора:
  `user.name = odryaba-cyber`,
  `user.email = 341886572+odryaba-cyber@users.noreply.github.com`.
  Глобальный git владельца — другой (`dryaba`), не удивляйтесь.
- Коммиты — на русском, по делу; сообщения вида «Добавить…», «Исправить…».
- `.gitignore`: `node_modules/`, `dist/`, `.tmp/`, `*.tsbuildinfo`, `.layero/`,
  `.DS_Store`, `Thumbs.db`, `.vscode/`, `.idea/`, `*.log`. Не коммитить
  артефакты сборки и секреты.
- `git remote -v` настроен на `https://github.com/odryaba-cyber/kugushev-art.git`
  без токена внутри URL. Для push нужна авторизация GitHub пользователя
  (например, `gh auth login`, `gh auth setup-git` или `GH_TOKEN` в окружении).
- Токены в файлах/коммитах/конфигах не хранить.
- Если пользователь дал токен в чате — использовать только через переменную
  окружения в отдельных командах; в отчётах и файлах его не публиковать.

## 5. Публикация сайта (GitHub Pages)

Устройство:
- GitHub Pages включён с источником **GitHub Actions** (не ветка).
- Workflow `.github/workflows/deploy.yml`: триггеры `push` в `main` и
  `workflow_dispatch`. Права: `contents: read`, `pages: write`, `id-token: write`,
  concurrency `pages`. Шаги: `actions/checkout@v4` → `actions/setup-node@v4`
  (Node 22, кэш npm) → `npm ci` → `npm run build` → `actions/configure-pages@v5`
  → `actions/upload-pages-artifact@v3` (path `dist`) → job `deploy`
  (`actions/deploy-pages@v4`, environment `github-pages`).
- Сейчас в состоянии: `Custom domain = kugushev-art.ru`, `base = '/'` (env
  `VITE_BASE_PATH` в workflow НЕТ), `https_enforced = true`, сертификат
  Let's Encrypt `approved`. Сайт доступен только по HTTPS-домену.
- Домен хранится в настройках Pages (файла `CNAME` в репозитории нет — это
  нормально для Actions-источника).

Как опубликовать изменения:
```powershell
git add -A
git commit -m "Описание изменений"
git push origin main
```
Дождаться зелёного workflow: `gh run list --workflow deploy.yml`,
`gh run watch`, либо API
`GET https://api.github.com/repos/odryaba-cyber/kugushev-art/actions/runs?per_page=1`
(нужен токен с доступом к репозиторию в `GH_TOKEN`).
После успеха проверить: `curl.exe -s -o NUL -w "%{http_code}" https://kugushev-art.ru/`
→ `200`; убедиться, что `/assets/...js` и `/artworks/...jpg` отдают 200.

Откат: `git revert <commit>` + push, либо в панели Pages выбрать предыдущую
версию/сборку; можно вернуть старый commit через `git push --force` (осторожно).
В workflow есть `workflow_dispatch` — ручной запуск из вкладки Actions.

## 6. Свой домен kugushev-art.ru (важно для поддержки)

- Регистратор/DNS: **Beget** (личный аккаунт владельца). Домен `kugushev-art.ru`
  зарегистрирован 27.12.2026 16:09:56 UTC, оплачен до 27.12.2027 16:09:56 UTC.
  WHOIS: `REGISTERED, DELEGATED, UNVERIFIED`, `registrar: BEGET-RU`.
- NS (от Beget, не менять): `ns1.beget.com`, `ns2.beget.com`, а также
  `ns1.beget.pro`, `ns2.beget.pro`, `ns1.beget.ru`, `ns2.beget.ru`.
- DNS-записи в панели Beget («Домены» → «Редактировать DNS»):
  - `A @` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`,
    `185.199.111.153` (это 4 отдельные A-записи; старая парковочная A Beget
    `87.236.19.26` удалена);
  - `CNAME www` → `odryaba-cyber.github.io` (старая A для www удалена);
  - MX (`10 mx1.beget.com`, `20 mx2.beget.com`), TXT (`v=spf1 redirect=beget.com`),
    поддомены `autoconfig`/`autodiscover` оставлены как были.
- CNAME `www` указывает на `odryaba-cyber.github.io`; при смене владельца
  репозитория его надо поменять на `<новый-владелец>.github.io`.
- **История инцидента (полезно для диагностики):** после регистрации домена
  WHOIS сразу показывал `DELEGATED`, но зона `.ru` реально не делегировала имя
  ~4 часа: `a.dns.ripn.net` (193.232.128.6) отвечал NXDOMAIN, хотя `beget.ru` и
  `yandex.ru` отдавались нормально. Делегирование разошлось около **20:23 МСК**
  27.12.2026. На время ожидания кастомный домен в Pages снимался и сайт
  временно публиковался на `github.io` из подпапки (с `VITE_BASE_PATH`).
- **Кэш DNS:** после появления делегирования Google DNS, Яндекс и DNS
  провайдера (ТВТК: `62.182.48.10`, `62.182.48.20`) ещё некоторое время
  (до часа) отдают закэшированный NXDOMAIN. Это не поломка сайта. Проверять
  через Cloudflare DoH:
  `https://cloudflare-dns.com/dns-query?name=kugushev-art.ru&type=A`
  (заголовок `accept: application/dns-json`) или
  `nslookup -type=A kugushev-art.ru ns1.beget.com`.
  Пользователю при `DNS_PROBE_POSSIBLE`: включить DoH/«Безопасный DNS» в
  браузере, сменить DNS на `1.1.1.1`/`8.8.8.8`, `ipconfig /flushdns` из
  командной строки от администратора (без прав администратора команда
  завершается «requires elevation») или подождать.
- `UNVERIFIED` в WHOIS — нормальный статус нового домена; на работу сайта не
  влияет. Для продления/операций Beget требует привязать Госуслуги:
  «Домены» → вкладка «Администраторы» → «Привязать Госуслуги» (персональный
  кабинет, вход через подтверждённую учётную запись ЕСИА). Кнопка видна в
  карточке администратора; не путать с формой «Изменение данных администратора
  домена» (это подача заявления на смену администратора — её не заполнять!).
  С 01.09.2026 это требование закона для .RU/.РФ/.SU.

Проверка и управление через GitHub API (подставлять `$env:GH_TOKEN`):
- `GET /repos/odryaba-cyber/kugushev-art/pages` → `cname`, `https_enforced`,
  `https_certificate.state`, `build_type`.
- `PUT /repos/odryaba-cyber/kugushev-art/pages` с
  `{"cname":"kugushev-art.ru"}` — привязать домен;
  `{"cname":"kugushev-art.ru","https_enforced":true}` — включить HTTPS
  (делать после `https_certificate.state` = `approved`/`issued`);
  `{"cname":null}` — снять домен (тогда старый `github.io`-адрес снова
  заработает; не забудьте вернуть `VITE_BASE_PATH=/<repo>/` в workflow!).
- Проверка DNS: `nslookup -type=NS kugushev-art.ru a.dns.ripn.net`,
  `nslookup -type=A kugushev-art.ru ns1.beget.com`.

Если домен так и не работает: писать в поддержку Beget
(https://cp.beget.com/support) с фактами (домен, дата/UTC регистрации, WHOIS
DELEGATED, NS Beget, NXDOMAIN на `a.dns.ripn.net`).

## 7. Перенос в другой репозиторий / другой аккаунт GitHub

Сценарий: пользователь хочет на другом ПК создать другой репозиторий и
переложить туда контент (код+картинки). Это возможно, проект ничем не привязан
к конкретному репозиторию, кроме настроек Pages и ссылок в README/AGENTS.

1. Создать новый пустой репозиторий на GitHub (без README) — в том же или
   другом аккаунте: https://github.com/new.
2. На другом ПК:
   ```powershell
   git clone https://github.com/odryaba-cyber/kugushev-art.git
   cd kugushev-art
   git remote set-url origin https://github.com/<новый-владелец>/<новое-имя>.git
   git push -u origin main
   ```
   Альтернативы без клонирования: **Fork** в GitHub или
   https://github.com/new/import (Import repository) — переносят всю историю.
   Для пуша в чужой аккаунт нужна авторизация этого аккаунта (gh auth login
   или токен с правом Contents: write).
3. В новом репозитории: Settings → Pages → Source = **GitHub Actions**.
4. Выбрать адрес:
   - `https://<новый-владелец>.github.io/<новое-имя>/` — в workflow добавить
     `env: VITE_BASE_PATH: /${{ github.event.repository.name }}/` к шагу
     `npm run build`;
   - репозиторий `<новый-владелец>.github.io` (user site) — base `'/'`, ничего
     не менять;
   - свой домен `kugushev-art.ru` — base `'/'` (как сейчас).
5. Свой домен переносится так: снять Custom domain со старого репозитория
   (`PUT .../pages {"cname":null}` или Settings → Pages → убрать домен), затем
   прописать его в новом репозитории (`{"cname":"kugushev-art.ru"}`), дождаться
   сертификата, включить `https_enforced`. DNS в Beget остаётся: 4 A-записи на
   GitHub + CNAME `www` → `<новый-владелец>.github.io` (если владелец сменился).
   Домен может быть привязан только к одному Pages-сайту.
6. Обновить ссылки в `README.md`, `AGENTS.md`, `AGENT_HANDOFF.md` (старый
   репозиторий/URL) — по желанию.

Ограничения:
- GitHub Pages на бесплатном плане работает только для **публичных**
  репозиториев (для приватных нужен платный план). Публичный репозиторий
  открывает исходники и картинки всем.
- Чтобы создать репозиторий, fine-grained PAT должен иметь право
  **Administration: Read and write** (иначе `POST /user/repos` → 403
  «Resource not accessible by personal access token»); для пуша достаточно
  **Contents: Read and write**; для правки `.github/workflows/*` нужно
  **Workflows: Read and write**; для настройки Pages — **Pages: Read and write**.
  Если токен ограничен выбранными репозиториями, новый репозиторий надо
  добавить в его список.

## 8. Альтернатива — Layero (сейчас не используется)

- Аккаунт владельца на Layero (organization `dryaba`), CLI ставится через npx:
  `npx layero@latest ...`; авторизация токеном `LAYERO_TOKEN` (в репозитории
  его нет, выдаёт пользователь; у токена, которым пользовались ранее, были
  права `read,deploy` и он был показан в переписке — лучше выпустить новый).
- Проверка без загрузки: `npx layero@latest deploy --dry-run --json` — для
  проекта определяет `framework: vite`, `build_cmd: "npm run build"`,
  `output_dir: dist`.
- Публикация: `npx layero@latest deploy --name "Кугушев — галерея" --address kugushev-art --json --yes`
  (создаст проект и `.layero/project.json` в корне — он в `.gitignore`).
  Сайт статический, `base: '/'` подходит. Точный URL брать из события `ready`
  (`url`) или из вывода CLI, не придумывать.
- Ограничения Free: до 5 проектов, 100 сборок/мес, 15 ГБ трафика/мес, адрес
  `<проект>.layero.app`, индексация закрыта; свой домен — только Pro
  (990 ₽/мес). На Layero проект так и не создавался, сайт живёт на GitHub Pages.
- В средах с урезанными правами npx может падать с EPERM на запись в
  `%LOCALAPPDATA%\npm-cache`; помогает `npm_config_cache=<папка в проекте>` и
  запуск с достаточными правами.

## 9. Безопасность

- В исходной переписке пользователь присылал GitHub PAT и Layero-токен —
  они считаются скомпрометированными, их следует отозвать/перевыпустить
  (GitHub: Settings → Developer settings → Personal access tokens; Layero:
  https://app.layero.ru/settings/cli). Не вставлять их в файлы и не
  коммитить; новый токен получать от пользователя через переменную окружения
  (`$env:GH_TOKEN`, `$env:LAYERO_TOKEN`) и не печатать в логах.
- Не публиковать личные данные владельца (email, телефон, ФИО, пароли Beget,
  Госуслуги) в репозитории и отчётах.
- `git remote` должен оставаться без токена в URL.

## 10. Проверка результата (чек-лист после изменений)

1. `npm run typecheck` и `npm run build` — без ошибок.
2. Push в `main` → workflow `Deploy to GitHub Pages` зелёный.
3. `GET /repos/odryaba-cyber/kugushev-art/pages` → `cname=kugushev-art.ru`,
   `https_certificate.state=approved`, `https_enforced=true`.
4. `curl -I https://kugushev-art.ru/` → 200 (и `http://` → 301 на https).
   При закэшированном NXDOMAIN локально — проверять через
   `curl --resolve kugushev-art.ru:443:185.199.108.153 https://kugushev-art.ru/`.
5. Страница грузит `/assets/*.js`, `/assets/*.css`, `/artworks/...` (200).
6. При желании — Playwright headless: Chromium с флагами
   `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`
   (WebGL без GPU), при необходимости
   `--host-resolver-rules=MAP kugushev-art.ru 185.199.108.153`.
   Проверено: title «Кугушев — виртуальная галерея», 1 canvas, клик
   «ВОЙТИ В ГАЛЕРЕЮ» → 41 запрос `/artworks/...`, 0 ошибок, 0 неудачных
   запросов. Скриншоты проверок лежат в `.tmp/` (в git не идут).

## 11. Типовые задачи и как их решать

- **Поменять текст/добавить работу/поправить UI** — править исходники, сверять
  с `README.md`, тестировать локально и Playwright, коммит+push, дождаться
  workflow, проверить прод.
- **«Сайт не открывается»** — сначала DNS: Cloudflare DoH, `a.dns.ripn.net`,
  NS Beget; если DNS ок — curl apex/www, проверить Pages API (`cname`, cert,
  `https_enforced`), затем workflow. Не путать кэш DNS с поломкой хостинга.
- **«Перенеси на другой домен/репозиторий»** — раздел 7; помнить про `base`
  и про то, что домен одновременно только у одного Pages-сайта.
- **«Запусти локально/на другом ПК»** — раздел 2.
- **«Сделай другой хостинг»** — раздел 8 (Layero) или любой статический
  хостинг; сайту нужен только `dist/` (после `npm run build`), но помнить про
  `base` и `assetUrl`.

## 12. Общение с пользователем (контекст владельца)

- Пишет по-русски; ответы — по-русски, по делу, без лишних переспросов.
  Если шаг уже согласован — выполнять и отчитываться результатом.
- При упоминании файлов указывать полный путь (напр.
  `C:\Users\casha\Desktop\kugushev-art\AGENTS.md`).
- Не выдавать предположения за факт: проверять (DNS/curl/API/сборка) и честно
  говорить о блокерах и своих ошибках. Если не получается — так и сказать с
  причиной и вариантами.
- Ценит работающий результат и понятные инструкции «куда нажать» (скрины
  панелей Beget присылает прямо в чат).
- Лишние траты и платные услуги (хостинг Beget, Layero Pro, платные домены)
  без явной просьбы не предлагать как обязательные.
