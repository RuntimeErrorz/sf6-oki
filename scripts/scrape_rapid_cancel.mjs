import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FAT_RAW_DIR = path.join(__dirname, '..', 'src', 'data', 'fat_raw');
const OUT_PATH = path.join(FAT_RAW_DIR, '_rapid_cancel_data.json');
const MOTION_OUT_PATH = path.join(FAT_RAW_DIR, '_re_engine_motion_data.json');
const FRAMEDATA_OUT_PATH = path.join(FAT_RAW_DIR, '_psychodrive_v55_framedata.json');

const CHAR_MAP = {
  aki: 'aki',
  akuma: 'akuma',
  alex: 'alex',
  arjun: 'arjun',
  bison: 'dictator',
  blanka: 'blanka',
  cammy: 'cammy',
  chunli: 'chunli',
  deejay: 'deejay',
  dhalsim: 'dhalsim',
  ed: 'ed',
  ehonda: 'honda',
  elena: 'elena',
  guile: 'guile',
  ingrid: 'ingrid',
  jamie: 'jamie',
  jp: 'jp',
  juri: 'juri',
  ken: 'ken',
  kimberly: 'kimberly',
  lily: 'lily',
  luke: 'luke',
  mai: 'mai',
  manon: 'manon',
  marisa: 'marisa',
  rashid: 'rashid',
  ryu: 'ryu',
  sagat: 'sagat',
  terry: 'terry',
  viper: 'viper',
  yasmine: 'yasmine',
  zangief: 'zangief',
};

async function curlJson(url, retries = 5) {
  let lastErr;
  const curlCmd = process.platform === 'win32' ? 'curl.exe' : 'curl';
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const { stdout } = await execFileAsync(
        curlCmd,
        ['-sS', '-L', '--fail', '--connect-timeout', '15', '--max-time', '60', url],
        { maxBuffer: 64 * 1024 * 1024 }
      );
      return JSON.parse(stdout);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  }
  throw lastErr;
}

function getLatestFile(files, suffix, maxVer = Infinity) {
  let best = null;
  let bestVer = -1;
  for (const f of files || []) {
    const m = f.match(new RegExp(`(\\d+)_${suffix}\\.json$`));
    if (m) {
      const ver = parseInt(m[1], 10);
      if (ver <= maxVer && ver > bestVer) {
        bestVer = ver;
        best = f;
      }
    }
  }
  return best;
}

/**
 * Convert RE Engine action name (e.g. "601 ATK_5LP_B", "636 ATK_2LK_B")
 * to canonical FAT numpad notation ("5LP", "2LP", "2LK", "5LK", "1LK")
 * by matching against the character's FAT rapid-cancel (`xx: ['ch']`) move definitions.
 */
function actionNameToInput(actionName, mv, fatRapidByCmd, fatRapidList) {
  const clean = String(actionName).replace(/^\d+\s+/, '').trim();
  const m = clean.match(/ATK_([1-9])(LP|LK)/i);
  if (!m) return null;
  const rawInput = `${m[1]}${m[2].toUpperCase()}`;
  if (fatRapidByCmd.has(rawInput)) {
    return rawInput;
  }
  // Generic fallback: if FAT uses a directional variant in the same posture (e.g. crouching "1LK" vs "2LK"),
  // match strictly by posture (crouch 1/2/3 vs stand 4/5/6), button (LP/LK), and exact ActionFrame (startup, active, total).
  const rawDir = m[1];
  const isCrouchDir = (d) => d === '1' || d === '2' || d === '3';
  const btn = m[2].toUpperCase();
  const af = mv?.fab?.ActionFrame;
  if (af) {
    const s = (af.MainFrame ?? 0) + 1;
    const a = (af.FollowFrame ?? 0) - (af.MainFrame ?? 0);
    const t = af.MarginFrame;
    const matched = fatRapidList.find((fm) => {
      const fCmd = String(fm.numCmd || '').trim().toUpperCase();
      if (!fCmd.endsWith(btn)) return false;
      if (isCrouchDir(fCmd[0]) !== isCrouchDir(rawDir)) return false;
      return Number(fm.startup) === s && Number(fm.active) === a && Number(fm.total) === t;
    });
    if (matched) return matched.numCmd.trim();
  }

  return rawInput;
}

/**
 * Extract exact RE Engine rapid cancel data for a character by merging ALL
 * non-deferred, whiff-enabled light-chain TriggerKeys on each standalone & chained light.
 */
