// Programme bêta supprimé à la demande du propriétaire (2026-12-14) : toutes les fonctionnalités sont ouvertes à tous.
// Existing functionality remains available; never use this to bypass role/admin checks.
export const featureReleases: Record<string, "beta" | "stable"> = {
  memberProfiles: "stable", // Explicit public release requested by the owner.
  mentorActivity: "stable", // Explicit public release requested by the owner.
  ambassadors: "stable",
  promoAffiliations: "stable",
  memberUiV2: "stable", // Public release of the new interface requested by the owner (2026-12-02); the legacy switch stays available.
  blog: "stable", // Public reading explicitly released by the owner; CMS stays principal-only.
  discordAccount: "stable",
  community: "stable",
  guides: "stable",
  commerce: "stable",
  mobileExtras: "stable",
  privateMessaging: "stable",
  communityChannels: "stable",
  communityReplies: "stable",
  communityEditing: "stable",
  onboardingV2: "stable",
  betaFeedback: "stable",
};
export function featureAvailable(feature: string, betaTester: boolean) {
  void feature; void betaTester;
  return true;
}
