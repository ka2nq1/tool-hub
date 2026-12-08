import { useState } from "react";
import { sendFeedback } from "../lib/data";
import { toast } from "../lib/store";
import { Icon, Modal } from "./ui";

/** Feedback about ToolHub itself (not a tool): always one click away, never in the way. */
export function Feedback() {
    const [open, setOpen] = useState(false);
    const [kind, setKind] = useState("idea");
    const [body, setBody] = useState("");
    const send = async () => {
        await sendFeedback(kind, body.trim());
        setOpen(false);
        setBody("");
        toast("Thanks — sent to the ToolHub admin");
    };
    return (
        <>
            <button className="btn fab" data-tour="feedback" onClick={() => setOpen(true)} data-tip="Something broken or missing in ToolHub itself? Tell the admin.">{Icon.chat} Feedback</button>
            {open && (
                <Modal onClose={() => setOpen(false)}>
                    <h3>Feedback on ToolHub</h3>
                    <div className="caption">About a specific tool? Leave a review on its page instead — its author will see it.</div>
                    <select className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
                        <option value="idea">Idea</option><option value="bug">Bug</option><option value="other">Other</option>
                    </select>
                    <textarea className="textarea" autoFocus placeholder="What happened, or what would help?" value={body} onChange={(e) => setBody(e.target.value)} />
                    <div className="row" style={{ justifyContent: "flex-end" }}>
                        <button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
                        <button className="btn btn-primary" disabled={!body.trim()} onClick={send}>Send</button>
                    </div>
                </Modal>
            )}
        </>
    );
}
