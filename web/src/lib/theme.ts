/** Light / dark. "auto" follows the browser (prefers-color-scheme) and changes with it. index.html applies it before first paint. */
import { store, useStore } from "./observable";

export type ThemePref = "auto" | "light" | "dark";
const pref = store<ThemePref>("auto", "toolhub.theme");
const media = matchMedia("(prefers-color-scheme: light)");

function apply() {
    const p = pref.get();
    document.documentElement.dataset.theme = p === "auto" ? (media.matches ? "light" : "dark") : p;
}
apply();
media.addEventListener("change", apply);
pref.subscribe(apply);

export const setThemePref = (p: ThemePref) => pref.set(p);
export const useThemePref = () => useStore(pref);
