import { MoveData, FrameKillAction, MeatyCalculation, FrameKillSolution, CharacterProfile } from '../types';

/**
 * Checks if a move or action is rapid-cancelable (连打取消) based on authoritative FAT + RE Engine data.
 */
export function isRapidCancelable(move?: MoveData | FrameKillAction | null): boolean {
  if (!move) return false;
  return Boolean(move.isRapidCancel);
}

/**
 * Checks if `curr` can legally rapid-cancel (连打取消) directly into `next` on whiff in SF6.
 * Enforces per-move RE Engine / FAT target lists (e.g., A.K.I. 5LP cannot chain into 5LP;
 * Blanka chains among 5LK/2LP/2LK; Dhalsim chains among 5LP/2LP/1LK; Lily among 5LP/5LK/2LP/2LK).
 */
export function canRapidCancelInto(
  curr?: FrameKillAction | MoveData | null,
  next?: FrameKillAction | MoveData | null
): boolean {
  if (!curr || !next) return false;
  if (!isRapidCancelable(curr) || !isRapidCancelable(next)) return false;
  if (curr.rapidCancelTargets && curr.rapidCancelTargets.length > 0) {
    return curr.rapidCancelTargets.includes(next.input);
  }
  return true;
}

/**
 * Returns the exact frame duration of a move when rapid-cancelled into `targetInput`.
 * Derived from Capcom SF6 RE Engine TriggerKey (_StartFrame + 1).
 */
export function getRapidCancelDuration(
  move: MoveData | FrameKillAction,
  targetInput?: string,
  isAlreadyChained: boolean = false
): number {
  const total = 'totalFrames' in move ? move.totalFrames : move.total;
  if (!move.isRapidCancel) return total;

  if (isAlreadyChained) {
    if (targetInput && move.chainedRapidCancelFramesByTarget?.[targetInput] !== undefined) {
      return move.chainedRapidCancelFramesByTarget[targetInput];
    }
    if (move.chainedRapidCancelFrames !== undefined) {
      return move.chainedRapidCancelFrames;
    }
  }

  if (targetInput && move.rapidCancelFramesByTarget?.[targetInput] !== undefined) {
    return move.rapidCancelFramesByTarget[targetInput];
  }
  if (move.rapidCancelFrames !== undefined) {
    return move.rapidCancelFrames;
  }

  return total;
}

/**
 * Calculates the exact frame duration and per-action breakdown of a frame-kill sequence in SF6.
 *
 * Uses Capcom SF6 RE Engine TriggerKey & chained (_B/_C) ActionFrame mechanics:
 * - When action[i] rapid-cancels into action[i+1]:
 *   action[i] runs for exact `rapidCancelFrames` (= TriggerKey._StartFrame + 1, or chainedRapidCancelFrames if i > 0 and chained).
 * - When action[i] is the final hit of a rapid-cancel chain (chained from action[i-1], not cancelled further):
 *   action[i] runs for its chained (_B) variant's `chainedTotal ?? totalFrames`
 *   (e.g., Zangief 5LP_B = 15f vs standalone 18f; 2LP_B = 12f vs standalone 15f; Ryu 5LP_B = 13f).
 * - Example (Ryu, verified against RE Engine & in-game frame meter):
 *   - 5LP > 5LP: 9f + 13f = 22f
 *   - 2LP > 2LP: 10f + 14f = 24f
 *   - 2LP > 2LK: 10f + 16f = 26f
 *   - 5LP > 5LP > 5LP: 9f + 9f + 13f = 31f
 */
export function calculateSequenceSpentFrames(
  actions: FrameKillAction[],
  _characterId?: string
): {
  totalSpent: number;
  durations: number[];
  isRapidCancelled: boolean[];
  chainedFromPrev: boolean[];
  cancelledIntoNext: boolean[];
  hasRapidCancel: boolean;
} {
  if (!actions || actions.length === 0) {
    return {
      totalSpent: 0,
      durations: [],
      isRapidCancelled: [],
      chainedFromPrev: [],
      cancelledIntoNext: [],
      hasRapidCancel: false,
    };
  }

  let totalSpent = 0;
  const durations: number[] = [];
  const isRapidCancelled: boolean[] = [];
  const chainedFromPrev: boolean[] = [];
  const cancelledIntoNext: boolean[] = [];
  let hasRapidCancel = false;

  for (let i = 0; i < actions.length; i++) {
    const act = actions[i];
    const prev = i > 0 ? actions[i - 1] : null;
    const next = i < actions.length - 1 ? actions[i + 1] : null;

    const fromPrev = Boolean(prev && canRapidCancelInto(prev, act));
    const intoNext = Boolean(next && canRapidCancelInto(act, next));

    let duration = act.totalFrames;
    let rapid = false;

    if (intoNext && next) {
      duration = getRapidCancelDuration(act, next.input, fromPrev);
      rapid = true;
      hasRapidCancel = true;
    } else if (fromPrev) {
      duration = act.chainedTotal ?? act.totalFrames;
      rapid = true;
      hasRapidCancel = true;
    }

    durations.push(duration);
    isRapidCancelled.push(rapid);
    chainedFromPrev.push(fromPrev);
    cancelledIntoNext.push(intoNext);
    totalSpent += duration;
  }

  return {
    totalSpent,
    durations,
    isRapidCancelled,
    chainedFromPrev,
    cancelledIntoNext,
    hasRapidCancel,
  };
}

/**
 * Helper to resolve active frame hit & stealth bonus for both contiguous and multi-hit moves.
 */
