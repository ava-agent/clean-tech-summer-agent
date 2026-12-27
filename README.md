# 衣橱 Agent · Clean Tech Summer

[今天怎么穿](https://style.rxcloud.group/#today) · [单品决策](https://style.rxcloud.group/) · [试搭间](https://style.rxcloud.group/#look-08) · [搭配图鉴](https://style.rxcloud.group/#looks) · [选购指南](https://style.rxcloud.group/#guide) · [产品规则](docs/PRODUCT-VALUE.md) · [参考资料与素材](docs/RESEARCH.md)

一个中文夏季男装选搭与购物决策工具。围绕一件衣服试不同穿法，从已有衣物出发找缺项，确认费用后再做购物计划。内置 11 个参考单品、8 套全身造型、5 个场景和 4 款跑鞋参考。站内为示例价格，不读取商家库存或实时成交价。

## 今天怎么穿

在 [我的衣橱](https://style.rxcloud.group/#closet) 录入常穿的衣物，或勾选批量录入。没有价格也可以搭配。照片只用作本机展示，支持 JPG、PNG、WebP。预设模板和照片都是版型示意，不是生成的本人试穿。

1. 输入“通勤穿衬衫，不要短裤，新增不超过 1500 元”，追问“换成小白鞋”。本机规则识别常见场合、品类、配色、排除项及新增上限，每次展示识别到的条件和至多三套方案。它不是通用聊天机器人，不确定时请核对条件。没有可行组合会给出缺项或金额差距。
2. 在试搭间切换“只用衣橱”，换掉搭档或移除可选包帽。对比时注意“清单待付”和“新增”不同：前者已经预留了预算。已保存的清单价与当前试算价不一致时，需在决策台确认更新后才改变整套费用。
3. 保存自选组合或下载 1400 × 1120 PNG。上身参考图不随换款重绘，以单品列表为准。导出图包含所选衣物照片和名称，不显示预算。衣橱已齐后“今天穿这套”一次记录所有单品，支持撤销。

## 一次完整决策

1. 在决策台选择浅蓝衬衫示例，试算 299 元、预计穿 30 次，得到 9.97 元/次。初始预算 2,400 元，加入后可用 2,101 元。
2. 录入已有衣物，或按场景补齐清单。已有相似款先提示复用，清单中的同类候选可以比较价格、单次成本、替换和同时保留的差额。
3. 购物清单按顺序表示优先级。确认已买时录入实付金额，单品从待买转入衣橱。衣橱按实穿次数另算成本。撤销购买会将实付价带回清单并移除对应的实穿记录。
4. 选择“AI 搭配建议”先看本地搭档、试穿和替代，再决定是否生成在线搭配。在线建议不修改预算和购买结论。
5. 保存历史、回看重评、给出本地反馈，或导出文本和本机 JSON。通过“数据与隐私”导入本应用导出的 JSON，预览后确认覆盖。旧版 v2/v3/v4 的有效记录会迁入 v5，支持导入 v4 和 v5 备份。

## 仓库 Skill

[clean-tech-stylist](skills/clean-tech-stylist/SKILL.md) 复用网页选搭引擎，不需要 API Key 或额外依赖。保留本仓库目录结构，从仓库根目录执行。默认空衣橱，仅通过 `--backup` 显式读取指定本机备份，不修改原文件或网页。

```powershell
node skills/clean-tech-stylist/plan.mjs "通勤穿衬衫，不要短裤，新增不超过 1500 元" "换成小白鞋"
node skills/clean-tech-stylist/plan.mjs --backup "path/to/summer-wardrobe.json" "只用衣橱，约会穿黑色 Polo"
```

## 本地开发

需要 Node.js 22.14+ 和 npm。仓库只含静态 ES 模块，构建时从锁定的依赖生成本地 Lucide 图标与 Manrope 字体。Windows PowerShell 如遇脚本策略限制，可使用 `npm.cmd` 和 `npx.cmd`。

```powershell
npm ci
npm test
npm run test:browser
npm run serve
```

- `npm run serve` 仅提供 `dist/`，地址为 [127.0.0.1:4173](http://127.0.0.1:4173/)。本地服务没有 AI 绑定，在线请求返回 503，搭配仍可用。
- `npm run dev` 使用固定版本的 Wrangler 模拟 Pages Functions。仅在计划使用云端资源时登录和启用相关绑定。
- `npm run check` 构建并检查语法、资源引用、路由、安全响应头、单文件小于 1 MB 和总输出小于 2 MB。
- `npm test` 包含上述检查、Node 单元与接口测试，以及临时端口的 HTTP 响应和文件摘要校验。无需云账号或模型密钥。
- `npm run test:browser` 使用 Playwright，默认优先使用已安装的 Chromium，没有时使用 Chrome。无浏览器的环境先执行 `npx playwright install chromium`。截图保存在 `output/playwright/`。AI 成功、拒绝、限流与过期响应使用模拟数据，不消耗推理额度。
- Chromium 在 390 和 1440 像素下模拟入口脚本延后 400 毫秒到达，检查首屏布局偏移之和低于 0.05、解码资源少于 950,000 字节，且无模型和视频请求。此为合成测试，不代表真实用户分布。
- 可用 `npx playwright install webkit firefox` 安装其他内核，再设置 `$env:BROWSER = 'webkit'` 或 `'firefox'` 执行浏览器测试。WebKit 模式不注入截图样式，以便独立核对 CSP。测试后清除该环境变量。

## 发布和验证

阿里云云解析 DNS 管理 `style.rxcloud.group`，CNAME 指向 `clean-tech-summer-agent.pages.dev`。静态站点、TLS 与同源函数运行在 Cloudflare Pages。GitHub 存储源码，当前项目使用 Wrangler 直接上传，不默认从推送自动发布。

1. 执行本地测试。使用 `npx --yes wrangler@4.110.0 whoami` 确认已认证且有目标项目权限。必要时仅在本机环境设置 `CLOUDFLARE_ACCOUNT_ID` 与 `CLOUDFLARE_API_TOKEN`。不需要独立的模型 API Key。
2. 从干净提交构建并先发预览。将 `VERIFY_URL` 设置为命令返回的 HTTPS 预览源站，不要附加路径。

```powershell
npm run build
npx --yes wrangler@4.110.0 pages deploy dist --project-name clean-tech-summer-agent --branch preview-wardrobe
$env:VERIFY_URL = 'https://preview-wardrobe.clean-tech-summer-agent.pages.dev'
npm run verify:production
npm run test:browser
npm run test:agent:live
```

3. 确认当前提交与已验收的构建一致，且生产分支为 `main`。正式发布时清除预览环境变量。

```powershell
Remove-Item Env:VERIFY_URL -ErrorAction SilentlyContinue
npm run deploy:cloudflare
npm run verify:production
$env:VERIFY_URL = 'https://style.rxcloud.group'
npm run test:browser
npm run test:agent:live
Remove-Item Env:VERIFY_URL
```

`verify:production` 默认请求正式站，验证静态文件 SHA-256、响应头、404、绑定和拒绝错误请求，不触发推理。`test:agent:live` 用固定四字段示例请求一次真实模型，可能消耗额度。GET `/api/agent` 返回 `configured` 只表示已绑定，不保证上游可用。

**回滚**：在 [Pages 部署列表](https://dash.cloudflare.com/) 选择同项目已验证的生产部署并执行 [Rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/)。再从对应提交的干净检出重新验收。旧版使用不同的模型接口，禁止恢复不适合公开 API 的个人订阅；必要时去掉 AI 绑定，单独发布本地判断版。回滚发布不会回滚用户的浏览器存储。

## 成本和隐私

- [Pages 计费](https://developers.cloudflare.com/pages/functions/pricing/)区分静态请求和函数请求。`_routes.json` 只让 `/api/agent` 调用函数。Workers Free 的每日 100,000 次请求由账户内相关项目共享。
- [Workers AI 计费](https://developers.cloudflare.com/workers-ai/platform/pricing/)提供账户每日 10,000 Neurons 免费分配，并非 10,000 次调用。若账户已有付费方案，超出可能产生费用。未配置自动升级、外部数据库或付费网关。上线前应在相应账户复核剩余额度。
- 服务端按受控的四个枚举值生成建议，不代理 URL、不收任意提示词、不上传衣橱、预算或清单。JSON 请求上限 1 KiB，模型输出上限 220 tokens，15 秒超时。单个边缘实例每来源 IP 每 5 分钟最多 6 次有效请求。同实例、同绑定的合格建议最多缓存 128 组、5 分钟。HTTP 响应 `no-store`。实例级保护不是全局消费硬上限，同源检查也不是身份认证。
- 浏览器本地存储并非加密保险箱，清理站点数据会删除记录。商品描述不要包含个人信息。导出的 JSON 包含单品照片、预算和私人记录，请勿提交到仓库或公开分享。照片从本机读取后重绘为 JPEG，不把源文件或 EXIF 写入备份。单张输入 10 MB/3600 万像素以内，JPEG 数据 URL 最多 72,000 字符，合计最多 240 万字符；备份最多 4.5 MB，实际可用量以浏览器限制为准。

## 文件定位

| 路径 | 责任 |
| --- | --- |
| `catalog.js` | 款式、场景、图鉴、跑鞋与避坑内容 |
| `decision-core.js` | 解析、匹配、成本、预算、比较和搭配 |
| `wardrobe.js` | 状态清洗、旧版迁移、购物与历史 |
| `outfits.js`、`stylist.js` | 围绕主单品搭配、中文追问、预算筛选、穿着 |
| `studio.js`、`media.js` | 试搭间、选搭视图、照片压缩与本机图卡 |
| `index.html`、`styles.css`、`views.js`、`script.js` | 响应式页面、渲染和交互 |
| `advice.js`、`functions/api/agent.js` | 前后端共用枚举、在线模型与输出校验 |
| `scripts/` | 构建、静态服务器、本地与线上验收 |
| `design/agent-plan-flow.mmd` | 当前决策流程图源文件 |
| `assets/optimized/` | 运行素材，按构建白名单发布 |
