import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FAT_RAW_DIR = path.join(__dirname, '..', 'src', 'data', 'fat_raw');
const OUT_PATH = path.join(FAT_RAW_DIR, '_rapid_cancel_data.json');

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
  console.log(`\n🎉 Saved exact RE Engine rapid cancel data for ${Object.keys(allRapidData.characters).length} characters.`);
}

main().catch((err) => {
  console.error('❌ Extraction failed:', err);
  process.exit(1);
});
