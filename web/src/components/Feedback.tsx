import { useState } from "react";
import { sendFeedback } from "../lib/data";
import { t } from "../lib/i18n";
import { toast } from "../lib/store";
import { Icon, Modal } from "./ui";

/** Feedback about ToolHub itself (not a tool): always one click away, never in the way. */
export function Feedback() {
    const [open, setOpen] = useState(false);
    const [kind, setKind] = useState("idea");
    const [body, setBody] = useState("");
    const [busy, setBusy] = useState(false);
    const send = async () => {
        setBusy(true);
        try {
            await sendFeedback(kind, body.trim());
            setOpen(false);
            setBody("");
            toast(t("Thanks! Your feedback reached the ToolHub admin."), "ok");
        } catch (e) {
            toast(t("Could not send: {error}", { error: (e as Error).message }), "error");
        } finally { setBusy(false); }
    };
    return (
        <>
            <button className="btn fab" data-tour="feedback" onClick={() => setOpen(true)} data-tip={t("Something broken or missing in ToolHub itself? Tell the admin.")}>{Icon.chat} {t("Feedback")}</button>
            {open && (
                <Modal onClose={() => setOpen(false)}>
                    <h3>{t("Feedback on ToolHub")}</h3>
                    <div className="caption">{t("About a specific tool? Leave a review on its page instead — its author will see it.")}</div>
                    <select className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
                        <option value="idea">{t("Idea")}</option><option value="bug">{t("Bug")}</option><option value="other">{t("Other")}</option>
                    </select>
                    <textarea className="textarea" autoFocus placeholder={t("What happened, or what would help?")} value={body} onChange={(e) => setBody(e.target.value)} />
                    <div className="row" style={{ justifyContent: "flex-end" }}>
                        <button className="btn btn-ghost" onClick={() => setOpen(false)}>{t("Cancel")}</button>
                        <button className="btn btn-primary" disabled={!body.trim() || busy} onClick={send}>{busy ? t("Sending…") : t("Send")}</button>
                    </div>
                </Modal>
            )}
        </>
    );
}