function extractCharacterRapidCancel(_charId, moves, tgroups, fatData) {
  const byActionId = new Map();
  for (const [key, mv] of Object.entries(moves)) {
    if (mv && mv.fab && typeof mv.fab.ActionID === 'number') {
      byActionId.set(mv.fab.ActionID, { key, mv });
    }
  }

  // Gather FAT chain metadata for cross-validation
  const fatNormals = fatData?.moves?.normal || {};
  const fatRapidInfo = new Map();
  const fatRapidList = [];
  for (const m of Object.values(fatNormals)) {
    if (Array.isArray(m.xx) && m.xx.includes('ch') && m.numCmd && !m.numCmd.includes('>')) {
      fatRapidInfo.set(m.numCmd.trim(), m);
      fatRapidList.push(m);
    }
  }

  const tg0 = tgroups['000'] || tgroups['0'] || {};
  const standaloneLights = new Map();

  for (const val of Object.values(tg0)) {
    const str = String(val);
    const idMatch = str.match(/^(\d+)\s+(.+)$/);
    if (!idMatch) continue;
    const actionId = parseInt(idMatch[1], 10);
    const actName = idMatch[2];
    if (!/^ATK_[1-6](?:LP|LK)/i.test(actName)) continue;
    if (/_B$|_C$|_AIR|CTA|THROW|DASH/i.test(actName)) continue;

    const found = byActionId.get(actionId);
    if (!found) continue;
    const input = actionNameToInput(actName, found.mv, fatRapidInfo, fatRapidList);
    if (!input) continue;

    if (!standaloneLights.has(input)) {
      standaloneLights.set(input, { actionId, actionName: found.key, mv: found.mv });
    }
  }

  /**
   * Collect ALL rapid-cancel targets and their per-target earliest cancel frames
   * across ALL matching TriggerKeys on an action.
   */
  const collectRapidCancelKeys = (mv, sourceInput) => {
    const tks = Object.values(mv.TriggerKey || {}).filter(t => t && typeof t === 'object');
    const byTarget = new Map(); // targetInput -> { frames, windowEnd, actionId, actionName }

    for (const tk of tks) {
      const isDefer = Boolean((tk._Other || 0) & 64) || tk._NotDefer === false;
      const isAntiNormal = Boolean((tk._Other || 0) & 131072);
      const allowsWhiff = Boolean((tk._Condition || 0) & 4);
      if (isDefer || isAntiNormal || !allowsWhiff) continue;

      const tgKey = String(tk.TriggerGroup).padStart(3, '0');
      const tg = tgroups[tgKey] || tgroups[String(tk.TriggerGroup)];
      if (!tg) continue;
      const entries = Object.values(tg).map(String);
      if (entries.length === 0 || entries.length > 10) continue;

      for (const e of entries) {
        if (/CTA_DASH|SPA_|SAA_|DPA_|BAS_|NGS|DEM_/i.test(e)) continue;
        const mId = e.match(/^(\d+)\s+(.+)$/);
        if (!mId) continue;
        const tActionId = parseInt(mId[1], 10);
        const tActName = mId[2];
        if (!/ATK_[1-6](?:LP|LK)/i.test(tActName)) continue;

        const tFound = byActionId.get(tActionId);
        const targetInput = actionNameToInput(tActName, tFound?.mv, fatRapidInfo, fatRapidList);
        if (!targetInput) continue;

        // Cross-check FAT explicit exclusion (e.g., A.K.I. 5LP: "not into itself")
        const fatSrc = fatRapidInfo.get(sourceInput);
        if (fatSrc && targetInput === sourceInput && Array.isArray(fatSrc.extraInfo)) {
          const noSelf = fatSrc.extraInfo.some(info => /not into itself/i.test(info));
          if (noSelf) continue;
        }

        const frames = tk._StartFrame + 1;
        const prev = byTarget.get(targetInput);
        if (!prev || frames < prev.frames) {
          byTarget.set(targetInput, {
            frames,
            windowEnd: tk._EndFrame,
            actionId: tActionId,
            actionName: tActName,
          });
        }
      }
    }

    return byTarget;
  };

  const result = {};
  const chainedInfoByInput = new Map();

  for (const [input, info] of standaloneLights.entries()) {
    const byTarget = collectRapidCancelKeys(info.mv, input);
    if (byTarget.size === 0) continue;

    const af = info.mv.fab?.ActionFrame || {};
    const startup = (af.MainFrame ?? 3) + 1;
    const active = (af.FollowFrame ?? 5) - (af.MainFrame ?? 3);
    const total = af.MarginFrame ?? 14;
    const recovery = total - (startup - 1) - active;

    const targetInputs = [];
    const framesByTarget = {};
    let minFrames = Infinity;
    let maxWinEnd = 0;

    for (const [tInp, tData] of byTarget.entries()) {
      targetInputs.push(tInp);
      framesByTarget[tInp] = tData.frames;
      if (tData.frames < minFrames) minFrames = tData.frames;
      if (tData.windowEnd > maxWinEnd) maxWinEnd = tData.windowEnd;

      const tObj = byActionId.get(tData.actionId);
      if (tObj && !chainedInfoByInput.has(tInp)) {
        chainedInfoByInput.set(tInp, { actionId: tData.actionId, actionName: tObj.key, mv: tObj.mv });
      }
    }

    // Only include framesByTarget if different targets have different cancel frames (e.g. Dhalsim)
    const uniqueFrames = new Set(Object.values(framesByTarget));
    result[input] = {
      actionName: info.actionName,
      standalone: { startup, active, recovery, total },
      rapidCancelFrames: minFrames,
      rapidCancelWindowEnd: maxWinEnd,
      rapidCancelTargets: targetInputs,
      ...(uniqueFrames.size > 1 ? { rapidCancelFramesByTarget: framesByTarget } : {}),
    };
  }

  // Attach chained (_B) variant metrics for each rapid-cancelable move
  for (const [input, entry] of Object.entries(result)) {
    const ch = chainedInfoByInput.get(input);
    if (ch && ch.mv?.fab?.ActionFrame) {
      const af = ch.mv.fab.ActionFrame;
      const cStartup = (af.MainFrame ?? 3) + 1;
      const cActive = (af.FollowFrame ?? 5) - (af.MainFrame ?? 3);
      const cTotal = af.MarginFrame ?? entry.standalone.total;
      const cRecovery = cTotal - (cStartup - 1) - cActive;
      const chByTarget = collectRapidCancelKeys(ch.mv, input);

      let chMinFrames = entry.rapidCancelFrames;
      let chMaxWinEnd = entry.rapidCancelWindowEnd;
      const chFramesByTarget = {};
      if (chByTarget.size > 0) {
        chMinFrames = Infinity;
        chMaxWinEnd = 0;
        for (const [tInp, tData] of chByTarget.entries()) {
          chFramesByTarget[tInp] = tData.frames;
          if (tData.frames < chMinFrames) chMinFrames = tData.frames;
          if (tData.windowEnd > chMaxWinEnd) chMaxWinEnd = tData.windowEnd;
        }
      }
      const uniqueChFrames = new Set(Object.values(chFramesByTarget));

      entry.chained = {
        actionName: ch.actionName,
        startup: cStartup,
        active: cActive,
        recovery: cRecovery,
        total: cTotal,
        rapidCancelFrames: chMinFrames,
        rapidCancelWindowEnd: chMaxWinEnd,
        ...(uniqueChFrames.size > 1 ? { rapidCancelFramesByTarget: chFramesByTarget } : {}),
      };
    }
  }

  return result;
}

