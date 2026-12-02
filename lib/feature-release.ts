// New features are beta by default. Promote to stable after validation.
// Existing functionality remains available; never use this to bypass role/admin checks.
export const featureReleases: Record<string, "beta" | "stable"> = {
  memberProfiles: "stable", // Explicit public release requested by the owner.
  mentorActivity: "stable", // Explicit public release requested by the owner.
  ambassadors: "beta",
  promoAffiliations: "beta",
  memberUiV2: "stable", // Public release of the new interface requested by the owner (2026-12-02); the legacy switch stays available.
  blog: "stable", // Public reading explicitly released by the owner; CMS stays principal-only.
  discordAccount: "stable",
  community: "stable",
  guides: "stable",
  commerce: "stable",
  mobileExtras: "beta",
  privateMessaging: "beta",
  communityChannels: "beta",
  communityReplies: "beta",
  communityEditing: "beta",
  onboardingV2: "stable",
  betaFeedback: "beta",
};
export function featureAvailable(feature: string, betaTester: boolean) {
  return featureReleases[feature] === "stable" || betaTester;
}
