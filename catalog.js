export const scenes = ["通勤", "高温", "约会", "长走", "居家"];
export const preferences = ["平衡", "舒适优先", "颜值优先"];
export const categories = ["上衣", "下装", "鞋履", "配饰"];

// Prices and wear counts are editable examples, never scraped store prices.
export const catalog = {
  shirt: {
    name: "浅蓝亚麻开领衬衫", category: "上衣", price: 299, wears: 30,
    scenes: ["通勤", "高温", "约会"], tag: "浅蓝 / 亚麻混纺",
    detail: "浅蓝能提亮深灰下装，开领单穿利落，敞开也能当薄外搭。",
    check: "试坐后看折痕，在自然光下看透不透。",
    alternative: "浅蓝棉麻混纺短袖，或把已有蓝衬衫卷起袖口。",
    search: "浅蓝 古巴领 棉麻 短袖衬衫 宽松",
  },
  runner: {
    name: "灰银复古跑鞋", category: "鞋履", price: 569, wears: 60,
    scenes: ["通勤", "高温", "长走", "约会"], tag: "灰银 / 网面",
    detail: "灰银能连接冷色上衣和深色裤脚，细线条比大块撞色容易重复搭配。",
    check: "穿常用的袜子试走，确认脚趾有余量、后跟不滑。",
    alternative: "白灰网面运动鞋，优先试穿已有的舒适鞋款。",
    search: "灰银 网面 复古跑鞋 低饱和",
  },
  polo: {
    name: "黑色针织 Polo", category: "上衣", price: 239, wears: 24,
    scenes: ["约会", "通勤"], tag: "黑色 / 细针织",
    detail: "领口给上半身留出线条，深色牛仔和直筒长裤都能接住这份正式感。",
    check: "抬手看下摆会不会上窜，确认领口平整。",
    alternative: "深蓝棉质 Polo 或无图案的深色短袖。",
    search: "黑色 薄针织 Polo 微宽松 翻领",
  },
  shorts: {
    name: "炭灰百慕大短裤", category: "下装", price: 259, wears: 35,
    scenes: ["高温", "长走", "居家"], tag: "炭灰 / 直筒",
    detail: "挺括的裤线能平衡宽松上衣，留出膝盖更利落。正式办公室先确认着装要求。",
    check: "坐下检查裤脚和大腿的余量。",
    alternative: "深灰薄直筒长裤，更适合有着装要求的场合。",
    search: "炭灰 百慕大 西装短裤 直筒",
  },
  tee: {
    name: "白色纯棉 T 恤", category: "上衣", price: 99, wears: 45,
    scenes: ["通勤", "高温", "居家", "长走"], tag: "白色 / 纯棉",
    detail: "素色圆领能做叠穿的底层，配直筒长裤单穿也有干净的轮廓。",
    check: "看领口回弹和面料透光度，肩线不要堆叠。",
    alternative: "现有的米白或浅灰素 T。",
    search: "白色 短袖 纯棉 T恤 圆领 不透",
  },
  trousers: {
    name: "深灰直筒西裤", category: "下装", price: 359, wears: 42,
    scenes: ["通勤", "约会", "长走"], tag: "深灰 / 直筒",
    detail: "从腰到鞋面保持连续裤线，衬衫和素 T 都能穿出清晰比例。",
    check: "穿日常鞋看裤脚，避免在鞋面堆出多层褶。",
    alternative: "轻薄的深灰休闲裤，优先看裤线和裤长。",
    search: "深灰 轻薄 垂感 直筒 西裤 夏",
  },
  jeans: {
    name: "深蓝直筒牛仔裤", category: "下装", price: 329, wears: 35,
    scenes: ["通勤", "约会"], tag: "靛蓝 / 直筒",
    detail: "深色牛仔能把针织和运动鞋连在一起，室内或晚间比烈日下更合适。",
    check: "试坐检查腰臀，夏天优先薄磅数。",
    alternative: "藏青棉质直筒裤，保留深色线条。",
    search: "深蓝 原色 直筒 牛仔裤 薄款",
  },
  tote: {
    name: "黑色通勤托特包", category: "配饰", price: 199, wears: 80,
    scenes: ["通勤", "约会"], tag: "黑色 / 软结构",
    detail: "简洁包型收住宽松轮廓，一件深色配饰就能呼应鞋底。",
    check: "装上通勤物品再试背，看提手长度和空包重量。",
    alternative: "已有的深色帆布包。",
    search: "黑色 极简 通勤 托特包 轻量",
  },
  trainer: {
    name: "白色低帮板鞋", category: "鞋履", price: 329, wears: 40,
    scenes: ["通勤", "约会"], tag: "白色 / 低帮",
    detail: "低帮轮廓让裤脚更清楚，白鞋和浅色内搭形成呼应。",
    check: "检查鞋头宽度和弯折点，长走前先试穿。",
    alternative: "白灰运动鞋，保留浅色但更偏休闲。",
    search: "白色 低帮 简约 板鞋",
  },
  cap: {
    name: "黑色棒球帽", category: "配饰", price: 89, wears: 28,
    scenes: ["高温", "长走"], tag: "黑色 / 弯檐",
    detail: "收敛的帽型和纯色上衣不争焦点，适合户外轻便搭配。",
    check: "试戴看帽深和后扣，避免压住镜腿。",
    alternative: "已有中性色遮阳帽。",
    search: "纯黑 轻量 软顶 棒球帽",
  },
  overshirt: {
    name: "橄榄绿工装衬衫", category: "上衣", price: 269, wears: 26,
    scenes: ["通勤", "长走", "约会"], tag: "橄榄绿 / 短袖",
    detail: "低饱和绿搭白色内层能拉开层次，短款外搭适合直筒裤。",
    check: "确认口袋平整，不装东西时也不会外翻。",
    alternative: "已有薄衬衫搭白 T，减少多余口袋。",
    search: "橄榄绿 轻薄 工装 短袖 衬衫",
  },
};