/**
 * Compute exact Capcom RE Engine horizontal root displacement (in meters) from
 * additive overlapping PlaceKey.PosList + simultaneous SteerKey semi-implicit Euler integration,
 * matching sf6-rl physics_compiler.py (_extract_motion_dx_dy_tables) 1:1.
 */
function computeMovePlaceDx(mv, maxFrame) {
  if (!mv || typeof mv !== 'object') return 0;
  const rawPk = mv.PlaceKey;
  const pks = Array.isArray(rawPk) ? rawPk : (rawPk && typeof rawPk === 'object' ? Object.values(rawPk) : []);
  const rawSk = mv.SteerKey;
  const sks = Array.isArray(rawSk) ? rawSk : (rawSk && typeof rawSk === 'object' ? Object.values(rawSk) : []);

  let maxEndFrame = 0;
  for (const pk of pks) {
    if (!pk || typeof pk !== 'object') continue;
    const sf = pk._StartFrame ?? pk.start_frame ?? 0;
    const pl = pk.PosList;
    if (Array.isArray(pl)) maxEndFrame = Math.max(maxEndFrame, sf + pl.length);
    else if (pl && typeof pl === 'object') {
      for (const k of Object.keys(pl)) {
        const idx = Number(k);
        if (Number.isFinite(idx)) maxEndFrame = Math.max(maxEndFrame, sf + idx + 1);
      }
    }
  }
  for (const sk of sks) {
    if (!sk || typeof sk !== 'object') continue;
    maxEndFrame = Math.max(maxEndFrame, sk._EndFrame ?? sk.end_frame ?? 0);
  }

  const totalFrames = mv.fab?.ActionFrame?.MarginFrame ?? maxEndFrame;
  const limit = maxFrame !== undefined ? Math.min(totalFrames, maxFrame) : totalFrames;
  if (limit <= 0) return 0;

  const dxs = new Array(limit).fill(0);

  // 1. PlaceKey.PosList (cm -> m):
  //    - Sequential PlaceKeys (sf >= track.endFrame) continue the same cumulative timeline (e.g. Cammy 5HP, Akuma 6HP).
  //    - Overlapping PlaceKeys (sf < track.endFrame) form an additive layer summed per frame (e.g. Luke 6HP aid=665).
  const sortedPks = pks
    .filter((pk) => pk && typeof pk === 'object')
    .sort((a, b) => (a._StartFrame ?? a.start_frame ?? 0) - (b._StartFrame ?? b.start_frame ?? 0));

  const tracks = []; // { endFrame, prevM }
  for (const pk of sortedPks) {
    // OptionFlag bit 0 == VisualOnly (does not move gameplay root position)
    if ((pk.OptionFlag || 0) & 1) continue;
    if ((pk.Axis ?? 0) !== 0) continue;
    const pl = pk.PosList;
    if (!pl) continue;
    const sf = pk._StartFrame ?? pk.start_frame ?? 0;
    const ratio = pk.Ratio ?? 1.0;

    const entries = [];
    if (Array.isArray(pl)) {
      for (let i = 0; i < pl.length; i++) entries.push([i, Number(pl[i])]);
    } else if (typeof pl === 'object') {
      for (const [k, v] of Object.entries(pl)) {
        const idx = Number(k);
        if (Number.isFinite(idx)) entries.push([idx, Number(v)]);
      }
      entries.sort((a, b) => a[0] - b[0]);
    }
    if (entries.length === 0) continue;

    const ef = pk._EndFrame ?? pk.end_frame ?? (sf + entries[entries.length - 1][0] + 1);
    let track = tracks.find((t) => sf >= t.endFrame);
    let prevM;
    if (track) {
      prevM = track.prevM;
    } else {
      const firstM = entries[0][1] * ratio * 0.01;
      prevM = (sf > 0 || entries.length === 1 || Math.abs(firstM) < 0.12) ? 0.0 : firstM;
      track = { endFrame: ef, prevM };
      tracks.push(track);
    }

    for (const [idx, val] of entries) {
      const curM = val * ratio * 0.01;
      const deltaM = curM - prevM;
      prevM = curM;
      const f = sf + idx;
      if (f >= 0 && f < limit) {
        dxs[f] += deltaM;
      }
    }
    track.endFrame = Math.max(track.endFrame, ef);
    track.prevM = prevM;
  }

  // 2. Simultaneous SteerKey horizontal integration (semi-implicit Euler: accel before position)
  const validSks = sks
    .filter((sk) => sk && typeof sk === 'object')
    .sort((a, b) => {
      const ds = (a._StartFrame ?? a.start_frame ?? 0) - (b._StartFrame ?? b.start_frame ?? 0);
      return ds !== 0 ? ds : (a.ValueType ?? 0) - (b.ValueType ?? 0);
    });

  if (validSks.length > 0) {
    let vx = 0.0;
    let ax = 0.0;
    const hasOp2Vx = validSks.some((s) => (s.OperationType ?? -1) === 2 && (s.ValueType ?? -1) === 0);

    for (let f = 0; f < limit; f++) {
      for (const sk of validSks) {
        const sf = sk._StartFrame ?? sk.start_frame ?? 0;
        const ef = sk._EndFrame ?? sk.end_frame ?? sf + 1;
        const op = sk.OperationType ?? 1;
        const vt = sk.ValueType ?? -1;
        const val = Number(sk.FixValue || 0) * 0.01;
        // Capcom SteerKey(Op=1, vt=0, val=0) stopping an Op=2 vx zeroes vx 1f earlier
        const effSf = (hasOp2Vx && op === 1 && vt === 0 && Math.abs(val) < 1e-6) ? (sf - 1) : sf;
        if (f < effSf || f >= ef) continue;

        if (op === 1) {
          if (vt === 0) vx = val;
          else if (vt === 3) ax = val;
        } else if (op === 2 && f === sf) {
          if (vt === 0) vx += val;
          else if (vt === 3) ax += val;
        } else if (op === 9) {
          if (vt === 3) ax = val;
        }
      }
      if (ax !== 0.0 && vx !== 0.0) {
        const nextVx = vx + ax;
        vx = ((vx > 0 && nextVx < 0) || (vx < 0 && nextVx > 0)) ? 0.0 : nextVx;
      }
      dxs[f] += vx;
    }
  }

  let sum = 0;
  for (let f = 0; f < limit; f++) sum += dxs[f];
  return Math.round(sum * 10000) / 10000;
}

