export type CharacterId =
  | 'luke'
  | 'jamie'
  | 'ryu'
  | 'ken'
  | 'chunli'
  | 'cammy'
  | 'juri'
  | 'deejay'
  | 'guile'
  | 'akuma'
  | 'ed'
  | 'rashid'
  | 'kimberly'
  | 'marisa'
  | 'manon'
  | 'lily'
  | 'jp'
  | 'zangief'
  | 'blanka'
  | 'ehonda'
  | 'dhalsim'
  | 'aki'
  | 'terry'
  | 'mai'
  | 'elena'
  | 'bison'
  | 'sagat'
  | 'viper'
  | 'alex'
  | 'ingrid'
  | 'yasmine'
  | 'arjun';

export type RosterSeason = 'base' | 'y1' | 'y2' | 'y3' | 'y4';

export interface CharacterSummary {
  id: CharacterId;
  name: string;
  nameZh: string;
  season: RosterSeason;
  dashFrames: number;
  backdashFrames: number;
  jumpTotalFrames: number;
}

export type MoveCategory =
  | 'normal'
  | 'command_normal'
  | 'target_combo'
  | 'special'
  | 'super'
  | 'throw'
  | 'system';

export interface MoveData {
  id: string;
  name: string;
  nameZh: string;
  input: string;
  category: MoveCategory;
  startup: number;
  active: number;
  activeDisplay?: string; // Raw FAT multi-hit active string, e.g. "2(3)2" or "2*3"
  activeFrames?: number[]; // Exact 1-indexed active frame numbers for multi-hit moves (e.g. [16,17,21,22])
  lastHitActiveStart?: number; // 1-indexed first active frame of the final hit in a multi-hit move
  recovery: number; // recovery on hit/block (e.g. 11 for Ryu 5MP)
  recoveryWhiff?: number; // recovery on whiff when whiff penalty applies (e.g. 13 for Ryu 5MP)
  total: number; // total whiff frames
  totalHit?: number; // total frames on hit/block when different from whiff total
  onBlock: number;
  onHit: number;
  onPC?: number; // Punish counter
  damage?: number;
  isCrumple?: boolean; // Causes Crumple on hit
  isKnockdown?: boolean; // Causes standard Knockdown on hit
  kdAdvantage?: number; // normal wakeup KD adv
  kdAdvantagePC?: number; // PC KD adv
  driveCost?: number; // 2 for OD moves
  saCost?: number; // 1, 2, 3 for SA
  requiresResource?: boolean; // True if requires Denjin, Fuha, Drink, etc.
  resourceNameZh?: string; // e.g. "电刃练气", "风破存豆", "绝品酒"
  isFollowUp?: boolean; // True for TC 2nd/3rd hits, rekka follow-ups, stance attacks
  isAirMove?: boolean; // True for jumping/aerial moves
  isNonHitting?: boolean; // True for stances, charges, drinks, teleports, counters/parries
  isNonBlockable?: boolean; // True when FAT has no block frame data
  isTravelingProjectile?: boolean; // True for moving projectiles
  isRapidCancel?: boolean;
  rapidCancelFrames?: number; // Exact RE Engine frames consumed before chained follow-up starts (_StartFrame + 1)
  rapidCancelWindowEnd?: number; // End of RE Engine rapid cancel window (_EndFrame)
  rapidCancelTargets?: string[]; // Exact valid chained target inputs
  rapidCancelFramesByTarget?: Record<string, number>; // Per-target cancel frames
  chainedStartup?: number; // Chained (_B) variant startup
  chainedTotal?: number; // Chained (_B) variant total frames
  chainedRapidCancelFrames?: number; // Frames consumed by _B variant when chained into _C
  chainedRapidCancelFramesByTarget?: Record<string, number>;
  isSpecialCancel?: boolean;
  isDriveRushCancel?: boolean;
  forwardDistance?: number; // Exact RE Engine net horizontal displacement (meters, +forward / -backward)
  rapidCancelForwardDistance?: number; // Exact displacement (meters) up to rapidCancelFrames when chained
  notes?: string;
}

export interface KnockdownSituation {
  id: string;
  characterId: CharacterId;
  name: string;
  nameZh: string;
  input: string;
  adv: number; // KD frame advantage
  type: 'normal' | 'corner' | 'pc' | 'super' | 'safejump' | 'throw' | 'custom';
  distance: 'point_blank' | 'close' | 'mid' | 'far';
  description: string;
  tags: string[];
}

