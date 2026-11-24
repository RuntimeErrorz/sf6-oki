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
  lastHitActiveStart?: number; // 1-indexed first active frame of the final hit in a multi-hit move (e.g. 22 for Ryu 6HP "2*3" st=20)
  recovery: number; // recovery on hit/block (e.g. 11 for Ryu 5MP)
  recoveryWhiff?: number; // recovery on whiff when whiff penalty applies (e.g. 13 for Ryu 5MP)
  total: number; // total whiff frames: FAT whiff total (or (startup - 1) + active + recovery)
  totalHit?: number; // total frames on hit/block when different from whiff total
  onBlock: number;
  onHit: number;
  onPC?: number; // Punish counter
  damage?: number;
  isCrumple?: boolean; // Causes Crumple (蹒跚软倒) on hit
  isKnockdown?: boolean; // Causes standard Knockdown (倒地) on hit
  kdAdvantage?: number; // normal wakeup KD adv
  kdAdvantagePC?: number; // PC KD adv
  kdAdvantageCorner?: number;
  driveCost?: number; // 2 for OD moves
  saCost?: number; // 1, 2, 3 for SA
  requiresResource?: boolean; // True if requires Denjin, Fuha, Drink, etc.
  resourceNameZh?: string; // e.g. "电刃练气", "风破存豆", "绝品酒"
  isFollowUp?: boolean; // True for TC 2nd/3rd hits, rekka follow-ups, stance attacks (cannot whiff standalone)
  isAirMove?: boolean; // True for jumping/aerial moves
  isNonHitting?: boolean; // True for stances, charges, drinks, teleports, counters/parries (not meaty strike attacks)
  isNonBlockable?: boolean; // True when FAT has no block frame data (e.g. anti-air-only moves, traps, counters)
  isTravelingProjectile?: boolean; // True for moving projectiles (Sand Blast, Kikoken, Saihasho, etc.) whose meaty timing depends on spacing & travel speed
  isRapidCancel?: boolean;
  rapidCancelFrames?: number; // Exact RE Engine frames consumed before chained follow-up starts (_StartFrame + 1)
  rapidCancelWindowEnd?: number; // End of RE Engine rapid cancel window (_EndFrame)
  rapidCancelTargets?: string[]; // Exact valid chained target inputs (e.g. ['5LP','2LP','2LK'])
  rapidCancelFramesByTarget?: Record<string, number>; // Per-target cancel frames (e.g. Dhalsim 5LP -> 2LP:11f, 5LP:12f)
  chainedStartup?: number; // Chained (_B) variant startup (e.g. Zangief 5LP: 4f vs standalone 7f)
  chainedTotal?: number; // Chained (_B) variant total frames (e.g. Zangief 5LP: 15f vs standalone 18f)
  chainedRapidCancelFrames?: number; // Frames consumed by _B variant when chained into _C (3-hit chain)
  chainedRapidCancelFramesByTarget?: Record<string, number>;
  isSpecialCancel?: boolean;
  isDriveRushCancel?: boolean;
  notes?: string;
  isSafeJumpStarter?: boolean;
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
  rapidCancelDuration?: number;
  note?: string;
}

export interface MeatyCalculation {
  targetMove: MoveData;
  kdAdvantage: number;
  spentFrames: number;
  remainingAdvantage: number; // kdAdv - spentFrames
  gapBeforeHit: number; // 0 = hits frame 1 on wakeup, > 0 = gap in frames
  activeFrameHit: number; // 1 = 1st active frame, 2 = 2nd active frame (偷1帧), etc.
  effectiveOnBlock: number; // onBlock + (activeFrameHit - 1)
  effectiveOnHit: number; // onHit + (activeFrameHit - 1)
  effectiveOnPC: number; // onPC or onHit + (activeFrameHit - 1) + 4
  isCrumpleOnHit: boolean; // Causes Crumple (蹒跚软倒) on hit
  isKnockdownOnHit: boolean; // Hits into Knockdown (倒地)
  kdAdvantageOnHit?: number; // Resulting KD adv if it knocks down
  
  // Tactical Evaluation
  isFrame1Meaty: boolean; // Exact wakeup frame 1 hit
  isMeatyActiveFrameBonus: boolean; // activeFrameHit > 1 (偷到帧)
  beats4fMash: boolean; // Gap <= 3 or Frame 1 Meaty
  beatsJump: boolean; // Frame 1 meaty or gap < 4
  beatsWakeupThrow: boolean; // Frame 1 meaty hits before throw startup
  isMeatyThrow: boolean; // Target is throw and connects on wakeup frame 2 (SF6 1f wakeup throw invul accounted for)
  isSafeJump: boolean; // For jump setups: safe against 9f/10f/11f reversals
  isPlusOnBlock: boolean; // effectiveOnBlock > 0
  hasRapidCancelChain?: boolean; // Sequence utilizes light rapid cancel chain
  
