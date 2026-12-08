import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Feedback } from "./components/Feedback";
import { PackBar } from "./components/PackBar";
import { TopBar } from "./components/TopBar";
import { Tour, TourOffer } from "./components/Tour";
import { Icon } from "./components/ui";
import { countNewFeedback, fetchMyProfile } from "./lib/data";
import { t, useLang } from "./lib/i18n";
import { useToast } from "./lib/store";
import { supabase } from "./lib/supabase";
import type { Profile } from "./lib/types";
import { AdminFeedback } from "./pages/AdminFeedback";
import { Catalog } from "./pages/Catalog";
import { Help } from "./pages/Help";
import { RequestPage } from "./pages/RequestPage";
import { Requests } from "./pages/Requests";
import { Login } from "./pages/Login";
import { PackPage } from "./pages/PackPage";
import { Publish } from "./pages/Publish";
import { VfxLab } from "./pages/VfxLab";
import { ToolPage } from "./pages/ToolPage";

export function App() {
    const [session, setSession] = useState<Session | null | undefined>(undefined);
    const [me, setMe] = useState<Profile | null>(null);
    const [newFeedback, setNewFeedback] = useState(0);
    const [tour, setTour] = useState<"offer" | "on" | null>(null);
    const refreshFeedback = () => countNewFeedback().then(setNewFeedback).catch(() => {});
    const toast = useToast();
    useLang(); // a language switch re-renders everything below
    // A refused sign-up (not @hitplay.games) comes back in the URL.
    const [authError] = useState(() => new URLSearchParams(location.search).get("error_description") ?? new URLSearchParams(location.hash.slice(1)).get("error_description"));

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => setSession(data.session));
        const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
        return () => data.subscription.unsubscribe();
    }, []);
    useEffect(() => { if (session) fetchMyProfile().then(setMe); else setMe(null); }, [session?.user.id]);
    useEffect(() => { if (me?.role === "admin") refreshFeedback(); }, [me?.id]);
    // Offered once, a moment after the first visit; never forced.
    useEffect(() => {
        if (!me || me.onboarding?.tour) return;
        const t = setTimeout(() => setTour((v) => v ?? "offer"), 1500);
        return () => clearTimeout(t);
    }, [me?.id]);
    const endTour = () => { setTour(null); if (me) setMe({ ...me, onboarding: { ...me.onboarding, tour: "seen" } }); };

    if (session === undefined) return null;
    if (!session) return <Login error={authError} />;
    if (!me) return null;

    return (
        <BrowserRouter>
            <TopBar me={me} newFeedback={newFeedback} onTour={() => setTour("on")} onProfile={setMe} />
            <Routes>
                <Route path="/" element={<Catalog me={me} />} />
                <Route path="/mine" element={<Catalog me={me} mine />} />
                <Route path="/t/:id" element={<ToolPage me={me} />} />
                <Route path="/p/:id" element={<PackPage />} />
                <Route path="/lab" element={<VfxLab me={me} />} />
                <Route path="/publish" element={<Publish />} />
                <Route path="/requests" element={<Requests />} />
                <Route path="/requests/:id" element={<RequestPage me={me} />} />
                <Route path="/help" element={<Help onTour={() => setTour("on")} />} />
                <Route path="/admin/feedback" element={<AdminFeedback me={me} onSeen={refreshFeedback} />} />
                <Route path="*" element={<div className="page empty">{t("Nothing here.")}</div>} />
            </Routes>
            <PackBar />
            <Feedback />
            {toast && <div key={toast.id} className={`toast toast-${toast.tone}`} role="status">{toast.tone === "ok" ? Icon.check : toast.tone === "error" ? <b>!</b> : null}<span>{toast.text}</span></div>}
            {tour === "offer" && <TourOffer me={me} onStart={() => setTour("on")} onDismiss={endTour} />}
            {tour === "on" && <Tour me={me} onDone={endTour} />}
        </BrowserRouter>
    );
}
