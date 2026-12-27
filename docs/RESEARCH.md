# 参考与验证记录

调研日期：2026-12-27 UTC。文档中的免费额度和模型名是本轮核对时的公开信息，不代表具体账户当前余额。批量发布前复核官方页面。

## 产品参考

| 参考 | 采用的做法 | 本项目的取舍 |
| --- | --- | --- |
| [Stylebook](https://stylebookapp.com/landing/simple-us.html) 与 [预算选购](https://www.stylebookapp.com/stories/budget_shopping_tips.html) | 用现有衣橱识别重复购买，关注每次穿着的成本 | 区分购买前的估计与购买后的实穿记录 |
| [Whering 的已有衣物与愿望清单](https://whering.co.uk/faq/w-pick-outfits?language=en-GB) 和 [单次穿着成本](https://whering.co.uk/faq/cost-per-wear) | 搭配时明确单品来源 | 本地搭档分为衣橱已有、已在清单、搭配参考。按场景补齐时不重复添加 |
| [Libre Closet](https://github.com/Lazztech/Libre-Closet) | 按品类组织衣物与搭配 | 轻量本机方案，没有数据库、登录或图片上传依赖 |

同工作区项目中参考了 TripMap 的线上 Playwright 验收思路，以及个人站点 Worker 的原生 AI 绑定方式。没有复制其账户配置或私有内容。

## v0.4 的项目和 Skill 调研

下面只借鉴交互和决策流程，没有将外部 Skill、提示词或第三方代码安装进项目。可复用的[本地选搭 Skill](../skills/clean-tech-stylist/SKILL.md) 直接使用站内选搭引擎。

| 公开参考 | 观察与落地 |
| --- | --- |
| [Stylebook 10×10](https://www.stylebookapp.com/stories/plan_10_by_10.html) 及 [功能列表](https://www.stylebookapp.com/features.html) | 从少量基础款重组不同穿法，记录实际穿着。试搭间围绕一件换搭档，衣橱可整套记穿着和撤销。 |
| [Unfold](https://github.com/athelia/unfold-wardrobe-manager) | 从已有衣物和场合出发做推荐。本版以显式天气/场景词为输入，不读取定位、日历或外部天气。 |
| [tandpfun/wardrobe 的 generate-outfits](https://github.com/tandpfun/wardrobe/blob/main/.agents/skills/generate-outfits/SKILL.md) | 从衣橱组装成套、有穿法图。将上身示意与实际选中的单品清单并列，区分参考图和替代款。 |
| [outfit-stylist](https://github.com/kingqiu/outfit-stylist-skill/blob/main/outfit-stylist/SKILL.md) | 识别场景、偏好和已有单品，输出短建议、一衣多穿。中文日常追问在浏览器内处理，显示识别条件和未满足原因。 |
| [outfit-lookbook](https://github.com/uniquezq/outfit-lookbook/blob/main/SKILL.md) | 衣橱优先、可分享的单品拼图。本机合成 1400 × 1120 PNG，带实际选择的单品图和名称，不含预算和购买记录。 |
| [wardrobe-stylist](https://github.com/freyasusu/wardrobe-stylist/blob/main/SKILL.md) | 遇到缺失或不确定信息先确认。模糊金额不猜测，缺少的衣物不算拥有，照片不做价格或尺码推断。 |

可复验示例：空衣橱输入“高温，不要短裤，新增不超过 500 元”，参考组合最低 787 元，提示差额 287 元。用批量录入选中已有西裤和跑鞋，同样限制下即可选上装。再录入白 T 并指定“只用衣橱”，结果不含待买或采购项。价格来自示例目录，不是线上报价。

## 部署与成本选择

- 沿用阿里云云解析 DNS 的 CNAME，静态站与同源函数使用已有 Pages 项目。无额外服务器和数据库。所有站内 JS、样式、字体、图标和图像本地交付。
- [Pages 调用路由](https://developers.cloudflare.com/pages/functions/routing/) 与 [计费说明](https://developers.cloudflare.com/pages/functions/pricing/)：只让 `/api/agent` 触发函数，其他静态请求不消耗 Functions 次数。免费请求额度按账户共享。
- [Pages 原生绑定](https://developers.cloudflare.com/pages/functions/bindings/)及 [Wrangler 配置](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)：使用 `env.AI.run`。不把密钥写入浏览器或仓库。GET 仅检查绑定，直接检查正式站时不发送用户描述。
- [方舟 Agent Plan 个人版说明](https://docs.volcengine.com/docs/ark/agent-plan-personal-plan-overview?lang=en)对文本和向量模型的 API 用途有限制，本版移除了旧的个人订阅接入路径。不要将个人订阅凭据用作公共 API。
- [Workers AI 额度](https://developers.cloudflare.com/workers-ai/platform/pricing/)：每天 10,000 Neurons 的共享免费分配，实际消耗取决于模型和 token。已有付费方案超出分配后可能产生费用。没有为这个站点开通付费服务，也没有把突发请求保护当作硬性预算上限。

## 小样本模型比较

公开预览使用虚构单品和固定枚举。第一轮 [Llama 3.3 70B fast](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/) 配合 [JSON 模式](https://developers.cloudflare.com/workers-ai/features/json-mode/) 的衬衫提示过短，且出现与上衣无关的试穿提醒。第二轮使用 [GLM-4.7-Flash](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/) 并改进输出要求，返回了试穿动作与可观察标准。期间一次长裤推理超时，验证了保留本地建议的必要性。

最终选择后者，按文档当日标价，每百万输入/输出 token 分别为 0.0605/0.40 美元，低于第一轮模型的 0.293/2.253 美元。保留 15 秒服务器等待上限与 220 token 生成上限。实际费用以平台结算为准。少量例子只能用于工程选型，不用于推断准确率或可用性。

## 视觉资产

本轮用内置图像生成工具生成两幅原创商品示意，仅作 WebP 格式转换。前端通过 CSS 选择九宫格中的对应位置；不是商品实拍或相应店铺的 SKU 图。下方为原始提示。

### [浅蓝衬衫](../assets/optimized/linen-shirt.webp)

```text
Use case: product-mockup. A premium photorealistic ecommerce still life for a menswear wardrobe app, vertical portrait 4:5. Exactly one garment: a light powder SKY BLUE linen and cotton camp collar shirt for summer, open notched Cuban collar, short straight sleeves, breezy slightly boxy relaxed cut, hem straight and un-tucked, pale white mother-of-pearl buttons, one clean pocket on viewer right, realistic stitch lines and textured airy cloth. Front view, on a perfectly invisible ghost mannequin, both sleeves extending naturally, centered and totally visible from collar to hem, subtle natural soft folds and wrinkles, no hanger or mannequin visible. The shirt is the sole object, perfectly symmetrical upright, occupying 86% of image width and about 70% of image height, generous clean empty space above and below. Quiet minimal high-end Japanese catalog photography, seamless very light cool gray matte studio background with soft diffused daylight from the top left, natural subtle soft contact shadow toward lower right. The blue shirt should be fresh, clean, vibrant yet pastel and highly distinct from the light gray background. No props, no model, no labels, no text, no logos, no borders or UI.
```

### [单品九宫格](../assets/optimized/capsule.webp)

```text
Use case: product-mockup. Generate a SINGLE square 3 by 3 menswear catalogue sprite sheet, nine equal square cells, each a product photograph with the same cool pale gray seamless studio backdrop. Precise grid 3 equal columns and 3 equal rows, no gutters, no grid lines, NO text. All nine items isolated from each other, evenly spaced with empty space all around, one item per cell. High-end Japanese department store clothing catalogue. Each piece front view floating in natural shape on an invisible mannequin, subtle shadow to bottom right, soft daylight, very crisp fine fabric textures. All items occupy 78% of their own square tile. Every product MUST fit its own square without overlap, full hems in shot. Top row, left to right: a short sleeve plain black knitted polo shirt with collar, charcoal gray tailored Bermuda shorts, white cotton crewneck tee. Middle row left to right: full length draping charcoal gray straight suit trousers, deep indigo dark blue straight blue jeans, black structured short-handled tote bag. Bottom row left to right: a white leather low-top trainer side view, black running cap from 3/4 angle, dark green short sleeve utility overshirt with pocket. Realistic unbranded garments. No people, captions, tags, hangers, logos, numbers, drawings, grids or borders.
```

v0.4 新增八张独立竖版造型图，详见[图鉴和最终提示词](LOOKBOOK.md)。沿用仓库中的灰银跑鞋、分品类图、短片与海报。旧版拼图等历史素材留在源码目录，不在新页面发布。短片是无声音轨的 1280×720 H.264，时长约 6.04 秒。
