/**
 * English / Ukrainian. Keys are the English text; t() looks them up in UK (or EN for plurals) and
 * falls back to the key. "auto" = the first of the browser's languages that we have, else English.
 * A plural entry is [one, few, many] in UK and [one, other] in EN, picked by vars.n.
 */
import { store, useStore } from "./observable";

export type Lang = "en" | "uk";
export type LangPref = "auto" | Lang;
const pref = store<LangPref>("auto", "toolhub.lang");

function browserLang(): Lang {
    for (const l of navigator.languages?.length ? navigator.languages : [navigator.language]) {
        const code = l.toLowerCase().slice(0, 2);
        if (code === "uk" || code === "en") return code;
    }
    return "en";
}

export const lang = (): Lang => { const p = pref.get(); return p === "auto" ? browserLang() : p; };
const syncHtml = () => { document.documentElement.lang = lang(); };
syncHtml();
pref.subscribe(syncHtml);
addEventListener("languagechange", () => pref.set(pref.get())); // "auto" follows a browser change

export const setLangPref = (p: LangPref) => pref.set(p);
export const useLangPref = () => useStore(pref);
/** Subscribe a component (App) to language changes. */
export const useLang = () => { useStore(pref); return lang(); };

type Entry = string | string[];

function ukForm(n: number) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (b === 1 && a !== 11) return 0;
    if (b >= 2 && b <= 4 && (a < 12 || a > 14)) return 1;
    return 2;
}

