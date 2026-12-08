/**
 * The online VFX lab: vfx-lab's published demo (the standalone lab) framed here, plus presets.
 * Tune an effect with the lab's own panel, save the values as a preset (yours, shared with the
 * team unless private), and install the effect alone — `toolhub add vfx-lab=effect/<id> --preset <n>`
 * writes the preset's values into the effect's JSON in the playable. Protocol: vfx-lab/src/lab/hub.ts.
 * Framed with `hub=1&lang&theme`, the lab docks its panel beside the view in ToolHub's look and
 * language; a later theme or language change is posted to it (`ui`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { deletePreset, fetchPreset, fetchPresets, fetchTool, fetchVersions, savePreset, type VfxPreset } from "../lib/data";
import { ago } from "../lib/format";
import { t } from "../lib/i18n";
import { versionI18n } from "../lib/localize";
import { installCommand, installPrompt } from "../lib/prompt";
import { copy, toast, toastError } from "../lib/store";
import type { Manifest, Profile } from "../lib/types";
import { Avatar, Icon } from "../components/ui";

const TOOL = "vfx-lab";
const html = document.documentElement;
const uiNow = () => ({ lang: html.lang || "en", theme: html.dataset.theme === "light" ? "light" : "dark" });
interface LabEffect { id: string; label: string; hint: string; group: string }
type Msg = { source: "vfx-lab"; type: "ready"; effects: LabEffect[]; effect: string }
    | { source: "vfx-lab"; type: "effect"; effect: string }
    | { source: "vfx-lab"; type: "config"; effect: string; config: Record<string, unknown> | null; thumb?: string | null; request: number };
type Snapshot = { config: Record<string, unknown> | null; thumb: string | null };

export function VfxLab({ me }: { me: Profile }) {
    const [params, setParams] = useSearchParams();
    const [demo, setDemo] = useState<string | null | undefined>(undefined);
    const [manifest, setManifest] = useState<Manifest | null>(null);
    const [effects, setEffects] = useState<LabEffect[]>([]);
    const [effect, setEffect] = useState<string>(params.get("effect") ?? "");
    const [presets, setPresets] = useState<VfxPreset[]>([]);
    const [active, setActive] = useState<VfxPreset | null>(null);
    const [name, setName] = useState("");
    const [shared, setShared] = useState(true);
    const [asMap, setAsMap] = useState(false);
    const [busy, setBusy] = useState(false);
    const frame = useRef<HTMLIFrameElement>(null);
    const pending = useRef(new Map<number, (snap: Snapshot) => void>());
    const nextRequest = useRef(1);
    const initial = useRef({ effect: params.get("effect"), preset: Number(params.get("preset")) || null });

    useEffect(() => {
        fetchTool(TOOL).then((tool) => setDemo(tool?.latest?.demo_url ?? null)).catch(() => setDemo(null));
        fetchVersions(TOOL).then((v) => setManifest(v[0]?.manifest ?? null)).catch(() => {});
    }, []);

    const origin = useMemo(() => (demo ? new URL(demo).origin : null), [demo]);
    const src = useMemo(() => {
        if (!demo) return null;
        const url = new URL(demo);
        if (initial.current.effect) url.searchParams.set("effect", initial.current.effect);
        const ui = uiNow();
        url.searchParams.set("hub", "1");
        url.searchParams.set("lang", ui.lang);
        url.searchParams.set("theme", ui.theme);
        return url.toString();
    }, [demo]);

    const post = useCallback((msg: Record<string, unknown>) => {
        if (origin) frame.current?.contentWindow?.postMessage({ source: "toolhub", ...msg }, origin);
    }, [origin]);

    // The page's theme and language live on <html> (lib/theme, lib/i18n): follow them there.
    useEffect(() => {
        const observer = new MutationObserver(() => post({ type: "ui", ...uiNow() }));
        observer.observe(html, { attributes: true, attributeFilter: ["lang", "data-theme"] });
        return () => observer.disconnect();
    }, [post]);

    const getConfig = useCallback((thumb = false) => new Promise<Snapshot>((resolve, reject) => {
        const request = nextRequest.current++;
        pending.current.set(request, resolve);
        post({ type: "get", request, thumb });
        setTimeout(() => { if (pending.current.delete(request)) reject(new Error(t("The lab did not answer — reload the page."))); }, 3000);
    }), [post]);

    const loadInLab = useCallback((id: string, preset: VfxPreset | null) => {
        post({ type: "load", effect: id, config: preset?.config ?? null });
        setActive(preset);
        if (preset) setName(preset.name);
    }, [post]);

    const reloadPresets = useCallback((id: string) => {
        if (id) fetchPresets(id).then(setPresets).catch(toastError);
    }, []);

    useEffect(() => {
        const onMessage = (e: MessageEvent) => {
            const msg = e.data as Msg | null;
            if (!origin || e.origin !== origin || msg?.source !== "vfx-lab") return;
            if (msg.type === "ready") {
                setEffects(msg.effects);
                setEffect(msg.effect);
                const id = initial.current.preset;
                initial.current.preset = null;
                if (id) fetchPreset(id).then((p) => p ? loadInLab(p.effect, p) : toast(t("That preset is gone."), "error")).catch(toastError);
            } else if (msg.type === "effect") {
                setEffect(msg.effect);
            } else if (msg.type === "config") {
                pending.current.get(msg.request)?.({ config: msg.config, thumb: msg.thumb ?? null });
                pending.current.delete(msg.request);
            }
        };
        addEventListener("message", onMessage);
        return () => removeEventListener("message", onMessage);
    }, [origin, loadInLab]);

    useEffect(() => {
        if (!effect) return;
        reloadPresets(effect);
        setActive((a) => (a && a.effect !== effect ? null : a));
        const next = new URLSearchParams({ effect });
        setParams(next, { replace: true });
    }, [effect, reloadPresets, setParams]);

    const save = async () => {
        const trimmed = name.trim();
        if (!trimmed) return;
        setBusy(true);
        try {
            const { config, thumb } = await getConfig(true);
            if (!config) throw new Error(t("This effect has no config to save."));
            const id = await savePreset({ effect, name: trimmed, config, thumb, public: shared, version: manifest?.version ?? null });
            const p = await fetchPreset(id);
            setActive(p);
            reloadPresets(effect);
            toast(t("Preset saved"), "ok");
        } catch (e) { toastError(e); } finally { setBusy(false); }
    };

    const download = async () => {
        try {
            const { config } = await getConfig();
            if (!config) return;
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([`${JSON.stringify(config, null, 4)}\n`], { type: "application/json" }));
            a.download = `${effect}-vfx.json`;
            a.click();
            URL.revokeObjectURL(a.href);
        } catch (e) { toastError(e); }
    };

    const remove = async (p: VfxPreset) => {
        if (!confirm(t("Delete the preset \"{name}\"?", { name: p.name }))) return;
        try {
            await deletePreset(p.id);
            if (active?.id === p.id) setActive(null);
            reloadPresets(effect);
        } catch (e) { toastError(e); }
    };

    const shareLink = (p: VfxPreset) => copy(`${location.origin}/lab?effect=${p.effect}&preset=${p.id}`);

    const hasMap = !!manifest?.modules[`map/${effect}`];
    const spec = `${TOOL}=${asMap && hasMap ? "map" : "effect"}/${effect}`;
    const presetIds = active ? [active.id] : [];
    // Effect names in the UI language: the manifest's texts for `effect/<id>` ("Name — what it is").
    const tr = versionI18n(manifest ?? undefined);
    const labelOf = (e: LabEffect) => tr?.modules?.[`effect/${e.id}`]?.split(" — ")[0] || e.label;
    const hintOf = (e: LabEffect) => tr?.modules?.[`effect/${e.id}`]?.split(" — ").slice(1).join(" — ") || e.hint;
    const groupOf = (g: string) => tr?.groups?.[g] || g;
    const current = effects.find((e) => e.id === effect);
    const mine = (p: VfxPreset) => p.author_id === me.id;

    if (demo === undefined) return <div className="page empty">{t("Loading…")}</div>;
    if (!demo) return <div className="page empty">{t("The VFX lab has no published demo yet.")} <Link to={`/t/${TOOL}`}>{t("Open the tool")}</Link></div>;

    return (
        <div className="lab-page">
            <div className="lab-frame card">
                {src && <iframe ref={frame} src={src} title="VFX lab" allow="fullscreen; clipboard-write" />}
            </div>
            <aside className="lab-side">
                <div className="card lab-box">
                    <div className="row">
                        <b className="grow">{t("Online VFX lab")}</b>
                        <Link className="btn btn-ghost btn-sm" to={`/t/${TOOL}`}>{t("About")}</Link>
                    </div>
                    <div className="caption">{t("Pick an effect and tune it with the lab's panel. Save the values as a preset, then install the effect alone with them.")}</div>
                    <select className="input" value={effect} onChange={(e) => loadInLab(e.target.value, null)}>
                        {[...new Set(effects.map((e) => e.group))].map((g) => (
                            <optgroup key={g} label={groupOf(g)}>
                                {effects.filter((e) => e.group === g).map((e) => <option key={e.id} value={e.id}>{labelOf(e)}</option>)}
                            </optgroup>
                        ))}
                    </select>
                    {current && <div className="caption">{hintOf(current)}</div>}
                    <div className="row">
                        <button className="btn btn-sm" onClick={() => loadInLab(effect, null)} data-tip={t("Back to the effect's own values")}>{t("Defaults")}</button>
                        <button className="btn btn-sm" onClick={download} data-tip={t("The current values as the effect's JSON config")}>{Icon.download} JSON</button>
                    </div>
                </div>

                <div className="card lab-box">
                    <b>{t("Save as preset")}</b>
                    <input className="input" placeholder={t("Preset name, e.g. campfire-small")} value={name} maxLength={60}
                        onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} />
                    <label className="row caption" style={{ gap: 6 }}>
                        <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
                        {t("Visible to the team")}
                    </label>
                    <button className="btn btn-primary" disabled={busy || !name.trim() || !effect} onClick={save}>
                        {presets.some((p) => mine(p) && p.name === name.trim()) ? t("Save over it") : t("Save preset")}
                    </button>
                </div>

                <div className="card lab-box">
                    <b>{t("Presets")}{current ? ` · ${labelOf(current)}` : ""}</b>
                    {presets.length === 0 && <div className="caption">{t("No presets for this effect yet.")}</div>}
                    <div className="lab-presets">
                        {presets.map((p) => (
                            <div key={p.id} className={`lab-preset${active?.id === p.id ? " active" : ""}`}>
                                <button className="lab-preset-main" onClick={() => loadInLab(p.effect, p)}>
                                    {p.thumb ? <img className="lab-thumb" src={p.thumb} alt="" /> : <span className="lab-thumb" />}
                                    <span className="lab-preset-text">
                                        <span className="lab-preset-name">{p.name}{!p.public && <span className="caption"> · {t("private")}</span>}</span>
                                        <span className="caption row" style={{ gap: 6 }}><Avatar name={p.author?.name} url={p.author?.avatar_url} />{p.author?.name ?? "—"} · #{p.id} · {ago(p.updated_at)}</span>
                                        {p.version && manifest && p.version !== manifest.version && <span className="caption" data-tip={t("Values the current version no longer has are ignored on install")}>{t("tuned in {v}", { v: p.version })}</span>}
                                    </span>
                                </button>
                                <button className="btn btn-ghost btn-sm" onClick={() => shareLink(p)} data-tip={t("Copy a link to this preset")}>🔗</button>
                                {(mine(p) || me.role === "admin") && <button className="btn btn-ghost btn-sm" onClick={() => remove(p)} data-tip={t("Delete")}>✕</button>}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="card lab-box">
                    <b>{t("Install into a playable")}</b>
                    <div className="caption">
                        {active
                            ? t("The effect alone, with preset \"{name}\" (#{id}) written into its JSON. Changes made after saving are not in it — save first.", { name: active.name, id: active.id })
                            : t("The effect alone, with its default values. Load or save a preset to install with it.")}
                    </div>
                    {hasMap && (
                        <label className="row caption" style={{ gap: 6 }}>
                            <input type="checkbox" checked={asMap} onChange={(e) => setAsMap(e.target.checked)} />
                            {t("As a map effect (placed and tuned in the running game, B)")}
                        </label>
                    )}
                    <div className="cmd prompt"><span>{installPrompt([spec], [], presetIds)}</span></div>
                    <button className="btn btn-primary" onClick={() => copy(installPrompt([spec], [], presetIds))}>{Icon.copy} {t("Copy prompt")}</button>
                    <pre className="cmd"><span>{installCommand([spec], [], presetIds)}</span></pre>
                    <button className="btn btn-sm" onClick={() => copy(installCommand([spec], [], presetIds))}>{Icon.copy} {t("Copy command")}</button>
                </div>
            </aside>
        </div>
    );
}
