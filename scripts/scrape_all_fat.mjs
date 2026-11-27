import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FAT_RAW_DIR = path.join(__dirname, '..', 'src', 'data', 'fat_raw');

if (!fs.existsSync(FAT_RAW_DIR)) {
  fs.mkdirSync(FAT_RAW_DIR, { recursive: true });
}

// Map of local charId -> official FAT character key in SF6FrameData.json
const CHARACTER_MAPPINGS = {
  aki: { fatKey: 'A.K.I.', hashtag: '#SF6_AKI', name: 'A.K.I.' },
  akuma: { fatKey: 'Akuma', hashtag: '#SF6_AKUMA', name: 'Akuma' },
  alex: { fatKey: 'Alex', hashtag: '#SF6_ALEX', name: 'Alex' },
  arjun: { fatKey: 'Arjun', hashtag: '#SF6_ARJUN', name: 'Arjun' },
  bison: { fatKey: 'M.Bison', hashtag: '#SF6_MBISON', name: 'M. Bison' },
  blanka: { fatKey: 'Blanka', hashtag: '#SF6_BLANKA', name: 'Blanka' },
  cammy: { fatKey: 'Cammy', hashtag: '#SF6_CAMMY', name: 'Cammy' },
  chunli: { fatKey: 'Chun-Li', hashtag: '#SF6_CHUNLI', name: 'Chun-Li' },
  deejay: { fatKey: 'Dee Jay', hashtag: '#SF6_DEEJAY', name: 'Dee Jay' },
  dhalsim: { fatKey: 'Dhalsim', hashtag: '#SF6_DHALSIM', name: 'Dhalsim' },
  ed: { fatKey: 'Ed', hashtag: '#SF6_ED', name: 'Ed' },
  ehonda: { fatKey: 'E.Honda', hashtag: '#SF6_EHONDA', name: 'E. Honda' },
  elena: { fatKey: 'Elena', hashtag: '#SF6_ELENA', name: 'Elena' },
  guile: { fatKey: 'Guile', hashtag: '#SF6_GUILE', name: 'Guile' },
  ingrid: { fatKey: 'Ingrid', hashtag: '#SF6_INGRID', name: 'Ingrid' },
  jamie: { fatKey: 'Jamie', hashtag: '#SF6_JAMIE', name: 'Jamie' },
  jp: { fatKey: 'JP', hashtag: '#SF6_JP', name: 'JP' },
  juri: { fatKey: 'Juri', hashtag: '#SF6_JURI', name: 'Juri' },
  ken: { fatKey: 'Ken', hashtag: '#SF6_KEN', name: 'Ken' },
  kimberly: { fatKey: 'Kimberly', hashtag: '#SF6_KIMBERLY', name: 'Kimberly' },
  lily: { fatKey: 'Lily', hashtag: '#SF6_LILY', name: 'Lily' },
  luke: { fatKey: 'Luke', hashtag: '#SF6_LUKE', name: 'Luke' },
  mai: { fatKey: 'Mai', hashtag: '#SF6_MAI', name: 'Mai' },
  manon: { fatKey: 'Manon', hashtag: '#SF6_MANON', name: 'Manon' },
  marisa: { fatKey: 'Marisa', hashtag: '#SF6_MARISA', name: 'Marisa' },
  rashid: { fatKey: 'Rashid', hashtag: '#SF6_RASHID', name: 'Rashid' },
  ryu: { fatKey: 'Ryu', hashtag: '#SF6_RYU', name: 'Ryu' },
  sagat: { fatKey: 'Sagat', hashtag: '#SF6_SAGAT', name: 'Sagat' },
  terry: { fatKey: 'Terry', hashtag: '#SF6_TERRY', name: 'Terry' },
  viper: { fatKey: 'C.Viper', hashtag: '#SF6_Cviper', name: 'C.Viper' },
  yasmine: { fatKey: 'Yasmine', hashtag: '#SF6_YASMINE', name: 'Yasmine' },
  zangief: { fatKey: 'Zangief', hashtag: '#SF6_ZANGIEF', name: 'Zangief' },
};

const FAT_JSON_URL = 'https://raw.githubusercontent.com/D4RKONION/FAT/master/src/js/constants/framedata/SF6FrameData.json';

async function fetchOfficialFATJson(retries = 3) {
  console.log('Fetching official FAT SF6FrameData.json from D4RKONION/FAT...');
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(FAT_JSON_URL);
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

async function scrapeAll() {
  const sf6Data = await fetchOfficialFATJson();
  const fatChars = Object.keys(sf6Data);
  console.log(`Loaded official FAT SF6FrameData.json (${fatChars.length} characters).\n`);

  let successCount = 0;

  for (const [charId, info] of Object.entries(CHARACTER_MAPPINGS)) {
    const charObj = sf6Data[info.fatKey];
    if (!charObj) {
      console.warn(`❌ Character not found in FAT SF6FrameData.json: ${charId} (key: ${info.fatKey})`);
      continue;
    }

    const outPath = path.join(FAT_RAW_DIR, `${charId}_sf6_fat.json`);
    fs.writeFileSync(outPath, JSON.stringify(charObj, null, 2), 'utf8');
    const normalCount = Object.keys(charObj.moves?.normal || {}).length;
    console.log(`✅ [${charId.padEnd(8)}] Saved ${info.name.padEnd(10)} (${normalCount} moves, fDash=${charObj.stats?.fDash}, bDash=${charObj.stats?.bDash}, nJump=${charObj.stats?.nJump})`);
    successCount++;
  }

  // Warn if FAT added any new characters not yet in CHARACTER_MAPPINGS
  const mappedKeys = new Set(Object.values(CHARACTER_MAPPINGS).map(c => c.fatKey));
  for (const k of fatChars) {
    if (!mappedKeys.has(k)) {
      console.warn(`⚠️ Unmapped new FAT character detected: ${k}`);
    }
  }

  console.log(`\n🎉 Total characters synchronized from official FAT: ${successCount} / ${Object.keys(CHARACTER_MAPPINGS).length}`);
}

scrapeAll().catch((err) => {
  console.error('❌ FAT scrape failed:', err);
  process.exit(1);
});
