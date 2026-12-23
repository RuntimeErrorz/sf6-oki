import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FAT_RAW_DIR = path.join(__dirname, '..', 'src', 'data', 'fat_raw');
const CHARACTERS_DIR = path.join(__dirname, '..', 'src', 'data', 'characters');
const RAPID_DATA_PATH = path.join(FAT_RAW_DIR, '_rapid_cancel_data.json');
const MOTION_DATA_PATH = path.join(FAT_RAW_DIR, '_re_engine_motion_data.json');
const PD_FRAMEDATA_PATH = path.join(FAT_RAW_DIR, '_psychodrive_v55_framedata.json');

const DEFAULT_CHAR_META = {
  arjun: {
    name: 'Arjun',
    nameZh: '阿琼',
    title: 'Vindictive Enforcer',
    archetype: 'Power / Counter-Attacker',
    avatar: '⚖️',
    themeColor: '#eab308',
    gradient: 'from-amber-500 to-yellow-700',
  },
};

const ROSTER_ORDER = [
  // Launch 18 Base Roster (Official Select Screen Order)
  { id: 'luke', season: 'base' },
  { id: 'jamie', season: 'base' },
  { id: 'manon', season: 'base' },
  { id: 'kimberly', season: 'base' },
  { id: 'marisa', season: 'base' },
  { id: 'lily', season: 'base' },
  { id: 'jp', season: 'base' },
  { id: 'juri', season: 'base' },
  { id: 'deejay', season: 'base' },
  { id: 'cammy', season: 'base' },
  { id: 'ryu', season: 'base' },
  { id: 'ehonda', season: 'base' },
  { id: 'blanka', season: 'base' },
  { id: 'guile', season: 'base' },
  { id: 'ken', season: 'base' },
  { id: 'chunli', season: 'base' },
  { id: 'zangief', season: 'base' },
  { id: 'dhalsim', season: 'base' },
  // Year 1 DLC
  { id: 'rashid', season: 'y1' },
  { id: 'aki', season: 'y1' },
  { id: 'ed', season: 'y1' },
  { id: 'akuma', season: 'y1' },
  // Year 2 DLC
  { id: 'bison', season: 'y2' },
  { id: 'terry', season: 'y2' },
  { id: 'mai', season: 'y2' },
  { id: 'elena', season: 'y2' },
  // Year 3 DLC
  { id: 'sagat', season: 'y3' },
  { id: 'viper', season: 'y3' },
  { id: 'alex', season: 'y3' },
  { id: 'ingrid', season: 'y3' },
  // Year 4 DLC
  { id: 'yasmine', season: 'y4' },
  { id: 'arjun', season: 'y4' },
];

const NORMAL_ZH_MAP = {
  'Stand LP': '站轻拳',
  'Stand MP': '站中拳',
  'Stand HP': '站重拳',
  'Stand LK': '站轻脚',
  'Stand MK': '站中脚',
  'Stand HK': '站重脚',
  'Crouch LP': '下轻拳',
  'Crouch MP': '下中拳',
  'Crouch HP': '下重拳',
  'Crouch LK': '下轻脚',
  'Crouch MK': '下中脚',
  'Crouch HK': '下重脚',
  'Jump LP': '跳轻拳',
  'Jump MP': '跳中拳',
  'Jump HP': '跳重拳',
  'Jump LK': '跳轻脚',
  'Jump MK': '跳中脚',
  'Jump HK': '跳重脚',
  'Neutral Jump LP': '垂直跳轻拳',
  'Neutral Jump MP': '垂直跳中拳',
  'Neutral Jump HP': '垂直跳重拳',
  'Neutral Jump LK': '垂直跳轻脚',
  'Neutral Jump MK': '垂直跳中脚',
  'Neutral Jump HK': '垂直跳重脚',
};

/**
 * Comprehensive SF6 Move Bilingual Glossary (covers all 32 characters)
 */
