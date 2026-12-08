import { useEffect, useLayoutEffect, useRef, useState } from "react";

/* One tooltip for the whole app: any element with data-tip gets it after a short hover.
   Rendered fixed on top of the page, so cards and scrolling panels never clip it. */
const DELAY = 450, GAP = 8, EDGE = 8;

export function Tooltip() {
    const [tip, setTip] = useState<{ el: Element; text: string } | null>(null);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let current: Element | null = null, timer = 0;
        const hide = () => { clearTimeout(timer); current = null; setTip(null); };
        const over = (e: MouseEvent) => {
            const el = (e.target as Element).closest?.("[data-tip]");
            if (el === current) return;
            hide();
            if (!el || !el.getAttribute("data-tip")) return;
            current = el;
            timer = window.setTimeout(() => { if (current === el && el.isConnected) setTip({ el, text: el.getAttribute("data-tip")! }); }, DELAY);
        };
        const out = (e: MouseEvent) => { if (current && !current.contains(e.relatedTarget as Node)) hide(); };
        document.addEventListener("mouseover", over);
        document.addEventListener("mouseout", out);
        document.addEventListener("mousedown", hide, true);
        window.addEventListener("scroll", hide, true);
        window.addEventListener("blur", hide);
        return () => {
            clearTimeout(timer);
            document.removeEventListener("mouseover", over);
            document.removeEventListener("mouseout", out);
            document.removeEventListener("mousedown", hide, true);
            window.removeEventListener("scroll", hide, true);
            window.removeEventListener("blur", hide);
        };
    }, []);

    useLayoutEffect(() => {
        const box = ref.current;
        if (!tip || !box) return;
        const r = tip.el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
        let top = r.top - GAP - h;
        if (top < EDGE) top = r.bottom + GAP;
        const left = Math.min(Math.max(EDGE, r.left + r.width / 2 - w / 2), window.innerWidth - w - EDGE);
        box.style.top = `${top}px`;
        box.style.left = `${left}px`;
        box.style.visibility = "visible";
    }, [tip]);

    if (!tip) return null;
    return <div ref={ref} className="tip" role="tooltip" style={{ visibility: "hidden" }}>{tip.text}</div>;
}
