# AGENTS.md — шпаргалка для агента

Виртуальная 3D-галерея Ярослава Кугушева «Тихая сила цвета»: статическое SPA на
Vite + React 19 + three.js, 41 работа, три зала. Подробное описание, управление
и скриншоты — в `README.md`.

## Запуск на другой машине

Нужны Node.js 20.19+ (лучше 22.12+ или 24; проверялось на 24.13) и npm.
Браузер с WebGL 2 для просмотра.

```powershell
git clone https://github.com/odryaba-cyber/kugushev-art.git
cd kugushev-art
npm ci
npm run dev        # http://127.0.0.1:5173/
```

| Команда | Что делает |
|---|---|
| `npm run dev` | dev-сервер Vite на `127.0.0.1:5173` |
| `npm run build` | `tsc -b` + `vite build` через `scripts/build.mjs` → `dist/` |
| `npm run preview` | предпросмотр готовой сборки на `127.0.0.1:4173` |
| `npm run typecheck` | только проверка типов |

- `scripts/build.mjs` задаёт `TEMP`/`TMP`/`TMPDIR` = локальная `.tmp/` (обход
  ошибки esbuild на Windows: «Access is denied» при удалении временного файла).
  Скрипт кроссплатформенный, трогать не нужно.
- Хост `127.0.0.1` зашит в `vite.config.ts`; чтобы открыть с другой машины в
  сети, запускать `npx vite --host 0.0.0.0` (или так же для `vite preview`).
- `dist/`, `node_modules/`, `.tmp/`, `*.tsbuildinfo`, `.layero/` — в `.gitignore`,
  в репозиторий не попадают. `dist/` — 35 МБ, почти всё это `public/artworks/`.

## Структура

- `index.html`, `src/main.tsx`, `src/App.tsx` — точка входа и экраны.
- `src/engine/GalleryEngine.ts` — Three.js: сцена, ввод, коллизии, свет, фокус.
- `src/engine/layout.ts` — координаты залов и размещение 41 работы.
- `src/engine/textures.ts` — процедурные текстуры (дерево, бетон, небо, таблички).
- `src/ui/` — оверлей: интро, HUD, список работ, лайтбокс, пауза, справка.
- `src/audio/AmbientAudio.ts` — процедурный звук (Web Audio API).
- `src/data/artworks.json` — метаданные работ и абсолютные пути `/artworks/...`.
- `public/artworks/<id>.jpg`, `thumbs/`, `tex/` — картинки (полные, превью,
  текстуры для стен).
- `docs/screenshots/` — скриншоты для README.

Чтобы добавить/заменить работу: положить 3 картинки в `public/artworks/**`,
добавить запись в `src/data/artworks.json` и размещение в `src/engine/layout.ts`
(подробнее — в `README.md`).

## Важно про пути и base

- `vite.config.ts`: `base: process.env.VITE_BASE_PATH || '/'`.
- `src/data/artworks.ts` экспортирует `assetUrl(path)` — добавляет
  `import.meta.env.BASE_URL` к абсолютным путям из `artworks.json`.
  `GalleryEngine.ts` через `assetUrl` грузит `tex/<id>.jpg`.
- Если добавляете новый абсолютный путь к файлу из `public/`, обязательно
  пропускайте его через `assetUrl`, иначе сайт сломается при публикации в
  подпапке (например, на `github.io/<repo>/`).
- Vite сам подставляет `base` в `index.html` (favicon, js, css).

## Публикация (GitHub Pages)

- Репозиторий: https://github.com/odryaba-cyber/kugushev-art (ветка `main`).
- Настройка Pages: source = **GitHub Actions**; сайт сейчас
  **https://odryaba-cyber.github.io/kugushev-art/** (из подпапки).
- Workflow `.github/workflows/deploy.yml`: на push в `main` (и вручную
  `workflow_dispatch`) → `npm ci` (Node 22) → `npm run build` с
  `VITE_BASE_PATH=/${{ github.event.repository.name }}/` → upload-pages-artifact
  → deploy-pages. Отдельная сборка на машине не нужна: платформа собирает сама.
- Обновить сайт = закоммитить и запушить в `main`, дождаться зелёного run
  (`gh run list`, `gh run watch` или `GET /repos/odryaba-cyber/kugushev-art/actions/runs`).
- Для пуша нужен GitHub-доступ с правом Contents: write (и Workflows: write,
  если правите файлы в `.github/workflows/`). Токены **не хранить** в репозитории
  и в remote URL; брать из окружения пользователя (`gh auth login`, `GH_TOKEN`).
  Токены, засвеченные ранее в переписке, могли быть отозваны.

