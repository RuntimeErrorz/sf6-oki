import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FAT_RAW_DIR = path.join(__dirname, '..', 'src', 'data', 'fat_raw');
const OUT_PATH = path.join(FAT_RAW_DIR, '_rapid_cancel_data.json');
const MOTION_OUT_PATH = path.join(FAT_RAW_DIR, '_re_engine_motion_data.json');
const SF6_RL_TWINS_DIR = process.env.SF6_RL_TWINS_DIR || 'D:/Extra/sf6-rl/data/twins';

// Tier 1 live-verified deep twins in sf6-rl (full per-frame PlaceKey + SteerKey root motion)
const SF6_RL_DEEP_TWINS = new Set(['ryu', 'luke', 'jp']);

const SF6_RL_MOVE_KEY_TO_INPUT = {
  lp: '5LP',
  cr_lp: '2LP',
  mp: '5MP',
  cr_mp: '2MP',
  hp: '5HP',
  cr_hp: '2HP',
  lk: '5LK',
  cr_lk: '2LK',
  mk: '5MK',
  cr_mk: '2MK',
  hk: '5HK',
  cr_hk: '2HK',
  fwd_mp: '6MP',
  back_hp: '4HP',
  fwd_hp: '6HP',
  back_hk: '4HK',
  throw: 'LP+LK',
};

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

async function curlJson(url, retries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  }
  throw lastErr;
}

