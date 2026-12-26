"use client";
import { markInApp } from "./pepite/bino-config";
import { applyUx2 } from "./ux2/ux2-core";
import { DiscordLogo } from "./discord-logo";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Home,
  Compass,
  MessageCircle,
  Wallet as WalletIcon,
  UserRound,
  ArrowUpRight,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Plus,
  ChevronRight,
  Bell,
  Shield,
  HelpCircle,
  LogOut,
  Layers,
  Inbox,
  NotebookPen,
  Globe,
  CreditCard,
  Sun,
  Moon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { BrandLogo } from "./brand-logo";
import { CreditCoin } from "./credit-coin";
import { MobileExperience } from "./mobile-experience";
import { AdminMonetization } from "./admin-monetization";
import { PrivateServiceCatalog } from "./private-services";
import { MemberUITour } from "./member-ui-tour";
import { tourSteps } from "./member-ui-tour-steps";
import { takeTourRequest } from "./tour-link";
import { BinoGuide } from "./pepite/bino-gate";
import { binoSteps, takeBinoVisit } from "./pepite/bino-visit";
import { RefonteHome } from "./refonte/refonte-home";
import { RefonteRequests } from "./refonte/refonte-requests";
import { RefonteHelp } from "./refonte/refonte-help";
import "./refonte/refonte-brand.css";
import "./refonte/refonte-pro.css";
import "./refonte/refonte-studio.css";
import "./refonte/owner-chat.css";
import "./refonte/refonte-large.css";
import { ProDesign } from "./refonte/refonte-pro";
import { useFeature, useBeta } from "./beta";
import { useNavigationIndicator } from "./motion-system";
import { BlackFridayShortcut } from "./black-friday-shortcut";
import type { Profile } from "@/lib/profile";
import type { WorkspaceTarget } from "./workspace-destinations";
import { workspaceGroups, workspaceProfile } from "./workspace-destinations";

// Réservés au compte principal : les autres membres ne téléchargent pas ce code.
const Atelier = dynamic(() => import("./lab/atelier").then((m) => m.Atelier), { ssr: false });
const BinoStudio = dynamic(() => import("./pepite/pepite-studio").then((m) => m.BinoStudio), { ssr: false });

export type MemberUIState = {
  userId: string;
  enabled: boolean;
  tourStep: number;
  tourState: string;
  balance: number;
};
const tabs = [
  { id: "home", label: "Accueil", icon: Home, screen: "home", hint: "Ton tableau de bord, tes demandes et les guides" },
  { id: "explore", label: "Explorer", icon: Compass, screen: "marketplace", hint: "Les prestations et les profils des parrains" },
  {
    id: "messages",
    label: "Messages",
    icon: MessageCircle,
    screen: "messages",
    hint: "Tes conversations avec la communauté",
  },
  { id: "wallet", label: "Portefeuille", icon: WalletIcon, screen: "credits", hint: "Tes crédits, tes achats et tes gains" },
  { id: "profile", label: "Profil", icon: UserRound, screen: "profile", hint: "Ton profil, tes demandes et tes paramètres" },
];
// Lien partagé vers le tutoriel (/?help=installation#help, bouton Discord) : sans écran précisé.
const helpLink = () =>
  location.hash === "#help" && !new URLSearchParams(location.search).get("mobile");
