// 素材填相对于本 HTML 的路径，例如 assets/enemies/slime.png。留空会显示占位框。
const WORLD = {
  title:'灰铃纪行',
  premise:'灰钟沉寂那晚，边境上所有送往旧钟塔的信都被退回。每封信上都盖着同一个日期，明天。',
  companion:{name:'诺菈',role:'巡路剑士',portrait:'',max:29},
  classes:{
    sword:{name:'游剑士',max:46,mp:6,attack:12,skill:'裂风斩',power:19},
    rune:{name:'刻印师',max:37,mp:10,attack:9,skill:'火印',power:23},
    guard:{name:'旅卫',max:54,mp:6,attack:10,skill:'破阵',power:17}
  },
  places:{
    town:{name:'渡铃镇',npc:'邮差尤恩',art:'',note:'边境的渡口与歇脚处。',entry:'尤恩把一枚缺角的铜印推到你面前。“如果能到旧钟塔，把这东西还给守钟人。”',talk:'尤恩把地图摊平。银苇湿地有条近路，旧钟塔则得从雾松驿绕上山。',actions:['确认旧钟塔的路线','在渡口打听退信']},
    forest:{name:'雾松驿',npc:'驿使芙蕾',art:'',note:'往山上去的人要在这里换马。',entry:'驿使芙蕾把灯举过肩膀。磨坊的木门下，有什么东西在来回推撞。',talk:'芙蕾说磨坊里一直储着送给守钟人的干粮，灰钟停响后，再没人来取。',actions:['检查磨坊门后的动静','询问守钟人的消息'],encounters:['mill']},
    marsh:{name:'银苇湿地',npc:'摆渡人伊萨',art:'',note:'旧石桥已经没入水中。',entry:'伊萨把渡船拴在苇丛边。“先等等。刚才水面上升起来的东西，没往下沉。”',talk:'伊萨指给你看河中央的断碑。水落下去时，碑座上有一行旧钟塔的铭文。',actions:['靠近水边查看','询问断碑的传闻'],encounters:['slime']},
    shrine:{name:'风灯祠',npc:'守灯人弥亚',art:'',note:'路过的人在石阶上留下灯油。',entry:'弥亚把一盏空灯挂回檐下。她记得上一位守钟人曾来问过，死人收到信以后，会不会回信。',talk:'弥亚把旧钟塔的钥匙槽画在灰地上。缺角的铜印恰好能插进去。',actions:['向弥亚出示铜印','调查祠堂的旧灯']},
    tower:{name:'旧钟塔',npc:'守钟人洛文',art:'',note:'磨坊平息后，驿使会开放上山旧路。',needs:'mill',entry:'塔门上有一处缺角的凹槽。楼上的钟自行响了一下。洛文的信仍压在门槛下，落款被磨去了。',talk:'信封背面有洛文的留言。钟锤底座下面，有一根和塔门铜印相连的细线。',actions:['走上楼梯检查钟锤','仔细读守钟人的留言'],encounters:['armor']}
  },
  encounters:{
    mill:{name:'磨坊里的碎牙兽',enemy:'碎牙兽',art:'',hp:44,attack:10,windup:15,xp:12,start:'碎牙兽从面粉袋间钻了出来，压低肩膀堵在门口。',win:'碎牙兽窜出后门。芙蕾扯下木栅栏上的封条，把通往旧钟塔的山路让给了你。',loss:'芙蕾吹熄磨坊里的灯。你们借着黑暗撤回了渡铃镇。',fallCG:'fall1'},
    slime:{name:'河滩上的苇泥怪',enemy:'苇泥怪',art:'',hp:32,attack:8,windup:12,xp:8,start:'一团裹着苇叶的淤泥爬上断桥，挡在渡船前。',win:'伊萨把渡船靠回浅滩。水面平静下来，断碑的铭文露出了整整一行。',loss:'伊萨解开渡船，接你们退回了镇上。',fallCG:'fall1'},
    armor:{name:'钟塔守卫',enemy:'空壳骑士',art:'',hp:84,attack:17,windup:26,xp:25,start:'空铠从钟锤下站起，拖着斧刃走向楼梯。',win:'空铠落回地上。钟锤停在半空，昨夜，或者说尚未到来的那场钟声终于有了回音。',loss:'你赶在第二声钟响前退下山路。',fallCG:'fall2'}
  },
  cgs:{
    fall1:{title:'女主角败北 1',caption:'诺菈在边境遭遇战中随队败北。',art:''},
    fall2:{title:'女主角败北 2',caption:'诺菈在旧钟塔一战中随队败北。',art:''},
    win1:{title:'玩家战斗胜利 1',caption:'第一次赢得战斗。',art:''}
  }
};