function evaluateStrikeHitTiming(
  remainingAdv: number,
  targetMove: MoveData
): {
  gapBeforeHit: number;
  activeFrameHit: number;
  bonus: number;
  isFrame1Meaty: boolean;
  isMeatyActiveFrameBonus: boolean;
  whiffedEarly: boolean;
} {
  const wakeupFrame = remainingAdv + 1; // 1-indexed frame of targetMove when defender becomes hittable
  const activeFrames = targetMove.activeFrames;

  if (activeFrames && activeFrames.length > 0) {
    const firstActive = activeFrames[0];
    const lastActive = activeFrames[activeFrames.length - 1];

    if (wakeupFrame < firstActive) {
      return {
        gapBeforeHit: firstActive - wakeupFrame,
        activeFrameHit: 1,
        bonus: 0,
        isFrame1Meaty: false,
        isMeatyActiveFrameBonus: false,
        whiffedEarly: false,
      };
    }

    if (wakeupFrame > lastActive) {
      return {
        gapBeforeHit: -999,
        activeFrameHit: 999,
        bonus: 0,
        isFrame1Meaty: false,
        isMeatyActiveFrameBonus: false,
        whiffedEarly: true,
      };
    }

    // Find first active frame >= wakeupFrame
    const idx = activeFrames.findIndex((f) => f >= wakeupFrame);
    const hitFrame = activeFrames[idx];
    const gapBeforeHit = hitFrame - wakeupFrame;

    // Determine the 1st active frame of the FINAL hit in this multi-hit move.
    // In SF6 / FAT, base onBlock & onHit of multi-hit moves are measured when the FINAL hit connects on its 1st active frame.
    // Earlier hits connecting meaty still transition into the final hit on its 1st active frame (bonus = 0).
    // Extra meaty advantage is ONLY gained when earlier hits whiff during knockdown invul and the FINAL hit connects late!
    const lastHitStart = targetMove.lastHitActiveStart ?? (() => {
      let s = lastActive;
      for (let j = activeFrames.length - 2; j >= 0; j--) {
        if (activeFrames[j] === s - 1) {
          s = activeFrames[j];
        } else {
          break;
        }
      }
      return s;
    })();

    const activeFrameHit = idx + 1;
    const bonus = (gapBeforeHit === 0 && hitFrame > lastHitStart) ? (hitFrame - lastHitStart) : 0;

    return {
      gapBeforeHit,
      activeFrameHit,
      bonus,
      isFrame1Meaty: gapBeforeHit === 0,
      isMeatyActiveFrameBonus: gapBeforeHit === 0 && bonus > 0,
      whiffedEarly: false,
    };
  }

  // Standard contiguous active frames
  const startup = targetMove.startup;
  const active = Math.max(1, targetMove.active || 1);

  if (wakeupFrame < startup) {
    return {
      gapBeforeHit: startup - wakeupFrame,
      activeFrameHit: 1,
      bonus: 0,
      isFrame1Meaty: false,
      isMeatyActiveFrameBonus: false,
      whiffedEarly: false,
    };
  }
  if (wakeupFrame < startup + active) {
    const activeFrameHit = (wakeupFrame - startup) + 1;
    const bonus = activeFrameHit - 1;
    return {
      gapBeforeHit: 0,
      activeFrameHit,
      bonus,
      isFrame1Meaty: true,
      isMeatyActiveFrameBonus: bonus > 0,
      whiffedEarly: false,
    };
  }

  return {
    gapBeforeHit: -999,
    activeFrameHit: 999,
    bonus: 0,
    isFrame1Meaty: false,
    isMeatyActiveFrameBonus: false,
    whiffedEarly: true,
  };
}

/**
 * Calculates the exact okizeme / meaty frame dynamics given:
 * - kdAdvantage: Total KD frame advantage of the knockdown move
 * - spentFrames: Total frames consumed by frame-kill actions
 * - targetMove: The meaty attack (normal, special, or throw)
 * - actions: The sequence of frame-kill actions performed
 * - kdDistance: Spacing / knockback distance of the knockdown
 * - screenPosition: 'midscreen' or 'corner'
 * - jumpTotalFrames: Character's jump total frames from FAT (default 45 -> 42f safe jump)
 */