export interface FrameKillAction {
  id: string;
  name: string;
  nameZh: string;
  input: string;
  totalFrames: number;
  actionType: 'dash' | 'backdash' | 'whiff_normal' | 'whiff_special' | 'whiff_throw' | 'jump' | 'drive_rush' | 'walk' | 'chain_whiff';
  startup?: number;
  active?: number;
  recovery?: number;
  recoveryWhiff?: number;
  isRapidCancel?: boolean;
  rapidCancelFrames?: number;
  rapidCancelWindowEnd?: number;
  rapidCancelTargets?: string[];
  rapidCancelFramesByTarget?: Record<string, number>;
  chainedStartup?: number;
  chainedTotal?: number;
  chainedRapidCancelFrames?: number;
  chainedRapidCancelFramesByTarget?: Record<string, number>;
  forwardDistance?: number; // Exact RE Engine net horizontal displacement (meters, +forward / -backward)
  rapidCancelForwardDistance?: number; // Exact displacement (meters) when rapid-cancelled into next action
  note?: string;
}

export interface SequenceSpentInfo {
  totalSpent: number;
  durations: number[];
  isRapidCancelled: boolean[];
  chainedFromPrev: boolean[];
  cancelledIntoNext: boolean[];
  hasRapidCancel: boolean;
}

export type PracticalityRating = 'S_PRO' | 'A_STABLE' | 'B_METER_EXPENSIVE' | 'IMPRACTICAL';

export interface MeatyCalculation {
  targetMove?: MoveData;
  kdAdvantage: number;
  spentFrames: number;
  remainingAdvantage: number; // kdAdv - spentFrames
  gapBeforeHit: number; // 0 = hits frame 1 on wakeup, > 0 = gap in frames
  activeFrameHit: number; // 1 = 1st active frame, 2 = 2nd active frame, etc.
  effectiveOnBlock: number; // onBlock + bonus
  effectiveOnHit: number; // onHit + bonus
  effectiveOnPC: number; // onPC or onHit + bonus + 4
  isCrumpleOnHit: boolean;
  isKnockdownOnHit: boolean;
  kdAdvantageOnHit?: number;

  // Tactical Evaluation
  isFrame1Meaty: boolean;
  isMeatyActiveFrameBonus: boolean;
  isMeatyThrow: boolean;
  isSafeJump: boolean;
  isPlusOnBlock: boolean;
  hasRapidCancelChain?: boolean;

  // Resource Consumption
  driveCost: number;
  saCost: number;
  requiresSpecialResource: boolean;
  specialResourceNameZh?: string;
  usesAnyResource: boolean;

  // Practicality & Distance Analysis
  hasForwardDash: boolean;
  hasForwardJump: boolean;
  hasForwardMovement: boolean;
  forwardDistance: number; // Exact real net horizontal displacement of frame-kill sequence (meters)
  forwardMovementScore: number; // Real forward displacement in meters (aligned with forwardDistance)
  hasBackdash: boolean;
  isImpractical: boolean;
  practicalityRating: PracticalityRating;

  score: number; // 0 to 100 recommendation rating
  tacticalType: 'frame1_meaty' | 'stealth_plus' | 'strike_throw' | 'safe_jump' | 'frame_trap' | 'loose';
}

export interface FrameKillSolution {
  id: string;
  actions: FrameKillAction[];
  sequenceInfo: SequenceSpentInfo;
  totalFrames: number;
  calculation: MeatyCalculation;
  driveCost: number;
  practicalityRating: PracticalityRating;
  hasRapidCancel?: boolean;
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  nameZh: string;
  title: string;
  archetype: string;
  avatar: string;
  themeColor: string;
  gradient: string;
  dashFrames: number;
  backdashFrames: number;
  jumpTotalFrames: number;
  forwardWalkSpeed: number;
  backwardWalkSpeed: number;
  dashDistance?: number; // Exact RE Engine forward dash displacement (meters)
  backdashDistance?: number; // Exact RE Engine backdash displacement (meters, negative)
  forwardJumpDistance?: number; // Exact forward jump horizontal displacement (meters)
  moves: MoveData[];
  knockdowns: KnockdownSituation[];
  systemKills: FrameKillAction[];
}
