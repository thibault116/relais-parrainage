import {
  Bell, BookOpen, Bookmark, CheckCircle2, CircleHelp, Flag, FlaskConical, Glasses, Home, Inbox,
  Layers, Menu, MessageCircle, NotebookPen, Plus, Rocket, Search, Settings,
  Shield, Target, TrendingUp, UserRound, Users, type LucideIcon,
} from "lucide-react";
import { DiscordLogo } from "./discord-logo";

export type WorkspaceTarget = {
  screen: string;
  href?: string;
  settingsSection?: string;
  adminTab?: string;
  network?: string;
};

export type WorkspaceItem = WorkspaceTarget & {
  label: string;
  icon: LucideIcon | typeof DiscordLogo;
  external?: "discord";
  keywords?: string;
};

export const workspaceMain: WorkspaceItem[] = [
  { label: "Accueil", icon: Home, screen: "home" },
  { label: "Prestations", icon: Layers, screen: "marketplace" },
  { label: "Communauté", icon: Users, screen: "community" },
  { label: "Messages", icon: MessageCircle, screen: "messages" },
];

export function workspaceGroups(mentor: boolean, moderator: boolean, owner: boolean, extras: boolean, discordAccount=false) {
  const groups: { title: string; items: WorkspaceItem[] }[] = [
    {
      title: "Général",
      items: [
        {label:"Demandes",icon:Inbox,screen:"requests"},
        {label:"Crédits",icon:Layers,screen:"credits"},

        {label:"Gérer mon profil",icon:UserRound,screen:"edit"},
        {label:"Guides",icon:BookOpen,screen:"guides",keywords:"ressources gratuites achat revente matériel photos annonces sourcing"},
        ...(mentor?[{label:"Mes prestations",icon:Layers,screen:"services"}]:[]),
        ...((mentor||owner)?[{label:owner?"Wallet":"Rémunération",icon:TrendingUp,screen:"payouts"}]:[]),
      ],
    },
    {
      title: "Paramètres",
      items: [
        { label: "Général", icon: Settings, screen: "settings", settingsSection: "general", keywords: "langue thème apparence bêta installer" },
        ...(discordAccount?[{label:"Compte Discord",icon:DiscordLogo,screen:"settings",settingsSection:"discord",keywords:"connexion rôles région discord"}]:[]),
        { label: "Sécurité", icon: Shield, screen: "settings", settingsSection: "security", keywords: "mot de passe password" },
        { label: "Notifications", icon: Bell, screen: "settings", settingsSection: "notifications", keywords: "push email" },
      ],
    },
  ];
  if (moderator || owner) {
    const tabs: [string, string, WorkspaceItem["icon"]][] = [
      ["overview", "Vue d’ensemble", Layers],
      ["accounts", "Comptes", Users],
      ...(owner ? [] : [["verification", "Dossiers parrains", Shield] as [string, string, WorkspaceItem["icon"]]]),
      ["reports", "Signalements", Flag],
      ["ratings", "Avis", CheckCircle2],
      ["suggestions", "Suggestions", Plus],
      ["emails", "E-mails", Inbox],
      ["settings", "Paramètres plateforme", Settings],
    ];
    if (owner) tabs.push(
      ["discord", "Discord", DiscordLogo],
      ["blog", "Blog", NotebookPen],
      ["withdrawals", "Retraits", TrendingUp],
      ["ambassadors", "Ambassadeurs", Users],
      ["promotions", "Codes promo & Affiliations", Users],
    );
    groups.push({ title: "Administration", items: tabs.map(([adminTab, label, icon]) => ({ label, icon, screen: "admin", adminTab })) });
    // Juste après la vue d'ensemble : ce sont les deux écrans les plus ouverts par le compte principal.
    if (owner) groups[groups.length - 1].items.splice(1, 0,
      { label: "Bino", icon: Glasses, screen: "bino", keywords: "mascotte questions réponses phrases répliques" },
      { label: "Atelier", icon: FlaskConical, screen: "atelier", keywords: "essais vérifier sécurité mesure" },
    );
  }
  groups.push({
    title: "Aide et à propos",
    items: [
      { label: "FAQ", icon: CircleHelp, screen: "faq" },
      {label:"Blog",icon:NotebookPen,screen:"blog",href:"/blog"},
      { label: "Tutoriels", icon: NotebookPen, screen: "help" },
      { label: "Notre Discord", icon: DiscordLogo, screen: "discord", external: "discord" },
      ...(owner ? [{ label: "Mentions légales, CGU et CGV", icon: NotebookPen, screen: "legalGuide" }] : []),
    ],
  });
  return groups;
}

export const workspaceProfile: WorkspaceItem[] = [
  { label: "Mon profil", icon: UserRound, screen: "profile" },
  { label: "Modifier mon profil", icon: NotebookPen, screen: "edit" },
  { label: "Abonnés et abonnements", icon: Users, screen: "following" },
  { label: "Profils enregistrés", icon: Bookmark, screen: "saved" },
  { label: "Mes notifications", icon: Bell, screen: "notifications" },
];

export const workspaceRoutes: Record<string, [string, string?]> = {
  home: ["directory"],
  discover: ["directory"],
  edit: ["profile", "edit"],
  settings: ["profile", "appearance"],
  help: ["help"],
  faq: ["faq"],
  requests: ["profile", "requests"],
  pairs: ["profile", "accompaniments"],
  tasks: ["profile", "tasks"],
  following: ["profile", "following"],
  admin: ["moderation"],
};

export const desktopExperienceScreens = new Set([
  "marketplace", "profile", "saved", "notifications", "notes", "messages",
  "ambassador", "community", "guides", "legalGuide", "joinOffers", "billing", "credits", "services", "payouts", "admin-menu", "atelier", "bino",
]);

// Preserve links shared before the marketplace had its own destination.
export function memberScreen(screen: string, services = "") {
  return screen === "discover" ? (services === "1" ? "marketplace" : "home") : screen;
}
