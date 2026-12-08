import { useSyncExternalStore } from "react";

type Listener = () => void;

/** A value components can subscribe to; with `persist` it is kept in localStorage under that key. */
export function store<T>(initial: T, persist?: string) {
    let value: T = initial;
    if (persist) try { value = JSON.parse(localStorage.getItem(persist) ?? "null") ?? initial; } catch { /* keep initial */ }
    const listeners = new Set<Listener>();
    return {
        get: () => value,
        set(next: T) {
            value = next;
            if (persist) localStorage.setItem(persist, JSON.stringify(value));
            listeners.forEach((l) => l());
        },
        subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; },
    };
}

export const useStore = <T,>(s: ReturnType<typeof store<T>>) => useSyncExternalStore(s.subscribe, s.get);
