# `toolhub.json` — маніфест інструмента

Лежить у корені інструмента, поруч з його кодом. Описує, що це за інструмент і які файли куди
потрапляють у плеєбл. JSON-схема для підказок в редакторі: `schema/toolhub.schema.json`.

## Мінімум (інструмент із шаблону)

```json
{
    "id": "pulse-ring",
    "name": "Pulse Ring",
    "version": "0.1.0",
    "summary": "Кільце-пульс під об'єктом: підсвітка цілі, точки взаємодії",
    "kind": "runtime",
    "tags": ["vfx", "highlight"],
    "compat": { "three": ">=0.184" },
    "next": ["Створи після завантаження сцени, додай object3d під ціль, update(dt) — з ігрового циклу"]
}
```

Решту заповнюють конвенції:

| Що | За замовчуванням |
| --- | --- |
| файли | `files/` — дзеркало кореня плеєбла: `files/src/tools/x/a.ts` → `src/tools/x/a.ts` |
| документація | `README.md`, `INTEGRATION.md` (обов'язково), `CHANGELOG.md` |
| демо | `demo/` з `index.html`; збирається `npx vite build --base ./` → `demo/dist` |
| превʼю | `demo/preview/cover.webp` (або `.png`) і `demo/preview/loop.webm` |

## Поля

| Поле | Обов'язкове | Що |
| --- | --- | --- |
| `id` | так | `a-z 0-9 -`, унікальний у хабі, не змінюється |
| `name` | так | назва в каталозі |
| `version` | так | semver. Запакована версія незмінна: виправлення = нова версія |
| `summary` | так | один рядок на картці, ≤ 240 символів |
| `kind` | так | `runtime` (у бандлі гри) · `editor` (лише dev) · `build` (скрипти збірки) · `skill` (лише Claude) · `mixed` |
| `tags`, `compat` | — | пошук і сумісність (`three`, `playable_template`) |
| `requires` | — | інші інструменти, без яких цей не працює: `["path-editor", "vfx-lab=core"]` |
| `suggests` | — | що добре йде разом (лише підказка після встановлення) |
| `docs` | — | `{ readme, integration, changelog, extra: [] }` — шляхи від маніфесту |
| `demo` | — | `{ dir, build, out, env }` — якщо демо не за конвенцією |
| `preview` | — | папка з `cover.*` і `loop.*` |
| `files` | — | `[{ from, to, exclude? }]` — завжди ставиться |
| `scaffold` | — | `[{ from, to }]` — копіюється один раз і далі належить плеєблу (конфіги гри) |
| `modules` | — | частини на вибір, див. нижче |
| `shortFamily` | — | `"effect"`: тоді `firepit` у команді означає модуль `effect/firepit` |
| `next` | — | кроки інтеграції: друкуються після `add` і потрапляють у правило для Claude |
| `push` | — | рядок = інструмент не приймає `toolhub push`, з поясненням (згенеровані файли) |

`from` — шлях від маніфесту, може виходити за папку (`../vfx/adapters/x`): `pack` збирає все в
пакет, тож пакет самодостатній. `to` — шлях у плеєблі, `""` = корінь.

## Модулі

Для інструментів, з яких беруть частину: лаба з 24 ефектами, набір UI-компонентів.

```json
"modules": {
    "core":           { "summary": "…", "files": [{ "from": "src/vfx/core", "to": "src/vfx/core" }] },
    "effect/firepit": { "summary": "…", "default": true, "requires": ["core"], "files": […] },
    "adapter/firepit":{ "summary": "…", "requires": ["effect/firepit", "tool:kit-editor"], "files": […] },
    "lab/firepit":    { "summary": "…", "requires": ["lab"], "auto": ["lab", "effect/firepit"], "files": […] }
}
```

| Поле модуля | Що |
| --- | --- |
| `summary`, `group` | опис і заголовок групи в `toolhub info` та на сторінці інструмента |
| `default` | ставиться, коли модулі не вказано (`toolhub add vfx-lab`) |
| `requires` | модулі цього ж інструмента; `tool:<spec>` — інший інструмент |
| `auto` | ставиться сам, щойно в проєкті є всі перелічені модулі — у будь-якому порядку |
| `files`, `scaffold` | як на верхньому рівні |

Один файл може належати лише одному модулю: `check` це перевіряє.

## Вибір у командах

```
toolhub add vfx-lab                       # модулі з default
toolhub add vfx-lab=firepit,sky           # тільки ці (+ core, який вони вимагають)
toolhub add vfx-lab=lab,firepit,sky       # лаба з цими ефектами (lab/* прийдуть самі)
toolhub add vfx-lab=adapter/firepit       # + адаптер для едітора (підтягне kit-editor і path-editor)
toolhub add cinematic vfx-lab=bullettrail # кілька інструментів за раз
```

## Пакет

`toolhub pack` пише в реєстр (поки — `~/.toolhub/registry/<id>/<version>/`, етап 2 — сервер):

```
toolhub.json   розгорнутий маніфест: для кожного модуля — список шляхів у плеєблі
files/         усі файли, розкладені як у плеєблі
scaffold/      файли, що копіюються один раз
docs/          README, INTEGRATION, CHANGELOG, extra
preview/       cover, loop
demo/          зібране демо (pack --demo)
```

## У плеєблі після `add`

| Шлях | Що |
| --- | --- |
| файли інструмента | за `to` з маніфесту |
| `.toolhub.json` | версії, модулі, хеш кожного файлу на момент копіювання |
| `.toolhub/docs/<id>/` | документація встановленої версії |
| `.claude/rules/toolhub-<id>.md` | коротке правило, яке Claude Code читає завжди: що встановлено, де документація, кроки інтеграції |
