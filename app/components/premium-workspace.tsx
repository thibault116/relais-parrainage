"use client";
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
  Play,
  Plus,
  ChevronRight,
  Bell,
  Settings,
  Shield,
  HelpCircle,
  LogOut,
  Layers,
  Globe,
  CreditCard,
  Check,
  Sun,
  Moon,
} from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { CreditCoin } from "./credit-coin";
import { MobileExperience } from "./mobile-experience";
import { AdminMonetization } from "./admin-monetization";
import { PrivateServiceCatalog } from "./private-services";
import { MentorProfileCard } from "./mentor-profile";
import { MemberUITour, type TourStep } from "./member-ui-tour";
import { useFeature, useBeta } from "./beta";
import type { Profile } from "@/lib/profile";
import type { WorkspaceTarget } from "./workspace-destinations";
import { workspaceGroups, workspaceProfile } from "./workspace-destinations";

export type MemberUIState = {
  userId: string;
  enabled: boolean;
  tourStep: number;
  tourState: string;
  balance: number;
};
const tabs = [
  { id: "home", label: "Accueil", icon: Home, screen: "home" },
  { id: "explore", label: "Explorer", icon: Compass, screen: "marketplace" },
  {
    id: "messages",
    label: "Messages",
    icon: MessageCircle,
    screen: "messages",
  },
  { id: "wallet", label: "Portefeuille", icon: WalletIcon, screen: "credits" },
  { id: "profile", label: "Profil", icon: UserRound, screen: "profile" },
];
function readRoute() {
  const p = new URLSearchParams(location.search),
    screen = p.get("mobile") || "home",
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
  onToggle,
  onSignOut,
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
  onSignOut: () => void;
}) {
  const feature = useFeature("memberUiV2"),
    beta = useBeta(),
    enabled = feature || (!!preview && beta.enabled && !beta.loading),
    [route, setRoute] = useState(() => readRoute()),
    [tour, setTour] = useState({
      step: state.tourStep,
      status:
        state.tourState === "new"
          ? "active"
          : state.tourState === "active"
            ? "paused"
            : state.tourState,
    }),
    [balance, setBalance] = useState(state.balance),
    [error, setError] = useState(""),
    [switching, setSwitching] = useState(false),
    queue = useRef(Promise.resolve()),
    [resumeHidden, setResumeHidden] = useState(false);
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
  const pause = useCallback(() => {
    setTour((t) => ({ ...t, status: "paused" }));
    save({ tourState: "paused" });
  }, [save]);
  const steps: TourStep[] = [
    {
      tab: "home",
      screen: "home",
      target: "nav-home",
      title: "Bienvenue chez toi",
      text: "Tes repères, en cinq onglets. On te montre ?",
    },
    {
      tab: "home",
      screen: "home",
      target: "home-guides",
      title: "Commence gratuitement",
      text: "Les guides restent gratuits. Lis-les à ton rythme, dans Mentora.",
    },
    {
      tab: "home",
      screen: "home",
      target: "home-tutorial",
      title: "Toujours un coup de main",
      text: "Relance cette visite ici, ou retrouve l’aide depuis ton Profil.",
    },
    {
      tab: "explore",
      screen: "marketplace",
      target: "nav-explore",
      title: "Explore les possibilités",
      text: "Recherche une prestation ou rencontre les membres.",
    },
    {
      tab: "explore",
      screen: "marketplace",
      target: "explore-toggle",
      title: "Prestations ou profils",
      text: "Change de vue, puis utilise la recherche et les filtres existants.",
    },
    {
      tab: "messages",
      screen: "messages",
      target: "nav-messages",
      title: "Garde le contact",
      text: "Retrouve tes conversations et le suivi de tes prestations ici.",
    },
    {
      tab: "wallet",
      screen: "credits",
      target: "header-balance",
      title: "Tes crédits, toujours visibles",
      text: "Ce solde sert à réserver des prestations. Touche-le pour recharger.",
    },
    {
      tab: "wallet",
      screen: "credits",
      target: "wallet-tabs",
      title: "Ton espace Portefeuille",
      text: mentor
        ? "Crédits pour réserver, Portefeuille pour tes gains et retraits. Deux soldes distincts."
        : "Achète tes crédits et retrouve leur historique. Les codes disponibles s’appliquent à l’achat.",
    },
    {
      tab: "profile",
      screen: "profile",
      target: "nav-profile",
      title: "Un profil qui te ressemble",
      text: mentor
        ? "Présente ton activité, gère tes prestations et retrouve tous tes réglages."
        : "Modifie ton profil et retrouve tes préférences, la sécurité et ton compte Discord.",
    },
    {
      tab: "profile",
      screen: "profile",
      target: "profile-help",
      title: "Tu es prêt",
      text: "Guides gratuits, tutoriels et Discord sont toujours à portée de main.",
    },
  ];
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
      administrator={!preview}
      moderator={!preview}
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
    <div className="premium-workspace" data-premium-ui="v2">
      <header className="premium-header">
        <button
          className="premium-brand"
          onClick={() => navigate("home", "home")}
          aria-label="Accueil Mentora"
        >
          <BrandLogo />
          <strong>
            mentora<span>.</span>
          </strong>
        </button>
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
          aria-label="Notifications"
        >
          <Bell size={21} />
        </button>
      </header>
      <aside className="premium-controls" aria-label="Prévisualisation privée">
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
        <button
          role="switch"
          aria-checked="true"
          disabled={switching}
          onClick={async () => {
            setSwitching(true);
            try {
              await queue.current;
              await onToggle();
            } catch {
              setError("Changement impossible. Réessaie.");
              setSwitching(false);
            }
          }}
        >
          Nouvelle interface <span aria-hidden="true">●</span>
        </button>
      </aside>
      {preview && (
        <p className="premium-preview-note">
          Aperçu {mentor ? "Parrain" : "Débutant"} · lecture seule
        </p>
      )}
      <nav className="premium-navigation" aria-label="Navigation principale">
        <span className="premium-desktop-caption">TON ESPACE</span>
        {tabs.map(({ id, label, icon: Icon, screen }) => (
          <button
            key={id}
            data-premium-target={`nav-${id}`}
            aria-current={route.tab === id ? "page" : undefined}
            className={route.tab === id ? "selected" : ""}
            onClick={() => navigate(id, screen)}
          >
            <Icon size={22} strokeWidth={route.tab === id ? 2.3 : 1.7} />
            <span>{label}</span>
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
              aria-label="Masquer la reprise du tutoriel"
              onClick={() => setResumeHidden(true)}
            >
              ×
            </button>
          </div>
        )}
        {route.tab === "home" && route.screen === "home" ? (
          <section
            className="premium-home"
            aria-labelledby="premium-home-title"
          >
            <div className="premium-welcome">
              <span>TON PROCHAIN CAP</span>
              <h1 id="premium-home-title">
                Bonjour, {name.split(" ")[0]}
                <span>↗</span>
              </h1>
              <p>Un peu d’élan pour tes projets.</p>
            </div>
            <button
              className="premium-feature-card"
              data-premium-target="home-guides"
              onClick={() => goItem("guides")}
            >
              <div className="premium-orbit" aria-hidden="true">
                <BookOpen size={54} />
                <i />
                <i />
              </div>
              <span className="premium-badge">100 % GRATUITS</span>
              <h2>
                Les bons repères.
                <br />
                Au bon endroit.
              </h2>
              <span className="premium-card-action">
                Ouvrir les guides <ArrowUpRight size={20} />
              </span>
            </button>
            <div className="premium-home-grid">
              <button onClick={() => navigate("explore", "marketplace")}>
                <Compass />
                <h2>
                  Une aide
                  <br />
                  qui te correspond.
                </h2>
                <span>
                  Explorer les prestations <ArrowUpRight size={18} />
                </span>
              </button>
              <button onClick={() => navigate("wallet", "credits")}>
                <CreditCoin />
                <strong>{balance.toLocaleString("fr-FR")}</strong>
                <span>crédits disponibles</span>
                <b>
                  Recharger <Plus size={17} />
                </b>
              </button>
            </div>
            <div className="premium-heading">
              <h2>À portée de main</h2>
            </div>
            <div className="premium-quick-actions">
              <button onClick={() => goItem("requests")}>
                <Layers />
                <span>Mes demandes</span>
                <ChevronRight />
              </button>
              {mentor && (
                <button onClick={() => goItem("services")}>
                  <Plus />
                  <span>Mes prestations</span>
                  <ChevronRight />
                </button>
              )}
              <button data-premium-target="home-tutorial" onClick={start}>
                <Play />
                <span>Prendre ses repères</span>
                <ChevronRight />
              </button>
              <a href={discordUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle />
                <span>Le Discord Mentora</span>
                <ArrowUpRight />
              </a>
            </div>
          </section>
        ) : route.tab === "explore" &&
          ["marketplace", "home", "discover"].includes(route.screen) ? (
          <section className="premium-explore">
            <div className="premium-title">
              <span>LES BONNES RENCONTRES</span>
              <h1>Explore.</h1>
            </div>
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
            <div className="premium-title">
              <span>CHAQUE PROJET COMMENCE ICI</span>
              <h1>Portefeuille.</h1>
            </div>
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
                    realPreview
                  />
                )}
              </div>
            )}
          </section>
        ) : route.tab === "profile" && route.screen === "profile" ? (
          <section className="premium-profile">
            <div className="premium-title">
              <span>À TON IMAGE</span>
              <h1>Ton profil.</h1>
            </div>
            {shownProfile && (
              <MentorProfileCard
                profile={shownProfile}
                own={!preview}
                onEdit={preview ? undefined : () => goItem("edit")}
              />
            )}
            <div className="premium-quick-actions">
              <button onClick={() => goItem("edit")}>
                <UserRound />
                <span>Modifier mon profil</span>
                <ChevronRight />
              </button>
              {mentor && (
                <button onClick={() => goItem("services")}>
                  <Layers />
                  <span>Mes prestations</span>
                  <ChevronRight />
                </button>
              )}
              <button onClick={() => goItem("requests")}>
                <Check />
                <span>Mes demandes</span>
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
            <h2 data-premium-target="profile-help">Aide et guides</h2>
            <div className="premium-quick-actions">
              <button onClick={start}>
                <Play />
                <span>Visite guidée</span>
                <ChevronRight />
              </button>
              <button onClick={() => goItem("guides")}>
                <BookOpen />
                <span>Guides gratuits</span>
                <ChevronRight />
              </button>
              <button onClick={() => goItem("faq")}>
                <HelpCircle />
                <span>FAQ</span>
                <ChevronRight />
              </button>
              <button onClick={() => goItem("help")}>
                <Play />
                <span>Tutoriels</span>
                <ChevronRight />
              </button>
              <a href="/#blog">
                <BookOpen />
                <span>Blog Mentora</span>
                <ArrowUpRight />
              </a>
              <a href={discordUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle />
                <span>Discord</span>
                <ArrowUpRight />
              </a>
              <button onClick={() => goItem("legalGuide")}>
                <Shield />
                <span>Mentions légales et conditions</span>
                <ChevronRight />
              </button>
            </div>
            {!preview && (
              <>
                <h2>Administration</h2>
                <div className="premium-quick-actions">
                  <button
                    onClick={() => goItem("admin", { adminTab: "overview" })}
                  >
                    <Shield />
                    <span>Administration</span>
                    <ChevronRight />
                  </button>
                  <button
                    onClick={() =>
                      goItem("settings", { settingsSection: "general" })
                    }
                  >
                    <Settings />
                    <span>Préférences et apparence</span>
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
            <button
              className="premium-back"
              onClick={() =>
                navigate(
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
              <ArrowLeft size={18} /> Retour
            </button>
            {[
              "edit",
              "settings",
              "following",
              "requests",
              "admin",
              "faq",
              "help",
              "pairs",
              "tasks",
            ].includes(route.screen) ? (
              <div className="premium-legacy" inert={!!preview}>
                {legacy}
              </div>
            ) : route.screen === "services" ? (
              <AdminMonetization dedicated initialTab="services" realPreview />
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
