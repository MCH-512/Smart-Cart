import type { FamilyProfile, ProfileId } from '../types';

export const HERO_IMAGE = '/src/assets/images/hero_smartcart_market_1796653905021.jpg';
export const PRODUCE_SHOWCASE_IMAGE = '/src/assets/images/cat_fresh_produce_1796653906035.jpg';

export const FAMILY_PROFILES: FamilyProfile[] = [
  {
    id: 'papa_mahmoud',
    name: 'Papa Mahmoud',
    roleLabel: 'Chef de famille',
    avatar: '/src/assets/images/avatar_papa_mahmoud_1796653905095.jpg',
    accentColor: '#2563EB',
    accentBg: 'bg-blue-50 dark:bg-blue-950/40',
    accentRing: 'ring-blue-500',
    accentText: 'text-blue-700 dark:text-blue-300',
  },
  {
    id: 'maman_darine',
    name: 'Maman Darine',
    roleLabel: 'Cheffe de famille',
    avatar: '/src/assets/images/avatar_maman_darine_1796653905539.jpg',
    accentColor: '#4A6728',
    accentBg: 'bg-olive-50 dark:bg-olive-950/40',
    accentRing: 'ring-olive-600',
    accentText: 'text-olive-700 dark:text-olive-300',
  },
  {
    id: 'douaa',
    name: 'Douaa',
    roleLabel: 'Fille',
    avatar: '/src/assets/images/avatar_douaa_1796653905784.jpg',
    accentColor: '#F97316',
    accentBg: 'bg-orange-50 dark:bg-orange-950/40',
    accentRing: 'ring-orange-500',
    accentText: 'text-orange-700 dark:text-orange-300',
  },
  {
    id: 'malek',
    name: 'Malek',
    roleLabel: 'Fils',
    avatar: '/src/assets/images/avatar_malek_1796653906331.jpg',
    accentColor: '#0EA5E9',
    accentBg: 'bg-sky-50 dark:bg-sky-950/40',
    accentRing: 'ring-sky-500',
    accentText: 'text-sky-700 dark:text-sky-300',
  },
];

export function getProfileById(id: ProfileId): FamilyProfile {
  return FAMILY_PROFILES.find((p) => p.id === id) || FAMILY_PROFILES[0];
}
