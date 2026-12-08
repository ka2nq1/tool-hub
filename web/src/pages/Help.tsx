import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { lang, t } from "../lib/i18n";

const link = { color: "var(--accent-soft)" };
const CLI = <pre><code>git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub{"\n"}cd ~/projects/tool-hub && npm install && npm run link{"\n"}toolhub login</code></pre>;

const EN: [string, string, ReactNode][] = [
    ["what", "What ToolHub is", <>The team's tools for building playables — effects, editors, cinematics, build scripts, Claude Code skills. Each one is isolated, has a demo and a guide Claude Code integrates from. A tool goes into a playable as files, not a package, so you can read and fix it; ToolHub remembers what it copied, so an update never overwrites your fixes.</>],
    ["cli", "Install the CLI (once)", <>{CLI}This adds the <code>toolhub</code> command and the Claude Code skills <code>/toolhub</code> (find, install, integrate) and <code>/toolhub-new</code> (make a tool from code).</>],
    ["take", "Take a tool", <>On a tool's page pick the parts you need (VFX Lab: only the effects you want, with or without the lab itself) and copy the prompt into Claude Code in the playable: it installs, integrates, adapts the tool (and any rules or skills it brings) to the project and checks the build. By hand: the terminal command or a ZIP. Parts a part needs come along; tools never require each other. <code>--dry-run</code> shows what lands where before anything is written.</>],
    ["sets", "Several at once", <>Press <b>+</b> on cards to build a set, then “Get the set”: one command, a short link for a colleague (<code>toolhub add --pack id</code>), a prompt for Claude Code, or one ZIP.</>],
    ["claude", "Let Claude Code integrate it", <>After install each tool leaves <code>.claude/rules/toolhub-&lt;id&gt;.md</code> (always loaded) and its guide in <code>.toolhub/docs/&lt;id&gt;/</code>. Ask Claude to integrate — it knows where the guide is and what to look for in your project. Or just ask it for something (“put fire and snow from the hub”): the <code>/toolhub</code> skill finds and installs it.</>],
    ["update", "Update, and your fixes", <><code>toolhub status</code> shows what changed here and what is new in the hub. <code>toolhub update</code> brings new versions and leaves files you changed alone (merge by hand, then <code>toolhub resolve</code>). Fixed a bug in a tool's file? <code>toolhub push &lt;file&gt;</code> takes it back to the tool's source.</>],
    ["publish", "Publish your own", <>Anyone can publish; you own what you publish and add maintainers on its page. Start with <code>toolhub create</code> or <code>/toolhub-new</code>, make the demo, write INTEGRATION.md, then <code>toolhub preview</code> and <code>toolhub publish</code>. <Link to="/publish" style={link}>Step by step →</Link></>],
    ["delete", "Delete a tool", <>The owner or the admin can delete a tool on its page. All its versions, previews, demos, reviews and likes go with it. Playables that already have it keep their files.</>],
    ["status", "Statuses", <><b>Experimental</b> — works for its author. <b>Stable</b> — used in real playables. <b>Verified</b> — checked by the admin: works, documented, has a demo. <b>Deprecated</b> — kept for old playables, hidden from the default catalog.</>],
    ["social", "Reviews, likes, requests", <>A review is tied to the version you used, so fixed problems do not count against newer ones; the author can reply. Likes tell others what is worth a look. Missing a tool? <Link to="/requests" style={link}>Request it</Link> — others vote, someone takes it.</>],
    ["prefs", "Language and theme", <>In the menu under your avatar. By default both follow the browser.</>],
];

const UK: [string, string, ReactNode][] = [
    ["what", "Що таке ToolHub", <>Інструменти команди для створення плеєблів: ефекти, редактори, сінематики, скрипти збірки, скіли Claude Code. Кожен ізольований, має демо й гайд, за яким його інтегрує Claude Code. Інструмент потрапляє в плеєбл як файли, а не пакет, тож його можна читати й правити. ToolHub пам'ятає, що скопіював, тому оновлення не затирає твоїх правок.</>],
    ["cli", "Встановити CLI (один раз)", <>{CLI}Додає команду <code>toolhub</code> і скіли Claude Code: <code>/toolhub</code> (знайти, встановити, інтегрувати) та <code>/toolhub-new</code> (зробити інструмент з наявного коду).</>],
    ["take", "Взяти інструмент", <>На сторінці інструмента вибери потрібні частини (у VFX Lab — лише потрібні ефекти, з самою лабою чи без) і встав промпт у Claude Code у плеєблі: він сам встановить, інтегрує, адаптує інструмент (і його правила чи скіли, якщо є) під проєкт і перевірить збірку. Вручну — команда в терміналі або ZIP. Потрібні частини підтягнуться самі; інструменти один від одного не залежать. <code>--dry-run</code> покаже, що куди ляже, нічого не записуючи.</>],
    ["sets", "Кілька одразу", <>Натискай <b>+</b> на картках, щоб зібрати набір, потім «Отримати набір»: одна команда, коротке посилання для колеги (<code>toolhub add --pack id</code>), промпт для Claude Code або один ZIP.</>],
    ["claude", "Інтеграція через Claude Code", <>Після встановлення кожен інструмент лишає <code>.claude/rules/toolhub-&lt;id&gt;.md</code> (завантажується завжди) і свій гайд у <code>.toolhub/docs/&lt;id&gt;/</code>. Попроси Claude інтегрувати — він знає, де гайд і що шукати у проєкті. Або просто попроси щось («постав вогонь і сніг з хабу»): скіл <code>/toolhub</code> сам знайде й встановить.</>],
    ["update", "Оновлення і твої правки", <><code>toolhub status</code> показує, що змінено тут і що нового в хабі. <code>toolhub update</code> приносить нові версії й не чіпає змінених тобою файлів (злий вручну, потім <code>toolhub resolve</code>). Виправив баг у файлі інструмента? <code>toolhub push &lt;файл&gt;</code> поверне його в сорс інструмента.</>],
    ["publish", "Опублікувати свій", <>Публікувати може кожен; опубліковане належить тобі, мейнтейнерів додаєш на його сторінці. Почни з <code>toolhub create</code> або <code>/toolhub-new</code>, зроби демо, напиши INTEGRATION.md, потім <code>toolhub preview</code> і <code>toolhub publish</code>. <Link to="/publish" style={link}>Покроково →</Link></>],
    ["delete", "Видалити інструмент", <>Власник або адмін може видалити інструмент на його сторінці. Разом з ним зникають усі версії, превʼю, демо, відгуки й лайки. Плеєбли, де він уже стоїть, зберігають свої файли.</>],
    ["status", "Статуси", <><b>Експериментальний</b> — працює в автора. <b>Стабільний</b> — використовується в реальних плеєблах. <b>Перевірено</b> — адмін перевірив: працює, задокументований, має демо. <b>Застарілий</b> — лишається для старих плеєблів, прихований з каталогу за замовчуванням.</>],
    ["social", "Відгуки, лайки, запити", <>Відгук привʼязаний до версії, якою ти користувався, тож виправлені проблеми не тягнуть вниз новіші. Автор може відповісти. Лайки підказують іншим, на що варто глянути. Бракує інструмента? <Link to="/requests" style={link}>Запроси його</Link> — інші голосують, хтось бере в роботу.</>],
    ["prefs", "Мова і тема", <>У меню під аватаром. За замовчуванням обидві — як у браузері.</>],
];

export function Help({ onTour }: { onTour: () => void }) {
    return (
        <div className="page" style={{ maxWidth: 900 }}>
            <div className="row" style={{ marginBottom: 20 }}>
                <h2 className="grow">{t("Help")}</h2>
                <button className="btn" onClick={onTour}>{t("Take the tour")}</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {(lang() === "uk" ? UK : EN).map(([id, title, body]) => (
                    <div key={id} id={id} className="card markdown" style={{ padding: "16px 20px", maxWidth: "none" }}>
                        <h3 style={{ margin: "0 0 8px" }}>{title}</h3>
                        <div className="muted" style={{ color: "var(--text)" }}>{body}</div>
                    </div>
                ))}
            </div>
        </div>
    );
}