  // Resource Consumption
  driveCost: number; // 0 = Meterless, 1 = Drive Rush, 2 = OD Move, 3 = Drive Rush + OD
  saCost: number; // 0 = No SA, 1 = SA1, 2 = SA2, 3 = SA3
  requiresSpecialResource: boolean; // True if requires Denjin Charge, Fuha Stock, Drink Level, etc.
  specialResourceNameZh?: string; // e.g. "电刃练气", "风破存豆", "绝品酒"
  usesAnyResource: boolean; // driveCost > 0 || saCost > 0 || requiresSpecialResource
  resourceBadgeZh: string; // e.g. "🟢 0资源消耗", "⚡ 2格斗气", "⚡ 2格斗气 · 需电刃练气"

  // Practicality & Distance Analysis
  hasForwardDash: boolean; // Contains 66 dash to close midscreen knockback
  hasForwardJump: boolean; // Contains 9 forward empty jump
  hasForwardMovement: boolean; // Contains forward movement (66 dash, 9 forward jump, or drive rush)
  forwardMovementScore: number; // Cumulative displacement score (e.g. forward jump = 1.5, forward dash = 1.0 each)
  hasBackdash: boolean; // Contains 44 backdash
  isImpractical: boolean; // e.g. contains forward dash + backdash
  reachesInMidscreen: boolean; // False if mid/far knockback without dash
  positionSuitability: 'midscreen_and_corner' | 'corner_only';
  practicalityRating: 'S_PRO' | 'A_STABLE' | 'B_METER_EXPENSIVE' | 'CORNER_ONLY' | 'IMPRACTICAL';
  practicalityBadgeZh: string;
  practicalityReasonZh: string;

  // Tactical ratings
  score: number; // 0 to 100 recommendation rating
  tacticalType: 'frame1_meaty' | 'stealth_plus' | 'strike_throw' | 'safe_jump' | 'frame_trap' | 'loose';
  tacticalSummary: string;
  tacticalSummaryZh: string;
  risksZh: string[];
  strengthsZh: string[];
}

export interface FrameKillSolution {
  id: string;
  actions: FrameKillAction[];
  totalFrames: number;
  calculation: MeatyCalculation;
  driveCost: number;
  practicalityRating: 'S_PRO' | 'A_STABLE' | 'B_METER_EXPENSIVE' | 'CORNER_ONLY' | 'IMPRACTICAL';
  practicalityBadgeZh: string;
  hasRapidCancel?: boolean;
}

export interface OkiSetupRecipe {
  id: string;
  characterId: CharacterId;
  title: string;
  titleZh: string;
  kdStarterName: string;
  kdAdv: number;
  position: 'midscreen' | 'corner' | 'any';
  frameKillSequence: FrameKillAction[];
  meatyAttack: MoveData;
  meatyActiveFrame: number;
  resultingAdvOnBlock: number;
  resultingAdvOnHit: number;
  category: 'strike_throw' | 'plus_on_block' | 'safe_jump' | 'shimmy' | 'auto_time' | 'corner_carry';
  tags: string[];
  descriptionZh: string;
  detailedAnalysisZh: string;
  verifiedBy: string; // e.g. "FAT (Frame Assistant Tool) Verified"
}

export interface SpecialRule {
  id: string;
  characterId: CharacterId | 'all';
  moveId?: string;
  moveNameZh: string;
  ruleTitleZh: string;
  type: 'rapid_cancel_exception' | 'special_cancel_breakdown' | 'frame_override' | 'mechanic_note';
  descriptionZh: string;
  frameBreakdownZh?: string; // e.g. "23 + 10 + 16"
  engineImpactZh: string;
  recordedBy: string; // e.g. "玩家口述特殊记录 (User Custom Specification)"
  date: string;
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
  dashFrames: number; // e.g. 19
  backdashFrames: number; // e.g. 23
  jumpTotalFrames: number; // e.g. 45 (4 prejump + 37 air + 4 landing)
  forwardWalkSpeed: number; // pixels/frames normalized
  backwardWalkSpeed: number;
  moves: MoveData[];
  knockdowns: KnockdownSituation[];
  systemKills: FrameKillAction[];
  recipes: OkiSetupRecipe[];
  specialRules?: SpecialRule[];
}
