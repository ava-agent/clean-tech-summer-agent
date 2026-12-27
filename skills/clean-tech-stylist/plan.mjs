import { readFile, stat } from "node:fs/promises";
import { looks } from "../../catalog.js";
import { backupLimit, initial, parseBackup } from "../../wardrobe.js";
import { explainFit, intentLabels, interpret, recommend, styleBase } from "../../stylist.js";

async function main(args) {
  const supplied = args[0] === "--backup";
  let state = initial();
  if (supplied) {
    const file = args[1];
    if (!file || !file.endsWith(".json") || /^(?:\\\\|\/\/|[a-z]+:\/\/)/i.test(file)) {
      throw new Error("仅支持用户指定的本机 JSON 备份。");
    }
    let contents;
    try {
      const info = await stat(file);
      if (info.isFile() && info.size <= backupLimit) contents = await readFile(file, "utf8");
    } catch {
      throw new Error("无法读取指定备份。");
    }
    state = parseBackup(contents);
    if (!state) throw new Error("备份无效或超出容量限制，未使用任何记录。");
    args = args.slice(2);
  }
  if (!args.length || args.length > 10 || args.some((q) => q.startsWith("--") || q.length > 120)) {
    throw new Error("请输入 1 至 10 条穿搭条件，每条不超过 120 字。");
  }
  let intent = styleBase(state.scene);
  for (const query of args) {
    const next = interpret(query, intent);
    if (next.error) throw new Error(next.error);
    intent = next.intent;
  }
  const { picks, reason } = recommend(state, intent);
  return {
    source: supplied ? "local-backup" : "example-catalog",
    conditions: intentLabels(intent),
    reason,
    options: picks.map((fit) => ({
      style: looks[fit.index].title,
      why: explainFit(fit, intent.scene),
      items: fit.rows.filter((row) => row.item).map(({ item, status }) => ({
        name: item.name, status, priceDue: status === "owned" ? 0 : item.price,
      })),
      toPay: fit.cost, pending: fit.pending, additional: fit.extra, remaining: fit.remaining,
    })),
  };
}
try {
  console.log(JSON.stringify(await main(process.argv.slice(2)), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