export function t(key: string, vars?: Record<string, string | number>): string {
    const uk = lang() === "uk";
    let s: Entry = (uk ? UK[key] : EN[key]) ?? key;
    if (Array.isArray(s)) {
        const n = Number(vars?.n ?? 0);
        s = uk ? s[ukForm(n)] : s[n === 1 ? 0 : 1];
    }
    return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

const EN: Record<string, Entry> = {
    "{n} reviews": ["{n} review", "{n} reviews"],
    "{n} votes": ["{n} vote", "{n} votes"],
    "ZIP with {n} tools: {list}": ["ZIP with {n} tool: {list}", "ZIP with {n} tools: {list}"],
    "Get {n} tools": ["Get {n} tool", "Get {n} tools"],
    "A set of {n} tools": ["A set of {n} tool", "A set of {n} tools"],
};

const UK: Record<string, Entry> = {
    // Common
    "Loading…": "Завантаження…",
    "Cancel": "Скасувати",
    "Copied": "Скопійовано",
    "just now": "щойно",
    "Nothing here.": "Тут нічого немає.",
    "All": "Усі",
    "None": "Жодного",
    "Done": "Готово",
    "Add": "Додати",
    "Remove": "Прибрати",
    "Download .zip": "Завантажити .zip",
    "Version": "Версія",
    "latest": "остання",

    // Top bar, menu, settings
    "Catalog": "Каталог",
    "Requests": "Запити",
    "My tools": "Мої інструменти",
    "Search tools, effects, tags…": "Пошук інструментів, ефектів, тегів…",
    "How ToolHub works": "Як працює ToolHub",
    "Every tool is a folder of files copied into the playable, tracked so updates keep your local fixes. Pick a tool, choose its parts, copy the command — or select several tools for one command or a ZIP. Claude Code reads each tool's integration guide by itself after install.":
        "Кожен інструмент — це папка файлів, що копіюється в плеєбл і відстежується, тож оновлення не затирають твоїх локальних правок. Вибери інструмент і його частини, скопіюй команду — або познач кілька інструментів, щоб узяти їх однією командою чи одним ZIP. Після встановлення Claude Code сам прочитає гайд з інтеграції кожного.",
    "Help": "Довідка",
    "Take the tour": "Пройти тур",
    "Add a tool": "Додати інструмент",
    "Publish tool": "Опублікувати",
    "admin": "адмін",
    "Feedback": "Фідбек",
    "{n} new": ["{n} нове", "{n} нові", "{n} нових"],
    "Language": "Мова",
    "Theme": "Тема",
    "Auto": "Авто",
    "Light": "Світла",
    "Dark": "Темна",
    "Sign out": "Вийти",

    // Feedback
    "Something broken or missing in ToolHub itself? Tell the admin.": "Щось зламалось або бракує в самому ToolHub? Напиши адміну.",
    "Feedback on ToolHub": "Фідбек про ToolHub",
    "About a specific tool? Leave a review on its page instead — its author will see it.": "Про конкретний інструмент? Краще залиш відгук на його сторінці — його побачить автор.",
    "Idea": "Ідея",
    "Bug": "Баг",
    "Other": "Інше",
    "What happened, or what would help?": "Що сталося або що допомогло б?",
    "Send": "Надіслати",
    "Sending…": "Надсилаю…",
    "Thanks! Your feedback reached the ToolHub admin.": "Дякуємо! Твій фідбек отримав адмін ToolHub.",
    "Could not send: {error}": "Не вдалося надіслати: {error}",

    // Login
    "The team's tools for building playables: effects, editors, cinematics, scripts — with demos and guides Claude Code can follow.":
        "Інструменти команди для створення плеєблів: ефекти, редактори, сінематики, скрипти — з демо й гайдами, за якими працює Claude Code.",
    "Sign in with Google": "Увійти через Google",
    "Only @{domain} accounts.": "Лише акаунти @{domain}.",

    // Kinds and statuses
    "Runtime": "Рантайм",
    "Editor": "Редактор",
    "Build": "Збірка",
    "Claude skill": "Скіл Claude",
    "Mixed": "Змішаний",
    "Runtime — ships inside the playable's build.": "Рантайм — потрапляє у збірку плеєбла.",
    "Editor — dev-only, stripped from the build.": "Редактор — лише для розробки, у збірку не потрапляє.",
    "Build — scripts for building and checking a playable.": "Збірка — скрипти для збирання й перевірки плеєбла.",
    "Claude skill — instructions for Claude Code only, no game code.": "Скіл Claude — інструкції лише для Claude Code, без коду гри.",
    "Mixed — a runtime part that ships plus dev-only tools.": "Змішаний — рантайм-частина у збірці плюс інструменти лише для розробки.",
    "Verified": "Перевірено",
    "Experimental": "Експериментальний",
    "Stable": "Стабільний",
    "Deprecated": "Застарілий",
    "Verified — checked by an admin: works, documented, has a demo.": "Перевірено — адмін перевірив: працює, задокументований, має демо.",
    "Experimental — works for its author; expect rough edges and breaking changes.": "Експериментальний — працює в автора; можливі шорсткості й несумісні зміни.",
    "Deprecated — kept for old playables; do not start new work with it.": "Застарілий — лишається для старих плеєблів; нову роботу з ним не починай.",
    "Stable — used in real playables; breaking changes go through a major version.": "Стабільний — використовується в реальних плеєблах; несумісні зміни лише з мажорною версією.",
    "What the default install adds to the playable's build (shipped src/ files, before minification).": "Скільки стандартне встановлення додає до збірки плеєбла (файли src/, що потрапляють у збірку, до мініфікації).",

    // Catalog and cards
    "— tools you own. Maintainer rights are on each tool's page.": "— інструменти, якими ти володієш. Права мейнтейнерів — на сторінці кожного.",
    "Where the tool lives: in the game's build, only in development, in build scripts, or only for Claude Code.": "Де живе інструмент: у збірці гри, лише в розробці, у скриптах збірки чи лише для Claude Code.",
    "Type: all": "Тип: усі",
    "Tags: all": "Теги: усі",
    "Status: not deprecated": "Статус: не застарілі",
    "Everything": "Усе",
    "Sort: Popular": "Сортування: популярні",
    "Sort: New": "Сортування: нові",
    "Sort: Recently updated": "Сортування: нещодавно оновлені",
    "Sort: Most installed": "Сортування: найчастіше встановлювані",
    "Could not load the catalog: {error}": "Не вдалося завантажити каталог: {error}",
    "Nothing matches “{q}”.": "Нічого не знайдено за «{q}».",
    "You have not published a tool yet.": "Ти ще не опублікував жодного інструмента.",
    "No tools yet.": "Інструментів поки немає.",
    "How to publish a tool": "Як опублікувати інструмент",
    "Remove from the set": "Прибрати з набору",
    "Add to a set — get several tools with one command or one ZIP": "Додати в набір — кілька інструментів однією командою чи одним ZIP",
    "{n} reviews": ["{n} відгук", "{n} відгуки", "{n} відгуків"],

    // Sets
    "{id} has no published version": "{id} не має опублікованої версії",
    "Resolving dependencies…": "Збираю залежності…",
    "Downloading {done}/{total}": "Завантаження {done}/{total}",
    "Prompt for Claude Code — paste it into Claude Code in the playable: it installs, integrates, adapts and checks everything": "Промпт для Claude Code — встав його в Claude Code у плеєблі: він сам встановить, інтегрує, адаптує й перевірить усе",
    "Copy prompt": "Скопіювати промпт",
    "Or by hand": "Або вручну",
    "Terminal command": "Команда в терміналі",
    "ZIP with {n} tools: {list}": ["ZIP з {n} інструментом: {list}", "ZIP з {n} інструментами: {list}", "ZIP з {n} інструментами: {list}"],
    "{n} selected": ["{n} вибрано", "{n} вибрано", "{n} вибрано"],
    "Get the set": "Отримати набір",
    "Clear": "Очистити",
    "Get {n} tools": ["Отримати {n} інструмент", "Отримати {n} інструменти", "Отримати {n} інструментів"],
    "Command — run in the playable's root": "Команда — запусти в корені плеєбла",
    "Short link — share the set with someone": "Коротке посилання — поділитися набором",
    "Create link": "Створити посилання",
    "Prompt for Claude Code": "Промпт для Claude Code",
    "ZIP — a folder for the playable's root": "ZIP — папка для кореня плеєбла",
    "No set “{id}”.": "Набору «{id}» немає.",
    "A set of {n} tools": ["Набір з {n} інструмента", "Набір з {n} інструментів", "Набір з {n} інструментів"],

    // Tour
    "Find a tool": "Знайди інструмент",
    "Search by name, tag or what it does — a typo is fine. ⌘K jumps here from anywhere.": "Шукай за назвою, тегом чи тим, що він робить — одруківки не страшні. ⌘K переносить сюди звідусіль.",
    "Narrow it down": "Звузь пошук",
    "Type tells where a tool lives: in the game's build, only in development, or only for Claude Code.": "Тип каже, де живе інструмент: у збірці гри, лише в розробці чи лише для Claude Code.",
    "Open a tool": "Відкрий інструмент",
    "Its page has the live demo, the parts you can take and a prompt that has Claude Code install and integrate it.": "На його сторінці — живе демо, частини, які можна взяти, і промпт, за яким Claude Code сам його встановить та інтегрує.",
    "Take several at once": "Бери кілька одразу",
    "+ adds a tool to a set: one Claude Code prompt, a share link or one ZIP for all of them.": "+ додає інструмент у набір: один промпт для Claude Code, посилання чи один ZIP на всіх.",
    "Missing something?": "Чогось бракує?",
    "Request it. Others vote, someone takes it, publishing the tool closes the request.": "Створи запит. Інші голосують, хтось бере в роботу, публікація інструмента закриває запит.",
    "Share your own": "Поділись своїм",
    "Anyone can publish. You own it and choose who else may update it.": "Публікувати може кожен. Інструмент твій, і ти вирішуєш, хто ще може його оновлювати.",
    "Help is here": "Довідка тут",
    "How everything works, and this tour again.": "Як усе працює, і цей тур ще раз.",
    "Tell us": "Напиши нам",
    "Something wrong with ToolHub itself? One click.": "Щось не так із самим ToolHub? Один клік.",
    "Skip": "Пропустити",
    "Back": "Назад",
    "Next": "Далі",
    "Want a 40-second tour?": "Тур на 40 секунд?",
    "How to find, take and share tools in ToolHub.": "Як знаходити, брати й ділитися інструментами в ToolHub.",
    "Show me": "Покажи",
    "Later": "Пізніше",

    // Tool page
    "No tool “{id}”.": "Інструмента «{id}» немає.",
    "Back to the catalog": "Назад до каталогу",
    "You like it": "Тобі подобається",
    "Like — tells others it is worth a look": "Лайк — підказує іншим, що варто глянути",
    "Installs and updates reported by the CLI": "Встановлення й оновлення, про які повідомив CLI",
    "Updated {when}": "Оновлено {when}",
    "by {name}": "автор: {name}",
    "Overview": "Огляд",
    "Integration (Claude Code)": "Інтеграція (Claude Code)",
    "Reviews": "Відгуки",
    "Versions & Changelog": "Версії та зміни",
    "Used in": "Де використовується",
    "No README in this version.": "У цій версії немає README.",
    "After install this guide is in the playable at {docs}, and Claude Code is pointed at it by {rule} — ask it to integrate.":
        "Після встановлення цей гайд лежить у плеєблі в {docs}, а {rule} вказує на нього Claude Code — попроси його інтегрувати.",
    "No integration guide in this version.": "У цій версії немає гайду з інтеграції.",
    "hover to play": "наведи, щоб програти",
    "no preview yet": "превʼю ще немає",
    "The live demo, in its own window": "Живе демо в окремому вікні",
    "Open demo": "Відкрити демо",
    "Install": "Встановлення",
    "No published version yet.": "Опублікованої версії ще немає.",
    "Modules": "Модулі",
    "Copy — run it in the playable's root": "Скопіювати — запусти в корені плеєбла",
    "In the set": "У наборі",
    "Add to a set": "Додати в набір",
    "Take only the parts you need. Parts they depend on come along by themselves.": "Бери лише потрібні частини. Те, від чого вони залежать, підтягнеться само.",
    "Every tool is self-contained: a set is just several tools at once.": "Кожен інструмент самодостатній: набір — це просто кілька інструментів одразу.",
    "Parts": "Частини",
    "{n} of {total}": "{n} з {total}",
    "Show all": "Показати весь",
    "Collapse": "Згорнути",
    "Compatibility": "Сумісність",
    "goes well with {list}": "добре поєднується з {list}",
    "Maintainer added": "Мейнтейнера додано",
    "Who can publish new versions: the owner and the maintainers the owner adds.": "Хто може публікувати нові версії: власник і мейнтейнери, яких він додав.",
    "Maintainers": "Мейнтейнери",
    "owner": "власник",
    "You maintain this tool.": "Ти підтримуєш цей інструмент.",
    "You are the admin.": "Ти адмін.",
    "Experimental → Stable once it has worked in a real playable. Deprecated hides it from the default catalog.": "Експериментальний → Стабільний, щойно він попрацював у реальному плеєблі. Застарілий ховає його з каталогу за замовчуванням.",
    "Remove verified": "Зняти «Перевірено»",
    "Mark verified": "Позначити «Перевірено»",
    "New version:": "Нова версія:",
    "Delete tool": "Видалити інструмент",
    "Delete “{name}”?": "Видалити «{name}»?",
    "All its versions, previews, demos, reviews, likes and install history are removed. Playables that already have it keep their files, but toolhub update will no longer find it. This cannot be undone.":
        "Буде видалено всі його версії, превʼю, демо, відгуки, лайки й історію встановлень. Плеєбли, де він уже стоїть, збережуть свої файли, але toolhub update його більше не знайде. Скасувати це неможливо.",
    "Type {id} to confirm": "Введи {id}, щоб підтвердити",
    "Deleting…": "Видаляю…",
    "Delete forever": "Видалити назавжди",
    "“{name}” deleted": "«{name}» видалено",
    "Only the owner or an admin can delete a tool": "Видалити інструмент може лише власник або адмін",
    "No changelog.": "Змін не описано.",
    "No installs reported yet. The CLI reports each toolhub add / update here.": "Встановлень ще не було. CLI повідомляє сюди про кожен toolhub add / update.",
    "Project": "Проєкт",
    "By": "Хто",
    "When": "Коли",

    // Reviews
    "No reviews yet. A review — even two lines — tells the author what works and others whether to use it.": "Відгуків ще немає. Відгук — навіть у два рядки — підкаже автору, що працює, а іншим — чи варто брати.",
    "Review updated": "Відгук оновлено",
    "Thanks for the review": "Дякуємо за відгук",
    "Your review": "Твій відгук",
    "Write a review": "Написати відгук",
    "The version you used — so a fixed problem does not count against a newer one.": "Версія, якою ти користувався, — щоб виправлена проблема не тягнула вниз новішу.",
    "on v{v}": "у v{v}",
    "What did you use it for? What worked, what got in the way?": "Для чого використовував? Що спрацювало, що заважало?",
    "Update": "Оновити",
    "Post review": "Опублікувати відгук",
    "Maintainer": "Мейнтейнер",
    "Edit reply": "Змінити відповідь",
    "Reply": "Відповісти",
    "Save reply": "Зберегти відповідь",

    // Localization of tools
    "Described in Ukrainian and English — click for details": "Описано українською та англійською — клікни, щоб побачити деталі",
    "Described in English only — click to see how the author adds Ukrainian": "Описано лише англійською — клікни, щоб побачити, як автор додає українську",
    "EN only": "Лише EN",
    "Name and summary": "Назва й короткий опис",
    "Short description": "Опис",
    "Detailed description (README)": "Детальний опис (README)",
    "not in this tool": "немає в інструменті",
    "Localization": "Локалізація",
    "This tool's texts on ToolHub are in English and Ukrainian. Whatever is not translated is shown in English.": "Тексти цього інструмента в ToolHub є англійською та українською. Те, що не перекладено, показується англійською.",
    "This tool's texts on ToolHub are in English only. Its author can add Ukrainian — the tool works the same either way.": "Тексти цього інструмента в ToolHub лише англійською. Автор може додати українську — на роботу інструмента це не впливає.",
    "How to localize a tool": "Як локалізувати інструмент",
    "One rule for every tool: an i18n folder next to toolhub.json. Each file is optional; anything missing falls back to English.": "Одне правило для всіх інструментів: папка i18n поруч із toolhub.json. Кожен файл необовʼязковий; усе, чого немає, показується англійською.",
    "Then toolhub check (it lists what is still English) and toolhub publish with a new version. Code, INTEGRATION.md and the install prompt stay in English: Claude Code reads them.": "Далі toolhub check (покаже, що ще англійською) і toolhub publish з новою версією. Код, INTEGRATION.md і промпт встановлення лишаються англійською: їх читає Claude Code.",
    "Close": "Закрити",
    "Full description": "Детальний опис",
    "in English": "англійською",
    "No short description yet — the details are below.": "Короткого опису ще немає — подробиці нижче.",

    // Install settings
    "Hotkey": "Гаряча клавіша",
    "Click, then press the key": "Клікни, потім натисни клавішу",
    "Press a key…": "Натисни клавішу…",
    "Default: {key}": "За замовчуванням: {key}",
    "Pick before installing; the playable keeps it in its own file and can change it later.": "Вибери перед встановленням; плеєбл зберігає її у власному файлі, і її можна змінити пізніше.",

    // Requests
    "Open": "Відкритий",
    "In progress": "У роботі",
    "Rejected": "Відхилено",
    "Nobody has taken it yet — vote if you need it too, or take it.": "Ще ніхто не взяв — проголосуй, якщо теж потрібно, або візьми сам.",
    "Someone is building it.": "Хтось уже робить.",
    "Published — the tool is linked.": "Опубліковано — інструмент привʼязано.",
    "Closed without a tool (duplicate, out of scope…).": "Закрито без інструмента (дублікат, поза рамками…).",
    "You need this — click to take your vote back": "Тобі це потрібно — клікни, щоб забрати голос",
    "Need this too? Vote — the most wanted gets built first": "Теж потрібно? Голосуй — найпотрібніше роблять першим",
    "Request a tool": "Запросити інструмент",
    "Tools people need and nobody has built yet. Vote for what you need; take one to build it — publishing the tool closes the request.": "Інструменти, які потрібні людям і яких ще ніхто не зробив. Голосуй за потрібне; візьми запит, щоб зробити, — публікація інструмента закриє його.",
    "Open and in progress": "Відкриті й у роботі",
    "Sort: Most wanted": "Сортування: найпотрібніші",
    "No requests here. Missing a tool? Request it — others can vote and someone may take it.": "Запитів тут немає. Бракує інструмента? Запроси — інші проголосують, і хтось може взятися.",
    "taken by {name}": "взяв {name}",
    "What do you need? e.g. “Coin burst VFX for rewards”": "Що потрібно? Напр. «VFX вибуху монет для нагород»",
    "What should it do, in which playables, what it must work with…": "Що він має робити, в яких плеєблах, з чим має працювати…",
    "Maybe it already exists:": "Можливо, це вже є:",
    "tool": "інструмент",
    "request": "запит",
    "{n} votes": ["{n} голос", "{n} голоси", "{n} голосів"],
    "vote there instead": "краще проголосуй там",
    "Create request": "Створити запит",
    "No such request.": "Такого запиту немає.",
    "All requests": "Усі запити",
    "Built:": "Зроблено:",
    "You will build it — others see it is in progress.": "Ти його зробиш — інші бачитимуть, що він у роботі.",
    "I'll build it": "Візьму в роботу",
    "Give it back": "Повернути",
    "Done with tool…": "Зроблено інструментом…",
    "Mark done": "Позначити зробленим",
    "Reject": "Відхилити",
    "Discussion ({n})": "Обговорення ({n})",
    "Details, examples, links to playables where it is needed…": "Деталі, приклади, посилання на плеєбли, де це потрібно…",
    "Comment": "Коментувати",

    // Admin feedback
    "Only the ToolHub admin sees feedback.": "Фідбек бачить лише адмін ToolHub.",
    "Not done": "Не закриті",
    "New": "Нові",
    "Seen": "Переглянуті",
    "from {page}": "зі сторінки {page}",
    "Mark seen": "Позначити переглянутим",
    "Reopen": "Відкрити знову",

    // Publish
    "Publish a tool": "Опублікувати інструмент",
    "Tools are published from their folder with the CLI, so the files, docs and demo that reach the catalog are exactly the ones you tested. Anyone signed in can publish; you own what you publish and choose who else may update it.":
        "Інструменти публікуються з їхньої папки через CLI, тож у каталог потрапляють саме ті файли, документація й демо, які ти перевірив. Публікувати може кожен, хто увійшов; опубліковане належить тобі, і ти вирішуєш, хто ще може його оновлювати.",
    "Install the CLI (once)": "Встанови CLI (один раз)",
    "Adds the `toolhub` command and the Claude Code skills /toolhub and /toolhub-new.": "Додає команду `toolhub` і скіли Claude Code /toolhub та /toolhub-new.",
    "Sign in (once)": "Увійди (один раз)",
    "Google in the browser, your @hitplay.games account.": "Google у браузері, твій акаунт @hitplay.games.",
    "Start from the template": "Почни з шаблону",
    "Code in files/ (mirrors the playable), docs, and a demo on the demo shell. Or ask Claude: /toolhub-new — it makes a tool from code you already have.": "Код у files/ (дзеркалить плеєбл), документація й демо на демо-оболонці. Або попроси Claude: /toolhub-new — він зробить інструмент з наявного коду.",
    "Make the demo": "Зроби демо",
    "demo/main.ts: show the tool the way a playable uses it, with the knobs that matter. Then toolhub preview shoots cover and loop for the card into demo/preview/.": "demo/main.ts: покажи інструмент так, як його використовує плеєбл, з важливими налаштуваннями. Потім toolhub preview зніме cover і loop для картки в demo/preview/.",
    "Publish with Claude Code": "Опублікувати через Claude Code",
    "Paste this prompt into Claude Code in the project where the tool lives and describe the tool in the first line. Claude installs the CLI and the /toolhub-new skill if they are missing, packages the tool, asks you a few questions and builds the demo, then publishes it to ToolHub.": "Встав цей промпт у Claude Code в проєкті, де живе інструмент, і опиши інструмент у першому рядку. Claude сам поставить CLI і скіл /toolhub-new, якщо їх ще немає, оформить інструмент, поставить тобі кілька питань і зробить демо, а потім опублікує все в ToolHub.",
    "The skill lives in the ToolHub repo: skills/toolhub-new. npm run link in ~/projects/tool-hub links it into ~/.claude/skills — the prompt does this itself.": "Скіл лежить у репозиторії ToolHub: skills/toolhub-new. npm run link у ~/projects/tool-hub підключає його в ~/.claude/skills — промпт робить це сам.",
    "Publish by hand": "Опублікувати вручну",
    "Write INTEGRATION.md": "Напиши INTEGRATION.md",
    "The guide Claude Code integrates from: what to connect from the project (meshes, textures, objects) and where the lines go.": "Гайд, за яким інтегрує Claude Code: що підключити з проєкту (меші, текстури, обʼєкти) і куди йдуть рядки коду.",
    "Check and publish": "Перевір і опублікуй",
    "A new id becomes your tool. Each version is published once — bump the version for the next one.": "Новий id стає твоїм інструментом. Кожна версія публікується один раз — для наступної підніми версію.",
    "Full guide": "Повний гайд",
    "toolhub.json reference": "Довідник toolhub.json",
    "VFX lab": "VFX-лаба",
    "Online lab": "Онлайн-лаба",
    "Online VFX lab": "Онлайн VFX-лаба",
    "Tune effects here, save presets, install an effect with its preset": "Тюнь ефекти тут, зберігай пресети, встановлюй ефект із пресетом",
    "The lab did not answer — reload the page.": "Лаба не відповіла — перезавантаж сторінку.",
    "That preset is gone.": "Цього пресета вже немає.",
    "This effect has no config to save.": "У цього ефекту немає конфіга для збереження.",
    "Preset saved": "Пресет збережено",
    "Delete the preset \"{name}\"?": "Видалити пресет «{name}»?",
    "The VFX lab has no published demo yet.": "У VFX-лаби ще немає опублікованого демо.",
    "Open the tool": "Відкрити інструмент",
    "About": "Про інструмент",
    "Pick an effect and tune it with the lab's panel. Save the values as a preset, then install the effect alone with them.": "Вибери ефект і затюнь його панеллю лаби. Збережи значення як пресет — і встанови сам ефект уже з ними.",
    "Back to the effect's own values": "Повернути власні значення ефекту",
    "Defaults": "За замовчуванням",
    "The current values as the effect's JSON config": "Поточні значення як JSON-конфіг ефекту",
    "Save as preset": "Зберегти як пресет",
    "Preset name, e.g. campfire-small": "Назва пресета, напр. campfire-small",
    "Visible to the team": "Видно команді",
    "Save over it": "Перезаписати",
    "Save preset": "Зберегти пресет",
    "Presets": "Пресети",
    "No presets for this effect yet.": "Для цього ефекту ще немає пресетів.",
    "private": "приватний",
    "Copy a link to this preset": "Скопіювати посилання на пресет",
    "Delete": "Видалити",
    "Install into a playable": "Встановити в плеєбл",
    "The effect alone, with preset \"{name}\" (#{id}) written into its JSON. Changes made after saving are not in it — save first.": "Лише ефект, а пресет «{name}» (#{id}) записується в його JSON. Зміни після збереження в нього не входять — спершу збережи.",
    "The effect alone, with its default values. Load or save a preset to install with it.": "Лише ефект, зі значеннями за замовчуванням. Завантаж або збережи пресет, щоб встановити з ним.",
    "As a map effect (placed and tuned in the running game, B)": "Як ефект на карті (ставиться й тюниться в запущеній грі, B)",
    "Copy command": "Скопіювати команду",
    "Edit profile": "Редагувати профіль",
    "That is not a picture.": "Це не зображення.",
    "The picture is over {n} MB.": "Зображення більше {n} МБ.",
    "That picture could not be read.": "Не вдалося прочитати зображення.",
    "Profile saved": "Профіль збережено",
    "Upload photo": "Завантажити фото",
    "Use the Google photo": "Взяти фото з Google",
    "No photo": "Без фото",
    "Drag the picture to frame it.": "Перетягни зображення, щоб скадрувати.",
    "Or drop a picture here. Any size: it is cut to a square.": "Або перетягни зображення сюди. Будь-який розмір — обріжеться до квадрата.",
    "Zoom": "Масштаб",
    "Name": "Імʼя",
    "Save": "Зберегти",
    "Values the current version no longer has are ignored on install": "Значення, яких у поточній версії вже немає, під час встановлення пропускаються",
    "tuned in {v}": "затюнено у {v}",
    "Saving…": "Збереження…",
};