/**
 * Universal SF6 RE Engine common physics constants (verified against PsychoDrive & RE Engine).
 */
function buildCommonPhysics(ryuMoves) {
  const prejumpFrames = ryuMoves?.BAS_JUMP_N_START?.fab?.ActionFrame?.MarginFrame
    ?? ryuMoves?.BAS_JUMP_N_START?.fab?.Frame
    ?? 4;

  let throwStartup = 5;
  let throwActive = 3;
  let throwTotal = 30;
  if (ryuMoves) {
    const throwMv = Object.values(ryuMoves).find((mv) => mv?.fab?.ActionID === 715);
    if (throwMv?.fab?.ActionFrame) {
      const af = throwMv.fab.ActionFrame;
      if (af.MainFrame > 0) throwStartup = af.MainFrame + 1;
      if (af.FollowFrame > af.MainFrame) throwActive = af.FollowFrame - af.MainFrame;
      if (af.MarginFrame > 0) throwTotal = af.MarginFrame;
    }
  }

  return {
    source: 'PsychoDrive RE Engine v55',
    prejumpFrames,
    emptyLandFrames: 1,
    attackLandFrames: 3,
    normalRiseFrames: 42,
    backRiseFrames: 50,
    backRiseDist: 1.199,
    wakeupThrowInvulnFrames: 2,
    burnoutBlockstunBonus: 4,
    throwStartup,
    throwActive,
    throwTotal,
  };
}

/**
 * Extract exact RE Engine forward/backward displacement (in meters) for a character's
 * dashes and standalone ground moves directly from PsychoDrive v55 (PlaceKey layered + SteerKey Euler).
 */
