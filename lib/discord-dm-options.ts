/** Choices shown in the settings. Kept apart from the server code so the page can import them. */
export const dmCategories = [
  { id: "requests", label: "Demandes et accompagnements" },
  { id: "services", label: "Prestations" },
  { id: "messages", label: "Messages privés" },
  { id: "mentions", label: "Mentions dans la communauté" },
  { id: "tasks", label: "Tâches" },
  { id: "account", label: "Compte, crédits et retraits" },
];
export function dmCategory(kind: string) {
  if (kind === "service_message") return "services";
  if (kind === "private_message" || kind === "contact_request") return "messages";
  if (kind === "community_mention") return "mentions";
  if (kind.startsWith("task_")) return "tasks";
  if (kind.startsWith("credit_gift") || kind.startsWith("verification") || kind === "bank_withdrawal") return "account";
  return "requests";
}