function getLatestFile(files, suffix) {
  let best = null;
  let bestVer = -1;
  for (const f of files || []) {
    const m = f.match(new RegExp(`(\\d+)_${suffix}\\.json$`));
    if (m) {
      const ver = parseInt(m[1], 10);
      if (ver > bestVer) {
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
 * Compute exact Capcom RE Engine horizontal root displacement (in meters) from PlaceKey.PosList
 * (and SteerKey when PlaceKey is absent), matching sf6-rl compiler.py (_extract_motion_dx_dy_tables).
 */
function computeMovePlaceDx(mv, maxFrame) {
  if (!mv || typeof mv !== 'object') return 0;
  const rawPk = mv.PlaceKey;
  const pks = Array.isArray(rawPk) ? rawPk : (rawPk && typeof rawPk === 'object' ? Object.values(rawPk) : []);
  const posX = new Map();

  const sortedPks = pks
    .filter((pk) => pk && typeof pk === 'object')
    .sort((a, b) => (a._StartFrame ?? a.start_frame ?? 0) - (b._StartFrame ?? b.start_frame ?? 0));

  for (const pk of sortedPks) {
    // OptionFlag bit 0 == VisualOnly (does not move gameplay root position)
    if ((pk.OptionFlag || 0) & 1) continue;
    if ((pk.Axis ?? 0) !== 0) continue;
    const pl = pk.PosList;
    if (!pl) continue;
    const sf = pk._StartFrame ?? pk.start_frame ?? 0;
    const ratio = pk.Ratio ?? 1.0;
    if (Array.isArray(pl)) {
      for (let i = 0; i < pl.length; i++) {
        posX.set(sf + i, Number(pl[i]) * ratio * 0.01);
      }
    } else if (typeof pl === 'object') {
      for (const [k, v] of Object.entries(pl)) {
        const idx = Number(k);
        if (Number.isFinite(idx)) {
          posX.set(sf + idx, Number(v) * ratio * 0.01);
        }
      }
    }
  }

  const totalFrames = mv.fab?.ActionFrame?.MarginFrame ?? (posX.size > 0 ? Math.max(...posX.keys()) + 1 : 0);
  const limit = maxFrame !== undefined ? Math.min(totalFrames, maxFrame) : totalFrames;

  if (posX.size > 0 && limit > 0) {
    let prev = 0;
    let sum = 0;
    for (let f = 0; f < limit; f++) {
      if (posX.has(f)) {
        const cur = posX.get(f);
        sum += cur - prev;
        prev = cur;
      }
    }
    return Math.round(sum * 10000) / 10000;
  }

  // Fallback to SteerKey horizontal velocity integration when PlaceKey is absent
  const rawSk = mv.SteerKey;
  const sks = Array.isArray(rawSk) ? rawSk : (rawSk && typeof rawSk === 'object' ? Object.values(rawSk) : []);
  if (sks.length > 0 && limit > 0) {
    let vx = 0;
    let sum = 0;
    const sortedSks = sks
      .filter((sk) => sk && typeof sk === 'object')
      .sort((a, b) => (a._StartFrame ?? a.start_frame ?? 0) - (b._StartFrame ?? b.start_frame ?? 0));
    for (let f = 0; f < limit; f++) {
      for (const sk of sortedSks) {
        const sf = sk._StartFrame ?? sk.start_frame ?? 0;
        const ef = sk._EndFrame ?? sk.end_frame ?? sf + 1;
        if (f < sf || f >= ef) continue;
        const vt = sk.ValueType ?? -1;
        const op = sk.OperationType ?? -1;
        const val = Number(sk.FixValue || 0) * 0.01;
        if (vt === 0) {
          if (op === 1) vx = val;
          else if (op === 2) vx += val;
        }
      }
      sum += vx;
    }
    return Math.round(sum * 10000) / 10000;
  }

  return 0;
}

/**
 * Load Capcom global common action physics from sf6-rl (D:/Extra/sf6-rl/data/twins) if available.
 */
function loadSf6RlCommonPhysics() {
  const commonPath = path.join(SF6_RL_TWINS_DIR, 'deep_fab', 'sf6_common_actions_deep.json');
  const ryuPath = path.join(SF6_RL_TWINS_DIR, 'roster', 'ryu.json');
  const physics = {
    source: 'default_sf6',
    prejumpFrames: 4,
    emptyLandFrames: 1,
    attackLandFrames: 3,
    normalRiseFrames: 42,
    backRiseFrames: 50,
    backRiseDist: 1.199,
    wakeupThrowInvulnFrames: 2,
    burnoutBlockstunBonus: 4,
    throwStartup: 5,
    throwActive: 3,
    throwTotal: 30,
  };

  if (fs.existsSync(commonPath)) {
    const common = JSON.parse(fs.readFileSync(commonPath, 'utf8')).common_actions || {};
    if (common['33']?.total_frame) physics.prejumpFrames = common['33'].total_frame;
    if (common['340']?.total_frame) physics.normalRiseFrames = common['340'].total_frame;
    if (common['342']?.total_frame) physics.backRiseFrames = common['342'].total_frame;
    const pl342 = common['342']?.place_keys?.[0]?.PosList;
    if (Array.isArray(pl342) && pl342.length > 0) {
      physics.backRiseDist = Math.round(Math.abs(pl342[pl342.length - 1]) * 0.01 * 1000) / 1000;
    }
    physics.source = 'sf6-rl/deep_fab/sf6_common_actions_deep.json';
  }

  if (fs.existsSync(ryuPath)) {
    const ryu = JSON.parse(fs.readFileSync(ryuPath, 'utf8'));
    if (ryu.physics?.empty_land_frames) physics.attackLandFrames = ryu.physics.empty_land_frames;
    if (ryu.physics?.burnout_blockstun_bonus) physics.burnoutBlockstunBonus = ryu.physics.burnout_blockstun_bonus;
    if (ryu.moves?.throw) {
      physics.throwStartup = (ryu.moves.throw.startup_frame ?? 4) + 1;
      physics.throwActive = (ryu.moves.throw.active_end_frame ?? 7) - (ryu.moves.throw.startup_frame ?? 4);
      physics.throwTotal = ryu.moves.throw.total_frames ?? 30;
    }
  }

  return physics;
}

/**
 * Extract exact RE Engine forward/backward displacement (in meters) for a character's
 * dashes and standalone ground moves.
 * Priority 1: sf6-rl live-verified deep twins (ryu, luke, jp)
 * Priority 2: PsychoDrive RE Engine moves.json PlaceKey.PosList / SteerKey
 */
function extractCharacterMotionData(charId, moves, tgroups, fatData, charRapid) {
  const byActionId = new Map();
  for (const [key, mv] of Object.entries(moves)) {
    if (mv && mv.fab && typeof mv.fab.ActionID === 'number') {
      byActionId.set(mv.fab.ActionID, { key, mv });
    }
  }

  const moveDisplacements = {}; // input -> { dx, rapidDx?, source }
  let dashForwardDist;
  let dashBackwardDist;
  let dashSource = 'psychodrive_re';

  // Priority 2 first (fill all ground normals/command normals/dashes from PsychoDrive RE Engine)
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
    if (/_B$|_C$|_AIR|CTA|THROW|DASH/i.test(actName)) continue;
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
      source: 'psychodrive_re',
    };
  }

  // Priority 1 override: sf6-rl live-verified deep twins (ryu, luke, jp)
  if (SF6_RL_DEEP_TWINS.has(charId)) {
    const rlPath = path.join(SF6_RL_TWINS_DIR, 'roster', `${charId}.json`);
    if (fs.existsSync(rlPath)) {
      const rl = JSON.parse(fs.readFileSync(rlPath, 'utf8'));
      const rlMoves = rl.moves || {};
      const sumFramesDx = (m, maxF) => {
        if (!m || !Array.isArray(m.frames)) return 0;
        const limit = maxF !== undefined ? Math.min(m.frames.length, maxF) : m.frames.length;
        let s = 0;
        for (let i = 0; i < limit; i++) s += m.frames[i].dx || 0;
        return Math.round(s * 1000) / 1000;
      };

      if (rlMoves.dash_fwd) {
        dashForwardDist = sumFramesDx(rlMoves.dash_fwd);
        dashSource = 'sf6-rl_live_deep_fab';
      }
      if (rlMoves.dash_back) {
        dashBackwardDist = sumFramesDx(rlMoves.dash_back);
      }

      for (const [rlKey, inp] of Object.entries(SF6_RL_MOVE_KEY_TO_INPUT)) {
        const rm = rlMoves[rlKey];
        if (!rm || !Array.isArray(rm.frames)) continue;
        const dx = sumFramesDx(rm);
        const rcInfo = charRapid?.[inp];
        let rapidDx;
        if (rcInfo && rcInfo.rapidCancelFrames) {
          const rdx = sumFramesDx(rm, rcInfo.rapidCancelFrames);
          if (Math.abs(rdx - dx) > 0.005 || Math.abs(rdx) > 0.005) {
            rapidDx = rdx;
          }
        }
        moveDisplacements[inp] = {
          dx,
          ...(rapidDx !== undefined ? { rapidDx } : {}),
          source: 'sf6-rl_live_deep_fab',
        };
      }
    }
  }

  return {
    dashSource,
    ...(dashForwardDist !== undefined ? { dashForwardDist } : {}),
    ...(dashBackwardDist !== undefined ? { dashBackwardDist } : {}),
    moves: moveDisplacements,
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
    source: 'Priority 1: sf6-rl live RE Engine deep_fab (ryu/luke/jp + common actions) | Priority 2: PsychoDrive RE Engine PlaceKey.PosList/SteerKey (all 32 chars)',
    extractedAt: new Date().toISOString(),
    commonPhysics: loadSf6RlCommonPhysics(),
    characters: {},
  };

  const entries = Object.entries(CHAR_MAP);
  const BATCH_SIZE = 4;

  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const batch = entries.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async ([charId, folder]) => {
        const files = filesByFolder[folder] || [];
        const movesFile = getLatestFile(files, 'moves');
        const tgFile = getLatestFile(files, 'trigger_groups');
        if (!movesFile || !tgFile) return;

        const fatPath = path.join(FAT_RAW_DIR, `${charId}_sf6_fat.json`);
        const fatData = fs.existsSync(fatPath) ? JSON.parse(fs.readFileSync(fatPath, 'utf8')) : null;

        const base = `https://raw.githubusercontent.com/PsychoDrive-Dictator/psychodrive/master/data/chars/${folder}`;
        const [moves, tgroups] = await Promise.all([
          curlJson(`${base}/${movesFile}`),
          curlJson(`${base}/${tgFile}`),
        ]);
        const charRapid = extractCharacterRapidCancel(charId, moves, tgroups, fatData);
        allRapidData.characters[charId] = charRapid;

        const charMotion = extractCharacterMotionData(charId, moves, tgroups, fatData, charRapid);
        allMotionData.characters[charId] = charMotion;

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
  console.log(`\n🎉 Saved exact RE Engine rapid cancel data for ${Object.keys(allRapidData.characters).length} characters.`);
  console.log(`🎉 Saved exact RE Engine root motion displacement data for ${Object.keys(allMotionData.characters).length} characters (commonPhysics: ${allMotionData.commonPhysics.source}).`);
}

main().catch((err) => {
  console.error('❌ Extraction failed:', err);
  process.exit(1);
});