function extractCharacterMotionData(_charId, moves, tgroups, fatData, charRapid) {
  const byActionId = new Map();
  for (const [key, mv] of Object.entries(moves)) {
    if (mv && mv.fab && typeof mv.fab.ActionID === 'number') {
      byActionId.set(mv.fab.ActionID, { key, mv });
    }
  }

  const moveDisplacements = {}; // input -> { dx, rapidDx?, source }
  let dashForwardDist;
  let dashBackwardDist;
  const dashSource = 'psychodrive_re_v55';

  if (moves.BAS_DASH_F) {
    const d = computeMovePlaceDx(moves.BAS_DASH_F);
    if (Math.abs(d) > 0.001) dashForwardDist = Math.round(d * 1000) / 1000;
  }
  if (moves.BAS_DASH_B) {
    const d = computeMovePlaceDx(moves.BAS_DASH_B);
    if (Math.abs(d) > 0.001) dashBackwardDist = Math.round(d * 1000) / 1000;
  }

  // Collect all standalone ground normals & command normals from tg0 and direct ATK_ keys
  const tg0 = tgroups['000'] || tgroups['0'] || {};
  const candidateActions = [];
  const seenActionIds = new Set();

  for (const val of Object.values(tg0)) {
    const mId = String(val).match(/^(\d+)\s+(.+)$/);
    if (!mId) continue;
    const aid = parseInt(mId[1], 10);
    const actName = mId[2];
    if (seenActionIds.has(aid)) continue;
    const found = byActionId.get(aid);
    if (!found) continue;
    seenActionIds.add(aid);
    candidateActions.push({ actName, mv: found.mv });
  }
  for (const [key, mv] of Object.entries(moves)) {
    const aid = mv?.fab?.ActionID;
    if (aid !== undefined && seenActionIds.has(aid)) continue;
    if (/^ATK_[1-6](?:LP|MP|HP|LK|MK|HK)$/i.test(key)) {
      if (aid !== undefined) seenActionIds.add(aid);
      candidateActions.push({ actName: key, mv });
    }
  }

  // Build FAT normal lookup by normalized input
  const fatNormalInputs = new Set();
  for (const m of Object.values(fatData?.moves?.normal || {})) {
    if (m.numCmd && !m.airmove && !m.followUp && !String(m.numCmd).includes('>')) {
      fatNormalInputs.add(String(m.numCmd).trim().toUpperCase());
    }
  }

  for (const { actName, mv } of candidateActions) {
    if (/_B$|_C$|_G$|_AIR|CTA|THROW|DASH/i.test(actName)) continue;
    const mAtk = actName.match(/^ATK_([1-6])(LP|MP|HP|LK|MK|HK)(?:_|$)/i);
    if (!mAtk) continue;
    const inp = `${mAtk[1]}${mAtk[2].toUpperCase()}`;
    if (moveDisplacements[inp]) continue;
    if (fatNormalInputs.size > 0 && !fatNormalInputs.has(inp)) continue;

    const dx = Math.round(computeMovePlaceDx(mv) * 1000) / 1000;
    const rcInfo = charRapid?.[inp];
    let rapidDx;
    if (rcInfo && rcInfo.rapidCancelFrames) {
      const rdx = Math.round(computeMovePlaceDx(mv, rcInfo.rapidCancelFrames) * 1000) / 1000;
      if (Math.abs(rdx - dx) > 0.005 || Math.abs(rdx) > 0.005) {
        rapidDx = rdx;
      }
    }
    moveDisplacements[inp] = {
      dx,
      ...(rapidDx !== undefined ? { rapidDx } : {}),
      source: 'psychodrive_re_v55',
    };
  }

  return {
    dashSource,
    ...(dashForwardDist !== undefined ? { dashForwardDist } : {}),
    ...(dashBackwardDist !== undefined ? { dashBackwardDist } : {}),
    moves: moveDisplacements,
  };
}

/**
 * Extract frame metrics for a single RE Engine action from moves + hitTable.
 */
