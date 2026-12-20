# IPGo — IP 纯净度检测站（开源免费）

## Google AdSense 接入教程（v0.9.40）

前提：站点已绑定**你自己的域名**（`workers.dev` 子域名不能申请），并已部署本版。先打开 `https://你的域名/privacy` 和 `https://你的域名/about`，确认隐私政策页与关于页都能正常打开；首页导航、页脚和 `sitemap.xml` 已内链这两页，`robots.txt` 已允许 AdSense 爬虫 `Mediapartners-Google` 与 `Google-Display-Ads-Bot`。

1. 登录 [Google AdSense](https://www.google.com/adsense/) → 左侧「网站」→「添加网站」，填你的域名并保存。
2. 验证方式选 **Ads.txt 代码段**。页面会给出一整行，形如 `google.com, pub-xxxxxxxxxxxxxxxx, DIRECT, f08c47fec0942fa0`。
3. 打开 Cloudflare 控制台 → 你的 Worker → 设置 → 变量和密钥 → 添加变量，环境选**生产**：
   - 变量名：`ADSENSE_PUBLISHER_ID`
   - 值：**只填发布商 ID 本身**，即 `pub-xxxxxxxxxxxxxxxx`（填 `ca-pub-xxxxxxxxxxxxxxxx` 也可以）。⚠️ 不要把第 2 步那一整行粘进来，只取中间 `pub-` 开头那一串。
4. 点「添加变量并部署」。部署后打开 `https://你的域名/ads.txt`，应看到完整一行 `google.com, pub-..., DIRECT, f08c47fec0942fa0`；首页 `<head>` 也会自动带上 `google-adsense-account` 验证 meta。
5. 回到 AdSense，勾选「我已发布 ads.txt 文件」→ 点「验证」。验证通过后点「申请审核」。
6. 审核通常几天，慢时可达 2–4 周，期间保持站点可正常访问，不要改域名。
7. 审核通过（状态「准备就绪」）后，再在 AdSense 创建广告单元或开启自动广告，并把广告代码接到页面——这是下一步，本版只做申请前准备，还不展示广告。

注意：

- 发布商 ID 不要写进代码或提交到公开仓库，只填在 Cloudflare 变量里。未配置 `ADSENSE_PUBLISHER_ID` 时 `/ads.txt` 返回 404，首页不输出任何 AdSense 代码，不会生成假 ID。
- 可选变量 `ADSENSE_VERIFICATION_TOKEN`：仅当 Google 另行给出站点验证 token 时才填；没有就不要填。
- 千万不要点击自己网站上的广告，会被判无效流量，严重时封号。


开源免费，欢迎二创，允许商业使用；要求保留署名和来源（见下方 License）。

单文件 Cloudflare Worker：IP 位置多源核对（12 家定位源多数决）、网站测速、IP 纯净度/风险评分、原生/广播与住宅/机房判定、25 家 DNS 黑名单、WebRTC 泄漏、双出口（国内直连 + 国外代理 + IPv6）检测、推广位后台。

**优先级：IP 位置第一，测速第二，分数次要。** 当前版本 v0.9.40（AdSense 申请前准备：独立隐私/关于页、ads.txt 与验证 meta 配置化；含顶栏自适应与 C 款图标）：位置中文显示（国家 Intl.DisplayNames zh-CN + 省市常用词典，未收录保留英文）；主出口为服务器直连 IP（cf-connecting-ip，与竞品同口径；连接是 IPv6 时主卡 IPv6 优先），浏览器回显只作分流对照、永不覆盖主卡；快+准——Cloudflare 连接定位秒出先渲染（标注 12 源核对中）、12 源投票完整报告随后校正，25 家黑名单全并行、慢源超时早放弃；问候（网络小结）卡为深蓝渐变底（参考出口卡）叠当前地区 OpenStreetMap 地图纹理，白字两主题可读、右下角署名，鸡汤/问候句同行跟在问候语后——48 句原创鸡汤按 6 时段分组、每次刷新随机一句，节日当天（公历+农历+清明/冬至+母亲节/父亲节等）节日问候优先；ASN 名单自动更新——住宅/移动/机房 ASN 与关键词抽到仓库 [`asn-lists.json`](asn-lists.json)，Worker 每日从 GitHub raw 拉取、KV/内存缓存 24 小时，失败回退内嵌名单；更新名单只改 JSON 推仓库，已部署站次日自动生效。住宅/移动 ASN 数据库覆盖各国主要接入运营商（BIGLOBE/NTT/SoftBank/KDDI/中国电信联通移动/Comcast 等），不逐 IP 手加。 所有结果为真实检测，未能检测如实标注，不编数字。

## 一键部署（Cloudflare）

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/KJGX66F/IPGo)

点按钮 → 登录 Cloudflare → 按提示创建 Worker（名字自己随便敲一串随机字符，别照抄示例）→ 部署完成打开 workers.dev 地址即可用。

