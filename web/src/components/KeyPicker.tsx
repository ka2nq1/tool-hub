import { useEffect, useState } from "react";
import { t } from "../lib/i18n";

/** "KeyV" → "V", "Digit1" → "1"; other codes as they are (F2, Backquote…). Same as the editors' dev/kit/boot.ts. */
export function keyLabel(code: string): string {
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    return code;
}

/** Click, press a key: its KeyboardEvent.code is the value. Esc cancels. */
export function KeyPicker({ value, fallback, onChange }: { value: string; fallback: string; onChange: (code: string) => void }) {
    const [listening, setListening] = useState(false);
    useEffect(() => {
        if (!listening) return;
        const onKey = (e: KeyboardEvent) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.code !== "Escape" && !["ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight"].includes(e.code)) onChange(e.code);
            if (!e.code.startsWith("Shift") && !e.code.startsWith("Control") && !e.code.startsWith("Alt") && !e.code.startsWith("Meta")) setListening(false);
        };
        addEventListener("keydown", onKey, true);
        return () => removeEventListener("keydown", onKey, true);
    }, [listening]);
    return (
        <div className="row" style={{ gap: 6 }}>
            <button className={`keycap${listening ? " listening" : ""}`} onClick={() => setListening(!listening)} onBlur={() => setListening(false)}
                data-tip={t("Click, then press the key")}>{listening ? t("Press a key…") : keyLabel(value)}</button>
            {value !== fallback && <button className="btn btn-ghost btn-sm" onClick={() => onChange(fallback)}>{t("Default: {key}", { key: keyLabel(fallback) })}</button>}
        </div>
    );
}
