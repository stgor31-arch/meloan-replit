# Meloan Legal Documents Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Переписать восемь публичных юридических документов Meloan как единый согласованный комплект для сервиса сопровождения частных займов между физическими лицами.

**Architecture:** Четыре основных документа определяют договорную модель, обработку персональных данных, отдельное согласие и электронное взаимодействие. Четыре вспомогательных документа конкретизируют хранение, браузерные технологии, поддержку и роль сервиса. Все тексты используют единые термины, версии, маршруты и один набор реквизитных полей.

**Tech Stack:** Markdown, React/Vite raw Markdown rendering, ripgrep, Git diff checks.

## Global Constraints

- Сохранить существующие пути и маршруты `/legal/...`.
- Meloan не является стороной займа и не принимает деньги.
- Не описывать платные тарифы как действующие.
- Не выдумывать реквизиты, подрядчиков, место базы или организационные сроки.
- Использовать единые поля `[ЗАПОЛНИТЬ: ...]`; они блокируют публикацию.
- Согласие на персональные данные оформлять отдельно.
- Простую электронную подпись не называть усиленной или квалифицированной.
- Не изменять несвязанные untracked-файлы `client/src/pages/master/profile 2.tsx` и `client/src/pages/welcome 2.tsx`.

---

### Task 1: Договорная основа и роль сервиса

**Files:**
- Modify: `client/src/content/legal/terms.md`
- Modify: `client/src/content/legal/service-role.md`

**Interfaces:**
- Consumes: продуктовую модель из согласованной спецификации.
- Produces: определения «Сервис», «Оператор», «Кредитор», «Заёмщик», «Пользователь», «Займ», «Приглашение».

- [ ] **Step 1: Переписать `terms.md`**

Включить статус, версию, реквизитные поля, термины, предмет, возраст и дееспособность, аккаунт, создание и подтверждение займа, расчёты, передачу денег, платежные записи, данные, электронное взаимодействие, запреты, интеллектуальные права, доступность, ответственность, блокировку, изменения, уведомления, право, споры и контакты. Использовать:

```markdown
- Правообладатель и оператор: [ЗАПОЛНИТЬ: полное наименование/ФИО]
- Регистрационные данные: [ЗАПОЛНИТЬ: статус, ОГРН/ОГРНИП, ИНН]
- Адрес: [ЗАПОЛНИТЬ: адрес]
- Юридически значимый email: [ЗАПОЛНИТЬ: email]
```

- [ ] **Step 2: Переписать `service-role.md`**

Кратко описать функции и границы Meloan, различие записи сервиса и банковского документа, обязанности сторон и ссылки на `/legal/terms`, `/legal/privacy`, `/legal/support-policy`. Документ не требует самостоятельного принятия.

- [ ] **Step 3: Проверить тексты**

Run: `git diff --check -- client/src/content/legal/terms.md client/src/content/legal/service-role.md`

Expected: exit 0, no output.

- [ ] **Step 4: Commit**

```bash
git add client/src/content/legal/terms.md client/src/content/legal/service-role.md
git commit -m "docs: rewrite Meloan service terms"
```

---

### Task 2: Персональные данные и отдельное согласие

**Files:**
- Modify: `client/src/content/legal/privacy.md`
- Modify: `client/src/content/legal/personal-data-consent.md`

**Interfaces:**
- Consumes: определения Task 1 и категории данных из `shared/schema.ts`, `shared/models/auth.ts`, OAuth, Telegram, push и invitation flows.
- Produces: публичную матрицу обработки и отдельный шаблон согласия по роли.

- [ ] **Step 1: Переписать `privacy.md`**

Для целей регистрации, профиля кредитора, приглашения заёмщика, сопровождения займа, безопасности, уведомлений, поддержки и локальных черновиков указать субъектов, данные, основания, операции, получателей и критерии срока. Раскрыть получение данных заёмщика от кредитора, OAuth, Telegram, push, сессии, Local Storage, хостинг, резервы, локализацию, трансграничную передачу, права и инциденты. Неизвестное обозначить точными полями для заполнения.

- [ ] **Step 2: Переписать `personal-data-consent.md`**

Создать самостоятельное согласие с отдельными блоками кредитора и заёмщика: оператор, цели, конкретные данные, автоматизированные и неавтоматизированные операции, получатели, срок и отзыв. Прямо потребовать отдельного действия принятия.

- [ ] **Step 3: Проверить обязательные элементы**

Run:

