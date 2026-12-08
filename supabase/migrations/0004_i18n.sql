-- Short description and translations for the catalog card and the tool page.
-- i18n = { "<lang>": { name?, summary?, description? } } from the tool's i18n/<lang>.json (English is the base).
alter table public.tools add column description text;
alter table public.tools add column i18n jsonb not null default '{}';
