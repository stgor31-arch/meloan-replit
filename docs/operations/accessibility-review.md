# Meloan accessibility and mobile review

Дата проверки: 2026-07-17

Цель: базовый release gate для WCAG 2.2 AA, mobile PWA и ключевых финансовых сценариев.
Ограничение: автоматические проверки не заменяют ручной screen reader, contrast и physical-device review.

## Реализовано

- Базовые `Button` и `Input` имеют высоту не менее 44 px; icon button — 44×44 px.
- Интерактивные иконки закрытия, создания займа и рейтинга имеют доступные имена.
- Главные borrower/lender navigation blocks имеют `aria-label`.
- Шаги профиля, создания займа и приглашения обозначают текущий шаг текстом.
- Viewport не блокирует pinch zoom (`user-scalable=no` и `maximum-scale=1` отсутствуют).
- Financial summary оформлен как именованная область, статусы имеют текстовые подписи, а не только цвет.
- Safe back navigation имеет явный маршрут и доступное имя.
- PWA update предлагается пользователю и не перезагружает форму во время ввода автоматически.

## Browser regression coverage

Конфигурация Playwright запускает mobile Chrome с профилем Pixel 7. Сценарии проверяют:

- публичную главную: имена ссылок/кнопок, 44 px targets, разрешённый zoom;
- кредитора: профиль, расчёт, график, приглашение, выдачу и закрытие;
- заёмщика: четыре шага приглашения, подтверждение условий, получение денег и overview;
- обе утверждённые стратегии увеличенного платежа: сокращение срока и сокращение платежа;
- один stateful browser workflow: login → profile → quote → invitation → acceptance → disbursement → receipt → normal/reduce-term/reduce-payment → closure;
- offline/update policy service worker.

Команда:

```bash
npm run test:e2e
```

## Ручной mobile gate перед production

Следующие пункты не считаются проверенными только по Chromium emulation.

### iPhone Safari, актуальная iOS

- portrait 320, 375 и 430 CSS px;
- pinch zoom до 200%, без потери контента и действий;
- safe-area сверху и снизу в browser и standalone mode;
- клавиатура не закрывает активное поле и главное действие;
- back swipe возвращает на безопасный экран, не теряя введённые данные без предупреждения;
- установка на Home Screen, запуск standalone, manifest/icon/theme color;
- offline public shell и понятное сообщение для недоступных API-данных;
- появление update prompt и сохранение незавершённой формы.

### Android Chrome

- Pixel-class viewport и устройство с увеличенным системным шрифтом;
- keyboard resize, autofill, numeric keyboard для денежных и кодовых полей;
- install prompt/standalone launch;
- offline reload, восстановление сети и повтор запроса без дублирования операции;
- системная кнопка Back и browser history.

### Screen reader и клавиатура

- VoiceOver на iOS и TalkBack на Android: доступное имя, роль, состояние и порядок фокуса;
- внешний keyboard: Tab/Shift+Tab, Enter/Space, видимый focus indicator;
- dialogs/sheets: фокус входит внутрь, закрытие названо, после закрытия возвращается к trigger;
- toast/error не является единственным местом критически важной информации;
- русский текст чисел, процентов, валюты и дат читается однозначно.

### Visual review

- contrast обычного текста не ниже 4.5:1, крупного — 3:1;
- focus indicator и границы controls различимы на белом, зелёном, синем и amber backgrounds;
- статус не передаётся одним цветом;
- при 200% zoom нет горизонтального скролла для основного контента;
- длинные ФИО, суммы, ошибки и названия документов не обрезают действие.

## Release stop conditions

Релиз блокируется, если:

- обязательное действие недоступно с keyboard или screen reader;
- touch target ключевого действия меньше 44×44 px;
- zoom запрещён или приводит к потере поля/кнопки;
- keyboard закрывает подтверждение финансовой операции;
- standalone/offline обновление теряет введённые условия;
- contrast критичного текста/ошибки не соответствует AA;
- iOS Safari или Android Chrome не позволяют завершить invite, receipt или payment-confirmation flow.
