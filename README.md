# ToolHub

Каталог інструментів команди для створення плеєблів: VFX, едітори, сінематики, скрипти збірки,
скіли Claude Code. Кожен інструмент ізольований, має демо і документацію для Claude Code; у
плеєбл ставиться файлами з трекінгом версій, тож локальні правки переживають оновлення.

План і рішення: [docs/PLAN.md](docs/PLAN.md).

## Сервер і каталог (для адміна)

```
cp .env.example .env.local           # заповнити
npm run supabase:setup               # схема БД, вхід через Google, cli/hub.json
npm run web:install && npm run web   # каталог локально: http://localhost:5173
npm run deploy                       # каталог → https://<CLOUDFLARE_PAGES_PROJECT>.pages.dev
```

## Встановлення

```
git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub
cd ~/projects/tool-hub && npm run link     # команда `toolhub` + скіли /toolhub, /toolhub-new
```

## У плеєблі

```
toolhub login                                  # один раз: Google, @hitplay.games
toolhub list                                   # що є
toolhub info vfx-lab                           # модулі інструмента
toolhub add vfx-lab=firepit,sky --dry-run      # що куди ляже
toolhub add vfx-lab=lab,firepit cinematic      # кілька інструментів за раз
toolhub status                                 # що змінено тут, що оновилось у хабі
toolhub update
toolhub push <file>                            # виправлення → назад в інструмент
```

Або просто попроси Claude Code: «постав з хабу вогонь і сніг» (скіл `/toolhub`).

## Новий інструмент

```
toolhub create my-tool && cd my-tool && npm install
npm run demo
toolhub check && toolhub pack --demo
```

Покроково: [docs/adding-a-tool.md](docs/adding-a-tool.md). Маніфест: [docs/manifest.md](docs/manifest.md).
Скіл `/toolhub-new` робить інструмент з коду, який уже є.

## Інструменти з playable-kit

Маніфести лежать поруч із кодом у kit; опублікувати:

```
KIT=~/projects/playable-kit
for t in vfx-lab editor path-editor cinematic; do toolhub publish $KIT/$t; done
```

| id | що |
| --- | --- |
| `vfx-lab` | 24 ефекти (`effect/*`), лаба всередині плеєбла (`lab`), адаптери для едітора (`adapter/*`) |
| `kit-editor` | едітор V: маршрути, маркери, сітка map-VFX, Tune |
| `path-editor` | редактор шляхів і рантайм-follower |
| `cinematic` | сінематики пострілу і їхній едітор C |

## Склад

| Шлях | Що |
| --- | --- |
| `cli/` | `toolhub`: без залежностей, Node ≥ 18 |
| `templates/tool/` | шаблон інструмента з demo shell |
| `schema/` | JSON-схема `toolhub.json` |
| `skills/` | `/toolhub`, `/toolhub-new` |
| `docs/` | план, маніфест, туторіал |