function readRoute() {
  const p = new URLSearchParams(location.search),
    screen = p.get("mobile") || (helpLink() ? "help" : "home"),
    tab = p.get("uiTab");
  return {
    screen,
    tab: tabs.some((t) => t.id === tab)
      ? tab!
      : screen === "marketplace"
        ? "explore"
        : screen === "messages"
          ? "messages"
          : ["credits", "payouts", "billing"].includes(screen)
            ? "wallet"
            : ["home", "discover"].includes(screen)
              ? "home"
              : "profile",
  };
}
function PreviewEarnings() {
  const [data, setData] = useState<{
      availableCents: number;
      pendingCents: number;
    } | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/admin/wallet", { cache: "no-store", signal: abort.signal })
      .then(async (r) => {
        if (!r.ok)
          throw Error("Reviens à ton compte pour consulter tes gains.");
        const d = await r.json();
        if (!abort.signal.aborted) setData(d);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, []);
  const euro = (n: number) =>
    (n / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  return (
    <div className="premium-readonly-wallet">
      {data ? (
        <>
          <span>Solde disponible</span>
          <strong>{euro(data.availableCents)}</strong>
          <small>{euro(data.pendingCents)} en attente</small>
          <p>Lecture seule</p>
        </>
      ) : (
        <p role="status">{error || "Chargement des gains…"}</p>
      )}
    </div>
  );
}
export function PremiumWorkspace({
  state,
  profile,
  name,
  userId,
  discordUrl,
  legacy,
  profiles,
  onNavigate,
  onOpenProfile,
  onPreview,
  preview,
  onSignOut,
  moderator = false,
  owner = false,
}: {
  state: MemberUIState;
  profile: Profile | null;
  name: string;
  userId: string;
  discordUrl: string;
  legacy: ReactNode;
  profiles: ReactNode;
  onNavigate: (item: WorkspaceTarget, params?: Record<string, string>) => void;
  onOpenProfile: (id: string, role: string) => void;
  onPreview: (role: "beginner" | "mentor" | null) => void;
  preview: "beginner" | "mentor" | null;
  onToggle: () => Promise<void>;
  // Real account rights (never the previewed role): moderators get the admin space, the owner gets owner tools.
  moderator?: boolean;
  owner?: boolean;
  onSignOut: () => void;
}) {
  const feature = useFeature("memberUiV2"),
    beta = useBeta(),
    enabled = feature || (!!preview && beta.enabled && !beta.loading),
    [route, setRoute] = useState(() => readRoute()),
    [tour, setTour] = useState(() => ({
      step: state.tourStep,
      status:
        state.tourState === "new"
          ? // La visite ramène à l'accueil : elle attend si on vient lire le tutoriel.
            helpLink()
            ? "paused"
            : "active"
          : state.tourState === "active"
            ? "paused"
            : state.tourState,
    })),
    [balance, setBalance] = useState(state.balance),
    [error, setError] = useState(""),
    queue = useRef(Promise.resolve()),
    dock = useRef<HTMLElement>(null),
    [resumeHidden, setResumeHidden] = useState(false),
    [binoVisit, setBinoVisit] = useState<"beginner" | "mentor" | null>(null);
  useNavigationIndicator(dock, enabled ? route.tab : "", true);
  const mentor = (preview || profile?.role) === "mentor",
    shownProfile = profile
      ? {
          ...profile,
          bio: profile.bio || "",
          name: profile.name || name,
          role: preview || profile.role,
        }
      : null;
  const navigate = useCallback(
    (tab: string, screen: string, params: Record<string, string> = {}) => {
      setRoute({ tab, screen });
      onNavigate(
        {
          screen,
          settingsSection: params.settingsSection,
          adminTab: params.adminTab,
        },
        { ...params, uiTab: tab },
      );
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    [onNavigate],
  );
  // Bino suit les membres dans l'app, pas sur la page d'accueil du site.
  useEffect(() => { markInApp(true); return () => markInApp(false); }, []);
  useEffect(() => {
    try {
      if (owner) localStorage.setItem("mentora-owner-ui", "1");
      else localStorage.removeItem("mentora-owner-ui");
    } catch {}
    applyUx2();
  }, [owner]);
  useEffect(() => {
    const open = (e: Event) => {
      const d = (e as CustomEvent<{ screen: string; chat?: string }>).detail;
      if (d?.screen === "messages")
        navigate("messages", "messages", d.chat ? { chat: d.chat } : {});
    };
    window.addEventListener("mentora-mobile", open);
    return () => window.removeEventListener("mentora-mobile", open);
  }, [navigate]);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".premium-header"),
      dock = document.querySelector<HTMLElement>(".premium-navigation");
    let frame = 0;
    const measure = () => {
      frame = 0;
      document.documentElement.style.setProperty(
        "--premium-header-bottom",
        `${Math.max(0, header?.getBoundingClientRect().bottom || 0)}px`,
      );
      document.documentElement.style.setProperty(
        "--premium-dock-height",
        `${window.innerWidth <= 900 ? dock?.getBoundingClientRect().height || 80 : 0}px`,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    if (header) observer.observe(header);
    if (dock) observer.observe(dock);
    measure();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      document.documentElement.style.removeProperty("--premium-header-bottom");
      document.documentElement.style.removeProperty("--premium-dock-height");
    };
  }, []);
  const save = useCallback((body: Record<string, unknown>) => {
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        const r = await fetch("/api/member-ui", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!r.ok)
          throw Error("Progression non enregistrée. Tu peux continuer.");
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    document.body.classList.add("premium-member-active");
    return () => document.body.classList.remove("premium-member-active");
  }, []);
  useEffect(() => {
    const read = () => setRoute(readRoute());
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("hashchange", read);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () =>
      fetch("/api/member-ui", { cache: "no-store", signal: controller.signal })
        .then(async (r) => {
          if (r.ok) setBalance((await r.json()).balance);
        })
        .catch(() => {});
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const start = () => {
    setTour({ step: 0, status: "active" });
    save({ tourStep: 0, tourState: "active" });
  };
  useEffect(() => {
    if (takeTourRequest()) {
      setBinoVisit(takeBinoVisit());
      start();
    }
    // Once, when the member space opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pause = useCallback(() => {
    setTour((t) => ({ ...t, status: "paused" }));
    save({ tourState: "paused" });
  }, [save]);
  const steps = owner && !preview ? binoSteps(tourSteps(binoVisit ? binoVisit === "mentor" : mentor)) : tourSteps(mentor);
  const goItem = (screen: string, params: Record<string, string> = {}) =>
    navigate(
      ["credits", "payouts"].includes(screen)
        ? "wallet"
        : ["marketplace", "home"].includes(screen)
          ? "explore"
          : screen === "messages"
            ? "messages"
            : "profile",
      screen,
      params,
    );
  const auxiliary = !(
    (route.tab === "home" && route.screen === "home") ||
    (route.tab === "explore" &&
      ["marketplace", "home", "discover"].includes(route.screen)) ||
    (route.tab === "wallet" && ["credits", "payouts"].includes(route.screen)) ||
    (route.tab === "profile" && route.screen === "profile")
  );
  // Ces écrans s'ouvrent depuis l'espace administrateur : « Retour » y ramène.
  const adminScreen = ["admin", "atelier", "bino"].includes(route.screen) && moderator && !preview;
  const child = (screen: string) => (
    <MobileExperience
      desktopScreen={screen}
      desktopChat={new URLSearchParams(location.search).get("chat") || ""}
      onDesktopNavigate={(item, params) =>
        goItem(item.screen, {
          ...params,
          ...(item.adminTab ? { adminTab: item.adminTab } : {}),
        })
      }
      wide={owner}
      administrator={owner && !preview}
      moderator={moderator && !preview}
      discordUrl={discordUrl}
      profile={shownProfile}
      name={name}
      userId={userId}
      view="workspace"
      profileTab="edit"
      legacy={
        <div className="premium-legacy" inert={!!preview}>
          {legacy}
        </div>
      }
      onOpenProfile={onOpenProfile}
    />
  );
  if (!enabled) return null;
  return (
    <div
      className="premium-workspace"
      data-premium-ui="v2"
      // Nouvelle interface ordinateur (barre façon Dock), réservée au compte propriétaire.
      data-studio=""
      data-large={owner ? "" : undefined}
    >
      <ProDesign />
      <header className="premium-header">
        <button
          className="premium-brand"
          // Le logo ouvre la page d'accueil publique (version démo pour le compte propriétaire).
          onClick={() => window.location.assign("/?accueil=1")}
          aria-label="Accueil Mentora"
        >
          <BrandLogo />
          <strong>
            mentora<span>.</span>
          </strong>
        </button>
        <BlackFridayShortcut />
        <button
          className="premium-credit-pill"
          data-premium-target="header-balance"
          onClick={() => navigate("wallet", "credits")}
          aria-label={`${balance.toLocaleString("fr-FR")} crédits, ouvrir les crédits`}
        >
          <CreditCoin />
          <strong>{balance.toLocaleString("fr-FR")}</strong>
          <Plus size={14} />
        </button>
        <button
          className="premium-icon"
          onClick={() => goItem("notifications")}
          data-premium-target="header-notifications"
          aria-label="Notifications"
        >
          <Bell size={21} />
        </button>
      </header>
      {owner && <aside className="premium-controls" aria-label="Aperçu des rôles">
        <select
          aria-label="Voir l’interface comme"
          value={preview || "account"}
          onChange={(e) => {
            onPreview(
              e.target.value === "account"
                ? null
                : (e.target.value as "mentor" | "beginner"),
            );
          }}
        >
          <option value="account">Mon compte</option>
          <option value="beginner">Débutant</option>
          <option value="mentor">Parrain</option>
        </select>
      </aside>}
      {preview && (
        <p className="premium-preview-note">
          Aperçu {mentor ? "Parrain" : "Débutant"} · lecture seule
        </p>
      )}
      <nav
        ref={dock}
        className="premium-navigation motion-dock"
        aria-label="Navigation principale"
      >
        <span className="motion-nav-indicator" aria-hidden="true" />
        <span className="premium-desktop-caption">TON ESPACE</span>
        {tabs.map(({ id, label, icon: Icon, screen, hint }) => (
          <button
            key={id}
            data-premium-target={`nav-${id}`}
            aria-current={route.tab === id ? "page" : undefined}
            className={route.tab === id ? "selected" : ""}
            aria-label={owner ? label : undefined}
            onClick={() => navigate(id, screen)}
          >
            <Icon size={22} strokeWidth={route.tab === id ? 2.3 : 1.7} />
            <span>
              {label}
              {owner && <small className="premium-dock-hint">{hint}</small>}
            </span>
          </button>
        ))}
      </nav>
      <main className="premium-content" id="premium-content">
        {error && (
          <p role="status" className="premium-error">
            {error}
            <button onClick={() => setError("")}>Fermer</button>
          </p>
        )}
        {tour.status === "paused" && !resumeHidden && (
          <div className="premium-resume">
            <span>On reprend la visite ?</span>
            <button
              onClick={() => {
                setTour((t) => ({ ...t, status: "active" }));
                save({ tourState: "active" });
              }}
            >
              Reprendre
            </button>
            <button
              aria-label="Ne plus proposer la visite (elle reste disponible depuis l’accueil et le profil)"
              onClick={() => {
                setResumeHidden(true);
                setTour((t) => ({ ...t, status: "done" }));
                save({ tourState: "done" });
              }}
            >
              ×
            </button>
          </div>
        )}
        {route.tab === "home" && route.screen === "home" ? (
          <RefonteHome
            userId={userId}
            firstName={(shownProfile?.name || name).split(" ")[0]}
            mentor={mentor}
            preview={!!preview}
            discordUrl={discordUrl}
            onExplore={() => navigate("explore", "marketplace")}
            onWallet={() => navigate("wallet", "credits")}
            onGuides={() => goItem("guides")}
            onGuide={(slug) => goItem("guides", { guide: slug })}
            onRequests={() => goItem("requests")}
            onChat={(id) => navigate("messages", "messages", { chat: id })}
            onServices={() => goItem("services")}
            onTutorial={start}
          />
        ) : route.tab === "explore" &&
          ["marketplace", "home", "discover"].includes(route.screen) ? (
          <section className="premium-explore">
            <div
              className="premium-segment"
              data-premium-target="explore-toggle"
              role="group"
              aria-label="Explorer les prestations ou les profils"
            >
              <button
                aria-pressed={route.screen === "marketplace"}
                onClick={() => navigate("explore", "marketplace")}
              >
                Prestations
              </button>
              <button
                aria-pressed={route.screen !== "marketplace"}
                onClick={() => navigate("explore", "home")}
              >
                Profils
              </button>
            </div>
            {route.screen === "marketplace" ? (
              <PrivateServiceCatalog />
            ) : (
              <div className="premium-directory">{profiles}</div>
            )}
          </section>
        ) : route.tab === "wallet" &&
          ["credits", "payouts"].includes(route.screen) ? (
          <section>
            <div
              className="premium-segment"
              data-premium-target="wallet-tabs"
              role="group"
              aria-label="Soldes du portefeuille"
            >
              <button
                aria-pressed={route.screen !== "payouts"}
                onClick={() => navigate("wallet", "credits")}
              >
                <CreditCard size={17} /> Crédits
              </button>
              {mentor && (
                <button
                  data-premium-target="wallet-payouts"
                  aria-pressed={route.screen === "payouts"}
                  onClick={() => navigate("wallet", "payouts")}
                >
                  <WalletIcon size={17} /> Portefeuille
                </button>
              )}
            </div>
            {route.screen === "payouts" && !mentor ? (
              <p>Retrouve tes crédits dans l’onglet Crédits.</p>
            ) : (
              <div className="premium-finance">
                {preview && route.screen === "payouts" ? (
                  <PreviewEarnings />
                ) : (
                  <AdminMonetization
                    key={route.screen + preview}
                    dedicated
                    initialTab={
                      route.screen === "payouts" ? "payouts" : "wallet"
                    }
                    previewBalance={balance}
                    pro
                    realPreview
                  />
                )}
              </div>
            )}
          </section>
        ) : route.tab === "profile" && route.screen === "profile" ? (
          <section className="premium-profile">
            <div className="premium-title">
              <h1>Ton profil.</h1>
            </div>
            {shownProfile && (
              <button
                className="rf-me-card"
                onClick={() => navigate("profile", "me")}
                aria-label="Voir et modifier mon profil"
              >
                <span className="rf-avatar rf-avatar-lg" aria-hidden="true">
                  {shownProfile.photo ? <img src={shownProfile.photo} alt="" /> : (shownProfile.name || name)
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0]!.toUpperCase())
                    .join("")}
                </span>
                <span className="rf-row-main">
                  <strong>{shownProfile.name || name}</strong>
                  <small>
                    {mentor ? "Parrain" : "Débutant"} · Voir et modifier mon profil
                  </small>
                </span>
                <ChevronRight size={18} />
              </button>
            )}
            {mentor && (
              <>
                <h2>Activité de parrain</h2>
                <div className="premium-quick-actions">
                  <button data-premium-target="profile-services" onClick={() => goItem("services")}>
                    <Layers />
                    <span>Mes prestations</span>
                    <ChevronRight />
                  </button>
                </div>
              </>
            )}
            <h2>Mon compte</h2>
            <div className="premium-quick-actions">
              <button data-premium-target="profile-requests" onClick={() => goItem("requests")}>
                <Inbox />
                <span>Demandes</span>
                <ChevronRight />
              </button>
              {workspaceProfile
                .filter((i) => !["profile", "edit"].includes(i.screen))
                .map((i) => (
                  <button key={i.label} onClick={() => goItem(i.screen)}>
                    <i.icon />
                    <span>{i.label}</span>
                    <ChevronRight />
                  </button>
                ))}
              {!preview && <a href="/bilan">
                <CalendarDays />
                <span>Mon bilan du mois</span>
                <ChevronRight />
              </a>}
            </div>
            <h2>Paramètres</h2>
            <div className="premium-quick-actions">
              {workspaceGroups(mentor, false, false, true, true)
                .filter((g) => g.title === "Paramètres")
                .flatMap((g) => g.items)
                .map((i) => (
                  <button
                    key={i.label}
                    onClick={() =>
                      goItem(i.screen, {
                        settingsSection: i.settingsSection || "general",
                      })
                    }
                  >
                    <i.icon />
                    <span>{i.label}</span>
                    <ChevronRight />
                  </button>
                ))}
            </div>
            <h2>Ressources</h2>
            <div className="premium-quick-actions">
              <button onClick={() => goItem("guides")}>
                <BookOpen />
                <span>Guides gratuits</span>
                <ChevronRight />
              </button>
              <a href="/blog">
                <NotebookPen />
                <span>Blog Mentora</span>
                <ArrowUpRight />
              </a>
            </div>
            <h2 data-premium-target="profile-help">Aide et à propos</h2>
            <div className="premium-quick-actions">
              <button onClick={() => goItem("faq")}>
                <HelpCircle />
                <span>FAQ et tutoriel</span>
                <ChevronRight />
              </button>
              <a href={discordUrl} target="_blank" rel="noopener noreferrer">
                <DiscordLogo />
                <span>Notre Discord</span>
                <ArrowUpRight />
              </a>
            </div>
            {moderator && !preview && (
              <>
                <h2>Administration</h2>
                <div className="premium-quick-actions">
                  <button
                    onClick={() => navigate("profile", "admin-menu")}
                  >
                    <Shield />
                    <span>Espace administrateur</span>
                    <ChevronRight />
                  </button>
                </div>
              </>
            )}
            <button className="premium-signout" onClick={onSignOut}>
              <LogOut size={18} /> Déconnexion
            </button>
          </section>
        ) : (
          <section className="premium-existing">
            {route.screen !== "messages" && <button
              className="premium-back"
              onClick={() =>
                adminScreen
                  ? navigate("profile", "admin-menu")
                  : navigate(
                  route.tab,
                  route.tab === "wallet"
                    ? "credits"
                    : route.tab === "explore"
                      ? "marketplace"
                      : route.tab === "messages"
                        ? "messages"
                        : "profile",
                )
              }
            >
              <ArrowLeft size={18} /> {adminScreen ? "Espace administrateur" : "Retour"}
            </button>}
            {route.screen === "requests" ? (
              <RefonteRequests
                key={String(preview)}
                userId={userId}
                preview={!!preview}
                onChat={(id) => navigate("messages", "messages", { chat: id })}
              />
            ) : route.screen === "admin-menu" && moderator && !preview ? (
              <section className="rf-page" aria-labelledby="rf-admin-title">
                <h1 id="rf-admin-title" className="rf-page-title">Administration</h1>
                <div className="rf-admin-grid">
                  {(
                    workspaceGroups(mentor, true, owner, true, true).find(
                      (g) => g.title === "Administration",
                    )?.items || []
                  ).map((i) => i.href ? (
                    <a key={i.label} href={i.href}>
                      <i.icon size={24} />
                      <span>{i.label}</span>
                    </a>
                  ) : (
                    <button
                      key={i.label}
                      onClick={() => goItem(i.screen, i.adminTab ? { adminTab: i.adminTab } : {})}
                    >
                      <i.icon size={24} />
                      <span>{i.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            ) : route.screen === "bino" && owner && !preview ? (
              <BinoStudio />
            ) : route.screen === "atelier" && owner && !preview ? (
              <Atelier />
            ) : route.screen === "me" ? (
              <div className="rf-me-page">{child("profile")}</div>
            ) : route.screen === "faq" ? (
              <RefonteHelp onTutorial={start} onTutorials={() => goItem("help")} />
            ) : [
              "edit",
              "settings",
              "following",
              "admin",
              "help",
              "pairs",
              "tasks",
            ].includes(route.screen) ? (
              <div className="premium-legacy" inert={!!preview}>
                {legacy}
              </div>
            ) : route.screen === "services" ? (
              <div className="rf-services">
                <AdminMonetization dedicated initialTab="services" realPreview />
              </div>
            ) : (
              child(route.screen)
            )}
          </section>
        )}
      </main>
      {tour.status === "active" && (
        <MemberUITour
          steps={steps}
          index={Math.min(tour.step, steps.length - 1)}
          onNavigate={navigate}
          onPause={pause}
          guide={owner && !preview ? <BinoGuide index={Math.min(tour.step, steps.length - 1)} last={steps.length - 1} /> : undefined}
          onStep={(step) => {
            setTour({ step, status: "active" });
            save({ tourStep: step, tourState: "active" });
          }}
          onDone={() => {
            setTour((t) => ({ ...t, status: "done" }));
            save({ tourState: "done" });
          }}
        />
      )}
    </div>
  );
}
