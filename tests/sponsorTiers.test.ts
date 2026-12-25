import { describe, expect, it } from 'vitest';
import { resolveSponsorTier, sponsorTierLabel } from '../utils/sponsorTiers';

const TIERS = [
    { id: 't1', name: 'Visionário (Platina)' },
    { id: 't2', name: 'Benemérito (Ouro)' },
    { id: 't4', name: 'Institucional' },
];

describe('sponsor levels', () => {
    it('finds a level by id or by name', () => {
        expect(sponsorTierLabel(TIERS, 't2')).toBe('Benemérito (Ouro)');
        expect(resolveSponsorTier(TIERS, 'institucional')?.id).toBe('t4');
    });

    it('shows the Portuguese level for an older record in English', () => {
        expect(sponsorTierLabel(TIERS, 'gold')).toBe('Benemérito (Ouro)');
        expect(resolveSponsorTier(TIERS, 'institutional')?.id).toBe('t4');
    });

    it('never shows the English word, even without a matching level', () => {
        expect(sponsorTierLabel([], 'gold')).toBe('Ouro');
        expect(sponsorTierLabel(TIERS, 'silver')).toBe('Prata');
    });

    it('keeps a level nobody knows and marks an empty one', () => {
        expect(sponsorTierLabel(TIERS, 'Amigo')).toBe('Amigo');
        expect(sponsorTierLabel(TIERS, undefined)).toBe('—');
    });
});
