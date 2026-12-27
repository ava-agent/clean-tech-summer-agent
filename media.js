import { catalog, looks, lookImage } from "./catalog.js";
import { parseProduct } from "./decision-core.js";
import { photoLimit, validPhoto } from "./wardrobe.js";

async function image(source) {
  const img = new Image();
  img.src = source;
  await img.decode();
  return img;
}

// Redraw instead of storing the original bytes or EXIF. No file leaves the page.
export async function localPhoto(file) {
  // Some WebKit file pickers omit MIME. Use the actual signature, never the extension.
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...header);
  const mime = signature.startsWith("\xff\xd8\xff") ? "image/jpeg" :
    signature.startsWith("\x89PNG\r\n\x1a\n") ? "image/png" :
    signature.startsWith("RIFF") && signature.slice(8) === "WEBP" ? "image/webp" : "";
  if (!mime || file.size > 10_000_000) {
    throw new Error("请选择 10 MB 以内的 JPG、PNG 或 WebP 图片");
  }
  const src = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file.slice(0, file.size, mime));
  });
  const img = await image(src).catch(() => null);
  if (!img || img.width * img.height > 36_000_000) throw new Error("照片损坏或尺寸过大，请换一张");
  const canvas = document.createElement("canvas");
  for (const size of [512, 384, 272]) {
    const scale = Math.min(1, size / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f2f4f8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", size === 512 ? .82 : .72);
    if (photo.length <= photoLimit && validPhoto(photo)) return photo;
  }
  throw new Error("照片无法压缩，请换一张");
}

const grid = ["polo", "shorts", "tee", "trousers", "jeans", "tote", "trainer", "cap", "overshirt"];
async function drawProduct(ctx, item, x, y, size) {
  const key = parseProduct(item.name).key;
  ctx.fillStyle = "#f1f3f6";
  ctx.fillRect(x, y, size, size);
  const file = key === "shirt" ? "linen-shirt.webp" : key === "runner" ? "silver-running-shoe-820.jpg" : "capsule.webp";
  if (!item.photo && !key) {
    ctx.fillStyle = "#535d67";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(item.category, x + 35, y + size / 2 + 8);
    return;
  }
  const img = await image(item.photo || "/assets/optimized/" + file);
  const pos = grid.indexOf(key);
  if (!item.photo && pos >= 0) {
    const w = img.width / 3, h = img.height / 3;
    ctx.drawImage(img, w * (pos % 3), h * Math.floor(pos / 3), w, h, x, y, size, size);
  } else {
    const scale = size / Math.max(img.width, img.height);
    const w = img.width * scale, h = img.height * scale;
    ctx.drawImage(img, x + (size - w) / 2, y + (size - h) / 2, w, h);
  }
}

function label(ctx, text, x, y, width) {
  let clipped = text;
  while (ctx.measureText(clipped).width > width && clipped.length > 1) clipped = clipped.slice(0, -1);
  ctx.fillText(clipped + (clipped === text ? "" : "…"), x, y);
}

// A device-local 5:4 outfit board, without purchase history, prices or tracking links.
export async function poster(fit) {
  const canvas = document.createElement("canvas");
  canvas.width = 1400; canvas.height = 1120;
  const ctx = canvas.getContext("2d");
  const look = looks[fit.index];
  const rows = fit.rows.filter((row) => row.item);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const img = await image(lookImage(fit.index));
  ctx.drawImage(img, 56, 144, 704, 880);
  ctx.fillStyle = "#1b2028";
  ctx.font = "800 44px Manrope, sans-serif";
  ctx.fillText("Clean Tech Summer", 56, 92);
  ctx.font = "bold 46px sans-serif";
  ctx.fillText(look.title, 824, 193);
  ctx.fillStyle = "#2456dc";
  ctx.font = "700 24px Manrope, sans-serif";
  ctx.fillText("LOOK 0" + (fit.index + 1) + "   /   " + look.scenes.join(" · "), 824, 245);
  ctx.fillText("衣橱 Agent", 1195, 88);
  const step = Math.min(184, 750 / rows.length);
  ctx.strokeStyle = "#e2e5ea";
  for (const [i, row] of rows.entries()) {
    const y = 275 + step * i;
    ctx.beginPath(); ctx.moveTo(824, y); ctx.lineTo(1344, y); ctx.stroke();
    await drawProduct(ctx, row.item, 824, y + (step - 120) / 2, 120);
    ctx.fillStyle = "#566274";
    ctx.font = "500 21px sans-serif";
    ctx.fillText(row.item.category + (row.item.photo ? " · 我的照片" : row.item.name === catalog[row.key].name ? "" : " · 同类参考"), 972, y + step / 2 - 11);
    ctx.fillStyle = "#191d23";
    ctx.font = "bold 29px sans-serif";
    label(ctx, row.item.name, 972, y + step / 2 + 32, 338);
  }
  ctx.fillStyle = "#596474";
  ctx.font = "600 21px Manrope, sans-serif";
  ctx.fillText("上身图为造型参考", 56, 1075);
  ctx.fillText("style.rxcloud.group", 1135, 1075);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("无法导出")), "image/png"));
}