export const looks = [
  { title: "轻松通勤", image: "office", scenes: ["通勤", "长走"], items: ["tee", "trousers", "runner"],
    detail: "用素白和深灰留出上下身层次，裤脚轻碰鞋面，露一点灰银就够了。" },
  { title: "夏日散步", image: "seaside", scenes: ["高温", "长走"], items: ["shirt", "shorts", "runner"],
    detail: "衬衫自然放下，裤脚落在膝盖附近，白袜连接浅蓝和灰银。优先选平整轻薄的面料。" },
  { title: "夜间约会", image: "night", scenes: ["约会"], items: ["polo", "jeans", "runner"],
    detail: "针织和牛仔靠质感区分深色，领口松开一颗。灰银鞋在夜色里提亮脚下。" },
  { title: "周末漫游", image: "courtyard", scenes: ["高温", "居家", "约会"], items: ["shirt", "tee", "shorts", "runner"],
    detail: "白 T 打底，浅蓝衬衫敞开穿。内层下摆不要长过衬衫，炭灰短裤留出膝盖。" },
  { title: "城市长走", image: "garden", scenes: ["长走", "通勤"], items: ["overshirt", "tee", "trousers", "runner", "cap"],
    detail: "橄榄绿短袖当薄外套，里面留一条白色。帽檐和裤脚呼应，走路前先试鞋跟。" },
  { title: "午后咖啡", image: "cafe", scenes: ["约会", "通勤"], items: ["polo", "jeans", "trainer"],
    detail: "黑色翻领和靛蓝牛仔收住上身，用一双白色低帮鞋把深色裤脚衬出来。" },
  { title: "休闲黑调", image: "terrace", scenes: ["高温", "居家"], items: ["polo", "shorts", "runner"],
    detail: "黑色针织和炭灰短裤用质地拉开层次。银色鞋面是这套里唯一的亮点。" },
  { title: "晴日通勤", image: "promenade", scenes: ["通勤", "约会"], items: ["shirt", "trousers", "runner", "tote"],
    detail: "开领衬衫自然放下，长裤从腰到鞋面留一条干净直线。黑色托特包压住浅蓝的轻盈感。" },
];

export const lookImage = (index) => "/assets/optimized/look-" + looks[index].image + ".webp";

export const essentials = {
  通勤: ["shirt", "trousers", "runner", "tee", "tote"],
  高温: ["shirt", "shorts", "runner", "tee", "cap"],
  约会: ["polo", "jeans", "trainer", "shirt"],
  长走: ["runner", "tee", "trousers", "cap", "overshirt"],
  居家: ["tee", "shorts"],
};

export const shoes = [
  ["ASICS GEL-1130", "灰银网面，适合搭深灰长裤。试走时注意前掌宽度。"],
  ["New Balance 2002R", "层次更厚实，试试配直筒裤，检查裤脚有没有堆积。"],
  ["ASICS GEL-NYC", "轮廓更有存在感，白灰配色适合素色上衣。"],
  ["New Balance 1906R", "鞋面线条较多，其他单品尽量减少装饰。"],
];

export const pitfalls = [
  ["强烈撞色与大标识", "全身保留一个视觉重点。鞋面已经复杂时，上衣尽量用素色。"],
  ["厚重面料与堆积裤脚", "先穿常用鞋试裤长，再坐下检查腰臀余量。高温天优先轻薄款。"],
  ["只为折扣买相似款", "找出两件已有搭档，再和衣橱里最相近的一件比较。没有新场景就先放回去。"],
  ["只看鞋型不看脚感", "穿日常袜子走一段路，前掌挤压、后跟滑动或明显磨脚就换一双。"],
];