const MOVE_GLOSSARY = [
  // Arjun
  [/\bBlade of Duty\b/gi, '职责之刃'],
  [/\bAbove the Law\b/gi, '凌驾律法'],
  [/\bImpose Order\b/gi, '铁腕秩序'],
  [/\bLoose Cannon\b/gi, '失控重炮'],
  [/\bSuppression\b/gi, '武力镇压'],
  [/\bHot Pursuit\b/gi, '穷追猛打'],
  [/\bPenitent Fist\b/gi, '忏悔之拳'],
  [/\bRighteous Verdict\b/gi, '正义裁决投'],
  [/\bScale of the Judged\b/gi, '审判天平投'],
  [/\bArm of Justice\b/gi, '正义铁臂'],
  [/\bArm follow-up\b/gi, '正义铁臂追击'],
  [/\bCruel Shoulder\b/gi, '残酷铁肩'],
  [/\bBreathing Ring\b/gi, '吐纳战环'],
  [/\bBreathing Shockwave\b/gi, '吐纳震波'],
  [/\bDivine Pillar\b/gi, '神圣天柱'],
  [/\bJustice Beyond\b/gi, '超越正义'],
  [/\bGhastly Interrogation\b/gi, '恐怖审讯抓'],
  [/\bIndomitable Defense\b/gi, '不屈防卫'],
  [/\bMoral Breakdown\b/gi, '道德崩溃'],
  [/\bHowling Destruction\b/gi, '咆哮毁灭 (SA1)'],
  [/\bInstant Oblivion\b/gi, '刹那湮灭 (SA2)'],
  [/\bYaksha's Order\b/gi, '夜叉敕令 (SA3)'],

  // Yasmine
  [/\bWalis na Pabagsak\b/gi, '落扫重腿'],
  [/\bKidlat na Hiwa\b/gi, '闪电双斩'],
  [/\bTatlong Hiwa\b/gi, '三连疾斩'],
  [/\bSunod-sunod na Sipa\b/gi, '连环风暴踢'],
  [/\bKumbinasyong Pampabagsak\b/gi, '击坠连踢'],
  [/\bDaloy ng Tubig\b/gi, '流水冲击'],
  [/\bAlon\b/gi, '巨浪追击'],
  [/\bBayani Mode\b/gi, '英雄强化'],
  [/\bTalim ng Hangin\b/gi, '风刃斩'],
  [/\bMukha ng Langit\b/gi, '天穹踏步'],
  [/\bKulog\b/gi, '雷鸣下劈'],
  [/\bUlan\b/gi, '疾雨突刺'],
  [/\bLipad ng Agila\b/gi, '飞鹰升腾'],
  [/\bPangil sa Likuran\b/gi, '背袭利牙'],
  [/\bLinya ng Liwanag\b/gi, '闪光退步'],
  [/\bHiwa ng Kalangitan\b/gi, '天裂圣斩 (SA1)'],
  [/\bNakatagong Lakas\b/gi, '潜能解放 (SA2)'],
  [/\bPamumukadkad ng Sampaguita\b/gi, '茉莉盛放 (SA3)'],

  // M. Bison
  [/\bHell Attack\b/gi, '地狱空袭'],
  [/\bEvil Knee\b/gi, '邪恶膝击'],
  [/\bHover Kick\b/gi, '悬浮滑踢'],
  [/\bShadow Hammer\b/gi, '暗影重锤'],
  [/\bShadow Spear\b/gi, '暗影长枪'],
  [/\bPsycho Mine Detonation\b/gi, '精神地雷引爆'],
  [/\bPsycho Mine\b/gi, '精神地雷'],
  [/\bBackfist Combo\b/gi, '反手雷背拳'],
  [/\bUnlimited Psycho Crusher\b/gi, '无限精神粉碎机 (SA3)'],
  [/\bFinal Psycho Crusher\b/gi, '终极精神粉碎机'],
  [/\bPsycho Crusher\b/gi, '精神粉碎机'],
  [/\bKnee Press Nightmare\b/gi, '梦魇双截踢 (SA1)'],
  [/\bDouble Knee Press\b/gi, '恶魔双截踢'],
  [/\bShadow Rise\b/gi, '暗影升腾'],
  [/\bHead Press\b/gi, '头部踩踏'],
  [/\bSomersault Skull Diver\b/gi, '空翻碎颅击'],
  [/\bDevil Reverse\b/gi, '恶魔逆转'],
  [/\bPsycho Punisher\b/gi, '精神惩罚者 (SA2)'],
  [/\bBison Warp\b/gi, '维加瞬移'],
  [/\bPsycho Burst\b/gi, '精神爆破'],

  // Akuma
  [/\bTenmaku Blade Kick\b/gi, '天幕刃脚'],
  [/\bViscera Piercer\b/gi, '穿腹连拳'],
  [/\bBone Crusher Axe Kick\b/gi, '碎骨战斧踢'],
  [/\bKikoku Combination\b/gi, '鬼哭连击'],
  [/\bGou Hadoken\b/gi, '豪波动拳'],
  [/\bDouble Zanku Hadoken\b/gi, '双斩空波动拳'],
  [/\bZanku Hadoken\b/gi, '斩空波动拳'],
  [/\bGou Shoryuken\b/gi, '豪升龙拳'],
  [/\bAdamant Flame\b/gi, '金刚灼火'],
  [/\bAerial Tatsumaki Zanku-?kyaku\b/gi, '空中龙卷斩空脚'],
  [/\bTatsumaki Zanku-?kyaku\b/gi, '龙卷斩空脚'],
  [/\bDemon Raid\b/gi, '百鬼袭'],
  [/\bDemon Low Slash\b/gi, '百鬼豪斩'],
  [/\bDemon Guillotine\b/gi, '百鬼豪冲'],
  [/\bDemon Blade Kick\b/gi, '百鬼豪刃'],
  [/\bDemon Swoop\b/gi, '百鬼潜影'],
  [/\bDemon Gou Zanku\b/gi, '百鬼豪斩空'],
  [/\bDemon Gou Rasen\b/gi, '百鬼豪螺旋'],
  [/\bAshura Senku\b/gi, '阿修罗闪空'],
  [/\bOboro Throw\b/gi, '胧车投'],
  [/\bShun Goku Satsu\b/gi, '瞬狱杀 (CA)'],
  [/\bKongou Kokuretsuzan\b/gi, '金刚国裂斩'],
  [/\bMisogi\b/gi, '禊'],
  [/\bMessatsu Gohado\b/gi, '灭杀豪波动 (SA1)'],
  [/\bTenma Gozanku\b/gi, '天魔豪斩空'],
  [/\bEmpyrean's End\b/gi, '崩天劫火 (SA2)'],
  [/\bSip of Calamity\b/gi, '祸坏一啜 (SA3)'],

  // A.K.I.
  [/\bGong Fu\b/gi, '工蝮'],
  [/\bPu Lao\b/gi, '蒲牢'],
  [/\bChi Wen\b/gi, '螭吻'],
  [/\bHun Dun\b/gi, '混沌连拳'],
  [/\bQiong Qi\b/gi, '穷奇连段'],
  [/\bSinister Slide\b/gi, '凶蛇滑行'],
  [/\bHeel Strike\b/gi, '踵踢派生'],
  [/\bVenomous Fang\b/gi, '毒牙突刺'],
  [/\bEntrapment\b/gi, '蛇缚缠绕'],
  [/\bNightshade Chaser?\b/gi, '曼陀罗追击'],
  [/\bNightshade Pulse\b/gi, '曼陀罗毒泡'],
  [/\bBubble Burst\b/gi, '毒泡引爆'],
  [/\bToxic Wreath\b/gi, '毒花环'],
  [/\bOrchid Spring\b/gi, '兰花毒泉'],
  [/\bSerpent Lash\b/gi, '蛇鞭抽击'],
  [/\bCruel Fate\b/gi, '残酷宿命'],
  [/\bSnake Step\b/gi, '蛇步移位'],
  [/\bDeadly Implication\b/gi, '致命暗示 (SA1)'],
  [/\bTainted Talons\b/gi, '染毒魔爪 (SA2)'],
  [/\bClaws of Ya Zi\b/gi, '睚眦之爪 (SA3)'],

  // Elena
  [/\bStarling Beak\b/gi, '椋鸟啄击'],
  [/\bTurning Tail\b/gi, '回旋扫尾'],
  [/\bHind Kick\b/gi, '后蹄强踢'],
  [/\bFluttering Lark\b/gi, '云雀振翅踢'],
  [/\bTrunk Slap\b/gi, '象鼻连击'],
  [/\bHandstand Whip\b/gi, '倒立鞭踢'],
  [/\bSoaring Raid\b/gi, '翱翔空袭'],
  [/\bRaptor Range\b/gi, '猛禽连踢'],
  [/\bLynx Song\b/gi, '猞猁之歌'],
  [/\bLynx Whirl\b/gi, '猞猁回旋'],
  [/\bLeopard Snap\b/gi, '猎豹猛扣'],
  [/\bHarvest Circle\b/gi, '丰收圆舞踢'],
  [/\bMallet Smash\b/gi, '重锤劈踢'],
  [/\bSpin Scythe\b/gi, '回旋镰刀踢'],
  [/\bRhino Horn\b/gi, '犀角突刺'],
  [/\bScratch Wheel\b/gi, '乱抓风车'],
  [/\bMoon Glider\b/gi, '月影滑步'],
  [/\bSpinning Beat\b/gi, '旋转节拍 (SA1)'],
  [/\bRevival Dance\b/gi, '复苏之舞 (SA2)'],
  [/\bSong of the Grasslands\b/gi, '草原之歌 (SA3)'],

  // Mai / Terry
  [/\bHien Ren Kyaku\b/gi, '飞燕连脚'],
  [/\bHoshi Kujaku\b/gi, '星孔雀'],
  [/\bMidare Kachousen\b/gi, '乱花蝶扇'],
  [/\bKachousen\b/gi, '花蝶扇'],
  [/\bRyuuenbu\b/gi, '龙炎舞'],
  [/\bChou Hissatsu Shinobi Bachi\b/gi, '超必杀忍蜂 (SA2)'],
  [/\bHissatsu Shinobi Bachi\b/gi, '必杀忍蜂'],
  [/\bMusasabi no Mai\b/gi, '鼯鼠之舞'],
  [/\bKagerou no Mai\b/gi, '阳炎之舞 (SA1)'],
  [/\bShiranui Ryuu: Enbu Ada Zakura\b/gi, '不知火流·炎舞仇樱 (SA3)'],
  [/\bPower Drive\b/gi, '能量猛击'],
  [/\bPower Shoot\b/gi, '能量挑踢'],
  [/\bPower Dunk\b/gi, '能量扣杀'],
  [/\bFire Kick\b/gi, '火焰连踢'],
  [/\bPassing Sway\b/gi, '侧闪摇避'],
  [/\bJumping Lariat\b/gi, '跃起勾拳'],
  [/\bJumping Knee\b/gi, '跃起膝击'],
  [/\bBurn Knuckle\b/gi, '燃烧指节拳'],
  [/\bQuick Burn\b/gi, '疾速燃烧拳'],
  [/\bPower Wave\b/gi, '能量波'],
  [/\bRound Wave\b/gi, '圆环能量波'],
  [/\bCrack Shoot\b/gi, '碎石踢'],
  [/\bRising Tackle\b/gi, '升腾倒钩'],
  [/\bPower Charge\b/gi, '能量冲撞'],
  [/\bBuster Wolf\b/gi, '爆狼拳 (SA1)'],
  [/\bTwin Geyser\b/gi, '双重能量喷泉'],
  [/\bTriple Geyser\b/gi, '三重能量喷泉'],
  [/\bPower Geyser\b/gi, '能量喷泉 (SA2)'],
  [/\bRising Fang\b/gi, '升腾狼牙 (SA3)'],

  // Ryu / Ken / Luke / Chun-Li / Cammy / Guile / Blanka / Dhalsim / Honda / Zangief
  [/\bFuwa Triple Strike\b/gi, '不破三连击'],
  [/\bHigh Double Strike\b/gi, '上段二连击'],
  [/\bCollarbone Breaker\b/gi, '锁骨割'],
  [/\bSolar Plexus Strike\b/gi, '鸠尾碎'],
  [/\bGorai Axe Kick\b/gi, '轰雷战斧踢'],
  [/\bAxe Kick\b/gi, '旋风脚'],
  [/\bWhirlwind Kick\b/gi, '旋风脚'],
  [/\bDenjin Charge Hadoken\b/gi, '电刃波动拳'],
  [/\bDenjin Charge Hashogeki\b/gi, '电刃波掌击'],
  [/\bDenjin Hadoken\b/gi, '电刃真空波动拳 (SA1)'],
  [/\bDenjin Hashogeki\b/gi, '电刃真波掌击 (SA2)'],
  [/\bShinku Hadoken\b/gi, '真空波动拳 (SA1)'],
  [/\bShin Hashogeki\b/gi, '真·波掌击 (SA2)'],
  [/\bShin Shoryuken\b/gi, '真·升龙拳 (SA3)'],
  [/\bHadoken\b/gi, '波动拳'],
  [/\bShoryuken\b/gi, '升龙拳'],
  [/\bAir Tatsumaki Senpu-?kyaku\b/gi, '空中龙卷旋风脚'],
  [/\bAerial Tatsumaki Senpu-?kyaku\b/gi, '空中龙卷旋风脚'],
  [/\bTatsumaki Senpu-?kyaku\b/gi, '龙卷旋风脚'],
  [/\bHigh Blade Kick\b/gi, '上段足刀蹴'],
  [/\bHashogeki\b/gi, '波掌击'],
  [/\bChin Buster\b/gi, '碎颚二连'],
  [/\bTriple Flash Kicks\b/gi, '闪光三连踢'],
  [/\bDragonlash Kick\b/gi, '龙尾脚'],
  [/\bDragonlash\b/gi, '龙尾脚'],
  [/\bJinrai Kick\b/gi, '迅雷脚'],
  [/\bKazekama Shin Kick\b/gi, '风镰下段踢'],
  [/\bSenka Snap Kick\b/gi, '闪火上段踢'],
  [/\bKasai Thrust Kick\b/gi, '火碎突进踢'],
  [/\bEmergency Stop\b/gi, '急停'],
  [/\bThunder Kick\b/gi, '紫电踵落'],
  [/\bForward Step Kick\b/gi, '踏步前踢'],
  [/\bDouble Impact\b/gi, '双重冲击'],
  [/\bTriple Impact\b/gi, '三重冲击'],
  [/\bNose Breaker\b/gi, '碎鼻下击'],
  [/\bSnapback Combo\b/gi, '回弹连拳'],
  [/\bYoso Kick\b/gi, '鹰爪脚'],
  [/\bSoaring Eagle Punches\b/gi, '飞鹰连拳'],
  [/\bSwift Thrust\b/gi, '追突拳'],
  [/\bFalling Crane\b/gi, '鹤脚落'],
  [/\bLightning Kick Barrage\b/gi, '百裂连脚'],
  [/\bAerial Kikosho\b/gi, '空中气功掌 (SA1)'],
  [/\bKikosho\b/gi, '气功掌 (SA1)'],
  [/\bLift Combination\b/gi, '挑空连击'],
  [/\bSwing Combination\b/gi, '摆踢连击'],
  [/\bCannon Spike\b/gi, '加农尖刺'],
  [/\bCannon Strike\b/gi, '加农强袭'],
  [/\bSpiral Arrow\b/gi, '螺旋箭'],
  [/\bHooligan Combination\b/gi, '流氓组合技'],
  [/\bFatal Leg Twister\b/gi, '致命剪刀脚'],
  [/\bAerial Killer Bee Spin\b/gi, '空中杀人蜂旋转 (SA2)'],
  [/\bRolling Sobat\b/gi, '回旋踢'],
  [/\bRecoil Cannon\b/gi, '后坐加农拳'],
  [/\bDrake Fang\b/gi, '飞龙牙'],
  [/\bPhantom Cutter\b/gi, '幻影切踢'],
  [/\bSonic Blade\b/gi, '音速刃'],
  [/\bSonic Cross\b/gi, '音速十字波'],
  [/\bSonic Boom\b/gi, '音速手刀'],
  [/\bSomersault Kick\b/gi, '倒跃脚刀'],
  [/\bDouble Knee Bombs\b/gi, '双膝轰炸'],
  [/\bAmazon River Run\b/gi, '亚马逊滑铲'],
  [/\bVertical Rolling Attack\b/gi, '垂直滚行突击'],
  [/\bAerial Rolling Attack\b/gi, '空中滚行突击'],
  [/\bRolling Attack\b/gi, '滚行突击'],
  [/\bBlanka-chan Bomb\b/gi, '布兰卡玩偶炸弹'],
  [/\bYoga Mummy\b/gi, '瑜伽木乃伊'],
  [/\bNirvana Punch\b/gi, '涅槃重拳'],
  [/\bThrust Kick\b/gi, '突刺下脚'],
  [/\bKarma Kick\b/gi, '业报重踢'],
  [/\bYoga Splash\b/gi, '瑜伽飞溅投'],
  [/\bAerial Yoga Float\b/gi, '空中瑜伽漂浮'],
  [/\bAerial Yoga Teleport\b/gi, '空中瑜伽瞬移'],
  [/\bYoga Teleport\b/gi, '瑜伽瞬移'],
  [/\bFlying Sumo Press\b/gi, '飞身相扑压'],
  [/\bDouble Slaps\b/gi, '双重张手'],
  [/\bTokoshizume\b/gi, '常镇连击'],
  [/\bTeppo Double Slap\b/gi, '铁炮二连张手'],
  [/\bTeppo Triple Slap\b/gi, '铁炮三连张手'],
  [/\bFlying Body Press\b/gi, '飞身重压'],
  [/\bFlying Headbutt\b/gi, '飞身头槌'],
  [/\bHellstab\b/gi, '地狱突刺'],
  [/\bSmetana Dropkick\b/gi, '斯美塔那飞踢'],
  [/\bMachine Gun Chops\b/gi, '机枪手刀连击'],
  [/\bBrain Buster\b/gi, '脑天抱摔'],
  [/\bSpinebuster\b/gi, '脊椎粉碎摔'],
  [/\bRussian Drop\b/gi, '俄罗斯落摔'],
  [/\bRussian Suplex\b/gi, '俄罗斯后抛摔'],
  [/\bSiberian Express\b/gi, '西伯利亚特快'],

  // Dee Jay / Ed / Jamie / JP / Juri / Kimberly / Lily / Manon / Marisa / Rashid
  [/\bKnee Shot\b/gi, '落膝击'],
  [/\bParty in the Air\b/gi, '空中狂欢连击'],
  [/\bThreebeat Combo\b/gi, '三拍子连段'],
  [/\bFunky Dance Feint\b/gi, '放克舞步佯攻'],
  [/\bFunky Dance\b/gi, '放克舞步连击'],
  [/\bJus Cool\b/gi, '潇洒后撤'],
  [/\bFunky Slicer\b/gi, '放克滑铲'],
  [/\bWaning Moon\b/gi, '残月下劈'],
  [/\bMaximum Strike\b/gi, '极限踢击'],
  [/\bJuggling Dash\b/gi, '律动前冲'],
  [/\bJuggling Sway\b/gi, '律动后闪'],
  [/\bLowkey Sunrise Festival\b/gi, '日出庆典·弱拍 (SA2)'],
  [/\bMarvelous Sunrise Festival\b/gi, '日出庆典·精彩 (SA2)'],
  [/\bHeadliner Sunrise Festival\b/gi, '日出庆典·压轴 (SA2)'],
  [/\bSunrise Festival\b/gi, '日出庆典 (SA2)'],
  [/\bClimactic Strike\b/gi, '终曲重击'],
  [/\bEncore Beat\b/gi, '安可节拍'],
  [/\bWeekend Pleasure\b/gi, '周末狂欢 (SA3)'],
  [/\bPsycho Knuckle\b/gi, '精神指节拳'],
  [/\bFlicker Combination\b/gi, '闪刺三连击'],
  [/\bBody Blow Combination\b/gi, '击腹连拳'],
  [/\bHitman Combination\b/gi, '杀手连击'],
  [/\bLow Smash Combination\b/gi, '下段粉碎连击'],
  [/\bPsycho Shoot\b/gi, '精神射击'],
  [/\bKill Rush\b/gi, '杀意前冲'],
  [/\bKill Switch Break\b/gi, '杀意急停破击'],
  [/\bKill Switch Chaser\b/gi, '杀意追击勾拳'],
  [/\bIndian Step\b/gi, '醉步连脚'],
  [/\bPhantom Sway\b/gi, '幻影摇闪'],
  [/\bThe Devil Inside\b/gi, '魔饮狂欢'],
  [/\bFreeflow Strikes\b/gi, '流转连拳'],
  [/\bFreeflow Kicks\b/gi, '流转连脚'],
  [/\bMalice\b/gi, '恶意下刺'],
  [/\bGrom Strelka\b/gi, '雷霆连杖'],
  [/\bZilant Mid\b/gi, '齐兰特中段'],
  [/\bZilant Low\b/gi, '齐兰特下段'],
  [/\bZilant\b/gi, '齐兰特连击'],
  [/\bTorbalan\b/gi, '托巴兰幻影'],
  [/\bAmnesia\b/gi, '失忆当身'],
  [/\bChornobog\b/gi, '黑神降临 (SA1)'],
  [/\bRenko Kicks\b/gi, '连咬脚'],
  [/\bKorenzan\b/gi, '勾镰斩'],
  [/\bDeath Crest\b/gi, '死纹连击'],
  [/\bSaihasho\b/gi, '岁破冲'],
  [/\bAnkensatsu\b/gi, '暗剑杀'],
  [/\bGo Ohsatsu\b/gi, '五黄杀'],
  [/\bShiren-sen\b/gi, '死连闪'],
  [/\bSakkai Fuhazan\b/gi, '杀界风破斩 (SA1)'],
  [/\bElbow Drop\b/gi, '急降肘击'],
  [/\bWater Slicer Slide\b/gi, '水切滑铲'],
  [/\bStep Up\b/gi, '踏步腾空'],
  [/\bBushin Prism Strikes\b/gi, '武神棱镜连击'],
  [/\bBushin Hellchain Throw\b/gi, '武神地狱链投'],
  [/\bBushin Hellchain\b/gi, '武神地狱链'],
  [/\bSprint\b/gi, '疾跑'],
  [/\bTorso Cleaver\b/gi, '断躯踢'],
  [/\bShadow Slide\b/gi, '影滑铲'],
  [/\bNeck Hunter\b/gi, '猎颈踢'],
  [/\bArc Step\b/gi, '飞燕踏步'],
  [/\bBushin Hojin Kick\b/gi, '武神崩阵脚'],
  [/\bBushin Izuna Otoshi\b/gi, '武神饭纲落'],
  [/\bGenius at Play\b/gi, '灵光炸弹'],
  [/\bShuriken Bomb Spread\b/gi, '手里剑双炸弹'],
  [/\bBushin Beats\b/gi, '武神节拍 (SA1)'],
  [/\bSoaring Bushin Scramble\b/gi, '空中武神乱舞 (SA2)'],
  [/\bDouble Arrow\b/gi, '双箭空袭'],
  [/\bGreat Spin\b/gi, '大回旋重击'],
  [/\bRidge Thrust\b/gi, '山脊上挑'],
  [/\bDesert Storm\b/gi, '沙漠风暴连击'],
  [/\bCondor Spire\b/gi, '秃鹰尖塔突'],
  [/\bTomahawk Buster\b/gi, '战斧升空破'],
  [/\bCondor Dive\b/gi, '秃鹰俯冲'],
  [/\bSoaring Thunderbird\b/gi, '翱翔雷鸟 (SA2)'],
  [/Tomoe Derrière/gi, '巴投下扫'],
  [/\bEn Haut\b/gi, '高位芭蕾踢'],
  [/À Terre/gi, '接地连击'],
  [/Temps Lié/gi, '连结舞步'],
  [/Allongé/gi, '延展重击'],
  [/\bRond-point\b/gi, '回旋踢击'],
  [/Renversé Feint/gi, '翻转舞步佯攻'],
  [/\bCaelum Arc\b/gi, '苍穹重锤'],
  [/\bVolare Combo\b/gi, '凌空连拳'],
  [/\bNovacula Swipe\b/gi, '剃刀挥击'],
  [/\bNovacula Thrust\b/gi, '剃刀突踢'],
  [/\bMalleus\b/gi, '战锤下劈'],
  [/\bFalx Crusher\b/gi, '镰刃粉碎踢'],
  [/\bHeavy Two Hitter\b/gi, '重拳二连击'],
  [/\bDimachaerus\b/gi, '双剑斗士连击'],
  [/\bScutum\b/gi, '大盾架势'],
  [/\bTonitrus\b/gi, '惊雷重锤'],
  [/\bProcella\b/gi, '暴风扫腿'],
  [/\bEnfold\b/gi, '铁壁投'],
  [/\bBlitz Strike\b/gi, '闪电空袭'],
  [/\bAerial Shot\b/gi, '空中飞踢'],
  [/\bTempest Moon\b/gi, '暴风新月踢'],
  [/\bFlapping Spin\b/gi, '旋翼二连踢'],
  [/\bRising Kick\b/gi, '升腾连踢'],
  [/\bWhirlwind Shot\b/gi, '旋风远射'],

  // Additional SF6 move names
  [/\bAerial Flash Knuckle\b/gi, '空中闪光指节拳'],
  [/\bFlash Knuckle\b/gi, '闪光指节拳'],
  [/\bThe Devil'?s Song\b/gi, '绝品魔饮 (SA2)'],
  [/Dégagé/gi, '优雅突踢'],
  [/\bStand HP\b/gi, '站重拳'],
  [/\bStand HK\b/gi, '站重脚'],
  [/\bCrouch HP\b/gi, '下重拳'],
  [/\bCrouch HK\b/gi, '下重脚'],
  [/\bJump HP\b/gi, '跳重拳'],
  [/\bJump HK\b/gi, '跳重脚'],
  [/\bMagna Bunker\b/gi, '重甲堡垒拳'],
  [/\bGladius\b/gi, '罗马短剑拳'],
  [/\bJavelin of Marisa\b/gi, '玛丽莎之矛 (SA1)'],
  [/\bCondor Wind\b/gi, '秃鹰聚风'],
  [/\bMexican Typhoon\b/gi, '墨西哥台风投'],
  [/\bAir Slasher\b/gi, '空中音速斩'],
  [/\bJackknife Maximum\b/gi, '极限折刀踢'],
  [/\bRazor Edge Slicer\b/gi, '剃刀滑铲'],
  [/\bReverse Edge\b/gi, '回旋下砸踢'],
  [/\bSilent Step\b/gi, '无声急停'],
  [/\bElectric Thunder\b/gi, '高压电流'],
  [/\bRun\s*>/gi, '疾跑 >'],
  [/\bCyclone Lariat\b/gi, '旋风金臂钩 (SA2)'],
  [/\bDrill Kick\b/gi, '空中钻头踢'],
  [/\bYoga Fire\b/gi, '瑜伽火球'],
  [/\bYoga Comet\b/gi, '瑜伽彗星'],
  [/\bYoga Sunburst\b/gi, '瑜伽烈日 (SA2)'],
  [/\bSpinning Mixer\b/gi, '旋风搅拌击'],
  [/\bEagle Spike\b/gi, '雄鹰突刺踢'],
  [/\bPsycho Flicker\b/gi, '精神弹指鞭'],
  [/\bHishou Ryuuenjin\b/gi, '飞翔龙炎阵'],
  [/\bKnee\b/gi, '重膝撞'],

  // Modifiers & suffixes
  [/\bFollow-?up\b/gi, '追击'],
  [/\bFinal\b/gi, '终结段'],
  [/\bDrink\b/gi, '饮酒'],
  [/\bBayani Mode\b/gi, '英雄强化'],
  [/\bFeint\b/gi, '佯攻'],
  [/\bExit\b/gi, '解除'],
  [/\bCritical Art\b/gi, 'CA'],
  [/\bLevel (\d)\b/gi, 'Lv.$1'],
  [/\blvl (\d)\b/gi, 'Lv.$1'],
  [/\bhold\b/gi, '蓄力'],
  [/\bcharged\b/gi, '强化'],
  [/\b(\d+)\s*stocks?\b/gi, '$1层存豆'],
  [/\bstock\b/gi, '存豆'],
  [/\benhanced\b/gi, '强化'],
  [/\bwind\b/gi, '风缠'],
  [/\bair\b/gi, '空中'],
  [/\bforward\b/gi, '前'],
  [/\bbackward\b/gi, '后'],
  [/\bback\b/gi, '后'],
  [/\bclose\b/gi, '近距'],
  [/\bnear\b/gi, '近距'],
  [/\bfar\b/gi, '远距'],
  [/\bbomb\b/gi, '引爆'],
  [/\babsorb\b/gi, '当身'],
];

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function normCmd(cmd) {
  return String(cmd || '')
    .toLowerCase()
    .replace(/\b5(lp|mp|hp|lk|mk|hk)\b/g, '$1')
    .replace(/^j\./, '8')
    .replace(/\(air\)/g, '8')
    .replace(/\[|\]|~/g, '')
    .replace(/\bor\b/g, '/')
    .replace(/\s+/g, '');
}

function normBaseName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/^(lp|mp|hp|lk|mk|hk|od|l|m|h)\s+/i, '')
    .replace(/\((light|medium|heavy|hard)\s+(punch|kick)\)/gi, '')
    .replace(/\((overdrive|od|level\s*\d|lvl\s*\d|ca|critical art|air|hold|charged|stock|wind|enhanced|bomb)\)/gi, '')
    .replace(/\s+\d+$/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function formatInput(fatMove, moveName) {
  let cmd = String(fatMove.numCmd || fatMove.plnCmd || moveName).trim();
  if (fatMove.moveType === 'throw' && !fatMove.airmove) {
    if (/^LPLK$/i.test(cmd) || /^5LPLK$/i.test(cmd)) return 'LP+LK';
    if (/^4LPLK$/i.test(cmd)) return '4LP+LK';
    if (/^6LPLK$/i.test(cmd)) return '6LP+LK';
  }
  if (fatMove.airmove) {
    if (/^8(LP|MP|HP|LK|MK|HK)$/i.test(cmd)) {
      return `j.${cmd.slice(1).toUpperCase()}`;
    }
    if (/^8LPLK$/i.test(cmd)) return 'j.LP+LK';
  }
  return cmd;
}

function parseBasicFrames(val) {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
  const s = String(val).trim();
  if (!s || s === '-' || s === '~' || s.startsWith('~')) return undefined;
  const kdMatch = s.match(/^(?:KD|HKD|Crumple|L|C|WB|WS)\s*\+?(-?\d+)/i);
  if (kdMatch) return parseInt(kdMatch[1], 10);
  const cleaned = s.split(/[([/~,a-zA-Z*]/)[0].replace(/[+\-*/.]$/, '').trim();
  if (!cleaned) return undefined;
  if (cleaned.includes('+')) {
    const sum = cleaned.split('+').reduce((acc, p) => acc + (parseInt(p, 10) || 0), 0);
    return Number.isFinite(sum) ? sum : undefined;
  }
  const n = parseInt(cleaned, 10);
  return Number.isNaN(n) ? undefined : n;
}

function parseBaseAndParen(val) {
  if (val === undefined || val === null) return { base: undefined, paren: undefined };
  if (typeof val === 'number') return { base: val, paren: undefined };
  const s = String(val).trim();
  const m = s.match(/^(-?\d+)\s*\((-?\d+)\)/);
  if (m) {
    return { base: parseInt(m[1], 10), paren: parseInt(m[2], 10) };
  }
  return { base: parseBasicFrames(s), paren: undefined };
}

function parseMultiActiveFrames(startupVal, activeVal) {
  const startup = parseBasicFrames(startupVal);
  if (startup === undefined || activeVal === undefined || activeVal === null) return undefined;
  if (typeof activeVal === 'number') return undefined;
  const raw = String(activeVal).split('[')[0].trim();
  if (/^\d+$/.test(raw)) return undefined;
  if (!raw.includes('(') && !raw.includes('*')) return undefined;
  if (!/^\d+(?:(?:\(\d+\)|\*)\d+)+$/.test(raw)) return undefined;

  const frames = [];
  let lastHitStart = startup;
  const tokens = raw.match(/\d+|\(\d+\)|\*/g);
  if (!tokens) return undefined;

  let nextStart = startup;
  for (const tok of tokens) {
    if (tok === '*') {
      // Contiguous next hit (0-frame gap)
      continue;
    } else if (tok.startsWith('(') && tok.endsWith(')')) {
      const gap = Number(tok.slice(1, -1));
      if (!Number.isFinite(gap) || gap < 0) return undefined;
      nextStart += gap;
    } else {
      const count = Number(tok);
      if (!Number.isFinite(count) || count <= 0) return undefined;
      lastHitStart = nextStart;
      for (let i = 0; i < count; i++) frames.push(nextStart + i);
      nextStart += count;
    }
  }
  return frames.length > 0 ? { frames, lastHitStart } : undefined;
}

function parseKnockdownAdv(val) {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim();
  const m = s.match(/^(?:H?KD)\s*\+?(\d+)/i);
  return m ? parseInt(m[1], 10) : undefined;
}

function getExtraInfoList(fatMove) {
  if (Array.isArray(fatMove.extraInfo)) return fatMove.extraInfo.map(String);
  if (typeof fatMove.extraInfo === 'string' && fatMove.extraInfo.trim()) return [fatMove.extraInfo];
  return [];
}

function hasWhiffPenalty(fatMove) {
  const recP = parseBaseAndParen(fatMove.recovery);
  const totP = parseBaseAndParen(fatMove.total);
  const recLonger = recP.base !== undefined && recP.paren !== undefined && recP.paren > recP.base;
  const totLonger = totP.base !== undefined && totP.paren !== undefined && totP.paren > totP.base;
  if (!recLonger && !totLonger) return false;

  const recTotStr = `${fatMove.recovery ?? ''} ${fatMove.total ?? ''}`;
  const infoList = getExtraInfoList(fatMove);

  const explicitWhiff =
    /\bwhiff\b/i.test(recTotStr) ||
    infoList.some((raw) => {
      const e = raw.replace(/whiff\s+punish\w*/gi, '');
      return (
        (/\bwhiff\b/i.test(e) && /recovery|frame|total/i.test(e)) ||
        /extra\s+recovery.*does\s+not\s+hit/i.test(e)
      );
    });

  // "less/fewer recovery frames on HIT only" => base is hit, paren (> base) applies on block & whiff
  const lessOnHitOnly = infoList.some((e) => /(?:less|fewer)\s+recovery.*on\s+hit\s+only/i.test(e));

  return Boolean((explicitWhiff || lessOnHitOnly) && (recLonger || (!recP.paren && totLonger)));
}

function detectDriveCost(moveName, fatMove) {
  if (/^OD\b|\(OD\)|Overdrive/i.test(moveName)) return 2;
  if (getExtraInfoList(fatMove).some(e => /costs 2 drive/i.test(e))) return 2;
  return 0;
}

function isTravelingProjectileMove(fatMove) {
  if (!fatMove.projectile) return false;
  const info = getExtraInfoList(fatMove).join(' | ');
  const speedMatch = info.match(/projectile\s+speed\s*:\s*([^|]+)/i);
  const isZeroSpeed = speedMatch && /^0(?:\.0+)?(?:\s*\(|$)/.test(speedMatch[1].trim());
  if (speedMatch && !isZeroSpeed) return true;
  if (/travels?\s+\d+%|boomerang|travel\s+time|starts\s+moving|moves?\s+forward|travelling\s+(?:upwards|downwards)/i.test(info)) {
    return true;
  }
  return false;
}

function detectSaCost(moveName, fatMove) {
  if (fatMove.moveType !== 'super') return 0;
  const selfSoH = String(fatMove.SelfSoH ?? fatMove.SelfSoB ?? '');
  if (selfSoH.includes('-30000') || /Critical Art|\(CA\)|Level 3|Lv\.?\s*3/i.test(moveName)) return 3;
  if (selfSoH.includes('-20000') || /Level 2|Lv\.?\s*2/i.test(moveName)) return 2;
  if (selfSoH.includes('-10000') || /Level 1|Lv\.?\s*1/i.test(moveName)) return 1;
  return 1;
}

/**
 * Generic special resource detection from FAT move name / extraInfo (no characterId hardcoding)
 */
function detectSpecialResource(moveName, fatMove) {
  const txt = `${moveName} ${getExtraInfoList(fatMove).join(' ')}`;
  if (/Denjin/i.test(moveName)) return { req: true, nameZh: '电刃练气' };
  if (/Windclad|\(enhanced\)|\(wind\)/i.test(moveName)) return { req: true, nameZh: '风缠强化' };
  if (/Stocked|\(stock\b/i.test(moveName) && !/0 stock|Store/i.test(moveName)) return { req: true, nameZh: '强化存豆' };
  if (/Sumo Spirit|Powered Up/i.test(moveName)) return { req: true, nameZh: '相扑力气' };
  if (/Bomb|Shuriken/i.test(moveName) && /Consume|Stock/i.test(txt)) return { req: true, nameZh: '手里剑存弹' };
  if (/Drink Level|\b[1-4] drinks?\b/i.test(moveName)) return { req: true, nameZh: '酒杯等级' };
  if (/Bayani Mode/i.test(moveName)) return { req: true, nameZh: '英雄强化' };
  return { req: false, nameZh: undefined };
}

function detectCategory(fatMove) {
  const mt = fatMove.moveType;
  const ml = String(fatMove.movesList || '');
  if (mt === 'super') return 'super';
  if (mt === 'throw' || mt === 'command-grab' || fatMove.atkLvl === 'T') return 'throw';
  if (mt === 'special' || mt === 'movement-special') return 'special';
  if (ml === 'Target Combo') return 'target_combo';
  if (
    ml === 'Command Normal' ||
    ml === 'Holdable Normal' ||
    ml === 'Stance Attack' ||
    ml === 'Prowler Stance' ||
    ml === 'Stomp' ||
    ml === 'Run Special' ||
    ml === 'Snake Stance'
  ) {
    return 'command_normal';
  }
  return 'normal';
}

function parseCharacterTs(src) {
  const eqIdx = src.indexOf('=');
  if (eqIdx === -1) return null;
  const start = src.indexOf('{', eqIdx);
  const end = src.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return JSON.parse(src.slice(start, end + 1));
}

function loadExistingCharacter(charId, charFilePath) {
  let current = null;
  if (fs.existsSync(charFilePath)) {
    try {
      current = parseCharacterTs(fs.readFileSync(charFilePath, 'utf8'));
    } catch {}
  }
  if (current) {
    return { current, head: current };
  }
  let head = null;
  try {
    const headSrc = execFileSync('git', ['show', `HEAD:src/data/characters/${charId}.ts`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    head = parseCharacterTs(headSrc);
  } catch {}
  return { current: head, head };
}

function translateViaGlossary(moveName) {
  let zh = moveName
    .replace(/^OD\s+/, 'OD ')
    .replace(/^LP\s+/, '轻拳 ')
    .replace(/^MP\s+/, '中拳 ')
    .replace(/^HP\s+/, '重拳 ')
    .replace(/^LK\s+/, '轻脚 ')
    .replace(/^MK\s+/, '中脚 ')
    .replace(/^HK\s+/, '重脚 ')
    .replace(/^L\s+/, '轻 ')
    .replace(/^M\s+/, '中 ')
    .replace(/^H\s+/, '重 ');

  for (const [pattern, repl] of MOVE_GLOSSARY) {
    zh = zh.replace(pattern, repl);
  }
  return zh.replace(/\s+/g, ' ').trim();
}

function hasLeftoverEnglish(str) {
  const stripped = String(str || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\b(?:LP|MP|HP|LK|MK|HK|PP|KK|OD|SA[1-3]?|CA|TC|PC|KD|HKD|DR|DI|SPD|JP|DDT|Lv\.?\s*\d|j\.[A-Z]+|\d+[A-Z+]+)\b/gi, '')
    .trim();
  return /[A-Za-z]{2,}/.test(stripped);
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizePureMoveNameZh(rawZh, moveName, input, category) {
  let s = String(rawZh || '').trim();

  // 1. Remove exact input wrapped in parentheses anywhere (including inputs that themselves contain parens like "214P (air) (hold)")
  if (input) {
    s = s.replace(new RegExp(`\\s*\\(${escapeRegex(input)}\\)`, 'gi'), '');
  }

  // 2. Remove standalone command-like parentheses (e.g. "(5LP)", "(2HK)", "(6HP)", "(4LP+LK)", "(j.HP)", "(236LP)", "(66 / 长按6)")
  s = s.replace(/\s*\(([0-9]+[A-Za-z+/\s>-]*|j\.[A-Za-z+]+|LP\+LK|4LP\+LK|6LP\+LK|MP\+MK|HP\+HK|66\s*\/[^)]+)\)/g, '');

  // 3. Translate leftover English drink/activation tokens inside parentheses (e.g. Jamie)
  s = s
    .replace(/\((\d+)\s*drinks?\)/gi, '($1杯酒)')
    .replace(/\(DR(\d+)\s*activation\)/gi, '($1杯启动)')
    .replace(/\bDR(\d+)\s*activation\b/gi, '$1杯启动')
    .replace(/['’]+(?=\s|$|\()/g, '');

  // 4. For Super Arts, remove redundant level/SA tags (displayed cleanly via SA1/SA2/SA3/CA badge)
  if (category === 'super') {
    s = s
      .replace(/\s*\(\s*Lv\.?\s*\d+(?:\s*\/\s*CA)?\s*(?:\(\s*SA\d\s*\))?\s*\)/gi, '')
      .replace(/\s*\(\s*SA[1-3]\s*\)/gi, '')
      .replace(/\s*\(\s*Lv\.?\s*\d+\s*\)/gi, '')
      .replace(/\s*Lv\.?\s*\d+/gi, '')
      .trim();

    const isCA = /Critical Art|\(CA\)/i.test(moveName);
    s = s.replace(/\s*\(\s*CA\s*\)/gi, '').trim();
    if (isCA) {
      s = `${s} (CA)`;
    }
  } else {
    // Also clean any stray "(SA1)"/"(SA2)"/"(SA3)" from glossary on non-super or follow-up moves
    s = s.replace(/\s*\(\s*Lv\.?\s*\d+\s*\(\s*SA\d\s*\)\s*\)/gi, '');
  }

  // 5. Flatten any remaining nested parentheses: (A (B)) -> (A · B)
  let prev;
  do {
    prev = s;
    s = s.replace(/\(([^()]*)\(([^()]*)\)([^()]*)\)/g, (_, a, b, c) => {
      const parts = [a.trim(), b.trim(), c.trim()].filter(Boolean);
      return parts.length > 0 ? `(${parts.join(' · ')})` : '';
    });
  } while (s !== prev);

  // 6. Clean empty parens, duplicate parens, and collapse multiple trailing spaces
  s = s
    .replace(/\(\s*\)/g, '')
    .replace(/\)\s*\(/g, ' · ')
    .replace(/\s*·\s*·\s*/g, ' · ')
    .replace(/\(\s*·\s*/g, '(')
    .replace(/\s*·\s*\)/g, ')')
    .replace(/\s+/g, ' ')
    .trim();

  // 7. Clean duplicate modifier like "(蓄力) (蓄力)" or "(CA) (CA)"
  s = s.replace(/(\([^()]+\))\s*\1/g, '$1').trim();

  return s;
}

function resolveMoveNameZh(moveName, input, fatMove, byExactName, byBaseName, byNormCmd, category) {
  let raw;
  if (NORMAL_ZH_MAP[moveName]) {
    raw = NORMAL_ZH_MAP[moveName];
  } else if (fatMove.moveType === 'throw' && !fatMove.airmove && (input === 'LP+LK' || input === '6LP+LK')) {
    raw = '前投';
  } else if (fatMove.moveType === 'throw' && !fatMove.airmove && input === '4LP+LK') {
    raw = '后投';
  } else if (fatMove.moveType === 'throw' && fatMove.airmove && input === 'j.LP+LK') {
    raw = '空投';
  } else {
    const gloss = translateViaGlossary(moveName);
    if (/[\u4e00-\u9fa5]/.test(gloss) && !hasLeftoverEnglish(gloss)) {
      raw = gloss;
    } else {
      const exact = byExactName.get(moveName.toLowerCase());
      if (exact && /[\u4e00-\u9fa5]/.test(exact) && !hasLeftoverEnglish(exact)) {
        raw = exact;
      } else {
        const baseHit = byBaseName.get(normBaseName(moveName));
        if (baseHit && /[\u4e00-\u9fa5]/.test(baseHit) && !hasLeftoverEnglish(baseHit)) {
          const prefix = /^OD\b/i.test(moveName)
            ? 'OD '
            : /^LP\b/i.test(moveName)
            ? '轻拳 '
            : /^MP\b/i.test(moveName)
            ? '中拳 '
            : /^HP\b/i.test(moveName)
            ? '重拳 '
            : /^LK\b/i.test(moveName)
            ? '轻脚 '
            : /^MK\b/i.test(moveName)
            ? '中脚 '
            : /^HK\b/i.test(moveName)
            ? '重脚 '
            : '';
          raw = prefix && !baseHit.startsWith(prefix.trim()) ? `${prefix}${baseHit}` : baseHit;
        } else {
          const cmdHit = byNormCmd.get(normCmd(input));
          if (cmdHit && /[\u4e00-\u9fa5]/.test(cmdHit) && !hasLeftoverEnglish(cmdHit)) {
            raw = cmdHit;
          } else {
            raw = gloss;
          }
        }
      }
    }
  }

  return sanitizePureMoveNameZh(raw, moveName, input, category);
}

function buildKdDescription(nameZh, adv, type) {
  const baseName = nameZh.replace(/\s*击倒$/, '').trim();
  if (type === 'throw') {
    return `${baseName} 击倒+${adv}帧！投技击倒+${adv}f，适合版边投循环或生绿冲压制。`;
  }
  if (type === 'super') {
    return `${baseName} 击倒+${adv}帧！超必杀技命中击倒+${adv}f。`;
  }
  if (type === 'pc') {
    return `${baseName} 确反破招(PC)击倒+${adv}帧！高额破招有利，可消帧进入打投二择或安全跳！`;
  }
  if (adv >= 30) {
    return `${baseName} 击倒+${adv}帧！高有利帧击倒，可前冲或空挥消帧后进入打投二择/偷帧压制！`;
  }
  return `${baseName} 击倒+${adv}帧！`;
}

function buildKdTags(adv, type) {
  const tags = [`+${adv}f`];
  if (type === 'pc') tags.push('确反破招');
  if (type === 'throw') tags.push('投技击倒');
  if (type === 'super') tags.push('超必杀技');
  if (adv >= 42) tags.push('安全跳窗口');
  if (adv >= 30) tags.push('高有利帧');
  return tags;
}

export function syncAllCharactersFromFAT() {
  console.log('================================================================');
  console.log('⚡ FAT + RE Engine Master Pipeline Synchronization (All 32 Chars)');
  console.log('================================================================\n');

  if (!fs.existsSync(FAT_RAW_DIR)) {
    console.error(`FAT raw data directory not found at: ${FAT_RAW_DIR}`);
    process.exit(1);
  }

  const rapidAll = fs.existsSync(RAPID_DATA_PATH)
    ? JSON.parse(fs.readFileSync(RAPID_DATA_PATH, 'utf8')).characters || {}
    : {};
  const motionRoot = fs.existsSync(MOTION_DATA_PATH)
    ? JSON.parse(fs.readFileSync(MOTION_DATA_PATH, 'utf8'))
    : {};
  const motionAll = motionRoot.characters || {};
  const pdFrameAll = fs.existsSync(PD_FRAMEDATA_PATH)
    ? JSON.parse(fs.readFileSync(PD_FRAMEDATA_PATH, 'utf8')).characters || {}
    : {};
  const commonPhysics = motionRoot.commonPhysics || {};
  const throwStartup = commonPhysics.throwStartup ?? 5;
  const throwActive = commonPhysics.throwActive ?? 3;
  const throwTotal = commonPhysics.throwTotal ?? 30;
  const throwRecovery = throwTotal - (throwStartup - 1) - throwActive;

  const rawFiles = fs.readdirSync(FAT_RAW_DIR).filter(f => f.endsWith('_sf6_fat.json')).sort();
  let syncedCount = 0;
  const syncedSummaries = new Map();

  for (const rawFile of rawFiles) {
    const charId = rawFile.replace('_sf6_fat.json', '');
    const charFilePath = path.join(CHARACTERS_DIR, `${charId}.ts`);
    const fatData = JSON.parse(fs.readFileSync(path.join(FAT_RAW_DIR, rawFile), 'utf8'));
    const rapidChar = rapidAll[charId] || {};
    const motionChar = motionAll[charId] || {};
    const motionMoves = motionChar.moves || {};
    const pdFrameChar = pdFrameAll[charId] || {};
    const pdFrameMoves = pdFrameChar.moves || {};

    const { current: existing, head: headData } = loadExistingCharacter(charId, charFilePath);
    const meta = existing || DEFAULT_CHAR_META[charId];
    if (!meta) {
      console.warn(`⚠️ No metadata found for new character: ${charId}`);
      continue;
    }

    const byExactName = new Map();
    const byBaseName = new Map();
    const byNormCmd = new Map();

    for (const srcObj of [headData, existing]) {
      for (const m of srcObj?.moves || []) {
        if (!m.nameZh || !/[\u4e00-\u9fa5]/.test(m.nameZh)) continue;
        const cleanZh = m.nameZh.replace(/\s*\(([0-9A-Za-z+\s>/[\]~.*-]+)\)\s*$/, '').trim();
        if (m.name) {
          byExactName.set(m.name.toLowerCase(), cleanZh);
          byBaseName.set(normBaseName(m.name), cleanZh);
          const paren = m.name.match(/\(([^)]+)\)/);
          if (paren) byBaseName.set(normBaseName(paren[1]), cleanZh);
        }
        if (m.input) {
          byNormCmd.set(normCmd(m.input), cleanZh);
        }
      }
    }

    const stats = fatData.stats || {};
    const dashFrames = pdFrameChar.dashFrames ?? parseBasicFrames(stats.fDash) ?? existing?.dashFrames ?? 19;
    const backdashFrames = pdFrameChar.backdashFrames ?? parseBasicFrames(stats.bDash) ?? existing?.backdashFrames ?? 23;
    const jumpTotalFrames = parseBasicFrames(stats.nJump) ?? existing?.jumpTotalFrames ?? 45;
    const emptyJumpKillFrames = Math.max(1, jumpTotalFrames - 2);
    const forwardWalkSpeed = parseFloat(stats.fWalk) || existing?.forwardWalkSpeed || 0.045;
    const backwardWalkSpeed = parseFloat(stats.bWalk) || existing?.backwardWalkSpeed || 0.032;

    const round3 = (n) => Math.round(n * 1000) / 1000;
    const fatDashDist = parseFloat(stats.fDashDist);
    const fatBackdashDist = parseFloat(stats.bDashDist);
    const fatFwdJumpDist = parseFloat(stats.fJumpDist);
    const dashDistance = motionChar.dashForwardDist !== undefined
      ? round3(motionChar.dashForwardDist)
      : (Number.isFinite(fatDashDist) ? round3(fatDashDist) : undefined);
    const backdashDistance = motionChar.dashBackwardDist !== undefined
      ? round3(motionChar.dashBackwardDist)
      : (Number.isFinite(fatBackdashDist) ? round3(-Math.abs(fatBackdashDist)) : undefined);
    const forwardJumpDistance = Number.isFinite(fatFwdJumpDist) ? round3(fatFwdJumpDist) : undefined;
    const throwWhiffDx = motionMoves['LP+LK']?.dx;

    const systemKills = [
      {
        id: 'dash_66',
        name: 'Forward Dash',
        nameZh: '前冲',
        input: '66',
        totalFrames: dashFrames,
        actionType: 'dash',
        ...(dashDistance !== undefined ? { forwardDistance: dashDistance } : {}),
        note: `前冲消费${dashFrames}帧`,
      },
      {
        id: 'backdash_44',
        name: 'Backdash',
        nameZh: '后撤',
        input: '44',
        totalFrames: backdashFrames,
        actionType: 'backdash',
        ...(backdashDistance !== undefined ? { forwardDistance: backdashDistance } : {}),
        note: `后撤消费${backdashFrames}帧`,
      },
      {
        id: 'throw_whiff',
        name: 'Whiff Throw',
        nameZh: '空挥普通投',
        input: 'LP+LK',
        totalFrames: throwTotal,
        actionType: 'whiff_throw',
        startup: throwStartup,
        active: throwActive,
        recovery: throwRecovery,
        ...(throwWhiffDx !== undefined && Math.abs(throwWhiffDx) >= 0.005 ? { forwardDistance: round3(throwWhiffDx) } : {}),
        note: `投技空挥消费${throwTotal}帧`,
      },
      {
        id: 'neutral_jump',
        name: 'Neutral Jump',
        nameZh: '原地空跳',
        input: '8',
        totalFrames: emptyJumpKillFrames,
        actionType: 'jump',
        forwardDistance: 0,
        note: `原地空跳消费${emptyJumpKillFrames}帧 (跳跃总帧${jumpTotalFrames}f)`,
      },
      {
        id: 'forward_jump',
        name: 'Forward Jump',
        nameZh: '前空跳',
        input: '9',
        totalFrames: emptyJumpKillFrames,
        actionType: 'jump',
        ...(forwardJumpDistance !== undefined ? { forwardDistance: forwardJumpDistance } : {}),
        note: `前空跳消费${emptyJumpKillFrames}帧 (跳跃总帧${jumpTotalFrames}f)`,
      },
    ];

    const fatNormals = fatData.moves?.normal || {};
    const moves = [];
    const knockdowns = [];
    const usedMoveIds = new Set();
    const usedKdIds = new Set();

    for (const [moveName, m] of Object.entries(fatNormals)) {
      // Skip universal Drive system moves and Taunts (including untyped Drive moves on Lily)
      if (
        m.moveType === 'drive' ||
        m.moveType === 'taunt' ||
        /^Drive (Impact|Reversal|Parry|Rush)\b|^Taunt\b/i.test(moveName)
      ) {
        continue;
      }

      const input = formatInput(m, moveName);
      const category = detectCategory(m);
      const isAirMove = Boolean(m.airmove);
      const parsedOnBlock = parseBasicFrames(m.onBlock);
      const isNonHitting = Boolean(m.nonHittingMove || (!m.atkLvl && parsedOnBlock === undefined));
      const isNonBlockable = category !== 'throw' && parsedOnBlock === undefined;
      const isTravelingProjectile = isTravelingProjectileMove(m);
      const isFollowUp = Boolean(m.followUp);

      const pdMv = (!isAirMove && !isFollowUp && !isNonHitting && (category === 'normal' || category === 'command_normal'))
        ? pdFrameMoves[input.toUpperCase()]
        : undefined;
      const isDelta = pdMv?.mode === 'v55_delta';

      const baseStartup = parseBasicFrames(m.startup) ?? 0;
      const startup = isDelta
        ? baseStartup + (pdMv.startupDelta ?? 0)
        : (pdMv?.startup ?? baseStartup);
      const multiActive = parseMultiActiveFrames(m.startup, m.active);
      const activeRaw = parseBasicFrames(m.active);
      const baseActive = multiActive ? multiActive.frames.length : (activeRaw ?? (isNonHitting ? 0 : 1));
      const active = isDelta
        ? Math.max(1, baseActive + (pdMv.activeDelta ?? 0))
        : (pdMv?.active ?? baseActive);
      const activeFrames = (!isDelta && pdMv?.activeFrames)
        ? pdMv.activeFrames
        : (multiActive ? multiActive.frames : undefined);
      const lastHitActiveStart = (!isDelta && pdMv?.lastHitActiveStart !== undefined)
        ? pdMv.lastHitActiveStart
        : (multiActive ? multiActive.lastHitStart : undefined);
      const activeDisplay = (multiActive && typeof m.active === 'string') ? m.active.split('[')[0].trim() : undefined;

      const recParsed = parseBaseAndParen(m.recovery);
      const totParsed = parseBaseAndParen(m.total);
      const whiffPenalty = hasWhiffPenalty(m);

      const baseRecovery = recParsed.base ?? 0;
      const recovery = isDelta
        ? Math.max(0, baseRecovery + (pdMv.recoveryDelta ?? 0))
        : (pdMv?.recovery ?? baseRecovery);
      const baseRecoveryWhiff = (whiffPenalty && recParsed.paren !== undefined && recParsed.paren !== baseRecovery)
        ? recParsed.paren
        : undefined;
      const recoveryWhiff = isDelta
        ? (baseRecoveryWhiff !== undefined ? baseRecoveryWhiff + (pdMv.recoveryWhiffDelta ?? pdMv.recoveryDelta ?? 0) : undefined)
        : (pdMv ? pdMv.recoveryWhiff : baseRecoveryWhiff);

      let total;
      let totalHit;
      if (pdMv && !isDelta) {
        total = pdMv.total;
        totalHit = pdMv.totalHit;
      } else if (whiffPenalty && totParsed.paren !== undefined) {
        total = totParsed.paren + (isDelta ? (pdMv.totalDelta ?? 0) : 0);
        if (totParsed.base !== undefined && totParsed.base !== totParsed.paren) {
          totalHit = totParsed.base + (isDelta ? ((pdMv.startupDelta ?? 0) + (pdMv.activeDelta ?? 0) + (pdMv.recoveryDelta ?? 0)) : 0);
        }
      } else if (totParsed.base !== undefined) {
        total = totParsed.base + (isDelta ? (pdMv.totalDelta ?? 0) : 0);
      } else if (multiActive && recovery > 0) {
        total = multiActive.frames[multiActive.frames.length - 1] + recovery;
      } else if (startup > 0) {
        total = (startup - 1) + active + (recoveryWhiff ?? recovery);
      } else {
        total = recovery;
      }

      const baseOnBlock = parsedOnBlock ?? 0;
      const onBlock = isDelta
        ? baseOnBlock + (pdMv.onBlockDelta ?? 0)
        : (pdMv?.onBlock ?? baseOnBlock);
      const fatKdHit = parseKnockdownAdv(m.onHit);
      const fatKdPc = parseKnockdownAdv(m.onPC);
      const kdHit = (fatKdHit !== undefined && pdMv?.kdDelta !== undefined)
        ? fatKdHit + pdMv.kdDelta
        : fatKdHit;
      const kdPc = (fatKdPc !== undefined && pdMv?.kdPcDelta !== undefined)
        ? fatKdPc + pdMv.kdPcDelta
        : fatKdPc;
      const isCrumple = /^Crumple/i.test(String(m.onHit || ''));
      const isKnockdown = kdHit !== undefined;
      const baseOnHit = parseBasicFrames(m.onHit) ?? 0;
      const onHit = isKnockdown
        ? 0
        : (isDelta ? baseOnHit + (pdMv.onHitDelta ?? 0) : (pdMv?.onHit ?? baseOnHit));
      const baseOnPC = parseBasicFrames(m.onPC);
      const onPC = (kdPc === undefined)
        ? (isDelta
            ? (baseOnPC !== undefined ? baseOnPC + (pdMv.onPCDelta ?? 0) : undefined)
            : (pdMv?.onPC ?? baseOnPC))
        : undefined;
      const baseDamage = parseBasicFrames(m.dmg);
      const damage = isDelta
        ? (baseDamage !== undefined ? baseDamage + (pdMv.damageDelta ?? 0) : undefined)
        : (pdMv?.damage ?? baseDamage);

      const driveCost = detectDriveCost(moveName, m);
      const saCost = detectSaCost(moveName, m);
      const resInfo = detectSpecialResource(moveName, m);

      const xxArr = Array.isArray(m.xx) ? m.xx : [];
      const isSpecialCancel = xxArr.includes('sp');
      const isDriveRushCancel = m.DRoH !== undefined || m.DRoB !== undefined;

      const isRapidCancel = xxArr.includes('ch') && !isFollowUp && !isAirMove;
      const rcData = isRapidCancel ? rapidChar[input] : undefined;
      const motionInfo = (!isAirMove && !isFollowUp) ? motionMoves[input.toUpperCase()] : undefined;
      const forwardDistance = motionInfo && Math.abs(motionInfo.dx) >= 0.005 ? round3(motionInfo.dx) : undefined;
      const rapidCancelForwardDistance = motionInfo?.rapidDx !== undefined && Math.abs(motionInfo.rapidDx) >= 0.005
        ? round3(motionInfo.rapidDx)
        : undefined;

      let moveId = slugify(moveName);
      if (usedMoveIds.has(moveId)) {
        moveId = `${moveId}_${slugify(input)}`;
      }
      let suffix = 2;
      while (usedMoveIds.has(moveId)) {
        moveId = `${slugify(moveName)}_${suffix++}`;
      }
      usedMoveIds.add(moveId);

      const nameZh = resolveMoveNameZh(moveName, input, m, byExactName, byBaseName, byNormCmd, category);

      const moveObj = {
        id: moveId,
        name: moveName,
        nameZh,
        input,
        category,
        startup,
        active,
        ...(activeDisplay ? { activeDisplay } : {}),
        ...(activeFrames ? { activeFrames } : {}),
        ...(lastHitActiveStart !== undefined ? { lastHitActiveStart } : {}),
        recovery,
        ...(recoveryWhiff !== undefined ? { recoveryWhiff } : {}),
        total,
        ...(totalHit !== undefined ? { totalHit } : {}),
        onBlock,
        onHit,
        ...(onPC !== undefined ? { onPC } : {}),
        ...(damage !== undefined ? { damage } : {}),
        ...(isCrumple ? { isCrumple: true } : {}),
        ...(isKnockdown ? { isKnockdown: true } : {}),
        ...(kdHit !== undefined ? { kdAdvantage: kdHit } : {}),
        ...(kdPc !== undefined ? { kdAdvantagePC: kdPc } : {}),
        ...(driveCost > 0 ? { driveCost } : {}),
        ...(saCost > 0 ? { saCost } : {}),
        ...(resInfo.req ? { requiresResource: true, resourceNameZh: resInfo.nameZh } : {}),
        ...(isFollowUp ? { isFollowUp: true } : {}),
        ...(isAirMove ? { isAirMove: true } : {}),
        ...(isNonHitting ? { isNonHitting: true } : {}),
        ...(isNonBlockable ? { isNonBlockable: true } : {}),
        ...(isTravelingProjectile ? { isTravelingProjectile: true } : {}),
        ...(isRapidCancel ? { isRapidCancel: true } : {}),
        ...(rcData ? {
          rapidCancelFrames: rcData.rapidCancelFrames,
          rapidCancelWindowEnd: rcData.rapidCancelWindowEnd,
          rapidCancelTargets: rcData.rapidCancelTargets,
          ...(rcData.rapidCancelFramesByTarget ? { rapidCancelFramesByTarget: rcData.rapidCancelFramesByTarget } : {}),
          ...(rcData.chained && rcData.chained.startup !== startup ? { chainedStartup: rcData.chained.startup } : {}),
          ...(rcData.chained && rcData.chained.total !== total ? { chainedTotal: rcData.chained.total } : {}),
          ...(rcData.chained && rcData.chained.rapidCancelFrames !== rcData.rapidCancelFrames
            ? { chainedRapidCancelFrames: rcData.chained.rapidCancelFrames }
            : {}),
          ...(rcData.chained?.rapidCancelFramesByTarget
            ? { chainedRapidCancelFramesByTarget: rcData.chained.rapidCancelFramesByTarget }
            : {}),
        } : {}),
        ...(isSpecialCancel ? { isSpecialCancel: true } : {}),
        ...(isDriveRushCancel ? { isDriveRushCancel: true } : {}),
        ...(forwardDistance !== undefined ? { forwardDistance } : {}),
        ...(rapidCancelForwardDistance !== undefined ? { rapidCancelForwardDistance } : {}),
        ...(getExtraInfoList(m).length > 0 ? { notes: getExtraInfoList(m)[0] } : {}),
      };

      moves.push(moveObj);

      if (!isAirMove && kdHit !== undefined && kdHit > 0) {
        const kdType = category === 'throw' ? 'throw' : category === 'super' ? 'super' : 'normal';
        const kdDistance = category === 'throw' || input === '2HK' ? 'close' : 'mid';
        const kdId = input === '2HK' ? 'kd_crouching_heavy_kick' : `kd_${moveId}`;
        if (!usedKdIds.has(kdId)) {
          usedKdIds.add(kdId);
          knockdowns.push({
            id: kdId,
            characterId: charId,
            name: moveName,
            nameZh,
            input,
            adv: kdHit,
            type: kdType,
            distance: kdDistance,
            description: buildKdDescription(nameZh, kdHit, kdType),
            tags: buildKdTags(kdHit, kdType),
          });
        }
      }

      if (!isAirMove && kdPc !== undefined && kdPc > 0 && kdPc !== kdHit) {
        const pcId = input === '2HK' ? `sweep_pc_${charId}` : `kd_${moveId}_pc`;
        if (!usedKdIds.has(pcId)) {
          usedKdIds.add(pcId);
          const pcNameZh = `${nameZh} (确反破招)`;
          knockdowns.push({
            id: pcId,
            characterId: charId,
            name: `${moveName} (PC)`,
            nameZh: pcNameZh,
            input: `${input} PC`,
            adv: kdPc,
            type: 'pc',
            distance: input === '2HK' ? 'close' : 'mid',
            description: buildKdDescription(pcNameZh, kdPc, 'pc'),
            tags: buildKdTags(kdPc, 'pc'),
          });
        }
      }
    }

    const kdPriority = (k) => {
      if (k.id === 'kd_crouching_heavy_kick') return 0;
      if (k.id.startsWith('sweep_pc_')) return 1;
      if (k.type === 'throw') return 2;
      if (k.type === 'normal') return 3;
      if (k.type === 'pc') return 4;
      if (k.type === 'super') return 5;
      return 6;
    };
    knockdowns.sort((a, b) => kdPriority(a) - kdPriority(b));

    const exportName = `${charId}Data`;
    const charObj = {
      id: charId,
      name: meta.name,
      nameZh: meta.nameZh,
      title: meta.title,
      archetype: meta.archetype,
      avatar: meta.avatar,
      themeColor: meta.themeColor,
      gradient: meta.gradient,
      dashFrames,
      backdashFrames,
      jumpTotalFrames,
      forwardWalkSpeed,
      backwardWalkSpeed,
      ...(dashDistance !== undefined ? { dashDistance } : {}),
      ...(backdashDistance !== undefined ? { backdashDistance } : {}),
      ...(forwardJumpDistance !== undefined ? { forwardJumpDistance } : {}),
      systemKills,
      knockdowns,
      moves,
    };

    const tsOutput = `import type { CharacterProfile } from '../../types';\n\nexport const ${exportName}: CharacterProfile = ${JSON.stringify(charObj, null, 2)};\n`;
    fs.writeFileSync(charFilePath, tsOutput, 'utf8');
    syncedSummaries.set(charId, {
      id: charId,
      name: meta.name,
      nameZh: meta.nameZh,
      dashFrames,
      backdashFrames,
      jumpTotalFrames,
    });
    const rapidCount = moves.filter(m => m.isRapidCancel && m.rapidCancelFrames).length;
    console.log(`✅ [${charId.padEnd(8)}] Synced ${String(moves.length).padStart(2)} moves, ${String(knockdowns.length).padStart(2)} KDs, ${rapidCount} RE-Engine rapid-cancel lights (dash:${dashFrames}f, bDash:${backdashFrames}f, jump:${jumpTotalFrames}f)`);
    syncedCount++;
  }

  // Generate lightweight roster metadata for instant initial bundle & season filtering
  const rosterEntries = ROSTER_ORDER.filter(({ id }) => syncedSummaries.has(id)).map(({ id, season }) => ({
    ...syncedSummaries.get(id),
    season,
  }));
  const rosterOutput = [
    `import type { CharacterId, CharacterSummary } from '../../types';`,
    ``,
    `export const CHARACTER_ROSTER: CharacterSummary[] = ${JSON.stringify(rosterEntries, null, 2)};`,
    ``,
    `export const CHARACTER_SUMMARY_MAP: Record<CharacterId, CharacterSummary> = Object.fromEntries(`,
    `  CHARACTER_ROSTER.map((c) => [c.id, c])`,
    `) as Record<CharacterId, CharacterSummary>;`,
    ``,
  ].join('\n');
  fs.writeFileSync(path.join(CHARACTERS_DIR, 'roster.ts'), rosterOutput, 'utf8');
  console.log(`✅ Generated lightweight roster.ts (${rosterEntries.length} characters)`);

  console.log('\n================================================================');
  console.log(`🎉 Pipeline Synchronization Complete: ${syncedCount} / ${rawFiles.length} characters updated.`);
  console.log('================================================================\n');
}

syncAllCharactersFromFAT();
