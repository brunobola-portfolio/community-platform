/** Minimal shape shared by the admin form list and the full SponsorTier record. */
export interface TierLike {
  id: string;
  name: string;
}

/** Names older records used for a level, before levels were written by each association. */
const OLD_NAMES: Record<string, string> = {
  platinum: 'Platina', gold: 'Ouro', silver: 'Prata', bronze: 'Bronze', institutional: 'Institucional',
};

/**
 * Sponsors store the tier id, but records seeded or edited before the admin
 * form settled on ids may hold the display name instead. Both resolve here so
 * the backoffice and the public portal always show the same label. Records
 * older still hold an English name: it finds the level that carries that word.
 */
export function resolveSponsorTier<T extends TierLike>(tiers: T[], value?: string): T | undefined {
  if (!value) return undefined;
  const needle = value.trim().toLowerCase();
  const oldName = OLD_NAMES[needle]?.toLowerCase();
  return (
    tiers.find(tier => String(tier.id).toLowerCase() === needle) ??
    tiers.find(tier => tier.name.toLowerCase() === needle) ??
    (oldName ? tiers.find(tier => tier.name.toLowerCase().includes(oldName)) : undefined)
  );
}

/** Display label for a stored tier value, falling back to the raw value. */
export function sponsorTierLabel(tiers: TierLike[], value?: string): string {
  return resolveSponsorTier(tiers, value)?.name ?? OLD_NAMES[value?.trim().toLowerCase() ?? ''] ?? value ?? '—';
}