## Свой домен kugushev-art.ru — статус и как переключить

Состояние на 27.12.2026, 20:20 МСК:

- Домен `kugushev-art.ru` куплен на **Beget** (в личном аккаунте пользователя),
  оплачен до 27.12.2027, NS Beget (`ns1.beget.com`, `ns2.beget.com` и др.).
- В DNS Beget настроено:
  - A `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`,
    `185.199.111.153` (A-запись Beget удалена);
  - CNAME `www` → `odryaba-cyber.github.io`;
  - MX/SRV/TXT Beget не трогали.
- **Но домен ещё не делегирован в зоне `.ru`**: WHOIS пишет
  `REGISTERED, DELEGATED, UNVERIFIED`, однако авторитетный сервер зоны
  `a.dns.ripn.net` (193.232.128.6) и публичные резолверы отвечают NXDOMAIN.
  Проверка: `nslookup -type=NS kugushev-art.ru a.dns.ripn.net` (для сравнения
  `beget.ru` / `yandex.ru` отдают нормально). Поддержка Beget: ждать
  обновления DNS до 24–48 часов. Это не ошибка GitHub.
- На время ожидания привязка кастомного домена в GitHub Pages **снята**, а
  `VITE_BASE_PATH` возвращён на `/kugushev-art/`, чтобы галерея была доступна
  по `https://odryaba-cyber.github.io/kugushev-art/`. Custom domain в Pages
  сейчас пуст.
- `UNVERIFIED` в WHOIS — нормальный статус нового домена. Для продления и
  операций Beget требует привязать Госуслуги: «Домены» → «Администраторы» →
  «Привязать Госуслуги». На открытие сайта не влияет.

Когда домен начнёт резолвиться (A-запрос к `a.dns.ripn.net` или DoH отдаёт
`185.199.10x.153`):

1. В `.github/workflows/deploy.yml` убрать env `VITE_BASE_PATH` у шага
   `npm run build` (тогда `base` = `'/'`), закоммитить и запушить в `main`.
2. В GitHub Pages прописать Custom domain: `Settings → Pages → Custom domain`
   → `kugushev-art.ru`, либо API:
   `PUT /repos/odryaba-cyber/kugushev-art/pages` с
   `{"cname":"kugushev-art.ru"}`.
3. Дождаться успешного workflow (сборка с `base: '/'`).
4. Дождаться сертификата: `GET /repos/odryaba-cyber/kugushev-art/pages` →
   `https_certificate.state` = `approved`/`issued`; затем включить HTTPS:
   `PUT .../pages` с `{"cname":"kugushev-art.ru","https_enforced":true}`
   (или галочка Enforce HTTPS в настройках).
5. Проверить `https://kugushev-art.ru/` и `https://www.kugushev-art.ru/` —
   код 200, грузятся js/css/картинки (`/artworks/...`), нет ошибок в консоли.

Если домен так и не делегируется — писать в поддержку Beget
(https://cp.beget.com/support) с фактами: домен зарегистрирован
27.12.2026 16:09 UTC, WHOIS DELEGATED, NS Beget, но `a.dns.ripn.net` отвечает
NXDOMAIN.

## Альтернативный хостинг — Layero

Использовался только для проверки, сейчас не задействован. Токен Layero
(`LAYERO_TOKEN`, аккаунт `dryaba`, права `read,deploy`) выдаётся пользователем
отдельно, в репозитории его нет. Деплой из папки проекта:

```powershell
$env:LAYERO_TOKEN = "<токен>"
npx layero@latest deploy --name "Кугушев — галерея" --address kugushev-art --json
```

Сайт статический, `base: '/'` подходит. Свой домен на Layero доступен только
на Pro (990 ₽/мес); на Free адрес вида `kugushev-art.layero.app`. После деплоя
CLI пишет `.layero/project.json` (в `.gitignore`). GitHub-репозиторий при этом
не нужен, но и Layero-проект сейчас не создан.

## Полезные факты

- Глобальный конфиг git на рабочей машине — пользователь `dryaba`; для репо
  выставлены локальные `user.name=odryaba-cyber`,
  `user.email=341886572+odryaba-cyber@users.noreply.github.com`.
- Картинки — авторские работы Ярослава Кугушева с его страницы VK; галерея
  сделана по референсам заказчика. Не менять тексты/атрибуцию без просьбы.
- Проверка UI: `npx playwright` или skill `playwright`; headless Chromium нужно
  запускать с `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`,
  чтобы WebGL работал без GPU.
- `docs/screenshots/` и `README.md` — часть проекта, не удалять.