export function calculateMeaty(
  kdAdvantage: number,
  spentFrames: number,
  targetMove: MoveData,
  actions: FrameKillAction[] = [],
  _kdDistance: 'point_blank' | 'close' | 'mid' | 'far' = 'close',
  _screenPosition: 'midscreen' | 'corner' = 'midscreen',
  jumpTotalFrames: number = 45
): MeatyCalculation {
  const seqInfo = calculateSequenceSpentFrames(actions);
  const effectiveSpentFrames = actions.length > 0 ? seqInfo.totalSpent : spentFrames;
  const remainingAdv = kdAdvantage - effectiveSpentFrames;
  const startup = targetMove.startup;
  const active = Math.max(1, targetMove.active || 1);
  const baseOnBlock = targetMove.onBlock ?? -4;
  const baseOnHit = targetMove.onHit ?? 0;

  const isJumpAttack = Boolean(
    targetMove.isAirMove ||
    targetMove.id.includes('jump') ||
    targetMove.input.toLowerCase().includes('j.')
  );
  const safeJumpTargetAdv = Math.max(1, jumpTotalFrames - 3); // 42f for standard 45f jump
  const isSafeJump = isJumpAttack && remainingAdv === safeJumpTargetAdv;

  let gapBeforeHit = 0;
  let activeFrameHit = 1;
  let bonus = 0;
  let isFrame1Meaty = false;
  let isMeatyActiveFrameBonus = false;
  let whiffedEarly = false;

  if (isJumpAttack) {
    if (remainingAdv === safeJumpTargetAdv) {
      gapBeforeHit = 0;
      activeFrameHit = 1;
      isFrame1Meaty = true;
      isMeatyActiveFrameBonus = false;
    } else if (remainingAdv < safeJumpTargetAdv) {
      gapBeforeHit = safeJumpTargetAdv - remainingAdv;
      activeFrameHit = 1;
      isFrame1Meaty = false;
      isMeatyActiveFrameBonus = false;
    } else {
      gapBeforeHit = -999;
      activeFrameHit = 999;
      whiffedEarly = true;
    }
  } else {
    const hitEval = evaluateStrikeHitTiming(remainingAdv, targetMove);
    gapBeforeHit = hitEval.gapBeforeHit;
    activeFrameHit = hitEval.activeFrameHit;
    bonus = hitEval.bonus;
    isFrame1Meaty = hitEval.isFrame1Meaty;
    isMeatyActiveFrameBonus = hitEval.isMeatyActiveFrameBonus;
    whiffedEarly = hitEval.whiffedEarly;
  }

  const effectiveOnBlock = isSafeJump
    ? Math.max(targetMove.onBlock ?? 5, 8)
    : (baseOnBlock + bonus);

  const isCrumpleOnHit = Boolean(targetMove.isCrumple);
  const isKnockdownOnHit = Boolean(
    !isCrumpleOnHit &&
    (targetMove.isKnockdown || (targetMove.kdAdvantage && targetMove.kdAdvantage > 0) || targetMove.category === 'throw')
  );
  const kdAdvantageOnHit = targetMove.kdAdvantage !== undefined ? (targetMove.kdAdvantage + bonus) : undefined;

  const effectiveOnHit = isSafeJump
    ? Math.max(targetMove.onHit ?? 9, 12)
    : (isKnockdownOnHit ? (kdAdvantageOnHit || 0) : (baseOnHit + bonus));

  const effectiveOnPC = isKnockdownOnHit
    ? ((targetMove.kdAdvantagePC ?? targetMove.kdAdvantage ?? 0) + bonus)
    : (targetMove.onPC !== undefined ? targetMove.onPC + bonus : effectiveOnHit + 4);

  const isThrow = targetMove.category === 'throw';
  // SF6 Wakeup Throw Invulnerability = 1 frame (frame 1 of wakeup is throw-invul; throwable on wakeup frame 2 = remainingAdv + 2).
  // Throw active frames are [startup, startup + active - 1].
  // Connects meaty on wakeup frame 2 iff startup <= remainingAdv + 2 <= startup + active - 1.
  const minMeatyThrowAdv = Math.max(1, startup - 2);
  const maxMeatyThrowAdv = Math.max(minMeatyThrowAdv, startup + active - 3);
  const isMeatyThrow = isThrow && (remainingAdv >= minMeatyThrowAdv && remainingAdv <= maxMeatyThrowAdv);

  const isPlusOnBlock = !isThrow && !whiffedEarly && effectiveOnBlock > 0;
  const beats4fMash = !whiffedEarly && gapBeforeHit >= 0 && gapBeforeHit <= 3;
  const beatsJump = !whiffedEarly && gapBeforeHit >= 0 && gapBeforeHit < 4;
  const beatsWakeupThrow = !whiffedEarly && gapBeforeHit >= 0 && gapBeforeHit < 4;

  // Practicality & Distance Analysis: Forward Movement Weighted Displacement
  let forwardMovementScore = 0;
  for (const a of actions) {
    if (a.input === '9' || a.id.includes('forward_jump') || a.nameZh.includes('前空跳') || a.nameZh.includes('前跳')) {
      forwardMovementScore += 1.5;
    } else if (a.input === '66' || a.id.includes('dash_66') || a.actionType === 'dash') {
      forwardMovementScore += 1.0;
    } else if (a.actionType === 'drive_rush' || a.id.includes('drive_rush')) {
      forwardMovementScore += 1.2;
    }
  }

  const hasForwardDash = actions.some(a => a.input === '66' || a.id.includes('dash_66') || a.actionType === 'dash');
  const hasForwardJump = actions.some(a => a.input === '9' || a.id.includes('forward_jump') || a.nameZh.includes('前空跳') || a.nameZh.includes('前跳'));
  const hasDriveRush = actions.some(a => a.actionType === 'drive_rush' || a.input.toLowerCase().includes('parry') || a.id.includes('drive_rush'));
  const hasForwardMovement = forwardMovementScore > 0;
  const hasBackdash = actions.some(a => a.input === '44' || a.id.includes('backdash_44'));
  const killDriveCost = hasDriveRush ? 1 : 0;

  // Use authoritative driveCost from FAT sync (avoids misclassifying Zangief PP Lariat, Ken KK Run, Alex 2PP Stance!)
  const targetDriveCost = targetMove.driveCost || 0;
  const driveCost = killDriveCost + targetDriveCost;

  // Resource Consumption
  const saCost = targetMove.saCost || 0;
  const requiresSpecialResource = Boolean(targetMove.requiresResource);
  const specialResourceNameZh = targetMove.resourceNameZh;
  const usesAnyResource = driveCost > 0 || saCost > 0 || requiresSpecialResource;

  let resourceBadgeZh = '🟢 0资源消耗';
  if (usesAnyResource) {
    const parts: string[] = [];
    if (driveCost > 0) parts.push(`${driveCost}格斗气${targetDriveCost === 2 ? '(OD)' : ''}`);
    if (saCost > 0) parts.push(`Lv.${saCost} SA气量`);
    if (requiresSpecialResource && specialResourceNameZh) parts.push(`需${specialResourceNameZh}`);
    resourceBadgeZh = `⚡ 消耗: ${parts.join(' + ')}`;
  }

  const isImpractical = (hasForwardDash && hasBackdash) || actions.filter(a => a.input === '44').length > 1;
  const reachesInMidscreen = true;

  let practicalityRating: MeatyCalculation['practicalityRating'] = 'A_STABLE';
  let practicalityBadgeZh = '💡 A级 稳健无气消帧';
  let practicalityReasonZh = '0斗气消耗，节奏稳定，无多余按键损耗。';

  let score = 50;
  const risksZh: string[] = [];
  const strengthsZh: string[] = [];

  if (hasBackdash) {
    practicalityRating = 'IMPRACTICAL';
    practicalityBadgeZh = '⚠️ 包含后撤 (拉开身位极不推荐)';
    practicalityReasonZh = '后撤步 (44) 会主动拉开与对手的距离，无法保持贴身压制与投技范围，实战压起身极不推荐。';
    score -= 60;
    risksZh.push('包含后撤步(44)，主动拉开身位脱离贴身打投压制范围');
  } else if (requiresSpecialResource) {
    practicalityRating = 'B_METER_EXPENSIVE';
    practicalityBadgeZh = `⚡ 需${specialResourceNameZh || '特殊资源'}${driveCost > 0 ? ` + ${driveCost}格斗气` : ''}`;
    practicalityReasonZh = `需预先处于【${specialResourceNameZh || '特殊强化'}】状态方可使用。${driveCost > 0 ? `需消耗${driveCost}格斗气。` : ''}`;
    score -= 15;
    risksZh.push(`需提前积攒【${specialResourceNameZh || '特殊强化'}】状态`);
    if (driveCost > 0) risksZh.push(`需消耗 ${driveCost} 格斗气`);
  } else if (driveCost > 0) {
    practicalityRating = 'B_METER_EXPENSIVE';
    if (targetDriveCost === 2 && killDriveCost === 1) {
      practicalityBadgeZh = '⚡ 消耗3格斗气 (生绿冲+OD必杀技)';
      practicalityReasonZh = '需消耗3格斗气（1格生绿冲 + 2格OD必杀技），斗气消耗巨大，实战谨防进入力竭状态。';
    } else if (targetDriveCost === 2) {
      practicalityBadgeZh = '⚡ 消耗2格斗气 (OD必杀技)';
      practicalityReasonZh = '使用OD必杀技压制需消耗2格宝贵斗气，伤害与帧数极佳但需规划斗气余量。';
    } else {
      practicalityBadgeZh = '⚡ 消耗1格斗气 (生绿冲)';
      practicalityReasonZh = '需消耗1格宝贵斗气资源，且生绿冲微时机受网络和距离轻微浮动，优先推荐无气纯技能消帧。';
    }
    score -= (10 * driveCost);
    risksZh.push(`需消耗 ${driveCost} 格斗气资源`);
  } else if (hasForwardDash) {
    practicalityRating = 'S_PRO';
    practicalityBadgeZh = '⭐ S级 比赛首选 (前冲贴身消帧)';
    practicalityReasonZh = '0斗气消耗，带前冲快速贴身消帧，节奏清晰稳定。';
    score += 20;
    strengthsZh.push('带前冲快速贴身消帧');
  } else if (hasForwardJump) {
    practicalityRating = 'S_PRO';
    practicalityBadgeZh = '⭐ S级 前空跳压进消帧';
    practicalityReasonZh = '0斗气消耗，通过前空跳向前拉近身位并精准消帧。';
    score += 18;
    strengthsZh.push('带前空跳向前拉近身位消帧');
  } else if (seqInfo.hasRapidCancel) {
    practicalityRating = 'A_STABLE';
    practicalityBadgeZh = '⚡ A级 连打取消消帧';
    practicalityReasonZh = '利用轻攻击连打取消机制精准消帧，节奏清晰稳定，无多余按键等待损耗。';
    score += 15;
    strengthsZh.push('利用轻攻击连打取消机制，输入节奏稳定');
  } else {
    practicalityRating = 'A_STABLE';
    practicalityBadgeZh = '💡 A级 稳健无气消帧';
    practicalityReasonZh = '0斗气消耗，节奏稳定，无多余按键损耗。';
    score += 10;
  }

  let tacticalType: MeatyCalculation['tacticalType'] = 'loose';
  const tacticalSummary = '';
  let tacticalSummaryZh = '';

  if (isThrow) {
    tacticalType = 'strike_throw';
    if (isMeatyThrow) {
      tacticalSummaryZh = `🎯 黄金压投 (Meaty Throw, 剩+${remainingAdv}f)：避开起床1f投无敌，不可反应必中强抓全防！`;
      strengthsZh.push('避开对手起身第1帧投无敌，对手拉防即100%确投！');
      strengthsZh.push('与打击压拳构成不可反应的 50/50 致命二择');
      score += 35;
    } else if (remainingAdv > maxMeatyThrowAdv) {
      tacticalSummaryZh = `抓投时机过早 (剩+${remainingAdv}f)：在对手起床投无敌期间抓取会挥空！`;
      risksZh.push('自身有利过大，直接抓投会打在对手起床投无敌帧上导致挥空，需微延迟或追加消帧');
    } else {
      tacticalSummaryZh = `抓投时机稍晚 (剩+${remainingAdv}f)：缝隙较大，对手出4f可反抢先手！`;
      risksZh.push('抓投启动稍慢，可能被对手 4f 抢招打断');
    }
  } else if (isSafeJump) {
    practicalityRating = 'S_PRO';
    practicalityBadgeZh = `👑 S级 ${safeJumpTargetAdv}f 经典安全跳`;
    practicalityReasonZh = `严谨 +${safeJumpTargetAdv}f 经典安全跳，起跳后肉压压制对手起身，落地自动防御对手无敌升龙/SA超必杀！`;
    score += 50;
    tacticalType = 'safe_jump';
    tacticalSummaryZh = `👑 ${safeJumpTargetAdv}f 经典安全跳 (Safe Jump)：压制命中/防住+大加帧，自动防住无敌升龙/SA！`;
    strengthsZh.push('自动格挡对手 9f~11f 无敌升龙/超必杀 (OD DP/SA)');
    strengthsZh.push('命中/防住获得巨额有利帧 (+8~+12f)');
    strengthsZh.push('若对手凹升龙可打满额确反破招 (Punish Counter)');
  } else if (isJumpAttack && !isSafeJump) {
    practicalityRating = 'IMPRACTICAL';
    practicalityBadgeZh = `❌ 非安全跳 (起跳非${safeJumpTargetAdv}f/易被对空)`;
    score = 10;
    tacticalType = 'loose';
    tacticalSummaryZh = `❌ 严重风险 (非安全跳)：有利帧非${safeJumpTargetAdv}f起跳，会被对手起身升龙/2HP对空击落！`;
    risksZh.push('起跳动作过长且空中无法防御，对手起身可直接无敌升龙或2HP对空打满确反');
    risksZh.push(`实战中压起身一律使用地面招式或投技，跳攻击仅在严格${safeJumpTargetAdv}f安全跳时成立`);
  } else if (whiffedEarly) {
    score = 0;
    tacticalType = 'loose';
    tacticalSummaryZh = '攻击过早打空：在对手起身前攻击判定已结束，被对手确反！';
    risksZh.push('判定提前结束，成为活靶子');
  } else if (isMeatyActiveFrameBonus) {
    score += 30;
    tacticalType = 'stealth_plus';
    tacticalSummaryZh = `偷帧持续压 (Active Frame ${activeFrameHit})：防住 ${effectiveOnBlock >= 0 ? '+' + effectiveOnBlock : effectiveOnBlock}，命中 ${effectiveOnHit >= 0 ? '+' + effectiveOnHit : effectiveOnHit}！`;
    strengthsZh.push(`利用第 ${activeFrameHit} 帧判定命中，偷取 +${bonus} 额外有利帧`);
    strengthsZh.push('对手起身第1帧直接吃招，完全压死 4f 乱动与起跳');
    if (isPlusOnBlock) strengthsZh.push('防住依然是我方回合 (Plus on Block)，持续压制');
  } else if (isFrame1Meaty) {
    score += 25;
    tacticalType = 'frame1_meaty';
    tacticalSummaryZh = `完美第1帧压起身 (True Frame-1 Meaty)：防住 ${effectiveOnBlock >= 0 ? '+' + effectiveOnBlock : effectiveOnBlock}，无缝压死乱动！`;
    strengthsZh.push('对手起身第1帧命中，绝不给4f乱动和跳跃逃跑机会');
    strengthsZh.push('对手尝试起跳会在离地前 (Pre-jump) 被直接打落');
    if (effectiveOnBlock < 0) risksZh.push(`被防住后为 ${effectiveOnBlock}f，需注意对手反击`);
  } else if (gapBeforeHit >= 1 && gapBeforeHit <= 3) {
    score += 20;
    tacticalType = 'frame_trap';
    tacticalSummaryZh = `差帧陷阱 (Frame Trap, 缝隙 ${gapBeforeHit}f)：对手按4f必定吃破招 (Counter Hit)！`;
    strengthsZh.push(`留出 ${gapBeforeHit}f 诱导对手乱动，对手出4f轻攻击会被打出 Counter Hit`);
    strengthsZh.push('可有效打掉对手的抢招与拆投意识');
    risksZh.push('给对手留有极短无敌技/SA出招窗口');
  } else if (gapBeforeHit >= 4) {
    score = 30;
    tacticalType = 'loose';
    tacticalSummaryZh = `存在 ${gapBeforeHit}f 较大空隙：对手 4f 抢招可反抢先手！`;
    risksZh.push(`缝隙达 ${gapBeforeHit}f，对手 4f 轻拳会先命中或发生相杀`);
  }

  if (!isThrow && !whiffedEarly) {
    if (effectiveOnBlock >= 3) {
      score += 35;
    } else if (effectiveOnBlock === 2) {
      score += 25;
    } else if (effectiveOnBlock === 1) {
      score += 15;
    } else if (effectiveOnBlock === 0) {
      score += 5;
    } else if (effectiveOnBlock <= -3) {
      score -= 10;
    }
  }

  score = Math.max(0, Math.min(100, score));

  return {
    targetMove,
    kdAdvantage,
    spentFrames: effectiveSpentFrames,
    remainingAdvantage: remainingAdv,
    gapBeforeHit: Math.max(0, gapBeforeHit),
    activeFrameHit,
    effectiveOnBlock,
    effectiveOnHit,
    effectiveOnPC,
    isCrumpleOnHit,
    isKnockdownOnHit,
    kdAdvantageOnHit,
    isFrame1Meaty,
    isMeatyActiveFrameBonus,
    beats4fMash,
    beatsJump,
    beatsWakeupThrow,
    isMeatyThrow,
    isSafeJump,
    isPlusOnBlock,
    hasRapidCancelChain: seqInfo.hasRapidCancel,
    driveCost,
    saCost,
    requiresSpecialResource,
    specialResourceNameZh,
    usesAnyResource,
    resourceBadgeZh,
    hasForwardDash,
    hasForwardJump,
    hasForwardMovement,
    forwardMovementScore,
    hasBackdash,
    isImpractical,
    reachesInMidscreen,
    positionSuitability: reachesInMidscreen ? 'midscreen_and_corner' : 'corner_only',
    practicalityRating,
    practicalityBadgeZh,
    practicalityReasonZh,
    score,
    tacticalType,
    tacticalSummary,
    tacticalSummaryZh,
    risksZh,
    strengthsZh,
  };
}

