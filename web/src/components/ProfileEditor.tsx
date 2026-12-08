/**
 * "Edit profile" from the avatar menu: name and avatar. A new photo is framed here (drag to move,
 * slider to zoom) and uploaded as a 256px square; the Google photo or initials are the alternatives.
 */
import { useEffect, useRef, useState } from "react";
import { googleAvatar, removeOldAvatars, updateProfile, uploadAvatar } from "../lib/data";
import { t } from "../lib/i18n";
import { toast, toastError } from "../lib/store";
import type { Profile } from "../lib/types";
import { Avatar, Modal } from "./ui";

type Choice = { kind: "keep" } | { kind: "file"; file: File; url: string; w: number; h: number } | { kind: "google"; url: string } | { kind: "none" };
const VIEW = 160;
const MAX_MB = 10;

export function ProfileEditor({ me, onClose, onSaved }: { me: Profile; onClose: () => void; onSaved: (p: Profile) => void }) {
    const [name, setName] = useState(me.name ?? "");
    const [choice, setChoice] = useState<Choice>({ kind: "keep" });
    const [crop, setCrop] = useState({ x: 0.5, y: 0.5, zoom: 1 });
    const [google, setGoogle] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

    useEffect(() => { googleAvatar().then(setGoogle).catch(() => {}); }, []);
    useEffect(() => () => { if (choice.kind === "file") URL.revokeObjectURL(choice.url); }, [choice]);

    const pick = (file: File | undefined) => {
        if (!file) return;
        if (!file.type.startsWith("image/")) return toast(t("That is not a picture."), "error");
        if (file.size > MAX_MB * 1024 * 1024) return toast(t("The picture is over {n} MB.", { n: MAX_MB }), "error");
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { setChoice({ kind: "file", file, url, w: img.naturalWidth, h: img.naturalHeight }); setCrop({ x: 0.5, y: 0.5, zoom: 1 }); };
        img.onerror = () => toast(t("That picture could not be read."), "error");
        img.src = url;
    };

    // Framing: the visible square is min(w, h) / zoom of the picture; x/y place it within the slack.
    const frame = choice.kind === "file" ? (() => {
        const side = Math.min(choice.w, choice.h) / crop.zoom;
        const scale = VIEW / side;
        return {
            scale,
            slackX: (choice.w - side) * scale, slackY: (choice.h - side) * scale,
            style: {
                backgroundImage: `url(${choice.url})`,
                backgroundSize: `${choice.w * scale}px ${choice.h * scale}px`,
                backgroundPosition: `${-(choice.w - side) * scale * crop.x}px ${-(choice.h - side) * scale * crop.y}px`,
            },
        };
    })() : null;

    const onPointerDown = (e: React.PointerEvent) => {
        if (!frame) return;
        (e.target as Element).setPointerCapture(e.pointerId);
        drag.current = { px: e.clientX, py: e.clientY, x: crop.x, y: crop.y };
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const d = drag.current;
        if (!d || !frame) return;
        const clamp = (v: number) => Math.max(0, Math.min(1, v));
        setCrop({
            ...crop,
            x: frame.slackX > 0 ? clamp(d.x - (e.clientX - d.px) / frame.slackX) : 0.5,
            y: frame.slackY > 0 ? clamp(d.y - (e.clientY - d.py) / frame.slackY) : 0.5,
        });
    };

    const save = async () => {
        setBusy(true);
        try {
            const patch: { name: string | null; avatar_url?: string | null } = { name: name.trim() || null };
            if (choice.kind === "file") patch.avatar_url = await uploadAvatar(choice.file, crop);
            else if (choice.kind === "google") { patch.avatar_url = choice.url; await removeOldAvatars(); }
            else if (choice.kind === "none") { patch.avatar_url = null; await removeOldAvatars(); }
            onSaved(await updateProfile(patch));
            toast(t("Profile saved"), "ok");
            onClose();
        } catch (e) { toastError(e); } finally { setBusy(false); }
    };

    const previewUrl = choice.kind === "keep" ? me.avatar_url : choice.kind === "google" ? choice.url : null;

    return (
        <Modal onClose={onClose}>
            <h3>{t("Edit profile")}</h3>
            <div className="profile-edit"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
                {frame
                    ? <div className="avatar-crop" style={frame.style} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => (drag.current = null)} />
                    : <div className="avatar-crop static">{previewUrl ? <img src={previewUrl} alt="" referrerPolicy="no-referrer" /> : <Avatar name={name || me.email} />}</div>}
                <div className="profile-actions">
                    <button className="btn" onClick={() => fileInput.current?.click()}>{t("Upload photo")}</button>
                    {google && google !== me.avatar_url && <button className="btn btn-ghost" onClick={() => setChoice({ kind: "google", url: google })}>{t("Use the Google photo")}</button>}
                    {(me.avatar_url || choice.kind !== "none") && <button className="btn btn-ghost" onClick={() => setChoice({ kind: "none" })}>{t("No photo")}</button>}
                    <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
                    <div className="caption">{frame ? t("Drag the picture to frame it.") : t("Or drop a picture here. Any size: it is cut to a square.")}</div>
                </div>
            </div>
            {frame && (
                <label className="row caption" style={{ gap: 10 }}>
                    {t("Zoom")}
                    <input type="range" className="grow" min={1} max={4} step={0.01} value={crop.zoom} onChange={(e) => setCrop({ ...crop, zoom: Number(e.target.value) })} />
                </label>
            )}
            <label className="caption">{t("Name")}</label>
            <input className="input" value={name} maxLength={60} placeholder={me.email} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} />
            <div className="caption">{me.email}</div>
            <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-ghost" onClick={onClose}>{t("Cancel")}</button>
                <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? t("Saving…") : t("Save")}</button>
            </div>
        </Modal>
    );
}
