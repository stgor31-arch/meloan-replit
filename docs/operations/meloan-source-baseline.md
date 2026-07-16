# Meloan source baseline

Дата проверки: 2026-07-16  
Режим проверки: read-only

## Локальный checkout

- Основной checkout: `/Users/stanislavgorodilov/Documents/New project/meloan-replit`
- Изолированный worktree: `/Users/stanislavgorodilov/Documents/New project/meloan-replit/.worktrees/meloan-full-upgrade`
- Ветка разработки: `codex/meloan-full-upgrade`
- Базовый production commit: `04555093fcd23e4385d98606b51cdcff72ee81a4`
- Первый commit ветки с исправлением baseline: `1596c06fa1334af04312b32a21906c7ddf03f223`

## GitHub

- Remote: `https://github.com/stgor31-arch/meloan-replit.git`
- Ветка: `origin/main`
- Commit: `04555093fcd23e4385d98606b51cdcff72ee81a4`
- На момент проверки GitHub, VPS и исходный production baseline совпадают.

## VPS

- Hostname: `240658.deep.host`
- IP: `195.133.26.10`
- Пользователь администрирования: `root`
- Приложение: `/var/www/meloan`
- Service: `/etc/systemd/system/meloan.service`
- Working directory: `/var/www/meloan`
- Environment file: `/var/www/meloan/.env.production`
- Runtime user/group: `www-data:www-data`
- Start command: `/usr/bin/npm start`
- Node entrypoint: `dist/index.cjs`
- Local application port: `5000`
- Nginx proxy: `https://meloan.ru` → `http://127.0.0.1:5000`

Состояние VPS Git:

- Branch: `main`
- HEAD: `04555093fcd23e4385d98606b51cdcff72ee81a4`
- Remote: `https://github.com/stgor31-arch/meloan-replit.git`
- Tracked tree совпадает с `origin/main`.
- `.env.production` намеренно не отслеживается Git.

## Production build

- JavaScript: `dist/public/assets/index-16eFq8l1.js`
- JavaScript SHA-256: `feaf1ddf040c9a753cf4417eeea8c30451c125cc653caef173cc9432c2a7b562`
- CSS: `dist/public/assets/index-DJxfDbjr.css`
- CSS SHA-256: `d59e8c257d9c31bca5e58c1ee095a3703aab1020ed30133f160805e05720fb4b`
- Production HTML last-modified: `2026-07-10 08:06:34 GMT`

## Runtime status

- `meloan.service`: active/running.
- `https://meloan.ru/`: HTTP 200.
- `https://fullfridge.ru/`: HTTP 200.
- Meloan и FullFridge используют отдельные deploy-пути и не должны изменяться одним deploy-действием.

## Найденный security-риск

Текущий middleware в `server/index.ts` добавляет полный JSON API response в application log. В journald уже попадают поля пользовательского профиля. До широкого UX-релиза необходимо:

1. Перестать логировать response body.
2. Логировать только request id, method, route, status и duration.
3. Проверить и ограничить срок хранения старых журналов.
4. Не выводить passport, address, phone, email, OAuth ids, tokens и document content.

Production в ходе baseline-аудита не изменялся.