const SIDE_ENCOUNTERS = [
  {
    "id": "goblin",
    "place": "forest",
    "enemy": "哥布林",
    "start": "一个小个子的绿皮劫道者从路标后跳出来。",
    "hp": 39,
    "attack": 8,
    "windup": 14,
    "xp": 10,
    "name": "哥布林",
    "sprite": "goblin",
    "optional": true,
    "win": "你击退了哥布林，重新站稳脚步。",
    "loss": "你们被哥布林击败，撤回了渡铃镇。"
  },
  {
    "id": "dark_elf_archer",
    "place": "forest",
    "enemy": "暗精灵弓手",
    "start": "箭矢钉住脚边的枯叶。黑松高处，一名弓手已经搭上第二支箭。",
    "hp": 53,
    "attack": 10,
    "windup": 18,
    "xp": 15,
    "name": "暗精灵弓手",
    "sprite": "dark_elf_archer",
    "optional": true,
    "win": "你击退了暗精灵弓手，重新站稳脚步。",
    "loss": "你们被暗精灵弓手击败，撤回了渡铃镇。"
  },
  {
    "id": "giant_spider",
    "place": "forest",
    "enemy": "巨型毒蛛",
    "start": "细丝从树林顶上落下。挡着小径的白网缓缓收紧。",
    "hp": 57,
    "attack": 11,
    "windup": 19,
    "xp": 16,
    "name": "巨型毒蛛",
    "sprite": "giant_spider",
    "optional": true,
    "win": "你击退了巨型毒蛛，重新站稳脚步。",
    "loss": "你们被巨型毒蛛击败，撤回了渡铃镇。"
  },
  {
    "id": "ancient_treant",
    "place": "forest",
    "enemy": "古树精",
    "start": "从未有风的林子里，几株树突然挪开了根。",
    "hp": 67,
    "attack": 13,
    "windup": 20,
    "xp": 19,
    "name": "古树精",
    "sprite": "ancient_treant",
    "optional": true,
    "win": "你击退了古树精，重新站稳脚步。",
    "loss": "你们被古树精击败，撤回了渡铃镇。"
  },
  {
    "id": "poison_mushroom",
    "place": "marsh",
    "enemy": "毒菇怪",
    "start": "堤边的伞盖抖出一丛彩色孢子，泥里伸出两条短腿。",
    "hp": 35,
    "attack": 7,
    "windup": 12,
    "xp": 9,
    "name": "毒菇怪",
    "sprite": "poison_mushroom",
    "optional": true,
    "win": "你击退了毒菇怪，重新站稳脚步。",
    "loss": "你们被毒菇怪击败，撤回了渡铃镇。"
  },
  {
    "id": "deep_pool_monster",
    "place": "marsh",
    "enemy": "深潭触手怪",
    "start": "渡船在无风的深潭打了半个转。一条触手攀上船舷。",
    "hp": 59,
    "attack": 12,
    "windup": 19,
    "xp": 17,
    "name": "深潭触手怪",
    "sprite": "deep_pool_monster",
    "optional": true,
    "win": "你击退了深潭触手怪，重新站稳脚步。",
    "loss": "你们被深潭触手怪击败，撤回了渡铃镇。"
  },
  {
    "id": "harpy",
    "place": "marsh",
    "enemy": "鹰身女妖",
    "start": "高处传来短促的尖啸，倒映在水里的影子猛地俯冲下来。",
    "hp": 49,
    "attack": 10,
    "windup": 16,
    "xp": 13,
    "name": "鹰身女妖",
    "sprite": "harpy",
    "optional": true,
    "win": "你击退了鹰身女妖，重新站稳脚步。",
    "loss": "你们被鹰身女妖击败，撤回了渡铃镇。"
  },
  {
    "id": "vampire_bat",
    "place": "shrine",
    "enemy": "吸血蝙蝠",
    "start": "一只蝙蝠从熄灭的灯盏后钻出来，沿石阶低掠。",
    "hp": 34,
    "attack": 8,
    "windup": 13,
    "xp": 9,
    "name": "吸血蝙蝠",
    "sprite": "vampire_bat",
    "optional": true,
    "win": "你击退了吸血蝙蝠，重新站稳脚步。",
    "loss": "你们被吸血蝙蝠击败，撤回了渡铃镇。"
  },
  {
    "id": "skeleton_soldier",
    "place": "shrine",
    "enemy": "骷髅士兵",
    "start": "旧盔从石像底座滚落，一只枯骨手伸出来捡起了它。",
    "hp": 44,
    "attack": 9,
    "windup": 15,
    "xp": 13,
    "name": "骷髅士兵",
    "sprite": "skeleton_soldier",
    "optional": true,
    "win": "你击退了骷髅士兵，重新站稳脚步。",
    "loss": "你们被骷髅士兵击败，撤回了渡铃镇。"
  },
  {
    "id": "mimic",
    "place": "shrine",
    "enemy": "宝箱怪",
    "start": "供桌下的木箱露出一条缝，里面传出了磨牙声。",
    "hp": 46,
    "attack": 10,
    "windup": 17,
    "xp": 14,
    "name": "宝箱怪",
    "sprite": "mimic",
    "optional": true,
    "win": "你击退了宝箱怪，重新站稳脚步。",
    "loss": "你们被宝箱怪击败，撤回了渡铃镇。"
  },
  {
    "id": "stone_golem",
    "place": "shrine",
    "enemy": "岩石魔像",
    "start": "两座原本并排的石柱动了起来，其中一座俯身看向你。",
    "hp": 73,
    "attack": 12,
    "windup": 21,
    "xp": 20,
    "name": "岩石魔像",
    "sprite": "stone_golem",
    "optional": true,
    "win": "你击退了岩石魔像，重新站稳脚步。",
    "loss": "你们被岩石魔像击败，撤回了渡铃镇。"
  },
  {
    "id": "orc_warrior",
    "place": "tower",
    "enemy": "兽人战士",
    "start": "山道隘口有一名手持重斧的兽人，他把路障拖到了你面前。",
    "hp": 62,
    "attack": 12,
    "windup": 20,
    "xp": 17,
    "name": "兽人战士",
    "sprite": "orc_warrior",
    "optional": true,
    "win": "你击退了兽人战士，重新站稳脚步。",
    "loss": "你们被兽人战士击败，撤回了渡铃镇。"
  },
  {
    "id": "minotaur",
    "place": "tower",
    "enemy": "牛头人",
    "start": "塔后传来沉闷的跺地声。牛头人绕出石墙，横起大斧。",
    "hp": 76,
    "attack": 14,
    "windup": 23,
    "xp": 23,
    "name": "牛头人",
    "sprite": "minotaur",
    "optional": true,
    "win": "你击退了牛头人，重新站稳脚步。",
    "loss": "你们被牛头人击败，撤回了渡铃镇。"
  },
  {
    "id": "lich",
    "place": "tower",
    "enemy": "巫妖",
    "start": "废弃钟室里，长袍中的枯骨举起了一团幽蓝的光。",
    "hp": 77,
    "attack": 14,
    "windup": 25,
    "xp": 24,
    "name": "巫妖",
    "sprite": "lich",
    "optional": true,
    "win": "你击退了巫妖，重新站稳脚步。",
    "loss": "你们被巫妖击败，撤回了渡铃镇。"
  },
  {
    "id": "red_dragon",
    "place": "tower",
    "enemy": "赤龙",
    "start": "山脊吹来灼热的风，一双红翼盖住了钟塔的影子。",
    "hp": 98,
    "attack": 15,
    "windup": 25,
    "xp": 32,
    "name": "赤龙",
    "sprite": "red_dragon",
    "optional": true,
    "win": "你击退了赤龙，重新站稳脚步。",
    "loss": "你们被赤龙击败，撤回了渡铃镇。"
  }
];
for(const entry of SIDE_ENCOUNTERS){
  WORLD.encounters[entry.id]=entry;
  (WORLD.places[entry.place].encounters??=[]).push(entry.id);
}
WORLD.encounters.mill.sprite="wolf";
WORLD.encounters.slime.sprite="slime";
WORLD.encounters.armor.sprite="cursed_knight";
const TRAVEL={town:['forest','marsh','shrine'],forest:['town','marsh','shrine','tower'],marsh:['town','forest','shrine'],shrine:['town','forest','marsh'],tower:['forest']};
const EVENT_RULES={
  lantern:{name:'风灯重燃',place:'shrine',words:/风灯|灯芯|灯盏/,steps:/点亮|点燃|灯火亮|灯火燃|重新燃/},
  seal:{name:'灰铃铜印',place:'town',words:/铜印/,steps:/接过|收下|接下|收入|收进|装进|放进|交给了你|递给了你/},
  sealReturn:{name:'归还铜印',place:'tower',words:/铜印/,steps:/归还|交还|还给|交给了洛文|递给了洛文/}
};
WORLD.cgs.lantern={title:'风灯重燃',caption:'旅人在风灯祠点亮了旧风灯。',art:''};
