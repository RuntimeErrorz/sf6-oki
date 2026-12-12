import {
  MoveData,
  FrameKillAction,
  MeatyCalculation,
  FrameKillSolution,
  CharacterProfile,
  SequenceSpentInfo,
  PracticalityRating,
} from '../types';

/**
 * Checks if a move or action is rapid-cancelable (连打取消) based on authoritative FAT + RE Engine data.
 */
export function isRapidCancelable(move?: MoveData | FrameKillAction | null): boolean {
  if (!move) return false;
  return Boolean(move.isRapidCancel);
}

/**
 * Checks if `curr` can legally rapid-cancel (连打取消) directly into `next` on whiff in SF6.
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
 */
export function calculateSequenceSpentFrames(actions: FrameKillAction[]): SequenceSpentInfo {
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

const WAKEUP_THROW_INVULN_FRAMES = 2; // SF6 universal wakeup throw invulnerability (frames 1 & 2)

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
  if (targetMove.category === 'throw') {
    const startup = targetMove.startup;
    const active = Math.max(1, targetMove.active || 1);
    // Defender is throw-invulnerable on wakeup frames 1..2; first throwable frame is wakeup frame 3
    const firstThrowableFrame = remainingAdv + 1 + WAKEUP_THROW_INVULN_FRAMES;

    if (firstThrowableFrame < startup) {
      return {
        gapBeforeHit: startup - firstThrowableFrame,
        activeFrameHit: 1,
        bonus: 0,
        isFrame1Meaty: false,
        isMeatyActiveFrameBonus: false,
        whiffedEarly: false,
      };
    }
    if (firstThrowableFrame < startup + active) {
      return {
        gapBeforeHit: 0,
        activeFrameHit: firstThrowableFrame - startup + 1,
        bonus: 0,
        isFrame1Meaty: true,
        isMeatyActiveFrameBonus: false,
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

    const idx = activeFrames.findIndex((f) => f >= wakeupFrame);
    const hitFrame = activeFrames[idx];
    const gapBeforeHit = hitFrame - wakeupFrame;

    const lastHitStart =
      targetMove.lastHitActiveStart ??
      (() => {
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
    const bonus = gapBeforeHit === 0 && hitFrame > lastHitStart ? hitFrame - lastHitStart : 0;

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
    const activeFrameHit = wakeupFrame - startup + 1;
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

function analyzeSequenceMovement(actions: FrameKillAction[], seqInfo?: SequenceSpentInfo) {
  let rawForwardDistance = 0;
  let hasForwardDash = false;
  let hasForwardJump = false;
  let hasDriveRush = false;
  let hasBackdash = false;
  let backdashCount = 0;

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    const isCancelledEarly = Boolean(seqInfo?.cancelledIntoNext[i]);

    if (isCancelledEarly && a.rapidCancelForwardDistance !== undefined) {
      rawForwardDistance += a.rapidCancelForwardDistance;
    } else if (a.forwardDistance !== undefined) {
      rawForwardDistance += a.forwardDistance;
    }

    if (a.input === '9' || a.id.includes('forward_jump') || a.nameZh.includes('前空跳') || a.nameZh.includes('前跳')) {
      hasForwardJump = true;
    } else if (a.input === '66' || a.id.includes('dash_66') || a.actionType === 'dash') {
      hasForwardDash = true;
    } else if (a.actionType === 'drive_rush' || a.id.includes('drive_rush') || a.input.toLowerCase().includes('parry')) {
      hasDriveRush = true;
    } else if (a.input === '44' || a.id.includes('backdash_44') || a.actionType === 'backdash') {
      hasBackdash = true;
      backdashCount++;
    }
  }

  const forwardDistance = Math.round(rawForwardDistance * 1000) / 1000;
  const forwardMovementScore = Math.max(0, forwardDistance);

  return {
    forwardDistance,
    forwardMovementScore,
    hasForwardDash,
    hasForwardJump,
    hasDriveRush,
    hasForwardMovement: forwardDistance > 0.05,
    hasBackdash,
    isImpractical: (hasForwardDash && hasBackdash) || backdashCount > 1,
    killDriveCost: hasDriveRush ? 1 : 0,
  };
}

function computeBasePracticality(
  movement: ReturnType<typeof analyzeSequenceMovement>,
  driveCost: number,
  requiresSpecialResource: boolean,
  hasRapidCancel: boolean
): { rating: PracticalityRating; scoreDelta: number } {
  if (movement.hasBackdash) {
    return { rating: 'IMPRACTICAL', scoreDelta: -60 };
  }
  if (requiresSpecialResource) {
    return { rating: 'B_METER_EXPENSIVE', scoreDelta: -15 };
  }
  if (driveCost > 0) {
    return { rating: 'B_METER_EXPENSIVE', scoreDelta: -10 * driveCost };
  }
  if (movement.hasForwardDash || movement.forwardDistance >= 0.6) {
    return { rating: 'S_PRO', scoreDelta: 20 };
  }
  if (movement.hasForwardJump) {
    return { rating: 'S_PRO', scoreDelta: 18 };
  }
  if (hasRapidCancel) {
    return { rating: 'A_STABLE', scoreDelta: 15 };
  }
  return { rating: 'A_STABLE', scoreDelta: 10 };
}

/**
 * Calculates the exact okizeme / meaty frame dynamics for a target attack.
 */
export function calculateMeaty(
  kdAdvantage: number,
  spentFrames: number,
  targetMove: MoveData,
  actions: FrameKillAction[] = [],
  jumpTotalFrames: number = 45,
  precomputedSeqInfo?: SequenceSpentInfo
): MeatyCalculation {
  const seqInfo = precomputedSeqInfo ?? calculateSequenceSpentFrames(actions);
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
    } else if (remainingAdv < safeJumpTargetAdv) {
      gapBeforeHit = safeJumpTargetAdv - remainingAdv;
      activeFrameHit = 1;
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
    ? (targetMove.onBlock ?? baseOnBlock)
    : baseOnBlock + bonus;

  const isCrumpleOnHit = Boolean(targetMove.isCrumple);
  const isKnockdownOnHit = Boolean(
    !isCrumpleOnHit &&
      (targetMove.isKnockdown || (targetMove.kdAdvantage && targetMove.kdAdvantage > 0) || targetMove.category === 'throw')
  );
  const kdAdvantageOnHit = targetMove.kdAdvantage !== undefined ? targetMove.kdAdvantage + bonus : undefined;

  const effectiveOnHit = isSafeJump
    ? (targetMove.onHit ?? baseOnHit)
    : isKnockdownOnHit
    ? kdAdvantageOnHit || 0
    : baseOnHit + bonus;

  const effectiveOnPC = isKnockdownOnHit
    ? (targetMove.kdAdvantagePC ?? targetMove.kdAdvantage ?? 0) + bonus
    : targetMove.onPC !== undefined
    ? targetMove.onPC + bonus
    : effectiveOnHit + 4;

  const isThrow = targetMove.category === 'throw';
  // SF6 wakeup has 2f throw invulnerability (frames 1 & 2); first throwable frame is wakeup frame 3
  const minMeatyThrowAdv = Math.max(1, startup - 1 - WAKEUP_THROW_INVULN_FRAMES);
  const maxMeatyThrowAdv = Math.max(minMeatyThrowAdv, startup + active - 2 - WAKEUP_THROW_INVULN_FRAMES);
  const isMeatyThrow = isThrow && !whiffedEarly && remainingAdv >= minMeatyThrowAdv && remainingAdv <= maxMeatyThrowAdv;
  const isPlusOnBlock = !isThrow && !whiffedEarly && effectiveOnBlock > 0;

  const movement = analyzeSequenceMovement(actions, seqInfo);
  const targetDriveCost = targetMove.driveCost || 0;
  const driveCost = movement.killDriveCost + targetDriveCost;
  const saCost = targetMove.saCost || 0;
  const requiresSpecialResource = Boolean(targetMove.requiresResource);
  const specialResourceNameZh = targetMove.resourceNameZh;
  const usesAnyResource = driveCost > 0 || saCost > 0 || requiresSpecialResource;

  const basePrac = computeBasePracticality(movement, driveCost, requiresSpecialResource, seqInfo.hasRapidCancel);
  let practicalityRating: PracticalityRating = basePrac.rating;
  let score = 50 + basePrac.scoreDelta;
  let tacticalType: MeatyCalculation['tacticalType'] = 'loose';

  if (isThrow) {
    tacticalType = 'strike_throw';
    if (isMeatyThrow) score += 35;
  } else if (isSafeJump) {
    practicalityRating = 'S_PRO';
    score += 50;
    tacticalType = 'safe_jump';
  } else if (isJumpAttack) {
    practicalityRating = 'IMPRACTICAL';
    score = 10;
    tacticalType = 'loose';
  } else if (whiffedEarly) {
    score = 0;
    tacticalType = 'loose';
  } else if (isMeatyActiveFrameBonus) {
    score += 30;
    tacticalType = 'stealth_plus';
  } else if (isFrame1Meaty) {
    score += 25;
    tacticalType = 'frame1_meaty';
  } else if (gapBeforeHit >= 1 && gapBeforeHit <= 3) {
    score += 20;
    tacticalType = 'frame_trap';
  } else if (gapBeforeHit >= 4) {
    score = 30;
    tacticalType = 'loose';
  }

  if (!isThrow && !whiffedEarly) {
    if (effectiveOnBlock >= 3) score += 35;
    else if (effectiveOnBlock === 2) score += 25;
    else if (effectiveOnBlock === 1) score += 15;
    else if (effectiveOnBlock === 0) score += 5;
    else if (effectiveOnBlock <= -3) score -= 10;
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
    isMeatyThrow,
    isSafeJump,
    isPlusOnBlock,
    hasRapidCancelChain: seqInfo.hasRapidCancel,
    driveCost,
    saCost,
    requiresSpecialResource,
    specialResourceNameZh,
    usesAnyResource,
    hasForwardDash: movement.hasForwardDash,
    hasForwardJump: movement.hasForwardJump,
    hasForwardMovement: movement.hasForwardMovement,
    forwardDistance: movement.forwardDistance,
    forwardMovementScore: movement.forwardMovementScore,
    hasBackdash: movement.hasBackdash,
    isImpractical: movement.isImpractical,
    practicalityRating,
    score,
    tacticalType,
  };
}

/**
 * Calculates a pure frame-kill advantage outcome (mixup / safe jump / custom target) without faking a target attack.
 */
function calculatePureFrameKill(
  kdAdvantage: number,
  actions: FrameKillAction[],
  seqInfo: SequenceSpentInfo,
  mode: 'mixup' | 'safe_jump' | 'general',
  jumpTotalFrames: number
): MeatyCalculation {
  const remainingAdv = kdAdvantage - seqInfo.totalSpent;
  const movement = analyzeSequenceMovement(actions, seqInfo);
  const driveCost = movement.killDriveCost;
  const usesAnyResource = driveCost > 0;
  const basePrac = computeBasePracticality(movement, driveCost, false, seqInfo.hasRapidCancel);
  const safeTarget = Math.max(1, jumpTotalFrames - 3);
  const isSafeJump = mode === 'safe_jump' && remainingAdv === safeTarget;

  return {
    targetMove: undefined,
    kdAdvantage,
    spentFrames: seqInfo.totalSpent,
    remainingAdvantage: remainingAdv,
    gapBeforeHit: 0,
    activeFrameHit: 1,
    effectiveOnBlock: 0,
    effectiveOnHit: 0,
    effectiveOnPC: 0,
    isCrumpleOnHit: false,
    isKnockdownOnHit: false,
    isFrame1Meaty: false,
    isMeatyActiveFrameBonus: false,
    isMeatyThrow: false,
    isSafeJump,
    isPlusOnBlock: false,
    hasRapidCancelChain: seqInfo.hasRapidCancel,
    driveCost,
    saCost: 0,
    requiresSpecialResource: false,
    usesAnyResource,
    hasForwardDash: movement.hasForwardDash,
    hasForwardJump: movement.hasForwardJump,
    hasForwardMovement: movement.hasForwardMovement,
    forwardDistance: movement.forwardDistance,
    forwardMovementScore: movement.forwardMovementScore,
    hasBackdash: movement.hasBackdash,
    isImpractical: movement.isImpractical,
    practicalityRating: mode === 'safe_jump' ? 'S_PRO' : basePrac.rating,
    score: mode === 'safe_jump' ? 100 : Math.max(0, Math.min(100, 50 + basePrac.scoreDelta)),
    tacticalType: mode === 'safe_jump' ? 'safe_jump' : 'strike_throw',
  };
}

/**
 * Helper to build valid standalone ground frame-kill action candidates for a character.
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
    if (seenWhiffInputs.has(m.input)) continue;
    seenWhiffInputs.add(m.input);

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
      isRapidCancel: isRapidCancelable(m),
      rapidCancelFrames: m.rapidCancelFrames,
      rapidCancelWindowEnd: m.rapidCancelWindowEnd,
      rapidCancelTargets: m.rapidCancelTargets,
      rapidCancelFramesByTarget: m.rapidCancelFramesByTarget,
      chainedStartup: m.chainedStartup,
      chainedTotal: m.chainedTotal,
      chainedRapidCancelFrames: m.chainedRapidCancelFrames,
      chainedRapidCancelFramesByTarget: m.chainedRapidCancelFramesByTarget,
      forwardDistance: m.forwardDistance,
      rapidCancelForwardDistance: m.rapidCancelForwardDistance,
    });
  }

  return [
    ...character.systemKills.filter((s) => s.input !== '44' && s.totalFrames > 0),
    ...whiffNormals,
  ];
}

function getActionOrderRank(action: FrameKillAction): number {
  if (action.actionType === 'dash' || action.input === '66') return 0;
  if (action.input === '9' || action.id.includes('forward_jump')) return 1;
  if (action.actionType === 'jump') return 2;
  if (action.actionType === 'whiff_throw') return 3;
  return 4;
}

const EMPTY_SEQ_INFO: SequenceSpentInfo = {
  totalSpent: 0,
  durations: [],
  isRapidCancelled: [],
  chainedFromPrev: [],
  cancelledIntoNext: [],
  hasRapidCancel: false,
};

/**
 * Core DFS Traversal Engine:
 * Generates all reachable, valid frame-kill action sequences bounded by kdAdvantage and maxActions.
 */
export function traverseReachableFrameKillSequences(
  character: CharacterProfile,
  kdAdvantage: number,
  visitor: (actions: FrameKillAction[], seqInfo: SequenceSpentInfo, remainingAdv: number) => void,
  maxActions: number = 3
): void {
  const killCandidates = getFrameKillCandidates(character);

  function search(currentKills: FrameKillAction[], seqInfo: SequenceSpentInfo, depth: number) {
    const remainingAdv = kdAdvantage - seqInfo.totalSpent;
    if (remainingAdv >= 0) {
      visitor(currentKills, seqInfo, remainingAdv);
    }

    if (depth >= maxActions) return;

    for (const candidate of killCandidates) {
      if (currentKills.length > 0) {
        const lastAction = currentKills[currentKills.length - 1];
        const isRapidPair = canRapidCancelInto(lastAction, candidate);

        if (!isRapidPair) {
          const lastRank = getActionOrderRank(lastAction);
          const candRank = getActionOrderRank(candidate);

          if (candRank < lastRank) continue;
          if (candRank === lastRank && candidate.id < lastAction.id) continue;
        }
      }

      const nextActions = [...currentKills, candidate];
      const nextSeq = calculateSequenceSpentFrames(nextActions);
      if (nextSeq.totalSpent <= kdAdvantage) {
        search(nextActions, nextSeq, depth + 1);
      }
    }
  }

  search([], EMPTY_SEQ_INFO, 0);
}

export interface TargetAdvantageOptions {
  minAdv?: number;
  maxAdv?: number;
  exactAdv?: number;
  mode?: 'mixup' | 'safe_jump' | 'general';
  resourceFilter?: 'all' | 'meterless_only' | 'resource_only';
  requireTopPractical?: boolean;
  requireMeterless?: boolean;
  prioritizeForwardMovement?: boolean;
  sortOrder?: 'desc' | 'asc';
  maxActions?: number;
}

/**
 * Solves for all frame-kill action sequences that reduce kdAdvantage down to a target advantage range or exact value.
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
    mode = exactAdv === character.jumpTotalFrames - 3 ? 'safe_jump' : 'mixup',
    resourceFilter = 'all',
    requireTopPractical = false,
    requireMeterless = false,
    prioritizeForwardMovement = true,
    sortOrder = 'desc',
    maxActions = 3,
  } = options;

  const solutions: FrameKillSolution[] = [];
  const seenSequences = new Set<string>();

  traverseReachableFrameKillSequences(
    character,
    kdAdvantage,
    (currentKills, seqInfo, remainingAdv) => {
      const isTargetMatch =
        exactAdv !== undefined
          ? remainingAdv === exactAdv
          : remainingAdv >= (minAdv ?? 1) && remainingAdv <= (maxAdv ?? 5);

      if (!isTargetMatch) return;

      const calc = calculatePureFrameKill(kdAdvantage, currentKills, seqInfo, mode, character.jumpTotalFrames);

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
              sequenceInfo: seqInfo,
              totalFrames: seqInfo.totalSpent,
              calculation: calc,
              driveCost: calc.driveCost,
              practicalityRating: calc.practicalityRating,
              hasRapidCancel: calc.hasRapidCancelChain,
            });
          }
        }
      }
    },
    maxActions
  );

  solutions.sort((a, b) => {
    if (mode !== 'safe_jump' && b.calculation.remainingAdvantage !== a.calculation.remainingAdvantage) {
      return sortOrder === 'asc'
        ? a.calculation.remainingAdvantage - b.calculation.remainingAdvantage
        : b.calculation.remainingAdvantage - a.calculation.remainingAdvantage;
    }

    if (prioritizeForwardMovement) {
      const distDiff = (b.calculation.forwardDistance || 0) - (a.calculation.forwardDistance || 0);
      if (Math.abs(distDiff) > 0.02) return distDiff;
    }

    if (a.driveCost !== b.driveCost) return a.driveCost - b.driveCost;
    if (a.actions.length !== b.actions.length) return a.actions.length - b.actions.length;
    if (a.hasRapidCancel !== b.hasRapidCancel) return a.hasRapidCancel ? 1 : -1;
    return a.id.localeCompare(b.id);
  });

  return solutions.slice(0, 120);
}

/**
 * Intelligent Okizeme Solver:
 * Automatically computes valid single & multi-move Frame Kill combinations for any character & KD.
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
    requireMeterless?: boolean;
    requireTopPractical?: boolean;
    prioritizeForwardMovement?: boolean;
    sortBy?: 'block_desc' | 'hit_desc';
    sortOrder?: 'desc' | 'asc';
  }
): FrameKillSolution[] {
  const maxActions = options?.maxActions ?? 3;
  const prioritizeForwardMovement = options?.prioritizeForwardMovement ?? true;

  if (options?.requireSafeJump) {
    return solveTargetAdvantageFrameKills(character, kdAdvantage, {
      exactAdv: options.safeJumpAdv ?? Math.max(1, character.jumpTotalFrames - 3),
      mode: 'safe_jump',
      resourceFilter: options.resourceFilter,
      requireTopPractical: options.requireTopPractical,
      requireMeterless: options.requireMeterless,
      prioritizeForwardMovement,
      maxActions,
    });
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
      prioritizeForwardMovement,
      sortOrder: options.sortOrder ?? 'desc',
      maxActions,
    });
  }

  const solutions: FrameKillSolution[] = [];
  const seenSequences = new Set<string>();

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
    (currentKills, seqInfo) => {
      for (const meaty of meatyCandidates) {
        const calc = calculateMeaty(
          kdAdvantage,
          seqInfo.totalSpent,
          meaty,
          currentKills,
          character.jumpTotalFrames,
          seqInfo
        );

        if (calc.activeFrameHit > (meaty.activeFrames?.length || meaty.active || 1) || calc.remainingAdvantage < 0) {
          continue;
        }

        if (options?.resourceFilter === 'meterless_only' && calc.usesAnyResource) continue;
        if (options?.resourceFilter === 'resource_only' && !calc.usesAnyResource) continue;
        if (options?.requireMeterless && calc.usesAnyResource) continue;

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
            sequenceInfo: seqInfo,
            totalFrames: seqInfo.totalSpent,
            calculation: calc,
            driveCost: calc.driveCost,
            practicalityRating: calc.practicalityRating,
            hasRapidCancel: calc.hasRapidCancelChain,
          });
        }
      }
    },
    maxActions
  );

  const tierWeight: Record<PracticalityRating, number> = {
    S_PRO: 500,
    A_STABLE: 450,
    B_METER_EXPENSIVE: 200,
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

    if (calc.targetMove?.category === 'throw') {
      score += calc.isMeatyThrow ? 110 : -40;
    } else {
      if (calc.effectiveOnBlock >= 3) score += 150;
      else if (calc.effectiveOnBlock === 2) score += 110;
      else if (calc.effectiveOnBlock === 1) score += 70;
      else if (calc.effectiveOnBlock === 0) score += 30;
      else score += calc.effectiveOnBlock * 12;

      if (calc.isMeatyActiveFrameBonus) score += 60;
      if (calc.gapBeforeHit === 0) score += 40;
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
        const distDiff = (y.calculation.forwardDistance || 0) - (x.calculation.forwardDistance || 0);
        if (Math.abs(distDiff) > 0.02) return distDiff;
      }
      if (x.driveCost !== y.driveCost) return x.driveCost - y.driveCost;
      if (x.actions.length !== y.actions.length) return x.actions.length - y.actions.length;
      if (y.calculation.activeFrameHit !== x.calculation.activeFrameHit) {
        return y.calculation.activeFrameHit - x.calculation.activeFrameHit;
      }
      return x.id.localeCompare(y.id);
    };

    if (options?.sortBy === 'block_desc') {
      if (b.calculation.effectiveOnBlock !== a.calculation.effectiveOnBlock) {
        return b.calculation.effectiveOnBlock - a.calculation.effectiveOnBlock;
      }
      if (prioritizeForwardMovement) {
        const distDiff = (b.calculation.forwardDistance || 0) - (a.calculation.forwardDistance || 0);
        if (Math.abs(distDiff) > 0.02) return distDiff;
      }
      if (b.calculation.effectiveOnHit !== a.calculation.effectiveOnHit) {
        return b.calculation.effectiveOnHit - a.calculation.effectiveOnHit;
      }
      return compareStealthTieBreakers(a, b);
    }

    if (options?.sortBy === 'hit_desc') {
      if (b.calculation.effectiveOnHit !== a.calculation.effectiveOnHit) {
        return b.calculation.effectiveOnHit - a.calculation.effectiveOnHit;
      }
      if (prioritizeForwardMovement) {
        const distDiff = (b.calculation.forwardDistance || 0) - (a.calculation.forwardDistance || 0);
        if (Math.abs(distDiff) > 0.02) return distDiff;
      }
      if (b.calculation.effectiveOnBlock !== a.calculation.effectiveOnBlock) {
        return b.calculation.effectiveOnBlock - a.calculation.effectiveOnBlock;
      }
      return compareStealthTieBreakers(a, b);
    }

    if (prioritizeForwardMovement) {
      const distDiff = (b.calculation.forwardDistance || 0) - (a.calculation.forwardDistance || 0);
      if (Math.abs(distDiff) > 0.02) return distDiff;
    }
    return computeRankingScore(b) - computeRankingScore(a);
  });

  return solutions.slice(0, 100);
}
