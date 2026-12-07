/** Tiny app-wide state: the pack being picked (kept in localStorage) and toasts. */
import { useSyncExternalStore } from "react";

type Listener = () => void;
function store<T>(initial: T, persist?: string) {
    let value: T = persist ? (JSON.parse(localStorage.getItem(persist) ?? "null") ?? initial) : initial;
    const listeners = new Set<Listener>();
    return {
        get: () => value,
        set(next: T) {
            value = next;
            if (persist) localStorage.setItem(persist, JSON.stringify(value));
            listeners.forEach((l) => l());
        },
        subscribe(l: Listener) { listeners.add(l); return () => listeners.delete(l); },
    };
}

/** tool id → spec (`vfx-lab=firepit,sky` or just the id) */
export const packStore = store<Record<string, string>>({}, "toolhub.pack");
export const usePack = () => useSyncExternalStore(packStore.subscribe, packStore.get);
export function togglePick(id: string, spec = id) {
    const next = { ...packStore.get() };
    if (next[id] && next[id] === spec) delete next[id];
    else next[id] = spec;
    packStore.set(next);
}

export const toastStore = store<string | null>(null);
export const useToast = () => useSyncExternalStore(toastStore.subscribe, toastStore.get);
let timer: number | undefined;
export function toast(text: string) {
    toastStore.set(text);
    clearTimeout(timer);
    timer = window.setTimeout(() => toastStore.set(null), 2600);
}

export async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    toast("Copied");
}