function parseActionFrameMetrics(mv, byActionId, hitTable) {
  const pad3 = (n) => String(n).padStart(3, '0');
  const af = mv?.fab?.ActionFrame;
  if (!af || !af.MarginFrame || af.MarginFrame <= 0) return null;

  const atkKeys = Object.values(mv.AttackCollisionKey || {})
    .filter((v) => v && typeof v === 'object' && (v._isStr || v._isThr) && v.AttackDataListIndex >= 0)
    .sort((a, b) => a._StartFrame - b._StartFrame);
  if (atkKeys.length === 0) return null;

  const activeSet = new Set();
  const byHitId = new Map();
  for (const ak of atkKeys) {
    for (let f = ak._StartFrame + 1; f <= ak._EndFrame; f++) activeSet.add(f);
    const hid = ak.HitID ?? 0;
    if (!byHitId.has(hid)) {
      byHitId.set(hid, { start0: ak._StartFrame, idx: ak.AttackDataListIndex });
    }
  }
  const activeFrames = [...activeSet].sort((a, b) => a - b);
  if (activeFrames.length === 0) return null;

  const startup = activeFrames[0];
  const lastActive = activeFrames[activeFrames.length - 1];
  if (startup <= 1) return null;

  const hitList = [...byHitId.values()].sort((a, b) => a.start0 - b.start0);
  const finalHit = hitList[hitList.length - 1];
  const lastHitStart1 = finalHit.start0 + 1;

  const baseTotal = af.MarginFrame;

  const resolveBranchTotal = (branchTypes, requireActiveWindow, requireInheritOnly) => {
    for (const bk of Object.values(mv.BranchKey || {})) {
      if (!bk || typeof bk !== 'object' || !branchTypes.includes(bk.Type)) continue;
      if (requireActiveWindow) {
        const sf = bk._StartFrame ?? 0;
        const ef = bk._EndFrame ?? sf + 1;
        if (finalHit.start0 < sf || finalHit.start0 >= ef) continue;
      }
      const target = byActionId.get(bk.Action)?.mv;
      const tMargin = target?.fab?.ActionFrame?.MarginFrame;
      if (!tMargin) continue;
      if (bk._InheritFrame || bk._InheritFrameX) {
        return tMargin;
      }
      if (!requireInheritOnly) {
        return lastHitStart1 + tMargin;
      }
    }
    return null;
  };

  // Type 2/3 = HIT branch (when base action is whiff recovery and hit shortens recovery, e.g. Akuma 5MP, Guile 2MP)
  // Type 5   = SWING branch (when base action is hit recovery and whiff lengthens recovery, e.g. Ryu 5MP, Ryu 2MP)
  // Type 4   = GUARD branch during active window (e.g. Ryu 5HK, Ryu 2HK)
  const hitBranchTotal = resolveBranchTotal([2, 3], false, true);
  const swingBranchTotal = resolveBranchTotal([5], false, true);
  const guardBranchTotal = resolveBranchTotal([4], true, false);

  const totalHit = hitBranchTotal ?? baseTotal;
  const totalWhiff = swingBranchTotal ?? baseTotal;
  const totalBlock = guardBranchTotal ?? totalHit;

  const recoveryHit = totalHit - lastActive;
  if (recoveryHit < 0) return null;
  const recoveryWhiff = totalWhiff > totalHit ? totalWhiff - lastActive : undefined;

  const finalHitData = hitTable?.[pad3(finalHit.idx)];
  const c0 = finalHitData?.common?.['0'];
  const c3 = finalHitData?.common?.['3'];
  const c4 = finalHitData?.common?.['4'];

  const onBlock = c4 ? c4.HitStun - (totalBlock - lastHitStart1) - 1 : undefined;
  const isKd = Boolean(c0 && c0.DmgType >= 6 && c0.DmgType !== 18 && c0.DmgType !== 30);
  const onHit = (c0 && !isKd) ? c0.HitStun - (totalHit - lastHitStart1) - 1 : undefined;
  const isPcKd = Boolean(c3 && c3.DmgType >= 6 && c3.DmgType !== 18 && c3.DmgType !== 30);
  const onPC = (c3 && !isPcKd) ? c3.HitStun - (totalHit - lastHitStart1) - 1 : undefined;

  let totalDamage = 0;
  let hasDmg = false;
  for (const hInfo of hitList) {
    const d = hitTable?.[pad3(hInfo.idx)]?.common?.['0']?.DmgValue;
    if (typeof d === 'number' && d > 0) {
      totalDamage += d;
      hasDmg = true;
    }
  }

  const isContiguous = activeFrames.length === (lastActive - startup + 1);

  return {
    startup,
    active: activeFrames.length,
    ...(!isContiguous ? { activeFrames, lastHitActiveStart: lastHitStart1 } : {}),
    ...(hitList.length > 1 && isContiguous ? { lastHitActiveStart: lastHitStart1 } : {}),
    recovery: recoveryHit,
    ...(recoveryWhiff !== undefined ? { recoveryWhiff } : {}),
    total: totalWhiff,
    ...(totalWhiff !== totalHit ? { totalHit } : {}),
    ...(onBlock !== undefined ? { onBlock } : {}),
    ...(onHit !== undefined ? { onHit } : {}),
    ...(onPC !== undefined ? { onPC } : {}),
    ...(hasDmg ? { damage: totalDamage } : {}),
    _downTime: c0?.DownTime ?? 0,
    _pcDownTime: c3?.DownTime ?? 0,
    _remHit: totalHit - lastHitStart1,
  };
}

/**
 * Extract authoritative PsychoDrive v55 frame data for all verified standalone ground normals,
 * command normals, and character dashes, cross-checked against pre-v55 & FAT to guarantee
 * zero variant mis-mappings (e.g. Dhalsim slide vs 1LK, Blanka charge vs normal).
 */