/**
 * Helper to build valid standalone ground frame-kill action candidates for a character.
 * Excludes backdash (44), air moves, follow-up moves (TC/rekka/stance), and non-hitting/0-frame moves.
 */
export function getFrameKillCandidates(character: CharacterProfile): FrameKillAction[] {
  const seenWhiffInputs = new Set<string>();
  const whiffNormals: FrameKillAction[] = [];

  for (const m of character.moves) {
    const isStandaloneGroundNormal =
      (m.category === 'normal' || m.category === 'command_normal') &&
      !m.isFollowUp &&
      !m.isAirMove &&
      !m.isNonHitting &&
      m.total > 0 &&
      !m.input.toLowerCase().startsWith('j.') &&
      !m.input.includes('>') &&
      !m.id.includes('jump') &&
      !m.name.toLowerCase().includes('jump');

    if (!isStandaloneGroundNormal) continue;
    // Avoid duplicate whiff candidates with identical input (e.g., charged/hold variant if base exists)
    if (seenWhiffInputs.has(m.input)) continue;
    seenWhiffInputs.add(m.input);

    const isRapid = isRapidCancelable(m);
    whiffNormals.push({
      id: `whiff_${m.id}`,
      name: `Whiff ${m.name}`,
      nameZh: `空挥 ${m.nameZh}`,
      input: m.input,
      totalFrames: m.total,
      actionType: 'whiff_normal',
      startup: m.startup,
      active: m.active,
      recovery: m.recovery,
      recoveryWhiff: m.recoveryWhiff,
      isRapidCancel: isRapid,
      rapidCancelFrames: m.rapidCancelFrames,
      rapidCancelWindowEnd: m.rapidCancelWindowEnd,
      rapidCancelTargets: m.rapidCancelTargets,
      rapidCancelFramesByTarget: m.rapidCancelFramesByTarget,
      chainedStartup: m.chainedStartup,
      chainedTotal: m.chainedTotal,
      chainedRapidCancelFrames: m.chainedRapidCancelFrames,
      chainedRapidCancelFramesByTarget: m.chainedRapidCancelFramesByTarget,
    });
  }

  return [
    ...character.systemKills.filter((s) => s.input !== '44' && s.totalFrames > 0),
    ...whiffNormals,
  ];
}

