# ToolHub — план

Внутрішній каталог інструментів для створення плеєблів, для команди 20–30 розробників.

## Прийняті рішення

| Питання | Рішення |
| --- | --- |
| Вхід | Google, лише акаунти @hitplay.games (OAuth-клієнт типу Internal + перевірка домену на сервері). Окремої реєстрації немає: профіль створюється при першому вході |
| Ролі | user · maintainer інструмента · owner інструмента · admin (поки один). Оновлювати може owner і ті, кому він видав права |
| БД, вхід, файли | Supabase Free: Postgres + RLS, Auth, Storage для пакетів |
| Каталог | SPA (React + Vite + TS) на Cloudflare Pages |
| Демо й онлайн-лаба | GitHub Pages окремого репозиторію `tool-hub-demos`. Інший домен, ніж у каталогу, тому код демо не має доступу до сесії |
| Формат інструмента | папка з `toolhub.json`; файли — дзеркало плеєбла; модулі на вибір; незмінні версії ([manifest.md](manifest.md)) |
| Доставка в плеєбл | копіювання файлів з трекінгом (`.toolhub.json`, тристороннє злиття), як у playable-kit; не npm |
| Інтеграція з Claude | `INTEGRATION.md` в кожному інструменті + автоматичне правило `.claude/rules/toolhub-<id>.md` + скіли `/toolhub`, `/toolhub-new` |
| Демо | робить автор у `demo/` інструмента на demo shell; туторіал [adding-a-tool.md](adding-a-tool.md), шаблон, скіл |
| Без грошей | без власного домену, без карти; Slack — пізніше |

## Що входить

- **Каталог:** пошук (повнотекстовий + нечіткий), фільтри (тип, етап, теги, сумісність), картки з
  cover і відео при наведенні, сторінка інструмента (демо, README, інтеграція, відгуки, версії,
  «використовується в»).
- **Додавання й оновлення:** `toolhub publish` (етап 4) і завантаження через веб; перевірки при публікації;
  статуси experimental / stable / deprecated / verified.
- **Набори:** чекбокси на картках → набір. Отримати можна командою (`toolhub add --pack <id>`),
  ZIP-архівом з папками й `.toolhub.json` або промптом для Claude Code. Залежності підтягуються автоматично.
- **VFX-лаба:** (1) лаба в проєкт із вибраними ефектами: `toolhub add vfx-lab=lab,firepit,sky`;
  (2) онлайн-лаба в ToolHub: налаштувати ефект і забрати його ізольовано з цими налаштуваннями
  як пресетом; (3) пресети, збережені на сервері.
- **Соціальне:** лайки; відгуки з оцінкою, прив'язані до версії, з відповіддю автора; відгуки на
  платформу; **дошка запитів** (голоси, коментарі, «беру», закриття публікацією інструмента).
- **Онбординг:** необов'язковий тур, кнопка «?», тултіпи, Help-сторінки, пояснення в порожніх станах.
- **Пізніше:** колекції та стартові набори, Slack-сповіщення.

## Етапи

| # | Етап | Стан |
| --- | --- | --- |
| 1 | Формат, CLI (локальний реєстр), шаблон із demo shell, туторіал, скіли, маніфести для vfx-lab, kit-editor, path-editor, cinematic | **зроблено, не перевірено на плеєблі** |
| 2 | Supabase: схема, RLS, Google Auth, Storage; CLI: `login`, `publish`, пакети з сервера, `--pack`, звіт про встановлення | **працює** |
| 3 | Каталог (`web/`): пошук, фільтри, картки, сторінка інструмента з вибором частин, ZIP, набори, лайки, відгуки, maintainers, Feedback, тултіпи; демо на GitHub Pages; `toolhub preview` | **працює**: https://toolhub-69n.pages.dev |
| 4 | Публікація через веб, права maintainer, передача власності, статуси, набори | |
| 5 | Онлайн-VFX-лаба: експорт ефекту з налаштуваннями, пресети | |
| 6 | Лайки, відгуки, відгуки на платформу (+ сторінка адміна), дошка запитів | **працює** |
| 7 | Онбординг: тур, тултіпи, Help | **працює** |
| 8 | Пілот на 1–2 плеєблах, міграція з `.kit.json`; щоденний зашифрований бекап (GitHub Actions) | бекап написаний, чекає секретів |

## Схема БД (етап 2)

```
profiles(id, email, name, avatar, role, onboarding jsonb)
tools(id, slug, name, summary, kind, tags[], owner_id, status, latest_version,
      search tsvector, likes_count, rating_avg, downloads_count)
tool_versions(id, tool_id, version, manifest jsonb, changelog, bundle_path, demo_url,
              preview jsonb, size_kb, published_by, created_at)          -- незмінні
tool_maintainers(tool_id, user_id, role, granted_by)
packs(id, short_id, created_by, specs jsonb, created_at)
vfx_presets(id, effect, name, config jsonb, author_id, public)
likes(tool_id, user_id)
reviews(id, tool_id, version_id, user_id, rating, body, author_reply)
requests(id, title, body, author_id, status, taken_by, tool_id)  + request_votes, request_comments
platform_feedback(id, user_id, type, body, status)
installs(tool_id, version, project, user_id, at)
```

## Ризики

- **Контракт інтеграції.** Інструменти мають бути незалежні від гри (лише `three`, вхідні дані
  параметрами, хост-інтерфейси). Без цього оновлення ламаються. Ціль — перевірити на пілоті.
- **Безкоштовний Supabase засинає через 7 днів простою і не робить бекапів.** Рішення: cron у GitHub Actions
  щодня робить `pg_dump` і заодно будить базу.
- **Безпека демо:** чужий JS у браузері. Тому демо лише на окремому домені й у sandbox-iframe.
- **Якість:** публікувати може кожен. Звідси статуси, verified від адміна і `toolhub check` при публікації.
- **Bus factor:** якщо автор іде, адмін передає власність.
- **Скрипти інструментів** (збірка демо) виконуються на машині того, хто пакує. Пакування чужого
  інструмента = запуск чужого коду.