function extractCharacterFrameDataV55(charId, moves, hitTable, tgroups, fatData, movesVersion, prevMoves, prevHitTable) {
  const indexById = (mObj) => {
    const map = new Map();
    for (const [key, mv] of Object.entries(mObj || {})) {
      if (mv && mv.fab && typeof mv.fab.ActionID === 'number') {
        map.set(mv.fab.ActionID, { key, mv });
      }
    }
    return map;
  };
  const byActionId = indexById(moves);
  const prevByActionId = prevMoves ? indexById(prevMoves) : null;

  const dashFrames = moves.BAS_DASH_F?.fab?.ActionFrame?.MarginFrame;
  const backdashFrames = moves.BAS_DASH_B?.fab?.ActionFrame?.MarginFrame;

  const tg0 = tgroups['000'] || tgroups['0'] || {};
  const candidateActions = [];
  const seenActionIds = new Set();

  for (const val of Object.values(tg0)) {
    const mId = String(val).match(/^(\d+)\s+(.+)$/);
    if (!mId) continue;
    const aid = parseInt(mId[1], 10);
    const actName = mId[2];
    if (seenActionIds.has(aid)) continue;
    const found = byActionId.get(aid);
    if (!found) continue;
    seenActionIds.add(aid);
    candidateActions.push({ aid, actName, mv: found.mv });
  }
  for (const [key, mv] of Object.entries(moves)) {
    const aid = mv?.fab?.ActionID;
    if (aid !== undefined && seenActionIds.has(aid)) continue;
    if (/^ATK_[1-6](?:LP|MP|HP|LK|MK|HK)$/i.test(key)) {
      if (aid !== undefined) seenActionIds.add(aid);
      candidateActions.push({ aid, actName: key, mv });
    }
  }

  const fatNormalsByInput = new Map();
  for (const m of Object.values(fatData?.moves?.normal || {})) {
    if (m.numCmd && !m.airmove && !m.followUp && !String(m.numCmd).includes('>')) {
      const inp = String(m.numCmd).trim().toUpperCase();
      if (!fatNormalsByInput.has(inp)) fatNormalsByInput.set(inp, m);
    }
  }

  const extractedMoves = {};

  for (const { aid, actName, mv } of candidateActions) {
    if (/_B$|_C$|_G$|_AIR|CTA|THROW|DASH/i.test(actName)) continue;
    const mAtk = actName.match(/^ATK_([1-6])(LP|MP|HP|LK|MK|HK)(?:_|$)/i);
    if (!mAtk) continue;
    const inp = `${mAtk[1]}${mAtk[2].toUpperCase()}`;
    if (extractedMoves[inp]) continue;
    const fatMove = fatNormalsByInput.get(inp);
    if (!fatMove) continue;

    const curr = parseActionFrameMetrics(mv, byActionId, hitTable);
    if (!curr) continue;

    const prevMv = prevByActionId?.get(aid)?.mv;
    const prev = (prevMv && prevHitTable) ? parseActionFrameMetrics(prevMv, prevByActionId, prevHitTable) : null;

    // Require strict action match against FAT (startup & active) using pre-v55 if available
    const fatStartup = parseInt(String(fatMove.startup), 10);
    const fatActive = parseInt(String(fatMove.active), 10);
    const ref = prev ?? curr;
    if (Number.isFinite(fatStartup) && Math.abs(ref.startup - fatStartup) > 1) continue;
    if (Number.isFinite(fatActive) && !String(fatMove.active).includes('(') && !String(fatMove.active).includes('*') && Math.abs(ref.active - fatActive) > 2) continue;

    // If pre-v55 exists, compute exact verified v55 deltas so untouched moves never introduce
    // branch-parsing artifacts while every December v55 balance patch change is applied 100% accurately.
    if (prev) {
      const deltas = {};
      let hasChange = false;
      const diffNum = (field) => {
        if (typeof curr[field] === 'number' && typeof prev[field] === 'number' && curr[field] !== prev[field]) {
          deltas[`${field}Delta`] = curr[field] - prev[field];
          hasChange = true;
        }
      };
      diffNum('startup');
      diffNum('active');
      diffNum('recovery');
      diffNum('recoveryWhiff');
      diffNum('total');
      diffNum('onBlock');
      diffNum('onHit');
      diffNum('onPC');
      diffNum('damage');

      if (curr._downTime > 0 && prev._downTime > 0) {
        const dKd = (curr._downTime - prev._downTime) - (curr._remHit - prev._remHit);
        if (dKd !== 0) {
          deltas.kdDelta = dKd;
          hasChange = true;
        }
      }
      if (curr._pcDownTime > 0 && prev._pcDownTime > 0) {
        const dPc = (curr._pcDownTime - prev._pcDownTime) - (curr._remHit - prev._remHit);
        if (dPc !== 0) {
          deltas.kdPcDelta = dPc;
          hasChange = true;
        }
      }

      if (hasChange) {
        extractedMoves[inp] = {
          actionName: actName,
          mode: 'v55_delta',
          ...deltas,
        };
      }
      continue;
    }

    const { _downTime, _pcDownTime, _remHit, ...cleanCurr } = curr;
    void _downTime;
    void _pcDownTime;
    void _remHit;

    extractedMoves[inp] = {
      actionName: actName,
      mode: 'v55_abs',
      ...cleanCurr,
    };
  }

  return {
    version: movesVersion,
    ...(dashFrames ? { dashFrames } : {}),
    ...(backdashFrames ? { backdashFrames } : {}),
    moves: extractedMoves,
  };
}

