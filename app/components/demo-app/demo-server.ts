// Démo de l'app affichée dans le téléphone de l'accueil.
// Actif uniquement dans l'iframe nommée "mentora-demo" (voir app/layout.tsx) :
// chaque requête /api reçoit ici des données fictives, rien n'est lu ni écrit sur le vrai serveur.
import { memberGuides } from "@/lib/guides-catalog";
import { meMentor, myServices, mentorRequests, mentorMessages, mentorThreads, mentorMonetization, mentorBank, mentorNotices, payoutRate, buyers } from "./demo-data";
import { demoUser, me, mentors, byId, ref, serviceList, bookings, requests, threadMessages, counterpart, threads, balance, ledger, payments, notices, day, ago, now } from "./demo-data";

// Le rôle (débutant ou parrain) et l'avancement du tutoriel sont choisis sur la page d'accueil qui contient le téléphone :
// ils y restent, même quand la démo change de page.
type Host = { __mentoraDemoRole?: string; __mentoraDemoTour?: { tourStep: number; tourState: string } };
function host(): Host {
  try { const p = window.parent as unknown as Host; void p.__mentoraDemoRole; return p; } catch { return window as unknown as Host; }
}
const isMentor = () => host().__mentoraDemoRole === "mentor";
function tour() {
  const h = host();
  return (h.__mentoraDemoTour ||= { tourStep: 0, tourState: "new" });
}
const memberUi = () => ({ userId: demoUser.id, enabled: true, ...tour(), balance });
const res = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const blocked = () => res({ error: "Démo : cette action est désactivée. Crée ton compte pour l’utiliser." }, 400);

function profilesList(params: URLSearchParams) {
  const role = params.get("role") || "mentor";
  const q = (params.get("q") || "").toLowerCase();
  const list = (role === "beginner" ? (isMentor() ? buyers : [me]) : isMentor() ? [meMentor, ...mentors] : mentors).filter((p) => `${p.name} ${p.bio}`.toLowerCase().includes(q));
  return { profiles: list, total: list.length };
}

