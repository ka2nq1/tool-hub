/** Tiny app-wide state: the pack being picked (kept in localStorage) and toasts. */
import { t } from "./i18n";
import { store, useStore } from "./observable";

/** tool id → spec (`vfx-lab=firepit,sky` or just the id) */
export const packStore = store<Record<string, string>>({}, "toolhub.pack");
export const usePack = () => useStore(packStore);
export function togglePick(id: string, spec = id) {
    const next = { ...packStore.get() };
    if (next[id] && next[id] === spec) delete next[id];
    else next[id] = spec;
    packStore.set(next);
}

export type Tone = "info" | "ok" | "error";
export interface Toast { id: number; text: string; tone: Tone }
export const toastStore = store<Toast | null>(null);
export const useToast = () => useStore(toastStore);
let timer: number | undefined;
let seq = 0;
export function toast(text: string, tone: Tone = "info") {
    toastStore.set({ id: ++seq, text, tone });
    clearTimeout(timer);
    timer = window.setTimeout(() => toastStore.set(null), tone === "info" ? 2600 : tone === "ok" ? 4000 : 6000);
}
export const toastError = (e: unknown) => toast((e as Error).message, "error");

export async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    toast(t("Copied"));
}
