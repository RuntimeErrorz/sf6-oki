import type { CharacterId, CharacterProfile } from '../../types';
import { lukeData } from './luke';

export { CHARACTER_ROSTER, CHARACTER_SUMMARY_MAP } from './roster';

export const DEFAULT_CHARACTER: CharacterProfile = lukeData;

const profileCache = new Map<CharacterId, CharacterProfile>([['luke', lukeData]]);

const CHARACTER_LOADERS: Record<CharacterId, () => Promise<CharacterProfile>> = {
  luke: () => Promise.resolve(lukeData),
  jamie: () => import('./jamie').then((m) => m.jamieData),
  manon: () => import('./manon').then((m) => m.manonData),
  kimberly: () => import('./kimberly').then((m) => m.kimberlyData),
  marisa: () => import('./marisa').then((m) => m.marisaData),
  lily: () => import('./lily').then((m) => m.lilyData),
  jp: () => import('./jp').then((m) => m.jpData),
  juri: () => import('./juri').then((m) => m.juriData),
  deejay: () => import('./deejay').then((m) => m.deejayData),
  cammy: () => import('./cammy').then((m) => m.cammyData),
  ryu: () => import('./ryu').then((m) => m.ryuData),
  ehonda: () => import('./ehonda').then((m) => m.ehondaData),
  blanka: () => import('./blanka').then((m) => m.blankaData),
  guile: () => import('./guile').then((m) => m.guileData),
  ken: () => import('./ken').then((m) => m.kenData),
  chunli: () => import('./chunli').then((m) => m.chunliData),
  zangief: () => import('./zangief').then((m) => m.zangiefData),
  dhalsim: () => import('./dhalsim').then((m) => m.dhalsimData),
  rashid: () => import('./rashid').then((m) => m.rashidData),
  aki: () => import('./aki').then((m) => m.akiData),
  ed: () => import('./ed').then((m) => m.edData),
  akuma: () => import('./akuma').then((m) => m.akumaData),
  bison: () => import('./bison').then((m) => m.bisonData),
  terry: () => import('./terry').then((m) => m.terryData),
  mai: () => import('./mai').then((m) => m.maiData),
  elena: () => import('./elena').then((m) => m.elenaData),
  sagat: () => import('./sagat').then((m) => m.sagatData),
  viper: () => import('./viper').then((m) => m.viperData),
  alex: () => import('./alex').then((m) => m.alexData),
  ingrid: () => import('./ingrid').then((m) => m.ingridData),
  yasmine: () => import('./yasmine').then((m) => m.yasmineData),
  arjun: () => import('./arjun').then((m) => m.arjunData),
};

export function getCachedCharacterProfile(id: CharacterId): CharacterProfile | undefined {
  return profileCache.get(id);
}

export async function loadCharacterProfile(id: CharacterId): Promise<CharacterProfile> {
  const cached = profileCache.get(id);
  if (cached) return cached;
  const profile = await CHARACTER_LOADERS[id]();
  profileCache.set(id, profile);
  return profile;
}