export function demoRespond(url: URL, init: RequestInit, request: Request | null): Response | Promise<Response> {
  const method = (init.method || request?.method || "GET").toUpperCase();
  const path = url.pathname;
  const p = url.searchParams;
  const real = (window as unknown as { __mentoraRealFetch?: typeof fetch }).__mentoraRealFetch;
  // Contenus publics, identiques pour tout le monde : lus sans les cookies du visiteur.
  if (method === "GET" && real && ["/api/blog/articles", "/api/settings", "/api/version"].includes(path))
    return real(url.href, { credentials: "omit", cache: "no-store" });
  if (path.startsWith("/api/auth/")) {
    if (path.endsWith("/get-session"))
      return res({ session: { id: "demo-session", userId: demoUser.id, expiresAt: new Date(now + 864e5).toISOString(), token: "demo" }, user: { ...demoUser, emailVerified: true, image: null, createdAt: ago(40 * day), updatedAt: ago(40 * day) } });
    return res({ success: true });
  }
  if (method !== "GET") {
    if (path === "/api/member-ui") {
      try {
        const b = JSON.parse(typeof init.body === "string" ? init.body : "{}");
        const t = tour();
        if (typeof b.tourStep === "number") t.tourStep = b.tourStep;
        if (typeof b.tourState === "string") t.tourState = b.tourState;
      } catch {}
      return res(memberUi());
    }
    if (path === "/api/credit-notices" || path === "/api/mobile") return res({ ok: true });
    return blocked();
  }
  switch (path) {
    case "/api/me":
      return res({ isModerator: false, requiresQuestionnaire: false, moderationBlock: null, profile: { ...(isMentor() ? meMentor : me), questionnaire: null } });
    case "/api/member-ui":
      return res(memberUi());
    case "/api/beta":
      return res({ enabled: false });
    case "/api/discord-account":
      return res({ linked: true, account: { status: "active" }, dm: { member: true } });
    case "/api/guides":
      return res({ guides: memberGuides.map(({ slug, title, number, description }) => ({ slug, title, number, description })) });
    case "/api/admin/prestations": {
      const profileId = p.get("profile");
      if (isMentor() && (!profileId || profileId === me.id)) {
        const mine = myServices.map((s) => ({ id: s.id, data: s.data, profile: ref(meMentor) }));
        if (profileId) return res({ profile: ref(meMentor), stats: { completed: meMentor.completedCount, reviews: meMentor.ratingCount, satisfaction: 100 }, services: mine, requests: [] });
        return res({ profile: null, stats: { completed: 0, reviews: 0, satisfaction: null }, services: [...mine, ...serviceList], requests: mentorRequests });
      }
      const owner = profileId ? mentors.find((m) => m.id === profileId) : null;
      return res({
        profile: owner ? ref(owner) : null,
        stats: { completed: owner ? owner.completedCount : 0, reviews: owner ? owner.ratingCount : 0, satisfaction: owner ? 100 : null },
        services: owner ? serviceList.filter((s) => s.profile.id === owner.id) : serviceList,
        requests,
      });
    }
    case "/api/admin/prestations/chat": {
      const id = p.get("id");
      if (isMentor()) {
        if (!id) return res({ design: "messages", threads: mentorThreads });
        const r = mentorRequests.find((x) => x.id === id);
        if (!r) return res({ error: "Conversation introuvable." }, 404);
        return res({
          design: "messages", counterpart: { name: r.name, profileId: r.profile_id, photo: false }, mode: "test", viewerRole: "mentor", selfTest: false, canConfirm: true,
          booking: { id: r.id, title: r.snapshot.title, status: r.status, revision: 0, credits: r.credits, payoutCents: Math.round(r.credits * payoutRate) },
          messages: mentorMessages[r.id] || [],
        });
      }
      if (!id) return res({ design: "messages", threads });
      const b = bookings.find((x) => x.id === id);
      if (!b) return res({ error: "Conversation introuvable." }, 404);
      return res({
        design: "messages", counterpart: counterpart(b.service.owner), mode: "test", viewerRole: "buyer", selfTest: false, canConfirm: true,
        booking: { id: b.id, title: b.service.data.title, status: b.status, revision: 0, credits: b.service.data.credits, payoutCents: 0 },
        messages: threadMessages[b.id],
      });
    }
    case "/api/admin/monetization":
      return res({ mode: "live", owner: false, promoEnabled: false, privateCreditsEnabled: false, salesVersion: "demo", configured: false, provider: null, balance, payoutRate, needsCreditTransition: false, ...(isMentor() ? mentorMonetization : { services: [], bookings: [] }), ledger, payments });
    case "/api/admin/monetization/bank":
      return res(isMentor() ? mentorBank : { withdrawalsEnabled: false, configured: false, bank: null, availableCents: 0, pendingCents: 0, history: [] });
    case "/api/messages":
      return res({ chats: [], messages: [] });
    case "/api/accompaniments":
      return res({ accompaniments: [] });
    case "/api/tasks":
      return res({ lists: [] });
    case "/api/mobile":
    case "/api/credit-notices":
      return res({ notices: isMentor() ? mentorNotices : notices, bookmarks: [] });
    case "/api/community":
      return res({ messagesUnread: 0, channels: [], messages: [] });
    case "/api/profiles":
      if (p.get("profile")) {
        const id = p.get("profile")!;
        if (id === me.id) return res({ profile: isMentor() ? meMentor : me });
        return res({ profile: buyers.find((b) => b.id === id) || byId(id) });
      }
      if (p.get("connection")) return res({ accepted: false });
      return res(profilesList(p));
    case "/api/follows":
      return res({ following: false, profiles: [], total: 0, followers: 0 });
    case "/api/loyalty":
      return res({ enabled: false });
    case "/api/promotions":
      return res({ promotions: [] });
    case "/api/suggestions":
      return res({ suggestions: [], total: 0 });
    case "/api/onboarding":
      return res({ questionnaire: null });
    default:
      return res({ error: "Démo : contenu indisponible." }, 404);
  }
}

if (typeof window !== "undefined" && window.name === "mentora-demo") {
  const w = window as unknown as { __mentoraDemo?: typeof demoRespond; __mentoraDemoQueue?: (() => void)[] };
  w.__mentoraDemo = demoRespond;
  const queue = w.__mentoraDemoQueue || [];
  w.__mentoraDemoQueue = [];
  queue.forEach((go) => go());
}
