import { categories, preferences, scenes } from "./catalog.js";

const colors = {
  浅蓝: /浅蓝|天蓝|sky blue|light blue/i, 靛蓝: /靛蓝|深蓝|藏青|navy|indigo/i,
  蓝色: /蓝|blue/i, 灰银: /银|silver/i, 深灰: /炭灰|深灰|碳灰|charcoal/i,
  灰色: /灰|gr[ae]y/i, 黑色: /黑|black/i, 白色: /白|white/i, 绿色: /绿|green/i,
  红色: /红|red/i, 米色: /米色|米黄|beige/i, 棕色: /棕|咖啡色|brown/i,
};
export const types = {
  shirt: "衬衫", runner: "运动跑鞋", polo: "Polo 衫", shorts: "短裤", tee: "T 恤", trousers: "长裤",
  jeans: "牛仔裤", tote: "包袋", trainer: "休闲鞋", cap: "帽子", overshirt: "工装衬衫",
};
const selectedStyles = {
  shirt: "亚麻开领短袖衬衫", runner: "网面复古跑鞋", polo: "针织 Polo 衫",
  shorts: "百慕大短裤", tee: "纯棉 T 恤", trousers: "直筒西裤",
  jeans: "直筒牛仔裤", tote: "通勤托特包", trainer: "低帮板鞋",
  cap: "棒球帽", overshirt: "短袖工装衬衫",
};
const allowedTypes = new Set([...categories, ...Object.values(types), ...Object.values(selectedStyles)]);

// This small enum-only payload is also the complete allowlist on the server.
export function adviceRequest(result) {
  const { item, product, preference, scene } = result;
  return {
    type: selectedStyles[product.exact] || types[product.key] || item.category,
    color: Object.keys(colors).find((key) => colors[key].test(item.name)) || "未指定",
    scene, preference,
  };
}

export function validRequest(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === 4 &&
    allowedTypes.has(value.type) &&
    [...Object.keys(colors), "未指定"].includes(value.color) &&
    scenes.includes(value.scene) && preferences.includes(value.preference);
}

export function parseAdvice(value) {
  const output = {};
  for (const field of ["outfit", "tip"]) {
    const text = value?.[field];
    if (typeof text !== "string" || text.trim().length < (field === "tip" ? 12 : 18) || text.length > 128 ||
      !/\p{Script=Han}{2}/u.test(text) || /[<>#@¥￥$]|\p{Cc}|https?:|www\.|下单|建议买|入手|购买|预算|价格|折扣|[0-9]\s*元/iu.test(text)) return null;
    output[field] = text.trim();
  }
  if (value?.tipSource === "guide") output.tipSource = "guide";
  return output;
}

const fitting = [
  [/鞋/, "只写穿常用袜子试走、检查前掌或后跟。",
    /脚|鞋|后跟|前掌|足|趾/, /腰|袖|领|臀|肩/,
    "穿常用袜子试走几步，脚趾不顶鞋头、后跟不滑动。"],
  [/裤|下装/, "只写坐下后检查腰头或大腿余量。",
    /裤|腰|臀|腿|膝|裆/, /袖|领|肩|脚趾|鞋跟|后跟/,
    "坐下再起身，确认腰头不勒，大腿处没有明显拉扯。"],
  [/包/, "只写试背后检查提手或肩带。",
    /提手|包|试背|肩带/, /脚趾|领口|腰臀|后跟/,
    "装入日常物件试背，确认提手长度合适，肩带不滑落。"],
  [/帽/, "只写戴帽后检查帽深或松紧。",
    /帽|戴|额|后扣/, /脚趾|袖|腰臀|后跟/,
    "戴好后轻轻转头，确认帽檐不挡视线，后扣不勒。"],
  [/配饰/, "只写佩戴时检查稳定性和活动余量。",
    /佩戴|试戴|松紧|配饰|转动/, /脚趾|腰臀|后跟/,
    "试戴后活动几次，检查边缘是否摩擦、固定位置是否滑动。"],
  [/.*/, "只写抬手或向前伸手时检查上衣肩背、下摆或袖口。",
    /手臂|肩|袖|领|下摆|腋|胸|衣摆|肩背/, /腰臀|腰头|裤|鞋|脚趾|后跟|前掌|大腿/,
    "双手向前平举，肩背不紧绷，下摆不会明显上窜。"],
];
const fittingFor = (type) => fitting.find(([pattern]) => pattern.test(type));
export const fittingPrompt = (type) => fittingFor(type)[1];

const colorGroups = {
  蓝: "蓝靛", 靛: "蓝靛", 灰: "灰银", 银: "灰银", 绿: "绿", 红: "红", 白: "白", 黑: "黑",
  米: "米棕卡其驼", 棕: "米棕卡其驼",
};

function colorWording(text, color) {
  const group = colorGroups[color?.match(/[蓝靛灰银绿红白黑米棕]/)?.[0]];
  if (!group || !text.startsWith(color.replace(/色$/, ""))) return text;
  // Remove only an unsupported adjective before an explicit color, not the outfit.
  return text.replace(/同色系(?:的)?(?=(?:浅|深|藏|暗|炭|淡|亮|墨|军|橄榄)?(卡其|蓝|靛|绿|红|灰|银|白|黑|米|棕|驼|黄|紫|橙))/g,
    (term, next) => group.includes(next) ? term : "");
}

export function focusAdvice(value, type, color) {
  const advice = parseAdvice(value);
  if (!advice) return null;
  advice.outfit = colorWording(advice.outfit, color);
  if (advice.outfit.length < 18) return null;
  // The selected summer templates have known cuts. Reuse the same check every time
  // instead of inferring cuff length, fabric behavior or fitting from the model.
  const fixed = {
    [selectedStyles.shirt]: "双臂向前平举，肩背不紧绷，短袖袖口不勒上臂。",
    [selectedStyles.overshirt]: "套上常穿的内搭再抬手，确认肩背和袖口仍有余量。",
    [selectedStyles.tee]: "抬手再放下，确认圆领能回弹、下摆不会明显上窜。",
    [selectedStyles.polo]: "抬手后放松双肩，确认领口平整、下摆回到腰线下方。",
    [selectedStyles.shorts]: "坐下再起身，检查短裤裤脚和大腿之间还有活动余量。",
  };
  if (Object.hasOwn(fixed, type)) return { outfit: advice.outfit, tip: fixed[type], tipSource: "guide" };
  const [, , aligned, mismatch, local] = fittingFor(type);
  if (aligned.test(advice.tip) && !mismatch.test(advice.tip)) return { outfit: advice.outfit, tip: advice.tip };
  return { outfit: advice.outfit, tip: local, tipSource: "guide" };
}
