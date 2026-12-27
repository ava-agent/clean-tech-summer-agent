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
  return output;
}