/**
 * Canonical action-type rank to eliminate duplicate orderings of commutative frame kills
 * (e.g., [66, 9] vs [9, 66], [8, 5LP] vs [5LP, 8], [5MP, 5HK] vs [5HK, 5MP]).
 * Forward dashes come first, then forward jumps, then neutral jumps, then whiffs.
 * Rapid-cancel chains are non-commutative and preserve their exact order.
 */
function getActionOrderRank(action: FrameKillAction): number {
  if (action.actionType === 'dash' || action.input === '66') return 0;
  if (action.input === '9' || action.id.includes('forward_jump')) return 1;
  if (action.actionType === 'jump') return 2;
  if (action.actionType === 'whiff_throw') return 3;
  return 4;
}

/**
 * Core DFS Traversal Engine:
 * Generates all reachable, valid frame-kill action sequences bounded by kdAdvantage and maxActions.
 * Defaults to maxActions = 3 (matching FAT Frame Kill Generator) to guarantee instant responsiveness
 * even at extreme KD advantages (+85f ~ +115f).
 */
export function traverseReachableFrameKillSequences(
  character: CharacterProfile,
  kdAdvantage: number,
  visitor: (actions: FrameKillAction[], totalSpent: number, remainingAdv: number) => void,
  maxActions: number = 3
): void {
  const killCandidates = getFrameKillCandidates(character);

  function search(currentKills: FrameKillAction[], totalSpent: number, depth: number) {
    const remainingAdv = kdAdvantage - totalSpent;
    if (remainingAdv >= 0) {
      visitor(currentKills, totalSpent, remainingAdv);
    }

    if (depth >= maxActions) return;

    for (const candidate of killCandidates) {
      if (currentKills.length > 0) {
        const lastAction = currentKills[currentKills.length - 1];
        const isRapidPair = canRapidCancelInto(lastAction, candidate);

        if (!isRapidPair) {
          const lastRank = getActionOrderRank(lastAction);
          const candRank = getActionOrderRank(candidate);

          // Enforce canonical ordering across independent actions:
          // dashes -> forward jumps -> neutral jumps -> whiff throws -> whiff normals
          if (candRank < lastRank) continue;
          if (candRank === lastRank && candidate.id < lastAction.id) continue;
        }
      }

      const nextActions = [...currentKills, candidate];
      const nextSeq = calculateSequenceSpentFrames(nextActions, character.id);
      if (nextSeq.totalSpent <= kdAdvantage) {
        search(nextActions, nextSeq.totalSpent, depth + 1);
      }
    }
  }

  search([], 0, 0);
}