## 手动部署（推荐，小白不出错）

1. 打开 [Cloudflare 控制台](https://dash.cloudflare.com/) → Workers 和 Pages → 创建 → Worker，名字自己随便敲一串随机字符（别照抄任何示例名）。
2. 点「编辑代码」，删掉默认代码，把本仓库 [`worker.js`](worker.js) 全选复制粘贴进去，点部署。
3. 打开分配的 workers.dev 地址，看到检测页即成功。
4. （可选）绑自定义域名：Worker → 设置 → 触发器 → 自定义域。
5. 更新版本：把新版 `worker.js` 整段粘贴覆盖，重新部署。

## 可选配置（不配也能跑）

在 Worker → 设置 → 变量和密钥 里添加（密钥自己注册，不要发给任何人）：

| 变量 | 用途 | 注册 |
|---|---|---|
| `PROXYCHECK_KEY` | 代理/VPN/机房/风险主源（免费 1000 次/天） | https://proxycheck.io |
| `IPINFO_TOKEN` | ASN 名称投票 | https://ipinfo.io |
| `IPQS_KEY` / `IPDATA_KEY` / `IPGEOLOCATION_KEY` / `ABSTRACT_KEY` / `IP2LOCATION_KEY` / `IPURE_KEY` / `CLEANIP_KEY` | 更多投票源，填了自动进投票 | 各官网 |
| `ADMIN_PASSWORD` | `/admin` 推广后台密码（自己定） | — |
| `ASN_LISTS_URL` | ASN 名单自动更新地址（默认本仓库 raw，fork 后可改指自己仓库） | — |
| `ASN_LISTS_DISABLE` | 设 `1` 关闭名单自动更新，只用内嵌名单 | — |

KV（可选）：建一个 KV 命名空间（名字随机起），在 Worker 设置里绑两个绑定名 `PROMO_KV` 与 `CACHE_KV` 指向它，推广配置与缓存即可持久化。

推广位：默认是作者（科技共享）的链接 + 广告位招租，部署后打开 `/admin` 填表改成自己的链接，或改 `worker.js` 顶部 `PROMO_CONFIG`。

## 赞助页维护教程

赞助页在 `/sponsor`，首页页脚有「☕ 赞助支持」入口。地址和支持者名单都在 `worker.js` 里手动维护，改完重新整段粘贴覆盖部署（或提交到自己的仓库）即可生效。

### 换收款地址

在 `worker.js` 里搜索 `SPONSOR_USDT_ADDRESS`，把引号里的地址换成自己的 USDT TRC20 地址。二维码会自动按新地址生成，不用另外改。

### 加支持者 / 去掉示例

在 `worker.js` 里搜索 `SPONSOR_SUPPORTERS`，把带「示例」的行删掉，换成真实支持者，一行一个：

```js
const SPONSOR_SUPPORTERS = [
  { name: "小明", amount: 10, note: "工具很好用" },
  { name: "阿强", amount: 20 },
];
```

- `name`：显示的名字，可以用昵称或打码的钱包地址
- `amount`：金额，单位 USDT，只写数字
- `note`：留言，可省略，省略时显示「感谢支持」
- 每行最后要有英文逗号，名字和留言用英文引号包住
- 确认是赞助的到账才加，商业转账不要误记成支持者


## 本地运行

```bash
node --test        # 测试
npx wrangler dev   # 本地预览（需 wrangler）
```

## 数据源与署名

- 定位 12 家并行多数决：ipwhois.io、freeipapi.com、ipapi.is、IPQuery、GeoJS、iplocation.net、IP.SB、ip.guide、HackMyIP（DB-IP Lite CC BY 4.0，页脚回链）、DB-IP 免费 API（署名回链）、reallyfreegeoip、ip2c。
- 代理/风险投票：proxycheck、IPQuery、Shodan InternetDB、HackMyIP 及可选密钥源；黑名单 25 家公开 DNSBL（Spamhaus 拒绝公共解析器，标无法检测）。
- 非商用源（ip-api 免费档、AbuseIPDB 免费档、SANS ISC）未采用。
- 评分防误判设计借鉴 [yt1988/ip-quality-test](https://github.com/yt1988/ip-quality-test)（MIT，Copyright (c) 2026 yt1988）并翻转口径；one-ip（AGPL）仅参考功能清单，未使用其代码。
- 各免费源商用条款请在流量/广告起来前逐家复核。

## 免责声明

评分是本站口径的参考值，不代表封号概率，与其他站分数不可直接比较。检测结果受数据源额度与网络分流影响，未检测项如实标注。

## License

[MIT](LICENSE) — 开源免费，欢迎二创，允许商业使用。

**署名要求**：使用、修改、再分发或商业部署本项目时，必须保留版权声明与许可文本，并在页面页脚或文档中注明来源：[IPGo](https://github.com/KJGX66F/IPGo)（作者 KJGX66F）。