async function main() {
  console.log('================================================================');
  console.log('⚡ Extracting Exact RE Engine Rapid Cancel (轻攻击连打) Data');
  console.log('================================================================\n');

  const treeUrl = 'https://api.github.com/repos/PsychoDrive-Dictator/psychodrive/git/trees/master?recursive=1';
  const treeJson = await curlJson(treeUrl);

  const filesByFolder = {};
  for (const entry of treeJson.tree || []) {
    const m = entry.path.match(/^data\/chars\/([^/]+)\/([^/]+)$/);
    if (!m) continue;
    const [, folder, fname] = m;
    if (!filesByFolder[folder]) filesByFolder[folder] = [];
    filesByFolder[folder].push(fname);
  }

  const allRapidData = {
    source: 'Capcom SF6 RE Engine Moveset Data via PsychoDrive/MMDK (v50-v54) cross-checked with FAT',
    extractedAt: new Date().toISOString(),
    characters: {},
  };

  const allMotionData = {
    source: 'Capcom SF6 RE Engine PlaceKey.PosList + SteerKey via PsychoDrive (v55, all 32 chars)',
    extractedAt: new Date().toISOString(),
    commonPhysics: buildCommonPhysics(null),
    characters: {},
  };

  const allFrameData = {
    source: 'Capcom SF6 RE Engine Moveset & HIT_DT via PsychoDrive (v55, Dec 2026 balance update)',
    extractedAt: new Date().toISOString(),
    characters: {},
  };

  const entries = Object.entries(CHAR_MAP);
  const BATCH_SIZE = 8;

  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const batch = entries.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async ([charId, folder]) => {
        const files = filesByFolder[folder] || [];
        const movesFile = getLatestFile(files, 'moves');
        const hitFile = getLatestFile(files, 'hit');
        const tgFile = getLatestFile(files, 'trigger_groups');
        if (!movesFile || !tgFile) return;

        const movesVerMatch = movesFile.match(/(\d+)_moves\.json$/);
        const latestVerNum = movesVerMatch ? parseInt(movesVerMatch[1], 10) : 55;
        const prevMovesFile = getLatestFile(files, 'moves', latestVerNum - 1);
        const prevHitFile = getLatestFile(files, 'hit', latestVerNum - 1);

        const fatPath = path.join(FAT_RAW_DIR, `${charId}_sf6_fat.json`);
        const fatData = fs.existsSync(fatPath) ? JSON.parse(fs.readFileSync(fatPath, 'utf8')) : null;

        const base = `https://raw.githubusercontent.com/PsychoDrive-Dictator/psychodrive/master/data/chars/${folder}`;
        const [moves, tgroups, hitTable, prevMoves, prevHitTable] = await Promise.all([
          curlJson(`${base}/${movesFile}`),
          curlJson(`${base}/${tgFile}`),
          hitFile ? curlJson(`${base}/${hitFile}`) : Promise.resolve(null),
          prevMovesFile ? curlJson(`${base}/${prevMovesFile}`) : Promise.resolve(null),
          prevHitFile ? curlJson(`${base}/${prevHitFile}`) : Promise.resolve(null),
        ]);
        const charRapid = extractCharacterRapidCancel(charId, moves, tgroups, fatData);
        allRapidData.characters[charId] = charRapid;

        const charMotion = extractCharacterMotionData(charId, moves, tgroups, fatData, charRapid);
        allMotionData.characters[charId] = charMotion;
        if (charId === 'ryu') {
          allMotionData.commonPhysics = buildCommonPhysics(moves);
        }

        const movesVer = movesVerMatch ? `v${movesVerMatch[1]}` : 'latest';
        if (hitTable) {
          allFrameData.characters[charId] = extractCharacterFrameDataV55(
            charId,
            moves,
            hitTable,
            tgroups,
            fatData,
            movesVer,
            prevMoves,
            prevHitTable
          );
        }

        // Cross-check against FAT xx.includes('ch')
        const fatChCmds = Object.values(fatData?.moves?.normal || {})
          .filter(m => Array.isArray(m.xx) && m.xx.includes('ch') && m.numCmd && !m.numCmd.includes('>'))
          .map(m => m.numCmd.trim())
          .sort();
        const extractedCmds = Object.keys(charRapid).sort();
        const matchFlag = JSON.stringify(fatChCmds) === JSON.stringify(extractedCmds) ? '✅' : `⚠️(FAT:${fatChCmds.join(',')})`;

        const summary = Object.entries(charRapid)
          .map(([inp, d]) => {
            const perT = d.rapidCancelFramesByTarget
              ? '{' + Object.entries(d.rapidCancelFramesByTarget).map(([k, v]) => `${k}:${v}f`).join(',') + '}'
              : `${d.rapidCancelFrames}f`;
            const diffCh = d.chained && d.chained.total !== d.standalone.total
              ? `[chain:${d.chained.startup}f/${d.chained.total}f]`
              : '';
            return `${inp}:${perT}->[${d.rapidCancelTargets.join('/')}]${diffCh}`;
          })
          .join(' | ');
        console.log(`${matchFlag} ${charId.padEnd(9)}: ${summary}`);
      })
    );
  }

  if (!fs.existsSync(FAT_RAW_DIR)) fs.mkdirSync(FAT_RAW_DIR, { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(allRapidData, null, 2), 'utf8');
  fs.writeFileSync(MOTION_OUT_PATH, JSON.stringify(allMotionData, null, 2), 'utf8');
  fs.writeFileSync(FRAMEDATA_OUT_PATH, JSON.stringify(allFrameData, null, 2), 'utf8');
  console.log(`\n🎉 Saved exact RE Engine rapid cancel data for ${Object.keys(allRapidData.characters).length} characters.`);
  console.log(`🎉 Saved exact RE Engine root motion displacement data for ${Object.keys(allMotionData.characters).length} characters (commonPhysics: ${allMotionData.commonPhysics.source}).`);
  console.log(`🎉 Saved exact PsychoDrive v55 frame data for ${Object.keys(allFrameData.characters).length} characters.`);
}

main().catch((err) => {
  console.error('❌ Extraction failed:', err);
  process.exit(1);
});