export interface TargetAdvantageOptions {
  minAdv?: number;
  maxAdv?: number;
  exactAdv?: number;
  mode?: 'mixup' | 'safe_jump' | 'general';
  resourceFilter?: 'all' | 'meterless_only' | 'resource_only';
  requireTopPractical?: boolean;
  requireMeterless?: boolean;
  kdDistance?: 'point_blank' | 'close' | 'mid' | 'far';
  screenPosition?: 'midscreen' | 'corner';
  prioritizeForwardMovement?: boolean;
  sortOrder?: 'desc' | 'asc';
  maxActions?: number;
}

/**
 * Common Core Function: solveTargetAdvantageFrameKills
 * Solves for all frame-kill action sequences that reduce kdAdvantage down to a target advantage range [minAdv, maxAdv] or exact target advantage.
 */
export function solveTargetAdvantageFrameKills(
  character: CharacterProfile,
  kdAdvantage: number,
  options: TargetAdvantageOptions = {}
): FrameKillSolution[] {
  const {
    minAdv,
    maxAdv,
    exactAdv,
    mode = exactAdv === (character.jumpTotalFrames - 3) ? 'safe_jump' : 'mixup',
    resourceFilter = 'all',
    requireTopPractical = false,
    requireMeterless = false,
    kdDistance = 'close',
    screenPosition = 'midscreen',
    prioritizeForwardMovement = true,
    sortOrder = 'desc',
    maxActions = 3,
  } = options;

  const solutions: FrameKillSolution[] = [];
  const seenSequences = new Set<string>();
  const refMove = character.moves.find((m) => m.input === '5LP' || m.input === '2LP') || character.moves[0];

  traverseReachableFrameKillSequences(
    character,
    kdAdvantage,
    (currentKills, totalSpent, remainingAdv) => {
      const isTargetMatch =
        exactAdv !== undefined
          ? remainingAdv === exactAdv
          : remainingAdv >= (minAdv ?? 1) && remainingAdv <= (maxAdv ?? 5);

      if (!isTargetMatch) return;

      const calc = calculateMeaty(
        kdAdvantage,
        totalSpent,
        refMove,
        currentKills,
        kdDistance,
        screenPosition,
        character.jumpTotalFrames
      );

      if (mode === 'safe_jump') {
        const safeTarget = character.jumpTotalFrames - 3;
        calc.isSafeJump = remainingAdv === safeTarget;
        calc.tacticalType = 'safe_jump';
        calc.practicalityRating = 'S_PRO';
        calc.practicalityBadgeZh =
          remainingAdv === safeTarget
            ? `👑 S级 ${remainingAdv}f 安全跳`
            : `🎯 目标 +${remainingAdv}f 卡帧`;
        calc.tacticalSummaryZh =
          remainingAdv === safeTarget
            ? `👑 严格 +${remainingAdv}f 安全跳：消帧后起跳，落地自动防御对手无敌升龙/SA！`
            : `🎯 精准消帧至剩余 +${remainingAdv}f`;
        calc.score = 100;
      }

      const passesResourceFilter =
        (resourceFilter !== 'meterless_only' || !calc.usesAnyResource) &&
        (resourceFilter !== 'resource_only' || calc.usesAnyResource) &&
        (!requireMeterless || !calc.usesAnyResource);

      if (passesResourceFilter && !calc.isImpractical) {
        if (!requireTopPractical || calc.practicalityRating === 'S_PRO' || calc.practicalityRating === 'A_STABLE') {
          const prefix = mode === 'safe_jump' ? 'safejump' : 'plus';
          const seqKey = `${prefix}_${currentKills.map((k) => k.id).join('+') || 'direct'}_adv${remainingAdv}`;
          if (!seenSequences.has(seqKey)) {
            seenSequences.add(seqKey);
            solutions.push({
              id: seqKey,
              actions: [...currentKills],
              totalFrames: totalSpent,
              calculation: calc,
              driveCost: calc.driveCost,
              practicalityRating: calc.practicalityRating,
              practicalityBadgeZh: calc.practicalityBadgeZh,
              hasRapidCancel: calc.hasRapidCancelChain,
            });
          }
        }
      }
    },
    maxActions
  );

  solutions.sort((a, b) => {
    // 1. Primary sort for mixup mode ALWAYS obeys requested remainingAdvantage order (+5f -> +1f or +1f -> +5f)
    if (mode !== 'safe_jump' && b.calculation.remainingAdvantage !== a.calculation.remainingAdvantage) {
      return sortOrder === 'asc'
        ? a.calculation.remainingAdvantage - b.calculation.remainingAdvantage
        : b.calculation.remainingAdvantage - a.calculation.remainingAdvantage;
    }

    // 2. Within the same frame advantage tier, prioritize forward-moving setups (66 / 9) when enabled
    if (prioritizeForwardMovement) {
      const aHasFwd = a.calculation.hasForwardMovement ? 1 : 0;
      const bHasFwd = b.calculation.hasForwardMovement ? 1 : 0;
      if (bHasFwd !== aHasFwd) return bHasFwd - aHasFwd;
    }

    // 3. Prefer 0-cost meterless setups, then fewer actions (simpler execution)
    if (a.driveCost !== b.driveCost) return a.driveCost - b.driveCost;
    if (a.actions.length !== b.actions.length) return a.actions.length - b.actions.length;

    // 4. Tie-break among equal step counts by stronger forward displacement, then non-rapid simplicity
    if (prioritizeForwardMovement) {
      const scoreDiff = (b.calculation.forwardMovementScore || 0) - (a.calculation.forwardMovementScore || 0);
      if (Math.abs(scoreDiff) > 0.001) return scoreDiff;
    }
    if (a.hasRapidCancel !== b.hasRapidCancel) return a.hasRapidCancel ? 1 : -1;
    return a.id.localeCompare(b.id);
  });

  return solutions.slice(0, 120);
}

/**
 * Safe Jump Frame Kill Solver (Default: character.jumpTotalFrames - 3, i.e. 42f for standard 45f jump)
 */
export function solveSafeJumpFrameKills(
  character: CharacterProfile,
  kdAdvantage: number,
  targetAdv: number = Math.max(1, character.jumpTotalFrames - 3),
  options?: Omit<TargetAdvantageOptions, 'exactAdv' | 'mode'>
): FrameKillSolution[] {
  return solveTargetAdvantageFrameKills(character, kdAdvantage, {
    ...options,
    exactAdv: targetAdv,
    mode: 'safe_jump',
  });
}