```bash
for term in "Оператор" "цели обработки" "перечень персональных данных" "автоматизирован" "срок действия" "отозвать" "отдельн"; do rg -qi "$term" client/src/content/legal/personal-data-consent.md || exit 1; done
git diff --check -- client/src/content/legal/privacy.md client/src/content/legal/personal-data-consent.md
```

Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add client/src/content/legal/privacy.md client/src/content/legal/personal-data-consent.md
git commit -m "docs: rewrite Meloan personal data documents"
```

---

### Task 3: Электронное взаимодействие и хранение

**Files:**
- Modify: `client/src/content/legal/electronic-interaction.md`
- Modify: `client/src/content/legal/data-retention.md`

**Interfaces:**
- Consumes: определения Task 1 и категории Task 2.
- Produces: правила простой электронной подписи и график хранения.

- [ ] **Step 1: Переписать `electronic-interaction.md`**

Определить идентификаторы и ключи простой электронной подписи, защищённое приглашение и дополнительную проверку, секретность, подписываемые действия, серверное время, версию и хеш, получение сообщения, отзыв доступа и оспаривание. Указать, что усиленная и квалифицированная подписи не применяются.

- [ ] **Step 2: Переписать `data-retention.md`**

Создать таблицу для аккаунта/OAuth, сессии, локального и серверного черновика, приглашения, подтверждённых документов, согласий и аудита, поддержки, push, удаления и резервов. Известные сроки: серверная сессия — до 7 дней; локальный черновик — до 7 дней; приглашение — до `expiresAt`. Организационные сроки оформить как блокирующие поля.

- [ ] **Step 3: Проверить известные сроки и подпись**

Run:

```bash
rg -n "7 дней|истечени.*Приглаш|резервн" client/src/content/legal/data-retention.md
rg -n "прост(ая|ой) электронн|усиленн|квалифицирован|оспар" client/src/content/legal/electronic-interaction.md
git diff --check -- client/src/content/legal/electronic-interaction.md client/src/content/legal/data-retention.md
```

Expected: сроки и ограничения присутствуют; diff check exits 0.

- [ ] **Step 4: Commit**

```bash
git add client/src/content/legal/electronic-interaction.md client/src/content/legal/data-retention.md
git commit -m "docs: define electronic interaction and retention"
```

---

### Task 4: Cookies и поддержка

**Files:**
- Modify: `client/src/content/legal/cookies.md`
- Modify: `client/src/content/legal/support-policy.md`

**Interfaces:**
- Consumes: сроки Task 3 и права Task 2.
- Produces: таблицу браузерных технологий и порядок обращений.

- [ ] **Step 1: Переписать `cookies.md`**

Описать серверную session cookie; `meloan-storage-v9`; `meloan:create-loan-draft:v1:*`; `meloan-shell-v1`; push endpoint и ключи; неактивную необязательную аналитику. Указать данные, назначение, срок и управление. Прямо назвать имя и контакт заёмщика в локальном черновике.

- [ ] **Step 2: Переписать `support-policy.md`**

Добавить поля официального канала, email, часов и сроков ответа; правила безопасного обращения, проверку личности, запросы субъектов данных, инциденты и эскалацию. Telegram оставить дополнительным каналом.

- [ ] **Step 3: Сверить идентификаторы с кодом**

Run:

```bash
rg -n "meloan-storage-v9|meloan:create-loan-draft:v1|meloan-shell-v1|SameSite|7 дней|push" client/src/content/legal/cookies.md
git diff --check -- client/src/content/legal/cookies.md client/src/content/legal/support-policy.md
```

Expected: все фактические идентификаторы присутствуют; diff check exits 0.

- [ ] **Step 4: Commit**

```bash
git add client/src/content/legal/cookies.md client/src/content/legal/support-policy.md
git commit -m "docs: rewrite cookies and support policies"
```

---

### Task 5: Комплексная проверка

**Files:**
- Verify: `client/src/content/legal/*.md`
- Verify: `client/src/pages/legal/*.tsx`
- Verify: `client/src/App.tsx`

**Interfaces:**
- Consumes: все восемь документов.
- Produces: проверенный комплект и блокирующий публикацию список.

- [ ] **Step 1: Проверить файлы, версии и маршруты**

```bash
find client/src/content/legal -maxdepth 1 -name '*.md' -print | sort
for file in client/src/content/legal/*.md; do rg -q "Версия" "$file" || exit 1; done
rg -n 'path="/legal/' client/src/App.tsx
```

Expected: восемь файлов, версия в каждом, маршруты существуют.

- [ ] **Step 2: Проверить реквизитные поля и абсолютные формулировки**

```bash
rg -n "\[ЗАПОЛНИТЬ:" client/src/content/legal/*.md
rg -n "не нес[её]т никакой ответственности|гарантирует абсолютную|полностью защищ|любое действие автоматически|безусловно является" client/src/content/legal/*.md
```

Expected: первый вывод формирует блокирующий список; второй не выводит совпадений.

- [ ] **Step 3: Проверить TypeScript и production build**

Run:

```bash
npm run check
npm run build
```

Expected: both commands exit 0.

- [ ] **Step 4: Проверить итоговый diff и статус**

Run:

```bash
git diff --check HEAD~4..HEAD
git status --short
```

Expected: diff check exits 0; status содержит только заранее существовавшие несвязанные untracked-файлы, если они всё ещё присутствуют.

- [ ] **Step 5: Подготовить итоговый блокирующий список**

Перечислить все уникальные `[ЗАПОЛНИТЬ: ...]`. Отдельно указать необходимость раздельного UI-согласия, маскирования паспорта по приглашению, проверки уведомления Роскомнадзора и финальной проверки практикующим юристом.