/**
 * Mixup / Strike-Throw Frame Advantage Solver (+1f ~ +5f)
 */
export function solveMixupFrameKills(
  character: CharacterProfile,
  kdAdvantage: number,
  options?: Omit<TargetAdvantageOptions, 'mode'>
): FrameKillSolution[] {
  return solveTargetAdvantageFrameKills(character, kdAdvantage, {
    minAdv: 1,
    maxAdv: 5,
    ...options,
    mode: 'mixup',
  });
}

/**
 * Meaty Frame Stealth Solver (偷持续帧压制)
 */
export function solveMeatyStealthFrameKills(
  character: CharacterProfile,
  kdAdvantage: number,
  options?: {
    resourceFilter?: 'all' | 'meterless_only' | 'resource_only';
    moveCategoryFilter?: 'all' | 'normals_only' | 'specials_only';
    kdDistance?: 'point_blank' | 'close' | 'mid' | 'far';
    screenPosition?: 'midscreen' | 'corner';
    requireMeterless?: boolean;
    requireTopPractical?: boolean;
    prioritizeForwardMovement?: boolean;
    sortBy?: 'block_desc' | 'hit_desc';
    maxActions?: number;
  }
): FrameKillSolution[] {
  return solveOkiFrameKills(character, kdAdvantage, undefined, {
    ...options,
    requireMeatyActiveBonus: true,
  });
}

/**
 * Intelligent Okizeme Solver:
 * Automatically computes valid single & multi-move Frame Kill combinations for any character & KD
 */
export function solveOkiFrameKills(
  character: CharacterProfile,
  kdAdvantage: number,
  targetMeatyMove?: MoveData,
  options?: {
    maxActions?: number;
    resourceFilter?: 'all' | 'meterless_only' | 'resource_only';
    moveCategoryFilter?: 'all' | 'normals_only' | 'specials_only';
    requirePlusOnBlock?: boolean;
    requireFrame1Meaty?: boolean;
    requireStrikeThrowSetup?: boolean;
    requireMeatyActiveBonus?: boolean;
    requirePlusAdvantage?: boolean;
    exactRemainingAdv?: number;
    requireSafeJump?: boolean;
    safeJumpAdv?: number;
    kdDistance?: 'point_blank' | 'close' | 'mid' | 'far';
    screenPosition?: 'midscreen' | 'corner';
    requireMeterless?: boolean;
    requireTopPractical?: boolean;
    prioritizeForwardMovement?: boolean;
    sortBy?: 'block_desc' | 'hit_desc';
    sortOrder?: 'desc' | 'asc';
  }
): FrameKillSolution[] {
  const maxActions = options?.maxActions ?? 3;
  const kdDistance = options?.kdDistance ?? 'close';
  const screenPosition = options?.screenPosition ?? 'midscreen';
  const prioritizeForwardMovement = options?.prioritizeForwardMovement ?? true;

  if (options?.requireSafeJump) {
    return solveSafeJumpFrameKills(
      character,
      kdAdvantage,
      options?.safeJumpAdv ?? Math.max(1, character.jumpTotalFrames - 3),
      {
        resourceFilter: options.resourceFilter,
        requireTopPractical: options.requireTopPractical,
        requireMeterless: options.requireMeterless,
        kdDistance,
        screenPosition,
        prioritizeForwardMovement,
        maxActions,
      }
    );
  }

  if (options?.requirePlusAdvantage || options?.exactRemainingAdv !== undefined) {
    return solveTargetAdvantageFrameKills(character, kdAdvantage, {
      minAdv: options.exactRemainingAdv !== undefined ? undefined : 1,
      maxAdv: options.exactRemainingAdv !== undefined ? undefined : 5,
      exactAdv: options.exactRemainingAdv,
      mode: 'mixup',
      resourceFilter: options.resourceFilter,
      requireTopPractical: options.requireTopPractical,
      requireMeterless: options.requireMeterless,
      kdDistance,
      screenPosition,
      prioritizeForwardMovement,
      sortOrder: options.sortOrder ?? 'desc',
      maxActions,
    });
  }

  const solutions: FrameKillSolution[] = [];
  const seenSequences = new Set<string>();

  // Valid ground meaty attack candidates (exclude air moves, non-hitting moves, follow-up-only moves, and 0-startup/0-active moves)
  const meatyCandidates = targetMeatyMove
    ? [targetMeatyMove]
    : character.moves.filter((m) => {
        if (m.isAirMove || m.isNonHitting || m.isFollowUp) return false;
        if (m.startup <= 0 || m.active <= 0) return false;
        if (m.input.toLowerCase().includes('j.') || m.id.includes('jump') || m.input.includes('>')) return false;

        if (options?.moveCategoryFilter === 'specials_only') {
          return (
            m.category === 'special' ||
            (m.category === 'throw' && m.input !== 'LP+LK' && m.input !== '4LP+LK' && m.input !== '6LP+LK')
          );
        }
        if (options?.moveCategoryFilter === 'normals_only') {
          return (
            m.category === 'normal' ||
            m.category === 'command_normal' ||
            (m.category === 'throw' && (m.input === 'LP+LK' || m.input === '4LP+LK' || m.input === '6LP+LK'))
          );
        }

        return (
          m.category === 'normal' ||
          m.category === 'command_normal' ||
          m.category === 'special' ||
          m.category === 'throw'
        );
      });

  traverseReachableFrameKillSequences(
    character,
    kdAdvantage,
    (currentKills, totalSpent) => {
      for (const meaty of meatyCandidates) {
        const calc = calculateMeaty(
          kdAdvantage,
          totalSpent,
          meaty,
          currentKills,
          kdDistance,
          screenPosition,
          character.jumpTotalFrames
        );

        // Filter out invalid/whiffed-early outcomes
        if (calc.activeFrameHit > (meaty.activeFrames?.length || meaty.active || 1) || calc.remainingAdvantage < 0) {
          continue;
        }

        if (options?.resourceFilter === 'meterless_only' && calc.usesAnyResource) continue;
        if (options?.resourceFilter === 'resource_only' && !calc.usesAnyResource) continue;
        if (options?.requireMeterless && calc.usesAnyResource) continue;

        // Rule: 偷帧 (Meaty Active Bonus) ONLY applies to stationary/melee blockable strike moves
        // Traveling projectiles (e.g. Sand Blast, Kikoken, Saihasho) move horizontally across the screen,
        // so their active-frame hit timing depends on distance & projectile velocity rather than stationary meaty frames.
        if (options?.requireMeatyActiveBonus) {
          if (meaty.category === 'throw' || meaty.isNonBlockable || meaty.isTravelingProjectile) continue;
          if (!calc.isMeatyActiveFrameBonus || calc.activeFrameHit <= 1 || calc.effectiveOnBlock < 1) continue;
        }

        if (calc.isImpractical) continue;
        if (options?.requireFrame1Meaty && !calc.isFrame1Meaty) continue;
        if (options?.requirePlusOnBlock && (meaty.category === 'throw' || meaty.isNonBlockable || calc.effectiveOnBlock <= 0)) continue;
        if (options?.requireStrikeThrowSetup) {
          if (calc.remainingAdvantage < 3 || calc.remainingAdvantage > 5) continue;
          if (meaty.category !== 'throw' && calc.gapBeforeHit > 2) continue;
        }
        if (options?.requireTopPractical && calc.practicalityRating !== 'S_PRO' && calc.practicalityRating !== 'A_STABLE') {
          continue;
        }

        const seqKey = `${currentKills.map((k) => k.id).join('+')}-->${meaty.id}`;
        if (!seenSequences.has(seqKey)) {
          seenSequences.add(seqKey);
          solutions.push({
            id: seqKey,
            actions: [...currentKills],
            totalFrames: totalSpent,
            calculation: calc,
            driveCost: calc.driveCost,
            practicalityRating: calc.practicalityRating,
            practicalityBadgeZh: calc.practicalityBadgeZh,
            hasRapidCancel: calc.hasRapidCancelChain,
          });
        }
      }
    },
    maxActions
  );

  const tierWeight: Record<string, number> = {
    S_PRO: 500,
    A_STABLE: 450,
    B_METER_EXPENSIVE: 200,
    CORNER_ONLY: screenPosition === 'corner' ? 450 : 100,
    IMPRACTICAL: 0,
  };

  function computeRankingScore(sol: FrameKillSolution): number {
    const calc = sol.calculation;
    let score = tierWeight[sol.practicalityRating] || 0;

    if (calc.hasBackdash) score -= 300;

    if (calc.remainingAdvantage === 4) score += 200;
    else if (calc.remainingAdvantage === 5) score += 170;
    else if (calc.remainingAdvantage === 3) score += 120;
    else if (calc.remainingAdvantage === 2) score += 90;
    else if (calc.remainingAdvantage === 1) score += 70;

    if (calc.targetMove.category === 'throw') {
      score += calc.isMeatyThrow ? 110 : -40;
    } else {
      if (calc.effectiveOnBlock >= 3) score += 150;
      else if (calc.effectiveOnBlock === 2) score += 110;
      else if (calc.effectiveOnBlock === 1) score += 70;
      else if (calc.effectiveOnBlock === 0) score += 30;
      else score += calc.effectiveOnBlock * 12;

      if (calc.isMeatyActiveFrameBonus) score += 60;
      if (calc.beats4fMash && calc.gapBeforeHit === 0) score += 40;
    }

    if (calc.isSafeJump) score += 120;
    if (prioritizeForwardMovement && calc.forwardMovementScore > 0) {
      score += Math.round(calc.forwardMovementScore * 40);
    }
    score -= sol.actions.length * 6;

    return score;
  }

  solutions.sort((a, b) => {
    const compareStealthTieBreakers = (x: FrameKillSolution, y: FrameKillSolution) => {
      if (prioritizeForwardMovement) {
        const xHasFwd = x.calculation.hasForwardMovement ? 1 : 0;
        const yHasFwd = y.calculation.hasForwardMovement ? 1 : 0;
        if (yHasFwd !== xHasFwd) return yHasFwd - xHasFwd;
      }
      if (x.driveCost !== y.driveCost) return x.driveCost - y.driveCost;
      if (x.actions.length !== y.actions.length) return x.actions.length - y.actions.length;
      if (prioritizeForwardMovement) {
        const scoreDiff = (y.calculation.forwardMovementScore || 0) - (x.calculation.forwardMovementScore || 0);
        if (Math.abs(scoreDiff) > 0.001) return scoreDiff;
      }
      if (y.calculation.activeFrameHit !== x.calculation.activeFrameHit) {
        return y.calculation.activeFrameHit - x.calculation.activeFrameHit;
      }
      return x.id.localeCompare(y.id);
    };

    if (options?.sortBy === 'block_desc') {
      // Primary: strictly descending by On Block
      if (b.calculation.effectiveOnBlock !== a.calculation.effectiveOnBlock) {
        return b.calculation.effectiveOnBlock - a.calculation.effectiveOnBlock;
      }
      // Secondary: forward movement (when enabled) within same On Block, then On Hit desc
      if (prioritizeForwardMovement) {
        const aHasFwd = a.calculation.hasForwardMovement ? 1 : 0;
        const bHasFwd = b.calculation.hasForwardMovement ? 1 : 0;
        if (bHasFwd !== aHasFwd) return bHasFwd - aHasFwd;
      }
      if (b.calculation.effectiveOnHit !== a.calculation.effectiveOnHit) {
        return b.calculation.effectiveOnHit - a.calculation.effectiveOnHit;
      }
      return compareStealthTieBreakers(a, b);
    }

    if (options?.sortBy === 'hit_desc') {
      // Primary: strictly descending by On Hit
      if (b.calculation.effectiveOnHit !== a.calculation.effectiveOnHit) {
        return b.calculation.effectiveOnHit - a.calculation.effectiveOnHit;
      }
      // Secondary: forward movement (when enabled) within same On Hit, then On Block desc
      if (prioritizeForwardMovement) {
        const aHasFwd = a.calculation.hasForwardMovement ? 1 : 0;
        const bHasFwd = b.calculation.hasForwardMovement ? 1 : 0;
        if (bHasFwd !== aHasFwd) return bHasFwd - aHasFwd;
      }
      if (b.calculation.effectiveOnBlock !== a.calculation.effectiveOnBlock) {
        return b.calculation.effectiveOnBlock - a.calculation.effectiveOnBlock;
      }
      return compareStealthTieBreakers(a, b);
    }

    if (prioritizeForwardMovement) {
      const aHasFwd = a.calculation.hasForwardMovement ? 1 : 0;
      const bHasFwd = b.calculation.hasForwardMovement ? 1 : 0;
      if (bHasFwd !== aHasFwd) return bHasFwd - aHasFwd;
    }
    return computeRankingScore(b) - computeRankingScore(a);
  });

  return solutions.slice(0, 100);
}
