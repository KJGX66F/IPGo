// IP 纯净度检测站 v0.3.1（单文件 Cloudflare Worker，可整段复制粘贴部署）
// 状态：开源版：单文件 Cloudflare Worker，一键部署或整段复制粘贴手动部署。
// 数据源（v0.9.1 能多高就多高）：定位 12 家并行多数决
// ipwhois.io/freeipapi.com/ipapi.is/IPQuery/GeoJS/iplocation.net/IP.SB/ip.guide
// + HackMyIP（商用免费须回链，定位为 DB-IP Lite CC BY 4.0）/DB-IP 免费 API（须署名回链）
// + reallyfreegeoip/ip2c + Shodan/RIPEstat/OTX/BGPView/Team Cymru + 25 家 DNS 黑名单。
// 可选密钥源全预埋：proxycheck/IPinfo/IPQS/IPdata/IPGeolocation/Abstract/IP2Location/IPure/CleanIP。
// 跳过非商用源：ip-api.com 免费档、AbuseIPDB 免费档、SANS ISC（CC BY-NC-SA）。
// + 可选 proxycheck.io / IPinfo / IPQualityScore（须自备密钥，v0.8 多源交叉投票）
// + RDAP 注册数据（各 RIR 公开）+ 公开 DNS 黑名单（DoH 查询）。
// 严禁换用 AbuseIPDB / ip-api 免费档（非商用）。
//
// 借鉴声明（MIT）：IPv6 解析/公网校验与评分防误判设计（单来源半价、按同意比例、
// 防重复扣分、等级封顶、置信度、住宅推断标注）改编自 yt1988/ip-quality-test
// （https://github.com/yt1988/ip-quality-test，Copyright (c) 2026 yt1988，MIT License），
// 评分口径已翻转为本站的 ping0 式风险百分比。one-ip（AGPL）仅参考功能清单，未使用其代码。

// ===== 推广位配置（默认值）：v0.6 起可在 /admin 后台填表修改（存 KV，旧地址 /promo-admin 仍可用），这里只是没绑 KV/没保存时的默认。
// v0.7：推广总开关 + 广告位动态增减；v0.7.1：招租占位可不填链接（不可点），裸域名自动补 https://。
// v0.7.3：恢复原来上下招租位——顶部默认 3 自有链接 + 2 招租，底部默认结果下 + 页脚 2 招租；
// 已有 KV 配置加载时顶部不足 5 位自动补招租、底部为空自动补 2 位，站长不用再手动加。两侧仍默认空。
// 类名用 promo 中性命名，避免被拦截插件按 ad 类名误杀。
// 默认推广位为作者链接，部署后在 /admin 后台改成自己的，或改下方 PROMO_CONFIG。
const PROMO_TOP_PLACEHOLDERS = [
  { label: "广告", title: "广告位招租", text: "顶部黄金位 · 合作联系", url: "", icon: "" },
  { label: "广告", title: "广告位招租", text: "原生卡片位 · 不弹窗", url: "", icon: "" },
];
const PROMO_BOTTOM_PLACEHOLDERS = [
  { label: "广告", title: "广告位招租", text: "结果下方黄金位 · 合作联系", url: "", button: "了解合作" },
  { label: "广告 / 推广", title: "广告位招租", text: "本站流量起来后开放合作，评分与广告完全独立", url: "", button: "了解合作" },
];
export const PROMO_CONFIG = {
  // v0.7 推广总开关 + 动态广告位：enabled=false 首页不显示任何推广（后台照常可用）；
  // 各组广告位后台自行增减（顶部≤8 / 左侧≤8 / 右侧≤8 / 底部≤4）。
  // v0.7.3 默认恢复上下招租：顶部 3 自有 + 2 招租，底部 2 招租，两侧为空。
  enabled: true,
  top: [
    { label: "自有推广", title: "科技共享 YouTube", text: "免费工具与教程", url: "https://www.youtube.com/@kejigongxiang", icon: "www.youtube.com" },
    { label: "自有推广", title: "科技共享博客", text: "图文教程与工具汇总", url: "https://kjgx668.blogspot.com", icon: "kjgx668.blogspot.com" },
    { label: "自有推广", title: "科技共享导航站", text: "常用工具一站直达", url: "https://kjgx.168668520.xyz/", icon: "kjgx.168668520.xyz" },
    ...PROMO_TOP_PLACEHOLDERS.map((x) => ({ ...x })),
  ],
  left: [],
  right: [],
  bottom: PROMO_BOTTOM_PLACEHOLDERS.map((x) => ({ ...x })),
};
export const PROMO_CAPS = { top: 8, left: 8, right: 8, bottom: 4 };

export const VERSION = "v0.9.42.3.1";
// v0.9.30 站点图标（C 款中间大小）：330° 真圆仪表介于 v0.9.28/v0.9.29——圆心(256,256)半径185、线宽51、外边距约45px
export const ICON_SVG = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'><rect x='3' y='3' width='506' height='506' rx='112' fill='#ffffff' stroke='#dbe4ec' stroke-width='6'/><path d='M208.1 434.7A185 185 0 0 1 104.5 149.9' fill='none' stroke='#d63a3a' stroke-width='51' stroke-linecap='round'/><path d='M104.5 149.9A185 185 0 0 1 407.5 149.9' fill='none' stroke='#f0b23e' stroke-width='51' stroke-linecap='round'/><path d='M407.5 149.9A185 185 0 0 1 303.9 434.7' fill='none' stroke='#159947' stroke-width='51' stroke-linecap='round'/><text x='256' y='298' font-family='Arial,Helvetica,sans-serif' font-weight='800' font-size='164' fill='#0b5fa5' text-anchor='middle'>IP</text><text x='260' y='350' font-family='Arial,Helvetica,sans-serif' font-weight='800' font-size='35' letter-spacing='8' fill='#159947' text-anchor='middle'>PURE</text></svg>";
export const ICON_DATA_URI = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%20512%20512%27%3E%3Crect%20x%3D%273%27%20y%3D%273%27%20width%3D%27506%27%20height%3D%27506%27%20rx%3D%27112%27%20fill%3D%27%23ffffff%27%20stroke%3D%27%23dbe4ec%27%20stroke-width%3D%276%27%2F%3E%3Cpath%20d%3D%27M208.1%20434.7A185%20185%200%200%201%20104.5%20149.9%27%20fill%3D%27none%27%20stroke%3D%27%23d63a3a%27%20stroke-width%3D%2751%27%20stroke-linecap%3D%27round%27%2F%3E%3Cpath%20d%3D%27M104.5%20149.9A185%20185%200%200%201%20407.5%20149.9%27%20fill%3D%27none%27%20stroke%3D%27%23f0b23e%27%20stroke-width%3D%2751%27%20stroke-linecap%3D%27round%27%2F%3E%3Cpath%20d%3D%27M407.5%20149.9A185%20185%200%200%201%20303.9%20434.7%27%20fill%3D%27none%27%20stroke%3D%27%23159947%27%20stroke-width%3D%2751%27%20stroke-linecap%3D%27round%27%2F%3E%3Ctext%20x%3D%27256%27%20y%3D%27298%27%20font-family%3D%27Arial%2CHelvetica%2Csans-serif%27%20font-weight%3D%27800%27%20font-size%3D%27164%27%20fill%3D%27%230b5fa5%27%20text-anchor%3D%27middle%27%3EIP%3C%2Ftext%3E%3Ctext%20x%3D%27260%27%20y%3D%27350%27%20font-family%3D%27Arial%2CHelvetica%2Csans-serif%27%20font-weight%3D%27800%27%20font-size%3D%2735%27%20letter-spacing%3D%278%27%20fill%3D%27%23159947%27%20text-anchor%3D%27middle%27%3EPURE%3C%2Ftext%3E%3C%2Fsvg%3E";
const ICON_PNG_192_B64 = "iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAYAAABS3GwHAAAzv0lEQVR42u29eZycVZX//77PUk+tXdV7tk4gO1sIYTGggiMgBhFxREActy/OMG644C6jA/qTGX+ijisuKPNFYBA3NiOCqAxLkADZICsJSWfrvapre+pZ7v3+Ud2BkAQ66aeqq7vr86LhBaGq73I+955z7lmEUkpR41D7/lbHeIIQtT9Go1YG4kuF5/s4ro/rS1zPR0qFLyVKgaozYLyJP5oATdPQNYFp6Bi6RsjQMQ0NXdMmNwGkUpQcj0LJxXY8HM/H9yVSKdTQkS8Q+8R+PJwmdex/bStAMHx4CQSgaQJN07AMnXDIIBI2CZsGmjY2GyyqqQIpBbbjki2WKNguridRamh5BOhDp4Whaxi6hq5rGJqGpglEnQHjS/6VGrrBy7e460s8z8f3FVJJpCqTQwiBaWhELJNEJETYMtGquNdVIYDvK7LFEtlCCdvxkEohAF0ThEydsFU+BayQsU/g65h48JXC9yWO62M7LkXHw3HLN//wLR8yDRqiFomohaFr45sAnpQM5kpk8jau74MqX4FWyCAeCRGzQpiGXldvJjEcz6dgu+SLDrbj4suyOJqGRiIaJhmzMA19fBFAKkUmb5PO2biuXzY2DI14xKIhamGFDOoyX8fLUXI9soUS2YKz78A0DI1kLEIqHkavgGYQOAEKJZfeTAHbcUGVmdwQC5OMhatypdUx/uH5kmyhrDk4QweoFTJobogSj4RqkwBSKvoGC2TyNlIqdE2QiIVpSkTqgl/HEdqOkoGcTSZv4/sSoQkaohYtDVH0gGQqEAKUHI/udJ6i4wIQs0yakzHCIaO+i3WM3k5wfXoH8+SLDgqwTIO2VIyIZY49AbKFEj3pPJ6U6ELQ1BAlFQ/X3ZZ1BI5M3qY3U8AfkrWWZIxkPDx2BOjPFukbLKCUCpSVddTxStpGVzqP7bgIBI2JCM0N0SP2JB4RARTQlykwkC2ggHgkRFsqXtf166iObSAVPek8gwUbgFQsQmsqekRaxxERoHsgRyZvo4BUPExrMl735ddRVbz0EAZIRCzam+KHTYLDPrJ7M2VPD0BTIkpbqi78dVQfAmhJRmlJxgDBYLFsix7ucX5YBOjPFukfUnsaG6K0JKP1nahjTNGYiNCcjCKAdM6mb7BwWJ8fsZ8yWyjRP/TlqXiYloa68B82pIvyS4A85HkkdAu0uiPhcNCUiCCVYmCwrBIZukZqhN6hERGg5Pr0pPNIpYiHQ7QmY/VVP0Ap9VFuFmn3ooq9SLsbWSz/KHcQ5eZRbg78Aih/6BJ/mVYrdNCjCDOOMGMIswEt0lb+CbchIi1o4RaEmSj/v3XsQ0tDFN+XQ67SPJapj8gj+aoE8KWieyCH50uskEFbY7zu4weU3YOf34Wf3ojMbsPPvYAq7EW6WfDsMiH2RcQPh3OLV09sUApQqKF/DudFIHQwwmhmAhGdgh4/Ci1xNHpqAXpsOiLcOun3pDUV2xdc153OMb0l+aqeyVf1AvVk8gxki+hCMK01SWSSvu6q0gB+egNe/2r8zGb8zCZUaQAly6/fQuggtPJPxUL9FCgJSqJUOUZGaCbCakRPzkdPzsNoOhE9tRBhNU7KfXJcn509GTwpaYiGmdIUP3ICFEouu3sHkUrRmorRGI9MLpW9uBev63Hc7r/jp9ejir0o5YLQEMIYEvZaYKdEKQ+URAgTEWlBTx2D2XYaRvvpaJEpk2rfBgs2e/tzCARTmuMkItbhE0Aqxa6eDEXHI2aFmNaSmBSqj7J7cbtX4O76C356PbLUP3TSGuNH71Y+Snpls9pqKpNh+j9gti1FhFsmBQn29GfJFkqETIOO1oZD5iAfkgDpnE13OoeuCaa3JCd2YJt08Xqfxtl5P17PU6hiV1mN0WrolB/F7YD0yrZEpB2j9WRCM87DaFkyob1NrufT2ZPB8yXNDVGaD+G1PCgBfF+yoyeD6/k0xiO0piam10c5aZxdf8btXI6f3oiSLkIzx7/Qv5KqNDRHPbUAs2MZoelnI0KpCTnd/myR3nQe3dCY2Zo8aGbZQQkw/EHD0JjZlppwMT6y2I2z/R6czj8g87sQQiuf9pMmT02B9FBKosWmE+o4n9Cst6JF2ibWPktFZ3eakuvTmDj4QX4AAXwp2dGdwXV9WpJRmibQg5csduG8cBfO9nuQdvfQaT/J/enKR0kXLdxGaNZbCR31NrRI+4SZXiZv0zWQw9A0OtoOvAUOIMCw7m/oOjPbkhPi9FdOGmf7PZS23oksdiG00MRVc0alHjlokXas2e8kNOutE0I1klKxozuN4/o0Jw+0BfYjgFKKzp5B7JJ7yCtjfM3ew9lxL6Xn78DPbq2f+IdxI+iJ2VhzLiU084Ih9XAc2wKDBXozBUKmTkdbar/k+v0IUCy57OrJgBDMaB3fnh9/YD32hp/idj1WfqTS6umZh3t4KOVjtp9BeOE/ozceM649Qju6M0hfMqWlgcRLEuv3k4ps0UEqiFrlIlXjVd2xN/4CZ/vd4Nnl4LI6Dh+agcDA63qcXN8zhGZdSHjBB8alWmQaOlHLJFsokSuW9iPAPkVYKkXBdoByhtd49If4fc+Qe/SjlJ7/H5A+6KG6II8WegikT+n5/yH36Efx+54Zl9OIR0IgylrOcCW6/QhQcspVmXVdELXGmeD4JUobf0FuxaeRg88j9HC9mm6QEAKhh5GDz5Nb8WlKG38BfmlcTSFimRi6hu9Lio53IAEKjoOSipBhYJrjx1CUue3kV1xNcf2N4Dug1U/9yqlFIfAdiutvJL/iamRu+7gZuqFrhE0DqcoxbgcQwC55KCA8jsoWurseIPfIR3B7Vg6d+nXXZuVvAw2hh3F7VpbXftcD42boYctEUK5QPuz6MaAc8+94PkJA2BoHxq/ysTf8jNLmW8p7Ujd0q88D3UI5aQpPXYs1uJXwwg/WvIs5HDIQAjxP4kmJqWtlAnhDzSk0TWCZtU0A5aQprPpP3N1/QeghajN8QZUTW5QPSqGGUiAFr5IUM5wMM9QWRKCV/1+hD31G1BoLAIW98Rf42ReILv5cTXuJQoaOPmQHuJ7/IgEcz0cqRUg3avrlV+Z3Unj6q3h9q8oqTw3dSMNJKkJooIcRVhJhNaFH2hHhoVRGqwlhRuFQY/dtlFtAlfrLqZV2L36xC1XqRzmZ8p8r+ZLkm1o4cQVCt3B3P0S+1E90yb+hxWbUpPzouoap67heuUdB1DKHbgC/3IfL0LWqduc4LEfP4GYKT16Dn91eA8Kv9j0UCWEgwi3oiVnoqWPQG+agJY5GCzeXc3dHG3Is3aFc475y6uXg8/jp9fjZ7Si7F6W8lzz0jd3eCT2M17ea/IqriZ76NfSGebWntlEut06Jcvl1hl6Cu9PltMdkzGJKU6LmBu71r6Hw5JeR9lAcz1gLvRFFT8zGaD0Fo3kxenI+Itxc3dHYffiZTXh9q/B6VuJnt6K8wpiTQUkHLdxO9NTrMJoW1Zws9Wby9A0WSUQtpjUnygTY3ZclVyjR1BAZKjRUQ8Lf8xSFp76MKg2MTQLHcAy9HkJvmIc57R8wWk9Gb5hbOwkl0sUf3ILX8xTu7r/gD25G+c7Y5TZIF2E1Ej35OozWk2tKntK5Il0DeaJhk47WZJkAO3sy5G2XtlSMxkSkhoR/JYWnvoIqpasfyyM9lPLQIu2Y7WdgzngTRtMJtZ9FJV28/rW4O/+E2/VYOfpVGGOyfsJKET35WozWU2pmeQYLJfb2ZwmHDDpaUwgplersSWM7Hu2NCZKx2nApen2rKTz5BVQpU93NG1Jz9IbZhGa8GbNjGVpkfJYckcUe3M7lODv/iD+4tfpBgdJDWEmip16P0XxiTaxJznbY3TtIyCiH++9HgClNCRqiY08AmdlcDmuwe8rXeJU8OUp6ZcE/+h8JzTivbMROACg3i7Pzfpxtvy0ToYoJ/uVkm1biS7+Jlhx7wzhvO+waIkBHLRJA5neSX/EpZK6zOmENSqFkCS06bV/8uzDjTEQoN7cvP0IWdiM0qzoxU9JBi3cQW/qtMXeRvpwANeX0V6UBCk9di8zuqIrwK98BTcOafQnxM3+CNeeyCSv8AMKMY825rDzX2ZeAppXXoNLQQsjsDgpPXVt2ZtQQaocA0qOw6nq8/jVQ6dAGJcEvYbQsIXbGd4ksuhptEpUW1MKtRBZdTeyM75bLo/il8ppUErpVdmevun6oTEudAPvB3vAT3D0PV/6RS7qghwgfeyXx079dk77qasFoWkT89G8TPvbKobh/t7I3kB7G3fMw9oaf1AnwUjg7/0hpy61DsT0VO/ZRvo2WnEds6bew5n+gnjADoIew5n+grJ8n56F8G1AVJEGI0pZbcXb+sU4AAD+7DXvtf4GqYLCXkiBdQjMvIH76d2rGJVdTt0HzicRP/045CV66FVSJBCiBvfa/8LPbJjkBZIHi6m+gnDRoFXLLKR+ERvi4q4guuWbSVk0ekWhajUSXXEP4uKvKL8hDFaiDlzod6aQprv5GuV/CZCVAYfWt+OmnK6eKSBdhJoie8lWsue9i8lR+G90Jbc19F9FTvlp+B6mQXaBrIbS+p3hhw22TkwD5lU/R+flbyK80y3IZ8EiUdNBi04medj3m1DPrcn2YMKeeSfS069Fi01EyWFdpSIAPfDcf59wVv+XhXasmFwH8gQH2/Od/4PfZpJcr+n/t4w+CCOjRV/kl9MRsYktvwGheXJfmI7YLFhNbegN6YvZQb7NRa/9EBGz2NN7Xb/H/ZUN0OQ5XP/wdeorpyUOA7h//mNLWrQjLRBhQfFbRe7NPcZ1CGKMblfJLGE0nEFt6A1p8Zl2KRysg8Znlg6TphFGRwAAMAb8s6PxjT4i/2BoRAWHdYP3AC1z/5M2TgwDF554jfe+9aNaLj13CBG9Q0fcbn/S9EmVTJsJh6/wOesMcoqd+DS06pS69QQlJdMpQksscOAJ1KCygWwo+OhDiUwMh+pUg/BJzLKJb3Lbhfp7u3jixCaAch+4f/ABZKh0QgyKG0l9zT0p6/tuntE2VVaKR2q3SRcSmEzvt+glV3bhmSBBpJ3ba9YjY9BEbxvqQ8P/R1rmo1+LOgo4pDuzMKISg6Dtcu+Jn2NUIzRgrAqTvvpvcihVoodAhlURhgtut6L3NZ/CvEuQIAheVjwgliZ10TV3tqbQ6dNI1iFDyVV2kloCCgi8PmlzRH2KHL4iIQ59nlm7y0M6V/HL98olJAD+dpu+22xDGq+s2QgckDD4k6b3Nx+1WhzaQVbm/bmTxF9DrBm/FoTcvJrL4C+VNOkh3rWFDd6WjcUmfxQ+z5TpTI/FvGJrBD9b8mj47PfEI0P+b31Davn1EBHjpbVDapuj5b5/8k/LFLqT7yb9L+Jgr667OKsKceibhY64sd8x8CUJDx/t3cwaX9lk842iveOof8L2azuZ0Jzetu2diEcDds4f+X/0KzTx8P6cwQNkwcK+k7zf7u0uVbxPqWIY157K6VFYZ1pzLCHUsQ/n2vlN/iyd4X3+I6zImJVVWgw77e/UQP133e3ZkuyYOAQZ+8xu83l7Q9SMepTCguE7R898execUQrjoqYVEjr+qXhJxLCA0IsdfhZFagKYcbisY/GOPxZ9tnbA4csHShcbeQj8/f/buiUEAt6uL9D33HNrwPZw1N8FLQ9+vXDJ/DhFZdPWE7XA4LjgQSmGe8Gk+m23gqn6DPrm/e/NIEdJMbt3wR3bmuis+h4pnSA/87ne4vb1o4WDi/IUO0naxFlwReCz/5j2D/O7vO0AbwS4qxcWvmcXs9pHlDT+9tY8H1uxGBFR5T9cEkZBOYzREU9xiamOEjuYYjbHqhnibzYuYMv+fUE/+HMOwApqbxp5CHzc/dx/XnPaB8UsAr7+fzH33IczgEtuV4xA75WRaP/CewMe7rjPN5365EmG+spAqAE9y7IzUiAnwyMZuPn/Lk4igig+rIUcBAlMXREMGzQ0WC6c2cObCds47cTqLZlU+8lUDPnPSJTy+62ke27MGSw9mr0O6ye0b/8S/HH8RbdHG8UmAwQcfxNm9O7DTH6UQoRBtH/4wwgo+bVLXBJZllMvnvYrs+brcr9naqy60rqFbRkX6rinA9nw6+wq80J3jvmd28fXfr+V1x7Tz0Tct5LwTp1WUBBHD4iuvuYIL7/nMUO3S0etBhtDZkd3L757/K1ee8PbxZwMoxyHzhz8g9ODi/KVtk7rwQqIn1hNa9lMLAU0IDE1gmTpRy6DkS5av2sVF3/wL7/7ew+zozVd0DEunHs97Fy6jGOBLrq7p/M+mByj57vgjQH7lSoobNgSm/ijfx5w6ldb3v78u8SPZWCEImzqaJrj9sRd409cf4PFNPRX9nZ9c8i464m14AWWThTSDNT2b+duup8cfATLLl6O84LL/levS/O53Y7TX43wO63YQ5a6fz3fnuOTbf2XF5sqRYHq8lY+e+E7cAE9sR3r8atOfxxcBvJ4ecitXBnf6ex7W0UeTeutb6xJ9hLAMjb3ZEh/88WPsHqhcGuK7F76ZhY2z8AIqfRLSTR7e9Qx78n3jhwDZRx7B6+5GaAF9vefR9M53oicSk0ZgPV/iHuLH8yVSqiMiwbO7Mnztt2sqNu6UFeeDx78NVwaTT6wLjT35Xu7fsWKcEEBKBv/858CEX3ke1uzZJJctm1RG7Zz2BCd0pDh+xoE/86Y00BgL4XoS2/UPFpN2aI9NSOf2R7ex6oX+io3/kvnnsLBxFm5At4AmNH6/5W/IClSqCNwn5+7di71hw8iD3kag+yfPOw+9oWFSCL9UCkvXuPlDr2PxUY0c7KB3PZ/ebIl1nWlufWQrdz/ViS8ZkVtWE4JM0eXWR7ey+Kimisyh0Urwzvlnc90TN2EGUI3a1HRW925mR7aboxqCTXQK/AbIPvII3sAABHADKN/HbG8necEFk05nNw2BqWtYxoE/8bDJUa1xLlgyg9uvOpOf/svpREMG/gjVItPQeHDNXvKlypUovHzBeUyLteIHcGprQqO3mOb+7Y/XvgqUW7EiEOEfPv3jZ5yBOWXypTcejlpz+Wtnc90lJ+L5IxM2XdPY1ptjW0+uYuOfEW/j3Jmn4QTkERJC8FDnyn0dNGuSAF5vL/aGDWgBqT9aKDSpdP/R4ANvmMsJHY24IyCBJqBY8ti8O1PRMV06/xxCuhmIyJqawareTXQX+muXAMX16/H6+oJRf1wXa+5coiecUJfuESAaMnjdwrYR3wKeVOzN2BUd02ntx3F88+xAXKK60OguDPB096baJUDhmWcCe/xSvk/DOedUJOZnomJ2W2LEp60CcnZly5SHjRBvm3MWXkAuUU/6PL5nbY0SQClKmzYF4/5UCi0SIXbqqXWpPgwY+mEEoamyx6nSeMP0JcSMcCC6uyY01vZtCdQOCIwAbnc3xc2bA3F/Dvv+w3Pn1qX6MLAnXTwMq1IRtSrfMO+45tksbJoVyMOYoems693Krlxv7RHA6ezEz2QCc3/GTjkFEarX7x8ppIInNvdgjHD9DSForkLyjKWbvH76SYHZAX12hq2ZXbVHAHvjRpQbkMtL14mdfHJdqg8Df3l2Dyu29GIar76lSkHI1JkzpTqPi6+fthhDBHPbONJlde/m2iNAaevWYEwJKTFaWggvWFCX6hFiw+4Mn/i/T+L6ckQlSHylmJKMMLe9OrFVi1rn0h5rCuRRTCDY0P9CcHZTIELreZS2bQsm+cX3sWbNwmhuntRCbY3gJO/Nlrhr5Q6u//06tvflR/QZKIdSLJ3XQnOiOh629mgT81IddOX70EeZE61rGpvSO3ClF0iYRSAE8AcHcbu6AtP/w8ceW53+tTUIIQS+gv//7nW0NoQP+iJccH129RdY1znA9r48utBGLPyKcnrmu86YXb05IVjSuoC/7Rx9YosudHZmu0mXsrRGGmuDAF5fHzKbDcQFKjRtUnt/BGX35C8f3cahQ3sUQgzHCh3erVtyfP7h2Cmce8LUqs7ruObZaAEcahqCjJNjb6G/hgjQ3Y207dEnwCiFCIexjjpq0uv1lhl8zzRfKhJhg+suWUzIrG4xsQWNM4kYYXzlI0bRqkoIQdErsSfXywnNc2rDCHa7ulBy9AaOUgq9oaGe9lgBSKnwpeL6dy3h9PnVbwo+Ld5Ko5UI5PHNlT6788GkdgZDgO7uwwtffAUD2GhpQY/H6xIbIIYD5K6/7CT+9dyx8a4lQ3Hao80BeYJgVy0RwOsOqISdlJitrfUHsABVnnzJY0ZjlFs+8jquvuC4sVPpdJNpsRakDCara3cuGAIE4wXKZAIxgJVSGK2tdck90vUbWkPXK+cMt6ciXHb6UXzqLccyozk25uObEm8OJI5HIOi3B2uEAEoh8/nA3JZmXf/fp7a8klapUAz9NeQtUoR0jcZYiOM7Glm2eDoXndIx4tKN1cD0WGsgYWyaEGSdIkqpUVehGzUBlOfh5wOqOiYEelPTpBd+IWDJUU3ELHPoXD+4EFimRkPYpD0V5ajWGPOmNnDcjBQzmqOBuByDRlu0MZBW5UIIsm4eV3qERlmLdNQEkLaNLBSCSYMUIrg6ouPVW6MUlqbxoyuWVixpfawQMaxRuUBfqgJlnQJFrzRqAgShuENAho0QAj0ares/ExQJM4oWUDMTqRQyiByD+rbUrkFbR+VRJ0Ad1RM2oQUW4iWVRKn6DVDHpPUU1G+AOsadgS8JKg1ZQwukEUedAHXUbYDRXUUiuEpwSuEXCvVdmaDIuoXACtxqQqBRAzeAFg6jRaPBuEKVQtp2XVImKIpeKZBQCIUiEYoSCaAr5agJIAwDPRZQnIlS+P39dUmZoOguDATi3lVKkTBjgaREBqICabEYQVk3bldXXVImKHblewJx3kilSIQitWME68lkIAkxQgi8np66pExQ7M31BRIKoVA0hYMp6RIIAYy2toBMcg23pwflOHVpmWAo+S67871oATlMpsVba4cAZltbMOHQuo7X24ufy9UlZoIh4+ToKvShBxALpCiHVgdyeAdCgPb2YCpCCIE/OIjX1YUxBmHRUipKro/3KvaMAqQvDyu/1ZcS3/GxX+WgkEqhpArkmb+WsDvXw0ApG0iYtqnpTKslAhhtbWjhcLk0+mgmKATKtim98ALhY46p+iadMqeF2646c2TP7ApOmjVykp534nRu/fhZiBFUcNaF4Oi2iZUXvXFgB0XPxtJHl+6qlCJiWEyNt9QQAZqb0RIJvL6+UVeHU1Jib9lCcgw2aUZzlHe99uiKfPf8qQ3Mnzo5Gv0dDM/2bQ2kIoREkQzFmRINRkMIxgvU0FBOZQzCE6Tr2M89F5hbtY6xh0LxdM/GQPR/X/nMSLSRshK1QwBhGFhHH43yA+gEouuUtm8vt1qqY0Kgq9DP5nQnujb6Yl++lMxPzQzkESwwAgBYs4OpNSk0rdxsb+PGuuRMEKzp2UJXvj8gD5BiYdNRgY0tMAKEFywYfWnE4Un6PvmnnqpLzgTB/+5ehaeC6UcW0kxObJlXewQIdXSgJ5OB2QH5lSvrD2ITACXf5X93PYMRgMriK0lzOMns5PTaI4DZ1kZk3rxAukQKw6C0dSv2li11CRrneLZvKxv6t2MGoP970uf4ltlMD8gFGigBEAJr/vxAYoIQAlkskn/yyboEjXP8ddfT5D07kBggqSQnNM8N5LuCJwAQPemkQLpEDqtBgw8+iCqV6lI0TmF7Dnc9/zcMLZhS74amc/rUYBunB0qAyDHHlFsbBWEHmCalLVsorF1bl6Rxir93Pcu6vq2B6f9t0UaWtM2vXQIYLS2EFy5EBtQtXjoOmeXL65I0TnHHpgdxfDcQhcWVHotb5tMWbapdAgDEly4NrlKcaZJ77DHcvXvr0jTOsDPXzQM7/j7q0oXDUErxxo5TAtX/IaBYoJci8brX0fOTn5QrRo8yQlToOm5XF5l776Xlgx8ck410fI+nutfjSG/f0utCo22o8+HB0F0Y4Ln+rehCZ0nbAmJmBICtmV28kN1D3IiwpG3hAbrxmt4t9NuD+yImdaHRFG5gXmrmIfXoTQM72JXv2e+RSQGG0Di5bSFhwxqTdbtt4/3szvcQNUZf61UqSUskxXmzTg98nIETwJwyhfDCheSfeCKQRhfCNMncfz+Nl1yC3lD9YLJ0Kcv7/nQdXYV+pJI40kUXGo1WA+fOPI1vvP5jtL2sWdvDu57hPX/6d+JmlL++44cc11x+Jf/5c/fyH0/ezHHNc3j44htJWvtHfP77ip/yx+0rMIWOLV10NBqsGK+Zchzff8Nn6EgcmHj0vdW/4mfr7sbSTWzfBRRSSZKhBE9cdlOgPvORYqCU5c5Nfw4sXMGVPie2zGNmoq32CYCm0XD22eQefzyYUthDbwKZ5ctpuvTSqm+mEGXvg0Jx1vQlnDrlGLYP7uW+bY9y+8Y/0RxJcsPrP/6yzwhMzcDU9P3yVvWh/36o01wXOgKYm+rgwjmvZ2e2i3u2PcLyFx7nR2t+w9df+6GDfEZDE4LWSIo3zVqKLjQkiohu0RAam6YYv9r0IBsGtgdStWH4Brho7lmBFdatLAGG1CCjrQ0/nQ4kUQbDoP/OO0mefz56YmwaPri+xzkzT+UTJ10GwKV/uIZ7tj7M43vWYnsOYSOYtk6eksxr7OArrymrfOf+9mP87+5VdOa6XtFDMj3ezg/+4TNjrvunSzl+tu6uQB6+huc2NdbCeTOXVmS8FSGA0dpK/JRTSC9fjrBGfwoIw6C0bRvpe+6h+fLLx2xzh4s6Zd0Cg04OEBiaEUh1ghe9EuXa95vTnbyQ2c3OXDcCeN20RYf8jC40due7+cTfvo0uNDzpMzs5nY+fVP0b89YNfwz09Hd8lzOnn8TUWPP4IQBActkyMg88EJwqYpr03XoryXPOCS4J/zBgGSFu23g/j+1ZQ2eumw39L6CQvG32mVgBeToAQrrB37ueZekdVyClRNM0Pn/K+7jiuLcdmjRCo98e5Ma1v0UpheO7vG764qoTYFeuh++vvhMzyPXQDC6Zf3bFxlwxAsROOYXIwoUUn3sukChRoeu4e/fSc/PNTP3sZ6tOAF0Idud66Sr0YwidY5uO5p3zzuYjJ158aNfdK9oW4pBXflukiVPbj+XJrmfZmevhya7nSDs5WsLJQ3zGZ2aig+tOvxJT05FK0WhVX1X89tO305nrJhrU6S89Tmqdz1nTl4w/AohQiOT551NYuzawMGnNskjfdRfJ884jeuKJVd1c23P46JJL+NdFbwcESSt+yI1uCScxhIbtOezK9XBsUznNcvvgXhTQEIoROURurCt9jm+ezc1v+jee7t7ARfd+lgc7n+SHq3/Nl19zxSFUM0VDKM4FR792zNTDFXvW8X83LD/kvI5I/5c+l80/N9AbtmoEAGg45xz6brkFt6dn1LnCwy4Z5Th0//CHzPrudwOxL0ZujCkarChTY68eiXhCy1w6ElPYku7kq0/cRGe2i525bh7s/DsKxeunLz6kmqBeYmssaVvIO+a+kRvX/JZbN/yRK467kOkHqYejC409hV4+88j39nsP+Miii+lIVL7rZtErce0TN1HyncCE1VM+MxNTePucN1R07BUtj240NZF8y1tQrhvozZJ/6il6b7mlKoKvAFe6+NLFkyNL+WwKN/D1Mz7EtFgrT3Y9xz//+etc98RNDDoF3jzrdD524jsPvunSQ/ounnwxlORfjr+I5nAD2zI7+em63x/0lPSlz558L9995g6+9fTt3PD0bXzr6dvZW6hOWul3V/2KR3avCvSkdnyXdy14E23RxoqOXUipVGdPGtvxmNKUoCEa7KnqdnWx7b3vxR8cDKyMOlIiTJOZ3/texVWhku/wUOdKCm6R41vmsqBx1og/uyO7l4d3raKr0IepGSxonMUbZiw5ZGmQx3avYU++h6mxVs54idfn4V1P01MYoDGc5A0zTt6vts4zPRvZltl9UB/5WTNOotGq7OPhij3r+Mf7Pofju4H56X0paQon+MvFP2JGPFiHR9522NU7SMjQ6WhLVp4AAN3f/z49v/hFoC1QletizZvHUd//PnpjI3VUH73FNBfd+1nW9T4fWMzPsEp19ZLL+fel/xz4mF9OgKp0iGl8xzswWlogiKoRw1eXaWJv2MDe//qvwILv6jiMS1hJvvTYjazq2RSo8PtKMiXaxP857sKqzKMqBDCnTqXpkkuQAdoCUG7Okb7vPvpuv70ukVXGD9b8hv/Z9KdAgt1ernL+8/EXMbMKxnvVCADQ9I53YM2aFUjO8H4TME26f/ADsn/7W10qq4T7tj3KV5+4CVML1j3pSp95qQ6uOP6tVZtL1Qigp1I0X3554ARACJSU7P7a1yg880xdOiuMx/as5WN//Sae9AMpdPtSeNLjI4supjmcmngEAEhdeCHxpUuRAZc7EbqOn8mw69prcbZvr0tphbA53cmHHvpP+u3BwPJ8X1R9XN444xT+6ZhlVZ1TVQkgQiHaPvIRNMsKvPanME3cXbvo/Nzn6hlkFcDOXDfvuf/feWFwT6BGLwxVfNZDfGXpBwkH+JJccwQAiBx7LKkLLkBWoNqDCIUobdnCzi9+EXfPnrrUBoTObBfv/9NXea5/a0XCEop+icsXnseStgVVn9uYNMpuu/JKrNmzA30h3kcCy6K4Zg07PvnJujoUALakd/LOP3yRv+9dR1gP/o3I8V0WNh7FF059/5jMb0wIoDc2Mu3zn0eEwxXx4QvLwn7+ebZ/4hN1w3gUeHT3Gi6+7wus799WkdxiqSQRI8y3z/oErZHU5CEAQPTkk2l597srogoBaKFQ2Sb47GfrLtIjwH3bHh3S+XePuqvLoWD7Dh9b/E5eP23xmM1TG8tFbn7Pe4ieckrgXqGXGsZ+NsvOL36RvltvrTfdGIlBiuL7q+7kAw98lXQpG7jB+1Lhf/20xVy1+NIxne+YEkCLRpn2+c9jNDYG01zjYCTQdZCSru98h13XXos3MFCX8kOgt5jmQw99gy89fiNSycBdncPwpE9LOMW3z/oE8aGSMZOSAFBurDHlk58sn86VOqE1DWGapO+5hx0f+xiFVavq0v4yPL5nLW+/93P8csNyQrpZkQoMwzeMQnH9az/MwsajxnzeWi0sfnLZMlre857KFsIVAi0cxt60iR0f/zg9N91U7z9A+QHqG0/9kovv+wJre7cQNcIB1157merjOXx88WVcOv+cmpi/Visb0XrllSTe8AakbVf09wjTLGeV/ehHbL/qKgqrV09a4V+xdx3vuPdzfHUomytUwdRDgIJrc8HRr+NLp72/ZtagKvkAI9YNBwbovPpqimvWVCXdUTkOmmWRvPBCWt/3Poz29kkh+LtyPXz7mdv55YblFL1Sxbw8Lz/5T5tyLLcv+9qYuTxhjBJiDgfOzp3s+PjHcXbsCKS04quzQCFLJUJTp9J8+eUkL7wQPR6fkII/6OS5ZcNyfrj612zP7iWiW4HWNHolNWtOcjq/ueA/OLph2piuQc0TACjr6Z/6FF53d2AVJV6VB74Pnoc1Zw5NF19Mw3nnjUkt0kogXcryq81/5mfr7mZD/wsYml4xD88BB5rvMi3Wyh3nf40TWuaO+Vq8IgHaG+MkY+Ga2LTCqlV0fvaz5fKKVSIBgPI8lO8TnjOH5LJlpM4/f0wKcQWBPflebt/4J+7Y9CDPDWzDEHpgBWtHJPzSoyXcwC3nXRt4Z5cjRa7osLvvJQRQSqmdPRnytktbKkZjIlIzG5h/8kl2XnMN/sBAVUmwjwiehzllCokzzqDhzW8mumhR1cdxJOrG37ue485ND/LAjifozHZj6kZVBR/KDS2aw0luOudLnDVjSc2sz2ChxN7+LOGQQUdrqkyA3X2D5AoOTckoLQ3RmtrQ/MqV7PzSl8aEBEC56Z/jICyL8Pz5JN74RmKnnkp47tyaIYMjXZ7t28rfdj7D3VsfZm3f89he2aujC20MxuPREk7y83Ov4czpJ9WWOpgr0jWQJxo26WgdugG6B3IM5Iqk4hHaG2vPACysXs3OL30Jr6urOobxIYzlYfVIi8UIz55NdMkSoosWETnhhHJvtCqiuzDA37ue5Ym9z/Lo7tWsH9hOzimga3q5LDtiTJap5LtMj7fy83OuYenU42tOlnozefoHi8SjIaY1N5QJ0J8t0pPOE4+YTG9J1uTVbm/axM4vfpHSCy+UE2rGEkNkwPdB0zCnTCG5bBnNl1+OnkpV9Ff32Rl+sPrX3LHpQXbmuvCVxNAMTKFXxaPzinvklZjfOItfnPtvnNAypzbtov4sg/kSjYkIbalYmQCDhRJ7+7KETIOZ7cnAcz0Du1p37mTXV75CYdWqQGsMBeFBUo5DeOFCpl1zDZFjj63I73m6ewMf/es3Wd2zBcswMYReM2tQ8GzOmLqIG9/4eWYnp1Gr6OzOUCi5tDfGScXD5ZfgkKGjaQJf+nh+7dbYCc2YwcwbbqDh7LNRtl0z0Z1C19EiEUqbNtH56U9jP/dc4L/jmZ6NXP7HL7OubysxM1wzwq+UouiVuGj2Wdy+7Ks1LfyeL/F8H02AaZRtIw3K/6JrGlIqHNenlqGnUsy4/nparrgCpKxYFOkREcGy8Hp62HXddfjpdHB6q53hQw99g9353qrnzL6iQEkfX0k+e/J7uPlNX6Y5nKxp2XE9H08qdE0jNNTQXQPK/8HUkQpsx6PWIXSdtg9/mGnXXouRStVUN3kRCmFv2lTOPwgIP1h9J2t7n68p4bc9h5ZIkp+c/QX+7TX/p2oPa6Mas+uhpMLQNQxdvEgAgHDIQABFx2W8IHneecy68UZip55aDqKrkRKJWihEevlyvL7RV2fuKvRzx6YHsYzacLlKJSl4NmfNOIl73/ZtLp73xnEjL3bJQw3LungZASKWidAEjuPheOOn1qZ11FHM/M53aPvwhxGWVRshzkP9jYPIR358z1p25rprQucv+S5hPcRXXvNB7jz/euYfok9yLcKXCtvxEKIs6/sOq32CZBqYuoYvFcXS+IqTF5ZF6xVXMPNb38KaM6dsII/1bSAlxfXrR+/56dmIHGNjXw4Zusc2HcUd53+dz5z8T4F1xawWiiUXz/cxNO3gBNA1se8PckWH8Zg9G12yhKNuvJGmyy8Hwxjb20AIvJ6eUX/NnlwvY+mULvkOpqbz4UUXc+/bvsVrX6FbZS0jVyyhFIQtE0N/8XV8vwCRRNRiMG9jl1wc18cy9XE3UT2VYsrVV5NctoyeH/+Y7KOPInQdYRjVH8w4TsJ3pYcnfc6btZQvnvr+MSlaFRQ8X1IolW3bRGT/m2s/qQiHDCzTwHY8sgUbKxkbt5OOHHssHTfcQOa+++j95S8pbd2KMM1gepWNUPjNAKJIp8VbUFW8j30pKUmXYxpn8bHFl/CuBW+qeiBd0MgWSnieJGTqRMOvQABNCBJRq0yAYonGeARd18btxIVhkHrb20icdRYDd91F/x134A7FEwmtsvMSmkb4uONG/T1L2haiV8EA9pXEGYrjufKEt/PehefTHEky3iGVYrBQdpPHIiF0TRyaAAANUYuBnI3r+gwWSjUVHj0atajlfe8j+eY3M/C735G+6y7c7m6EYVRENVK+jzllCtHFi0f9XWdMPYGOeBt78r3oFfC1e9LHlR7TYi2895jzed+xFzDjIJ0oxytyBYeS66HrgmT0wPCZA45BXddoiJWDzTJ5G38CtR8y29tp+9d/5eibb6btyisxp0xB2Xa5RmmA+roqlUi95S0YTU2j/q7WSCOXLXgTth+cQa9QONKl6JXoSLTxxVPfz0Pv+CFfOu0DE0r4pVKkczYoiEcsQgexaYVSB+6850t2dGfwPJ/mZJTmGssRCOzaHxgg8+CDZP7wB+wNG8pEMM1RqUeqVCK8YAGzfvhD9GQwKkS/PciFd3+aNX1bRvUaPKzmWLrJia3zuWz+ubx97lm0VLEhRTWRztl0p3PomsaM1gYs0xgZAQD6s0V603l0XaOjNXlQ9kwUKNcl/9RTZJYvJ79yJV5XFwhRVo8OgwzDyfUd3/wm4QXBek3W9G7hXcuvoTPbfVg+eKkkrvRQSjE93saZM07iknln8/ppiyteBmWsPT+dPRlc16cxEaE1dXCHziEJIKWisydDyfWIRyymNiWo0SjpYBeut5fcY48x+NBDFNevx+vrK/vhDeOQHqThcOjIcccx7ZprAhf+F0mwmY/99QZWdq3H0kMHjb8Z7jTv+h4IRVukicWt87lozlmc03EqU2LNTAZ0DeTI5G1MvZz7axzCmXNIAgDkbIc9fVlQirYaSpivFtw9e8g9/ji5xx+nuH49fm/vAZ0uhWFgTptG6i1voenSS9ETicpe66UsP177e27f+Ce2Z/fgSm+/7C9TM5gSa+ak1gWcPfMUzu04jY5E+6Tat1zRYU//IChob4zT8Apy+4oEeCmTdF1jRsvB9ajJAK+/H3vjRuzNm8stmIb8/OF584gsWlT1EirpUpYn9j7L2r7n2ZPvRSCYEW/j+OY5nNg6l9bI5Gwe7vo+O7sHcX2feCTE1OaGV3xJf1UC+L5iZ29ZFYqETKa1NBzgS62jjpqw5ZRid1+WvO1g6jozWhswjVe2XV/VwtN1QVsqji4ERcelJ52rr3QdNYneTIG87aAJQVsq9qrCPyICAEQsg5ZUDEH5Wbk3U6ivdh01hYFskXSuiACaGqLEIiPzlI3Yx5eMhWlMRFEKBrIF+rPF+qrXURPI5G36BgsoBQ2xME2HEb1wWC8+zQ1RUvEwCujLFBiok6COMRf+Ej3pPFIqElHrkP7+IzaCDzQ0oGsgy2ChhAAaE1FaktH6TtRRdfRni/QN5lEKYuEQU5sSaIfpoDlsAgxb2z3pPOm8jQAaomFaU7HD/uV11HEkkErRlymQztkoFImIRVtj/Ii8k0dEgOGboG8wz0C2PIiIZdKWio/LJJo6xg9cz6c7nSdvO+XDNzZ0+B5hmMIRE2AY6ZxNXyaPr8rlJloaYvuiSeuoI0jkiiV6MgVc10fTyur3aAM1R00AKCccdw/kKXkegnLoaXMySsio3wZ1BHDq+5L+wQLZQgkpFaah09YYIxYefWJ+IASAcvRdb6Y8SKUUhqGRioVJxsPomlbfxTqOSNcfzNsMZG1cz0cIiEdCtCRH9shVVQIMI1so0Zct4DjlkoUhUyeViNAQsepGch0jFvxc0SGdLWK7HigwTZ2mRCTwgMzACQDlxOqBrM1g3i4X2xXlArwNUYt41KqrRnUcwsCV5IolBgslHNdDKjB0QSJaftwyKpCfXhECDMPxfDI5m8FCCX+o6rSua0RDBvGoReRlNVrqmHzwfEnRcckXHAqOi+cNy4kgHrFIxcMVjUCuKAFeZLbPYL5EtljC8XyUAiHA0DXCpkHEMrFCBiFDR9e0SZF4MxmhAN+XuJ6P7XoUSy4lx8fzfaQCAZiGTjwaoiEaropLvSoEeFE1UhRLLtlCCdtx8Xy5b+JClG8HU9cwdB3D0DA0DV3X0DRBnRPjD75USCmH6vJLXE/i+j6+r1CqXO1ICDA0jfCQVhCzzKqW4qkqAV5+9dmOR8F2KbkujieRskwIUAjEvgWqYxyf+kMHnBraUyFA08oHnRUyiFrmmKrCY0aAly+S5/u4nsTx/HIjA1/iS4lUCilVXZLGITRNIIRA1zQMXSNkaJiGTsjQMXRtzHua1QwBXo0c5erIdRKMLwg0IWr+Bv9/GDN/xZ9azqYAAAAASUVORK5CYII="; // v0.9.42.2 Google 搜索图标用真实 PNG 地址

// 公开黑名单（免费公开查询）。weight：UCEPROTECT 按整段封、邻居连坐，只算半家。
// Spamhaus 拒绝公共解析器查询，单独标「无法检测」。
export const DNSBL_LISTS = [
  { name: "SpamCop", zone: "bl.spamcop.net", weight: 1 },
  { name: "UCEPROTECT L1", zone: "dnsbl-1.uceprotect.net", weight: 0.5 },
  { name: "Mailspike", zone: "bl.mailspike.net", weight: 1 },
  { name: "PSBL", zone: "psbl.surriel.com", weight: 1 },
  { name: "s5h", zone: "all.s5h.net", weight: 1 },
  // v0.9 借鉴 ip-quality-test DNSBL 清单（MIT）扩到 10 家
  { name: "DroneBL", zone: "dnsbl.dronebl.org", weight: 1 },
  { name: "Barracuda", zone: "b.barracudacentral.org", weight: 1 },
  { name: "GBUdb", zone: "truncate.gbudb.net", weight: 1 },
  { name: "blocklist.de", zone: "bl.blocklist.de", weight: 1 },
  { name: "Anonmails", zone: "spam.dnsbl.anonmails.de", weight: 1 },
  // v0.9.1 按 xykt/IPQuality ref/dnsbl.list（https://github.com/xykt/IPQuality）挑仍在维护的
  // 知名公开名单扩到 25 家；整段封/连坐类（UCEPROTECT/SORBS 等）权重减半防误伤。
  { name: "SORBS", zone: "dnsbl.sorbs.net", weight: 0.5 },
  { name: "SpamRATS", zone: "all.spamrats.com", weight: 1 },
  { name: "Hostkarma", zone: "blacklist.hostkarma.com", weight: 1 },
  { name: "JunkEmailFilter", zone: "black.junkemailfilter.com", weight: 1 },
  { name: "FabelSources", zone: "spamsources.fabel.dk", weight: 1 },
  { name: "Backscatterer", zone: "ips.backscatterer.org", weight: 0.5 },
  { name: "WPBL", zone: "db.wpbl.info", weight: 1 },
  { name: "NiX Spam", zone: "ix.dnsbl.manitu.net", weight: 1 },
  { name: "Spameatingmonkey", zone: "bl.spameatingmonkey.net", weight: 1 },
  { name: "ScientificSpam", zone: "bl.scientificspam.net", weight: 1 },
  { name: "Suomispam", zone: "bl.suomispam.net", weight: 1 },
  { name: "0spam", zone: "bl.0spam.org", weight: 1 },
  { name: "ZapBL", zone: "88.blocklist.zap", weight: 1 },
  { name: "invaluement", zone: "ivmsip.dnsbl.invaluement.com", weight: 1 },
  { name: "CASA CBL", zone: "cbl.abuseat.org", weight: 1 },
];

// ===== 纯函数（可单测）=====

export function isValidIPv4(ip) {
  if (typeof ip !== "string") return false;
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255);
}

export function isPrivateIPv4(ip) {
  if (!isValidIPv4(ip)) return false;
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 || a === 127 || a === 0 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

// IPv6 解析（改编自 ip-quality-test src/ip.mjs，MIT）：八组 16 位字，允许内嵌 IPv4 尾巴
export function v6words(s) {
  s = String(s || "").trim().toLowerCase();
  if (!/^[0-9a-f:.]+$/.test(s) || !s.includes(":") || s.length > 45) return null;
  let tail = [];
  const m = /^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(s);
  if (m) {
    if (!isValidIPv4(m[2])) return null;
    const o = m[2].split(".").map(Number);
    tail = [(o[0] << 8) | o[1], (o[2] << 8) | o[3]];
    s = m[1].endsWith("::") ? m[1] : m[1].slice(0, -1);
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const part = (h) => (h === "" ? [] : h.split(":"));
  const a = part(halves[0]), b = halves.length === 2 ? part(halves[1]) : [];
  if ([...a, ...b].some((w) => !/^[0-9a-f]{1,4}$/.test(w))) return null;
  const fill = 8 - tail.length - a.length - b.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return null;
  return [...a, ...Array(halves.length === 2 ? fill : 0).fill("0"), ...b]
    .map((w) => parseInt(w, 16)).concat(tail);
}

export function ipFamily(s) {
  s = String(s || "").trim();
  if (isValidIPv4(s)) return 4;
  return v6words(s) ? 6 : 0;
}

export function isValidIP(s) { return ipFamily(s) !== 0; }

// 公网地址判定（改编自 ip-quality-test isPublic，MIT）：私网/回环/链路本地/CGNAT/文档段等不查
export function isPublicIP(s) {
  const f = ipFamily(s);
  if (f === 4) {
    const [a, b, c] = String(s).trim().split(".").map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) ||
      (a === 192 && b === 0 && (c === 0 || c === 2)) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113));
  }
  if (f === 6) {
    const w = v6words(s);
    if ((w[0] & 0xe000) !== 0x2000) return false; // 只认全球单播 2000::/3
    if (w[0] === 0x2001 && w[1] === 0x0db8) return false; // 文档段
    if (w[0] === 0x2001 && w[1] < 0x0200) return false; // Teredo/基准/ORCHID 等特殊段
    if (w[0] === 0x2002) return false; // 6to4
    return true;
  }
  return false;
}

export function bandForScore(score) {
  if (score === null || score === undefined || Number.isNaN(score)) return "未检测";
  if (score <= 15) return "极度纯净";
  if (score <= 25) return "纯净";
  if (score <= 40) return "中性";
  if (score <= 50) return "轻微风险";
  if (score <= 70) return "稍高风险";
  return "极度风险";
}

// 解析 DoH 的 dns-json 响应：hit=命中 / miss=未命中 / unknown=查不了（绝不当干净）
export function parseDnsblResponse(json) {
  if (!json || typeof json.Status !== "number") return "unknown";
  if (json.Status === 3) return "miss"; // NXDOMAIN
  if (json.Status !== 0) return "unknown";
  const answers = Array.isArray(json.Answer) ? json.Answer : [];
  const aRecords = answers.filter((r) => r && r.type === 1 && typeof r.data === "string");
  if (aRecords.length === 0) return "miss";
  // 127.255.255.254 等是名单方拒绝查询的错误码，不是命中结论
  if (aRecords.every((r) => r.data.startsWith("127.255.255."))) return "unknown";
  if (aRecords.some((r) => r.data.startsWith("127."))) return "hit";
  return "unknown";
}

const EMBEDDED_DATACENTER_KEYWORDS = [
  "amazon", "google cloud", "google llc", "microsoft azure", "microsoft corporation", "digitalocean", "vultr", "linode",
  "ovh", "hetzner", "cloudflare", "oracle cloud", "alibaba cloud", "tencent cloud",
  // v0.6.4 多信号：常见托管/机房/CDN 运营商品牌（名称不含 hosting/cloud 也能识别；
  // 如 Akari Networks 台湾广播段曾因无关键词被判 0 分。品牌名单是通用规则，不写死单个 IP）
  "akari networks", "m247", "datacamp", "choopa", "colocrossing", "psychz", "quadranet",
  "contabo", "netcup", "leaseweb", "scaleway", "upcloud", "kamatera", "hostwinds",
  "servermania", "ionos", "akamai", "fastly", "gcore", "bunnycdn", "cdn77", "keycdn",
  "ucloud", "qingcloud", "baidu cloud", "huawei cloud", "volcengine", "bytedance cloud",
  // v0.9.18 自动审计补齐托管品牌（不用站长逐个报）：建站/云平台/CDN
  "hostinger", "godaddy", "bluehost", "hostgator", "dreamhost", "siteground", "kinsta",
  "wp engine", "vercel", "netlify", "heroku", "railway", "fly.io", "render", "digital ocean",
  "namesilo", "namecheap", "porkbun", "gandi", "aruba cloud", "timeweb", "selectel", "beget",
  "hosting", "datacenter", "data center", "data-center", "vps", "cloud server", "dedicated server",
  "机房", "托管", "云服务器",
];
// 已知托管/机房 ASN 小名单（公开 ASN 目录核对）：名称换马甲时 ASN 仍可识别。
const EMBEDDED_DATACENTER_ASNS = [
  38136, // Akari Networks
  9009, 212238, // M247 / Datacamp
  24940, 16276, 14061, 20473, 63949, // Hetzner / OVH / DigitalOcean / Vultr / Linode
  16509, 14618, 15169, 8075, 31898, // AWS / Google / Microsoft / Oracle
  45102, 132203, 13335, 20940, 54113, // Alibaba / Tencent / Cloudflare / Akamai / Fastly
  60068, 51167, 214961, // CDN77 / Contabo 等
  // v0.9.18 自动审计补齐已知托管 ASN（名称换马甲时 ASN 仍可识别）
  8560, 197540, 12876, 47583, 36352, 40676, 53667, 8100, 23470, 55286, // IONOS/netcup/Scaleway/Hostinger/ColoCrossing/Psychz/FranTech/QuadraNet/ReliableSite/ServerMania
  63949, 20473, 14061, 16276, 24940, 16509, 14618, 15169, 8075, 31898,
  45102, 132203, 13335, 20940, 54113, 9009, 212238, 38136,
];
// 短词用词边界匹配，避免误伤（如 org 名里恰好含 idc 字母串的普通单词）
const DATACENTER_WORDS = ["idc", "cloud", "server", "host"];

// 住宅推测（v0.6.2）：无 proxycheck 密钥时，凭已知宽带运营商名称/ASN 推测住宅属性。
// 这是启发式推测、不是权威判定，页面必须带「推测」；机房关键词永远优先，
// 避免 CHINANET-IDC、Comcast Business Hosting 这类混合名称被误判住宅。
const EMBEDDED_RESIDENTIAL_KEYWORDS = [
  "chinanet", "chinatelecom", "china telecom", "中国电信",
  "china unicom", "china169", "中国联通",
  "china mobile", "chinamobile", "cmnet", "中国移动",
  "china broadnet", "中国广电", "宽带", "broadband", "ftth", "fibre to the home", "fiber to the home",
  // 全球常见住宅宽带品牌：只收足够具体的名称，不用 Verizon/AT&T/Spectrum 等过宽单词
  "comcast", "xfinity", "charter communications", "cox communications",
  "verizon fios", "at&t internet", "frontier communications",
  "bt broadband", "virgin media", "sky broadband", "deutsche telekom",
  "rogers communications", "bell canada",
  // 日本家宽（v0.7.7 真机：SoftBank Corp. AS17676 家宽被判未检测）+ 全球运营商
  "softbank", "ntt docomo", "ocn", "kddi", "au hikari", "rakuten mobile",
  "orange france", "vodafone home", "telefonica", "movistar", "tim telecom italia",
  "kpn", "ziggo", "telenor", "telia", "swisscom", "proximus", "telstra", "optus",
  "sk broadband", "kt corporation", "lg uplus", "chunghwa telecom", "hinet", "hkbn", "hkt",
  // v0.9.18 自动审计补齐各国住宅宽带品牌（BIGLOBE 真机漏判后系统补，不逐 IP 手加）
  "biglobe", "so-net", "nuro", "ntt communications", "ntt east", "ntt west", "ocn",
  "singtel", "starhub", "myrepublic", "far eastone", "taiwan fixed network",
  "jio", "airtel broadband", "act fibernet", "tm net", "unifi", "maxis fibre",
  "pldt", "converge ict", "viettel", "fpt telecom", "vnpt", "true online", "ais fibre", "3bb",
  "indihome", "telkom indonesia", "first media", "biznet", "aussie broadband", "tpg telecom",
  "free sas", "bouygues telecom", "fastweb", "wind tre", "virgin media", "talktalk",
  "spectrum", "astound", "mediacom", "sparklight", "windstream", "centurylink", "lumen technologies",
  "telus", "shaw communications", "videotron", "claro", "vivo", "totalplay", "telmex",
];
// v0.9.18 住宅/移动 ASN 数据库（系统化，不逐 IP 手加）：ASN → 注册国。
// 覆盖中/日/韩/港台/东南亚/欧美澳主要接入运营商；只作「推测」依据，
// 同一 ASN 也可能含政企/移动用户，权威数据源投票（权重3）永远压过启发式（权重1）。
// 注册国同时用于原生/广播兜底与定位全挂时归属国推测（如 BIGLOBE AS2518 → JP）。
const EMBEDDED_RESIDENTIAL_ASN_COUNTRY = {
  // 中国：电信/联通/移动/广电接入网
  4134:"CN",4812:"CN",4809:"CN",134774:"CN",136199:"CN",140308:"CN",140309:"CN",
  4808:"CN",4837:"CN",9929:"CN",17816:"CN",56040:"CN",9808:"CN",58834:"CN",146788:"CN",
  // 日本：BIGLOBE/NTT OCN/SoftBank/KDDI/So-net 等家宽
  2518:"JP",4713:"JP",17676:"JP",2516:"JP",2527:"JP",7506:"JP",10010:"JP",18126:"JP",
  // 韩国/港台
  4766:"KR",9318:"KR",17858:"KR",3462:"TW",9674:"TW",18182:"TW",4760:"HK",10118:"HK",
  // 东南亚/南亚
  7473:"SG",4657:"SG",4773:"SG",4788:"MY",9534:"MY",55836:"IN",24560:"IN",9829:"IN",24309:"IN",
  7713:"ID",17974:"ID",7552:"VN",18403:"VN",45899:"VN",9931:"TH",23969:"TH",
  9299:"PH",4775:"PH",
  // 北美
  7922:"US",20115:"US",22773:"US",7018:"US",5650:"US",209:"US",7029:"US",6079:"US",30036:"US",19108:"US",
  812:"CA",577:"CA",852:"CA",6327:"CA",5769:"CA",
  // 欧洲
  3320:"DE",3209:"DE",3215:"FR",12322:"FR",5410:"FR",2856:"GB",5089:"GB",5607:"GB",13285:"GB",
  1136:"NL",9143:"NL",3352:"ES",12430:"ES",3269:"IT",12874:"IT",1267:"IT",
  2119:"NO",3303:"CH",5432:"BE",8473:"SE",
  // 大洋洲/拉美/非洲
  1221:"AU",7474:"AU",7545:"AU",4764:"AU",18881:"BR",28573:"BR",7738:"BR",8151:"MX",17072:"MX",5713:"ZA",
};
// 移动网络 ASN（推测）：与住宅分开显示移动IP，权威源判定优先
const EMBEDDED_MOBILE_ASN_COUNTRY = {
  9605:"JP",9371:"JP",9644:"KR",21928:"US",20057:"US",22394:"US",
  25135:"GB",12576:"GB",35228:"GB",29975:"ZA",16637:"ZA",
};
const EMBEDDED_MOBILE_KEYWORDS = [
  "ntt docomo", "docomo", "rakuten mobile", "taiwan mobile", "sk telecom",
  "t-mobile", "verizon wireless", "at&t mobility", "vodafone mobile", "ee mobile",
  "smartone", "csl mobile", "globe telecom", "smart communications",
];

// v0.9.19 ASN 名单自动更新：名单抽到仓库 asn-lists.json，Worker 每日从 GitHub raw 拉取，
// KV/内存缓存 24 小时；拉取/校验失败回退内嵌名单，检测不中断。更新名单只改 JSON 并推仓库，
// 已部署 Worker 次日自动生效，不用站长逐个报、不用覆盖代码。ASN_LISTS_URL 可改指自有仓库，
// ASN_LISTS_DISABLE=1 可关自动更新（只用内嵌）。
export const ASN_LISTS_URL_DEFAULT = "https://raw.githubusercontent.com/KJGX66F/IPGo/main/asn-lists.json";
export const ASN_LISTS_TTL_MS = 24 * 60 * 60 * 1000;
const ASN_LISTS_RETRY_MS = 60 * 60 * 1000; // 拉取失败 1 小时后再试，不每查必拉
export function embeddedAsnLists() {
  return {
    schemaVersion: 1,
    residential: { ...EMBEDDED_RESIDENTIAL_ASN_COUNTRY },
    mobile: { ...EMBEDDED_MOBILE_ASN_COUNTRY },
    datacenter: [...new Set(EMBEDDED_DATACENTER_ASNS)].sort((a, b) => a - b),
    residentialKeywords: [...EMBEDDED_RESIDENTIAL_KEYWORDS],
    mobileKeywords: [...EMBEDDED_MOBILE_KEYWORDS],
    datacenterKeywords: [...EMBEDDED_DATACENTER_KEYWORDS],
  };
}
function cleanAsnCountryMap(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(k);
    if (!Number.isInteger(n) || n <= 0 || n > 4294967295) return null;
    if (typeof v !== "string" || !/^[A-Z]{2}$/.test(v)) return null;
    out[n] = v;
  }
  return out;
}
function cleanKeywords(raw) {
  if (!Array.isArray(raw) || raw.length > 2000) return null;
  const out = [];
  for (const s of raw) {
    if (typeof s !== "string" || !s.trim() || s.length > 80) return null;
    const v = s.trim().toLowerCase();
    if (!out.includes(v)) out.push(v);
  }
  return out;
}
// 校验远程名单：结构/类型/最小规模不过关整份拒绝（防截断/被改坏的名单把判定打崩），回退内嵌。
export function normalizeAsnLists(raw) {
  if (!raw || typeof raw !== "object" || raw.schemaVersion !== 1) return null;
  const residential = cleanAsnCountryMap(raw.residential);
  const mobile = cleanAsnCountryMap(raw.mobile);
  if (!residential || !mobile) return null;
  if (!Array.isArray(raw.datacenter) || raw.datacenter.length > 100000) return null;
  const datacenter = [];
  for (const n of raw.datacenter) {
    if (!Number.isInteger(n) || n <= 0 || n > 4294967295) return null;
    if (!datacenter.includes(n)) datacenter.push(n);
  }
  const residentialKeywords = cleanKeywords(raw.residentialKeywords);
  const mobileKeywords = cleanKeywords(raw.mobileKeywords);
  const datacenterKeywords = cleanKeywords(raw.datacenterKeywords);
  if (!residentialKeywords || !mobileKeywords || !datacenterKeywords) return null;
  if (Object.keys(residential).length < 50 || Object.keys(mobile).length < 5 || datacenter.length < 20) return null;
  if (residentialKeywords.length < 20 || datacenterKeywords.length < 20) return null;
  return { schemaVersion: 1, updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null,
    residential, mobile, datacenter, residentialKeywords, mobileKeywords, datacenterKeywords };
}
let activeAsnLists = embeddedAsnLists();
let asnListsState = { source: "embedded", fetchedAt: 0, nextRetryAt: 0, updatedAt: null };
function applyAsnLists(lists, source, fetchedAt) {
  activeAsnLists = lists;
  asnListsState = { source, fetchedAt: fetchedAt || Date.now(), nextRetryAt: 0, updatedAt: lists.updatedAt || null };
  return { lists, source, fetchedAt: asnListsState.fetchedAt, updatedAt: asnListsState.updatedAt };
}
export function asnListsInfo() {
  return { source: asnListsState.source, updatedAt: asnListsState.updatedAt,
    fetchedAt: asnListsState.fetchedAt ? new Date(asnListsState.fetchedAt).toISOString() : null,
    residential: Object.keys(activeAsnLists.residential).length,
    mobile: Object.keys(activeAsnLists.mobile).length,
    datacenter: activeAsnLists.datacenter.length };
}
export function resetAsnListsCache() {
  activeAsnLists = embeddedAsnLists();
  asnListsState = { source: "embedded", fetchedAt: 0, nextRetryAt: 0, updatedAt: null };
}
export async function loadAsnLists(env, fetchFn, now) {
  const t = now || Date.now();
  if (env && String(env.ASN_LISTS_DISABLE || "") === "1") {
    if (asnListsState.source !== "embedded") resetAsnListsCache();
    return { lists: activeAsnLists, source: "embedded", fetchedAt: 0, updatedAt: null };
  }
  if (asnListsState.fetchedAt && t - asnListsState.fetchedAt < ASN_LISTS_TTL_MS) {
    return { lists: activeAsnLists, source: asnListsState.source, fetchedAt: asnListsState.fetchedAt, updatedAt: asnListsState.updatedAt };
  }
  if (t < asnListsState.nextRetryAt) {
    return { lists: activeAsnLists, source: asnListsState.source, fetchedAt: asnListsState.fetchedAt, updatedAt: asnListsState.updatedAt };
  }
  // KV 里有 24 小时内的名单直接用，不重复拉 GitHub
  if (env && env.CACHE_KV) {
    try {
      const raw = await env.CACHE_KV.get("asn-lists:v1");
      if (raw) {
        const saved = JSON.parse(raw);
        const lists = saved && normalizeAsnLists(saved.lists);
        if (lists && saved.fetchedAt && t - saved.fetchedAt < ASN_LISTS_TTL_MS) {
          return applyAsnLists(lists, "kv", saved.fetchedAt);
        }
      }
    } catch { /* KV 异常继续拉远程 */ }
  }
  const url = env && typeof env.ASN_LISTS_URL === "string" && /^https:\/\//.test(env.ASN_LISTS_URL)
    ? env.ASN_LISTS_URL : ASN_LISTS_URL_DEFAULT;
  const remote = normalizeAsnLists(await fetchJson(fetchFn || fetch, url,
    { headers: { accept: "application/json" } }, 1500).catch(() => null));
  if (remote) {
    const applied = applyAsnLists(remote, "github", t);
    if (env && env.CACHE_KV) {
      try { await env.CACHE_KV.put("asn-lists:v1", JSON.stringify({ fetchedAt: t, lists: remote }), { expirationTtl: 172800 }); } catch { /* 忽略 */ }
    }
    return applied;
  }
  // 拉取/校验失败：回退内嵌名单，1 小时后再试
  activeAsnLists = embeddedAsnLists();
  asnListsState = { source: "embedded", fetchedAt: 0, nextRetryAt: t + ASN_LISTS_RETRY_MS, updatedAt: null };
  return { lists: activeAsnLists, source: "embedded", fetchedAt: 0, updatedAt: null };
}

export function asnCountry(asn) {
  const n = asnNumber(asn);
  if (n === null) return null;
  return activeAsnLists.residential[n] || activeAsnLists.mobile[n] || null;
}

function asnNumber(asn) {
  if (typeof asn === "number" && Number.isFinite(asn)) return asn;
  const m = String(asn || "").match(/(?:^|\b)AS\s*(\d+)\b/i) || String(asn || "").match(/^\s*(\d+)\s*$/);
  return m ? Number(m[1]) : null;
}

// 凭运营商名称/ASN 做启发式判定；猜不到就返回 unknown，不冒充权威判定。
// 真机回归（2026-12-18）：ASN 名称字面就是「IDC」曾漏判；广东 CHINANET AS140309
// 因只认机房关键词而显示 IP属性未检测。机房优先，住宅其次。
export function classifyByOrg(orgText, asn) {
  const t = typeof orgText === "string" ? orgText.toLowerCase() : "";
  if (t && activeAsnLists.datacenterKeywords.some((k) => t.includes(k))) return "datacenter-suspected";
  if (t && DATACENTER_WORDS.some((w) => new RegExp("\\b" + w + "\\b").test(t))) return "datacenter-suspected";
  const n = asnNumber(asn) ?? asnNumber(orgText);
  if (n !== null && activeAsnLists.datacenter.includes(n)) return "datacenter-suspected";
  if (n !== null && Object.prototype.hasOwnProperty.call(activeAsnLists.mobile, n)) return "mobile-suspected";
  if (n !== null && Object.prototype.hasOwnProperty.call(activeAsnLists.residential, n)) return "residential-suspected";
  if (t && activeAsnLists.mobileKeywords.some((k) => t.includes(k))) return "mobile-suspected";
  if (t && activeAsnLists.residentialKeywords.some((k) => t.includes(k))) return "residential-suspected";
  return "unknown";
}

// 定位推测兜底（v0.7.4 真机）：填了 proxycheck 后国内卡仍 85*——定位源全挂时
// 网段名明明写着 CHINANET-GD，归属地却未检测、还被数据封顶压到 85。
// 运营商/网段名带省份代码或省份名时推测归属地，来源明确标注「推测」，不冒充定位源。
const CN_PROVINCE_CODES = {
  GD: "Guangdong", BJ: "Beijing", SH: "Shanghai", TJ: "Tianjin", CQ: "Chongqing",
  HE: "Hebei", NM: "Inner Mongolia", LN: "Liaoning", JL: "Jilin", HL: "Heilongjiang",
  JS: "Jiangsu", ZJ: "Zhejiang", AH: "Anhui", FJ: "Fujian", JX: "Jiangxi",
  SD: "Shandong", HA: "Henan", HB: "Hubei", GX: "Guangxi", SC: "Sichuan",
  GZ: "Guizhou", YN: "Yunnan", XZ: "Tibet", GS: "Gansu", QH: "Qinghai",
  NX: "Ningxia", XJ: "Xinjiang", HI: "Hainan",
};
const CN_PROVINCE_NAMES = [
  ["guangdong", "Guangdong"], ["广东", "Guangdong"], ["beijing", "Beijing"], ["北京", "Beijing"],
  ["shanghai", "Shanghai"], ["上海", "Shanghai"], ["tianjin", "Tianjin"], ["天津", "Tianjin"],
  ["chongqing", "Chongqing"], ["重庆", "Chongqing"], ["zhejiang", "Zhejiang"], ["浙江", "Zhejiang"],
  ["jiangsu", "Jiangsu"], ["江苏", "Jiangsu"], ["sichuan", "Sichuan"], ["四川", "Sichuan"],
  ["hunan", "Hunan"], ["湖南", "Hunan"], ["hubei", "Hubei"], ["湖北", "Hubei"],
  ["henan", "Henan"], ["河南", "Henan"], ["hebei", "Hebei"], ["河北", "Hebei"],
  ["shandong", "Shandong"], ["山东", "Shandong"], ["fujian", "Fujian"], ["福建", "Fujian"],
  ["anhui", "Anhui"], ["安徽", "Anhui"], ["jiangxi", "Jiangxi"], ["江西", "Jiangxi"],
  ["liaoning", "Liaoning"], ["辽宁", "Liaoning"], ["shaanxi", "Shaanxi"], ["陕西", "Shaanxi"],
  ["shanxi", "Shanxi"], ["山西", "Shanxi"], ["yunnan", "Yunnan"], ["云南", "Yunnan"],
  ["guizhou", "Guizhou"], ["贵州", "Guizhou"], ["guangxi", "Guangxi"], ["广西", "Guangxi"],
  ["hainan", "Hainan"], ["海南", "Hainan"], ["xinjiang", "Xinjiang"], ["新疆", "Xinjiang"],
];
const CN_ISP_HINTS = ["chinanet", "chinatelecom", "china telecom", "中国电信",
  "china unicom", "china169", "中国联通", "china mobile", "chinamobile", "cmnet", "中国移动",
  "china broadnet", "中国广电"];
// 网段名国家/城市代码推测（v0.8.5 真机）：IPv6 Akari 新加坡段定位源全挂，
// 网段名明明写着 AKARI-SG-SGP-01，归属地却未检测、原生/广播判不了、纯净度 70*。
// 托管商网段名惯例：品牌-国家代码-城市机场代码-序号（如 AKARI-TW-TPE2-01、
// AKARI-HK-HKG-01）。只认全大写连字符网段名里的白名单代码，普通英文词组
// （Data-Center 等小写）不触发；推测结果明确标注「网段名推测」，不冒充定位源。
const NETNAME_COUNTRIES = {
  SG: ["Singapore", "Asia/Singapore"], TW: ["Taiwan", "Asia/Taipei"],
  HK: ["Hong Kong", "Asia/Hong_Kong"], MO: ["Macau", "Asia/Macau"],
  JP: ["Japan", "Asia/Tokyo"], KR: ["South Korea", "Asia/Seoul"],
  CN: ["China", "Asia/Shanghai"], US: ["United States", "America/New_York"],
  CA: ["Canada", "America/Toronto"], GB: ["United Kingdom", "Europe/London"],
  DE: ["Germany", "Europe/Berlin"], NL: ["Netherlands", "Europe/Amsterdam"],
  FR: ["France", "Europe/Paris"], ES: ["Spain", "Europe/Madrid"],
  PL: ["Poland", "Europe/Warsaw"], SE: ["Sweden", "Europe/Stockholm"],
  FI: ["Finland", "Europe/Helsinki"], DK: ["Denmark", "Europe/Copenhagen"],
  CH: ["Switzerland", "Europe/Zurich"], CZ: ["Czechia", "Europe/Prague"],
  RO: ["Romania", "Europe/Bucharest"], BG: ["Bulgaria", "Europe/Sofia"],
  HU: ["Hungary", "Europe/Budapest"], GR: ["Greece", "Europe/Athens"],
  PT: ["Portugal", "Europe/Lisbon"], IE: ["Ireland", "Europe/Dublin"],
  AT: ["Austria", "Europe/Vienna"], IT: ["Italy", "Europe/Rome"],
  BE: ["Belgium", "Europe/Brussels"], NO: ["Norway", "Europe/Oslo"],
  AU: ["Australia", "Australia/Sydney"], NZ: ["New Zealand", "Pacific/Auckland"],
  IN: ["India", "Asia/Kolkata"], ID: ["Indonesia", "Asia/Jakarta"],
  MY: ["Malaysia", "Asia/Kuala_Lumpur"], TH: ["Thailand", "Asia/Bangkok"],
  VN: ["Vietnam", "Asia/Ho_Chi_Minh"], PH: ["Philippines", "Asia/Manila"],
  KH: ["Cambodia", "Asia/Phnom_Penh"], MM: ["Myanmar", "Asia/Yangon"],
  AE: ["United Arab Emirates", "Asia/Dubai"], TR: ["Turkey", "Europe/Istanbul"],
  IL: ["Israel", "Asia/Jerusalem"], SA: ["Saudi Arabia", "Asia/Riyadh"],
  QA: ["Qatar", "Asia/Qatar"], PK: ["Pakistan", "Asia/Karachi"],
  BD: ["Bangladesh", "Asia/Dhaka"], LK: ["Sri Lanka", "Asia/Colombo"],
  RU: ["Russia", "Europe/Moscow"], UA: ["Ukraine", "Europe/Kyiv"],
  BR: ["Brazil", "America/Sao_Paulo"], MX: ["Mexico", "America/Mexico_City"],
  AR: ["Argentina", "America/Argentina/Buenos_Aires"], CL: ["Chile", "America/Santiago"],
  CO: ["Colombia", "America/Bogota"], PE: ["Peru", "America/Lima"],
  ZA: ["South Africa", "Africa/Johannesburg"], EG: ["Egypt", "Africa/Cairo"],
  NG: ["Nigeria", "Africa/Lagos"], KE: ["Kenya", "Africa/Nairobi"],
};
// 城市机场代码 → [国家代码, 城市]（网段名常见写法，TPE2 这类带数字尾巴先剥数字）
const NETNAME_CITIES = {
  SGP: ["SG", "Singapore"], TPE: ["TW", "Taipei"], HKG: ["HK", "Hong Kong"],
  NRT: ["JP", "Tokyo"], HND: ["JP", "Tokyo"], KIX: ["JP", "Osaka"],
  ICN: ["KR", "Seoul"], PEK: ["CN", "Beijing"], PKX: ["CN", "Beijing"],
  PVG: ["CN", "Shanghai"], SHA: ["CN", "Shanghai"], CAN: ["CN", "Guangzhou"],
  SZX: ["CN", "Shenzhen"], LAX: ["US", "Los Angeles"], SJC: ["US", "San Jose"],
  SFO: ["US", "San Francisco"], SEA: ["US", "Seattle"], ORD: ["US", "Chicago"],
  DFW: ["US", "Dallas"], IAD: ["US", "Ashburn"], JFK: ["US", "New York"],
  EWR: ["US", "New York"], ATL: ["US", "Atlanta"], MIA: ["US", "Miami"],
  DEN: ["US", "Denver"], PHX: ["US", "Phoenix"], LHR: ["GB", "London"],
  FRA: ["DE", "Frankfurt"], MUC: ["DE", "Munich"], AMS: ["NL", "Amsterdam"],
  CDG: ["FR", "Paris"], MAD: ["ES", "Madrid"], WAW: ["PL", "Warsaw"],
  ARN: ["SE", "Stockholm"], ZRH: ["CH", "Zurich"], VIE: ["AT", "Vienna"],
  PRG: ["CZ", "Prague"], SYD: ["AU", "Sydney"], MEL: ["AU", "Melbourne"],
  YYZ: ["CA", "Toronto"], YVR: ["CA", "Vancouver"], BOM: ["IN", "Mumbai"],
  DEL: ["IN", "Delhi"], BLR: ["IN", "Bengaluru"], CGK: ["ID", "Jakarta"],
  KUL: ["MY", "Kuala Lumpur"], BKK: ["TH", "Bangkok"], HAN: ["VN", "Hanoi"],
  SGN: ["VN", "Ho Chi Minh City"], MNL: ["PH", "Manila"], DXB: ["AE", "Dubai"],
  IST: ["TR", "Istanbul"], GRU: ["BR", "Sao Paulo"], JNB: ["ZA", "Johannesburg"],
};
export function inferLocationFromNetname(text) {
  const raw = String(text || "");
  // 只认全大写连字符/下划线网段名 token（如 AKARI-SG-SGP-01），避免普通词组误触发
  const tokens = raw.match(/[A-Z][A-Z0-9]*(?:[-_][A-Z0-9]+)+/g) || [];
  for (const token of tokens) {
    const segs = token.split(/[-_]/).map((x) => x.replace(/\d+$/, ""));
    let cc = null, city = null;
    for (let i = 1; i < segs.length; i++) {
      const hit = NETNAME_CITIES[segs[i]];
      if (hit) { cc = hit[0]; city = hit[1]; break; }
    }
    // 显式国家代码段优先定国家；与城市代码同国时保留城市，异国时丢城市只认国家段
    for (let i = 1; i < segs.length; i++) {
      if (NETNAME_COUNTRIES[segs[i]]) {
        if (cc && cc !== segs[i]) city = null;
        cc = segs[i];
        break;
      }
    }
    if (!cc) continue;
    const [country, timezone] = NETNAME_COUNTRIES[cc];
    return {
      country, countryCode: cc, region: city, city,
      timezone, asn: null, org: null, isp: null,
      latitude: null, longitude: null, inferred: true,
      source: "网段名推测（" + token + "）",
    };
  }
  return null;
}
export function inferLocationFromOrg(orgText, asn) {
  const raw = String(orgText || "");
  if (!raw.trim()) return null;
  const lower = raw.toLowerCase();
  const isCnIsp = CN_ISP_HINTS.some((k) => lower.includes(k));
  let region = null, hint = null;
  // 省份代码只认 -GD / _GD / 空格GD 这类网段名写法，避免普通单词里的字母串误判
  const codeMatch = raw.match(/[-_\s](GD|BJ|SH|TJ|CQ|HE|NM|LN|JL|HL|JS|ZJ|AH|FJ|JX|SD|HA|HB|GX|SC|GZ|YN|XZ|GS|QH|NX|XJ|HI)(?=$|[-_\s\d])/);
  if (codeMatch && (isCnIsp || /net|telecom|unicom|mobile/i.test(raw))) {
    region = CN_PROVINCE_CODES[codeMatch[1]];
    hint = codeMatch[0].trim();
  }
  if (!region) {
    const hit = CN_PROVINCE_NAMES.find(([k]) => lower.includes(k));
    if (hit && (isCnIsp || /province|省|市/.test(lower))) { region = hit[1]; hint = hit[0]; }
  }
  if (region || isCnIsp) {
    return {
      country: "China", countryCode: "CN", region, city: null,
      timezone: "Asia/Shanghai", asn: null, org: null, isp: null,
      latitude: null, longitude: null, inferred: true,
      source: "运营商/网段名推测" + (hint ? "（" + hint + "）" : ""),
    };
  }
  const byNetname = inferLocationFromNetname(raw);
  if (byNetname) return byNetname;
  // v0.9.18 定位源全挂兜底：住宅/移动 ASN 注册国推测归属国（无城市，不编）
  const cc = asnCountry(asn) || asnCountry(raw);
  if (cc && NETNAME_COUNTRIES[cc]) {
    const [country, timezone] = NETNAME_COUNTRIES[cc];
    return { country, countryCode: cc, region: null, city: null, timezone,
      asn: null, org: null, isp: null, latitude: null, longitude: null, inferred: true,
      source: "运营商 ASN 注册国推测（" + cc + "）" };
  }
  return null;
}

// ===== 评分 v0.2：风险百分比 0-100，越低越纯净 =====
// 防误判设计改编自 ip-quality-test score.mjs（MIT）并翻转口径：
// ① 单一来源的标记只算一半分（一个来源的误判不该扣满分）；
// ② 匿名出口标记与上游风险分互相印证才扣满，且只取较大者防重复扣分；
// ③ 黑名单等级封顶：命中 1 家起码「中性」，命中 2 家起码「轻微风险」；
// ④ UCEPROTECT 整段连坐只算半家；⑤ 置信度按来源数/风险来源数/是否分歧分高·中·低。
// signals 里 null/undefined = 未检测，不扣分也不装干净。
export function scoreSignals(signals) {
  const s = signals || {};
  const deductions = [];
  const add = (item, points, evidence) => {
    points = Math.round(points);
    if (points > 0) deductions.push({ item, points, evidence });
  };

  // 机房/托管：+25。datacenterVotes={yes,of} 表示几个来源里几个说是机房，多来源按同意比例折算；
  // 单一来源（含名称启发式命中 IDC/hosting 等明确关键词）按 +25 计——真机教训：
  // ASN 名称字面写着 IDC 还只扣一半甚至漏判，会给出误导性的低分。
  if (s.datacenter === true) {
    const v = s.datacenterVotes || { yes: 1, of: 1 };
    const factor = v.of > 1 ? Math.max(v.yes, 1) / v.of : 1;
    add("机房/托管网络", 25 * factor,
      (s.datacenterEvidence || "数据源判定为机房/托管") +
      (v.of > 1 ? "（" + v.yes + "/" + v.of + " 个来源判定机房）" : ""));
  }

  // 匿名出口：Tor +40，VPN/代理 +30（满分）。本站匿名判定只有一个权威来源（proxycheck），
  // 单标记先半价；上游风险分 ≥50 互相印证时扣满。风险分本身 ×0.3 折算（单来源再半价 → ×0.15），
  // 与标记分取较大者，避免同一件事重复扣分。
  let anonBase = 0;
  const anonEvidence = [];
  if (s.tor === true) { anonBase = Math.max(anonBase, 40); anonEvidence.push("Tor 出口节点"); }
  if (s.vpn === true) { anonBase = Math.max(anonBase, 30); anonEvidence.push("VPN 出口"); }
  if (s.proxy === true) { anonBase = Math.max(anonBase, 30); anonEvidence.push("代理出口"); }
  const risk = typeof s.upstreamRisk === "number" ? s.upstreamRisk : null;
  let anonPoints = 0;
  if (anonBase > 0) {
    const corroborated = risk !== null && risk >= 50;
    anonPoints = corroborated ? anonBase : anonBase * 0.5;
    anonEvidence.push(corroborated
      ? "proxycheck 风险分 " + risk + " 互相印证，扣满分"
      : "单一来源标记，半价计分");
  }
  if (risk !== null) {
    const riskPoints = risk * 0.3 * 0.5; // 单一风险来源半价
    if (riskPoints > anonPoints) {
      anonPoints = riskPoints;
      anonEvidence.push("proxycheck 风险分 " + risk + "（×0.15 折算，单来源半价）");
    } else if (anonBase === 0 && riskPoints > 0) {
      anonEvidence.push("proxycheck 风险分 " + risk + "（×0.15 折算）");
    }
  }
  // v0.8.1 住宅原生 IP 单源代理标记封顶：家宽被单家数据源误报/共享出口标记时，
  // 同源风险分不算第二源印证，匿名扣分最高 15，须第二源确认才扣满 30。
  const singleSourceResidential = s.residentialNative === true && (s.anonSourceCount || 0) < 2 && s.tor !== true;
  if (singleSourceResidential && anonPoints > 15) {
    anonPoints = 15;
    anonEvidence.push("住宅原生 IP 仅单源标记，疑似共享/住宅代理（单源），匿名扣分封顶 15，待第二源印证");
  }
  // v0.9.2 住宅原生防误扣审计：真机广东电信住宅原生纯净度 100→74（风险 26），
  // 正是黑名单扩到 25 家后动态住宅段名单（SpamRATS/SORBS 等按段收录家宽）命中
  // 触发「命中 1 家等级封顶中性 26」硬抬分。住宅原生 + 单源代理标记 + 段名单命中
  // 未经多源印证时，匿名+黑名单合计封顶 10，且不触发等级封顶硬抬。
  // 印证定义：≥2 个匿名源同时标记，或黑名单加权 ≥3 家。
  const blWeighted = typeof s.blacklistWeighted === "number"
    ? s.blacklistWeighted
    : (typeof s.blacklistHits === "number" ? s.blacklistHits : 0);
  const residentialGuard = s.residentialNative === true && s.tor !== true;
  const corroborated = (s.anonSourceCount || 0) >= 2 || blWeighted >= 3;
  let blPoints = blWeighted > 0 ? Math.min(blWeighted * 15, 30) : 0;
  const guardNote = "住宅原生 IP 未经多源印证（匿名源 " + (s.anonSourceCount || 0) +
    " 个、黑名单加权 " + blWeighted + " 家；动态住宅段名单按段收录家宽不等于滥用），匿名+黑名单合计封顶 10";
  if (residentialGuard && !corroborated && anonPoints + blPoints > 10) {
    const scale = 10 / (anonPoints + blPoints);
    anonPoints = Math.round(anonPoints * scale);
    blPoints = 10 - anonPoints;
    anonEvidence.push(guardNote);
  }
  if (s.anonEvidenceDetail) anonEvidence.push(s.anonEvidenceDetail);
  add(singleSourceResidential && anonBase > 0 ? "疑似共享/住宅代理（单源）" : "匿名出口/风险分",
    anonPoints, anonEvidence.join("；"));

  // 黑名单：每家 +15（UCEPROTECT 半家 +8），上限 +30；证据逐家列名，不写死不笼统
  if (blWeighted > 0) {
    const names = Array.isArray(s.blacklistHitNames) && s.blacklistHitNames.length
      ? "命中：" + s.blacklistHitNames.join("、") + "；" : "";
    add("黑名单命中", blPoints,
      names + "加权 " + blWeighted + " 家，每家 +15、整段封类半家，上限 +30" +
      (residentialGuard && !corroborated ? "；" + guardNote : ""));
  }

  if (s.broadcast === true) {
    add("广播 IP", 10, s.broadcastEvidence || "注册国与定位国不一致");
  }

  let score = deductions.reduce((sum, d) => sum + d.points, 0);

  // 等级封顶（翻转版）：黑名单命中不许评「纯净」以上
  const caps = [];
  const hits = typeof s.blacklistHits === "number" ? s.blacklistHits : 0;
  // v0.9.2 住宅原生未印证时不硬抬等级（段名单连坐不等于滥用），印证后照常封顶
  if (residentialGuard && !corroborated && hits >= 1) {
    caps.push("住宅原生黑名单命中 " + hits + " 家未经多源印证，不触发等级封顶硬抬，匿名+黑名单合计封顶 10");
  } else if (hits >= 2 && score < 41) {
    caps.push("命中 " + hits + " 家黑名单，等级封顶为「轻微风险」起");
    add("等级封顶调整", 41 - score, caps[caps.length - 1]);
    score = 41;
  } else if (hits >= 1 && score < 26) {
    caps.push("命中黑名单，等级封顶为「中性」起");
    add("等级封顶调整", 26 - score, caps[caps.length - 1]);
    score = 26;
  }

  score = Math.max(0, Math.min(100, score));

  // 置信度：来源太少或没有风险来源 → 低；来源分歧或只有单来源标记 → 中；其余 → 高
  const answered = typeof s.sourcesAnswered === "number" ? s.sourcesAnswered : 0;
  const riskSources = typeof s.riskSources === "number" ? s.riskSources : 0;
  let confidence = "高";
  if (answered < 3 || riskSources < 1) confidence = "低";
  else if (s.disagreement || anonBase > 0 && !(risk !== null && risk >= 50)) confidence = "中";

  return { score, band: bandForScore(score), deductions, caps, confidence };
}

// ===== 上游数据（fetch 可注入，测试用 mock，不依赖真实网络）=====

// 上游请求头（v0.2.2）：部分免费 API 对 Worker 默认 UA 直接 403/限流，带浏览器式 UA + JSON Accept 提高通过率
const UPSTREAM_HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  accept: "application/json",
};

// 带诊断信息的上游请求：/api/debug 靠它区分 403 封机房出口 / 429 限流 / 超时，不再靠猜
export async function fetchJsonDetailed(fetchFn, url, options, timeoutMs) {
  const started = Date.now();
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 3500) : null;
  const headers = { ...UPSTREAM_HEADERS, ...((options && options.headers) || {}) };
  try {
    const res = await fetchFn(url, { ...(options || {}), headers, signal: ctrl ? ctrl.signal : undefined });
    const status = res && typeof res.status === "number" ? res.status : null;
    if (!res || !res.ok) {
      return { data: null, status, error: status ? "HTTP_" + status : "NoResponse", latencyMs: Date.now() - started };
    }
    try {
      const data = await res.json();
      return { data, status, error: null, latencyMs: Date.now() - started };
    } catch {
      return { data: null, status, error: "InvalidJSON", latencyMs: Date.now() - started };
    }
  } catch (e) {
    return { data: null, status: null, error: (e && e.name) || "FetchError", latencyMs: Date.now() - started };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchJson(fetchFn, url, options, timeoutMs) {
  const r = await fetchJsonDetailed(fetchFn, url, options, timeoutMs);
  return r.data;
}

// 定位多源（v0.2.1 真机教训）：ipwho.is 在 Worker 共享出口上被限流时整站没定位，
// 备用源必须商用干净——freeipapi.com 免费档明示可商用（60 次/分钟/IP），ipapi.is 免费档
// 明示可商用（无密钥 30 次/天，只作最后兜底）。db-ip 免费 API / ipapi.co 试用 / geojs
// 商用条款不明确，未采用。每源 4 秒超时，失败快速切下一家。
// 经纬度校验（v0.3 地图背景用）：数据源给的坐标不可信到能直接拼 URL，先验范围
export function validCoords(lat, lon) {
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  if (la < -85 || la > 85 || lo < -180 || lo > 180) return null;
  if (la === 0 && lo === 0) return null; // 0,0 多半是数据源没给坐标的占位
  return { latitude: la, longitude: lo };
}

// ipapi.is 兜底源只给英文国名、不给 country_code（2026-12-18 线上 v0.2.1 实测：
// 8.8.8.8 经它返回 countryCode=null，国旗/原生判定/环境一致性全断）。用 Intl 反查
// ISO 代码，常见别名（Hong Kong 等）单独映射；查不到如实 null，不猜。
const COUNTRY_NAME_ALIASES = {
  "hong kong": "HK", "macau": "MO", "macao": "MO", "taiwan": "TW",
  "south korea": "KR", "korea": "KR", "north korea": "KP",
  "united states of america": "US", "usa": "US", "uk": "GB",
  "russia": "RU", "vietnam": "VN", "iran": "IR", "syria": "SY",
  "laos": "LA", "brunei": "BN", "moldova": "MD", "tanzania": "TZ",
  "venezuela": "VE", "bolivia": "BO", "czech republic": "CZ",
  "turkey": "TR", "palestine": "PS", "ivory coast": "CI",
};
let countryNameToCode = null;
export function countryCodeFromName(name) {
  if (!name || typeof name !== "string") return null;
  const key = name.trim().toLowerCase();
  if (COUNTRY_NAME_ALIASES[key]) return COUNTRY_NAME_ALIASES[key];
  if (!countryNameToCode) {
    countryNameToCode = new Map();
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        try { countryNameToCode.set(dn.of(code).toLowerCase(), code); } catch {}
      }
    } catch {}
  }
  return countryNameToCode.get(key) || null;
}

// v0.8.1 多源定位并行（学 IPPure 定位清单口径，代码原创）：三家定位源同时查、
// 逐家列出结果，国家多数决选定位；一家失败/限流不再整站没定位。
// 注：ipapi.is 无密钥 30 次/天额度小，超限时该行如实标未检测，多数决靠其余源。
async function fetchLocIpwhois(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://ipwho.is/" + encodeURIComponent(ip), null, 2500);
  if (!j || j.success === false || !(j.country_code || j.country)) return null;
  const conn = j.connection || {};
  return {
    country: j.country || null, countryCode: j.country_code || countryCodeFromName(j.country),
    region: j.region || null, city: j.city || null,
    timezone: (j.timezone && j.timezone.id) || null,
    asn: conn.asn ? "AS" + conn.asn : null, org: conn.org || null, isp: conn.isp || null,
    ...(validCoords(j.latitude, j.longitude) || { latitude: null, longitude: null }),
    source: "ipwhois.io",
  };
}
async function fetchLocFreeipapi(ip, fetchFn) {
  const f = await fetchJson(fetchFn, "https://free.freeipapi.com/api/v1/json/" + encodeURIComponent(ip), null, 2500);
  if (!f || !(f.countryCode || f.countryName)) return null;
  return {
    country: f.countryName || null, countryCode: f.countryCode || countryCodeFromName(f.countryName),
    region: f.regionName || null, city: f.cityName || null,
    timezone: Array.isArray(f.timeZones) && f.timeZones.length === 1 ? f.timeZones[0] : null,
    asn: f.asn ? "AS" + String(f.asn).replace(/^AS/i, "") : null,
    org: f.asnOrganization || null, isp: null,
    ...(validCoords(f.latitude, f.longitude) || { latitude: null, longitude: null }),
    source: "freeipapi.com",
  };
}
async function fetchLocIpapiIs(ip, fetchFn) {
  const a = await fetchJson(fetchFn, "https://api.ipapi.is/?q=" + encodeURIComponent(ip), null, 2500);
  if (!a || !a.country) return null;
  const asnMatch = String(a.asn || "").match(/^(AS\d+)\s*(.*)$/);
  return {
    country: a.country || null,
    countryCode: a.country_code || countryCodeFromName(a.country),
    region: a.region || null, city: a.city || null, timezone: a.timezone || null,
    asn: asnMatch ? asnMatch[1] : null,
    org: a.company || (asnMatch && asnMatch[2]) || null, isp: null,
    ...(validCoords(a.lat ?? a.latitude ?? (a.location && a.location.latitude),
      a.lon ?? a.longitude ?? (a.location && a.location.longitude)) || { latitude: null, longitude: null }),
    source: "ipapi.is",
  };
}

// v0.9 新增定位/风险源（清单改编自 ip-quality-test src/sources.mjs，MIT；代码本站原创）
async function fetchLocIpquery(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://api.ipquery.io/" + encodeURIComponent(ip), null, 2500);
  if (!j || !j.location) return null;
  const l = j.location, isp = j.isp || {}, r = j.risk || {};
  return {
    country: l.country || null, countryCode: l.country_code || countryCodeFromName(l.country),
    region: l.state || null, city: l.city || null, timezone: l.timezone || null,
    asn: isp.asn || null, org: isp.org || isp.isp || null, isp: isp.isp || null,
    ...(validCoords(l.latitude, l.longitude) || { latitude: null, longitude: null }),
    source: "IPQuery",
    riskFlags: { proxy: !!r.is_proxy, vpn: !!r.is_vpn, tor: !!r.is_tor, datacenter: !!r.is_datacenter, mobile: !!r.is_mobile, risk: typeof r.risk_score === "number" ? r.risk_score : null },
  };
}
async function fetchLocGeojs(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://get.geojs.io/v1/ip/geo/" + encodeURIComponent(ip) + ".json", null, 2500);
  if (!j || !j.country_code) return null;
  return { country: j.country || null, countryCode: j.country_code, region: j.region || null, city: j.city || null,
    timezone: j.timezone || null, asn: j.asn ? "AS" + j.asn : null, org: j.organization_name || null, isp: null,
    ...(validCoords(j.latitude, j.longitude) || { latitude: null, longitude: null }), source: "GeoJS" };
}
async function fetchLocIplocation(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://api.iplocation.net/?ip=" + encodeURIComponent(ip), null, 2500);
  if (!j || String(j.response_code) !== "200") return null;
  return { country: j.country_name || null, countryCode: j.country_code2 || countryCodeFromName(j.country_name),
    region: null, city: null, timezone: null, asn: null, org: j.isp || null, isp: j.isp || null,
    latitude: null, longitude: null, source: "iplocation.net" };
}
async function fetchLocIpsb(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://api.ip.sb/geoip/" + encodeURIComponent(ip), null, 2500);
  if (!j || !j.country_code) return null;
  return { country: j.country || null, countryCode: j.country_code, region: j.region || null, city: j.city || null,
    timezone: j.timezone || null, asn: j.asn ? "AS" + j.asn : null, org: j.asn_organization || j.isp || null, isp: j.isp || null,
    ...(validCoords(j.latitude, j.longitude) || { latitude: null, longitude: null }), source: "IP.SB" };
}
async function fetchLocIpguide(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://ip.guide/" + encodeURIComponent(ip), null, 2500);
  if (!j || !j.location) return null;
  const as = (j.network || {}).autonomous_system || {};
  return { country: j.location.country || null, countryCode: countryCodeFromName(j.location.country),
    region: null, city: j.location.city || null, timezone: j.location.timezone || null,
    asn: as.asn ? "AS" + as.asn : null, org: as.organization || as.name || null, isp: null,
    ...(validCoords(j.location.latitude, j.location.longitude) || { latitude: null, longitude: null }),
    source: "ip.guide", asCountry: as.country || null, prefix: (j.network || {}).cidr || null };
}
// Shodan InternetDB：公开扫描标签（vpn/proxy/tor/compromised），IPv4 only，404=未见扫描
export async function fetchShodan(ip, fetchFn) {
  if (ipFamily(ip) !== 4) return null;
  try {
    const r = await (fetchFn || fetch)("https://internetdb.shodan.io/" + encodeURIComponent(ip),
      { headers: { accept: "application/json" }, signal: AbortSignal.timeout(2500) });
    if (r.status === 404) return { tags: [], ports: [], source: "Shodan InternetDB" };
    if (!r.ok) return null;
    const j = await r.json();
    return { tags: j.tags || [], ports: (j.ports || []).slice(0, 30), hostnames: j.hostnames || [], vulns: (j.vulns || []).length, source: "Shodan InternetDB" };
  } catch { return null; }
}
// RIPEstat：前缀公告/RPKI（公开路由数据）
export async function fetchRipestat(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://stat.ripe.net/data/prefix-overview/data.json?resource=" + encodeURIComponent(ip), null, 3000);
  if (!j || !j.data) return null;
  const d = j.data, as = (d.asns || [])[0] || {};
  let rpki = null;
  if (as.asn && d.resource) {
    const r = await fetchJson(fetchFn, "https://stat.ripe.net/data/rpki-validation/data.json?resource=AS" + as.asn + "&prefix=" + encodeURIComponent(d.resource), null, 3000);
    if (r && r.data && /^(valid|invalid|unknown)$/i.test(r.data.status || "")) rpki = r.data.status.toLowerCase();
  }
  return { prefix: d.resource || null, announced: d.announced === true, asn: as.asn ? "AS" + as.asn : null, holder: as.holder || null, rpki, source: "RIPEstat" };
}
// AlienVault OTX：威胁情报脉冲数（只展示不评分，借鉴 ip-quality-test 口径）
export async function fetchOtx(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://otx.alienvault.com/api/v1/indicators/IPv" + ipFamily(ip) + "/" + encodeURIComponent(ip) + "/general", null, 3000);
  if (!j || !j.pulse_info) return null;
  return { pulses: Number(j.pulse_info.count) || 0, source: "AlienVault OTX" };
}


// v0.9.1 新增无密钥定位源
// HackMyIP：免费商用须回链 hackmyip.com；任意 IP 定位为 DB-IP Lite（CC BY 4.0，须署名 DB-IP），
// privacy 标记是其自有 ASN/名称名单估计（非代理数据库），投票权重只给 1.5。
async function fetchLocHackmyip(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://hackmyip.com/api/lookup?ip=" + encodeURIComponent(ip), null, 2500);
  const d = j && j.data;
  if (!d || !d.location || !d.location.country) return null;
  const l = d.location, n = d.network || {}, pr = d.privacy || {};
  return { country: l.country_name || null, countryCode: l.country, region: l.region || null, city: l.city || null,
    timezone: l.timezone || null, asn: n.asn ? "AS" + n.asn : null, org: n.org || n.isp || null, isp: n.isp || null,
    ...(validCoords(l.latitude, l.longitude) || { latitude: null, longitude: null }), source: "HackMyIP",
    riskFlags: { proxy: pr.proxy === true, vpn: null, tor: null, datacenter: pr.hosting === true, mobile: pr.mobile === true, risk: null } };
}
// DB-IP 免费 API：须署名回链 db-ip.com（页脚已加）；只给国家/省/市。
async function fetchLocDbip(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://api.db-ip.com/v2/free/" + encodeURIComponent(ip), null, 2500);
  if (!j || !j.countryCode) return null;
  return { country: j.countryName || null, countryCode: j.countryCode, region: j.stateProv || null, city: j.city || null,
    timezone: null, asn: null, org: null, isp: null, latitude: null, longitude: null, source: "DB-IP" };
}
async function fetchLocReallyfree(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://reallyfreegeoip.org/json/" + encodeURIComponent(ip), null, 2500);
  if (!j || !j.country_code) return null;
  return { country: j.country_name || null, countryCode: j.country_code, region: j.region_name || null, city: j.city || null,
    timezone: j.time_zone || null, asn: null, org: null, isp: null,
    ...(validCoords(j.latitude, j.longitude) || { latitude: null, longitude: null }), source: "reallyfreegeoip" };
}
async function fetchLocIp2c(ip, fetchFn) {
  if (ipFamily(ip) !== 4) return null;
  try {
    const r = await (fetchFn || fetch)("https://ip2c.org/" + encodeURIComponent(ip), { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return null;
    const t = (await r.text()).trim().split(";");
    if (t[0] !== "1" || !t[1]) return null;
    return { country: t[3] || null, countryCode: t[1], region: null, city: null, timezone: null,
      asn: null, org: null, isp: null, latitude: null, longitude: null, source: "ip2c.org" };
  } catch { return null; }
}
// BGPView：公开 BGP 前缀/ASN（免费 API）；Team Cymru：DNS TXT 查 ASN 归属（公开服务）
export async function fetchBgpview(ip, fetchFn) {
  const j = await fetchJson(fetchFn, "https://api.bgpview.io/ip/" + encodeURIComponent(ip), null, 3000);
  const d = j && j.data;
  if (!d) return null;
  const pref = (d.prefixes || [])[0] || {};
  const asn = pref.asn || {};
  return { prefix: pref.prefix || null, asn: asn.asn ? "AS" + asn.asn : null, holder: asn.name || asn.description || null,
    countryCode: asn.country_code || pref.country_code || null, source: "BGPView" };
}
export async function fetchCymru(ip, fetchFn) {
  if (ipFamily(ip) !== 4) return null;
  const name = ip.split(".").reverse().join(".") + ".origin.asn.cymru.com";
  const j = await fetchJson(fetchFn, "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(name) + "&type=TXT",
    { headers: { accept: "application/dns-json" } }, 2500);
  const ans = j && Array.isArray(j.Answer) ? j.Answer.find((r) => r && r.type === 16) : null;
  if (!ans) return null;
  const parts = String(ans.data).replace(/"/g, "").split("|").map((x) => x.trim());
  return { asn: parts[0] ? "AS" + parts[0].split(" ")[0] : null, prefix: parts[1] || null,
    countryCode: parts[2] || null, registry: parts[3] || null, source: "Team Cymru" };
}
// v0.9.1 可选密钥源全预埋（站长自己注册填 Cloudflare，不进聊天；没填完全不调用）
// 每家归一成 {source, proxy,vpn,tor,datacenter,mobile,residential,risk,countryCode,...} 进投票。
export const OPTIONAL_SOURCE_DEFS = [
  { env: "IPDATA_KEY", name: "IPdata", cap: 100, register: "https://ipdata.co" },
  { env: "IPGEOLOCATION_KEY", name: "IPGeolocation", cap: 100, register: "https://ipgeolocation.io" },
  { env: "ABSTRACT_KEY", name: "AbstractAPI", cap: 100, register: "https://www.abstractapi.com" },
  { env: "IP2LOCATION_KEY", name: "IP2Location", cap: 100, register: "https://www.ip2location.io" },
  { env: "IPURE_KEY", name: "IPure", cap: 20, register: "https://ipure.dev/en/docs/api" },
  { env: "CLEANIP_KEY", name: "CleanIP", cap: 20, register: "https://cleanip.io/pricing" },
];
const boolOrNull = (v) => v === true ? true : v === false ? false : null;
export async function fetchOptionalSource(def, ip, key, fetchFn) {
  if (!key) return null;
  const enc = encodeURIComponent(ip), k = encodeURIComponent(key);
  try {
    if (def.env === "IPDATA_KEY") {
      const j = await fetchJson(fetchFn, "https://api.ipdata.co/" + enc + "?api-key=" + k, null, 3000);
      if (!j || !j.country_code) return null;
      const t = j.threat || {};
      return { source: def.name, country: j.country_name || null, countryCode: j.country_code, region: j.region || null, city: j.city || null,
        asn: j.asn && j.asn.asn ? j.asn.asn : null, org: (j.asn && j.asn.name) || j.organisation || null,
        proxy: boolOrNull(t.is_proxy), vpn: null, tor: boolOrNull(t.is_tor),
        datacenter: boolOrNull(t.is_datacenter), mobile: null, residential: null, risk: null };
    }
    if (def.env === "IPGEOLOCATION_KEY") {
      const j = await fetchJson(fetchFn, "https://api.ipgeolocation.io/ipgeo?apiKey=" + k + "&ip=" + enc, null, 3000);
      if (!j || !j.country_code2) return null;
      const sec = j.security || {};
      return { source: def.name, country: j.country_name || null, countryCode: j.country_code2, region: j.state_prov || null, city: j.city || null,
        asn: null, org: j.organization || j.isp || null,
        proxy: boolOrNull(sec.is_proxy), vpn: boolOrNull(sec.is_vpn), tor: boolOrNull(sec.is_tor),
        datacenter: boolOrNull(sec.is_datacenter || sec.is_hosting), mobile: null, residential: null,
        risk: typeof sec.threat_score === "number" ? sec.threat_score : null };
    }
    if (def.env === "ABSTRACT_KEY") {
      const j = await fetchJson(fetchFn, "https://ipgeolocation.abstractapi.com/v1/?api_key=" + k + "&ip_address=" + enc, null, 3000);
      if (!j || !j.country_code) return null;
      const sec = j.security || {}, conn = j.connection || {};
      return { source: def.name, country: j.country || null, countryCode: j.country_code, region: j.region || null, city: j.city || null,
        asn: conn.autonomous_system_number ? "AS" + conn.autonomous_system_number : null, org: conn.organization_name || conn.isp_name || null,
        proxy: boolOrNull(sec.is_proxy), vpn: boolOrNull(sec.is_vpn), tor: boolOrNull(sec.is_tor),
        datacenter: conn.connection_type ? /hosting|datacenter/i.test(conn.connection_type) : null,
        mobile: conn.connection_type ? /mobile/i.test(conn.connection_type) : null,
        residential: conn.connection_type ? /residential|cable|dsl/i.test(conn.connection_type) : null, risk: null };
    }
    if (def.env === "IP2LOCATION_KEY") {
      const j = await fetchJson(fetchFn, "https://api.ip2location.io/?key=" + k + "&ip=" + enc + "&format=json", null, 3000);
      if (!j || !j.country_code || j.country_code === "-") return null;
      return { source: def.name, country: j.country_name || null, countryCode: j.country_code, region: j.region_name || null, city: j.city_name || null,
        asn: j.asn || null, org: j.as || j.isp || null,
        proxy: j.is_proxy !== undefined ? !!j.is_proxy : null, vpn: j.proxy_type ? /vpn/i.test(j.proxy_type) : null,
        tor: j.proxy_type ? /tor/i.test(j.proxy_type) : null,
        datacenter: j.usage_type ? /dch|hosting/i.test(j.usage_type) : null,
        mobile: j.usage_type ? /mob/i.test(j.usage_type) : null,
        residential: j.usage_type ? /isp|res/i.test(j.usage_type) : null,
        risk: typeof j.fraud_score === "number" ? j.fraud_score : null };
    }
    if (def.env === "IPURE_KEY") {
      // IPure：新查须密钥（免费 100/月、20/天，手动/邮箱发码）；无密钥不调用，不骑其缓存报告冒充。
      const j = await fetchJson(fetchFn, "https://ipure.dev/api/v1/ip/" + enc,
        { headers: { authorization: "Bearer " + key, accept: "application/json" } }, 8000);
      const d = j && (j.data || j);
      if (!d || !d.risk) return null;
      const det = d.detection || d.flags || {};
      const purity = typeof d.risk.purity === "number" ? d.risk.purity : null;
      return { source: def.name, country: null, countryCode: (d.location && d.location.country_code) || null, region: null, city: null,
        asn: null, org: null,
        proxy: boolOrNull(det.proxy ?? det.is_proxy), vpn: boolOrNull(det.vpn ?? det.is_vpn), tor: boolOrNull(det.tor ?? det.is_tor),
        datacenter: boolOrNull(det.datacenter ?? det.is_datacenter), mobile: null, residential: null,
        risk: purity === null ? null : 100 - purity };
    }
    if (def.env === "CLEANIP_KEY") {
      // CleanIP：免费注册 20/天；公开文档未给出稳定端点形状，容错解析，失败如实未检测。
      const j = await fetchJson(fetchFn, "https://api.cleanip.io/v1/check?ip=" + enc,
        { headers: { authorization: "Bearer " + key, accept: "application/json" } }, 8000);
      const d = j && (j.data || j);
      if (!d || (d.purity === undefined && d.score === undefined && !d.country_code && !d.countryCode)) return null;
      const purity = typeof d.purity === "number" ? d.purity : typeof d.score === "number" ? d.score : null;
      return { source: def.name, country: d.country || null, countryCode: d.country_code || d.countryCode || null, region: null, city: d.city || null,
        asn: d.asn || null, org: d.org || d.isp || null,
        proxy: boolOrNull(d.proxy ?? d.is_proxy), vpn: boolOrNull(d.vpn ?? d.is_vpn), tor: boolOrNull(d.tor ?? d.is_tor),
        datacenter: boolOrNull(d.datacenter ?? d.is_datacenter), mobile: null, residential: boolOrNull(d.residential),
        risk: purity === null ? null : 100 - purity };
    }
  } catch { return null; }
  return null;
}
export async function fetchOptionalSources(ip, keys, fetchFn) {
  if (!keys) return [];
  const out = await Promise.all(OPTIONAL_SOURCE_DEFS.map((def) =>
    keys[def.env] ? fetchOptionalSource(def, ip, keys[def.env], fetchFn).catch(() => null) : null));
  return out.filter(Boolean);
}

export const LOCATION_SOURCE_NAMES = ["ipwhois.io", "freeipapi.com", "ipapi.is", "IPQuery", "GeoJS", "iplocation.net", "IP.SB", "ip.guide", "HackMyIP", "DB-IP", "reallyfreegeoip", "ip2c.org"];
export async function fetchLocations(ip, fetchFn) {
  const once = () => Promise.all([
    fetchLocIpwhois(ip, fetchFn).catch(() => null),
    fetchLocFreeipapi(ip, fetchFn).catch(() => null),
    fetchLocIpapiIs(ip, fetchFn).catch(() => null),
    fetchLocIpquery(ip, fetchFn).catch(() => null),
    fetchLocGeojs(ip, fetchFn).catch(() => null),
    fetchLocIplocation(ip, fetchFn).catch(() => null),
    fetchLocIpsb(ip, fetchFn).catch(() => null),
    fetchLocIpguide(ip, fetchFn).catch(() => null),
    fetchLocHackmyip(ip, fetchFn).catch(() => null),
    fetchLocDbip(ip, fetchFn).catch(() => null),
    fetchLocReallyfree(ip, fetchFn).catch(() => null),
    fetchLocIp2c(ip, fetchFn).catch(() => null),
  ]);
  let results = await once();
  // v0.8.5：IPv6 定位源更容易整批失败/限流（真机 Akari IPv6 三源全挂），
  // 全挂时重试一轮再认未检测；IPv4 不重试，避免白耗免费额度。
  if (ipFamily(ip) === 6 && !results.some((loc) => loc && loc.countryCode)) {
    const retry = await once();
    results = results.map((loc, i) => loc || retry[i]);
  }
  return results.map((loc, i) => loc || { source: LOCATION_SOURCE_NAMES[i], country: null, countryCode: null, region: null, city: null, failed: true });
}
// 多数决：按国家代码计数，平票按来源优先序；选中定位取多数国内信息最全的一条
export function majorityLocation(entries) {
  const ok = (entries || []).filter((e) => e && e.countryCode);
  if (!ok.length) return { location: null, countryCode: null, disagreement: false, counts: {} };
  const counts = {};
  for (const e of ok) counts[e.countryCode] = (counts[e.countryCode] || 0) + 1;
  let bestCc = null, bestN = -1;
  for (const e of ok) if (counts[e.countryCode] > bestN) { bestCc = e.countryCode; bestN = counts[e.countryCode]; }
  const inMajority = ok.filter((e) => e.countryCode === bestCc);
  const completeness = (e) => [e.city, e.region, e.asn, e.org, e.latitude].filter((x) => x !== null && x !== undefined).length;
  const location = inMajority.slice().sort((a, b) => completeness(b) - completeness(a))[0];
  return { location, countryCode: bestCc, disagreement: Object.keys(counts).length > 1, counts };
}
export async function fetchLocation(ip, fetchFn) {
  const entries = await fetchLocations(ip, fetchFn);
  return majorityLocation(entries).location;
}

// 无密钥时直接返回 null，上层标「未检测」，绝不伪造代理/VPN 结论。
export async function fetchProxyCheck(ip, key, fetchFn) {
  if (!key) return null;
  const url = "https://proxycheck.io/v2/" + encodeURIComponent(ip) +
    "?key=" + encodeURIComponent(key) + "&vpn=1&asn=1&risk=1";
  const j = await fetchJson(fetchFn, url);
  if (!j || j.status !== "ok" || !j[ip]) return null;
  const d = j[ip];
  const type = typeof d.type === "string" ? d.type : null;
  return {
    proxy: d.proxy === "yes" ? true : d.proxy === "no" ? false : null,
    type,
    vpn: type ? /vpn/i.test(type) : null,
    tor: type ? /tor/i.test(type) : null,
    datacenter: type ? /hosting|datacenter/i.test(type) : null,
    residential: type ? /residential/i.test(type) : null,
    mobile: type ? /mobile/i.test(type) : null,
    risk: typeof d.risk === "number" ? d.risk : null,
    provider: d.provider || null,
    asn: d.asn ? (/^AS\d+$/i.test(String(d.asn).trim()) ? String(d.asn).trim().toUpperCase() : "AS" + String(d.asn).replace(/\D/g, "")) : null,
    source: "proxycheck.io",
  };
}


// ===== v0.8 多数据源交叉验证 =====
// IPinfo：Lite 免费档无限次但只有国家+ASN名/域名（CC BY-SA 4.0，商用须署名，页脚已加）；
// ASN type/hosting/mobile/privacy 是付费 Core+ 字段——代码两种形状都解析，
// 免费档靠 as_name/as_domain 投票，升级付费档自动变权威票，不用改代码。
export async function fetchIpinfo(ip, token, fetchFn) {
  if (!token) return null;
  const j = await fetchJson(fetchFn,
    "https://ipinfo.io/" + encodeURIComponent(ip) + "/json?token=" + encodeURIComponent(token), null, 3500);
  if (!j || j.error || j.bogon) return null;
  const asnObj = (j.asn && typeof j.asn === "object") ? j.asn : null;
  const privacy = j.privacy || {};
  const asType = asnObj ? (asnObj.type || null) : null;
  const hosting = typeof privacy.hosting === "boolean" ? privacy.hosting
    : asType ? /hosting|datacenter/i.test(asType) : null;
  const mobile = typeof privacy.mobile === "boolean" ? privacy.mobile
    : (j.carrier ? true : asType ? /mobile/i.test(asType) : null);
  const residential = asType ? /isp|residential/i.test(asType) : null;
  const locParts = typeof j.loc === "string" ? j.loc.split(",").map(Number) : [];
  return {
    countryCode: j.country_code || j.country || null,
    country: j.country_name || null, region: j.region || null, city: j.city || null,
    timezone: j.timezone || null,
    ...(validCoords(locParts[0], locParts[1]) || { latitude: null, longitude: null }),
    asn: asnObj ? (asnObj.asn || null) : (typeof j.asn === "string" ? j.asn : null),
    asName: asnObj ? (asnObj.name || null) : (j.as_name || null),
    asDomain: asnObj ? (asnObj.domain || null) : (j.as_domain || null),
    asType, hosting, mobile, residential,
    proxy: typeof privacy.proxy === "boolean" ? privacy.proxy : null,
    vpn: typeof privacy.vpn === "boolean" ? privacy.vpn : null,
    tor: typeof privacy.tor === "boolean" ? privacy.tor : null,
    authoritative: hosting !== null || residential !== null || typeof privacy.proxy === "boolean",
    source: "IPinfo",
  };
}

// IPQualityScore：免费档 1000 次/月、35 次/天（须企业邮箱注册），额度保护默认 30/天。
// 条款禁止转售/原样再发布其数据——本站只把判定并入自有评分与投票证据，不提供其原始数据转售。
export async function fetchIpqs(ip, key, fetchFn) {
  if (!key) return null;
  const j = await fetchJson(fetchFn,
    "https://ipqualityscore.com/api/json/ip/" + encodeURIComponent(key) + "/" + encodeURIComponent(ip) +
    "?strictness=1&allow_public_access_points=true", null, 3500);
  if (!j || j.success === false) return null;
  const ct = String(j.connection_type || "");
  return {
    proxy: typeof j.proxy === "boolean" ? j.proxy : null,
    vpn: typeof j.vpn === "boolean" ? j.vpn : null,
    tor: typeof j.tor === "boolean" ? j.tor : null,
    fraudScore: typeof j.fraud_score === "number" ? j.fraud_score : null,
    connectionType: ct || null,
    datacenter: /data ?center|hosting|corporate/i.test(ct) ? true : null,
    residential: /residential/i.test(ct) ? true : null,
    mobile: /mobile/i.test(ct) ? true : null,
    countryCode: j.country_code || null,
    isp: j.ISP || j.organization || null,
    source: "IPQualityScore",
  };
}

// 加权投票：votes=[{source,value,weight}]，value 为字符串类别或布尔。
// 返回胜出值、同意权重比、是否分歧、证据串。权重：权威数据源 3，启发式 1，
// 免费档名称推测 1.5。平票时取权重最高来源的值并标分歧。
export function resolveVotes(votes) {
  const list = (votes || []).filter((v) => v && v.value !== null && v.value !== undefined && v.value !== "unknown");
  if (!list.length) return { value: null, agreement: null, disagreement: false, evidence: "", votes: [] };
  const totals = new Map();
  for (const v of list) totals.set(String(v.value), (totals.get(String(v.value)) || 0) + (v.weight || 1));
  const totalWeight = list.reduce((a, v) => a + (v.weight || 1), 0);
  let best = null, bestWeight = -1;
  for (const [val, w] of totals) if (w > bestWeight) { best = val; bestWeight = w; }
  const disagreement = totals.size > 1;
  const winner = list.find((v) => String(v.value) === best);
  return {
    value: winner ? winner.value : best,
    agreement: Math.round((bestWeight / totalWeight) * 100) / 100,
    disagreement,
    votes: list,
    evidence: list.map((v) => v.source + "→" + v.label).join("；"),
  };
}

// RDAP 注册数据（RIR 公开）：注册国用于原生/广播判定。解析方式参考 ip-quality-test（MIT）。
export async function fetchRegistration(ip, fetchFn) {
  const opt = { headers: { accept: "application/rdap+json, application/json" } };
  // rdap.org 先行（bootstrap 按网段重定向到所属 RIR），ARIN 兜底；各 4 秒超时，
  // 避免两家串行慢等把整站拖到前端超时（v0.2.1）
  let j = await fetchJson(fetchFn, "https://rdap.org/ip/" + encodeURIComponent(ip), opt, 2500);
  if (!j) j = await fetchJson(fetchFn, "https://rdap.arin.net/registry/ip/" + encodeURIComponent(ip), opt, 2500);
  if (!j) return null;
  const rirMatch = String(j.port43 || "").match(/whois\.(\w+)\./);
  const regEvent = (j.events || []).find((e) => e.eventAction === "registration");
  // v0.6.4：实体信息（组织名/邮箱域名/地址国家）作广播推测信号，如 AS 域名 akari.hk vs 定位 TW
  let orgName = null, orgCountry = null;
  // v0.7.2 回归修复：收集全部实体域名（邮箱/url/links/remarks），不能只取第一个——
  // 线上 RDAP 实体顺序变化时第一个邮箱可能是 .tw/.com，akari.hk 在后面被丢弃，广播 +10 消失。
  const orgDomains = [];
  const addDomain = (raw) => {
    const m = String(raw || "").toLowerCase().match(/(?:@|https?:\/\/|\b)([a-z0-9-]+(?:\.[a-z0-9-]+)+)\b/);
    if (!m) return;
    const d = m[1].replace(/\.$/, "");
    if (/\.[a-z]{2,}$/.test(d) && !orgDomains.includes(d)) orgDomains.push(d);
  };
  const scanText = (t) => { for (const m of String(t || "").toLowerCase().matchAll(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/g)) addDomain(m[0]); };
  const walkEntities = (ents) => {
    for (const ent of ents || []) {
      const vcard = ent && ent.vcardArray && ent.vcardArray[1];
      if (Array.isArray(vcard)) {
        for (const item of vcard) {
          if (!Array.isArray(item)) continue;
          // v0.8.5：组织名跳过 IRT-xxx 滥用联系人（如 IRT-AKARI-HK），优先真实公司名
          if ((item[0] === "fn" || item[0] === "org") && typeof item[3] === "string" && !orgName) {
            const cand = item[3].trim().replace(/\s+administrator$/i, "");
            if (cand && !/^IRT-/i.test(cand)) orgName = cand;
          }
          if ((item[0] === "email" || item[0] === "url") && typeof item[3] === "string") addDomain(item[3]);
          if (item[0] === "adr" && Array.isArray(item[3])) {
            const cc = String(item[3][item[3].length - 1] || "").trim().toUpperCase();
            if (/^[A-Z]{2}$/.test(cc) && !orgCountry) orgCountry = cc;
          }
        }
      }
      for (const link of (ent && ent.links) || []) addDomain(link && link.href);
      for (const rem of (ent && ent.remarks) || []) scanText(((rem && rem.description) || []).join(" "));
      if (ent && ent.entities) walkEntities(ent.entities);
    }
  };
  walkEntities(j.entities);
  for (const link of j.links || []) addDomain(link && link.href);
  for (const rem of j.remarks || []) scanText(((rem && rem.description) || []).join(" "));
  const orgDomain = orgDomains.find((d) => domainCountry(d)) || orgDomains[0] || null;
  return {
    regCountry: typeof j.country === "string" && j.country ? j.country.toUpperCase() : orgCountry,
    orgName, orgDomain, orgDomains,
    netName: j.name || null,
    range: j.startAddress && j.endAddress ? j.startAddress + " – " + j.endAddress : null,
    regDate: regEvent ? String(regEvent.eventDate).slice(0, 10) : null,
    rir: rirMatch ? rirMatch[1].toUpperCase() : null,
    source: "RDAP",
  };
}

export async function checkBlacklists(ip, fetchFn) {
  // 多数公开 DNSBL 只支持 IPv4 反查；IPv6 如实标未检测，不装干净
  if (ipFamily(ip) === 6) {
    const results = DNSBL_LISTS.map((l) => ({
      name: l.name, status: "unknown", weight: l.weight, note: "该名单不支持 IPv6 反查",
    }));
    results.push({ name: "Spamhaus", status: "unable", weight: 1, note: "公共解析器查询被拒，无法检测" });
    return results;
  }
  const reversed = ip.split(".").reverse().join(".");
  // v0.9.23 提速：25 家黑名单全并行（原每批 3 个串行 9 批是最慢一环），
  // 单家 2.5 秒早放弃标 unknown，不拖整份报告。
  const results = await Promise.all(DNSBL_LISTS.map(async (list) => {
    const name = reversed + "." + list.zone;
    const j = await fetchJson(
      fetchFn,
      "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(name) + "&type=A",
      { headers: { accept: "application/dns-json" } },
      2500
    );
    return { name: list.name, status: j ? parseDnsblResponse(j) : "unknown", weight: list.weight };
  }));
  // Spamhaus 拒绝公共解析器（DoH）查询，固定标无法检测，绝不显示干净
  results.push({ name: "Spamhaus", status: "unable", weight: 1, note: "公共解析器查询被拒，无法检测" });
  return results;
}


// ===== 域名查询（v0.3.4）：输入域名/粘贴 URL → DoH 解析 A/AAAA → 对解析 IP 做纯净度检测 =====
// 粘贴整条 URL 也能查：剥协议/账号/端口/路径/参数，只留主机名；IPv6 带方括号端口一并处理。
export function normalizeQueryInput(raw) {
  let v = String(raw || "").trim();
  if (!v) return { kind: null, value: "" };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) {
    try { v = new URL(v).hostname; } catch { /* 解析失败走下面手工剥 */ }
  }
  v = v.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  v = v.split(/[/?#]/)[0];
  if (v.includes("@")) v = v.split("@").pop();
  if (v.startsWith("[")) {
    const end = v.indexOf("]");
    if (end > 0) v = v.slice(1, end);
  } else if (isValidIPv4(v.split(":")[0]) && v.includes(":")) {
    v = v.split(":")[0]; // IPv4:端口
  } else if ((v.match(/:/g) || []).length === 1) {
    v = v.split(":")[0]; // 域名:端口（IPv6 有多个冒号，不动）
  }
  v = v.replace(/\.+$/, "").trim();
  if (isValidIP(v)) return { kind: "ip", value: v };
  const domain = v.toLowerCase();
  if (isValidDomain(domain)) return { kind: "domain", value: domain };
  return { kind: null, value: v };
}

// 解析 DoH dns-json 的 A/AAAA 答案：只认对应类型且本身是合法 IP，CNAME 等中间记录忽略
export function parseDohAddresses(json, type) {
  if (!json || json.Status !== 0 || !Array.isArray(json.Answer)) return [];
  const wantFamily = type === "AAAA" ? 6 : 4;
  const out = [];
  for (const r of json.Answer) {
    if (!r || r.type !== (type === "AAAA" ? 28 : 1) || typeof r.data !== "string") continue;
    const ip = r.data.trim().replace(/\.+$/, "");
    if (ipFamily(ip) === wantFamily && !out.includes(ip)) out.push(ip);
  }
  return out;
}

const memDnsCache = new Map(); // domain -> {at, result}，解析结果短缓存 5 分钟
const DNS_CACHE_TTL_MS = 5 * 60 * 1000;

// 域名解析：A 与 AAAA 并行查 Cloudflare DoH，优先第一个 A，没有再用 AAAA。
// 返回 {ok:true,domain,ip,addresses,aRecords,aaaaRecords} 或 {ok:false,error}，失败绝不编造 IP。
export async function resolveDomain(domain, fetchFn, fresh) {
  const d = String(domain || "").trim().toLowerCase();
  if (!isValidDomain(d)) return { ok: false, error: "域名格式不正确" };
  const hit = memDnsCache.get(d);
  if (!fresh && hit && Date.now() - hit.at < DNS_CACHE_TTL_MS) return { ...hit.result, dnsCached: true };
  const opt = { headers: { accept: "application/dns-json" } };
  const [aJson, aaaaJson] = await Promise.all([
    fetchJson(fetchFn, "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(d) + "&type=A", opt, 5000),
    fetchJson(fetchFn, "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(d) + "&type=AAAA", opt, 5000),
  ]);
  if (!aJson && !aaaaJson) return { ok: false, error: "域名解析服务无响应，请稍后再试" };
  const aRecords = parseDohAddresses(aJson, "A");
  const aaaaRecords = parseDohAddresses(aaaaJson, "AAAA");
  const addresses = [...aRecords, ...aaaaRecords];
  if (!addresses.length) {
    const nx = (aJson && aJson.Status === 3) || (aaaaJson && aaaaJson.Status === 3);
    return { ok: false, error: nx ? "域名不存在（NXDOMAIN），请检查拼写" : "该域名没有 A/AAAA 解析记录，无法检测" };
  }
  const result = { ok: true, domain: d, ip: addresses[0], addresses, aRecords, aaaaRecords };
  memDnsCache.set(d, { at: Date.now(), result });
  return result;
}

// ccTLD → 国家代码（广播推测）：AS/组织域名如 akari.hk 与定位国 TW 不一致 → 广播推测
const CCTLD_COUNTRY = { hk:"HK", tw:"TW", cn:"CN", jp:"JP", kr:"KR", sg:"SG", my:"MY", th:"TH", vn:"VN", id:"ID", ph:"PH", in:"IN", au:"AU", nz:"NZ", gb:"GB", uk:"GB", de:"DE", fr:"FR", nl:"NL", ru:"RU", ua:"UA", us:"US", ca:"CA", br:"BR", mx:"MX", tr:"TR", ae:"AE", mo:"MO" };
export function domainCountry(domain) {
  const m = String(domain || "").toLowerCase().match(/\.([a-z]{2})\.?$/);
  return m ? (CCTLD_COUNTRY[m[1]] || m[1].toUpperCase()) : null;
}
export function classifyReverseHostname(host) {
  const h = String(host || "").toLowerCase();
  if (!h) return "unknown";
  if (/(^|[.-])(static|host|vps|dedi|dedicated|server|cloud|node|colo|datacenter|dc\d*|vm\d*)([.-]|\d|$)/.test(h)) return "datacenter-suspected";
  if (/(^|[.-])(mobile|lte|cellular|gprs|umts)([.-]|\d|$)/.test(h)) return "mobile-suspected";
  if (/(^|[.-])(dynamic|dyn|pool|broadband|dsl|ftth|pppoe|cable|residential)([.-]|\d|$)/.test(h)) return "residential-suspected";
  return "unknown";
}
export async function fetchReverseHostname(ip, fetchFn) {
  let name;
  if (ipFamily(ip) === 4) name = ip.split(".").reverse().join(".") + ".in-addr.arpa";
  else {
    // IPv6 PTR 展开太长且命中率低，如实跳过
    return null;
  }
  const j = await fetchJson(fetchFn,
    "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(name) + "&type=PTR",
    { headers: { accept: "application/dns-json" } }, 2500);
  const ans = j && Array.isArray(j.Answer) ? j.Answer.find((r) => r && r.type === 12 && typeof r.data === "string") : null;
  return ans ? ans.data.replace(/\.$/, "") : null;
}

export async function buildReport(ip, deps) {
  const { fetchFn, proxycheckKey, ipinfoToken, ipqsKey, optionalKeys, cf, visitorIp, proxycheckSkippedReason, ipqsSkippedReason } = deps || {};
  // cf 是「访客自己」的连接数据，只许用于访客本人 IP；查任意 IP 时拿它冒充目标定位是串位 bug（v0.2.1 真机）
  const cfUsable = cf && visitorIp && String(visitorIp).trim() === String(ip || "").trim() ? cf : null;
  const checkedAt = new Date().toISOString();
  ip = String(ip || "").trim();

  if (!isValidIP(ip)) {
    return { ok: false, error: "请输入正确的 IPv4 或 IPv6 地址", version: VERSION };
  }
  if (!isPublicIP(ip)) {
    return {
      ok: true, ip, version: VERSION, checkedAt, local: true,
      score: null, band: "未检测", confidence: "低",
      note: "这是本地/内网/保留地址，没有公网纯净度可测。本地预览时请在上方输入一个公网 IP（如 8.8.8.8）试查；部署到 Cloudflare 后打开页面会自动检测你的出口 IP。",
      location: null, network: null, flags: null, blacklists: [], deductions: [], unknowns: ["全部（本地/保留地址）"],
    };
  }

  const [locEntries, proxyInfo, ipinfo, ipqs, blacklists, registration, reverseHostname, shodan, ripestat, otx, bgpview, cymru, optionalSources] = await Promise.all([
    fetchLocations(ip, fetchFn),
    fetchProxyCheck(ip, proxycheckKey, fetchFn),
    fetchIpinfo(ip, ipinfoToken, fetchFn),
    fetchIpqs(ip, ipqsKey, fetchFn),
    checkBlacklists(ip, fetchFn),
    fetchRegistration(ip, fetchFn),
    fetchReverseHostname(ip, fetchFn),
    fetchShodan(ip, fetchFn).catch(() => null),
    fetchRipestat(ip, fetchFn).catch(() => null),
    fetchOtx(ip, fetchFn).catch(() => null),
    fetchBgpview(ip, fetchFn).catch(() => null),
    fetchCymru(ip, fetchFn).catch(() => null),
    fetchOptionalSources(ip, optionalKeys, fetchFn).catch(() => []),
  ]);
  const ipqueryEntry = locEntries.find((e) => e.source === "IPQuery" && e.riskFlags);
  const ipquery = ipqueryEntry ? ipqueryEntry.riskFlags : null;
  const hackmyipEntry = locEntries.find((e) => e.source === "HackMyIP" && e.riskFlags);
  const hackmyip = hackmyipEntry ? hackmyipEntry.riskFlags : null;

  // v0.8.1 定位清单：三定位源 + IPinfo(有token) + Cloudflare cf(仅本人IP) 一起多数决
  const locVoteEntries = locEntries.slice();
  if (ipinfo && ipinfo.countryCode) locVoteEntries.push({
    source: "IPinfo", country: ipinfo.country, countryCode: ipinfo.countryCode,
    region: ipinfo.region, city: ipinfo.city, timezone: ipinfo.timezone,
    asn: ipinfo.asn, org: ipinfo.asName, isp: null,
    latitude: ipinfo.latitude ?? null, longitude: ipinfo.longitude ?? null,
  });
  for (const o of optionalSources) if (o.countryCode) locVoteEntries.push({
    source: o.source, country: o.country || null, countryCode: o.countryCode, region: o.region || null, city: o.city || null,
    timezone: null, asn: o.asn || null, org: o.org || null, isp: null, latitude: null, longitude: null,
  });
  if (cfUsable && cfUsable.country) locVoteEntries.push({
    source: "Cloudflare 连接数据", country: cfUsable.country, countryCode: String(cfUsable.country).toUpperCase(),
    region: cfUsable.region || null, city: cfUsable.city || null, timezone: cfUsable.timezone || null,
    asn: cfUsable.asn ? "AS" + cfUsable.asn : null, org: cfUsable.asOrganization || null, isp: null,
    ...(validCoords(cfUsable.latitude, cfUsable.longitude) || { latitude: null, longitude: null }),
  });
  const locMajority = majorityLocation(locVoteEntries);
  const location = locMajority.location;
  const locationDisagreement = locMajority.disagreement && locVoteEntries.filter((e) => e.countryCode).length >= 3;
  const unknowns = [];
  // cfUsable 只在查本人 IP 时非空：定位全挂时靠 cf 运营商名（如 IDC）也要能触发机房启发式（v0.2.2）
  const orgText = [...locEntries.flatMap((e) => [e.org, e.isp]), location && location.org, location && location.isp, proxyInfo && proxyInfo.provider,
    ipinfo && ipinfo.asName, ipinfo && ipinfo.asDomain, ipqs && ipqs.isp,
    registration && registration.netName, registration && registration.orgName, registration && registration.orgDomain,
    cfUsable && cfUsable.asOrganization]
    .filter(Boolean).join(" ");
  const asnText = (location && location.asn) || (ipinfo && ipinfo.asn) || (proxyInfo && proxyInfo.asn) || (cfUsable && cfUsable.asn ? "AS" + cfUsable.asn : null);
  const orgHeuristic = classifyByOrg(orgText, asnText);
  const ptrHeuristic = classifyReverseHostname(reverseHostname);
  // 多信号合并：任一机房信号优先；住宅需无机房信号才成立
  const heuristic = orgHeuristic === "datacenter-suspected" || ptrHeuristic === "datacenter-suspected"
    ? "datacenter-suspected"
    : (orgHeuristic === "mobile-suspected" || ptrHeuristic === "mobile-suspected")
      ? "mobile-suspected"
      : (orgHeuristic === "residential-suspected" || ptrHeuristic === "residential-suspected")
        ? "residential-suspected" : "unknown";
  // v0.7.4：定位源全挂时用运营商/网段名推测归属地（如 CHINANET-GD → 中国·广东），标注推测
  const inferredLocation = !location && !cfUsable ? inferLocationFromOrg(orgText, asnText) : null;
  const effectiveLocation = location || inferredLocation;

  // 网络类型 v0.8 加权投票：权威数据源（proxycheck/IPQS/IPinfo付费字段）权重3，
  // IPinfo免费档名称推测1.5，运营商/PTR启发式1。分歧写进证据并降置信度。
  const netVotes = [];
  const pushNet = (source, value, weight, label) => { if (value) netVotes.push({ source, value, weight, label }); };
  if (proxyInfo) pushNet("proxycheck", proxyInfo.datacenter ? "datacenter" : proxyInfo.mobile ? "mobile" : proxyInfo.residential ? "residential" : null, 3, proxyInfo.type || "类型判定");
  if (ipqs) pushNet("IPQualityScore", ipqs.datacenter ? "datacenter" : ipqs.mobile ? "mobile" : ipqs.residential ? "residential" : null, 3, ipqs.connectionType || "连接类型");
  if (ipinfo) {
    if (ipinfo.hosting === true) pushNet("IPinfo", "datacenter", 3, "hosting");
    else if (ipinfo.mobile === true) pushNet("IPinfo", "mobile", 3, "mobile");
    else if (ipinfo.residential === true) pushNet("IPinfo", "residential", 3, ipinfo.asType || "isp");
    else {
      const h = classifyByOrg([ipinfo.asName, ipinfo.asDomain].filter(Boolean).join(" "), ipinfo.asn);
      pushNet("IPinfo(名称推测)", h === "datacenter-suspected" ? "datacenter" : h === "mobile-suspected" ? "mobile" : h === "residential-suspected" ? "residential" : null, 1.5, ipinfo.asName || ipinfo.asDomain || "ASN");
    }
  }
  if (ipquery) pushNet("IPQuery", ipquery.datacenter ? "datacenter" : ipquery.mobile ? "mobile" : null, 2, ipquery.datacenter ? "datacenter" : "mobile");
  if (hackmyip) pushNet("HackMyIP", hackmyip.datacenter ? "datacenter" : hackmyip.mobile ? "mobile" : null, 1.5, hackmyip.datacenter ? "hosting名单" : "mobile名单");
  for (const o of optionalSources) pushNet(o.source, o.datacenter ? "datacenter" : o.mobile ? "mobile" : o.residential ? "residential" : null, 2.5, o.datacenter ? "datacenter" : o.mobile ? "mobile" : "residential");
  pushNet("运营商/PTR启发式", heuristic === "datacenter-suspected" ? "datacenter" : heuristic === "mobile-suspected" ? "mobile" : heuristic === "residential-suspected" ? "residential" : null, 1,
    heuristic === "datacenter-suspected" ? "机房特征" : heuristic === "mobile-suspected" ? "移动网络特征" : "住宅宽带特征");
  const netVote = resolveVotes(netVotes);
  let datacenter = null, datacenterEvidence = null, networkType = "未检测", networkTypeEvidence = null;
  let typeInferred = false;
  let disagreement = netVote.disagreement;
  const authoritativeNet = netVotes.some((v) => v.weight >= 3);
  const dcWeight = netVotes.filter((v) => v.value === "datacenter").reduce((a, v) => a + v.weight, 0);
  const netWeight = netVotes.reduce((a, v) => a + v.weight, 0);
  const datacenterVotes = { yes: dcWeight, of: netWeight };
  if (netVote.value === "datacenter") {
    datacenter = true;
    networkType = authoritativeNet ? "机房/托管" : "疑似机房/托管（启发式）";
    datacenterEvidence = "多源投票（" + netVote.evidence + "）" + (netVote.disagreement ? "，来源有分歧按权重判定" : "");
    networkTypeEvidence = datacenterEvidence;
  } else if (netVote.value === "mobile") {
    datacenter = false;
    networkType = authoritativeNet ? "移动网络（数据源判定）" : "移动网络（运营商推测）";
    if (!authoritativeNet) typeInferred = true;
    networkTypeEvidence = "多源投票（" + netVote.evidence + "）" +
      (authoritativeNet ? "" : "；运营商/ASN：" + [orgText, asnText].filter(Boolean).join(" · ") + "（推测，非权威判定）");
  } else if (netVote.value === "residential") {
    if (authoritativeNet) {
      datacenter = false; networkType = "住宅宽带（数据源判定）";
    } else {
      networkType = "住宅宽带（运营商推测）"; typeInferred = true;
    }
    networkTypeEvidence = "多源投票（" + netVote.evidence + "）" +
      (authoritativeNet ? "" : "；运营商/ASN：" + [orgText, asnText].filter(Boolean).join(" · ") + "（推测，非权威判定；同一运营商也可能含政企或移动用户）") +
      (netVote.disagreement ? "，来源有分歧按权重判定" : "");
  } else if ((proxyInfo && proxyInfo.proxy === false) || (ipqs && ipqs.proxy === false)) {
    networkType = "疑似住宅（推测）";
    networkTypeEvidence = "数据源未标记代理且未命中机房特征，只能推测住宅（非权威判定）";
    typeInferred = true;
  } else {
    unknowns.push("住宅/机房类型（无明确数据，不冒充住宅）");
  }
  if (netVote.disagreement) unknowns.push("网络类型来源分歧（" + netVote.evidence + "），已按权重投票并降低置信度");

  // 匿名出口投票：proxycheck / IPQS / IPinfo(付费privacy) 各一票权重3
  const anonVoteFor = (field) => resolveVotes([
    proxyInfo && proxyInfo[field] !== null ? { source: "proxycheck", value: proxyInfo[field], weight: 3, label: proxyInfo[field] ? "是" : "否" } : null,
    ipqs && ipqs[field] !== null ? { source: "IPQualityScore", value: ipqs[field], weight: 3, label: ipqs[field] ? "是" : "否" } : null,
    ipinfo && ipinfo[field] !== null ? { source: "IPinfo", value: ipinfo[field], weight: 3, label: ipinfo[field] ? "是" : "否" } : null,
    ipquery ? { source: "IPQuery", value: ipquery[field], weight: 2, label: ipquery[field] ? "是" : "否" } : null,
    shodan && shodan.tags.includes(field) ? { source: "Shodan标签", value: true, weight: 1.5, label: field + "标签" } : null,
    hackmyip && hackmyip[field] !== null && hackmyip[field] !== undefined ? { source: "HackMyIP", value: hackmyip[field], weight: 1.5, label: hackmyip[field] ? "名单命中" : "名单未命中" } : null,
    ...optionalSources.filter((o) => o[field] !== null && o[field] !== undefined)
      .map((o) => ({ source: o.source, value: o[field], weight: 2.5, label: o[field] ? "是" : "否" })),
  ]);
  const proxyVote = anonVoteFor("proxy"), vpnVote = anonVoteFor("vpn"), torVote = anonVoteFor("tor");
  const anonChecked = proxyVote.value !== null || vpnVote.value !== null || torVote.value !== null;
  if (proxyVote.disagreement || vpnVote.disagreement || torVote.disagreement) {
    disagreement = true;
    unknowns.push("代理/VPN/Tor 来源分歧，已按权重投票并降低置信度");
  }
  const riskParts = [
    proxyInfo && typeof proxyInfo.risk === "number" ? { v: proxyInfo.risk, w: 3 } : null,
    ipqs && typeof ipqs.fraudScore === "number" ? { v: ipqs.fraudScore, w: 3 } : null,
    ipquery && typeof ipquery.risk === "number" ? { v: ipquery.risk, w: 2 } : null,
    ...optionalSources.filter((o) => typeof o.risk === "number").map((o) => ({ v: o.risk, w: 2.5 })),
  ].filter(Boolean);
  const upstreamRisk = riskParts.length
    ? Math.round(riskParts.reduce((a, x) => a + x.v * x.w, 0) / riskParts.reduce((a, x) => a + x.w, 0)) : null;

  if (!anonChecked) {
    unknowns.push(proxycheckSkippedReason || ipqsSkippedReason
      ? "代理/VPN/Tor（" + (proxycheckSkippedReason || ipqsSkippedReason) + "，降级未检测）"
      : (proxycheckKey || ipqsKey)
        ? "代理/VPN/Tor（数据源查询失败或额度问题）"
        : "代理/VPN/Tor（未配置 PROXYCHECK_KEY / IPQS_KEY，降级未检测）");
  }

  // 原生/广播：RDAP 注册国 vs 定位国（定位为网段名推测时原生也标推测，v0.7.4）
  const locCc = effectiveLocation && effectiveLocation.countryCode ? effectiveLocation.countryCode.toUpperCase()
    : cfUsable && cfUsable.country ? String(cfUsable.country).toUpperCase() : null;
  const regCc = registration && registration.regCountry;
  let native = null;
  let nativeInferred = false;
  let broadcastEvidence = null;
  // 任一实体域名 ccTLD 与定位国不一致即广播推测（v0.7.2：不只看第一个域名）
  const allDomains = registration ? (registration.orgDomains && registration.orgDomains.length ? registration.orgDomains : [registration.orgDomain].filter(Boolean)) : [];
  const mismatchDomain = locCc ? allDomains.find((d) => { const cc = domainCountry(d); return cc && cc !== locCc; }) : null;
  const domCc = mismatchDomain ? domainCountry(mismatchDomain) : null;
  if (mismatchDomain && domCc && locCc) {
    // AS/组织域名 ccTLD 与定位国不一致 → 广播推测（如 akari.hk 定位 TW；
    // RDAP 网段注册国可能已改成定位国，IPPure 类口径仍按 AS 归属判广播）
    native = false;
    nativeInferred = !!inferredLocation; // v0.8.5 定位为网段名推测时广播判定同样标推测
    broadcastEvidence = "组织域名 " + mismatchDomain + "（" + domCc + "）与定位国 " + locCc + " 不一致，广播推测（非权威判定）";
  } else if (regCc && locCc) {
    native = regCc === locCc;
    nativeInferred = !!inferredLocation;
    if (!native) broadcastEvidence = "注册国 " + regCc + " 与定位国 " + locCc + " 不一致（RDAP 注册数据）";
  }
  // v0.9.18 原生/广播自动兜底：RDAP 无注册国时用住宅/移动 ASN 注册国对照定位国（推测标注）
  const asnCc = asnCountry(asnText);
  if (native === null && asnCc && locCc) {
    native = asnCc === locCc;
    nativeInferred = true;
    broadcastEvidence = native ? null
      : "运营商 ASN 注册国 " + asnCc + " 与定位国 " + locCc + " 不一致，广播推测（非权威判定）";
  }
  // v0.8.1 定位源分歧（≥3源国家不一致，如 WARP 各源报 CN/US/EG）→ 广播推测
  if (locationDisagreement && native !== false) {
    native = false; nativeInferred = true;
    broadcastEvidence = "定位源国家分歧（" + locVoteEntries.filter((e) => e.countryCode).map((e) => e.source + "→" + e.countryCode).join("；") + "），多数决 " + locMajority.countryCode + "，广播推测（非权威判定）";
  } else if (locationDisagreement && native === false && broadcastEvidence) {
    broadcastEvidence += "；定位源亦分歧（多数决 " + locMajority.countryCode + "）";
  }
  if (locationDisagreement) unknowns.push("定位源国家分歧（" + Object.entries(locMajority.counts).map(([k, v]) => k + "×" + v).join("、") + "），已多数决并判广播推测");
  // IPinfo AS 域名 ccTLD 投票（免费档也有 as_domain）
  const ipinfoDomCc = ipinfo && ipinfo.asDomain ? domainCountry(ipinfo.asDomain) : null;
  const nativeVotes = resolveVotes([
    native !== null ? { source: "RDAP/域名", value: native, weight: 2, label: native ? "原生" : "广播" } : null,
    ipinfoDomCc && locCc ? { source: "IPinfo AS域名", value: ipinfoDomCc === locCc, weight: 1.5, label: ipinfo.asDomain + (ipinfoDomCc === locCc ? " 同国" : " 异国") } : null,
  ]);
  if (!locationDisagreement && nativeVotes.value !== null && nativeVotes.value !== native) {
    native = nativeVotes.value;
    if (!native && !broadcastEvidence) broadcastEvidence = "多源投票判广播（" + nativeVotes.evidence + "）";
    if (native) broadcastEvidence = null;
  } else if (native === false && nativeVotes.evidence) {
    broadcastEvidence = (broadcastEvidence || "广播") + "；投票：" + nativeVotes.evidence;
  }
  if (nativeVotes.disagreement) { disagreement = true; unknowns.push("原生/广播来源分歧（" + nativeVotes.evidence + "），已按权重投票"); }
  if (native === null) unknowns.push("原生/广播（" + (!registration ? "RDAP 注册数据查询失败" : !regCc ? "注册记录无国家字段" : "定位国家缺失") + "）");
  unknowns.push("住宅代理识别、人工标注、蜜罐历史、共享人数（免费数据查不到）");
  if (inferredLocation) unknowns.push("归属地为运营商/网段名推测（定位数据源查询失败）");
  else if (!location && !cfUsable) unknowns.push("定位/ASN（定位数据源查询失败）");
  else if (!location) unknowns.push("定位数据源查询失败，归属地/ASN 为 Cloudflare 连接数据（仅查本人 IP 时可用）");
  if (ipFamily(ip) === 6) unknowns.push("黑名单（公开 DNSBL 多不支持 IPv6 反查）");

  const hits = blacklists.filter((b) => b.status === "hit");
  const blWeighted = hits.reduce((sum, b) => sum + (b.weight || 1), 0);
  const blChecked = blacklists.filter((b) => b.status === "hit" || b.status === "miss").length;

  const sourcesAnswered = [location, proxyInfo, ipinfo, ipqs, registration].filter(Boolean).length + (blChecked > 0 ? 1 : 0);
  const riskSources = (proxyInfo ? 1 : 0) + (ipqs ? 1 : 0) + (blChecked > 0 ? 1 : 0);

  const anonTrueSources = new Set();
  if (proxyInfo && (proxyInfo.proxy || proxyInfo.vpn || proxyInfo.tor)) anonTrueSources.add("proxycheck");
  if (ipqs && (ipqs.proxy || ipqs.vpn || ipqs.tor)) anonTrueSources.add("IPQualityScore");
  if (ipinfo && (ipinfo.proxy || ipinfo.vpn || ipinfo.tor)) anonTrueSources.add("IPinfo");
  if (ipquery && (ipquery.proxy || ipquery.vpn || ipquery.tor)) anonTrueSources.add("IPQuery");
  if (hackmyip && hackmyip.proxy) anonTrueSources.add("HackMyIP");
  for (const o of optionalSources) if (o.proxy || o.vpn || o.tor) anonTrueSources.add(o.source);
  const scored = scoreSignals({
    residentialNative: netVote.value === "residential" && native === true,
    anonSourceCount: anonTrueSources.size,
    datacenter,
    datacenterEvidence,
    datacenterVotes,
    proxy: proxyVote.value, vpn: vpnVote.value, tor: torVote.value,
    upstreamRisk,
    blacklistHits: hits.length,
    blacklistWeighted: blWeighted,
    blacklistHitNames: hits.map((b) => b.name),
    anonEvidenceDetail: [proxyVote.value ? "代理投票：" + proxyVote.evidence : null,
      vpnVote.value ? "VPN投票：" + vpnVote.evidence : null,
      torVote.value ? "Tor投票：" + torVote.evidence : null].filter(Boolean).join("；") || null,
    broadcast: native === false ? true : native === true ? false : null,
    broadcastEvidence,
    sourcesAnswered,
    riskSources,
    disagreement,
  });

  // 暂定呈现（真机教训 2026-12-18）：关键信号未检测时，低分不许冒充「极度纯净」结论。
  // 代理/VPN/Tor 未查、或网络类型未知 → 分数只是暂定，置信度压到低，页面带星号+数据不完整徽标。
  // v0.6.4 数据不足封顶：类型未知+代理未查时纯净度最高 85（风险至少 15），
  // 不许「没查到」冒充 100 分。v0.7.4 放宽：proxycheck 已查 + 住宅推测/机房判定 +
  // 黑名单已查时，仅定位缺失（或定位为网段名推测）不再封顶——国内直连卡曾因此被压 85*。
  // 定位与类型双缺失仍封顶。
  const typeKnown = datacenter !== null || typeInferred;
  const locationMissing = !effectiveLocation && !cfUsable;
  const purityCapped = (datacenter === null && !typeInferred && !anonChecked)
    || (locationMissing && !typeKnown);
  if (purityCapped && scored.score < 15) {
    const capNote = "数据不足封顶：关键信号未检测（" +
      (locationMissing && !typeKnown ? "定位与住宅/机房类型双缺失" : "住宅/机房类型未知且代理/VPN 未查") +
      "），纯净度最高 85，不冒充满分";
    scored.deductions.push({ item: "数据不足封顶", points: 15 - scored.score, evidence: capNote });
    scored.caps.push(capNote);
    scored.score = 15;
    scored.band = bandForScore(15);
  }
  const provisionalReasons = [];
  if (!anonChecked) provisionalReasons.push("代理/VPN/Tor 未检测");
  if (datacenter === null && !typeInferred) provisionalReasons.push("住宅/机房类型未知");
  // v0.7.5 线上实查：定位源全挂时原生/广播判不了，分数却不带星、数据状态还写「完整」，
  // 且因 degraded 只看 proxyInfo，这种残缺结果被长缓存 24 小时（8.8.8.8 实测）。
  // 定位真缺失（推测兜底也没有）→ 暂定带星；定位或注册任一缺失 → degraded 短缓存，
  // 源恢复后 10 分钟内自动查到完整结果。国内推测定位不算缺失，不受影响。
  if (locationMissing) provisionalReasons.push("定位未检测（原生/广播判不了）");
  if (purityCapped) provisionalReasons.push("数据不足封顶（纯净度最高 85）");
  const provisional = provisionalReasons.length > 0;
  // 代理/VPN 完全没查 → 置信度低；查了代理但网络类型未知 → 中
  const voteAgreement = [netVote.agreement, proxyVote.agreement, nativeVotes.agreement].filter((x) => x !== null);
  const minAgreement = voteAgreement.length ? Math.min(...voteAgreement) : null;
  const confidence = !anonChecked ? "低"
    : provisional || inferredLocation || disagreement || (minAgreement !== null && minAgreement < 0.75) ? "中"
    : scored.confidence;
  const verdictLabel = provisional
    ? (scored.score <= 25 ? "暂定 · 数据不完整" : scored.band + "（暂定）")
    : scored.band;

  return {
    ok: true, ip, family: ipFamily(ip), version: VERSION, checkedAt,
    score: scored.score, band: scored.band, verdictLabel,
    scoreDisplay: scored.score + "%" + (provisional ? "*" : ""),
    purity: Math.max(0, Math.min(100, 100 - scored.score)),
    purityDisplay: Math.max(0, Math.min(100, 100 - scored.score)) + (provisional ? "*" : ""),
    provisional, provisionalReasons, confidence,
    deductions: scored.deductions, caps: scored.caps,
    location: effectiveLocation || (cfUsable ? {
      country: cfUsable.country || null, countryCode: cfUsable.country || null,
      region: cfUsable.region || null, city: cfUsable.city || null,
      timezone: cfUsable.timezone || null, asn: cfUsable.asn ? "AS" + cfUsable.asn : null,
      org: cfUsable.asOrganization || null, isp: null,
      ...(validCoords(cfUsable.latitude, cfUsable.longitude) || { latitude: null, longitude: null }),
      source: "Cloudflare 连接数据",
    } : null),
    network: {
      type: networkType,
      typeEvidence: networkTypeEvidence,
      typeInferred,
      reverseHostname: reverseHostname || null,
      asn: (location && location.asn) || (ipinfo && ipinfo.asn) || (proxyInfo && proxyInfo.asn) || (cfUsable && cfUsable.asn ? "AS" + cfUsable.asn : null),
      // v0.5.3：运营商显示优先 RDAP 网段名（如 NETSOLVE...），定位源只给 IDC 这类泛称时不用它当名字；扣分证据仍按原 orgText
      // v0.8.5：定位全挂时优先 RDAP 真实公司名（如 Akari Networks Limited），网段名只作最后兜底
      org: (location && location.org && !/^(idc|isp|hosting|cloud)$/i.test(String(location.org).trim()) ? location.org : null)
        || (registration && registration.orgName) || (location && (location.org || location.isp))
        || (cfUsable && cfUsable.asOrganization) || (registration && registration.netName) || null,
    },
    registration: registration ? {
      regCountry: regCc, netName: registration.netName, orgName: registration.orgName || null,
      orgDomain: registration.orgDomain || null, orgDomains: registration.orgDomains || [], range: registration.range,
      regDate: registration.regDate, rir: registration.rir, source: "RDAP",
    } : null,
    locationSources: [
      ...locVoteEntries.map((e) => ({ source: e.source, country: e.country || null, countryCode: e.countryCode || null, region: e.region || null, city: e.city || null, status: e.countryCode ? "ok" : "未检测", majority: !!e.countryCode && e.countryCode === locMajority.countryCode })),
      ...(inferredLocation ? [{ source: inferredLocation.source, country: inferredLocation.country, countryCode: inferredLocation.countryCode, region: inferredLocation.region, city: inferredLocation.city, status: "推测", majority: false, inferred: true }] : []),
      ...(registration ? [{ source: "RDAP 注册国", country: regCc, countryCode: regCc, region: null, city: null, status: regCc ? "ok" : "未检测", majority: false, registration: true }] : []),
    ],
    locationDisagreement,
    votes: {
      network: { value: netVote.value, agreement: netVote.agreement, disagreement: netVote.disagreement, evidence: netVote.evidence, list: netVote.votes },
      proxy: { value: proxyVote.value, agreement: proxyVote.agreement, disagreement: proxyVote.disagreement, evidence: proxyVote.evidence, list: proxyVote.votes },
      vpn: { value: vpnVote.value, agreement: vpnVote.agreement, disagreement: vpnVote.disagreement, evidence: vpnVote.evidence, list: vpnVote.votes },
      tor: { value: torVote.value, agreement: torVote.agreement, disagreement: torVote.disagreement, evidence: torVote.evidence, list: torVote.votes },
      native: { value: native, agreement: nativeVotes.agreement, disagreement: nativeVotes.disagreement, evidence: nativeVotes.evidence, list: nativeVotes.votes },
    },
    sharedUsers: { status: "无法检测", reason: "共享人数需蜜罐/历史行为数据，免费数据源没有，本站不估算" },
    scenarios: scenarioSuitability({ score: scored.score, datacenter, typeInferred, proxy: proxyVote.value, vpn: vpnVote.value, tor: torVote.value, native, blacklistHits: hits.length, provisional }),
    checklist: [
      { section: "ASN / 运营商", rows: [
        { label: "ASN", value: asnText || "未检测" },
        { label: "运营商", value: orgText ? orgText.split(" ").slice(0, 6).join(" ") : "未检测" },
        { label: "反向域名", value: reverseHostname || "未检测" },
        { label: "注册网段", value: (registration && registration.range) || "未检测" },
      ]},
      { section: "IP来源（原生/广播）", rows: [
        { label: "判定", value: native === null ? "未检测" : native ? "原生IP" + (nativeInferred ? "（推测）" : "") : "广播IP" + (nativeInferred || broadcastEvidence ? "（推测）" : "") },
        { label: "证据", value: broadcastEvidence || (nativeVotes.evidence || (regCc && locCc ? "注册国 " + regCc + " 与定位国 " + locCc + " 一致" : "注册/定位数据不足")) },
      ]},
      { section: "IP属性（住宅/机房/移动）", rows: [
        { label: "判定", value: networkType },
        { label: "投票", value: netVote.evidence || "无数据源投票，未检测" },
      ]},
      { section: "代理 / VPN / Tor（逐源）", rows: [
        { label: "代理", value: proxyVote.value === null ? "未检测" : proxyVote.value ? "是" : "否", evidence: proxyVote.evidence || "无数据源" },
        { label: "VPN", value: vpnVote.value === null ? "未检测" : vpnVote.value ? "是" : "否", evidence: vpnVote.evidence || "无数据源" },
        { label: "Tor", value: torVote.value === null ? "未检测" : torVote.value ? "是" : "否", evidence: torVote.evidence || "无数据源" },
        { label: "上游风险分", value: upstreamRisk === null ? "未检测" : upstreamRisk + " / 100" },
      ]},
      { section: "风险分构成", rows: scored.deductions.length
        ? scored.deductions.map((d) => ({ label: d.item, value: "+" + d.points, evidence: d.evidence }))
        : [{ label: "扣分项", value: provisional ? "暂定，未检出（关键信号未检测）" : "未检出" }] },
      { section: "黑名单", rows: blacklists.map((b) => ({ label: b.name, value: b.status === "hit" ? "命中" : b.status === "miss" ? "未命中" : b.status === "unable" ? "无法检测" : "未检测", evidence: b.note || "" })) },
      { section: "共享用户数", rows: [{ label: "共享人数", value: "无法检测", evidence: "需蜜罐/历史行为数据，免费数据源没有，本站不估算" }] },
      { section: "公开扫描/路由（v0.9）", rows: [
        { label: "Shodan标签", value: shodan ? (shodan.tags.join(", ") || "无标签") : "未检测", evidence: shodan && shodan.ports.length ? "开放端口 " + shodan.ports.join(",") : "" },
        { label: "RIPEstat前缀", value: ripestat ? (ripestat.prefix || "未公告") : "未检测", evidence: ripestat && ripestat.rpki ? "RPKI " + ripestat.rpki : "" },
        { label: "OTX脉冲", value: otx ? String(otx.pulses) : "未检测", evidence: "威胁情报引用数，只展示不评分" },
        { label: "BGPView前缀", value: bgpview ? (bgpview.prefix || "未公告") : "未检测", evidence: bgpview ? [bgpview.asn, bgpview.holder, bgpview.countryCode].filter(Boolean).join(" · ") : "" },
        { label: "Team Cymru ASN", value: cymru ? (cymru.asn || "未检测") : "未检测", evidence: cymru ? [cymru.prefix, cymru.countryCode, cymru.registry].filter(Boolean).join(" · ") : "" },
      ] },
    ],
    flags: {
      proxy: proxyVote.value, vpn: vpnVote.value, tor: torVote.value,
      datacenter,
      native,
      nativeInferred,
      broadcast: native === null ? null : !native,
      upstreamRisk,
      proxySource: [proxyInfo ? "proxycheck.io" : null, ipqs ? "IPQualityScore" : null, ipinfo && ipinfo.proxy !== null ? "IPinfo" : null, ipquery ? "IPQuery" : null, hackmyip ? "HackMyIP" : null, ...optionalSources.map((o) => o.source)].filter(Boolean).join(" + ") || null,
    },
    blacklists,
    unknowns,
    degraded: !anonChecked || locationMissing || !registration || provisional, // v0.7.7 类型未知暂定时数据状态不得写完整
    sources: [
      ...locEntries.filter((e) => e.countryCode).map((e) => e.source),
      effectiveLocation && !locEntries.some((e) => e.source === effectiveLocation.source) ? effectiveLocation.source : null,
      proxyInfo ? "proxycheck.io" : null,
      ipinfo ? "IPinfo" : null,
      ipqs ? "IPQualityScore" : null,
      registration ? "RDAP" : null,
      shodan ? "Shodan InternetDB" : null,
      ripestat ? "RIPEstat" : null,
      otx ? "AlienVault OTX" : null,
      bgpview ? "BGPView" : null,
      cymru ? "Team Cymru" : null,
      ...optionalSources.map((o) => o.source),
      blChecked > 0 ? "公开 DNS 黑名单" : null,
    ].filter(Boolean),
    asnLists: asnListsInfo(),
    disclaimer: "风险百分比为本站口径，不是封号概率，与其他检测站分数不可直接比较。",
  };
}


// v0.8.3 IPPure 式多源清单：场景适用推测（类型+风险+匿名+黑名单），不承诺解锁/注册成功
export function scenarioSuitability({ score, datacenter, typeInferred, proxy, vpn, tor, native, blacklistHits, provisional }) {
  const anon = proxy === true || vpn === true || tor === true;
  const lvl = (good, mid) => provisional ? "未检测（数据暂定）" : good ? "较适合（推测）" : mid ? "一般（推测）" : "不适合（推测）";
  return [
    { name: "注册账号", level: lvl(score <= 25 && !anon && !blacklistHits, score <= 40), reason: "风险 " + score + "%" + (anon ? "，匿名出口标记" : "") + (blacklistHits ? "，黑名单命中 " + blacklistHits + " 家" : "") + (datacenter ? "，机房 IP 注册更易触发验证" : "，住宅/移动更接近真实用户") },
    { name: "流媒体", level: lvl(score <= 40 && native === true, score <= 50), reason: native === true ? "原生 IP，片库地区较一致（连通不等于解锁）" : native === false ? "广播 IP，片库地区可能对不上" : "原生/广播未检测" },
    { name: "AI 服务", level: lvl(score <= 40 && !tor, score <= 60), reason: tor ? "Tor 出口多被 AI 服务拦截" : anon ? "匿名出口可能触发 AI 服务验证" : "无匿名标记，地区支持仍以各服务为准" },
  ];
}

// ===== 缓存与限流（KV 可选，内存兜底）=====
const memCache = new Map(); // ip -> {at, report, ttlMs}
const memRate = new Map(); // clientIp -> [timestamps]
const memPromoCounts = new Map(); // slot:event -> count
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DEGRADED_CACHE_TTL_MS = 10 * 60 * 1000; // 降级结果只短缓存：额度恢复/补上密钥后很快能查到满血结果
export const PROXYCHECK_DAILY_CAP_DEFAULT = 700; // v0.9.42.2 免费档 1000/天，计数各节点内存近似，自限保守留 300 余量
let memQuota = { day: "", count: 0 };

export function rateLimited(clientIp, now, limitPerMinute) {
  const limit = limitPerMinute || 60;
  const arr = (memRate.get(clientIp) || []).filter((t) => now - t < 60000);
  if (arr.length >= limit) { memRate.set(clientIp, arr); return true; }
  arr.push(now); memRate.set(clientIp, arr);
  return false;
}

// 缓存键带版本号（v0.3.2 真机教训）：旧版报告（无 provisional、国旗字段缺失、IDC 未扣分）
// 被 KV 命中后计时还被重置成「现在」，checkedAt 一小时前仍被当新鲜结果无限续命。
// 现在：键含 VERSION 换版即失效；新鲜度按报告自己的 checkedAt 算，降级 10 分钟硬过期。
export const REPORT_SCHEMA = "r1"; // v0.9.42.2 缓存键只跟报告结构走，发版不清缓存；结构大改才升 r2
export function cacheKey(ip) { return "report:" + REPORT_SCHEMA + ":" + ip; }
export function cachedReportFresh(report, now) {
  if (!report || !report.ok || report.score == null) return false;
  const at = Date.parse(report.checkedAt || "");
  if (!Number.isFinite(at)) return false;
  const ttl = report.degraded ? DEGRADED_CACHE_TTL_MS : CACHE_TTL_MS;
  return (now || Date.now()) - at < ttl;
}

// v0.9.42 结果缓存改走 Cloudflare 边缘缓存（Cache API，免费不限写入次数）：
// 旧版每访客写一次 KV，流量过 1000/天就把免费档 1000 put/天写满（站长两回收到超额邮件）。
// KV 只留推广配置、额度计数、广告计数等一天几十次的小写入。
function edgeCache() {
  try { return (typeof caches !== "undefined" && caches.default) || null; } catch { return null; }
}
function edgeCacheRequest(ip) {
  return new Request("https://ipgo-cache.invalid/report/" + VERSION + "/" + encodeURIComponent(ip));
}

export async function getCached(env, ip) {
  const key = cacheKey(ip);
  const hit = memCache.get(key);
  if (hit) {
    if (cachedReportFresh(hit.report)) return hit.report;
    memCache.delete(key);
  }
  const cache = edgeCache();
  if (cache) {
    try {
      const res = await cache.match(edgeCacheRequest(ip));
      if (res) {
        const report = await res.json();
        if (cachedReportFresh(report)) {
          memCache.set(key, { at: Date.parse(report.checkedAt), report, ttlMs: report.degraded ? DEGRADED_CACHE_TTL_MS : CACHE_TTL_MS });
          return report;
        }
      }
    } catch { /* 边缘缓存异常不阻断检测 */ }
  }
  return null;
}

export async function putCached(env, ip, report) {
  // 降级报告（没查到代理/VPN）不进长缓存，只内存短缓存，避免把「未检测」钉死 24 小时
  const ttlMs = report.degraded ? DEGRADED_CACHE_TTL_MS : CACHE_TTL_MS;
  memCache.set(cacheKey(ip), { at: Date.parse(report.checkedAt || "") || Date.now(), report, ttlMs });
  const cache = edgeCache();
  if (!report.degraded && cache) {
    try {
      await cache.put(edgeCacheRequest(ip), new Response(JSON.stringify(report), {
        headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" },
      }));
    } catch { /* 忽略 */ }
  }
}

// 每日 proxycheck 额度保护：/api/check 是公开接口，单 IP 限流挡不住换 IP 批量刷。
// 未命中缓存的新 IP 查询先过这里，超当日上限就降级（代理项标未检测），不把免费额度刷爆。
// 计数为近似值（内存 + 可选 KV，并发下可能略超），所以默认上限留了余量。
export async function claimProxycheckSlot(env, now) {
  const capRaw = env && Number(env.PROXYCHECK_DAILY_CAP);
  const cap = Number.isFinite(capRaw) && capRaw > 0 ? capRaw : PROXYCHECK_DAILY_CAP_DEFAULT;
  const day = new Date(now || Date.now()).toISOString().slice(0, 10); // UTC 日，与上游额度日口径接近即可
  if (memQuota.day !== day) memQuota = { day, count: 0 };
  if (env && env.CACHE_KV) {
    try {
      const raw = await env.CACHE_KV.get("quota:" + day);
      const kvCount = raw ? Number(raw) : 0;
      if (Number.isFinite(kvCount) && kvCount > memQuota.count) memQuota.count = kvCount;
    } catch { /* KV 异常退回内存计数 */ }
  }
  if (memQuota.count >= cap) return false;
  memQuota.count += 1;
  // v0.9.39 KV 写入节流（免费档 1000 put/天，站长收到超额邮件）：计数攒 10 次写一次
  if (env && env.CACHE_KV && memQuota.count % 10 === 0) {
    try { await env.CACHE_KV.put("quota:" + day, String(memQuota.count), { expirationTtl: 172800 }); } catch { /* 忽略 */ }
  }
  return true;
}


// v0.8 通用额度保护：IPQS 免费档 1000/月+35/天，默认自限 30/天；IPinfo Lite 无限，
// 默认自限 10000/天防滥用。计数内存+可选KV，近似值。
export const IPQS_DAILY_CAP_DEFAULT = 30;
export const IPINFO_DAILY_CAP_DEFAULT = 10000;
const memSourceQuota = new Map();
export async function claimSourceSlot(env, name, capDefault, capEnvName, now) {
  const capRaw = env && Number(env[capEnvName]);
  const cap = Number.isFinite(capRaw) && capRaw > 0 ? capRaw : capDefault;
  const day = new Date(now || Date.now()).toISOString().slice(0, 10);
  const key = name + ":" + day;
  let count = memSourceQuota.get(key) || 0;
  if (env && env.CACHE_KV) {
    try {
      const raw = await env.CACHE_KV.get("quota:" + key);
      const kv = raw ? Number(raw) : 0;
      if (Number.isFinite(kv) && kv > count) count = kv;
    } catch {}
  }
  if (count >= cap) { memSourceQuota.set(key, count); return false; }
  count += 1; memSourceQuota.set(key, count);
  if (env && env.CACHE_KV && count % 50 === 0) {
    try { await env.CACHE_KV.put("quota:" + key, String(count), { expirationTtl: 172800 }); } catch {}
  }
  return true;
}

function jsonResponse(obj, status, lang) {
  const body = lang === "en" ? translateEnText(JSON.stringify(obj)) : JSON.stringify(obj);
  return new Response(body, {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

// 上游诊断（v0.2.2）：逐源报 HTTP 状态/错误名/延迟，看清 Worker 出口被哪家封/限流/超时。
// 不回任何密钥（proxycheck 只报是否已配置，且不实际调用以免耗额度），不回上游响应正文。
export async function debugUpstream(ip, env, fetchFn) {
  const enc = encodeURIComponent(ip);
  const probes = [
    ["ipwhois.io", "https://ipwho.is/" + enc, null],
    ["freeipapi.com", "https://free.freeipapi.com/api/v1/json/" + enc, null],
    ["ipapi.is", "https://api.ipapi.is/?q=" + enc, null],
    ["rdap.org", "https://rdap.org/ip/" + enc, { headers: { accept: "application/rdap+json, application/json" } }],
    ["rdap.arin.net", "https://rdap.arin.net/registry/ip/" + enc, { headers: { accept: "application/rdap+json, application/json" } }],
    ["cloudflare-dns.com (DNSBL DoH)", "https://cloudflare-dns.com/dns-query?name=" +
      encodeURIComponent(ip.split(".").reverse().join(".") + ".zen.spamhaus.org") + "&type=A",
      { headers: { accept: "application/dns-json" } }],
  ];
  const sources = await Promise.all(probes.map(async ([name, url, opt]) => {
    const r = await fetchJsonDetailed(fetchFn, url, opt, 4000);
    return {
      source: name,
      ok: !!r.data,
      status: r.status,
      error: r.error,
      latencyMs: r.latencyMs,
      // 只报「有没有可用字段」，不回正文
      hasData: !!(r.data && (r.data.country_code || r.data.countryCode || r.data.country || r.data.name || typeof r.data.Status === "number")),
    };
  }));
  return {
    ok: true, version: VERSION, ip, checkedAt: new Date().toISOString(),
    proxycheckConfigured: !!(env && env.PROXYCHECK_KEY),
    ipinfoConfigured: !!(env && env.IPINFO_TOKEN),
    ipqsConfigured: !!(env && env.IPQS_KEY),
    optionalConfigured: Object.fromEntries(OPTIONAL_SOURCE_DEFS.map((d) => [d.env, !!(env && env[d.env])])),
    asnLists: asnListsInfo(),
    sources,
    hint: "status 403=多半封机房/Worker 出口，429=限流，error AbortError=超时，ok 但 hasData=false=返回了但无可用字段",
  };
}


// ===== 工具后端（v0.3）：WHOIS/RDAP 查询 + 服务状态聚合 =====
// WHOIS 走 RDAP 公开协议（各 RIR/注册局），不抓 WHOIS 网页、不编造字段，查不到就明说。
export function isValidDomain(d) {
  return typeof d === "string" && d.length <= 253 &&
    /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(d.trim());
}

export async function fetchWhois(query, fetchFn) {
  const q = String(query || "").trim().toLowerCase();
  const opt = { headers: { accept: "application/rdap+json, application/json" } };
  if (isValidIP(q)) {
    const j = await fetchJson(fetchFn, "https://rdap.org/ip/" + encodeURIComponent(q), opt, 5000);
    if (!j) return null;
    const regEvent = (j.events || []).find((e) => e.eventAction === "registration");
    return {
      ok: true, query: q, kind: "ip",
      name: j.name || null,
      country: typeof j.country === "string" && j.country ? j.country.toUpperCase() : null,
      range: j.startAddress && j.endAddress ? j.startAddress + " – " + j.endAddress : null,
      status: Array.isArray(j.status) ? j.status : [],
      registered: regEvent ? String(regEvent.eventDate).slice(0, 10) : null,
      source: "RDAP",
    };
  }
  if (!isValidDomain(q)) return null;
  const j = await fetchJson(fetchFn, "https://rdap.org/domain/" + encodeURIComponent(q), opt, 5000);
  if (!j) return null;
  const ev = (action) => {
    const e = (j.events || []).find((x) => x.eventAction === action);
    return e ? String(e.eventDate).slice(0, 10) : null;
  };
  let registrar = null;
  for (const ent of j.entities || []) {
    if ((ent.roles || []).includes("registrar")) {
      const vcard = ent.vcardArray && ent.vcardArray[1];
      const fn = Array.isArray(vcard) ? vcard.find((x) => x[0] === "fn") : null;
      registrar = (fn && fn[3]) || ent.handle || null;
      break;
    }
  }
  return {
    ok: true, query: q, kind: "domain",
    name: j.ldhName || q,
    status: Array.isArray(j.status) ? j.status : [],
    registrar,
    registered: ev("registration"),
    expires: ev("expiration"),
    nameservers: (j.nameservers || []).map((n) => n.ldhName).filter(Boolean),
    source: "RDAP",
  };
}

// 服务状态：各家官方 Statuspage summary JSON（公开），Worker 端聚合 + 5 分钟内存缓存，
// 避免每个访客直连多家；状态描述原样透传并附中文粗译，拉不到标未检测。
export const STATUS_SOURCES = [
  ["OpenAI / ChatGPT", "https://status.openai.com/api/v2/summary.json"],
  ["Claude", "https://status.claude.com/api/v2/summary.json"],
  ["Cloudflare", "https://www.cloudflarestatus.com/api/v2/summary.json"],
  ["GitHub", "https://www.githubstatus.com/api/v2/summary.json"],
  ["Vercel", "https://www.vercel-status.com/api/v2/summary.json"],
];
let statusCache = { at: 0, data: null };
export async function fetchServiceStatus(fetchFn, now) {
  const t = now || Date.now();
  if (statusCache.data && t - statusCache.at < 5 * 60 * 1000) return statusCache.data;
  const services = await Promise.all(STATUS_SOURCES.map(async ([name, url]) => {
    const r = await fetchJsonDetailed(fetchFn, url, null, 4000);
    const st = r.data && r.data.status;
    if (!st) return { name, ok: false, indicator: null, description: null, error: r.error };
    return {
      name, ok: true,
      indicator: st.indicator || null, // none / minor / major / critical / maintenance
      description: st.description || null,
      updatedAt: (r.data.page && r.data.page.updated_at) || null,
    };
  }));
  const data = { ok: true, version: VERSION, checkedAt: new Date(t).toISOString(), services };
  statusCache = { at: t, data };
  return data;
}


// ===== v0.6 推广后台：/admin 填表加广告（v0.6.7 起简单入口，/ADMIN 大小写不敏感，旧 /promo-admin 保留；密码走 Secret，配置存 KV）=====
// 安全口径：ADMIN_PASSWORD 只从环境 Secret 读，绝不写进代码/日志/聊天；
// 会话 cookie 为 HMAC 签名（密钥由密码派生），HttpOnly + SameSite=Lax，https 下加 Secure，7 天；
// 登录限流、保存带 CSRF token、所有字段校验 + 输出转义。没设密码后台禁用并显示设置说明；
// 没绑 PROMO_KV 时表单可见但保存禁用并显示绑定说明，首页继续用 PROMO_CONFIG 默认值。
export function escHtml(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const PROMO_LABELS = ["自有推广", "广告", "广告 / 推广"];
// 链接归一化：空链接合法（招租占位，首页渲染为不可点卡片）；裸域名自动补 https://；
// 旧占位锚点 #promo-info 归一化为空链接。格式真错（javascript:、无点域名、乱码）返回 null。
export function normalizePromoUrl(u) {
  const s = String(u == null ? "" : u).trim();
  if (!s || s === "#promo-info") return "";
  if (/^https?:\/\//i.test(s)) {
    try { new URL(s); return s; } catch { return null; }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return null; // javascript:/data: 等非 http(s) 协议拒绝
  const candidate = "https://" + s.replace(/^\/\//, "");
  try {
    const url = new URL(candidate);
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname)) return null; // 须是带点的域名
    return candidate;
  } catch { return null; }
}
export function validPromoUrl(u) { return normalizePromoUrl(u) !== null; }

export function validPromoImageUrl(u) {
  try { return new URL(u).protocol === "https:"; } catch { return false; }
}

function normalizePromoSlot(raw, def, errors, name, isTop) {
  const r = (raw && typeof raw === "object") ? raw : {};
  const slot = {
    label: PROMO_LABELS.includes(r.label) ? r.label : def.label,
    title: String(r.title == null ? def.title : r.title).trim().slice(0, 60),
    text: String(r.text == null ? def.text : r.text).trim().slice(0, 120),
    url: String(r.url == null ? def.url : r.url).trim().slice(0, 500), // 下方归一化：空=招租占位，裸域名补 https://
    image: String(r.image == null ? (def.image || "") : r.image).trim().slice(0, 500),
    coupon: String(r.coupon == null ? (def.coupon || "") : r.coupon).trim().slice(0, 40),
    enabled: r.enabled !== false,
  };
  if (isTop) {
    const icon = String(r.icon == null ? (def.icon || "") : r.icon).trim().toLowerCase();
    slot.icon = /^[a-z0-9.-]+$/.test(icon) ? icon : "";
  } else {
    slot.button = String(r.button == null ? (def.button || "去看看") : r.button).trim().slice(0, 20) || "去看看";
  }
  const normalizedUrl = normalizePromoUrl(slot.url);
  if (normalizedUrl !== null) slot.url = normalizedUrl; // 格式错时保留原文回填后台，方便站长改
  if (slot.enabled) {
    if (!slot.title) errors.push(name + "：标题不能为空");
    if (normalizedUrl === null) errors.push(name + "：链接格式不对（可留空做招租占位，或填 example.com / https://example.com）");
    if (slot.image && !validPromoImageUrl(slot.image)) errors.push(name + "：图片/Logo URL 必须是 https 开头的完整网址");
  }
  return slot;
}

// 招租占位识别（旧版固定槽位迁移时先丢弃旧占位，再由 v0.7.3 默认补位统一补回上下招租；
// 两侧旧占位不补回。后台自己加的招租位计入现有位数，不重复补）
function isPromoPlaceholder(raw) {
  if (!raw || typeof raw !== "object") return true;
  return String(raw.url || "") === "#promo-info" || /广告位招租|广告位预留/.test(String(raw.title || ""));
}
const PROMO_GROUP_NAMES = { top: "顶部广告位", left: "左侧广告位", right: "右侧广告位", bottom: "底部广告位" };
function normalizePromoGroup(rawArr, group, errors) {
  const arr = Array.isArray(rawArr) ? rawArr.slice(0, PROMO_CAPS[group]) : [];
  const isTop = group !== "bottom";
  return arr.map((raw, i) => normalizePromoSlot(raw,
    { label: "广告", title: "", text: "", url: "", icon: "", button: "去看看" },
    errors, PROMO_GROUP_NAMES[group] + " " + (i + 1), isTop));
}

// v0.7.3 默认上下招租补位（站长要求保留原来上下的广告招租、不用再手动弄）：
// 总开关开着时，顶部不足 5 位按缺口补空链接招租占位（已有招租计入位数，不重复补）；
// 底部为空补结果下 + 页脚 2 位招租。两侧不补。后台仍可禁用单一位（禁用状态随配置保存、
// 不会被补位顶掉）；直接删除顶部招租则下次加载/保存会按缺口自动补回，想隐藏请用禁用开关或总开关。
function ensureDefaultPromoPlaceholders(config) {
  if (config.enabled === false) return config; // 总开关关：不补位、不显示，后台照常编辑
  let added = 0;
  while (config.top.length < 5) {
    const def = PROMO_TOP_PLACEHOLDERS[added % PROMO_TOP_PLACEHOLDERS.length];
    config.top.push(normalizePromoSlot({ ...def }, def, [], "顶部广告位 " + (config.top.length + 1), true));
    added++;
  }
  if (config.bottom.length === 0) {
    for (const def of PROMO_BOTTOM_PLACEHOLDERS) {
      config.bottom.push(normalizePromoSlot({ ...def }, def, [], "底部广告位 " + (config.bottom.length + 1), false));
    }
  }
  return config;
}

// 校验 + 归一化整份推广配置（后台保存与 KV 读取共用）；不合法返回 errors，调用方回退默认/拒绝保存。
// v0.7 新结构 {enabled, top[], left[], right[], bottom[]} 动态增减；
// 旧结构 {top[5], side[8], resultBelow, footer} 自动迁移：真实广告位保留，旧招租占位先丢弃，
// 再由 ensureDefaultPromoPlaceholders 把上下默认招租补回（两侧旧占位不补）。
export function validatePromoConfig(raw) {
  const errors = [];
  const r = (raw && typeof raw === "object") ? raw : {};
  const isNew = ["enabled", "left", "right", "bottom"].some((k) => k in r);
  let src;
  if (isNew || !("side" in r || "resultBelow" in r || "footer" in r)) {
    src = { enabled: r.enabled !== false, top: r.top, left: r.left, right: r.right, bottom: r.bottom };
  } else {
    const side = Array.isArray(r.side) ? r.side : [];
    src = {
      enabled: true,
      top: (Array.isArray(r.top) ? r.top : []).filter((x) => !isPromoPlaceholder(x)),
      left: side.slice(0, 4).filter((x) => !isPromoPlaceholder(x)),
      right: side.slice(4, 8).filter((x) => !isPromoPlaceholder(x)),
      bottom: [r.resultBelow, r.footer].filter((x) => !isPromoPlaceholder(x)),
    };
  }
  // v0.9.30 示例链接迁移：KV 里若存着开源版示例链接（example.com/.org/.net + 示例链接标题），
  // 按位置换回本站默认链接（原型=科技共享 YouTube/博客/导航；开源版默认即示例，不受影响）。
  if (Array.isArray(src.top)) src.top = src.top.map((x, i) =>
    (x && /^https?:\/\/example\.(com|org|net)\/?$/i.test(String(x.url || "")) && /^示例链接/.test(String(x.title || "")) && PROMO_CONFIG.top[i])
      ? { ...PROMO_CONFIG.top[i], image: x.image || "", coupon: x.coupon || "", enabled: x.enabled !== false } : x);
  const config = ensureDefaultPromoPlaceholders({
    enabled: src.enabled !== false,
    top: normalizePromoGroup(src.top, "top", errors),
    left: normalizePromoGroup(src.left, "left", errors),
    right: normalizePromoGroup(src.right, "right", errors),
    bottom: normalizePromoGroup(src.bottom, "bottom", errors),
  });
  return { ok: errors.length === 0, config, errors };
}

let promoCache = { at: 0, config: null };
export async function loadPromoConfig(env, now) {
  const t = now || Date.now();
  if (promoCache.config && t - promoCache.at < 60 * 1000) return promoCache.config;
  let config = PROMO_CONFIG;
  if (env && env.PROMO_KV) {
    try {
      const raw = await env.PROMO_KV.get("promo:config");
      if (raw) {
        const v = validatePromoConfig(JSON.parse(raw));
        if (v.ok) config = v.config; // KV 里存坏了就回退默认，不让首页挂掉
      }
    } catch { /* KV 异常回退默认 */ }
  }
  promoCache = { at: t, config };
  return config;
}

// --- 后台鉴权 ---
const ADMIN_COOKIE = "promo_admin";
const ADMIN_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const te = new TextEncoder();
function hexOf(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(str) {
  return hexOf(await crypto.subtle.digest("SHA-256", te.encode(str)));
}
async function hmacHex(password, msg) {
  const keyRaw = await crypto.subtle.digest("SHA-256", te.encode("promo-admin-key:" + password));
  const key = await crypto.subtle.importKey("raw", keyRaw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hexOf(await crypto.subtle.sign("HMAC", key, te.encode(msg)));
}
// 定长比较（先哈希再逐字 XOR，避免长度/前缀时序泄漏）
export async function timingSafeEqualStr(a, b) {
  const [ha, hb] = [await sha256Hex(String(a)), await sha256Hex(String(b))];
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}
async function makeSessionValue(password, now) {
  const exp = String((now || Date.now()) + ADMIN_SESSION_MS);
  return exp + "." + await hmacHex(password, "session:" + exp);
}
function parseCookies(request) {
  const out = {};
  for (const part of String(request.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
async function verifySession(request, password, now) {
  const val = parseCookies(request)[ADMIN_COOKIE] || "";
  const dot = val.indexOf(".");
  if (dot < 1) return null;
  const exp = val.slice(0, dot);
  if (!/^\d+$/.test(exp) || Number(exp) < (now || Date.now())) return null;
  const expect = exp + "." + await hmacHex(password, "session:" + exp);
  return await timingSafeEqualStr(val, expect) ? val : null;
}
async function csrfTokenFor(sessionValue, password) {
  return (await hmacHex(password, "csrf:" + sessionValue)).slice(0, 40);
}
function sessionCookieHeader(value, url) {
  // Path=/（v0.6.7）：/admin 与旧 /promo-admin 共用同一会话 cookie
  return ADMIN_COOKIE + "=" + value + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    Math.floor(ADMIN_SESSION_MS / 1000) + (url.protocol === "https:" ? "; Secure" : "");
}

function adminShell(title, body, wide) {
  return "<!DOCTYPE html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
    "<meta name=\"robots\" content=\"noindex,nofollow\"><link rel=\"icon\" type=\"image/svg+xml\" href=\"" + ICON_DATA_URI + "\"><title>" + escHtml(title) + " · IP 纯净度检测</title>" +
    "<style>body{font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;background:#f5f6f8;color:#171717;margin:0;padding:24px 16px 60px}" +
    ".box{max-width:760px;margin:0 auto;background:#fff;border:1px solid #ebebeb;border-radius:14px;padding:22px}" +
    "h1{font-size:19px;margin:0 0 6px}h2{font-size:15px;margin:22px 0 8px}.muted{color:#737373;font-size:13px;line-height:1.7}" +
    "label{display:block;font-size:13px;font-weight:700;margin:12px 0 4px}" +
    "input[type=text],input[type=url],input[type=password],select{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #ddd;border-radius:9px;font-size:14px}" +
    ".slot{border:1px solid #ebebeb;border-radius:12px;padding:6px 16px 16px;margin:14px 0;background:#fbfbfb}" +
    ".row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.row>div{flex:1;min-width:180px}" +
    "button{border:0;background:#0f74c9;color:#fff;border-radius:10px;padding:11px 26px;font-size:15px;font-weight:700;cursor:pointer}" +
    "button:disabled{background:#b9c6d2;cursor:not-allowed}.ghost{background:#fff;color:#555;border:1px solid #ddd}" +
    ".err{background:#fdecec;color:#c22447;border:1px solid #f3a3b5;border-radius:10px;padding:10px 14px;font-size:14px}" +
    ".ok{background:#e6f6ec;color:#147a3c;border:1px solid #93d8ab;border-radius:10px;padding:10px 14px;font-size:14px}" +
    ".warn{background:#fdf3dd;color:#8a5a00;border:1px solid #f5c48a;border-radius:10px;padding:10px 14px;font-size:14px;line-height:1.7}" +
    ".icon-prev{width:30px;height:30px;border-radius:7px;object-fit:contain;background:#f0f0f0;vertical-align:middle}" +
    ".logo-prev{height:38px;width:auto;max-width:110px;object-fit:contain;background:#f0f0f0;border-radius:7px;vertical-align:middle;margin-top:6px}" +
    ".wrap{max-width:1000px;margin:0 auto}" + ".topbar{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #ebebeb;border-radius:999px;padding:8px 8px 8px 18px;box-shadow:0 2px 10px rgba(0,0,0,.05)}" + ".topbar h1{font-size:16px;margin:0;flex:1}.topbar .muted{font-size:12px}" + ".tabs{display:flex;gap:8px;margin:14px 0;flex-wrap:wrap}" + ".tab{border:1px solid #e3e3e3;background:#fff;color:#333;border-radius:999px;padding:8px 18px;font-size:14px;font-weight:700;cursor:pointer}" + ".tab.on{background:#0f74c9;color:#fff;border-color:#0f74c9}" + ".grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}" + ".grid.side{grid-template-columns:repeat(auto-fill,minmax(300px,1fr))}" + ".pcard{background:#fff;border:1px solid #ebebeb;border-radius:12px;overflow:hidden;cursor:pointer;text-align:left;padding:0;color:#171717;font-weight:400}" + ".pcard:hover{border-color:#0f74c9;box-shadow:0 4px 14px rgba(15,116,201,.14)}" + ".pcard.off{opacity:.45}" + ".pimg{height:76px;background:linear-gradient(120deg,#eef4fb,#e8f6ec);display:flex;align-items:center;gap:10px;padding:10px 12px;box-sizing:border-box}" + ".grid.side .pimg{height:90px}.pimg img.cover{width:100%;height:100%;object-fit:cover}" + ".pimg.has-cover{padding:0}.pimg .icon-prev{width:34px;height:34px}" + ".pbody{padding:10px 12px}.pbody b{font-size:14px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" + ".pbody span{font-size:12px;color:#737373;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}" + ".pfoot{display:flex;align-items:center;gap:8px;padding:0 12px 12px;font-size:12px;color:#737373}" + ".pfoot label{margin:0;font-size:12px;display:flex;gap:5px;align-items:center;cursor:pointer}" + ".pill{background:linear-gradient(90deg,#7c3aed,#e5486c);color:#fff;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700}" + ".overlay{position:fixed;inset:0;background:rgba(20,24,30,.45);display:none;align-items:center;justify-content:center;z-index:50;padding:16px;box-sizing:border-box}" + ".overlay.open{display:flex}.sheet{background:#fff;color:#171717;border-radius:16px;max-width:560px;width:100%;max-height:88vh;overflow:auto;scrollbar-gutter:stable;overscroll-behavior:contain;padding:20px 34px 20px 20px;box-sizing:border-box}" + ".sheet h2{margin:0;font-size:16px}.sheet .head{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:10px;background:#fff;margin:-20px -34px 12px -20px;padding:14px 34px 10px 20px;border-bottom:1px solid #ebebeb}.sheet .head h2{flex:1;min-width:0}" + ".xbtn{flex:none;background:#f5f7f9;color:#171717;border:1px solid #d9e1e8;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:700;box-shadow:0 2px 8px rgba(20,40,60,.12)}" + ".danger{background:#fff;color:#c22447;border:1px solid #f3a3b5}" + ".addbtn{background:#fff;color:#0f74c9;border:1px dashed #0f74c9;border-radius:12px;padding:14px;font-size:14px;font-weight:700;cursor:pointer;width:100%}" + ".addbtn:disabled{color:#b9c6d2;border-color:#d5dde4;cursor:not-allowed}" + ".empty{color:#737373;font-size:13px;text-align:center;padding:18px 0 6px}" + ".switch{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:700;margin:0;cursor:pointer;white-space:nowrap}" + ".switch input{width:18px;height:18px;accent-color:#0f74c9}" + ".slot-wrap{display:contents}" + "@media(max-width:560px){.grid,.grid.side{grid-template-columns:1fr 1fr}.pimg{height:60px}}" + "code{background:#f0f0f0;border-radius:5px;padding:1px 6px;font-size:13px}ol{line-height:1.9;font-size:14px}</style></head>" +
    "<body><div class=\"" + (wide ? "wrap" : "box") + "\">" + body + "</div></body></html>";
}
function adminResponse(html, status, extraHeaders) {
  return new Response(html, {
    status: status || 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...(extraHeaders || {}) },
  });
}
const ADMIN_SETUP_HTML =
  "<h1>推广后台还没启用</h1><p class=\"muted\">先在 Cloudflare 控制台完成两步（都不用改代码）：</p><ol>" +
  "<li>打开这个 Worker → 设置 → 变量和密钥 → 添加<b>密钥</b>，名称 <code>ADMIN_PASSWORD</code>，值填你自己定的后台密码（不要发到聊天里）。</li>" +
  "<li>存储和数据库 → KV → 创建命名空间（名字自己随便敲一串无意义的，别带敏感词）→ 回 Worker 设置 → 绑定 → 添加 KV 命名空间绑定，变量名填 <code>PROMO_KV</code>，选刚创建的那个。</li></ol>" +
  "<p class=\"muted\">两步都做完后刷新本页，就能登录填表加广告。没启用前首页推广位用代码里的默认配置，照常显示。</p>";

function adminSlotFields(prefix, name, cfg, isTop) {
  const labelOpts = PROMO_LABELS.map((l) =>
    "<option value=\"" + escHtml(l) + "\"" + (cfg.label === l ? " selected" : "") + ">" + escHtml(l) + "</option>").join("");
  return "<div class=\"row\"><div><label>标题</label><input type=\"text\" data-f=\"title\" maxlength=\"60\" value=\"" + escHtml(cfg.title) + "\"></div>" +
    "<div><label>角标</label><select data-f=\"label\">" + labelOpts + "</select></div></div>" +
    "<label>副标题</label><input type=\"text\" data-f=\"text\" maxlength=\"120\" value=\"" + escHtml(cfg.text) + "\">" +
    "<label>链接（可留空：招租占位不可点；填 example.com 自动补 https://，图标按域名自动抓）</label><input type=\"text\" inputmode=\"url\" data-f=\"url\" maxlength=\"500\" placeholder=\"留空 = 广告位招租占位\" value=\"" + escHtml(cfg.url) + "\">" +
    (isTop ? "" : "<label>按钮文字</label><input type=\"text\" data-f=\"button\" maxlength=\"20\" value=\"" + escHtml(cfg.button || "") + "\">") +
    "<label>图片/Logo URL（可选，https；填了首页显示大图，不填自动抓 favicon）</label>" +
    "<input type=\"text\" inputmode=\"url\" data-f=\"image\" maxlength=\"500\" placeholder=\"https://example.com/logo.png\" value=\"" + escHtml(cfg.image || "") + "\" " +
    "oninput=\"var i=document.getElementById('" + prefix + "_imgprev');if(this.value.indexOf('https://')===0){i.src=this.value;i.style.display=''}else{i.style.display='none'}\">" +
    "<img class=\"logo-prev\" id=\"" + prefix + "_imgprev\" alt=\"Logo 预览\" src=\"" + escHtml(cfg.image || "") + "\"" + (cfg.image ? "" : " style=\"display:none\"") + " onerror=\"this.style.display='none'\">" +
    "<label>优惠码/角标文字（可选，如 优惠券：XXXX，首页显示为药丸标签）</label>" +
    "<input type=\"text\" data-f=\"coupon\" maxlength=\"40\" value=\"" + escHtml(cfg.coupon || "") + "\">";
}

function adminSlotCard(prefix, name, cfg, isTop, kvBound, group) {
  const iconDomain = isTop ? (cfg.icon || (() => { try { return new URL(cfg.url).hostname; } catch { return ""; } })()) : "";
  const fav = iconDomain
    ? "<img class=\"icon-prev\" alt=\"\" src=\"https://" + escHtml(iconDomain) + "/favicon.ico\" " +
      "onerror=\"if(!this.dataset.fb){this.dataset.fb=1;this.src='https://www.google.com/s2/favicons?domain=" + escHtml(iconDomain) + "&sz=64'}else{this.style.display='none'}\">"
    : "";
  const preview = cfg.image
    ? "<div class=\"pimg has-cover\"><img class=\"cover\" alt=\"\" src=\"" + escHtml(cfg.image) + "\" onerror=\"this.parentNode.classList.remove('has-cover');this.remove()\"></div>"
    : "<div class=\"pimg\">" + fav + "<b style=\"font-size:14px\">" + escHtml(cfg.title) + "</b></div>";
  const on = cfg.enabled !== false;
  return "<div class=\"slot-wrap\" data-group=\"" + group + "\">" +
    "<div class=\"pcard" + (on ? "" : " off") + "\" data-card=\"" + prefix + "\" role=\"button\" tabindex=\"0\" title=\"点击编辑\">" +
    preview +
    "<div class=\"pbody\"><b>" + escHtml(name) + " · " + escHtml(cfg.title) + "</b><span>" + escHtml(cfg.text) + "</span><span>" + escHtml(cfg.url) + "</span></div>" +
    "<div class=\"pfoot\"><label onclick=\"event.stopPropagation()\"><input type=\"checkbox\" data-f=\"enabled\" value=\"1\"" + (on ? " checked" : "") +
    " onchange=\"this.closest('.pcard').classList.toggle('off',!this.checked)\">启用</label>" +
    (cfg.coupon ? "<span class=\"pill\">" + escHtml(cfg.coupon) + "</span>" : "") +
    "<span style=\"margin-left:auto\">点击编辑 ›</span></div></div>" +
    "<div class=\"overlay\" id=\"modal-" + prefix + "\"><div class=\"sheet\">" +
    "<div class=\"head\"><h2>" + escHtml(name) + "</h2><button type=\"button\" class=\"xbtn\" data-close>✕ 关闭</button></div>" +
    adminSlotFields(prefix, name, cfg, isTop) +
    "<p style=\"display:flex;gap:10px;flex-wrap:wrap\"><button type=\"submit\"" + (kvBound ? "" : " disabled") + ">保存此位</button>" +
    "<button type=\"button\" class=\"ghost\" data-close>取消</button>" +
    "<button type=\"button\" class=\"danger\" data-del style=\"margin-left:auto\">删除此位</button></p></div></div></div>";
}

function renderAdminForm(config, csrf, opts) {
  const o = opts || {};
  const base = o.base || "/admin"; // 表单提交回用户进来的入口（/admin 或旧 /promo-admin）
  const groups = [
    ["top", "顶部", true], ["left", "左侧", true], ["right", "右侧", true], ["bottom", "结果下 + 页脚", false],
  ];
  const blank = { label: "广告", title: "", text: "", url: "", image: "", coupon: "", button: "去看看", enabled: true };
  let body = "<form method=\"post\" action=\"" + base + "\" id=\"promoForm\">" +
    "<input type=\"hidden\" name=\"action\" value=\"save\">" +
    "<input type=\"hidden\" name=\"csrf\" value=\"" + escHtml(csrf) + "\">" +
    "<input type=\"hidden\" name=\"config_json\" id=\"configJson\" value=\"\">" +
    "<div class=\"topbar\"><h1>推广位管理</h1>" +
    "<label class=\"switch\" title=\"关掉后首页不显示任何推广\"><input type=\"checkbox\" id=\"promoEnabled\"" +
    (config.enabled !== false ? " checked" : "") + ">推广总开关</label>" +
    "<span class=\"muted\">点卡片编辑，保存立刻生效</span>" +
    "<button type=\"submit\"" + (o.kvBound ? "" : " disabled") + ">保存全部</button></div>";
  if (config.enabled === false) body += "<div class=\"warn\" style=\"margin-top:12px\">推广总开关已关闭：首页不显示任何推广位。打开开关并保存后恢复。</div>";
  if (o.saved) body += "<p class=\"ok\" style=\"margin-top:12px\">已保存，首页刷新即可看到新广告。</p>";
  if (o.errors && o.errors.length) body += "<div class=\"err\" style=\"margin-top:12px\">" + o.errors.map(escHtml).join("<br>") + "</div>";
  if (!o.kvBound) {
    body += "<div class=\"warn\" style=\"margin-top:12px\"><b>还没绑 KV，保存已禁用。</b>Cloudflare 控制台：存储和数据库 → KV → 创建命名空间（名字随机无意义）→ Worker 设置 → 绑定 → 添加 KV 命名空间绑定，变量名 <code>PROMO_KV</code>。绑完刷新本页再填。</div>";
  }
  body += "<div class=\"tabs\">" + groups.map(([k, label], i) =>
    "<button type=\"button\" class=\"tab" + (i === 0 ? " on" : "") + "\" data-tab=\"" + k + "\">" + label +
    " <span data-count=\"" + k + "\">" + config[k].length + "</span> 位</button>").join("") + "</div>" +
    groups.map(([k, label, isTop], i) =>
      "<section data-panel=\"" + k + "\"" + (i === 0 ? "" : " hidden") + ">" +
      "<div class=\"grid" + (k === "left" || k === "right" ? " side" : "") + "\" data-grid=\"" + k + "\">" +
      config[k].map((cfg, j) => adminSlotCard(k + j, label + "广告位 " + (j + 1), cfg, isTop, o.kvBound, k)).join("") +
      "</div>" +
      "<p class=\"empty\" data-empty=\"" + k + "\"" + (config[k].length ? " hidden" : "") + ">这一组还没有广告位，首页不显示。需要时点下面添加。</p>" +
      "<p style=\"margin-top:12px\"><button type=\"button\" class=\"addbtn\" data-add=\"" + k + "\" data-cap=\"" + PROMO_CAPS[k] + "\">＋ 添加广告位（最多 " + PROMO_CAPS[k] + " 位）</button></p>" +
      "<template id=\"tpl-" + k + "\">" + adminSlotCard("tpl" + k, label + "新广告位", blank, isTop, o.kvBound, k) + "</template>" +
      "</section>").join("") +
    "</form>" +
    "<form method=\"post\" action=\"" + base + "\" style=\"margin-top:16px;text-align:right\">" +
    "<input type=\"hidden\" name=\"action\" value=\"logout\">" +
    "<input type=\"hidden\" name=\"csrf\" value=\"" + escHtml(csrf) + "\">" +
    "<button type=\"submit\" class=\"ghost\">退出登录</button></form>" +
    "<script>" +
    "var seq=0;" +
    "function refreshCounts(){['top','left','right','bottom'].forEach(function(k){" +
    "var n=document.querySelectorAll('.slot-wrap[data-group=\"'+k+'\"]').length;" +
    "var c=document.querySelector('[data-count=\"'+k+'\"]');if(c)c.textContent=n;" +
    "var e=document.querySelector('[data-empty=\"'+k+'\"]');if(e)e.hidden=n>0;" +
    "var b=document.querySelector('[data-add=\"'+k+'\"]');if(b)b.disabled=n>=Number(b.dataset.cap);});}" +
    "document.querySelectorAll('[data-tab]').forEach(function(t){t.onclick=function(){" +
    "document.querySelectorAll('[data-tab]').forEach(function(x){x.classList.toggle('on',x===t)});" +
    "document.querySelectorAll('[data-panel]').forEach(function(p){p.hidden=p.dataset.panel!==t.dataset.tab});}});" +
    "document.addEventListener('click',function(e){" +
    "var del=e.target.closest('[data-del]');" +
    "if(del){if(confirm('删除这个广告位？保存后首页不再显示。')){del.closest('.slot-wrap').remove();refreshCounts();}return;}" +
    "var add=e.target.closest('[data-add]');" +
    "if(add){var k=add.dataset.add;var n=document.querySelectorAll('.slot-wrap[data-group=\"'+k+'\"]').length;" +
    "if(n>=Number(add.dataset.cap)){alert('这一组最多 '+add.dataset.cap+' 位');return;}" +
    "seq++;var uid='new'+Date.now()+'x'+seq;" +
    "var html=document.getElementById('tpl-'+k).innerHTML.split('tpl'+k).join(uid);" +
    "var grid=document.querySelector('[data-grid=\"'+k+'\"]');grid.insertAdjacentHTML('beforeend',html);" +
    "refreshCounts();document.getElementById('modal-'+uid).classList.add('open');return;}" +
    "var close=e.target.closest('[data-close]');" +
    "if(close){close.closest('.overlay').classList.remove('open');return;}" +
    "if(e.target.classList&&e.target.classList.contains('overlay')){e.target.classList.remove('open');return;}" +
    "var card=e.target.closest('[data-card]');" +
    "if(card&&!e.target.closest('label')&&!e.target.closest('input')){" +
    "document.getElementById('modal-'+card.dataset.card).classList.add('open');}});" +
    "document.addEventListener('keydown',function(e){" +
    "if(e.key==='Escape')document.querySelectorAll('.overlay.open').forEach(function(o){o.classList.remove('open')});" +
    "var card=e.target.closest&&e.target.closest('[data-card]');" +
    "if(card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();document.getElementById('modal-'+card.dataset.card).classList.add('open');}});" +
    "document.getElementById('promoForm').addEventListener('submit',function(){" +
    "var cfg={enabled:document.getElementById('promoEnabled').checked,top:[],left:[],right:[],bottom:[]};" +
    "['top','left','right','bottom'].forEach(function(k){" +
    "document.querySelectorAll('.slot-wrap[data-group=\"'+k+'\"]').forEach(function(w){" +
    "var slot={};w.querySelectorAll('[data-f]').forEach(function(f){" +
    "slot[f.dataset.f]=f.type==='checkbox'?f.checked:f.value;});cfg[k].push(slot);});});" +
    "document.getElementById('configJson').value=JSON.stringify(cfg);});" +
    "refreshCounts();" +
    "</scr" + "ipt>";
  return adminShell("推广位管理", body, true);
}

export async function handleAdmin(request, env, url, clientIp) {
  const base = url.pathname.replace(/\/+$/, "") || "/admin"; // /admin、/ADMIN、/promo-admin 都行，跳转/表单留在原入口
  const password = env && env.ADMIN_PASSWORD;
  if (!password) return adminResponse(adminShell("推广后台未启用", ADMIN_SETUP_HTML));
  const kvBound = !!(env && env.PROMO_KV);

  if (request.method === "POST") {
    let form;
    try { form = await request.formData(); } catch { return adminResponse(adminShell("请求错误", "<p class=\"err\">表单解析失败。</p>"), 400); }
    const action = String(form.get("action") || "");
    if (action === "login") {
      if (rateLimited("admin-login:" + clientIp, Date.now(), 10)) {
        return adminResponse(adminShell("登录太频繁", "<p class=\"err\">登录尝试太频繁，请一分钟后再试。</p>"), 429);
      }
      const ok = await timingSafeEqualStr(String(form.get("password") || ""), password);
      if (!ok) {
        return adminResponse(adminShell("登录失败",
          "<h1>推广位管理</h1><p class=\"err\">密码不对。</p>" +
          "<form method=\"post\" action=\"" + base + "\"><input type=\"hidden\" name=\"action\" value=\"login\">" +
          "<label>后台密码</label><input type=\"password\" name=\"password\" autocomplete=\"current-password\" required>" +
          "<p><button type=\"submit\">登录</button></p></form>"), 401);
      }
      const value = await makeSessionValue(password);
      return new Response(null, { status: 303, headers: { location: base, "set-cookie": sessionCookieHeader(value, url), "cache-control": "no-store" } });
    }
    const session = await verifySession(request, password);
    if (!session) return new Response(null, { status: 303, headers: { location: base, "cache-control": "no-store" } });
    const csrfOk = await timingSafeEqualStr(String(form.get("csrf") || ""), await csrfTokenFor(session, password));
    if (!csrfOk) return adminResponse(adminShell("校验失败", "<p class=\"err\">页面已过期，请刷新后台再保存。</p>"), 403);
    if (action === "logout") {
      // 同时清 Path=/ 与旧版 Path=/promo-admin 的 cookie，免得旧会话残留
      const headers = new Headers({ location: base, "cache-control": "no-store" });
      const secure = url.protocol === "https:" ? "; Secure" : "";
      headers.append("set-cookie", ADMIN_COOKIE + "=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + secure);
      headers.append("set-cookie", ADMIN_COOKIE + "=; Path=/promo-admin; HttpOnly; SameSite=Lax; Max-Age=0" + secure);
      return new Response(null, { status: 303, headers });
    }
    if (action === "save") {
      const readSlot = (prefix, isTop) => ({
        label: String(form.get(prefix + "_label") || ""),
        title: String(form.get(prefix + "_title") || ""),
        text: String(form.get(prefix + "_text") || ""),
        url: String(form.get(prefix + "_url") || ""),
        image: String(form.get(prefix + "_image") || ""),
        coupon: String(form.get(prefix + "_coupon") || ""),
        button: isTop ? undefined : String(form.get(prefix + "_button") || ""),
        enabled: form.get(prefix + "_enabled") === "1",
      });
      let raw = null;
      const configJson = String(form.get("config_json") || "");
      if (configJson) { try { raw = JSON.parse(configJson); } catch { raw = null; } }
      if (!raw || typeof raw !== "object") {
        // 旧版整表字段兼容（v0.7 前的表单格式），validatePromoConfig 会迁移并丢招租占位
        raw = {
          top: [0, 1, 2, 3, 4].map((i) => readSlot("top" + i, true)),
          side: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => readSlot("side" + i, true)),
          resultBelow: readSlot("resultBelow", false),
          footer: readSlot("footer", false),
        };
      }
      const v = validatePromoConfig(raw);
      const csrf = await csrfTokenFor(session, password);
      if (!v.ok) return adminResponse(renderAdminForm(v.config, csrf, { kvBound, base, errors: v.errors }), 400);
      if (!kvBound) return adminResponse(renderAdminForm(v.config, csrf, { kvBound, base, errors: ["还没绑 PROMO_KV，无法保存。"] }), 400);
      await env.PROMO_KV.put("promo:config", JSON.stringify(v.config));
      promoCache = { at: Date.now(), config: v.config };
      return new Response(null, { status: 303, headers: { location: base + "?saved=1", "cache-control": "no-store" } });
    }
    return adminResponse(adminShell("请求错误", "<p class=\"err\">未知操作。</p>"), 400);
  }

  const session = await verifySession(request, password);
  if (!session) {
    return adminResponse(adminShell("推广位管理登录",
      "<h1>推广位管理</h1><p class=\"muted\">输入后台密码（Cloudflare Secret <code>ADMIN_PASSWORD</code>）。</p>" +
      "<form method=\"post\" action=\"" + base + "\"><input type=\"hidden\" name=\"action\" value=\"login\">" +
      "<label>后台密码</label><input type=\"password\" name=\"password\" autocomplete=\"current-password\" required autofocus>" +
      "<p><button type=\"submit\">登录</button></p></form>"));
  }
  const config = await loadPromoConfig(env);
  return adminResponse(renderAdminForm(config, await csrfTokenFor(session, password),
    { kvBound, base, saved: url.searchParams.get("saved") === "1" }));
}

// v0.9.38 内容页（站长确认方案）：4 页长尾词原创内容，底部链回检测工具，
// 进 sitemap + 首页页脚内链；样式与主站一致，纯静态无脚本。
const GUIDE_PAGES = {
  "ip-purity": {
    title: "什么是 IP 纯净度？风险百分比怎么看",
    desc: "IP 纯净度就是这个 IP 被各大网站当成正常用户还是可疑流量的程度。讲清风险百分比怎么算、多少分算干净、为什么每家分数不一样。",
    intro: "IP 纯净度，说白了就是这个 IP 在各大网站眼里干不干净。同一个 IP，纯净度高，注册账号、登录、看视频都顺；纯净度低，轻则弹验证码、要求绑手机，重则直接封号或拒绝访问。",
    sections: [
      ["风险百分比是怎么算的", "本站的口径是公开的：纯净度 = 100 − 风险百分比。风险来自一条条可查的证据：是不是代理或 VPN 出口、是不是机房 IP、进没进公开黑名单、ASN 类型对不对、定位几家源对不对得上。每扣一分都写明证据，未检测到的项目不扣分，也不装干净。"],
      ["多少分算干净", "没有全网统一标准，只能给经验分档：风险 0–10% 基本是正常宽带出口；10–30% 有轻微标记，多数网站能正常用；30–60% 明显可疑，注册类操作容易被拦；60% 以上通常是公开代理、被滥用过的机房段，注册账号大概率过不了。"],
      ["为什么每家网站分数不一样", "因为每家用的数据源和权重不同：有的只看黑名单，有的重代理标记，有的把机房 IP 一律判高风险。分数是参考，不是判决。真正决定账号命运的是目标网站自己的风控，它看的不只是 IP，还有设备、行为、注册资料。所以纯净度高只能说更稳，不能保证零风控。"],
      ["纯净度低怎么办", "先看扣分明细是哪几项：进黑名单的换 IP 最直接；机房 IP 换住宅出口；代理标记重的换节点。换完重新测一次，确认风险降下来再注册，别拿一个高风险 IP 反复试，试多了账号和 IP 一起进小黑屋。"],
    ],
    faqs: [
      ["纯净度 100 就一定能注册成功吗？", "不能保证。IP 只是风控的一项，设备指纹、手机号、行为节奏都算。纯净度高是把 IP 这一项做到最好，剩下的看操作。"],
      ["家宽 IP 纯净度就一定高吗？", "不一定。住宅 IP 也可能被前任用户滥用进黑名单，或者被共享给很多人。本站实测过家宽出口风险分照样很高的情况，所以要测了才算。"],
      ["多久测一次？", "换节点、换出口后测一次就行。IP 没变，分数短期内基本稳定。"],
    ],
  },
  "residential-vs-datacenter": {
    title: "住宅 IP 和机房 IP 有什么区别？怎么判定",
    desc: "住宅 IP 来自家庭宽带，机房 IP 来自数据中心。讲清两者区别、本站怎么判定、注册账号为什么住宅更稳、家宽为什么不等于零风控。",
    intro: "住宅 IP 是运营商分给家庭宽带的地址，背后是真人家庭网络；机房 IP 属于数据中心，背后是服务器。网站风控最爱查这一项：正常用户应该从家里上网，从机房批量来的访问，先怀疑一半。",
    sections: [
      ["怎么判定是住宅还是机房", "主要看三样：ASN 归属（运营商还是云厂商）、网段注册信息、以及多家数据源的标记投票。本站把住宅 ASN 库系统化维护，12 家定位源交叉核对，结论会写明依据，不是拍脑袋。"],
      ["注册账号为什么住宅更稳", "注册是风控最严的环节。机房 IP 段常被批量注册滥用，整段信誉差，新账号一出生就被打标记；住宅 IP 混在真实用户里，信誉正常，通过率明显高。尤其是对 IP 敏感的服务，住宅出口是基本盘。"],
      ["家宽不等于零风控", "这是最常见的误会。住宅 IP 如果被共享给很多人、被前任用户拿去刷过、进了黑名单，风险分照样高。判定看的是这个 IP 的实际信誉，不是它挂着住宅的名头。所以拿到家宽先测纯净度和黑名单，再决定用不用。"],
      ["机房 IP 就完全不能用吗", "看用途。看视频、查资料、日常浏览，机房 IP 速度快、稳定，完全够用。只有注册账号、绑支付、过严格风控这类场景，才值得换住宅。"],
    ],
    faqs: [
      ["怎么知道我现在的 IP 是住宅还是机房？", "打开本站首页自动测，主卡直接写明住宅或机房、ASN 和运营商。"],
      ["住宅 IP 速度为什么慢？", "家宽上行带宽小，又经过转发，常态几十兆。注册和日常用够了，下载大文件别指望。"],
      ["共享住宅 IP 安全吗？", "共享人数越多，信誉越容易被别人拖累。能独享就独享，共享的先测纯净度。"],
    ],
  },
  "native-ip": {
    title: "原生 IP 是什么？和广播 IP 怎么区别",
    desc: "原生 IP 是注册地和实际使用地一致的 IP，广播 IP 是从别国调过来用的。讲清区别、怎么看、为什么解锁流媒体和注册账号都看这一项。",
    intro: "原生 IP 指这个 IP 段注册在哪个国家，就在哪个国家使用，归属和实际位置对得上。广播 IP 是把 A 国注册的 IP 段拿到 B 国机房去用，查归属是 A 国，实际出口在 B 国。",
    sections: [
      ["为什么网站在意原生不原生", "流媒体和很多地区限定服务，判断你在哪不只看 IP 定位，还看 IP 段的注册国和历史。广播 IP 定位显示一个国家、注册信息是另一个国家，这种对不上正是代理的典型特征，容易被判定为绕区访问，片库缩水甚至直接拦截。"],
      ["怎么看是不是原生", "对比三样：IP 段注册国家（RDAP 可查）、多家定位源给出的国家、实际出口位置。三者一致基本就是原生；注册国和定位国对不上，或者定位源互相打架，多半是广播或调度过的段。本站主卡会标注原生或广播，并写明依据。"],
      ["原生就等于住宅吗", "不是一回事。原生说的是注册地和用地区一致，住宅说的是宽带还是机房。一个机房 IP 可以是原生的，一个住宅 IP 理论上也可能被调度。两个维度都好，才是真干净。"],
      ["买节点时怎么避坑", "商家宣传原生住宅，别只听。拿到 IP 先测：定位、注册国、住宅判定、纯净度、黑名单五样对齐了再付钱。对不上就换，别将就。"],
    ],
    faqs: [
      ["广播 IP 能用吗？", "日常浏览没问题，解锁流媒体和注册敏感账号容易翻车。看用途选。"],
      ["定位显示的国家准吗？", "单家源经常错。本站 12 家源多数决，位置排第一优先，就是为了这个。"],
      ["原生 IP 贵吗？", "通常比广播贵，因为资源少。贵不贵看测出来对不对得上。"],
    ],
  },
  "ip-blacklist": {
    title: "IP 进黑名单了怎么办？影响和解决办法",
    desc: "IP 黑名单是公开的滥用记录库，进了会影响注册、发邮件和访问。讲清黑名单从哪来、怎么查、换 IP 和申诉哪个更划算。",
    intro: "IP 黑名单是各家机构维护的公开名单，记录发过垃圾邮件、刷过接口、被举报过的 IP。进了名单不等于被全网封杀，但很多网站和邮箱服务会参考它，给你加验证、拦注册、把邮件扔进垃圾箱。",
    sections: [
      ["为什么会进黑名单", "常见原因：这个 IP 以前被别人拿去发垃圾邮件或批量注册；共享出口里有人滥用，连累整段；机房段被整段收录。你接手时它已经脏了，跟你本人没关系，但网站只认 IP 不认人。"],
      ["怎么查进了几家", "本站并行查 25 家公开 DNS 黑名单，逐家列结果。进 1–2 家影响有限，进 5 家以上基本可以判定这个 IP 信誉很差，注册类操作别用它。"],
      ["换 IP 还是申诉", "绝大多数情况换 IP 更划算：申诉要逐家提交、等审核，几天起步，还不保证过。换一个干净出口几分钟的事。只有固定 IP 不能换的场景（比如自家宽带、公司专线），才值得走申诉流程。"],
      ["怎么避免再进", "别用同一个 IP 批量注册、刷接口、发群邮件；共享节点选人少的；重要账号固定用测过干净的出口，别频繁换来换去，频繁换 IP 本身也是风控信号。"],
    ],
    faqs: [
      ["进黑名单会被封号吗？", "一般不会直接封号，但注册、登录验证会变严，邮件容易进垃圾箱。"],
      ["黑名单会自动过期吗？", "多数名单有过期机制，停止滥用后几周到几个月自动移除，但没人保证时间。"],
      ["查黑名单要付费吗？", "本站免费查 25 家公开名单，打开首页测完在黑名单一栏看逐家结果。"],
    ],
  },
};
function renderGuidePage(slug, canonicalBase, lang) {
  const en = lang === "en";
  const g = (en ? GUIDE_PAGES_EN : GUIDE_PAGES)[slug];
  if (!g) return null;
  const url = canonicalBase + (en ? "/en/guide/" : "/guide/") + slug;
  const others = Object.keys(GUIDE_PAGES).filter((k) => k !== slug)
    .map((k) => '<a href="' + (en ? "/en/guide/" : "/guide/") + k + '">' + escHtml((en ? GUIDE_PAGES_EN : GUIDE_PAGES)[k].title.split(en ? ":" : "？")[0]) + "</a>").join(" · ");
  const sections = g.sections.map(([h, p]) => "<h2>" + escHtml(h) + "</h2><p>" + escHtml(p) + "</p>").join("\n");
  const faqs = g.faqs.map(([q, a]) => "<details><summary>" + escHtml(q) + "</summary><p>" + escHtml(a) + "</p></details>").join("\n");
  return `<!DOCTYPE html>
<html lang="${en ? "en" : "zh-CN"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(g.title)} - ${en ? "IP Purity Check | IPGo" : "IP纯净度检测"}</title>
<meta name="description" content="${escHtml(g.desc)}">
<link rel="canonical" href="${escHtml(url)}">\n${hreflangHtml(canonicalBase, "/guide/" + slug, "/en/guide/" + slug)}
<meta property="og:type" content="article">
<meta property="og:title" content="${escHtml(g.title)}">
<meta property="og:description" content="${escHtml(g.desc)}">
<meta property="og:url" content="${escHtml(url)}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="apple-touch-icon" href="/icon-192.png">
<style>
body{margin:0;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#eef1f4;color:#17222b;line-height:1.75}
.wrap{max-width:760px;margin:0 auto;padding:20px 16px 48px}
.card{background:#fff;border:1px solid #e2e8ee;border-radius:14px;padding:24px 22px}
h1{font-size:24px;line-height:1.4;margin:0 0 14px}
h2{font-size:18px;margin:26px 0 8px}
p{margin:0 0 12px;font-size:15.5px}
.intro{font-size:16.5px}
.cta{display:block;text-align:center;background:#0f74c9;color:#fff;text-decoration:none;font-weight:700;border-radius:999px;padding:13px;margin:26px 0 6px}
details{border-top:1px solid #e2e8ee;padding:10px 0}
summary{font-weight:700;cursor:pointer}
details p{margin-top:8px;color:#3d4a57}
.foot{margin-top:22px;font-size:14px;color:#5b6b7a;text-align:center}
.foot a{color:#0f74c9;text-decoration:none}
.top{font-size:14px;margin-bottom:12px}
.top a{color:#0f74c9;text-decoration:none;font-weight:700}
</style>
</head>
<body>
<div class="wrap">
<div class="top"><a href="${en ? "/en/" : "/"}">← ${en ? "IP Purity Check" : "IP 纯净度检测"}</a> · <a href="${en ? "/guide/" + slug : "/en/guide/" + slug}">${en ? "中文" : "EN"}</a></div>
<article class="card">
<h1>${escHtml(g.title)}</h1>
<p class="intro">${escHtml(g.intro)}</p>
${sections}
<h2>${en ? "FAQ" : "常见问题"}</h2>
${faqs}
<a class="cta" href="${en ? "/en/" : "/"}">${en ? "Check my IP purity for free" : "免费测我的 IP 纯净度"}</a>
</article>
<div class="foot">${en ? "Keep reading: " : "继续看："}${others}</div>
</div>
</body>
</html>`;
}


// v0.9.40 AdSense 申请前准备：发布商 ID 只从环境变量读，未配置不输出假 ID/假代码。
export function adsensePublisherId(env) {
  const raw = String((env && env.ADSENSE_PUBLISHER_ID) || "").trim();
  const m = raw.match(/^(?:ca-)?(pub-\d{10,})$/i);
  return m ? m[1].toLowerCase() : null;
}
export function adsenseHeadHtml(env) {
  const pub = adsensePublisherId(env);
  if (!pub) return "";
  let html = '<meta name="google-adsense-account" content="ca-' + pub + '">';
  const token = String((env && env.ADSENSE_VERIFICATION_TOKEN) || "").trim();
  if (/^[A-Za-z0-9_-]{8,}$/.test(token)) {
    html += '\n<meta name="google-site-verification" content="' + escHtml(token) + '">';
  }
  return html;
}
function renderStaticPage(kind, canonicalBase) {
  const isPrivacy = kind === "privacy";
  const title = isPrivacy ? "隐私政策" : "关于本站";
  const desc = isPrivacy
    ? "IP 纯净度检测隐私政策：访客与查询 IP 的处理、第三方数据源、本地存储、WebRTC 与测速、推广计数及 Google AdSense 广告说明。"
    : "关于 IP 纯净度检测：免费 IP 位置、纯净度、住宅或机房、原生或广播、代理 VPN 与黑名单检测，评分规则与数据来源公开。";
  const body = isPrivacy ? `
<p class="intro">本页说明本站处理哪些数据、为什么处理、会发送给谁。更新日期：2026-12-20。</p>
<h2>访客 IP 与查询 IP</h2>
<p>打开首页时，本站会读取 Cloudflare 连接提供的当前出口 IP 及大致位置、运营商信息，用于自动检测。你主动输入的 IP 或域名也会被处理：域名先经 DNS 解析为 IP，再查询该 IP 的位置、ASN、注册信息、代理/VPN/Tor 标记和黑名单状态。不要在查询框输入与检测无关的个人信息。</p>
<h2>第三方 IP 数据源</h2>
<p>为完成检测，查询 IP 会发送给第三方数据源，包括 ipwhois.io、freeipapi.com、ipapi.is、IPQuery、GeoJS、iplocation.net、IP.SB、ip.guide、HackMyIP/DB-IP、reallyfreegeoip、ip2c.org、Shodan InternetDB、RIPEstat、AlienVault OTX、BGPView、Team Cymru、RDAP 注册服务和公开 DNS 黑名单服务；站长配置密钥后，还可能包括 proxycheck.io、IPinfo、IPQualityScore、IPdata、IPGeolocation、AbstractAPI、IP2Location、IPure 或 CleanIP。各服务按其自身隐私政策处理请求。</p>
<h2>浏览器直连检测</h2>
<p>双出口、IPv6 出口、连通性、地区延迟等功能由你的浏览器直接请求公开回显服务、目标站点、OpenStreetMap 地图瓦片和 flagcdn 国旗图片；这些服务能看到对应连接的出口 IP。WebRTC 与时区检测在浏览器本地进行，候选地址只用于页面比对。测速由浏览器向 Cloudflare 测速端点下载和上传测试数据，并向国内 CDN 域名测延迟；测速会消耗流量，请在 Wi-Fi 下使用。</p>
<h2>本地存储与缓存</h2>
<p>查询历史、深色/亮色主题和上次测速结果保存在你浏览器本地存储中，可通过清理浏览器站点数据删除。本站服务器可能缓存 IP 检测报告约 24 小时（不完整结果缓存更短）以节省数据源额度。Cloudflare 作为托管与 CDN 服务商会按其政策记录必要的访问日志。</p>
<h2>推广与广告</h2>
<p>本站展示自有链接、招租推广位，未来可能接入 Google AdSense。推广展示与点击可能被本站聚合计数，用于了解广告位效果；计数不用于给 IP 评分，广告与评分相互独立。接入 AdSense 后，Google 及其合作伙伴可能使用 Cookie 或类似技术投放和衡量广告，包括基于你访问本站及其他网站的个性化广告。你可在 <a href="https://myadcenter.google.com/" target="_blank" rel="noopener">Google 广告中心</a> 管理个性化广告，也可查看 <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener">Google 广告技术说明</a>，或在浏览器中限制、删除 Cookie。</p>
<h2>数据出售与联系</h2>
<p>本站不出售访客个人数据。如对隐私有疑问，请通过首页页脚公开的站长渠道联系，并说明问题页面与时间；不要发送密码、密钥或身份证件。</p>`
  : `
<p class="intro">IP 纯净度检测是一个免费工具：打开页面自动测当前出口 IP，也可查询任意 IPv4、IPv6 或域名。</p>
<h2>本站测什么</h2>
<p>检测包括 IP 位置、纯净度与风险百分比、住宅或机房、原生或广播、代理/VPN/Tor 标记、公开黑名单、ASN 与运营商、双出口和 IPv6 出口，并提供网站测速、WebRTC 泄漏、WHOIS 等工具。位置优先：多家定位源并行核对并显示一致程度；查不到的项目如实标注“未检测”，不把未知显示成干净。</p>
<h2>评分口径</h2>
<p>纯净度 = 100 − 风险百分比。扣分来自可查证据，例如代理或 VPN 标记、机房属性、黑名单命中和定位分歧；页面会列出扣分明细、数据来源与置信度。分数是本站口径，不代表任何平台的封号概率，家宽也不等于零风控。</p>
<h2>广告与独立性</h2>
<p>本站可能展示自有推广、招租广告位，未来可能接入 Google AdSense。广告不影响任何 IP 的评分与结论，推广链接与检测结果相互独立。</p>
<h2>联系与反馈</h2>
<p>发现定位或判定错误，请通过首页页脚公开的站长渠道反馈，并附上被测 IP、本站截图和对照结果，方便复核数据源。不要发送密码、密钥、完整订阅链接或身份证件。隐私细节见 <a href="/privacy">隐私政策</a>。</p>`;
  const url = canonicalBase + "/" + kind;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} - IP纯净度检测</title>
<meta name="description" content="${escHtml(desc)}">
<link rel="canonical" href="${escHtml(url)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title} - IP纯净度检测">
<meta property="og:description" content="${escHtml(desc)}">
<meta property="og:url" content="${escHtml(url)}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="apple-touch-icon" href="/icon-192.png">
<style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#eef1f4;color:#17222b;line-height:1.75}
.wrap{max-width:760px;margin:0 auto;padding:20px 16px 48px}.card{background:#fff;border:1px solid #e2e8ee;border-radius:14px;padding:24px 22px;overflow-wrap:anywhere}
h1{font-size:24px;line-height:1.4;margin:0 0 14px}h2{font-size:18px;margin:26px 0 8px}p{margin:0 0 12px;font-size:15.5px}.intro{font-size:16.5px}
a{color:#0f74c9}.cta{display:block;text-align:center;background:#0f74c9;color:#fff;text-decoration:none;font-weight:700;border-radius:999px;padding:13px;margin:26px 0 6px}
.foot{margin-top:22px;font-size:14px;color:#5b6b7a;text-align:center;line-height:2}.foot a{text-decoration:none}.top{font-size:14px;margin-bottom:12px}.top a{text-decoration:none;font-weight:700}
@media(max-width:560px){.wrap{padding:14px 10px 36px}.card{padding:20px 16px}h1{font-size:21px}p{font-size:15px}}
</style>
</head>
<body><div class="wrap">
<div class="top"><a href="/">← IP 纯净度检测</a></div>
<main class="card"><h1>${title}</h1>${body}
<a class="cta" href="/">免费测我的 IP 纯净度</a></main>
<div class="foot"><a href="/">首页</a> · <a href="/about">关于本站</a> · <a href="/privacy">隐私政策</a> · <a href="/guide/ip-purity">IP 知识</a></div>
</div></body></html>`;
}


// v0.9.40 赞助页（站长确认：每个站都要自己的赞赏，同一 USDT TRC20 地址）。
// 支持者名单手动维护：确认是赞助的才加，格式 { name, amount, date, note }。
const SPONSOR_USDT_ADDRESS = "TZFP91VLCynMqn1Hc5Wgfo1f2wPrkZc4Bh";
const SPONSOR_SUPPORTERS = [
  { name: "示例 · 小明", amount: 10, note: "工具很好用" },
  { name: "示例 · TQn9…8f3K", amount: 5 },
  { name: "示例 · 阿强", amount: 20, note: "教程帮了大忙" },
  { name: "示例 · 小白用户", amount: 5 },
  { name: "示例 · TRx8…2mPq", amount: 10 },
];
function renderSponsorPage(canonicalBase) {
  const url = canonicalBase + "/sponsor";
  const colors = ["#7c3aed", "#0891b2", "#ea580c", "#16a34a", "#db2777", "#2563eb"];
  const list = SPONSOR_SUPPORTERS.map((x, i) => {
    const initial = escHtml(String(x.name || "?").replace(/^示例 · /, "").slice(0, 1) || "?");
    return '<div class="supporter"><div class="avatar" style="background:' + colors[i % colors.length] + '">' + initial + '</div><div><div class="s-name">' + escHtml(x.name) + '</div><div class="s-note">' + escHtml(x.note || "感谢支持") + '</div></div><span class="amount">' + x.amount + ' USDT</span></div>';
  }).join("");
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>赞助支持 - IP纯净度检测</title>
<meta name="description" content="IP纯净度检测免费使用，欢迎 USDT TRC20 赞助支持，续域名维护工具。">
<link rel="canonical" href="${escHtml(url)}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="apple-touch-icon" href="/icon-192.png">
<style>*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#eef2f6;color:#17222b}
.wrap{max-width:1060px;margin:0 auto;padding:28px 20px 56px}
.hero{background:linear-gradient(125deg,#10222f,#173a4d 55%,#0e5d8f);color:#fff;border-radius:20px;padding:34px 40px;display:flex;justify-content:space-between;align-items:center;gap:24px;box-shadow:0 14px 36px rgba(16,34,47,.22)}
.hero h1{margin:0;font-size:34px;letter-spacing:.5px}.hero p{margin:10px 0 0;font-size:16px;opacity:.88;max-width:620px;line-height:1.7}
.back{flex:none;color:#fff;text-decoration:none;border:1px solid rgba(255,255,255,.55);padding:10px 20px;border-radius:999px;font-weight:700;font-size:14px;background:rgba(255,255,255,.08)}
.grid{display:grid;grid-template-columns:1.08fr .92fr;gap:20px;margin-top:20px;align-items:start}
.card{background:#fff;border:1px solid #e2e8ee;border-radius:18px;padding:28px;box-shadow:0 6px 20px rgba(23,34,43,.06)}
.card h2{margin:0 0 14px;font-size:20px}.card p{font-size:15px;line-height:1.8;color:#42505c;margin:0 0 12px}
.why{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0 4px}
.why div{background:#f3f7fb;border:1px solid #e2ecf5;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.6}
.why b{display:block;font-size:15px;margin-bottom:4px}
.supporter{display:flex;align-items:center;gap:14px;padding:13px 4px;border-bottom:1px solid #eef2f6}
.supporter:last-child{border-bottom:0}
.avatar{width:42px;height:42px;flex:none;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:16px}
.s-name{font-weight:700;font-size:15px}.s-note{font-size:13px;color:#7a8794;margin-top:2px}
.amount{margin-left:auto;flex:none;background:#fff4e0;color:#9a6200;border:1px solid #ffd88a;font-weight:800;font-size:13px;padding:5px 12px;border-radius:999px}
.tiers{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:18px}
.tier{border:2px solid #e2e8ee;background:#f8fafc;border-radius:14px;padding:14px 0;text-align:center;cursor:pointer;font-family:inherit;color:inherit}
.tier b{font-size:22px;display:block}.tier span{font-size:12px;color:#7a8794}
.tier.hot{border-color:#f59e0b;background:#fff8ec}
.qr{text-align:center}.qr img{width:220px;height:220px;border:1px solid #e2e8ee;border-radius:16px;padding:10px;background:#fff}
.warn{margin:16px 0;background:#fdecea;border:1px solid #f5c6c2;color:#b3261e;font-weight:700;text-align:center;border-radius:12px;padding:11px 14px;font-size:14px}
.addr{word-break:break-all;background:#f3f6f9;border:1px dashed #c3d2df;border-radius:12px;padding:13px 16px;font-family:ui-monospace,monospace;font-size:14px;text-align:center}
.copy{width:100%;margin-top:12px;background:#0f74c9;color:#fff;border:0;border-radius:999px;padding:14px;font-size:16px;font-weight:800;cursor:pointer;font-family:inherit}
.foot{text-align:center;color:#7a8794;font-size:13.5px;margin-top:22px}
@media(max-width:820px){.grid{grid-template-columns:1fr}.hero{padding:26px 22px;flex-direction:column;align-items:flex-start}.hero h1{font-size:27px}.why{grid-template-columns:1fr}}
</style></head><body><div class="wrap">
<div class="hero"><div><h1>☕ 赞助支持</h1><p>本站免费使用，域名和维护靠自己掏。觉得有用，欢迎请我喝杯咖啡，支持用来续域名、维护工具、继续做教程。</p></div><a class="back" href="/">← 返回检测</a></div>
<div class="grid">
<section class="card"><h2>为什么赞助</h2><p>IP 纯净度检测、网站测速、黑名单和解锁检测都免费开放，没有注册、没有付费墙。</p>
<div class="why"><div><b>🌐 续域名</b>ip-go.com 每年续费，保住这个好记的地址。</div><div><b>🛠 维护工具</b>数据源、黑名单和定位源持续更新校准。</div><div><b>🎬 继续做教程</b>科技共享免费节点和工具教程不停更。</div><div><b>❤️ 关注也是支持</b>订阅 YouTube 科技共享，同样感谢。</div></div>
<h2 style="margin-top:24px">近期支持者</h2>${list}</section>
<section class="card"><h2>选择金额</h2>
<div class="tiers"><button class="tier" type="button"><b>5</b><span>USDT · 一杯咖啡</span></button><button class="tier hot" type="button"><b>10</b><span>USDT · 最受欢迎</span></button><button class="tier" type="button"><b>20</b><span>USDT · 大力支持</span></button></div>
<div class="qr"><img alt="USDT TRC20 二维码" width="220" height="220" src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${SPONSOR_USDT_ADDRESS}"></div>
<div class="warn">⚠ 只支持 TRC20 网络，最小 1 USDT，转错链找不回来</div>
<div class="addr" id="addr">${SPONSOR_USDT_ADDRESS}</div>
<button class="copy" type="button" onclick="navigator.clipboard.writeText(document.getElementById('addr').textContent).then(()=>this.textContent='✓ 已复制地址')">复制地址</button>
<p style="text-align:center;margin-top:14px">金额随意，扫码或复制地址转账都可以。</p>
</section></div>
<div class="foot">真支持到账后名单换成真实记录 · 关注 YouTube 科技共享也是支持</div>
</div><script>document.querySelectorAll(".tier").forEach(function(t){t.addEventListener("click",function(){document.querySelectorAll(".tier").forEach(function(x){x.classList.remove("hot")});t.classList.add("hot")})});</script></body></html>`;
}

export async function handleRequest(request, env, fetchFn) {
  const doFetch = fetchFn || fetch;
  const url = new URL(request.url);
  const clientIp = request.headers.get("cf-connecting-ip") || "local";
  const reqLang = url.searchParams.get("lang") === "en" ? "en" : "zh"; // v0.9.42.3 英文页报告字段翻译

  // v0.9.36 搜索收录三件套（站长确认）：robots.txt + sitemap.xml + canonical/OG。
  // www 与裸域名统一 canonical 到裸域名，避免重复收录；其他部署域名用自身 origin。
  const canonicalBase = (url.hostname === "ip-go.com" || url.hostname === "www.ip-go.com")
    ? "https://ip-go.com" : url.origin;
  if (url.pathname === "/robots.txt") {
    return new Response("User-agent: Mediapartners-Google\nAllow: /\n\nUser-agent: Google-Display-Ads-Bot\nAllow: /\n\nUser-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /promo-admin\nDisallow: /api/\n\nSitemap: " + canonicalBase + "/sitemap.xml\n",
      { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } });
  }
  if (url.pathname === "/sitemap.xml") {
    const guideUrls = Object.keys(GUIDE_PAGES).map((k) => "<url><loc>" + canonicalBase + "/guide/" + k + "</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>").join("\n")
      + "\n<url><loc>" + canonicalBase + "/en/</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>\n"
      + Object.keys(GUIDE_PAGES).map((k) => "<url><loc>" + canonicalBase + "/en/guide/" + k + "</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>").join("\n");
    const staticUrls = ["/about", "/privacy"].map((path) => "<url><loc>" + canonicalBase + path + "</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>").join("\n");
    return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>' + canonicalBase + '/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>\n' + guideUrls + '\n' + staticUrls + '\n</urlset>\n',
      { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=86400" } });
  }
  if (url.pathname === "/privacy" || url.pathname === "/about") {
    return new Response(renderStaticPage(url.pathname.slice(1), canonicalBase),
      { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } });
  }
  if (url.pathname === "/ads.txt") {
    const pub = adsensePublisherId(env);
    if (!pub) return new Response("ads.txt not configured\n", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
    return new Response("google.com, " + pub + ", DIRECT, f08c47fec0942fa0\n",
      { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
  }
  if (url.pathname === "/sponsor" || url.pathname === "/sponsor/") {
    return new Response(renderSponsorPage(canonicalBase), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } });
  }
  if (url.pathname.startsWith("/en/guide/")) {
    const html = renderGuidePage(url.pathname.slice(10).replace(/\/+$/, ""), canonicalBase, "en");
    if (html) return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } });
  }
  if (url.pathname.startsWith("/guide/")) {
    const html = renderGuidePage(url.pathname.slice(7).replace(/\/+$/, ""), canonicalBase);
    if (html) return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } });
  }
  if (url.pathname === "/icon-192.png" || url.pathname === "/apple-touch-icon.png") {
    const bin = atob(ICON_PNG_192_B64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Response(bytes, { headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" } });
  }
  if (url.pathname === "/favicon.svg" || url.pathname === "/favicon.ico" || url.pathname === "/icon.svg") {
    return new Response(ICON_SVG, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=86400" } });
  }
  if (url.pathname === "/api/check") {
    // v0.7.6 国内直连评分走独立限流桶；v0.9.9 主卡/国内/IPv6 恒绕缓存读，
    // 切节点后不许先拿旧出口报告（香港）渲染再换新出口（新加坡）。
    const src = url.searchParams.get("src");
    const freshSrc = ["main", "domestic", "v6"].includes(src);
    const bucket = freshSrc ? src + ":" + clientIp : clientIp;
    if (rateLimited(bucket, Date.now(), 60)) {
      return jsonResponse({ ok: false, error: "查询太频繁，请稍后再试" }, 429, reqLang);
    }
    // ?ip= 兼容旧调用（IP 或域名都行），?q= 为新参数，q 优先；不带参数查访客自己
    const rawQuery = url.searchParams.get("q") ?? url.searchParams.get("ip");
    const wantMe = !rawQuery || rawQuery === "me";
    // v0.9.23 快+准：phase=fast 只回 Cloudflare 连接数据（位置/运营商秒出），
    // 不查任何上游、不耗额度；前端先渲染，12 源投票的完整报告随后校正。
    if (url.searchParams.get("phase") === "fast" && wantMe) {
      const cf = request.cf || {};
      const cc = cf.country ? String(cf.country).toUpperCase() : null;
      return jsonResponse({
        ok: true, fast: true, version: VERSION, ip: isValidIP(clientIp) ? clientIp : null, ipSource: "server",
        checkedAt: new Date().toISOString(),
        location: cc ? {
          country: cc, countryCode: cc, region: cf.region || null, city: cf.city || null,
          timezone: cf.timezone || null, source: "Cloudflare 连接数据",
          ...(validCoords(cf.latitude, cf.longitude) || { latitude: null, longitude: null }),
        } : null,
        network: { asn: cf.asn ? "AS" + cf.asn : null, org: cf.asOrganization || null },
      }, 200, reqLang);
    }
    let ip = wantMe ? (isValidIP(clientIp) ? clientIp : "127.0.0.1") : null;
    let domainInfo = null;
    if (!wantMe) {
      const norm = normalizeQueryInput(rawQuery);
      if (norm.kind === "ip") {
        ip = norm.value;
      } else if (norm.kind === "domain") {
        const resolved = await resolveDomain(norm.value, doFetch, freshSrc || url.searchParams.get("fresh") === "1");
        if (!resolved.ok) {
          return jsonResponse({ ok: false, error: "域名解析失败：" + resolved.error, domain: norm.value, version: VERSION }, 400, reqLang);
        }
        ip = resolved.ip;
        domainInfo = {
          domain: resolved.domain, resolvedIp: resolved.ip,
          addresses: resolved.addresses, aRecords: resolved.aRecords, aaaaRecords: resolved.aaaaRecords,
        };
      } else {
        return jsonResponse({ ok: false, error: "请输入正确的 IPv4、IPv6 地址或域名", version: VERSION }, 400, reqLang);
      }
    }
    const cached = url.searchParams.get("fresh") === "1" ? null : await getCached(env, ip); // v0.9.42.1 同 IP 复用缓存省 proxycheck 额度，换节点 IP 变自然查新
    if (cached) return jsonResponse({ ...cached, ...(domainInfo || {}), cached: true }, 200, reqLang);
    let proxycheckKey = env && env.PROXYCHECK_KEY;
    let proxycheckSkippedReason = null;
    if (proxycheckKey && isPublicIP(ip) && !(await claimProxycheckSlot(env))) {
      proxycheckKey = null;
      proxycheckSkippedReason = "今日免费查询额度已用完，明天恢复";
    }
    let ipinfoToken = env && env.IPINFO_TOKEN;
    if (ipinfoToken && isPublicIP(ip) && !(await claimSourceSlot(env, "ipinfo", IPINFO_DAILY_CAP_DEFAULT, "IPINFO_DAILY_CAP"))) ipinfoToken = null;
    let ipqsKey = env && env.IPQS_KEY;
    let ipqsSkippedReason = null;
    if (ipqsKey && isPublicIP(ip) && !(await claimSourceSlot(env, "ipqs", IPQS_DAILY_CAP_DEFAULT, "IPQS_DAILY_CAP"))) {
      ipqsKey = null;
      ipqsSkippedReason = "IPQualityScore 今日免费额度已用完（自限 30/天），明天恢复";
    }
    const optionalKeys = {};
    for (const def of OPTIONAL_SOURCE_DEFS) {
      const k = env && env[def.env];
      if (k && isPublicIP(ip) && await claimSourceSlot(env, def.env.toLowerCase(), def.cap, def.env + "_DAILY_CAP")) optionalKeys[def.env] = k;
    }
    await loadAsnLists(env, doFetch);
    const report = await buildReport(ip, {
      optionalKeys,
      fetchFn: doFetch,
      proxycheckKey,
      ipinfoToken,
      ipqsKey,
      ipqsSkippedReason,
      proxycheckSkippedReason,
      cf: request.cf || null,
      visitorIp: clientIp,
    });
    if (report.ok && !report.local) await putCached(env, ip, report);
    // v0.9.24 主出口口径：不带查询参数时 ip 恒为服务器直连 IP（cf-connecting-ip，
    // 与竞品一致）；浏览器回显 IP 只作分流对照，永不覆盖主卡。手动查询标 query。
    const ipSource = wantMe ? "server" : "query";
    return jsonResponse({ ...report, ...(domainInfo || {}), ipSource }, report.ok ? 200 : 400, reqLang);
  }

  if (url.pathname === "/api/debug") {
    if (rateLimited(clientIp, Date.now(), 10)) {
      return jsonResponse({ ok: false, error: "查询太频繁，请稍后再试" }, 429);
    }
    const ip = String(url.searchParams.get("ip") || "8.8.8.8").trim();
    if (!isValidIP(ip) || !isPublicIP(ip)) {
      return jsonResponse({ ok: false, error: "请提供公网 IP，如 /api/debug?ip=8.8.8.8", version: VERSION }, 400);
    }
    return jsonResponse(await debugUpstream(ip, env, doFetch));
  }


  if (url.pathname === "/api/whois") {
    if (rateLimited(clientIp, Date.now(), 30)) {
      return jsonResponse({ ok: false, error: "查询太频繁，请稍后再试" }, 429);
    }
    const q = String(url.searchParams.get("q") || "").trim();
    if (!isValidIP(q) && !isValidDomain(q)) {
      return jsonResponse({ ok: false, error: "请输入正确的 IP 或域名，如 8.8.8.8 / example.com", version: VERSION }, 400);
    }
    const whois = await fetchWhois(q, doFetch);
    if (!whois) return jsonResponse({ ok: false, error: "RDAP 查询失败或无此记录，未检测到注册信息", version: VERSION }, 502);
    return jsonResponse({ ...whois, version: VERSION });
  }

  if (url.pathname === "/api/status") {
    if (rateLimited(clientIp, Date.now(), 30)) {
      return jsonResponse({ ok: false, error: "查询太频繁，请稍后再试" }, 429);
    }
    return jsonResponse(await fetchServiceStatus(doFetch));
  }

  if ((url.pathname === "/api/promo-event" || url.pathname === "/api/ad-event") && request.method === "POST") {
    // 广告展示/点击计数：内存计数兜底，绑 KV 后落 KV（并发下为近似值，招商对账前再升级）
    let body = {};
    try { body = await request.json(); } catch { /* 忽略坏请求 */ }
    const slot = /^(top|left|right)[1-8]$/.test(body.slot || "") || /^bottom[1-4]$/.test(body.slot || "") ||
      /^side[1-8]$/.test(body.slot || "") || body.slot === "resultBelow" || body.slot === "footer" ? body.slot : null;
    const event = ["impression", "click"].includes(body.event) ? body.event : null;
    if (!slot || !event) return jsonResponse({ ok: false }, 400);
    const key = slot + ":" + event;
    const next = (memPromoCounts.get(key) || 0) + 1;
    memPromoCounts.set(key, next);
    // v0.9.39 节流：展示攒 200 次写一次，点击稀少且值钱照常写
    if (env && env.CACHE_KV && (event === "click" || next % 200 === 0)) {
      try { await env.CACHE_KV.put("promo:" + key, String(next)); } catch { /* 忽略 */ }
    }
    return jsonResponse({ ok: true });
  }

  // 后台入口（v0.6.7）：/admin 就行，大小写不敏感（/ADMIN、/Admin），末尾斜杠也认；旧 /promo-admin 保留
  const adminPath = url.pathname.replace(/\/+$/, "").toLowerCase();
  if (adminPath === "/admin" || adminPath === "/promo-admin") {
    return handleAdmin(request, env, url, clientIp);
  }

  if (url.pathname === "/en" || url.pathname === "/en/") {
    return new Response(renderPage(await loadPromoConfig(env), canonicalBase + "/en/", env, "en"), {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }
  if (url.pathname === "/" || url.pathname === "/index.html") {
    return new Response(renderPage(await loadPromoConfig(env), canonicalBase + "/", env), {
      // no-store（v0.2.2）：粘贴覆盖新版后浏览器不许再吃旧页面缓存（旧版脚本坏了会一直卡死+深色无反应）
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }

  return jsonResponse({ ok: false, error: "not found" }, 404);
}

export default {
  fetch(request, env) { return handleRequest(request, env); },
};

// ===== 页面（v0.3 仪表盘改版：原创布局，单文件内联 CSS/JS）=====
// 布局灵感来自用户认可的仪表盘式工具站（网络概览卡/AI 概览/连通性/分流），
// 代码与样式均为本站原创；one-ip 为 AGPL，未复制其代码、布局细节或素材。
function promoCoupon(cfg) {
  return cfg.coupon ? '<span class="promo-coupon">' + escHtml(cfg.coupon) + '</span>' : "";
}
function promoCard(slot, cfg) {
  const logo = cfg.image && validPromoImageUrl(cfg.image)
    ? '<img class="promo-logo" src="' + escHtml(cfg.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">'
    : "";
  const btn = cfg.url
    ? '<a class="promo-btn" href="' + escHtml(cfg.url) + '" target="_blank" rel="noopener" data-promo-click="' + slot + '">' + escHtml(cfg.button) + '</a>'
    : ""; // 空链接 = 招租占位，不可点、无按钮
  return '<aside class="promo-card' + (cfg.url ? "" : " promo-static") + '" data-promo-slot="' + slot + '">' + logo +
    '<div class="promo-body"><strong>' + escHtml(cfg.title) + '</strong><p>' + escHtml(cfg.text) + '</p>' + promoCoupon(cfg) + '</div>' +
    btn + '</aside>';
}

// 顶部广告行卡（v0.5.8）：整卡可点；图标自动抓站点 favicon，失败换 Google 图标服务，再失败隐藏。
function promoTopCard(cfg, i, slotName, extraClass) {
  const slot = slotName || ("top" + (i + 1));
  // 图标域名：配置里写了用配置的，没写按链接域名自动抓（后台填表只填链接即可）
  let iconDomain = cfg.icon || "";
  if (!iconDomain) { try { iconDomain = new URL(cfg.url).hostname; } catch { iconDomain = ""; } }
  if (!/^[a-z0-9.-]+$/i.test(iconDomain)) iconDomain = "";
  cfg = { ...cfg, icon: iconDomain };
  const favicon = cfg.icon
    ? '<img class="promo-icon" src="https://' + cfg.icon + '/favicon.ico" alt="" loading="lazy" referrerpolicy="no-referrer" ' +
      'onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'https://www.google.com/s2/favicons?domain=' + cfg.icon + '&sz=64\'}else{this.style.display=\'none\'}">'
    : "";
  // v0.6.3 大 Logo：后台填了图片 URL 显示大图，加载失败回退 favicon 小图标
  const icon = cfg.image && validPromoImageUrl(cfg.image)
    ? '<img class="promo-logo" src="' + escHtml(cfg.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer" ' +
      'onerror="if(!this.dataset.fb){this.dataset.fb=1;this.className=\'promo-icon\';this.src=\'' + (cfg.icon ? "https://" + cfg.icon + "/favicon.ico" : "") + '\'}else{this.style.display=\'none\'}">'
    : favicon;
  const inner = icon +
    '<span class="promo-body"><strong>' + escHtml(cfg.title) + '</strong><p>' + escHtml(cfg.text) + '</p>' + promoCoupon(cfg) + '</span>';
  if (!cfg.url) { // 空链接 = 招租占位：不可点、无 href、无箭头
    return '<div class="promo-card promo-top promo-static' + (extraClass ? " " + extraClass : "") + (cfg.icon ? "" : " promo-empty") +
      '" data-promo-slot="' + slot + '">' + inner + '</div>';
  }
  return '<a class="promo-card promo-top' + (extraClass ? " " + extraClass : "") + (cfg.icon ? "" : " promo-empty") + '" data-promo-slot="' + slot + '" data-promo-click="' + slot +
    '" href="' + escHtml(cfg.url) + '" target="_blank" rel="noopener">' +
    inner + '<span class="promo-arrow" aria-hidden="true">↗</span></a>';
}

// 两侧推广栏（v0.6.5，v0.7 动态增减）：左右各最多 8 张横幅卡（ping0 式堆叠），宽屏固定两侧，窄屏 CSS 隐藏；空组不渲染。
// 后台填图片 URL 则图片铺满整卡；没填显示渐变底 + 标题/副标题 + favicon。每卡带关闭按钮（本会话隐藏）。
function promoSideCard(cfg, i, sideName) {
  const slot = sideName + (i + 1);
  let iconDomain = cfg.icon || "";
  if (!iconDomain) { try { iconDomain = new URL(cfg.url).hostname; } catch { iconDomain = ""; } }
  if (!/^[a-z0-9.-]+$/i.test(iconDomain)) iconDomain = "";
  const hasImage = cfg.image && validPromoImageUrl(cfg.image);
  const banner = hasImage
    ? '<img class="promo-banner" src="' + escHtml(cfg.image) + '" alt="' + escHtml(cfg.title) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">'
    : "";
  const favicon = !hasImage && iconDomain
    ? '<img class="promo-icon" src="https://' + iconDomain + '/favicon.ico" alt="" loading="lazy" referrerpolicy="no-referrer" ' +
      'onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=\'https://www.google.com/s2/favicons?domain=' + iconDomain + '&sz=64\'}else{this.style.display=\'none\'}">'
    : "";
  const inner = banner + favicon +
    '<span class="promo-body"><strong>' + escHtml(cfg.title) + '</strong><p>' + escHtml(cfg.text) + '</p>' + promoCoupon(cfg) + '</span>';
  const cls = 'promo-card promo-side' + (hasImage ? " promo-side-img" : "") + (iconDomain || hasImage ? "" : " promo-empty");
  const card = cfg.url
    ? '<a class="' + cls + '" data-promo-slot="' + slot + '" data-promo-click="' + slot + '" href="' + escHtml(cfg.url) +
      '" target="_blank" rel="noopener">' + inner + '</a>'
    : '<div class="' + cls + ' promo-static" data-promo-slot="' + slot + '">' + inner + '</div>'; // 空链接占位不可点
  return '<div class="promo-side-wrap" data-promo-wrap="' + slot + '">' + card +
    '<button class="promo-close" type="button" data-promo-close="' + slot + '" aria-label="关闭这个推广" title="关闭">×</button></div>';
}
function promoSideRail(promo, sideName) {
  const cards = (promo[sideName] || []).map((cfg, i) =>
    cfg && cfg.enabled !== false ? promoSideCard(cfg, i, sideName) : "").join("");
  return cards ? '<aside class="promo-rail promo-rail-' + sideName + '" aria-label="侧边推广">' + cards + '</aside>' : "";
}

// v0.9.42.3 英文指南（站长确认英文版先行）：与中文 4 篇同结构意译，/en/guide/<slug>
const GUIDE_PAGES_EN = {
  "ip-purity": {
    title: "What Is IP Purity? How to Read the Risk Percentage",
    desc: "IP purity is how clean your IP looks to websites: a normal user or suspicious traffic. How the risk percentage is calculated, what score counts as clean, and why every site gives a different number.",
    intro: "IP purity is simply how clean your IP looks in the eyes of websites. With a high-purity IP, signing up, logging in and watching videos all go smoothly. With a low-purity IP, expect captchas and phone verification at best, and blocked sign-ups or denied access at worst.",
    sections: [
      ["How the risk percentage is calculated", "Our scoring is public: purity = 100 - risk percentage. Risk comes from checkable evidence: whether the IP is a proxy or VPN exit, whether it is a datacenter IP, whether it appears on public blacklists, what type of ASN it belongs to, and whether location sources agree. Every deduction lists its evidence. Items we cannot check are not deducted, and never dressed up as clean."],
      ["What score counts as clean", "There is no universal standard, only rules of thumb: 0-10% risk is basically a normal broadband exit; 10-30% has mild flags and works on most sites; 30-60% is clearly suspicious and sign-ups often get blocked; above 60% is usually a public proxy or an abused datacenter range, and account registration will most likely fail."],
      ["Why every site gives a different score", "Because each site uses different data sources and weights: some only check blacklists, some weigh proxy flags heavily, some treat every datacenter IP as high risk. A score is a reference, not a verdict. What actually decides an account's fate is the target site's own risk system, which looks at your device, behavior and sign-up details, not just the IP. High purity only means the IP part is solid; it cannot guarantee zero risk checks."],
      ["What to do if purity is low", "First look at which items were deducted: if the IP is blacklisted, switching IPs is the direct fix; if it is a datacenter IP, move to a residential exit; if proxy flags are heavy, change nodes. Retest after switching and confirm the risk dropped before signing up. Do not keep retrying with a high-risk IP, or both the account and the IP end up flagged."],
    ],
    faqs: [
      ["Does purity 100 guarantee successful sign-up?", "No. IP is only one risk factor; device fingerprint, phone number and behavior patterns also count. High purity means the IP part is as good as it gets; the rest is up to how you operate."],
      ["Is a residential IP always high purity?", "Not necessarily. A residential IP may have been abused by a previous user, landed on blacklists, or been shared with many people. We have measured residential exits with high risk scores, so always test first."],
      ["How often should I test?", "Once after changing nodes or exits. If the IP has not changed, the score stays fairly stable in the short term."],
    ],
  },
  "residential-vs-datacenter": {
    title: "Residential vs Datacenter IP: The Difference and How to Tell",
    desc: "Residential IPs come from home broadband, datacenter IPs from servers. The difference, how we classify them, why residential is safer for sign-ups, and why residential does not mean zero risk checks.",
    intro: "A residential IP is an address an ISP assigns to a home broadband line, with a real household network behind it. A datacenter IP belongs to a hosting facility, with servers behind it. Website risk systems love checking this: normal users browse from home, so traffic arriving in bulk from a datacenter is suspicious from the start.",
    sections: [
      ["How we tell residential from datacenter", "Mainly three things: ASN ownership (ISP or cloud provider), the registered information of the IP range, and voting across multiple data sources. We maintain a residential ASN list systematically and cross-check 12 location sources; every verdict states its basis instead of guessing."],
      ["Why residential is safer for sign-ups", "Registration is where risk checks are strictest. Datacenter ranges are often abused for bulk sign-ups, so the whole range has a poor reputation and new accounts get flagged at birth. A residential IP blends in with real users and has a normal reputation, so pass rates are clearly higher. For IP-sensitive services, a residential exit is the baseline."],
      ["Residential does not mean zero risk checks", "This is the most common misconception. If a residential IP is shared with many people, was abused by a previous user, or sits on blacklists, its risk score is still high. What matters is the actual reputation of that IP, not the residential label. Test purity and blacklists before using a residential exit."],
      ["Are datacenter IPs useless then?", "Depends on the use. For watching videos, reading and everyday browsing, datacenter IPs are fast and stable, more than enough. Only for sign-ups, payment binding and strict risk checks is it worth switching to residential."],
    ],
    faqs: [
      ["How do I know if my current IP is residential or datacenter?", "Open our homepage and it tests automatically; the main card states residential or datacenter, plus the ASN and ISP."],
      ["Why are residential IPs slower?", "Home broadband has limited upload bandwidth and traffic goes through forwarding; tens of Mbps is normal. Fine for sign-ups and daily use, not for big downloads."],
      ["Is a shared residential IP safe?", "The more people share it, the easier its reputation gets dragged down by others. Prefer exclusive use; if shared, test purity first."],
    ],
  },
  "native-ip": {
    title: "What Is a Native IP? Native vs Broadcast IP Explained",
    desc: "A native IP is registered and used in the same country; a broadcast IP is registered in one country and used in another. The difference, how to check, and why streaming unlocks and sign-ups care.",
    intro: "A native IP is an IP range registered in a country and actually used in that same country, so registration and location match. A broadcast IP takes a range registered in country A and uses it in a datacenter in country B: lookups say A, but the real exit is in B.",
    sections: [
      ["Why sites care about native vs broadcast", "Streaming and region-locked services do not only check IP location; they also look at the registration country and history of the range. A broadcast IP shows one country by location and another by registration, which is a classic proxy signature. It often gets treated as region circumvention, shrinking the catalog or blocking access outright."],
      ["How to check if an IP is native", "Compare three things: the registration country of the range (visible via RDAP), the country given by multiple location sources, and the actual exit location. If all three agree, it is basically native. If registration and location countries disagree, or location sources fight each other, it is probably broadcast or rescheduled. Our main card labels native or broadcast with the evidence."],
      ["Does native mean residential?", "Different dimensions. Native is about registration country matching usage country; residential is about broadband versus datacenter. A datacenter IP can be native, and a residential IP can in theory be rescheduled. Clean means both dimensions are good."],
      ["Avoiding traps when buying nodes", "Sellers advertise native residential; do not take their word for it. Once you have the IP, test it: location, registration country, residential verdict, purity and blacklists should all line up before you pay. If they do not, switch instead of settling."],
    ],
    faqs: [
      ["Can I still use a broadcast IP?", "Fine for everyday browsing; risky for streaming unlocks and sensitive sign-ups. Choose by use case."],
      ["Is the displayed country accurate?", "Single sources are often wrong. We take a majority vote across 12 sources and put location first, exactly for this reason."],
      ["Are native IPs expensive?", "Usually pricier than broadcast because supply is limited. Whether it is worth it depends on whether the test results line up."],
    ],
  },
  "ip-blacklist": {
    title: "IP Blacklisted? What It Means and How to Fix It",
    desc: "IP blacklists are public abuse records; being listed affects sign-ups, email and access. Where blacklists come from, how to check, and whether switching IP or appealing is more worthwhile.",
    intro: "IP blacklists are public lists maintained by various organizations, recording IPs that sent spam, hammered APIs or were reported. Being listed is not a global ban, but many websites and email services consult these lists and respond with extra verification, blocked sign-ups, or mail dumped into spam.",
    sections: [
      ["Why IPs get blacklisted", "Common causes: a previous user of the IP sent spam or did bulk sign-ups; someone on a shared exit abused it and dragged the whole range down; or an entire datacenter range got listed. By the time you get the IP it is already dirty. It has nothing to do with you personally, but websites only see the IP."],
      ["How to check how many lists you are on", "We query 25 public DNS blacklists in parallel and list each result. Being on 1-2 lists has limited impact; 5 or more means the IP reputation is poor and it should not be used for sign-ups."],
      ["Switch IP or appeal?", "In most cases switching is far more worthwhile: appeals must be filed list by list, take days of review, and may still fail. A clean exit takes minutes. Only when the IP cannot change, such as your own home broadband or a company line, is the appeal process worth it."],
      ["How to avoid getting listed again", "Do not bulk-register, hammer APIs or send mass mail from one IP; pick shared nodes with few users; keep important accounts on a tested clean exit instead of hopping around, since frequent IP changes are themselves a risk signal."],
    ],
    faqs: [
      ["Will being blacklisted get my account banned?", "Usually not directly, but sign-up and login verification get stricter and email lands in spam more easily."],
      ["Do blacklist entries expire automatically?", "Most lists expire entries after abuse stops, from weeks to months, but nobody guarantees the timing."],
      ["Does checking blacklists cost money?", "No. We check 25 public lists for free; open the homepage and see per-list results in the blacklist section."],
    ],
  },
};

// v0.9.42.3 英文版（站长确认）：字典替换服务端 HTML 与报告字段，SEO 文本服务端直出英文。
const EN_DICT = {"定位/ASN，12 源并行多数决）· RDAP（注册国/网段）· Shodan InternetDB / RIPEstat / AlienVault OTX / BGPView / Team Cymru（公开扫描/路由/情报）· 公开 DNS 黑名单 25 家（SpamCop、UCEPROTECT、Mailspike、PSBL、s5h、DroneBL、Barracuda、GBUdb、blocklist": "Location/ASN, 12 sources in parallel, majority vote) · RDAP (registration country / netblock) · Shodan InternetDB / RIPEstat / AlienVault OTX / BGPView / Team Cymru (public scanning / routing / intelligence) · 25 public DNS blacklists (SpamCop, UCEPROTECT, Mailspike, PSBL, s5h, DroneBL, Barracuda, GBUdb, blocklist", "住宅代理冒充家宽、人工标注 IP 段、蜜罐历史行为、共享人数——免费数据没有这些，页面不会假装能测。无数据源判定时，已知宽带运营商名称/ASN 只作「住宅IP（推测）」，同一运营商也可能含政企或移动用户；机房关键词优先于住宅推测。": "Residential proxies posing as residential broadband, manually labeled IP ranges, honeypot history, number of users sharing an IP — free data has none of this, and this page will not pretend it can measure it. When no data source gives a verdict, a known broadband ISP name/ASN only counts as ’Residential IP (inferred)’; the same ISP may also include government, enterprise, or mobile users; datacenter keywords take priority over a residential inference.", "支持查询 IPv6 的定位、ASN、注册与代理判定；黑名单一项因公开名单多不支持 IPv6 反查，会标未检测。也可以直接输入域名（或粘贴整条网址），本站先用 DNS 解析出 IP 再检测，多个解析地址会列出可点查。": "Supports looking up IPv6 location, ASN, registration, and proxy verdicts; blacklists are marked Not checked because most public lists do not support IPv6 reverse lookups. You can also enter a domain name directly (or paste a full URL); this site first resolves it to an IP via DNS, then checks it, and lists multiple resolved addresses for you to click and check.", "普通代理模式只接管浏览器主动发给代理的流量，WebRTC 的 UDP 查询不走这条路，容易直连暴露。TUN 模式在系统层接管全部流量（包括 UDP），STUN 查询也被送进隧道，候选地址就变成代理出口。": "A regular proxy mode only handles traffic the browser actively sends to the proxy; WebRTC UDP queries do not take that path and can easily leak via a direct connection. TUN mode takes over all traffic at the system level (including UDP), so STUN queries are also sent into the tunnel and candidate addresses become the proxy exit.", "住宅/机房类型未知且代理未查、或定位与类型双缺失时封顶；代理已查且类型有判定/推测时，仅定位缺失不封顶。定位源失败时可用运营商/网段名（如 CHINANET-GD）推测归属地并标注推测": "Capped when the residential/datacenter type is unknown and proxy status was not checked, or when both location and type are missing; when proxy status was checked and the type has a verdict/inference, missing location alone does not cap the score. When location sources fail, the ISP/netblock name (e.g. CHINANET-GD) can be used to infer the location, marked as inferred", "数据源没给结论时本站如实标注，不把「查不到」显示成「干净」。Spamhaus 拒绝公共解析器查询，固定标「无法检测」；多数黑名单不支持 IPv6 反查，也会标未检测。": "When a data source gives no verdict, this site labels it honestly and does not show ’not found’ as ’clean’. Spamhaus rejects queries from public resolvers, so it is always marked ’Cannot check’; most blacklists do not support IPv6 reverse lookups and are also marked Not checked.", "代理/VPN/Tor 等关键信号没查到时（例如站长未配置数据源密钥或当日免费额度用完），分数只是暂定，置信度为低，本站不会把「没查」显示成「极度纯净」。": "When key signals such as proxy/VPN/Tor were not checked (for example, the site owner has not configured a data source key or the day’s free quota is used up), the score is only provisional, confidence is low, and this site will not show ’not checked’ as ’Extremely pure’.", "拒绝：腾讯 gtimg 有 X-Client-Ip 但无 ACAO 浏览器读不到；alicdn/hdslb/bytecdntp/baidu/qq": "Rejected: Tencent gtimg has X-Client-Ip but no ACAO, so the browser cannot read it; alicdn/hdslb/bytecdntp/baidu/qq", "两边同一出口：全局/TUN 模式全部流量走一个出口，这是正常的，左卡只在分流模式下才有意义。想看直连 IP，把国内回显域名加进直连规则。": "Same exit on both sides: in global/TUN mode all traffic goes through one exit, which is normal; the left card only makes sense in split-routing mode. To see your direct IP, add the domestic echo domain to your direct-connection rules.", "它只测你的浏览器能不能连上对方站点。连通不等于账号能用，更不等于流媒体片库解锁；未连通也可能是浏览器插件拦截，页面会如实标注无法区分。": "It only tests whether your browser can connect to the other site. Connecting does not mean the account will work, let alone that a streaming catalog is unlocked; failing to connect may also be a browser extension blocking it, and the page will honestly say it cannot tell the difference.", "浏览器读不到每个网站各自的出口（跨域限制），所以这里只统计回显端点，不冒充「多少个站点走哪条出口」。计数是回显端点数，不是站点数。": "The browser cannot read each website’s own exit (cross-origin limits), so this only counts echo endpoints and does not pretend to show ’how many sites use which exit’. The count is the number of echo endpoints, not the number of sites.", "比例对齐（量自参考站公开 CSS/类名：容器1000/内边距20、间距12、圆角12、卡内距12、IP 28px/750）": "Proportions aligned (measured from the reference site’s public CSS/class names: container 1000 / padding 20, gap 12, radius 12, card padding 12, IP 28px/750)", "公历节日固定日期 + 母亲节/父亲节/感恩节（第几个星期几）+ 清明/冬至（2000-2099 节气近似公式）；": "Fixed dates for Gregorian holidays + Mother’s Day/Father’s Day/Thanksgiving (nth weekday) + Qingming/Winter Solstice (2000-2099 solar term approximation formula);", "对方站点看到的出口 IP / 国家 loc / 机房 colo（CORS 开放，实测 2026-12-18）": "Exit IP / country loc / datacenter colo as seen by the other site (CORS open, tested 2026-12-18)", "读不到直连出口时不猜。全局代理模式下国内请求也走代理，同样读不到单独直连 IP。可把 necaptcha": "Do not guess when the direct exit cannot be read. In global proxy mode domestic requests also go through the proxy, so a separate direct IP likewise cannot be read. You can add necaptcha", "并翻转口径；非商用源 ip-api/AbuseIPDB/SANS 未采用 · IP 纯净度检测 v0": "and flip the definition; non-commercial sources ip-api/AbuseIPDB/SANS not used · IP Purity Check v0", "名字代替内网 IP，叫 mDNS 隐藏，网站读不到你家里设备的真实局域网地址。如果直接出现 192": "A name instead of the LAN IP is called mDNS hiding; websites cannot read the real LAN addresses of devices in your home. If 192 appears directly", "层级第一位：IP 位置大字 + 多源一致计数（真实 locationSources 统计，不编）": "Hierarchy first: IP location in large type + multi-source agreement count (real locationSources statistics, not made up)", "国内回显与国外出口不同：分流生效，左边是直连真实出口（默认隐藏，点眼睛显示），右边是代理出口。": "Domestic echo differs from the overseas exit: split routing is working; on the left is the real direct exit (hidden by default, click the eye to show), on the right is the proxy exit.", "未检测到 IPv6 出口（网络无 IPv6、客户端未转发 IPv6 或回显被拦截，无法区分）。": "No IPv6 exit detected (the network has no IPv6, the client does not forward IPv6, or the echo was blocked; cannot tell which).", "数据源判定，或运营商名称/已知托管 ASN/反向域名命中机房特征（推测）；多来源按同意比例折算": "A data source verdict, or ISP name/known hosting ASN/reverse domain matching datacenter traits (inferred); multiple sources are weighted by agreement ratio", "其中的 IPv6 候选没有对应的 HTTP IPv6 出口，通常说明代理没有接管 IPv6。": "The IPv6 candidates among them have no matching HTTP IPv6 exit, which usually means the proxy is not handling IPv6.", "不一定。住宅属性只是信号之一，黑名单、匿名出口、共享程度同样影响风控。家宽不等于零风控。": "Not necessarily. Residential status is only one signal; blacklists, anonymous exits, and sharing level also affect risk control. Residential broadband does not mean zero risk.", "点开始测速：先测延迟，再下载、上传，最后国内 CDN 延迟对照。浏览器实测，不编数字。": "Click Start speed test: latency first, then download and upload, and finally a domestic CDN latency comparison. Measured in your browser; no made-up numbers.", "绑定自定义域名后部署通配子域名解析设施即可开启；在那之前，任何声称在 workers": "Bind a custom domain and deploy wildcard subdomain resolution to enable this; until then, any claim of doing it on workers", "主报告定位为 CN 时主出口本身登记（位置头牌/主卡/复制都打码，眼睛逐项显示）。": "When the main report locates to CN, the main exit itself is registered (location headline/main card/copy are all masked, with an eye to reveal each item).", "根因：顶栏一排塞 logo+标题+版本号+工具箱+导航+查询+深色，标题没防换行，": "Root cause: one row in the top bar crams in logo + title + version + toolbox + navigation + search + dark mode, and the title has no wrap protection,", "鸡汤扩库 + 节日问候（站长确认）：原创文案，6 个时段各 8 句共 48 句，": "Expanded inspirational quotes + holiday greetings (confirmed by site owner): original copy, 8 lines for each of 6 time periods, 48 in total,", "工具箱顶置 + 分流两行汇总（站长确认）：工具箱在芯片行下、12 工具一排可见；": "Toolbox pinned to top + two-line split-routing summary (confirmed by site owner): toolbox below the chip row, 12 tools visible in one row;", "窄屏被 flex 压成一字一行。修法：标题/按钮永不换行，逐档收起次要文字——": "On narrow screens flex squeezed it to one character per line. Fix: title/buttons never wrap, secondary text collapses step by step —", "优先选与代理出口不同的国内回显（真直连），全都相同才用第一个并如实标注同一出口": "Prefer a domestic echo that differs from the proxy exit (true direct connection); only if all are the same, use the first and honestly label it as the same exit", "国内 CDN 只测连接延迟；下载/上传速度在 Cloudflare 端点实测": "Domestic CDNs only measure connection latency; download/upload speeds are measured at Cloudflare endpoints", "当前出口与风险评分（IPv6 服务器直连主出口，IPv4 回显见下方次要行）": "Current exit and risk score (IPv6 server-direct main exit; IPv4 echo in the secondary line below)", "搜索弹窗（页面不再常驻大搜索框）+ 每 IP 独立眼睛 + 醒目关键词芯片": "Search dialog (no more permanent large search box on the page) + separate eye per IP + prominent keyword chips", "问候卡深蓝渐变（站长确认）：参考出口卡深蓝渐变底，当前地区地图纹理看得见，": "Greeting card deep-blue gradient (confirmed by site owner): based on the exit card’s deep-blue gradient, with the current region’s map texture visible,", "推出左屏外一列；改固定贴屏左右各 8px 整宽，3 列完整露出，超高可滚": "Pushed one column off the left of the screen; changed to fixed full width with 8px on each side, 3 columns fully visible, scrollable if too tall", "与主出口相同的国内回显不登记（全局代理同一出口，外国 IP 照常显示）；": "Domestic echoes identical to the main exit are not registered (same exit in global proxy mode; foreign IPs still shown as usual);", "顶栏自适应（站长确认：手机标题竖排挤爆，修成手机/平板/电脑自适应）：": "Responsive top bar (confirmed by site owner: phone title stacked vertically and overflowed; fixed to adapt to phone/tablet/desktop):", "平板藏导航与 Ctrl K、手机查询只留图标、极窄藏版本号与深色文字。": "Tablet hides navigation and Ctrl K, phone search keeps only the icon, very narrow screens hide the version number and dark-mode text.", "当前地区地图：有可信经纬度才加载 OSM 瓦片并显示署名，没有保持纯色": "Current region map: only load OSM tiles and show attribution when trusted coordinates are available; otherwise keep a solid color", "地图背景：有可信经纬度才加载 OSM 瓦片并显示署名，没有就保持渐变": "Map background: only load OSM tiles and show attribution when trusted coordinates are available; otherwise keep the gradient", "测速仪表/进度/端点/耗流量说明收进可展开详情，点开始测速自动展开。": "Speed test gauge/progress/endpoints/data-usage notes go into expandable details, auto-expanded when you click Start speed test.", "来源/属性徽标放大到红框宽（站长确认）：双卡徽标行约 260px，": "Source/attribute badges enlarged to red-box width (confirmed by site owner): dual-card badge row about 260px,", "测速失败：端点无响应或超时（可能被分流/插件拦截），未检测到速度。": "Speed test failed: endpoint did not respond or timed out (possibly blocked by split routing/an extension); no speed detected.", "点开始测速：先测延迟，再下载、上传，最后国内 CDN 延迟对照。": "Click Start speed test: latency first, then download and upload, and finally a domestic CDN latency comparison.", "国内 CDN 模式：只测延迟（跨域读不到字节数，不编下载速度）。": "Domestic CDN mode: latency only (byte counts cannot be read cross-origin; no made-up download speed).", "纯净度条压扁（站长确认）：上下空白收紧，气泡贴近条，标签完整不切": "Purity bar flattened (confirmed by site owner): top/bottom whitespace tightened, bubble close to the bar, labels complete and not clipped", "向多个 STUN 服务器收集候选地址，只在你的浏览器本地进行。": "Collect candidate addresses from multiple STUN servers, entirely locally in your browser.", "搜狐 cityjson）与国外回显服务（ipify、ipwho": "Sohu cityjson) and overseas echo services (ipify, ipwho", "完整报告查同一个服务器 IP 校正；回显服务结果永不覆盖主卡。": "The full report checks the same server IP for correction; echo service results never overwrite the main card.", "紧凑版（站长纠正：出口IP/测速缩小跟IPv6区域那么大）：": "Compact version (site owner correction: exit IP/speed test shrunk to the size of the IPv6 area):", "数据来自各家官方状态页，英文描述为原文；本站 5 分钟缓存": "Data from each provider’s official status page; English descriptions are the original text; cached on this site for 5 minutes", "工具箱手机溢出修复（站长截图确认）：旧手机定位 right": "Toolbox mobile overflow fix (confirmed by site owner’s screenshot): old mobile positioning right", "提醒一句：就算清掉 Cookie，网站仍可能凭浏览器指纹": "A reminder: even if you clear cookies, websites may still use your browser fingerprint", "回显服务全部未能读取，出口分组未检测（不编造分流情况）。": "No echo service could be read; exit grouping not checked (split-routing status is not made up).", "两枚均分居中，字 17px 粗体；详情面板徽标不跟随放大": "Two badges evenly spaced and centered, 17px bold text; badges in the details panel do not scale up with them", "连通/分流/服务状态/小结/工具箱收进折叠，页脚来源收起": "Connectivity/split routing/service status/summary/toolbox go into collapsible sections; footer sources collapsed", "截图/录屏防泄露）：无全局开关，每个 IP 各自眼睛，": "Screenshot/screen-recording leak protection): no global switch; each IP has its own eye,", "分流默认只显示国内直连/国外出口两行，逐家回显明细折叠": "Split routing shows only two lines by default, domestic direct / overseas exit, with per-provider echo details collapsed", "次要行：双栈时 IPv4 与 IPv6 可能走不同出口": "Secondary line: with dual stack, IPv4 and IPv6 may use different exits", "详细面板：结论横幅/摘要/候选表/FAQ（原创样式）": "Details panel: verdict banner/summary/candidate table/FAQ (original styling)", "主题：默认亮色仪表盘，手动切换深色/亮色后记住（v0": "Theme: light dashboard by default; remembers manual dark/light switching (v0", "重新检测强制全部回显重问、国内评分重查，不用旧结果": "Re-check forces all echoes to be asked again and the domestic score to be re-checked; old results are not reused", "旧报告 location 可能只有 country": "Old report location may only have country", "测速详情（仪表 / CDN 对照 / 耗流量说明）": "Speed test details (gauge / CDN comparison / data-usage notes)", "风险刻度大标点：浮动标签+三角针+竖线+圆点，位置": "Large risk-scale marker: floating label + triangular pointer + vertical line + dot, position", "农历节日用 Intl 中国历（闰月不算节日，除夕": "Lunar holidays use the Intl Chinese calendar (leap months do not count as holidays, New Year’s Eve", "刻度数字与分段标签在条下方两行，当前分段标签高亮": "Scale numbers and segment labels in two lines below the bar; current segment label highlighted", "单一风险来源半价；与匿名标记取较大者，防重复扣分": "A single risk source counts half; take the larger of it and the anonymous flag to avoid double deduction", "收集 ICE 候选地址，与 HTTP 出口对比": "Collect ICE candidate addresses and compare them with the HTTP exit", "每一分都写明证据；未检测项不扣分，也不装干净": "Every point states its evidence; unchecked items deduct nothing and do not pretend to be clean", "主出口 · IPv6 服务器直连（优先显示）": "Main exit · IPv6 server-direct (shown first)", "注册国或定位国缺失，无法判定原生/广播，不猜": "Registration country or location country missing; cannot determine native/broadcast, and will not guess", "国庆中秋双节同庆，愿你家国同圆、双倍快乐。": "Happy National Day and Mid-Autumn Festival together; may your family and country both be whole, with double the joy.", "单一来源标记先半价，与风险分互相印证才扣满": "A single-source flag counts half first, and only deducts in full when corroborated by the risk score", "输入 IPv4 或 IPv6 地址，或域名": "Enter an IPv4 or IPv6 address, or a domain name", "感恩节快乐，感谢生活里每一个帮过你的人。": "Happy Thanksgiving; thanks to everyone who has helped you in life.", "或英文国名、没有 countryCode": "or an English country name, with no countryCode", "走本站 /api/whois（RDAP）": "via this site’s /api/whois (RDAP)", "植树节快乐，愿你种下的努力都长成大树。": "Happy Arbor Day; may the effort you plant grow into a big tree.", "给今天留一点期待，也给自己留一点耐心。": "Leave a little anticipation for today, and a little patience for yourself.", "冬至快乐，记得吃饺子或汤圆，暖暖过冬。": "Happy Winter Solstice; remember to eat dumplings or tangyuan and stay warm this winter.", "点开始不自动展开详情，测速卡保持红框高": "Clicking Start does not auto-expand details; the speed test card keeps its red-box height", "教师节快乐，向传道授业的老师道声辛苦。": "Happy Teachers’ Day; thank you to the teachers who pass on knowledge.", "双卡再缩小 + 主卡不显示旧缓存出口": "Dual cards shrunk further + main card does not show the old cached exit", "平安夜快乐，愿你平安喜乐、事事顺心。": "Happy Christmas Eve; may you be safe, joyful, and everything go smoothly.", "个工具 · 能测的真测，测不了的明说": " tools · We truly test what can be tested, and say so when it cannot", "元宵节快乐，愿你团团圆圆、甜甜蜜蜜。": "Happy Lantern Festival; may you be reunited and sweetly happy.", "复制复制当前显示版（隐藏时打码版）。": "Copy copies the currently displayed version (masked version when hidden).", "明天是正月初一），不支持时只走公历。": "tomorrow is the first day of the Lunar New Year); if unsupported, Gregorian only.", "以上全部在本地计算，未上传；摘要相同": "All of the above is computed locally, nothing uploaded; identical summaries", "代理 / VPN / 黑名单检测中…": "Checking proxy / VPN / blacklists…", "正在向 IPv6 回显服务询问出口…": "Asking the IPv6 echo service for your exit…", "情人节快乐，愿你被爱，也懂得爱自己。": "Happy Valentine’s Day; may you be loved, and know how to love yourself.", "无客户端 IP 头或无 CORS。": "No client IP header or no CORS.", "双节相逢，祝你假期愉快、团圆美满。": "Two festivals meet; wishing you a happy holiday and a joyful reunion.", "腊八节快乐，喝碗腊八粥，暖暖过冬。": "Happy Laba Festival; have a bowl of Laba porridge and stay warm this winter.", "复制当前显示版（隐藏时复制打码版）": "Copy the currently displayed version (copies the masked version when hidden)", "举国同庆，愿你假期愉快、出行平安。": "The whole country celebrates; wishing you a happy holiday and safe travels.", "愿你今晚有个好梦，明天有个好运气。": "May you have a good dream tonight and good luck tomorrow.", "把烦恼调成静音，今晚只管睡个好觉。": "Put your worries on mute; tonight, just sleep well.", "上午的效率最贵，先做最重要的那件。": "Morning efficiency is the most valuable; do the most important thing first.", "每一份努力都值得被看见，节日快乐。": "Every effort deserves to be seen; happy holidays.", "劳动节快乐，辛苦的人今天好好休息。": "Happy Labor Day; hardworking people, rest well today.", "阳光已经上班，你也慢慢进入状态。": "The sun is already at work; ease into your stride too.", "停一停、吃口热饭，下午才有力气。": "Pause and eat something hot; you will need the energy this afternoon.", "自动检测/重新检测不用缓存旧出口": "Auto-check/re-check do not use the cached old exit", "对数刻度，1000Mbps 满格": "Logarithmic scale, 1000Mbps full scale", "陪陪家人，或者陪陪自己，都很好。": "Spending time with family, or with yourself, is all good.", "卡高靠左右同排吸收，不再堆说明行": "Card height is absorbed by the left/right row; no more stacking explanation lines", "春节快乐，愿你新的一年福气满满。": "Happy Spring Festival; may your new year be full of good fortune.", "问候小结卡（原创文案，本地生成）": "Greeting summary card (original copy, generated locally)", "与国外出口相同时不打码国外 IP": "When identical to the overseas exit, the overseas IP is not masked", "再坚持一下，今天的努力不会白费。": "Hang in there a little longer; today’s effort will not be wasted.", "双栈出口不一致：IPv4 出口在": "Dual-stack exits differ: IPv4 exit is in ", "把手机放远一点，夜晚会安静很多。": "Put your phone farther away, and the night will be much quieter.", "上传测速中（第 1 轮单路）…": "Upload speed test in progress (round 1, single stream)…", "今天的你，比昨天又多懂了一点。": "Today you understand a little more than yesterday.", "下载测速中（第 1 轮单路）…": "Download speed test in progress (round 1, single stream)…", "圣诞快乐，愿礼物和好运一起到。": "Merry Christmas; may gifts and good luck arrive together.", "表示关键信号未检测、分数暂定。": "means key signals were not checked and the score is provisional.", "午饭要好好吃，午休也要好好睡。": "Eat lunch well, and nap well too.", "未检测到注册信息，请稍后重试。": "No registration information detected; please try again later.", "浏览器直连延迟，点数按延迟粗分": "Browser direct-connection latency; points roughly graded by latency", "一朝为师，恩情难忘，节日快乐。": "A teacher for a day, gratitude for a lifetime; happy holidays.", "把剩下的事排个序，一件件收尾。": "Put the remaining tasks in order and finish them one by one.", "未检测到官方状态，请稍后重试。": "No official status detected; please try again later.", "中秋快乐，愿你月圆人圆事事圆。": "Happy Mid-Autumn Festival; may the moon, your family, and everything be whole.", "今晚月圆人圆，记得吃碗汤圆。": "Tonight the moon and family are whole; remember to eat a bowl of tangyuan.", "七夕快乐，愿有情人终成眷属。": "Happy Qixi Festival; may lovers finally be together.", "爸爸不善言辞，爱却一直都在。": "Dad is not good with words, but his love has always been there.", "等）· proxycheck": "etc.) · proxycheck", "把清晨过好，今天就赢了一半。": "Start the morning well, and you have won half of today.", "国内 CDN 延迟完成（最快": "Domestic CDN latency done (fastest ", "未检测到 WebRTC 泄漏": "No WebRTC leak detected", "暂定，不给「极度纯净」结论。": "Provisional; no ’Extremely pure’ verdict given.", "关掉屏幕，也给大脑放个假。": "Turn off the screen and give your brain a break too.", "现代浏览器通常用随机生成的": "Modern browsers usually use randomly generated", "出口对照和出口分组是什么？": "What are exit comparison and exit grouping?", "住宅 IP 就一定安全吗？": "Is a residential IP always safe?", "中文位置：国家名 Intl": "Chinese location: country name Intl", "可用（渲染器被浏览器隐藏）": "Available (renderer hidden by the browser)", "和内网地址暴露是什么意思？": "and what does LAN address exposure mean?", "检测到 WebRTC 泄漏": "WebRTC leak detected", "先吃好早餐，再去征服今天。": "Eat a good breakfast first, then go conquer today.", "加进客户端直连规则再试。": "Add it to the client’s direct-connection rules and try again.", "晚饭慢慢吃，日子慢慢过。": "Eat dinner slowly, and live life slowly.", "旧请求晚回不许覆盖新出口": "A late response from an old request must not overwrite the new exit", "不慌不忙，也是一种本事。": "Staying calm and unhurried is also a skill.", "访问国内站点时走的是直连": "When visiting domestic sites, it uses a direct connection", "从国外测试 · 代理出口": "Tested from overseas · Proxy exit", "愿你梦里有风，醒来有光。": "May there be wind in your dreams and light when you wake.", "支持地区，可能被地区限制": "Supported region; may be region-restricted", "检测后这里显示结果摘要": "After checking, the result summary will appear here", "这是你当前的出口 IP": "This is your current exit IP", "数据来源与署名（点开）": "Data sources and attribution (click to open)", "与上方检测 IP 一致": "Matches the checked IP above", "个 CPU 线程，屏幕": " CPU threads, screen ", "纯净度 · 越高越纯净": "Purity · Higher is purer", "接口无响应，无法判断）": "API did not respond; cannot determine)", "搜狐 cityjson": "Sohu cityjson", "主出口 · 服务器直连": "Main exit · Server-direct", "复制失败，请手动复制。": "Copy failed; please copy manually.", "评分规则（全部公开）": "Scoring rules (fully public)", "字节 perfops": "ByteDance perfops", "查询失败，请稍后重试": "Lookup failed; please try again later", "未启用（不假装能测）": "Not enabled (does not pretend it can test)", "分档（风险百分比）：": "Bands (risk percentage):", "日本 · Yahoo": "Japan · Yahoo", "定位源无结果，未检测": "Location source returned nothing; not checked", "未检测项见下方清单。": "See the list below for unchecked items.", "直连评分第一次失败（": "First direct-connection scoring attempt failed (", "各家官方状态页聚合": "Aggregated from each provider’s official status page", "未检测到官方状态。": "No official status detected.", "出国/代理时常见）": "common when going overseas/using a proxy)", "位置 · 当前出口": "Location · Current exit", "连接数据 · 地图": "Connection data · Map", "发现泄漏，怎么修？": "Found a leak; how do I fix it?", "极度纯净 · 15": "Extremely pure · 15", "中国大陆 · 淘宝": "Mainland China · Taobao", "注册国与定位国一致": "Registration country matches location country", "导致下方全宽乱版": "causing the full-width layout below to break", "网易音乐 CDN": "NetEase Music CDN", "公网（host）": "Public network (host)", "多源定位核对中…": "Cross-checking location across sources…", "欧洲 · BBC": "Europe · BBC", "两侧推广栏：宽屏": "Side promo columns: wide screen", "快+准 + v0": "Fast + accurate + v0", "注册国 / 网段": "Registration country / Netblock", "双出口回显（v0": "Dual-exit echo (v0", "关键信号未检测": "Key signals not checked", "免费工具与教程": "Free tools and tutorials", "等待回显结果…": "Waiting for echo results…", "正在自动重试…": "Retrying automatically…", "纯净度检测图标": "Purity check icon", "住宅 / 机房": "Residential / Datacenter", "详细检测（v0": "Detailed check (v0", "只留上半截）：": "keep only the top half):", "隐藏这个 IP": "Hide this IP", "布宜诺斯艾利斯": "Buenos Aires", "归属地未检测": "Location not checked", "国内回显域名": "Domestic echo domain", "不是封号概率": "Not a ban probability", "字节 CDN": "ByteDance CDN", "网易 CDN": "NetEase CDN", "级 · 80": " grade · 80", "还没测出分数": "No score measured yet", "位置（多源）": "Location (multi-source)", "浏览器时区：": "Browser time zone: ", "刷新当前位置": "Refresh current location", "延迟测速中（": "Latency test in progress (", "风险百分比：": "Risk percentage: ", "收起当前面板": "Collapse current panel", "页面脚本出错": "Page script error", "加利福尼亚州": "California", "科技共享博客": "KJGX Tech Blog", "级 · 50": " grade · 50", "查询的 IP": "IP being looked up", "伊斯坦布尔": "Istanbul", "亚利桑那州": "Arizona", "马萨诸塞州": "Massachusetts", "阿姆斯特丹": "Amsterdam", "圆环 44": "Ring 44", "地址或域名": "Address or domain", "佛罗里达州": "Florida", "正在查询…": "Looking up…", "复制 IP": "Copy IP", "弗吉尼亚州": "Virginia", "越低越纯净": "Lower is purer", "正在定位…": "Locating…", "原生 IP": "Native IP", "环境一致性": "Environment consistency", "非 VPN": "Not a VPN", "上游风险分": "Upstream risk score", "北荷兰省": "North Holland", "启用条件": "Enabling conditions", "地区线索": "Region clues", "注册日期": "Registration date", "查询中…": "Checking…", "哥本哈根": "Copenhagen", "到期日期": "Expiry date", "快捷入口": "Quick links", "网段名称": "Netblock name", "海得拉巴": "Hyderabad", "语言地区": "Language/region", "佐治亚州": "Georgia", "网络错误": "Network error", "当前状态": "Current status", "赞助支持": "Sponsor support", "浏览器是": "Browser is ", "检测失败": "Check failed", "中国香港": "Hong Kong, China", "广播IP": "Broadcast IP", "纯净度：": "Purity: ", "托斯卡纳": "Tuscany", "合计扣分": "Total deduction", "无法比对": "Cannot compare", "布鲁塞尔": "Brussels", "服务状态": "Service status", "字节跳动": "ByteDance", "未能检测": "Could not check", "隐私说明": "Privacy notice", "国外出口": "Overseas exit", "归属地：": "Location: ", "埃因霍温": "Eindhoven", "评分规则": "Scoring rules", "佛罗伦萨": "Florence", "常见问题": "FAQ", "重新检测": "Re-check", "班加罗尔": "Bengaluru", "圣地亚哥": "Santiago", "通常不在": "usually not in ", "南荷兰省": "South Holland", "多源清单": "Multi-source list", "风控详情": "Risk details", "马尼拉": "Manila", "运营商": "ISP", "查这个": "Check this", "为什么": "Why", "已隐藏": "Hidden", "触摸点": " touch points", "路并行": "-way parallel", "纯净度": "Purity", "评分中": "Scoring", "盐湖城": "Salt Lake City", "休斯敦": "Houston", "吉隆坡": "Kuala Lumpur", "旧金山": "San Francisco", "知识：": "Knowledge: ", "里斯本": "Lisbon", "注册商": "Registrar", "域名：": "Domain: ", "阿什本": "Ashburn", "威尼斯": "Venice", "夜深了": "It is late at night", "检测中": "Checking", "叙利亚": "Syria", "高风险": "High risk", "上传中": "Uploading", "犹他州": "Utah", "墨尔本": "Melbourne", "导航站": "Navigation site", "出口在": "Exit in ", "工具箱": "Toolbox", "热那亚": "Genoa", "波特兰": "Portland", "已复制": "Copied", "归属地": "Location", "多伦多": "Toronto", "长沙": "Changsha", "大连": "Dalian", "双栈": "Dual stack", "孟买": "Mumbai", "悉尼": "Sydney", "汉堡": "Hamburg", "延迟": "Latency", "位置": "Location", "横滨": "Yokohama", "泄露": "Leaked", "查询": "Look up", "深圳": "Shenzhen", "基辅": "Kyiv", "海牙": "The Hague", "机房": "Datacenter", "命中": "Matched", "纯净": "Pure", "伦敦": "London", "罗马": "Rome", "武汉": "Wuhan", "已下": "Down", "来自": "From ", "柏林": "Berlin", "疑似": "Suspected", "设备": "Device", "福建": "Fujian", "下载": "Download", "西安": "Xi’an", "辽宁": "Liaoning", "上传": "Upload", "连通": "Connected", "隐私": "Privacy", "上海": "Shanghai", "湖北": "Hubei", "米兰": "Milan", "成都": "Chengdu", "釜山": "Busan", "平台": "Platform", "开罗": "Cairo", "检测": "Check", "安徽": "Anhui", "天津": "Tianjin", "山东": "Shandong", "北京": "Beijing", "状态": "Status", "都灵": "Turin", "郑州": "Zhengzhou", "泄漏": "Leak", "低": "Low", "回": "Back", "下载/上传测速数据、向国内 CDN 回显域名测延迟（只计时不读内容）；上次测速结果只存在你自己的浏览器里；服务状态由本站服务器聚合各家官方状态页；浏览器指纹只在本地计算不上传。本站结果缓存 24 小时以节省免费额度，不出售访客数据，无第三方追踪脚本。WebRTC 与时区检测只在你的浏览器本地进行；查询历史只存在你自己的浏览器里。": "speed test download/upload data, and latency checks to domestic CDN echo domains (timing only, no content read); your last speed test result stays only in your own browser; service status is aggregated by this site’s server from each provider’s official status page; the browser fingerprint is computed locally only and never uploaded. Results on this site are cached for 24 hours to save free quota. We do not sell visitor data and use no third-party tracking scripts. WebRTC and timezone checks run locally in your browser only; query history stays only in your own browser.", "浏览器为音视频通话准备连接时，会通过 STUN 服务器打听「外网看到我的地址是什么」，这个过程走 UDP，可能不经过你的 HTTP 代理。于是网站一边看到代理出口，一边又从 WebRTC 候选里读到真实出口，两边对不上，就叫泄漏。": "When the browser prepares a connection for audio/video calls, it asks a STUN server ’what address does the outside world see for me’. This goes over UDP and may bypass your HTTP proxy. So a site sees your proxy exit on one side, yet reads your real exit from WebRTC candidates on the other. When the two do not match, that is a leak.", "浏览器向几个公开回显服务询问「你看到我的出口 IP 是多少」，按答案分组。出现多个 IP 说明不同连接走了不同出口（分流或 IPv4/IPv6 双栈）。浏览器读不到每个网站各自的出口，本站不编造分流站点数。": "The browser asks several public echo services ’what exit IP do you see for me’ and groups the answers. Multiple IPs mean different connections took different exits (split routing or IPv4/IPv6 dual stack). The browser cannot read each website’s own exit, and this site does not invent a count of split-routed sites.", "免费 IP 纯净度检测：打开自动测当前出口 IP，也可输入任意 IPv4/IPv6 查询风险百分比、归属地、ASN、住宅或机房、原生或广播、代理 VPN 标记与黑名单，扣分规则和数据来源全部公开。": "Free IP purity check: it automatically tests your current exit IP on open, and you can also enter any IPv4/IPv6 address to check its risk percentage, location, ASN, residential or datacenter, native or broadcast, proxy/VPN flags and blacklist status. All scoring deductions and data sources are fully disclosed.", "是帮设备确认自己公网地址的查询服务；UDP 是它用的传输方式，特点是快、不确认送达。很多代理只接管 TCP 流量，UDP 没被接管时，STUN 查询就会从真实网络直连出去。": "is a lookup service that helps a device confirm its own public address; UDP is the transport it uses, fast but with no delivery confirmation. Many proxies only handle TCP traffic, so when UDP is not taken over, STUN queries go straight out over your real network.", "耗流量：完整测速最多约下载 125MB + 上传 50MB（单路+4路各测一轮取大，跑满才用满），手机流量慎点。测的是你到测速端点的速度，不代表节点真实带宽。": "Data usage: a full speed test downloads up to about 125MB + uploads 50MB (single-stream and 4-stream each run once and the larger is taken; only a full run uses the full amount), so be careful on mobile data. It measures speed to the test endpoint, not your node’s real bandwidth.", "分段 0-30 高风险 / 30-50 中风险 / 50-70 低风险 / 70-80 正常 / 80-90 纯净 / 90-100 极度纯净，": "Bands 0-30 high risk / 30-50 medium risk / 50-70 low risk / 70-80 normal / 80-90 pure / 90-100 extremely pure,", "点一个不连带另一个。默认：domestic 隐藏、foreign 显示（同 IP 也如此）；无 slot 的零散位置退回旧的按 IP 逻辑。": "Toggling one does not affect the other. Default: domestic hidden, foreign shown (even for the same IP); stray spots without a slot fall back to the old per-IP logic.", "加载时会向其暴露你的访问 IP 与大致定位瓦片坐标。双出口检测会向国内回显服务（网易 CDN、字节 CDN、纯真 zxinc、vore": "loading exposes your visiting IP and approximate map tile coordinates to it. The dual-exit check queries domestic echo services (NetEase CDN, ByteDance CDN, ChunZhen zxinc, vore", "检测时，你查询的 IP 会发送给数据源；输入域名时，域名会先发送给 Cloudflare DNS 解析服务换取 IP（ipwhois": "During the check, the IP you query is sent to the data sources; when you enter a domain, it is first sent to the Cloudflare DNS resolver in exchange for an IP (ipwhois", "多源加权投票，未配置标未检测、分数暂定；住宅原生 IP 仅单源标记时封顶 +15（疑似共享/住宅代理（单源）），第二源印证才扣满": "Multi-source weighted voting; unconfigured sources are marked not checked and the score is provisional; a residential native IP flagged by only one source is capped at +15 (suspected shared/residential proxy (single source)), and the full deduction applies only when a second source confirms it", "正在拉取 OpenAI / Claude / Cloudflare / GitHub / Vercel 官方状态…": "Fetching official status from OpenAI / Claude / Cloudflare / GitHub / Vercel...", "网站测速（首页头牌第二位）：延迟/抖动 + 流式下载 + XHR 上传 + 国内 CDN 延迟对照，全部实测": "Website speed test (second headline slot on the homepage): latency/jitter + streaming download + XHR upload + domestic CDN latency comparison, all actually measured", "公网候选与 HTTP 出口一致（或只有 mDNS 隐藏的本地地址），WebRTC 没有暴露代理之外的出口。": "The public candidates match the HTTP exit (or there are only mDNS-hidden local addresses), and WebRTC has not exposed any exit beyond the proxy.", "以获取定位与风险信号。地图底图来自 OpenStreetMap 瓦片服务、国旗图片来自 flagcdn": "to obtain location and risk signals. Map tiles come from the OpenStreetMap tile service and flag images from flagcdn", "本站用风险百分比口径，数字越低越纯净。1% 表示几乎没有风险信号被检出，不代表任何平台的封号概率。": "This site uses a risk percentage scale: the lower the number, the purer the IP. 1% means almost no risk signals were detected; it does not represent any platform’s ban probability.", "眼睛状态按卡片实例（slot）记，不按 IP 值——同一 IP 出现在国内/国外两卡时各自独立，": "Eye state is remembered per card instance (slot), not per IP value -- the same IP appearing on both the domestic and foreign cards is handled independently on each,", "国内回显走直连、国外回显走代理时，两张卡会显示两个不同 IP（分流）。读不到时如实标注，不猜。": "When the domestic echo goes direct and the foreign echo goes through a proxy, the two cards show two different IPs (split routing). If it cannot be read, that is stated honestly, with no guessing.", "未检测到 IPv4 出口（国外回显未读到 IPv4，无法区分无 IPv4 出口或回显被拦截）。": "No IPv4 exit detected (the foreign echo did not return an IPv4 address; cannot tell whether there is no IPv4 exit or the echo was blocked).", "宽度严格按 30/20/20/10/10/10；标点圆环落在纯净度值，气泡上方留足空间不挡字，": "Widths strictly 30/20/20/10/10/10; the marker ring sits on the purity value, with enough space above for the bubble so it does not cover text,", "未收集到候选地址，浏览器可能已禁用或拦截 WebRTC。这不等于没有泄漏，只是这次测不出来。": "No candidate addresses were collected; the browser may have disabled or blocked WebRTC. That does not mean there is no leak, only that this test could not tell.", "页面广告位为原生卡片并明确标注，广告不影响任何 IP 的评分与结论。合作方式待站长公布。": "Ad slots on the page are native cards and clearly labeled; ads do not affect any IP’s score or verdict. Partnership details to be announced by the site owner.", "国内 IP 默认隐藏全站一致：渲染分流/回显/历史/WebRTC 前先登记国内 IP，": "Domestic IPs are hidden by default consistently across the site: register the domestic IP before rendering split routing/echo/history/WebRTC,", "徽标+IP+圆环同区紧凑，定位/运营商各一行省略，提示/置信度一行省略，说明文字收起": "Badge + IP + ring compact in one area, location/carrier each one truncated line, hint/confidence one truncated line, description text collapsed", "每次刷新页面随机一句（同一次打开内检测多次渲染不跳句）；节日当天节日问候优先于鸡汤。": "A random line on each page refresh (repeated renders within one visit do not change the line); on a holiday, the holiday greeting takes priority over the motivational quote.", "纯净度条参考比例（站长：参考人家的，记得比例）：左红右绿 0-100 纯净度刻度，": "Purity bar reference proportions (site owner: reference theirs, remember the ratio): red on the left, green on the right, 0-100 purity scale,", "主卡恒查服务器直连 IP（不带 ip 参数），与竞品口径一致；回显只作分流对照。": "The main card always checks the server’s direct IP (without an ip parameter), matching competitors; echo results are only a split-routing comparison.", "不一致不等于有问题：代理出口、设备设置、旅行都会造成；风控系统会把这类信号一起看": "A mismatch does not mean a problem: proxy exits, device settings and travel can all cause it; risk systems look at such signals together", "网站按 IPv6 访问时会看到另一个出口，风控/地区判定可能与 IPv4 不同。": "When a site is visited over IPv6 it sees a different exit, and risk/region judgments may differ from IPv4.", "顶栏工具箱入口 + 统一容器（站长确认）：工具箱进顶栏空白处点开 12 工具，": "Top-bar toolbox entry + unified container (confirmed by site owner): the toolbox goes in the empty top-bar space, click to open 12 tools,", "出口回显：向公开回显服务问出口 IP，按答案分组；读不到就明说，不猜直连出口": "Exit echo: ask public echo services for the exit IP and group by answer; if it cannot be read, say so plainly and do not guess the direct exit", "顶部广告行 5 位：自有链接带自动 favicon + 2 招租位，整卡可点": "Top ad row, 5 slots: own links with automatic favicon + 2 slots for rent, whole card clickable", "路并行下载/上传，扔掉起步加速段，取跑稳后的平均——跟 FAST 同类测法，": "-stream parallel download/upload, discarding the ramp-up segment and averaging the steady part -- the same kind of method as FAST,", "不再用 IPv6 回显决定主卡：回显域名可能被智能分流到另一节点（香港），": "No longer use the IPv6 echo to decide the main card: the echo domain may be smart-routed to another node (Hong Kong),", "侧边推广关闭按钮：本会话隐藏（sessionStorage，关浏览器恢复）": "Side promotion close button: hidden for this session (sessionStorage, restored when the browser is closed)", "测速缩到红框高：默认只一行+进度+端点按钮；仪表/CDN/警告/历史折叠": "Speed test shrunk to the red-box height: by default just one line + progress + endpoint buttons; gauge/CDN/warnings/history collapsed", "可能暴露了代理之外的真实出口；如果是有意的 UDP 分流/直连，可忽略。": "This may have exposed your real exit beyond the proxy; if the UDP split routing/direct connection is intentional, you can ignore it.", "分流两行汇总：国内直连（默认打码）一行、国外出口一行，逐家明细在折叠里": "Split-routing two-line summary: domestic direct (masked by default) on one line, foreign exit on one line, per-provider details in the fold-out", "注册服务、公开黑名单 DNS 服务；配置密钥后含 proxycheck": "registration services and public blacklist DNS services; with an API key configured it also includes proxycheck", "按 countryCode 转，省/市常用词典，未收录保留英文原文不编": "Converted by countryCode, with a dictionary for common provinces/cities; entries not in the dictionary keep the original English, nothing invented", "定位为运营商/网段名推测，注册国与推测定位国一致（推测，非权威判定）": "Location is inferred from the carrier/network name, and the registration country matches the inferred location country (inferred, not an authoritative judgment)", "只查 IPv4 会漏掉 IPv6 出口（ping0 能看到 2a09": "Checking only IPv4 would miss the IPv6 exit (ping0 can see 2a09", "切节点后国外回显 IP 没变：提示可能本站域名被分流规则走了旧节点": "The foreign echo IP did not change after switching nodes: this site’s domain may be routed by split-routing rules through the old node", "环境一致性：时区/语言 vs IP 归属（render 后自动跑）": "Environment consistency: timezone/language vs IP location (runs automatically after render)", "是 var 赋值脚本可 JSONP 式读取（海外出口返回 127": "is a var-assignment script readable JSONP-style (foreign exits return 127", "暂定，不会因为没查到就显示满分 100；金色只给数据完整且纯净度": "provisional; it will not show a perfect 100 just because nothing was found; gold is only for complete data with purity", "未能读取（分流直连 / 插件拦截 / 服务不支持跨域，无法区分）": "Could not be read (split-routing direct / extension blocking / service without CORS support; cannot distinguish)", "国内源实测（2026-12-18 沙箱）：zxinc/vore": "Domestic sources measured (2026-12-18 sandbox): zxinc/vore", "显示较大者，明细里两个数都写明；全是真实字节/时间，不乘系数。": "The larger value is shown, with both numbers stated in the details; all real bytes/time, no multiplier applied.", "白字亮/深两主题都可读；鸡汤句同行跟在问候语后面，不再单独成块": "White text readable in both light and dark themes; the motivational line follows the greeting on the same line, no longer a separate block", "带 CORS 可读；搜狐 cityjson 无 CORS 但": "readable with CORS; Sohu cityjson has no CORS but", "只测网络与地区线索，不登录账号；账号封禁/订阅/风控测不到": "Only network and region clues are tested, no account login; account bans/subscriptions/risk controls cannot be tested", "未检测（需要自有通配子域名解析设施，暂未部署，不假装能测）": "Not checked (requires own wildcard subdomain resolution infrastructure, not yet deployed; we do not pretend it can be tested)", "当前出口与风险评分（服务器直连 IP，回显仅作分流对照）": "Current exit and risk score (server direct IP; echo is only a split-routing comparison)", "层级：IP位置第一、测速第二、纯净度分数次要（圆环缩小）": "Hierarchy: IP location first, speed test second, purity score secondary (ring shrunk)", "同 cdn-user-ip。这类大厂 CDN 域名在常见": "same as cdn-user-ip. Such big-provider CDN domains in common", "双栈时 IPv4 走住宅链、IPv6 可能走 WARP，": "In dual stack, IPv4 may take the residential chain while IPv6 may take WARP,", "请按 Ctrl+F5 强制刷新；仍出现请截图发给站长。": "Please press Ctrl+F5 to force a refresh; if it still appears, take a screenshot and send it to the site owner.", "工具面板弹窗层：点开即在当前视口显示，不再藏在页面底部": "Tool panel popup layer: opens in the current viewport on click, no longer hidden at the bottom of the page", "多路并行测速（站长确认：数值可以偏大、要实测好看）：": "Multi-stream parallel speed test (confirmed by site owner: numbers may run high, must be really measured and look good):", "国内 IP 默认隐藏，点眼睛临时显示（刷新恢复隐藏）": "Domestic IPs are hidden by default; click the eye to show temporarily (refresh hides again)", "国内端点走直连、国外端点走代理时能同时看到两个出口。": "When domestic endpoints go direct and foreign endpoints go through a proxy, both exits can be seen at once.", "报错直接显示在状态区，不再静默卡在「正在自动检测」": "Errors are shown directly in the status area, no longer silently stuck on ’auto-detecting’", "点下方按钮检测出口地区线索与连通性（不登录账号）。": "Click the button below to check exit region clues and connectivity (no account login).", "说明：本站口径，不是封号概率；未检测项不等于干净。": "Note: this is this site’s scale, not a ban probability; unchecked items do not mean clean.", "风险百分比，条上标点落在纯净度值。分数是本站口径，": "risk percentage, with the marker on the bar at the purity value. The score uses this site’s scale,", "与 ping0 等其他检测站分数不可直接比较。带": "and cannot be directly compared with scores from ping0 or other check sites. With", "双栈检测：IPv4 与 IPv6 可能走不同出口": "Dual-stack check: IPv4 and IPv6 may take different exits", "浏览器拒绝创建 WebRTC 连接，未能检测。": "The browser refused to create a WebRTC connection; could not check.", "未读到国内直连出口（可能全局代理或回显被拦截）": "Domestic direct exit not read (possibly a global proxy or the echo was blocked)", "但关键信号未检测，这不等于干净，分数为暂定。": "but key signals were not checked, which does not mean clean; the score is provisional.", "不等回显、不被回显覆盖；手动查询才带 ip。": "does not wait for the echo and is not overwritten by it; only manual queries carry ip.", "查询对象与风险评分（出口对照为浏览器回显）": "Query target and risk score (exit comparison is the browser echo)", "不一致（可能用了代理，或设备时区设置不同）": "Mismatch (possibly a proxy is in use, or the device timezone is set differently)", "美国 WARP，咱们 F5 还显示日本）。": "US WARP, while our F5 still shows Japan).", "本站流量起来后开放合作，评分与广告完全独立": "Partnerships open once this site’s traffic grows; scoring and ads are completely independent", "纯净度条同步主报告到 IP 位置头牌底部": "Purity bar synced from the main report to the bottom of the IP location headline", "检测失败，请检查 IP 或域名格式后重试": "Check failed; please verify the IP or domain format and try again", "回显只补次要行作分流对照，永不覆盖主卡。": "The echo only fills secondary lines as a split-routing comparison and never overwrites the main card.", "浏览器不支持 WebRTC，未能检测。": "The browser does not support WebRTC; could not check.", "公开 DNS 黑名单实时查询，逐家结果": "Public DNS blacklist live queries, per-provider results", "绕缓存），失败显示真实原因不写笼统文案": "bypassing cache), and on failure show the real reason instead of generic wording", "新加坡 · Straits Times": "Singapore · Straits Times", "下载测速中（第 2 轮 4 路并行）…": "Download speed test in progress (round 2, 4 streams in parallel)...", "儿童节快乐，愿你心里的小孩一直都在。": "Happy Children’s Day; may the child in your heart always be there.", "专注眼前这一件小事，就是很好的开始。": "Focusing on this one small thing in front of you is a great start.", "今天宜种一棵树，也宜种下一个好习惯。": "Today is a good day to plant a tree, and to plant a good habit.", "直连 IP 已读到，纯净度评分失败：": "Direct IP read, but purity scoring failed:", "起床这一步都做到了，后面没有那么难。": "You already got out of bed; the rest is not that hard.", "推广卡不显示角标，标题完整换行不截断": "Promotion cards show no badge, and titles wrap in full without truncation", "万圣节快乐，愿今晚只有糖果没有惊吓。": "Happy Halloween; may tonight bring only candy and no scares.", "回 X-Request-Ip 头 +": "returns the X-Request-Ip header +", "国内评分失败自动重试一次（fresh": "Domestic scoring failure retries once automatically (fresh", "上测出 DNS 泄漏的结果都不可信。": "results claiming a DNS leak are not trustworthy.", "遇到卡点先喝口水，思路会自己回来。": "When you hit a snag, drink some water first; the idea will come back on its own.", "纯净度检测 fingerprint": "Purity check fingerprint", "冬至大如年，愿你从今天起好运渐长。": "The winter solstice is as big as the new year; may your luck grow from today on.", "不用一下子跑远，先稳稳迈出第一步。": "No need to run far at once; take the first step steadily.", "双节相逢，祝你福气满满、万事顺遂。": "Two festivals meet; wishing you plenty of good fortune and smooth sailing in everything.", "元旦快乐，新的一年愿你事事有回音。": "Happy New Year; may everything you hope for get an answer this year.", "浏览器环境与当前 IP 是否对得上": "Whether the browser environment matches the current IP", "青年节快乐，愿你永远有出发的勇气。": "Happy Youth Day; may you always have the courage to set out.", "评分防误判与数据源清单借鉴开源项目": "Scoring safeguards against misjudgment and the data source list draw on open-source projects", "服务状态默认自动加载，不再等点按钮": "Service status loads automatically by default, no longer waiting for a button click", "眯一会儿不算偷懒，是给下午蓄力。": "A short nap is not laziness; it is recharging for the afternoon.", "下午的风很轻，愿你的事也顺一点。": "The afternoon breeze is gentle; may your matters go smoothly too.", "清晨的风很干净，愿你的心情也是。": "The morning breeze is clean; may your mood be too.", "端午节快乐，记得吃粽子、挂艾草。": "Happy Dragon Boat Festival; remember to eat zongzi and hang mugwort.", "母亲节快乐，记得给妈妈打个电话。": "Happy Mother’s Day; remember to call your mom.", "认真做事的人，运气一般不会太差。": "People who work seriously usually do not have bad luck.", "妈妈的爱最实在，今天好好陪陪她。": "A mother’s love is the most real; spend good time with her today.", "新的一天从容开始，好运正在路上。": "A new day begins calmly, and good luck is on its way.", "各家官方状态页数据，5 分钟缓存": "Data from each official status page, cached for 5 minutes", "为什么分数带星号、写着「暂定」？": "Why does the score have an asterisk and say ’provisional’?", "小年快乐，扫尘迎新，准备过年啦。": "Happy Little New Year; sweep out the old and get ready for the new year.", "跨年快乐，把今年的好运带进明年。": "Happy New Year’s Eve; carry this year’s good luck into next year.", "每 IP 独立隐藏/显示（v0": "Each IP hidden/shown independently (v0", "纯净度、归属地、ASN、黑名单": "Purity, location, ASN, blacklist", "一天的辛苦，值得一杯热茶犒劳。": "A hard day’s work deserves a cup of hot tea.", "时区/语言与 IP 是否对得上": "Whether timezone/language matches the IP", "紧凑页：详情面板单开，默认全藏": "Compact page: detail panels open one at a time, all hidden by default", "今夜星光很亮，愿好运陪你入梦。": "The stars are bright tonight; may good luck accompany you into your dreams.", "二月二龙抬头，剪个头、迎好运。": "Dragon Heads-Raising Day; get a haircut and welcome good luck.", "今天的进度条，由你亲手往前推。": "Today’s progress bar is yours to push forward.", "国内直连 / 国外出口两行汇总": "Domestic direct / foreign exit two-line summary", "先好好休息，明天的事明天再赢。": "Rest well first; tomorrow’s battles can be won tomorrow.", "上午辛苦了，中午对自己好一点。": "You worked hard this morning; be kind to yourself at noon.", "忙了一天，愿晚风替你卸下疲惫。": "After a busy day, may the evening breeze take your tiredness away.", "数据源响应较慢，还在等结果…": "Data sources are responding slowly; still waiting for results...", "出口回显（沙箱实测 ACAO": "Exit echo (sandbox-tested ACAO", "一步一步来，慢一点也算前进。": "One step at a time; slow still counts as progress.", "阳光偏西，好事也在慢慢靠近。": "The sun leans west, and good things are slowly approaching.", "年轻不是年龄，是心里还有火。": "Youth is not age; it is still having fire in your heart.", "流媒体/AI 连通与地区线索": "Streaming/AI connectivity and region clues", "为什么有的项目写「未检测」？": "Why do some items say ’not checked’?", "未检测（trace 无响应）": "Not checked (trace did not respond)", "把难事拆小，一件一件解决。": "Break hard things into small pieces and solve them one by one.", "纯净度 1% 是什么意思？": "What does 1% purity mean?", "启发式/推测，非权威判定）": "heuristic/inferred, not an authoritative judgment)", "每家 +15，上限 +30": "+15 per provider, capped at +30", "查询失败，请检查输入后重试": "Query failed; please check your input and try again", "国内 CDN 延迟对照中…": "Domestic CDN latency comparison in progress...", "支持 IPv6 和域名吗？": "Are IPv6 and domains supported?", "你访问海外站点时走的出口是": "The exit you use when visiting overseas sites is", "输入 IP 或域名，如 8": "Enter an IP or domain, e.g. 8", "科技共享 YouTube": "KJGX Tech YouTube", "顶部黄金位 · 合作联系": "Top premium slot · Partnership contact", "请先输入 IP 或域名。": "Please enter an IP or domain first.", "域名注册信息（RDAP）": "Domain registration info (RDAP)", "数据不完整 · 分数暂定": "Incomplete data · Provisional score", "数据来源：ipwhois": "Data source: ipwhois", "不复用旧 IPv6 报告": "Do not reuse the old IPv6 report", "分流规则（geosite": "Split-routing rules (geosite", "延迟测速中（5 次）…": "Latency test in progress (5 runs)...", "浏览器到各地区站点延迟": "Browser latency to sites in each region", "无明确数据，不冒充住宅": "No clear data; not passed off as residential", "代理/VPN 未检测）": "proxy/VPN not checked)", "正在生成你的网络小结…": "Generating your network summary...", "纯净度大数字怎么来的：": "How the big purity number is calculated:", "正在测直连出口纯净度…": "Checking direct exit purity...", "中国香港 · HK01": "Hong Kong, China · HK01", "国内 CDN（仅延迟）": "Domestic CDN (latency only)", "出口 IP（对方所见）": "Exit IP (as seen by the other side)", "需绑自定义域名后启用": "Enabled after binding a custom domain", "出口是否落在支持地区": "Whether the exit falls in a supported region", "什么是 IP 纯净度": "What is IP purity", "查询 IP / 域名": "Query IP / domain", "全局错误可见化（v0": "Global errors made visible (v0", "评分超时（15 秒）": "Scoring timed out (15 seconds)", "如何判断是否泄漏了？": "How can I tell if it leaked?", "和 UDP 是什么？": "and what is UDP?", "出口地区线索与连通性": "Exit region clues and connectivity", "轻微风险 · 50": "Slight risk · 50", "当前出口与风险评分": "Current exit and risk score", "与上方 IP 不同": "Different from the IP above", "机房 / 托管网络": "Datacenter / hosting network", "官方状态页无响应）": "official status page did not respond)", "图文教程与工具汇总": "Illustrated tutorials and tool roundup", "风险百分比 未检测": "Risk percentage not checked", "正在询问回显服务…": "Asking echo services...", "标签、归属与分档": "Tags, ownership and banding", "出口地区 loc": "Exit region loc", "纯净度最高 85": "Purity capped at 85", "泄漏是怎么回事？": "How does a leak happen?", "占位，须拒绝）。": "placeholder, must be rejected).", "不复用旧国内报告": "Do not reuse the old domestic report", "纯真 zxinc": "ChunZhen zxinc", "连通性检测准吗？": "Is the connectivity check accurate?", "本地计算，不上传": "Computed locally, not uploaded", "地区线索未检测到": "No region clues detected", "暴露的内网地址": "Exposed internal address", "广告与评分独立": "Ads independent from scoring", "本站的网络小结": "This site’s network summary", "部分数据未检测": "Some data not checked", "前端兜底（v0": "Front-end fallback (v0", "出口 IPv4": "Exit IPv4", "显示这个 IP": "Show this IP", "国内回显来源：": "Domestic echo source:", "与代理出口相同": "Same as the proxy exit", "页面脚本出错：": "Page script error:", "代理 未检测": "Proxy not checked", "网络请求失败": "Network request failed", "问候中文地名": "Greeting place name in Chinese", "宾夕法尼亚州": "Pennsylvania", "黑名单怎么办": "What to do about blacklists", "切换深色模式": "Switch to dark mode", "稍高风险 ·": "Slightly higher risk ·", "开始解锁检测": "Start unlock check", "复制结果摘要": "Copy result summary", "重新测连通性": "Re-check connectivity", "再点一次收起": "Click again to collapse", "下载测速中（": "Download speed test in progress (", "南卡罗来纳州": "South Carolina", "北卡罗来纳州": "North Carolina", "地址做不到。": "address cannot do it.", "状态拉取失败": "Failed to fetch status", "生成指纹摘要": "Generate fingerprint summary", "得克萨斯州": "Texas", "科罗拉多州": "Colorado", "明尼苏达州": "Minnesota", "时区一致性": "Timezone consistency", "正在评分…": "Scoring...", "判定依据：": "Basis for judgment:", "开始测延迟": "Start latency test", "上次测速（": "Last speed test (", "问候卡背景": "Greeting card background", "查询 IP": "Query IP", "伊利诺伊州": "Illinois", "拉斯维加斯": "Las Vegas", "最近查询：": "Recent queries:", "斯德哥尔摩": "Stockholm", "个回显端点": " echo endpoints", "浏览器指纹": "Browser fingerprint", "查询的域名": "Queried domain", "严重中断": "Major outage", "网络类型": "Network type", "测速仪表": "Speed gauge", "纯净度条": "Purity bar", "住宅IP": "Residential IP", "地区检测": "Region check", "俄亥俄州": "Ohio", "布达佩斯": "Budapest", "直连出口": "Direct exit", "数据来源": "Data sources", "拉取中…": "Fetching...", "重新拉取": "Fetch again", "当前出口": "Current exit", "提前关掉": "Close early", "纯净度）": "purity)", "内华达州": "Nevada", "测速中…": "Speed testing...", "访问概览": "Visit overview", "内网地址": "Internal address", "出口检测": "Exit check", "与定位国": "and location country", "本地地址": "Local address", "重新测速": "Test speed again", "位置 ·": "Location ·", "查询失败": "Query failed", "地区判断": "Region judgment", "无法检测": "Cannot check", "检测时间": "Check time", "胡志明市": "Ho Chi Minh City", "正常运行": "Operational", "俄勒冈州": "Oregon", "数据状态": "Data status", "地区延迟": "Region latency", "那不勒斯": "Naples", "未检测项": "Unchecked items", "国内直连": "Domestic direct", "出口地区": "Exit region", "网站测速": "Website speed test", "查询完成": "Query complete", "检测结果": "Check results", "布里斯班": "Brisbane", "设备有": "The device has", "浏览器": "Browser", "时区：": "Timezone:", "底特律": "Detroit", "级 ·": "grade ·", "下载中": "Downloading", "都柏林": "Dublin", "雅加达": "Jakarta", "置信度": "Confidence", "洛杉矶": "Los Angeles", "迈阿密": "Miami", "风险%": "Risk%", "中午好": "Good afternoon", "暂定）": "provisional)", "注册国": "Registration country", "莫斯科": "Moscow", "鹿特丹": "Rotterdam", "扣分：": "Deductions:", "不一致": "Mismatch", "未连通": "Not connected", "新加坡": "Singapore", "马德里": "Madrid", "黑名单": "Blacklist", "未检测": "Not checked", "已查询": "Queried", "中风险": "Medium risk", "圣保罗": "Sao Paulo", "西雅图": "Seattle", "凤凰城": "Phoenix", "慕尼黑": "Munich", "未获取": "Not obtained", "奥斯陆": "Oslo", "布拉格": "Prague", "维也纳": "Vienna", "更新": "Update", "纽约": "New York", "亮色": "Light", "曼谷": "Bangkok", "暂定": "Provisional", "署名": "Attribution", "迪拜": "Dubai", "完整": "Complete", "华沙": "Warsaw", "河内": "Hanoi", "地址": "Address", "大阪": "Osaka", "札幌": "Sapporo", "点开": "Open", "语言": "Language", "广州": "Guangzhou", "古巴": "Cuba", "仁川": "Incheon", "国家": "Country", "关于": "About", "东京": "Tokyo", "移动": "Mobile", "正常": "Normal", "巴黎": "Paris", "折算": "Converted", "江苏": "Jiangsu", "京都": "Kyoto", "丹佛": "Denver", "揭阳": "Jieyang", "这台": "This device", "风险": "Risk", "屏幕": "Screen", "微信": "WeChat", "哈希": "Hash", "四川": "Sichuan", "高雄": "Kaohsiung", "内网": "Internal network", "停止": "Stop", "博客": "Blog", "推测": "Inferred", "香港": "Hong Kong", "国外": "Foreign", "陕西": "Shaanxi", "已传": "Uploaded", "时区": "Timezone", "域名": "Domain", "出口": "Exit", "共": "Total", "路": "streams", "级": "grade", "发起请求，它们能看到对应连接的出口 IP；国内出口 IP 会发送给本站接口测纯净度。每个 IP 可用各自的眼睛按钮独立隐藏/显示（国内直连 IP 默认隐藏，刷新恢复），只影响页面显示与复制内容，不影响检测本身。连通性/解锁/地区延迟检测由浏览器直连各站点；测速会向 Cloudflare 测速端点（speed": "make requests so they can see the exit IP of the corresponding connection; domestic exit IPs are sent to this site’s API to check purity. Each IP can be hidden/shown independently with its own eye button (domestic direct IPs are hidden by default and reset on refresh); this only affects page display and copied content, not the check itself. Connectivity/unlock/regional latency checks connect directly from your browser to each site; the speed test sends data to the Cloudflare speed test endpoint (speed", "优先让代理接管 UDP：开启 TUN 模式或在客户端里打开 UDP 转发；不行就换支持 UDP 的节点协议。浏览器层面可装 WebRTC 限制扩展，或在设置里把 WebRTC 策略改成只用代理。改完点上方「重新检测」复查。": "Prefer letting the proxy handle UDP: enable TUN mode or turn on UDP forwarding in your client; if that does not work, switch to a node protocol that supports UDP. In the browser, you can install a WebRTC restriction extension, or change the WebRTC policy in settings to use the proxy only. After changing it, click ’Re-check’ above to verify.", "看公网候选和 HTTP 出口是否一致：一致说明 WebRTC 走的也是同一出口；不一致、且候选是你的真实宽带地址，就是泄漏。如果你本来就故意让 UDP 直连（比如分流规则放行），那是预期行为，不算意外泄漏。": "Check whether the public candidates match the HTTP exit: if they match, WebRTC is using the same exit; if they do not match and the candidate is your real broadband address, that is a leak. If you intentionally let UDP go direct (for example, split-routing rules allow it), that is expected behavior, not an accidental leak.", "整段封类只算半家，证据逐家列名；命中 1 家等级封顶「中性」起，2 家「轻微风险」起；住宅原生 IP 未经多源印证时匿名+黑名单合计封顶 10 且不硬抬等级（动态住宅段名单按段收录家宽不等于滥用）": "A whole-range blocklist counts as only half a source, with evidence listed source by source; hitting 1 source caps the grade at ’Neutral’ or worse, 2 sources at ’Slight Risk’ or worse; for residential native IPs not corroborated by multiple sources, anonymity + blocklist combined are capped at 10 and do not force the grade up (dynamic residential range lists include home broadband by range, which does not equal abuse)", "延迟是浏览器发起连接（含 TLS 握手）到收到响应的时间，跨域限制下只能判通断与粗略快慢；未连通也可能是插件拦截或站点拒绝跨域探测，不等于该服务在你网络下一定打不开。": "Latency is the time from the browser starting the connection (including the TLS handshake) to receiving a response; under cross-origin limits it can only tell reachable vs not and rough speed; unreachable may also mean an extension blocked it or the site refused cross-origin probing, and does not necessarily mean the service cannot open on your network.", "地区线索来自站点 Cloudflare trace 接口返回的 loc（对方看到的出口国家）；流媒体片库、账号地区与风控判定浏览器测不到，本站不承诺「解锁」。": "Regional clues come from the loc returned by the site’s Cloudflare trace endpoint (the exit country the other side sees); streaming catalogs, account region, and risk decisions cannot be measured by the browser, and this site does not promise ’unlocking’.", "主卡按服务器直连 IPv6 显示（与竞品一致），IPv4 回显走了另一条出口，网站按 IPv4 访问时会看到另一个出口，风控/地区判定可能不同。": "The main card shows the server-direct IPv6 (consistent with competitors); the IPv4 echo took another exit, so sites visited over IPv4 will see a different exit, and risk/region decisions may differ.", "本站没有全球探针网络，测不了「世界各地 Ping 你的 IP」。这里测的是你的浏览器连到各地区站点的延迟，反映你的出口到该地区的粗略距离。": "This site has no global probe network and cannot measure ’Ping your IP from around the world’. What is measured here is the latency from your browser to sites in each region, reflecting the rough distance from your exit to that region.", "国外回显 IP 与上次相同：可能分流规则把本站域名走了旧节点，或节点未切换生效。检查客户端分流规则（本站域名应走代理）后再点重新检测。": "The foreign echo IP is the same as last time: split-routing rules may be sending this site’s domain through the old node, or the node switch has not taken effect. Check your client’s split-routing rules (this site’s domain should go through the proxy), then click Re-check.", "真检测要让浏览器解析本站通配子域名下的随机主机名，再看是哪个 DNS 解析器来问——需要自有域名 + 通配解析记录，workers": "A real check requires the browser to resolve a random hostname under this site’s wildcard subdomain, then see which DNS resolver asks - that needs your own domain + a wildcard DNS record, workers", "风险百分比。风险 1% 就是纯净度 99，风险 25% 就是纯净度 75，两个数字是一回事的两种说法。数据不完整时两个数字都带": "risk percentage. A risk of 1% means purity 99, a risk of 25% means purity 75; the two numbers are two ways of saying the same thing. When data is incomplete, both numbers carry", "位置一行、测速一行，高度与 IPv6 出口行同档（卡片 padding 12/16、标题15px、正文14px）；": "location on one line, speed test on one line, height in the same tier as the IPv6 exit line (card padding 12/16, title 15px, body 14px);", "自动检测不带 ip 参数：服务端用 cf-connecting-ip（服务器直连，IPv6 连接自然优先），": "automatic detection carries no ip parameter: the server uses cf-connecting-ip (server-direct, IPv6 connections naturally take priority),", "免费 IP 纯净度检测：出口 IP 位置、风险百分比、住宅或机房、代理 VPN 标记与黑名单，打开自动测。": "Free IP purity check: exit IP location, risk percentage, residential or datacenter, proxy/VPN flags and blocklists, runs automatically when opened.", "主卡 IPv6 只来自服务器直连连接（cf-connecting-ip 为 IPv6 时优先显示）；": "Main-card IPv6 comes only from the server-direct connection (shown first when cf-connecting-ip is IPv6);", "面板头部防重叠：关闭按钮绝对定位右上角，标题/操作区预留右侧空间（WebRTC 重新检测不再被压）": "Panel header anti-overlap: close button absolutely positioned at top right, title/action area reserves space on the right (WebRTC re-check is no longer squeezed)", "检测超时（15 秒）：数据源响应太慢，请稍后点「检测我当前的出口 IP」或重新输入 IP 再试。": "Check timed out (15 seconds): the data source responded too slowly. Please click ’Check my current exit IP’ later or re-enter the IP and try again.", "注册国与定位国不一致；注册国缺失时组织域名国家与定位国不一致作广播推测；都缺失标未检测、不扣分": "registration country does not match location country; when registration country is missing, organization domain country not matching location country is used as a broadcast guess; when both are missing it is marked not checked, with no deduction", "点按钮在本地汇总画布/WebGL/屏幕/时区等特征并生成摘要哈希。指纹越独特越容易被跨站追踪。": "Click the button to summarize canvas/WebGL/screen/timezone and other features locally and generate a summary hash. The more unique the fingerprint, the easier it is to track you across sites.", "大徽标：原生/广播看 RDAP 注册国 vs 定位国，住宅/机房看数据源或启发式（推测必标注）": "Large badge: native/broadcast from RDAP registration country vs location country, residential/datacenter from data sources or heuristics (guesses must be labeled)", "纯净度条（参考比例 30/20/20/10/10/10）：标点落在纯净度值（100-风险），": "Purity bar (reference ratio 30/20/20/10/10/10): the marker lands on the purity value (100-risk),", "状态仅本次会话（刷新恢复默认）；国内/直连 IP 默认隐藏，外国/查询 IP 默认显示。": "State is for this session only (refresh restores defaults); domestic/direct IPs are hidden by default, foreign/queried IPs shown by default.", "旧缓存报告可能没有 provisional 字段；代理未查且低分时绝不显示「极度纯净」": "Old cached reports may not have the provisional field; when proxy is unchecked and the score is low, never show ’Extremely Pure’", "双卡对齐：等高 + 内部同网格（头/徽标/IP+圆环/归属/提示钉底），左右基线一致": "Two cards aligned: equal height + same internal grid (header/badge/IP+ring/ownership/hint pinned to bottom), left and right baselines consistent", "扩国内源（2026-12-18 沙箱实测响应头）：网易 CDN necaptcha": "Expanded domestic sources (2026-12-18 sandbox measured response headers): NetEase CDN necaptcha", "否则分流列表先渲染、domIpKnown 后设置，国内 IP 会全显（站长截图）。": "Otherwise the split list renders first and domIpKnown is set afterwards, so domestic IPs would show in full (site owner’s screenshot).", "旧版要等每条连接自己读到下一块才停，一条卡住就把总时间拖长、速度算低（实测 27": "The old version waited for each connection to read the next chunk before stopping; one stuck connection dragged out the total time and made speed calculate low (measured 27", "极度风险。置信度按来源数量与是否分歧分高 / 中 / 低；关键信号未检测时分数带": "Extreme Risk. Confidence is graded High / Medium / Low by number of sources and whether they disagree; when key signals are not checked, the score carries", "配置密钥后启用多源交叉投票；IPinfo Lite 数据 CC BY-SA 4": "Configure keys to enable multi-source cross-voting; IPinfo Lite data CC BY-SA 4", "回显 IPv6 只进次要行作分流对照，永不抢主卡（主卡恒为服务器直连 IP）。": "Echo IPv6 only goes in the secondary line as a split-routing comparison, never takes over the main card (main card is always the server-direct IP).", "连通性延迟探针：浏览器直连 no-cors，只能判通断与粗略延迟，判不了解锁": "Connectivity latency probe: browser connects directly with no-cors, can only tell reachable vs not and rough latency, cannot tell unlocking", "搜索弹窗：页面不再常驻大搜索框，顶栏按钮/Ctrl K/芯片/工具卡打开弹窗": "Search popup: the page no longer keeps a large search box; top-bar button/Ctrl K/chips/tool cards open the popup", "页面减长（站长：页面怎么又那么长了）：默认只留位置/测速/双卡/IPv6，": "Page shortening (site owner: why is the page so long again): by default keep only location/speed test/two cards/IPv6,", "瓦片坐标（Web Mercator）：只拼一张中心瓦片当背景，不加载地图库": "Tile coordinates (Web Mercator): stitch only one center tile as background, do not load a map library", "固定左右各 4 张横幅卡（约 300x90 比例，ping0 式堆叠），": "Fixed 4 banner cards on each side (about 300x90 ratio, ping0-style stacking),", "主卡不用缓存：加载/重新检测先清旧出口（防老显示香港），只显示检测中骨架": "Main card does not use cache: on load/re-check first clear the old exit (to prevent stale Hong Kong display), show only the checking skeleton", "多测取大（站长定：多测结果哪个数值大显示哪个）：单路、4 路各测一轮，": "Multiple tests take the larger (site owner’s rule: whichever measured value is larger is shown): single-stream and 4-stream each run one round,", "里走直连，比 zxinc/vore/sohu 更容易读到真实直连出口。": "goes direct inside, making it easier than zxinc/vore/sohu to read the real direct exit.", "来源/IP属性大徽标：一眼看清原生/广播、住宅/机房，不再埋在小标签里": "Source/IP attribute large badge: see native/broadcast, residential/datacenter at a glance, no longer buried in small tags", "服务状态：本站 /api/status 聚合官方 Statuspage": "Service status: this site’s /api/status aggregates official Statuspage", "所有收起按钮避开滚动条 + 亮色模式补全（默认亮色，可切深色并记住）": "All collapse buttons avoid the scrollbar + light mode completed (light by default, can switch to dark and remember it)", "广告行：窄屏也保持三列矮横幅，绝不堆成三张高卡；「广告」角标不压按钮": "Ad row: narrow screens also keep three-column short banners, never stack into three tall cards; the ’Ad’ badge does not cover buttons", "国内回显全部未能读取（分流规则/插件拦截/服务跨域限制，无法区分）": "All domestic echoes could not be read (split-routing rules/extension blocking/service cross-origin limits, cannot distinguish)", "纯净度检测 - IP查询 / IP风控 / 原生IP与住宅机房判定": "Purity Check - IP Lookup / IP Risk / Native IP and Residential vs Datacenter Determination", "测速失败：Cloudflare 端点无响应或超时，未检测到速度。": "Speed test failed: Cloudflare endpoint did not respond or timed out, no speed detected.", "国内 CDN 全部未连通，未检测到延迟（可能被分流/插件拦截）。": "All domestic CDNs unreachable, no latency detected (may be blocked by split routing/extensions).", "分数再放大 + 纯净度条进 IP 位置头牌底部（站长框选位置）": "Score enlarged further + purity bar moved into the bottom of the IP location headline card (position boxed by site owner)", "窄屏完全隐藏，中间 1000px 容器不动；栏高超屏时栏内滚动": "Completely hidden on narrow screens, middle 1000px container unchanged; when column height exceeds screen, scroll inside the column", "顶栏跟随不遮挡（站长选A）：整条毛玻璃渐变底+跳转预留顶栏高度": "Top bar follows without covering content (site owner chose A): whole bar frosted-glass gradient background + jump offset reserves top-bar height", "秒超时：上游慢/挂时不许无限「检测中」，超时给明确提示可重试": "second timeout: when upstream is slow/down, no infinite ’Checking’, timeout gives a clear prompt and allows retry", "这类内网地址，说明这层隐藏没生效，但它一般不能定位到你本人。": "this kind of internal address means this hiding layer did not take effect, but it generally cannot locate you personally.", "位置头牌刷新当前位置：强制回显重问当前出口，不用缓存旧位置": "Location headline refreshes current location: force echo to re-ask current exit, do not use cached old location", "分数圆环放大到红框大小（站长：分数太小了改成框选那么大）：": "Score ring enlarged to red-box size (site owner: score too small, make it as big as boxed):", "顶栏工具箱：点开 12 工具，点工具/点外/Esc 收起": "Top-bar toolbox: click to open 12 tools, click a tool/click outside/Esc to collapse", "自动检测的 IPv4 出口，IPv6 提升主卡后作次要行": "Automatic detection IPv4 exit, secondary line after IPv6 is promoted to main card", "主出口口径：fast 回的即服务器直连 IP/定位秒出，": "Main exit definition: what fast returns is the server-direct IP/location instantly,", "鸡汤扩库随机 + 节日问候优先（见上方 GREETING": "Chicken-soup library expanded with random picks + holiday greetings first (see GREETING above", "连通性延迟打开页面即真实测量，不等主检测、不放演示数字": "Connectivity latency is really measured as soon as the page opens, does not wait for main check, no demo numbers", "认出这台设备。以上信息只在你的浏览器里生成，没有上传。": "identify this device. The above information is generated only in your browser and is not uploaded.", "地区延迟：浏览器到各地区站点的连接延迟（非全球探针）": "Regional latency: connection latency from browser to sites in each region (not global probes)", "浏览器到各地区站点的连接延迟，不是全球探针 Ping": "Connection latency from browser to sites in each region, not global probe Ping", "请先输入要查询的 IPv4、IPv6 地址或域名。": "Please first enter the IPv4, IPv6 address or domain to look up.", "鸡汤句同行跟在问候语后面（站长确认），不再单独成块": "Chicken-soup line follows the greeting on the same line (confirmed by site owner), no longer a separate block", "硬截止：到点就掐断全部连接并按截止时刻的字节数算。": "Hard cutoff: at the deadline, cut all connections and calculate from bytes at cutoff time.", "服务器直连 IP（Cloudflare 连接数据）": "Server-direct IP (Cloudflare connection data)", "无 CORS 且不支持回调，浏览器读不到，未采用。": "No CORS and no callback support, browser cannot read it, not adopted.", "访问 · 网络连通性 · 网站分流 · 服务状态": "Access · Network Connectivity · Site Split Routing · Service Status", "数字是真实字节/真实时间算出来的，不乘任何系数。": "Numbers are calculated from real bytes/real time, with no multiplier applied.", "候选收集 + 与 HTTP 出口对比，本地进行": "Candidate collection + comparison with HTTP exit, done locally", "下载/上传请切 Cloudflare 端点测。": "For download/upload please switch to the Cloudflare endpoint to test.", "先登记国内 IP 再渲染回显/分流，默认打码": "Register domestic IP first, then render echo/split routing, masked by default", "双卡高度砍半（站长：缩小一半，看到第二图红框": "Two-card height halved (site owner: shrink by half, see second image red box", "当前分段标签高亮；头牌与详情共用同一套画法": "Current segment label highlighted; headline and details share the same drawing method", "浏览器指纹：本地汇总 + 简单哈希，不上传": "Browser fingerprint: local summary + simple hash, not uploaded", "连通与地区线索，不等于解锁、不保证账号可用": "Connectivity and regional clues do not equal unlocking and do not guarantee account availability", "与上方检测 IP 不同，可能走了另一条出口": "Different from the checked IP above, may have taken another exit", "为什么代理模式和 TUN 模式结果不同？": "Why do proxy mode and TUN mode give different results?", "今天向了不起的她致敬，也别忘了犒劳自己。": "Today salute the remarkable her, and do not forget to treat yourself too.", "未读到国外出口（回显被拦截，无法区分）": "Foreign exit not read (echo blocked, cannot distinguish)", "场景适用（推测，不承诺注册成功/解锁）": "Scenario fit (guess, no promise of registration success/unlocking)", "上传测速中（第 2 轮 4 路并行）…": "Upload speed testing (round 2, 4 streams in parallel)...", "的结果。圆环弧长就是纯净度，环下等级：": "result. The ring arc length is the purity, grade below the ring:", "顶栏圆角随高度收敛，窄屏不再变大椭圆。": "Top-bar corner radius converges with height, narrow screens no longer become a large ellipse.", "妇女节快乐，愿每一位女性都被温柔以待。": "Happy Women’s Day, may every woman be treated gently.", "元旦春节双节同庆，愿你新年双倍好运。": "New Year and Spring Festival together, may you have double luck in the new year.", "正在向回显服务询问浏览器看到的出口…": "Asking the echo service for the exit the browser sees...", "纯净度圆环仪表盘（原创 SVG，弧长": "Purity ring gauge (original SVG, arc length", "小年到，愿你灶台有烟火、心里有温暖。": "Little New Year is here, may your stove have warmth and your heart have warmth.", "龙抬头，好运抬头，愿你一年顺顺当当。": "Dragon Raises Its Head, luck raises its head, may your year go smoothly.", "主出口本身是国内 IP 时也默认隐藏": "Also hidden by default when the main exit itself is a domestic IP", "未落在常见限制地区（不保证账号可用）": "Not in a common restricted region (account availability not guaranteed)", "个与 HTTP 出口不同的公网候选（": " public candidates different from the HTTP exit (", "同一浏览器环境，越独特越易被跨站追踪": "Same browser environment, the more unique the easier to track across sites", "夜色再深，也别忘了给自己留一盏灯。": "However deep the night, do not forget to leave a lamp for yourself.", "浏览器不支持一键复制，请手动复制。": "Browser does not support one-click copy, please copy manually.", "新年第一天，愿好运从今天开始排队。": "First day of the new year, may good luck start queuing up from today.", "今天已经很努力了，剩下的交给明天。": "You have worked hard enough today, leave the rest to tomorrow.", "夜里想不通的事，睡醒往往就有答案。": "Things you cannot figure out at night often have answers after sleep.", "扣分/黑名单/未检测面板结果摘要头": "Deductions/blocklist/not-checked panel result summary header", "端午安康，愿你粽子香甜、平安顺遂。": "Peaceful Dragon Boat Festival, may your zongzi be sweet and everything go smoothly.", "中元节，慎终追远，愿家人平安健康。": "Ghost Festival, honor ancestors, may your family be safe and healthy.", "清明时节，慎终追远，也珍惜眼前人。": "Qingming season, honor ancestors and cherish the people before you.", "父亲节快乐，记得跟爸爸说声辛苦了。": "Happy Father’s Day, remember to thank Dad for his hard work.", "把今天收个好尾，明天再轻装出发。": "Wrap up today well, set out light tomorrow.", "与 IPv6 回显服务（api6": "with the IPv6 echo service (api6", "春风送暖，愿逝者安息、生者安康。": "Spring breeze brings warmth, may the departed rest and the living be well.", "国庆快乐，愿山河锦绣、日子安稳。": "Happy National Day, may the land be splendid and days be steady.", "正在自动检测你当前的出口 IP…": "Automatically checking your current exit IP...", "中午给自己充个电，下午继续发光。": "Recharge yourself at noon, keep shining in the afternoon.", "过了腊八就是年，年味越来越浓了。": "After Laba comes the New Year, the festive mood grows stronger.", "今天宜说喜欢，也宜对自己好一点。": "Today is good for saying you like someone, and for being kinder to yourself.", "除夕快乐，愿你团团圆圆守岁迎新。": "Happy New Year’s Eve, may you reunite and welcome the new year together.", "把上午的疲惫放下，下午重新出发。": "Put down the morning’s tiredness and start fresh in the afternoon.", "心怀敬意，珍惜当下，愿一切安好。": "With respect in your heart, cherish the present, may all be well.", "完成上方 IP 检测后自动比对。": "Automatically compares after the IP check above completes.", "今晚星河滚烫，愿你遇见对的人。": "Tonight the stars are hot, may you meet the right person.", "今晚一起倒数，迎接全新的开始。": "Count down together tonight and welcome a brand-new start.", "慢工也能出细活，别跟自己较劲。": "Slow work can still produce fine results, do not fight yourself.", "大年初一拜大年，祝你万事顺遂。": "Happy Lunar New Year’s Day, wishing you success in everything.", "浏览器直连延迟，连通不等于解锁": "Browser direct latency, connectivity does not equal unlocking", "今天可以幼稚一点，快乐最重要。": "Today you can be a little childish, happiness matters most.", "检测中…正在确认服务器直连出口": "Checking... confirming server-direct exit", "今天不管顺不顺，都已经翻篇了。": "Whether today went smoothly or not, it is already turned over.", "困了就站起来走走，灵感在路上。": "If sleepy, stand up and walk around; inspiration is on the way.", "今夜辞旧迎新，愿明年事事顺心。": "Tonight bid farewell to the old and welcome the new, may next year go smoothly in everything.", "级；暂定时圆环虚线弱化、数字带": "grade; when provisional, ring is dashed and weakened, number carries", "下午茶的时间，留给自己五分钟。": "Afternoon tea time, keep five minutes for yourself.", "星星不赶路，你也不必熬夜赶路。": "Stars do not rush on their road, and you do not need to stay up rushing either.", "重阳节快乐，愿长辈健康长寿。": "Happy Double Ninth Festival, may elders be healthy and long-lived.", "向国内回显服务询问直连出口…": "Asking domestic echo services for the direct exit...", "无法比对（IP 时区未检测）": "Cannot compare (IP timezone not checked)", "降级（代理/VPN 未检测）": "Downgraded (proxy/VPN not checked)", "不给糖就捣蛋，祝你玩得开心。": "Trick or treat, have fun.", "结果下方黄金位 · 合作联系": "Golden spot below results · Partnership contact", "源间分歧，多数决，判广播推测": "Sources disagree, majority decides, judged as broadcast guess", "一顿热饭，就是最实在的治愈。": "A hot meal is the most real healing.", "国内 CDN 延迟测速中…": "Domestic CDN latency testing...", "定位 · 12 源核对中…": "Location · checking 12 sources...", "网络请求失败，请稍后再试。": "Network request failed, please try again later.", "心怀感恩，日子会越过越暖。": "With gratitude in your heart, days will grow warmer.", "能真测的真测，测不了的明说": "Really measure what can be measured, clearly say what cannot", "撤下方工具箱区；修复其多余": "Remove toolbox section below; fix its extra", "铃儿响叮当，祝你节日愉快。": "Jingle bells, happy holidays to you.", "千里共婵娟，祝你团圆美满。": "May we share the moon across distance, wishing you reunion and completeness.", "测速完成（多测取大）：下载": "Speed test complete (multiple tests, larger taken): download", "登高望远，愿你步步高升。": "Climb high and look far, may you rise step by step.", "候选地址是否暴露真实出口": "Whether candidate addresses expose the real exit", "美国 · Example": "United States · Example", "从国内测试 · 直连出口": "Test from China · Direct exit", "太阳正好，心情也晒一晒。": "The sun is just right, let your mood sunbathe too.", "单独隐藏/显示这个 IP": "Hide/show this IP individually", "本地计算，不上传、不保存": "Calculated locally, not uploaded, not saved", "原生卡片位 · 不弹窗": "Native card slot · no popup", "本站查不到的，先说清：": "What this site cannot check, said clearly first:", "与 HTTP 出口不同": "Different from HTTP exit", "其他解析地址（点查）：": "Other resolved addresses (click to check):", "已读到 IPv6 出口": "IPv6 exit read", "与 HTTP 出口相同": "Same as HTTP exit", "全球边缘（下载+上传）": "Global edge (download+upload)", "已读到 IPv4 出口": "IPv4 exit read", "检测我当前的出口 IP": "Check my current exit IP", "可点「重新检测」再试。": "You can click ’Re-check’ to try again.", "说明分流在正常工作。": "Indicates split routing is working normally.", "暂定 · 数据不完整": "Provisional · incomplete data", "汇总评分中，快好了…": "Summarizing score, almost done...", "逐家回显明细（点开）": "Per-source echo details (click to expand)", "检测 ChatGPT": "Check ChatGPT", "或被插件/分流拦截）": "or blocked by extension/split routing)", "或被分流/插件拦截）": "or blocked by split routing/extension)", "正在连接数据源，查询": "Connecting to data source, looking up", "查询超时，请稍后重试": "Lookup timed out, please retry later", "首页测速卡（耗流量）": "Homepage speed test card (uses data)", "出口评分请求失败：": "Exit score request failed:", "检测 Claude": "Check Claude", "查询超时或网络失败": "Lookup timed out or network failed", "与上方 IP 一致": "Same as IP above", "把 92vw 菜单": "Put the 92vw menu", "正在读取地区线索…": "Reading regional clues...", "国家代码兜底（v0": "Country code fallback (v0", "接口返回 HTTP": "API returned HTTP", "内网（host）": "Internal network (host)", "头 + ACAO": "header + ACAO", "公网（STUN）": "Public network (STUN)", "常用工具一站直达": "Common tools, one stop direct", "国内候选默认打码": "Domestic candidates masked by default", "澳洲 · ABC": "Australia · ABC", "暂定，数据不完整": "Provisional, incomplete data", "风险百分比 --": "Risk percentage --", "有分歧，多数决）": "disagreement, majority decides)", "不列颠哥伦比亚省": "British Columbia", "住宅与机房区别": "Residential vs datacenter difference", "隐藏的本地地址": "Hidden local address", "科技共享导航站": "KJGX Tech Navigation", "未检出扣分项。": "No deduction items found.", "按钮明示亮色）": "button explicitly light)", "出口 IPv6": "Exit IPv6", "当前出口 IP": "Current exit IP", "纯净 · 25": "Pure · 25", "中性 · 40": "Neutral · 40", "网易音乐 p1": "NetEase Music p1", "状态拉取超时": "Status fetch timed out", "切换亮色模式": "Switch to light mode", "已停止测速。": "Speed test stopped.", "工具箱（v0": "Toolbox (v0", "数据不足封顶": "Capped due to insufficient data", "运营商未检测": "Carrier not checked", "没有候选地址": "No candidate addresses", "纯净度未检测": "Purity not checked", "网站分流出口": "Site split-routing exit", "公开注册数据": "Public registration data", "家定位源一致": " location sources agree", "上传测速中（": "Upload speed testing (", "黑名单未命中": "Blocklist: no hit", "级 · 90": "grade · 90", "公网（中继）": "Public network (relay)", "级 · 65": "grade · 65", "查不到就明说": "Say clearly if not found", "回显来源：": "Echo source:", "正在检测…": "Checking...", "评分失败：": "Scoring failed:", "广告与合作": "Ads and partnerships", "广播 IP": "Broadcast IP", "定位来源：": "Location source:", "未检测项：": "Not checked:", "广告位招租": "Ad space available", "网络连通性": "Network connectivity", "黑名单命中": "Blocklist hit", "风险百分比": "Risk percentage", "数字 15": "Number 15", "收起查询框": "Collapse lookup box", "非 Tor": "Non-Tor", "纯净度检测": "Purity check", "约翰内斯堡": "Johannesburg", "仅延迟模式": "Latency-only mode", "代理出口": "Proxy exit", "墨西哥城": "Mexico City", "部分中断": "Partial outage", "曼彻斯特": "Manchester", "魁北克省": "Quebec", "密歇根州": "Michigan", "机房IP": "Datacenter IP", "开始测速": "Start speed test", "通义千问": "Tongyi Qianwen", "安大略省": "Ontario", "解锁检测": "Unlock check", "蒙特利尔": "Montreal", "新泽西州": "New Jersey", "关于本站": "About this site", "公网候选": "Public candidates", "更多检测": "More checks", "查询对象": "Lookup target", "指纹摘要": "Fingerprint summary", "科技共享": "KJGX Tech", "扣分明细": "Deduction details", "极度纯净": "Extremely Pure", "赫尔辛基": "Helsinki", "轻微故障": "Minor outage", "未能读取": "Could not read", "隐私政策": "Privacy Policy", "检测中…": "Checking...", "未知错误": "Unknown error", "乌得勒支": "Utrecht", "评分失败": "Scoring failed", "测速端点": "Speed test endpoint", "法兰克福": "Frankfurt", "亚特兰大": "Atlanta", "特拉维夫": "Tel Aviv", "博洛尼亚": "Bologna", "网段范围": "IP range", "原生IP": "Native IP", "网络概览": "Network overview", "中国大陆": "Mainland China", "信息查询": "Information lookup", "移动IP": "Mobile IP", "巴塞罗那": "Barcelona", "华盛顿": "Washington", "未命中": "No hit", "已等待": "Waited", "低风险": "Low risk", "的朋友": " friend", "芝加哥": "Chicago", "达拉斯": "Dallas", "温哥华": "Vancouver", "早上好": "Good morning", "圣何塞": "San Jose", "伦巴第": "Lombardy", "苏黎世": "Zurich", "多数决": "Majority decision", "晚上好": "Good evening", "下午好": "Good afternoon", "非代理": "Non-proxy", "启发式": "Heuristic", "英格兰": "England", "新德里": "New Delhi", "波士顿": "Boston", "巴勒莫": "Palermo", "名古屋": "Nagoya", "网络：": "Network:", "服务器": "Server", "风险分": "Risk score", "苏格兰": "Scotland", "维护中": "Under maintenance", "俄罗斯": "Russia", "威尔士": "Wales", "渲染器": "Renderer", "连通性": "Connectivity", "奥斯汀": "Austin", "奥克兰": "Auckland", "上午好": "Good morning", "协议": "Protocol", "厦门": "Xiamen", "珀斯": "Perth", "类型": "Type", "国内": "Domestic", "未知": "Unknown", "项目": "Project", "金奈": "Chennai", "线程": "Threads", "发现": "Found", "伊朗": "Iran", "属性": "Attributes", "住宅": "Residential", "淘宝": "Taobao", "新界": "New Territories", "九龙": "Kowloon", "隐藏": "Hide", "台中": "Taichung", "神户": "Kobe", "说明": "Notes", "秒）": "s)", "福冈": "Fukuoka", "广东": "Guangdong", "单路": "Single stream", "河南": "Henan", "湖南": "Hunan", "南京": "Nanjing", "朝鲜": "North Korea", "来源": "Source", "台北": "Taipei", "合肥": "Hefei", "青岛": "Qingdao", "风控": "Risk control", "重庆": "Chongqing", "一致": "Match", "首尔": "Seoul", "杭州": "Hangzhou", "深色": "Dark", "代理": "Proxy", "雅典": "Athens", "台湾": "Taiwan", "抖动": "Jitter", "显示": "Show", "德里": "Delhi", "澳门": "Macau", "收起": "Collapse", "浙江": "Zhejiang", "无": "None", "项": " items", "家": " sources", "定位数据源查询失败，归属地/ASN 为 Cloudflare 连接数据（仅查本人 IP 时可用）": "Location data source query failed, location/ASN is from Cloudflare connection data (only available when checking your own IP)", "这是本地/内网/保留地址，没有公网纯净度可测。本地预览时请在上方输入一个公网 IP（如 8": "This is a local/private/reserved address, with no public IP purity to measure. For local preview, enter a public IP above (e.g. 8", "住宅原生 IP 仅单源标记，疑似共享/住宅代理（单源），匿名扣分封顶 15，待第二源印证": "Residential native IP flagged by only a single source, suspected shared/residential proxy (single source), anonymity deduction capped at 15, awaiting confirmation from a second source", "试查；部署到 Cloudflare 后打开页面会自动检测你的出口 IP。": "try a check; after deploying to Cloudflare, opening the page will automatically check your exit IP.", "家；动态住宅段名单按段收录家宽不等于滥用），匿名+黑名单合计封顶 10": " lists; dynamic residential-range lists are collected by range (residential broadband does not equal abuse), anonymity + blocklist combined capped at 10", "免费档 1000/天，计数各节点内存近似，自限保守留 300 余量": "Free tier 1000/day, counted approximately in each node’s memory, self-limited conservatively with 300 headroom", "风险百分比为本站口径，不是封号概率，与其他检测站分数不可直接比较。": "The risk percentage is this site’s own metric, not a ban probability, and cannot be directly compared with scores from other checking sites.", "家未经多源印证，不触发等级封顶硬抬，匿名+黑名单合计封顶 10": " lists not confirmed by multiple sources, does not trigger a hard grade-cap raise, anonymity + blocklist combined capped at 10", "数据源未标记代理且未命中机房特征，只能推测住宅（非权威判定）": "The data source did not flag a proxy and no datacenter traits matched, so residential can only be inferred (not an authoritative verdict)", "住宅代理识别、人工标注、蜜罐历史、共享人数（免费数据查不到）": "Residential proxy identification, manual labeling, honeypot history, number of sharers (not available in free data)", "图片/Logo URL 必须是 https 开头的完整网址": "Image/Logo URL must be a complete URL starting with https", "共享人数需蜜罐/历史行为数据，免费数据源没有，本站不估算": "The number of sharers requires honeypot/historical behavior data, which free data sources do not have, so this site does not estimate it", "降级结果只短缓存：额度恢复/补上密钥后很快能查到满血结果": "Degraded results are only cached briefly: once quota recovers/a key is added, full results can be obtained again soon", "代理/VPN/Tor 来源分歧，已按权重投票并降低置信度": "Proxy/VPN/Tor sources disagree, voted by weight and confidence lowered", "缓存键只跟报告结构走，发版不清缓存；结构大改才升 r2": "Cache key only follows the report structure, releases do not clear the cache; only major structural changes bump to r2", "推测，非权威判定；同一运营商也可能含政企或移动用户）": "inferred, not an authoritative verdict; the same carrier may also include government/enterprise or mobile users)", "链接格式不对（可留空做招租占位，或填 example": "Link format is wrong (may be left empty as an ad-space placeholder, or enter example", "黑名单（公开 DNSBL 多不支持 IPv6 反查）": "Blocklist (most public DNSBLs do not support IPv6 reverse lookup)", "代理/VPN/Tor（未配置 PROXYCHECK": "Proxy/VPN/Tor (PROXYCHECK not configured", "需蜜罐/历史行为数据，免费数据源没有，本站不估算": "requires honeypot/historical behavior data, which free data sources do not have, so this site does not estimate it", "归属地为运营商/网段名推测（定位数据源查询失败）": "Location inferred from carrier/range name (location data source query failed)", "代理/VPN/Tor（数据源查询失败或额度问题）": "Proxy/VPN/Tor (data source query failed or quota issue)", "该域名没有 A/AAAA 解析记录，无法检测": "This domain has no A/AAAA DNS records, cannot check", "家，每家 +15、整段封类半家，上限 +30": " lists, +15 per list, whole-range block counts as half a list, max +30", "原生 IP，片库地区较一致（连通不等于解锁）": "Native IP, streaming library region is fairly consistent (connectivity does not equal unlocking)", "请输入正确的 IPv4 或 IPv6 地址": "Please enter a valid IPv4 or IPv6 address", "域名不存在（NXDOMAIN），请检查拼写": "Domain does not exist (NXDOMAIN), please check the spelling", "住宅/机房类型（无明确数据，不冒充住宅）": "Residential/datacenter type (no clear data, not passed off as residential)", "多半封机房/Worker 出口，429": "Mostly blocks datacenter/Worker exits, 429", "限流，error AbortError": "rate limited, error AbortError", "总开关关：不补位、不显示，后台照常编辑": "Master switch off: no backfill, not displayed, backend editing works as usual", "住宅/机房类型未知且代理/VPN 未查": "Residential/datacenter type unknown and proxy/VPN not checked", "定位为网段名推测时广播判定同样标推测": "When location is inferred from range name, the broadcast verdict is likewise marked as inferred", "拉取失败 1 小时后再试，不每查必拉": "If fetching fails, retry after 1 hour, do not fetch on every check", "住宅原生 IP 未经多源印证（匿名源": "Residential native IP not confirmed by multiple sources (anonymity source", "代理 / VPN / Tor（逐源）": "Proxy / VPN / Tor (per source)", "格式错时保留原文回填后台，方便站长改": "On format error, keep the original text backfilled in the backend so the site owner can fix it", "定位/ASN（定位数据源查询失败）": "Location/ASN (location data source query failed)", "端口（IPv6 有多个冒号，不动）": "port (IPv6 has multiple colons, leave untouched)", "无匿名标记，地区支持仍以各服务为准": "No anonymity flag, regional support is still subject to each service", "家黑名单，等级封顶为「轻微风险」起": " blocklists, grade capped at ’Slight risk’ at best", "匿名出口可能触发 AI 服务验证": "Anonymous exit may trigger AI service verification", "数据不足封顶（纯净度最高 85）": "Capped due to insufficient data (purity max 85)", "命中黑名单，等级封顶为「中性」起": "Hit a blocklist, grade capped at ’Neutral’ at best", "类型未知暂定时数据状态不得写完整": "When type is unknown/provisional, data status must not be written as complete", "里存坏了就回退默认，不让首页挂掉": "If stored data is corrupted, fall back to defaults so the homepage does not break", "数据不足封顶：关键信号未检测（": "Capped due to insufficient data: key signals not checked (", "暂定，未检出（关键信号未检测）": "Provisional, not detected (key signals not checked)", "招租占位，裸域名补 https": "Ad-space placeholder, bare domain gets https prepended", "定位未检测（原生/广播判不了）": "Location not checked (native/broadcast cannot be determined)", "广播 IP，片库地区可能对不上": "Broadcast IP, streaming library region may not match", "域名解析服务无响应，请稍后再试": "Domain resolution service not responding, please try again later", "不一致，广播推测（非权威判定）": "inconsistent, broadcast inferred (not an authoritative verdict)", "超时，ok 但 hasData": "timeout, ok but hasData", "运营商 ASN 注册国推测（": "Inferred from carrier ASN registration country (", "纯净度最高 85，不冒充满分": "Purity max 85, not passed off as a full score", "搜索图标用真实 PNG 地址": "Search icon uses a real PNG URL", "公共解析器查询被拒，无法检测": "Public resolver query refused, cannot check", "代理/VPN/Tor 未检测": "Proxy/VPN/Tor not checked", "该名单不支持 IPv6 反查": "This list does not support IPv6 reverse lookup", "日，与上游额度日口径接近即可": "day, close enough to the upstream quota day definition", "机房 IP 注册更易触发验证": "Registering with a datacenter IP is more likely to trigger verification", "不一致（RDAP 注册数据）": "inconsistent (RDAP registration data)", "基准/ORCHID 等特殊段": "benchmark/ORCHID and other special ranges", "威胁情报引用数，只展示不评分": "Threat intel citation count, display only, not scored", "多半是数据源没给坐标的占位": "Mostly a placeholder where the data source gave no coordinates", "定位与住宅/机房类型双缺失": "Both location and residential/datacenter type missing", "疑似共享/住宅代理（单源）": "Suspected shared/residential proxy (single source)", "疑似机房/托管（启发式）": "Suspected datacenter/hosting (heuristic)", "住宅/移动更接近真实用户": "Residential/mobile is closer to a real user", "解析结果短缓存 5 分钟": "Resolution result cached briefly for 5 minutes", "属性（住宅/机房/移动）": "Attribute (residential/datacenter/mobile)", "已按权重投票并降低置信度": "Voted by weight and confidence lowered", "出口多被 AI 服务拦截": "Exit is often blocked by AI services", "广播推测（非权威判定）": "Broadcast inferred (not an authoritative verdict)", "边缘缓存异常不阻断检测": "Edge cache errors do not block the check", "住宅宽带（数据源判定）": "Residential broadband (data source verdict)", "只认全球单播 2000": "Only global unicast 2000 recognized", "单一来源标记，半价计分": "Flagged by a single source, scored at half weight", "移动网络（数据源判定）": "Mobile network (data source verdict)", "代理/VPN/Tor（": "Proxy/VPN/Tor (", "运营商 ASN 注册国": "Carrier ASN registration country", "全部（本地/保留地址）": "All (local/reserved addresses)", "移动网络（运营商推测）": "Mobile network (carrier inference)", "数据源判定为机房/托管": "Data source judged it datacenter/hosting", "住宅宽带（运营商推测）": "Residential broadband (carrier inference)", "注册国与定位国不一致": "Registration country differs from location country", "已多数决并判广播推测": "Decided by majority and judged broadcast (inferred)", "解析失败走下面手工剥": "If parsing fails, manually strip below", "公开 DNS 黑名单": "Public DNS blocklist", "公开扫描/路由（v0": "Public scanning/routing (v0", "定位源亦分歧（多数决": "Location sources also disagree (majority decision", "来源有分歧按权重判定": "Sources disagree, judged by weight", "无数据源投票，未检测": "No data source votes, not checked", "原生/广播来源分歧（": "Native/broadcast sources disagree (", "运营商/PTR启发式": "Carrier/PTR heuristic", "返回了但无可用字段": "Returned but no usable fields", "住宅/机房类型未知": "Residential/datacenter type unknown", "网络类型来源分歧（": "Network type sources disagree (", "运营商/网段名推测": "Carrier/range name inference", "折算，单来源半价）": "converted, single source at half weight)", "未检测（数据暂定）": "Not checked (data provisional)", "注册/定位数据不足": "Insufficient registration/location data", "推测，非权威判定）": "inferred, not an authoritative verdict)", "注册记录无国家字段": "No country field in registration record", "来源（原生/广播）": "Source (native/broadcast)", "住宅原生黑名单命中": "Residential native blocklist hit", "单一风险来源半价": "Single risk source at half weight", "定位源国家分歧（": "Location source countries disagree (", "运营商/ASN：": "Carrier/ASN: ", "注册数据查询失败": "Registration data query failed", "个来源判定机房）": " sources judged it datacenter)", "疑似住宅（推测）": "Suspected residential (inferred)", "原生/广播未检测": "Native/broadcast not checked", "匿名出口/风险分": "Anonymous exit/risk score", "多源投票判广播（": "Multi-source vote judged broadcast (", "互相印证，扣满分": "mutually corroborating, full deduction", "异常退回内存计数": "On error, fall back to in-memory counting", "个、黑名单加权": ", blocklist weighted", "不适合（推测）": "Not suitable (inferred)", "异常继续拉远程": "On error, keep fetching remotely", "域名格式不正确": "Domain format is incorrect", "等非 http": "etc. non-http", "下方归一化：空": "Normalization below: empty", "较适合（推测）": "Fairly suitable (inferred)", "须是带点的域名": "Must be a domain with a dot", "机房/托管网络": "Datacenter/hosting network", "广告 / 推广": "Ads / Promotion", "等级封顶调整": "Grade cap adjustment", "已按权重投票": "Voted by weight", "住宅宽带特征": "Residential broadband traits", "定位国家缺失": "Location country missing", "标题不能为空": "Title cannot be empty", "广告位预留/": "Ad space reserved/", "网段名推测（": "Range name inference (", "原生/广播（": "Native/broadcast (", "移动网络特征": "Mobile network traits", "匿名出口标记": "Anonymous exit flag", "一般（推测）": "Fair (inferred)", "异常回退默认": "On error, fall back to defaults", "降级未检测）": "degraded, not checked)", "风险分构成": "Risk score breakdown", "机房/托管": "Datacenter/hosting", "右侧广告位": "Right ad slot", "多源投票（": "Multi-source vote (", "示例链接/": "Example link/", "顶部广告位": "Top ad slot", "底部广告位": "Bottom ad slot", "代理投票：": "Proxy vote: ", "共享用户数": "Number of shared users", "名单未命中": "Not on list", "左侧广告位": "Left ad slot", "无数据源": "No data source", "稍高风险": "Slightly higher risk", "了解合作": "Learn about partnering", "中国移动": "China Mobile", "中国广电": "China Broadnet", "协议拒绝": "Protocol refused", "开放端口": "Open ports", "出口节点": "Exit node", "云服务器": "Cloud server", "轻微风险": "Slight risk", "中国电信": "China Telecom", "反向域名": "Reverse domain", "中国联通": "China Unicom", "机房特征": "Datacenter traits", "共享人数": "Number of sharers", "类型判定": "Type verdict", "注册网段": "Registered range", "连接类型": "Connection type", "极度风险": "Extreme risk", "名单命中": "List hit", "注册账号": "Register an account", "自有推广": "Own promotion", "组织域名": "Organization domain", "名称推测": "Name inference", "连接数据": "Connection data", "扣分项": "Deduction item", "无标签": "No label", "流媒体": "Streaming", "折算）": "converted)", "推测）": "inferred)", "命中：": "Hit: ", "未公告": "Not announced", "未检出": "Not detected", "文档段": "Documentation range", "投票：": "Vote: ", "去看看": "Take a look", "江西": "Jiangxi", "河北": "Hebei", "广播": "Broadcast", "新疆": "Xinjiang", "市/": "City/", "服务": "Service", "加权": "Weighted", "广告": "Ad", "原生": "Native", "贵州": "Guizhou", "山西": "Shanxi", "前缀": "Prefix", "中性": "Neutral", "托管": "Hosting", "广西": "Guangxi", "同国": "Same country", "忽略": "Ignored", "异国": "Different country", "脉冲": "Pulse", "投票": "Vote", "宽带": "Broadband", "标签": "Label", "端口": "Port", "海南": "Hainan", "云南": "Yunnan", "名单": "List", "判定": "Verdict", "证据": "Evidence", "否": "No", "中": "Medium", "省": "Province", "高": "High", "是": "Yes", "等": "etc.", "域名解析失败：": "Domain resolution failed: ", "查询太频繁，请稍后再试": "Too many queries, please try again later", "今日免费查询额度已用完，明天恢复": "Today’s free query quota is used up; it resets tomorrow"};
const EN_DICT_ENTRIES = Object.entries(EN_DICT).sort((a, b) => b[0].length - a[0].length);
export function translateEnText(text) {
  let out = String(text);
  for (const [zh, en] of EN_DICT_ENTRIES) { if (out.includes(zh)) out = out.split(zh).join(en); }
  return out;
}
export function hreflangHtml(base, zhPath, enPath) {
  return '<link rel="alternate" hreflang="zh-CN" href="' + escHtml(base + zhPath) + '">' +
    '<link rel="alternate" hreflang="en" href="' + escHtml(base + enPath) + '">' +
    '<link rel="alternate" hreflang="x-default" href="' + escHtml(base + zhPath) + '">';
}
function localizePage(html, canonicalUrl, lang) {
  const base = String(canonicalUrl || "").replace(/\/(en\/)?$/, "");
  const en = lang === "en";
  let out = html;
  if (en) {
    out = translateEnText(out);
    out = out.replace('<html lang="zh-CN"', '<html lang="en"');
    out = out.replace(/<title>[^<]*<\/title>/, "<title>IP Purity Check \u2013 IP Quality, Proxy &amp; VPN Detection | IPGo</title>");
    out = out.replace(/<meta name="description" content="[^"]*">/,
      '<meta name="description" content="Free IP purity check: instantly test your exit IP or look up any IPv4/IPv6 for risk percentage, location, ASN, residential or datacenter, native or broadcast, proxy/VPN flags and blacklists. Scoring rules and data sources are fully public.">');
    out = out.replace(/<meta property="og:title" content="[^"]*">/,
      '<meta property="og:title" content="IP Purity Check \u2013 IP Quality, Proxy &amp; VPN Detection | IPGo">');
    out = out.replace(/<meta property="og:description" content="[^"]*">/,
      '<meta property="og:description" content="Free IP purity check: exit IP location, risk percentage, residential or datacenter, proxy/VPN flags and blacklists. Tests automatically on open.">');
    out = out.split('Intl.DisplayNames(["zh-CN"]').join('Intl.DisplayNames(["en"]');
    out = out.split('href="/guide/').join('href="/en/guide/');
    out = out.split('"/api/check?').join('"/api/check?lang=en&');
    out = out.split('"/api/check"').join('"/api/check?lang=en"');
  }
  if (base) {
    out = out.replace(/(<link rel="canonical"[^>]*>)/, "$1\n" + hreflangHtml(base, "/", "/en/"));
  }
  const langBtn = en
    ? '<a class="theme-btn" href="/" style="text-decoration:none" aria-label="Switch to Chinese">\u4e2d\u6587</a>'
    : '<a class="theme-btn" href="/en/" style="text-decoration:none" aria-label="Switch to English">EN</a>';
  out = out.replace('<button class="theme-btn" id="themeBtn"', langBtn + '<button class="theme-btn" id="themeBtn"', 1);
  return out;
}
export function renderPage(promoConfig, canonicalUrl, env, lang) {
  // v0.7/v0.7.3：统一走校验/迁移并补回上下默认招租；总开关关时首页不渲染任何推广，两侧空组不渲染
  const promo = validatePromoConfig(promoConfig || PROMO_CONFIG).config;
  const promoOn = promo.enabled !== false;
  const topCards = promoOn ? promo.top.filter((c) => c.enabled !== false) : [];
  const topCols = topCards.length <= 5 ? Math.max(topCards.length, 1) : 4;
  const promoTopHtml = topCards.length
    ? '<div class="promo-row" style="--promo-cols:' + topCols + '">' +
      topCards.map((cfg, i) => promoTopCard(cfg, i)).join("") + "</div>"
    : "";
  const promoLeftHtml = promoOn ? promoSideRail(promo, "left") : "";
  const promoRightHtml = promoOn ? promoSideRail(promo, "right") : "";
  const promoBottomHtml = promoOn
    ? promo.bottom.filter((c) => c.enabled !== false)
        .map((cfg, i) => promoCard("bottom" + (i + 1), cfg)).join("")
    : "";
  const html = `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>IP纯净度检测 - IP查询 / IP风控 / 原生IP与住宅机房判定</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="apple-touch-icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/favicon.svg">
<meta name="theme-color" content="#0b5fa5">
${adsenseHeadHtml(env)}
<meta name="description" content="免费 IP 纯净度检测：打开自动测当前出口 IP，也可输入任意 IPv4/IPv6 查询风险百分比、归属地、ASN、住宅或机房、原生或广播、代理 VPN 标记与黑名单，扣分规则和数据来源全部公开。">
${canonicalUrl ? `<link rel="canonical" href="${escHtml(canonicalUrl)}">
<meta property="og:type" content="website">
<meta property="og:title" content="IP纯净度检测 - IP查询 / IP风控 / 原生IP与住宅机房判定">
<meta property="og:description" content="免费 IP 纯净度检测：出口 IP 位置、风险百分比、住宅或机房、代理 VPN 标记与黑名单，打开自动测。">
<meta property="og:url" content="${escHtml(canonicalUrl)}">
<meta property="og:image" content="${escHtml(canonicalUrl)}favicon.svg">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebApplication","name":"IP纯净度检测","url":"${escHtml(canonicalUrl)}","applicationCategory":"UtilitiesApplication","operatingSystem":"Web","offers":{"@type":"Offer","price":"0","priceCurrency":"USD"}}</script>` : ""}
<style>
:root{
  --bg:#eef1f4;--surface:#ffffff;--surface2:#f5f7f9;--text:#17222b;--muted:#6b7a87;
  --border:#e2e8ee;--accent:#0f74c9;--accent2:#0a5da6;--hero1:#0b5fa5;--hero2:#0e8fd6;
  --good:#159947;--good-bg:#e6f6ec;--warn:#c77d02;--warn-bg:#fdf3dd;--bad:#d63a3a;--bad-bg:#fdecec;
  --shadow:0 2px 10px rgba(20,40,60,.06);--radius:12px;
}
html[data-theme="dark"]{
  --bg:#0d141c;--surface:#16222e;--surface2:#111c27;--text:#e6f1f9;--muted:#93aec2;
  --border:#24384c;--accent:#3ea6ec;--accent2:#62baf2;--hero1:#083a63;--hero2:#0b5d8f;
  --good:#3ecf72;--good-bg:#123324;--warn:#f0b23e;--warn-bg:#3a2d10;--bad:#ff6b6b;--bad-bg:#3d1a1a;
  --shadow:0 2px 10px rgba(0,0,0,.35);
}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--text);line-height:1.55}
a{color:var(--accent)}
.topbar{position:sticky;top:0;z-index:50;background:var(--surface);border-bottom:1px solid var(--border)}
.topbar-in{max-width:1120px;margin:0 auto;padding:9px 16px;display:flex;align-items:center;gap:11px}
.logo{width:32px;height:32px;border-radius:9px;flex:none;display:block}
.site-name{font-weight:800;font-size:16px}
.site-ver{font-size:12px;color:var(--muted);border:1px solid var(--border);border-radius:999px;padding:1px 8px}
.topbar nav{margin-left:auto;display:flex;gap:16px;font-size:14px}
.topbar nav a{color:var(--muted);text-decoration:none}
.topbar nav a:hover{color:var(--accent)}
.theme-btn{border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:999px;padding:6px 14px;cursor:pointer;font-size:13px}
.hero{background:linear-gradient(120deg,var(--hero1),var(--hero2));color:#fff;padding:26px 16px 20px;text-align:center}
.hero h1{margin:0;font-size:clamp(24px,4vw,34px);letter-spacing:.5px}
.hero p{margin:7px auto 0;max-width:680px;color:rgba(255,255,255,.9);font-size:14px}
.hero .kw{margin-top:11px;display:flex;gap:7px;justify-content:center;flex-wrap:wrap}
.hero .kw a{font-size:12px;border:1px solid rgba(255,255,255,.45);border-radius:999px;padding:3px 12px;color:#fff;text-decoration:none;cursor:pointer;transition:background .15s}
.hero .kw a:hover{background:rgba(255,255,255,.22)}
.wrap{max-width:1120px;margin:0 auto;padding:14px 14px 52px}
.promo-row{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:4px 0 2px}
.promo-row .promo-card{margin:0;padding:13px 15px}
@media(max-width:860px){.promo-row{grid-template-columns:1fr}}
.search-btn{border:1px solid var(--border);background:var(--surface2);color:var(--muted);border-radius:999px;padding:6px 14px;cursor:pointer;font-size:13px}
.search-btn kbd{font-family:inherit;border:1px solid var(--border);border-radius:4px;padding:0 5px;margin-left:6px;background:var(--surface)}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:18px;margin:14px 0;box-shadow:var(--shadow)}
.search-card{padding:16px}
form.search{display:flex;gap:10px}
form.search input{flex:1;min-width:0;padding:13px 20px;border:2px solid var(--border);border-radius:999px;font-size:16px;background:var(--surface2);color:var(--text);outline:none}
form.search input:focus{border-color:#7c3aed}
form.search button{padding:13px 34px;border:0;border-radius:999px;background:#7c3aed;color:#fff;font-size:16px;font-weight:700;cursor:pointer;white-space:nowrap}
form.search button:hover{background:#6d28d9}
.search-row{display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap}
.status{font-size:13px;color:var(--muted)}
.me-btn{border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:999px;padding:5px 14px;cursor:pointer;font-size:13px}
.history{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--muted)}
.history button{border:1px solid var(--border);background:var(--surface2);color:var(--muted);border-radius:999px;padding:2px 10px;cursor:pointer;font-size:12px;font-family:ui-monospace,monospace}
.error-box{display:none;background:var(--bad-bg);color:var(--bad);border:1px solid var(--bad);border-radius:12px;padding:12px 16px;margin:14px 0;font-size:14px}
.detecting-row{display:flex;align-items:center;gap:8px;padding:7px 12px;margin:8px 0;border:1px solid var(--border);border-radius:999px;background:var(--surface);color:var(--muted);font-size:13px;line-height:1.3}
.detecting-row[hidden]{display:none}
.detecting-dot{width:8px;height:8px;flex:none;border-radius:50%;background:var(--accent);animation:detecting-pulse 1s ease-in-out infinite}
@keyframes detecting-pulse{0%,100%{opacity:.35}50%{opacity:1}}
.query-progress{margin-top:14px}
.query-progress[hidden]{display:none}
.query-progress-track{height:8px;border-radius:999px;background:var(--surface2);border:1px solid var(--border);overflow:hidden}
.query-progress-fill{height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#7c3aed,#06b6d4);transition:width .45s ease}
.query-progress-text{margin-top:8px;font-size:13px;color:var(--muted);display:flex;align-items:center;gap:8px}
.query-spinner{width:14px;height:14px;flex:none;border-radius:50%;border:2px solid var(--border);border-top-color:#7c3aed;animation:query-spin .7s linear infinite}
@keyframes query-spin{to{transform:rotate(360deg)}}
form.search button:disabled{opacity:.65;cursor:wait}
.dash-head{display:flex;align-items:center;gap:10px;margin:20px 2px 10px}
.dash-head h2{margin:0;font-size:18px}
.dash-head small{color:var(--muted);font-size:13px}
.refresh-btn{margin-left:auto;border:1px solid var(--border);background:var(--surface);color:var(--muted);border-radius:999px;padding:5px 14px;cursor:pointer;font-size:13px}
.exit-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:14px}
@media(max-width:860px){.exit-grid{grid-template-columns:1fr}.topbar nav{display:none}}
.exit-card{position:relative;border-radius:var(--radius);overflow:hidden;min-height:196px;padding:18px;color:#fff;
  background:linear-gradient(125deg,#10222f 0%,#173a4d 55%,#0e5d8f 100%);box-shadow:var(--shadow)}
.exit-card.light{color:var(--text);background:linear-gradient(125deg,var(--surface) 0%,var(--surface2) 100%);border:1px solid var(--border)}
.exit-map{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.5;pointer-events:none}
.exit-card.light .exit-map{opacity:.38}
.exit-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(8,20,30,.72) 0%,rgba(8,20,30,.38) 58%,rgba(8,20,30,.08) 100%)}
.exit-card.light .exit-shade{background:linear-gradient(90deg,rgba(255,255,255,.9) 0%,rgba(255,255,255,.55) 60%,rgba(255,255,255,.12) 100%)}
html[data-theme="dark"] .exit-card.light .exit-shade{background:linear-gradient(90deg,rgba(16,28,40,.92) 0%,rgba(16,28,40,.6) 60%,rgba(16,28,40,.15) 100%)}
.exit-in{position:relative;z-index:1}
.exit-label{font-size:13px;opacity:.85;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.exit-tag{font-size:11px;font-weight:700;border:1px solid rgba(255,255,255,.55);border-radius:999px;padding:1px 9px}
.exit-card.light .exit-tag{border-color:var(--border);color:var(--muted)}
.exit-main{display:flex;align-items:flex-end;gap:16px;margin-top:10px;flex-wrap:wrap}
.exit-ip{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:clamp(24px,4.2vw,38px);font-weight:800;line-height:1.1;word-break:break-all}
.exit-score{margin-left:auto;text-align:right}
.exit-score .num{font-size:clamp(38px,6vw,58px);font-weight:800;line-height:1}
.exit-score .num.gold{color:#f5c542;text-shadow:0 2px 14px rgba(245,197,66,.45)}
.purity-badge{display:inline-block;margin-top:6px;border:1px solid rgba(245,197,66,.65);color:#f5c542;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700}
.purity-badge.dim{border-color:rgba(255,255,255,.35);color:rgba(255,255,255,.75)}
.risk-line{font-size:12px;opacity:.85;margin-top:5px}
.exit-score .cap{font-size:12px;opacity:.85}
.exit-loc{margin-top:10px;font-size:15px;font-weight:600}
.exit-isp{margin-top:3px;font-size:13px;opacity:.85;word-break:break-word}
.map-attr{position:absolute;right:10px;bottom:7px;z-index:1;font-size:10px;opacity:.75}
.copy-btn{border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:8px;padding:4px 12px;cursor:pointer;font-size:13px;flex:none}
.exit-card .copy-btn{background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.4)}
.exit-card.light .copy-btn{background:var(--surface2);color:var(--text);border-color:var(--border)}
.band-chip{display:inline-block;padding:3px 15px;border-radius:999px;font-weight:800;font-size:14px}
.band-good{background:var(--good-bg);color:var(--good)}
.band-mid{background:var(--warn-bg);color:var(--warn)}
.band-bad{background:var(--bad-bg);color:var(--bad)}
.band-unknown{background:var(--surface2);color:var(--muted);border:1px solid var(--border)}
.prov-badge{display:none;margin-top:10px;background:var(--warn-bg);color:var(--warn);border:1px dashed var(--warn);border-radius:10px;padding:7px 11px;font-size:13px;font-weight:700}
.conf-row{margin-top:10px;font-size:13px;opacity:.9}
.echo-row{display:flex;gap:9px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);font-size:14px;flex-wrap:wrap}
.echo-row:last-child{border-bottom:0}
.echo-ip{font-family:ui-monospace,monospace;font-weight:700;word-break:break-all}
.echo-src{color:var(--muted);font-size:12px}
.echo-note{font-size:12px;color:var(--muted);margin-top:9px}
.chips{display:flex;gap:7px;flex-wrap:wrap;margin:2px 0}
.chip{font-size:13px;font-weight:700;border-radius:999px;padding:3px 12px;border:1px solid var(--border);background:var(--surface2);color:var(--muted)}
.chip.good{background:var(--good-bg);color:var(--good);border-color:transparent}
.chip.warn{background:var(--warn-bg);color:var(--warn);border-color:transparent}
.chip.bad{background:var(--bad-bg);color:var(--bad);border-color:transparent}
.loc-src-row{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border,#eee);font-size:14px}.loc-src-row .loc-src-name{width:150px;color:var(--muted);flex:none}.loc-src-major{font-size:11px;background:#e6f4ea;color:#137333;border-radius:99px;padding:1px 8px}.info-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.info-cell{background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:10px 13px;min-width:0}
.info-cell span{display:block;font-size:12px;color:var(--muted)}
.info-cell b{font-size:15px;word-break:break-word}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media(max-width:860px){.two-col{grid-template-columns:1fr}}
.two-col .card{margin:0}
h2.sec{margin:0 0 6px;font-size:17px}
h2.sec small{font-size:12px;color:var(--muted);font-weight:400}
.probe-list{margin-top:6px}
.probe-row{display:flex;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid var(--border);font-size:14px}
.probe-row:last-child{border-bottom:0}
.probe-ico{width:26px;height:26px;border-radius:8px;background:var(--surface2);border:1px solid var(--border);
  display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:var(--muted);flex:none;overflow:hidden}
.probe-ico img{width:16px;height:16px}
.probe-name{font-weight:600}
.probe-ms{margin-left:auto;font-weight:700;font-size:13px;color:var(--muted);white-space:nowrap}
.ms-fast{color:var(--good)}.ms-mid{color:var(--warn)}.ms-no{color:var(--bad)}
.dots{display:inline-flex;gap:3px;margin-left:10px;vertical-align:middle}
.dots i{width:7px;height:7px;border-radius:50%;background:var(--border);display:block}
.dots i.on{background:var(--good)}
.dots i.on-mid{background:var(--warn)}
.big-btn{border:0;background:var(--accent);color:#fff;border-radius:10px;padding:9px 20px;font-size:14px;font-weight:700;cursor:pointer;margin-top:10px}
.ded-row{display:flex;gap:12px;align-items:flex-start;padding:11px 4px;border-bottom:1px solid var(--border)}
.ded-row:last-child{border-bottom:0}
.ded-pts{flex:none;min-width:56px;text-align:center;font-weight:800;color:var(--bad);background:var(--bad-bg);border-radius:9px;padding:3px 8px;font-size:15px}
.ded-main b{font-size:15px}
.ded-main p{margin:2px 0 0;font-size:13px;color:var(--muted)}
.no-ded{background:var(--good-bg);color:var(--good);border-radius:12px;padding:12px 16px;font-size:14px}
.note{font-size:13px;color:var(--muted);background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:11px 14px;margin-top:14px}
.bl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.bl-cell{border:1px solid var(--border);border-radius:12px;padding:11px 13px;background:var(--surface2)}
.bl-cell b{display:block;font-size:14px}
.bl-cell span{font-size:13px;font-weight:700}
.bl-ok{color:var(--good)}.bl-hit{color:var(--bad)}.bl-unknown{color:var(--muted)}
.env-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.env-cell{border:1px solid var(--border);border-radius:12px;padding:13px 15px;background:var(--surface2);font-size:14px}
.env-cell b{display:block;margin-bottom:4px}
.env-cell p{margin:0;color:var(--muted);font-size:13px;word-break:break-word}
.split-row{display:flex;gap:12px;align-items:center;padding:12px 2px;border-bottom:1px solid var(--border);flex-wrap:wrap}
.split-row:last-child{border-bottom:0}
.split-ip{font-family:ui-monospace,monospace;font-weight:800;font-size:16px;word-break:break-all}
.split-meta{color:var(--muted);font-size:13px}
.split-count{margin-left:auto;text-align:right}
.split-count b{font-size:20px}
.split-count span{display:block;font-size:11px;color:var(--muted)}
table{width:100%;border-collapse:collapse;font-size:14px}
td,th{border-bottom:1px solid var(--border);padding:9px 7px;text-align:left;vertical-align:top}
details{border-bottom:1px solid var(--border);padding:4px 0}
details:last-child{border-bottom:0}
summary{cursor:pointer;font-weight:600;padding:9px 0}
details p{margin:0 0 12px;color:var(--muted);font-size:14px}
.unknown-list{display:flex;gap:7px;flex-wrap:wrap}
.promo-card{position:relative;display:flex;gap:14px;align-items:center;background:var(--surface);border:1px dashed var(--border);border-radius:var(--radius);padding:18px;margin:14px 0}
.promo-body{flex:1}.promo-body p{margin:4px 0 0;color:var(--muted);font-size:14px}
.promo-btn{background:var(--warn-bg);color:var(--warn);border:1px solid var(--warn);padding:9px 18px;border-radius:10px;text-decoration:none;white-space:nowrap;font-weight:700}
footer{font-size:13px;color:var(--muted);text-align:center;margin-top:26px;line-height:1.9;padding:0 10px}
/* v0.5.6 风险刻度大标点：浮动标签+三角针+竖线+圆点，位置=风险% */
.scale-wrap{position:relative;margin:40px 2px 5px}
.band-scale{display:flex;height:12px;border-radius:999px;overflow:hidden}
.band-scale>div{flex:1}
.scale-marker{position:absolute;top:0;width:0;z-index:3;transition:left .65s cubic-bezier(.22,1,.36,1);pointer-events:none}
.scale-bubble{position:absolute;bottom:24px;left:0;transform:translateX(-50%);white-space:nowrap;color:#fff;font-size:13px;font-weight:800;line-height:1.25;padding:5px 10px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.28);border:2px solid #fff}
.scale-bubble small{font-weight:600;opacity:.92}
.scale-marker.edge-l .scale-bubble{transform:translateX(-6px)}
.scale-marker.edge-r .scale-bubble{transform:translateX(calc(-100% + 6px))}
.scale-pin{position:absolute;bottom:13px;left:0;transform:translateX(-50%);width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:11px solid #333}
.scale-line{position:absolute;top:-4px;left:0;transform:translateX(-50%);width:3px;height:20px;border-radius:2px;background:#333}
.scale-dot{position:absolute;top:1px;left:0;transform:translateX(-50%);width:16px;height:16px;border-radius:50%;background:#333;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.scale-marker.prov .scale-bubble{background:#fff!important;border-style:dashed}
.scale-marker.prov .scale-dot{background:#fff!important;border-style:dashed}
@keyframes scalePop{0%{scale:.6;opacity:.4}60%{scale:1.12}100%{scale:1;opacity:1}}
.scale-marker.pop .scale-bubble{animation:scalePop .45s ease}
@media (prefers-reduced-motion:reduce){.scale-marker{transition:none}.scale-marker.pop .scale-bubble{animation:none}}
/* v0.5.6 扣分/黑名单/未检测面板结果摘要头 */
.result-summary{display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:var(--surface2,#f6f7f9);border:1px solid var(--border);border-radius:12px;padding:14px 16px;margin-bottom:12px}
.result-summary .rs-purity{font-size:40px;font-weight:800;line-height:1}
.result-summary .rs-purity small{font-size:14px;font-weight:700}
.result-summary .rs-lines{font-size:14px;line-height:1.7}
.result-summary .rs-lines b{font-size:16px}
.result-summary .rs-unknown{width:100%;font-size:13px;color:var(--muted)}
.result-summary.mini{padding:10px 14px}
.result-summary.mini .rs-purity{font-size:26px}
.scale-labels{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}
.tools-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:11px}
.tool-card{display:flex;flex-direction:column;gap:7px;background:var(--surface);border:1px solid var(--border);
  border-radius:14px;padding:15px 14px;text-decoration:none;color:var(--text);box-shadow:var(--shadow)}
.tool-card:hover{border-color:var(--accent)}
.tool-card svg{width:26px;height:26px;stroke:var(--accent);fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tool-card b{font-size:15px}
.tool-card span{font-size:12px;color:var(--muted);line-height:1.45}
.tool-out{margin-top:12px;font-size:14px}
.tool-out .kv{display:flex;gap:10px;padding:7px 2px;border-bottom:1px solid var(--border);flex-wrap:wrap}
.tool-out .kv:last-child{border-bottom:0}
.tool-out .kv span{color:var(--muted);min-width:110px;font-size:13px}
.tool-out .kv b{word-break:break-word}
.ok-t{color:var(--good);font-weight:700}.warn-t{color:var(--warn);font-weight:700}.bad-t{color:var(--bad);font-weight:700}
.inline-form{display:flex;gap:9px;flex-wrap:wrap;margin-top:10px}
.inline-form input{flex:1;min-width:200px;padding:11px 14px;border:2px solid var(--border);border-radius:11px;
  font-size:15px;background:var(--surface2);color:var(--text);outline:none}
.inline-form input:focus{border-color:var(--accent)}
.inline-form button{border:0;background:var(--accent);color:#fff;border-radius:11px;padding:11px 22px;font-size:15px;font-weight:700;cursor:pointer}
.kw-chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:12px 0 2px}
.kw-chip{border:1px solid var(--border);background:var(--surface);color:var(--muted);border-radius:999px;padding:6px 14px;font-size:13px;cursor:pointer}
.kw-chip:hover{border-color:var(--accent);color:var(--accent)}
.panel{position:relative}
.panel-close{position:absolute;top:14px;right:14px;border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:999px;padding:6px 14px;cursor:pointer;font-size:13px;z-index:2}
.panel-close:hover{border-color:var(--accent);color:var(--accent)}
.tool-card{cursor:pointer;text-align:left;font:inherit}
.tool-card.active{border-color:var(--accent);box-shadow:0 0 0 2px var(--accent) inset}
.greet{font-size:15px;line-height:1.9}
.greet p{margin:0 0 10px}
.greet .sig{text-align:right;color:var(--muted);font-size:13px;margin:0}

/* v0.5 比例对齐（量自参考站公开 CSS/类名：容器1000/内边距20、间距12、圆角12、卡内距12、IP 28px/750） */
:root{--bg:#ffffff;--surface:#ffffff;--surface2:#f7f7f7;--text:#171717;--muted:#737373;--border:#ebebeb;--shadow:0 1px 2px rgba(0,0,0,.04)}
html[data-theme="dark"]{--bg:#0a0a0a;--surface:#171717;--surface2:#1f1f1f;--text:#fafafa;--muted:#a3a3a3;--border:#2a2a2a;--shadow:none}
body{font-size:14px;line-height:1.5}
.topbar{background:transparent;border-bottom:0;top:8px}
/* v0.9.41.1 顶栏跟随不遮挡（站长选A）：整条毛玻璃渐变底+跳转预留顶栏高度 */
html{scroll-padding-top:76px}
section[id],#result{scroll-margin-top:76px}
.topbar{top:0;padding:8px 0 10px;background:linear-gradient(var(--bg) 72%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.topbar-in{max-width:1000px;padding:4px 11px;min-height:44px;border-radius:999px;border:1px solid color-mix(in srgb,var(--border) 70%,transparent);background:color-mix(in srgb,var(--surface) 88%,transparent);backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 8px 24px -10px rgba(0,0,0,.12)}
@media(max-width:1040px){.topbar-in{margin:0 12px}}
.logo{width:28px;height:28px;border-radius:8px}
.site-name{font-size:15px;font-weight:700;margin:0}
.topbar nav{font-size:13px;gap:14px}
.theme-btn,.search-btn{padding:4px 10px;font-size:12px;border-radius:8px}
.wrap{max-width:1000px;padding:16px 20px 40px}
@media(max-width:560px){.wrap{padding:10px 12px 32px}}
.promo-row{gap:12px;margin:0}
.promo-row .promo-card{padding:8px 12px;min-height:52px;border-radius:8px;gap:8px}
.promo-row .promo-body b{font-size:13px}
.promo-row .promo-body p{font-size:11px;margin-top:1px}
.promo-row .promo-btn{padding:5px 12px;font-size:12px;border-radius:8px}
.card{padding:16px;margin:12px 0;border-radius:12px}
.search-card{padding:12px}
form.search input{padding:10px 18px;font-size:14px;border-width:1px}
form.search button{padding:10px 28px;font-size:14px}
.kw-chips{margin:10px 0 0;gap:6px}
.kw-chip{padding:4px 12px;font-size:12px}
.dash-head{margin:22px 0 10px}
.dash-head h2{font-size:15px;font-weight:650}
.dash-head small{font-size:12px}
.exit-grid{grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:760px){.exit-grid{grid-template-columns:1fr}}
.exit-card{min-height:172px;padding:16px;border-radius:12px}
.exit-label{font-size:12px}
.exit-main{margin-top:8px;gap:12px}
.exit-ip{font-size:clamp(22px,2.5vw,28px);font-weight:750;letter-spacing:-.025em}
.exit-score .num{font-size:44px;font-weight:800}
.exit-loc{font-size:14px;margin-top:8px}
.exit-isp{font-size:12px}
.two-col{gap:12px}
@media(max-width:760px){.two-col{grid-template-columns:1fr}}
h2.sec{font-size:15px;font-weight:650;margin-bottom:4px}
.probe-row{padding:6px 2px;font-size:13px}
.probe-ico{width:22px;height:22px;border-radius:6px;font-size:11px}
.probe-ico img{width:14px;height:14px}
.split-row{padding:9px 2px}
.tools-grid{grid-template-columns:repeat(6,1fr);gap:12px}
@media(max-width:860px){.tools-grid{grid-template-columns:repeat(3,1fr)}}
@media(max-width:480px){.tools-grid{grid-template-columns:repeat(2,1fr)}}
.tool-card{padding:14px 12px;border-radius:12px;gap:6px;box-shadow:none}
.tool-card svg{width:22px;height:22px}
.tool-card b{font-size:14px}
.info-grid{gap:8px}
.info-cell{border-radius:8px;padding:8px 11px}
footer{margin-top:20px;font-size:12px}
/* v0.5.1 纯净度圆环仪表盘（原创 SVG，弧长=纯净度） */
.exit-score{text-align:center}
.purity-ring{position:relative;width:118px;height:118px;margin:0 0 2px auto}
.purity-ring svg{width:100%;height:100%;display:block;transform:rotate(-90deg)}
.purity-ring circle{fill:none;stroke-width:11}
.ring-track{stroke:rgba(255,255,255,.30)}
.exit-card.light .ring-track{stroke:var(--border)}
.ring-arc{stroke-linecap:round;transition:stroke-dasharray .6s ease,stroke .3s ease}
.ring-dash{stroke:rgba(255,255,255,.75);stroke-width:2;stroke-dasharray:3 5;opacity:0}
.purity-ring.provisional .ring-arc{opacity:.55}
.purity-ring.provisional .ring-dash{opacity:1}
.ring-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}
.exit-score .ring-center .num{font-size:36px;font-weight:800;line-height:1}
.ring-grade{font-size:13px;font-weight:700;opacity:.92}
@media(max-width:560px){.purity-ring{width:96px;height:96px}.exit-score .ring-center .num{font-size:30px}}
/* v0.5.2 工具面板弹窗层：点开即在当前视口显示，不再藏在页面底部 */
.panel-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(3px);z-index:90}
.panel-backdrop[hidden]{display:none}
body.panel-open{overflow:hidden}
.panel:not([hidden]){position:fixed;z-index:91;left:50%;top:50%;transform:translate(-50%,-50%);width:min(860px,94vw);max-height:85vh;overflow-y:auto;margin:0;box-shadow:0 24px 64px rgba(0,0,0,.28);border-radius:16px}
@media(max-width:640px){.panel:not([hidden]){left:0;right:0;top:auto;bottom:0;transform:none;width:100vw;max-height:92vh;border-radius:16px 16px 0 0}}
/* v0.5.4 IP来源/IP属性大徽标：一眼看清原生/广播、住宅/机房，不再埋在小标签里 */
.attr-badges{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.attr-badge{display:inline-flex;align-items:center;gap:7px;font-size:16px;font-weight:800;line-height:1.25;color:#fff;border-radius:999px;padding:7px 16px;box-shadow:0 2px 8px rgba(0,0,0,.22)}
.attr-badge small{font-size:11px;font-weight:700;opacity:.85;letter-spacing:.04em}
.attr-badge .guess{font-size:11px;font-weight:700;background:rgba(255,255,255,.28);border-radius:999px;padding:1px 7px}
.attr-good{background:#1d9e4b}.attr-warn{background:#e67e22}.attr-bad{background:#e5486c}.attr-mobile{background:#6d5bd0}.attr-unknown{background:#8a8f98}
.attr-rows{display:grid;gap:8px;margin:4px 0 12px}
.attr-row{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid var(--border);background:var(--surface2);border-radius:10px;padding:9px 14px}
.attr-row>span{font-size:15px;font-weight:700}
@media(max-width:560px){.attr-badge{font-size:15px;padding:6px 13px}}
/* v0.5.5 搜索弹窗（页面不再常驻大搜索框）+ 每 IP 独立眼睛 + 醒目关键词芯片 */
.search-modal{position:fixed;z-index:92;left:50%;top:12vh;transform:translateX(-50%);width:min(640px,94vw);margin:0;box-shadow:0 24px 64px rgba(0,0,0,.28);border-radius:16px;padding:18px}
.search-modal[hidden]{display:none}
.search-modal h2{margin:0 0 12px;font-size:16px}
.eye-btn{border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:8px;padding:3px 9px;cursor:pointer;font-size:13px;flex:none;line-height:1.4}
.eye-btn:hover{border-color:var(--accent)}
.exit-card .eye-btn{background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.4)}
.exit-card.light .eye-btn{background:var(--surface2);color:var(--text);border-color:var(--border)}
.hist-item{display:inline-flex;gap:3px;align-items:center}
.kw-chips{gap:9px;margin:14px 0 4px}
.kw-chip{display:inline-flex;align-items:center;gap:7px;font-size:15px;font-weight:800;border-radius:999px;padding:9px 18px;border:1.5px solid;cursor:pointer;transition:transform .15s,box-shadow .15s}
.kw-chip svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;flex:none}
.kw-chip:hover{transform:translateY(-2px);box-shadow:0 6px 16px rgba(0,0,0,.14)}
.kw-blue{background:#e3f0fd;color:#0b5fa5;border-color:#9ecdf5}
.kw-green{background:#e2f5e8;color:#147a3c;border-color:#93d8ab}
.kw-orange{background:#fdeedd;color:#b45f06;border-color:#f5c48a}
.kw-purple{background:#efe7fd;color:#6d28d9;border-color:#c4a8f5}
.kw-red{background:#fde7ea;color:#c22447;border-color:#f3a3b5}
.kw-teal{background:#e0f4f2;color:#0b7377;border-color:#8fd4cf}
html[data-theme="dark"] .kw-blue{background:#12314d;color:#7cc0f5;border-color:#2a5a86}
html[data-theme="dark"] .kw-green{background:#123324;color:#5fd68a;border-color:#256b42}
html[data-theme="dark"] .kw-orange{background:#3d2a10;color:#f5b45e;border-color:#7a551f}
html[data-theme="dark"] .kw-purple{background:#2c1c4d;color:#b894f5;border-color:#54388c}
html[data-theme="dark"] .kw-red{background:#3d1620;color:#f58aa3;border-color:#7c2c42}
html[data-theme="dark"] .kw-teal{background:#0f3335;color:#5fd0c8;border-color:#1f5f63}
@media(max-width:560px){.kw-chip{font-size:14px;padding:8px 14px}}
/* v0.5.5 广告行：窄屏也保持三列矮横幅，绝不堆成三张高卡；「广告」角标不压按钮 */
.wrap{padding-top:10px}
.promo-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 2px}
.promo-row .promo-card{height:52px;min-height:52px;padding:6px 10px;gap:8px;overflow:hidden;align-items:center}
.promo-row .promo-body{min-width:0;flex:1}
.promo-row .promo-body strong{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.promo-row .promo-body p{font-size:11px;margin:1px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.promo-row .promo-btn{flex:none;padding:4px 11px;font-size:12px}
@media(max-width:860px){
  .promo-row{gap:7px}
  .promo-row .promo-card{padding:5px 8px;gap:6px}
  .promo-row .promo-body strong{font-size:12px}
  .promo-row .promo-body p{font-size:10px}
  .promo-row .promo-btn{padding:3px 8px;font-size:11px}
}
@media(max-width:520px){
  .promo-row .promo-body p{display:none}
}

/* v0.5.7 WebRTC 详细面板：结论横幅/摘要/候选表/FAQ（原创样式） */
.rtc-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.rtc-head h2{margin:0}
.rtc-rerun{margin-left:auto;border:0;background:var(--accent);color:#fff;border-radius:9px;padding:8px 18px;font-size:14px;font-weight:700;cursor:pointer}
.rtc-rerun:disabled{opacity:.55;cursor:wait}
.rtc-verdict{display:flex;gap:13px;align-items:flex-start;border:1.5px solid;border-radius:12px;padding:15px 17px;margin-bottom:14px}
.rtc-verdict .rtc-ico{font-size:24px;line-height:1.2;flex:none}
.rtc-verdict b{font-size:18px;display:block;margin-bottom:3px}
.rtc-verdict p{margin:0;font-size:13.5px;line-height:1.65;word-break:break-word}
.rtc-leak{background:var(--bad-bg);border-color:var(--bad);color:var(--bad)}
.rtc-ok{background:var(--good-bg);border-color:var(--good);color:var(--good)}
.rtc-unknown{background:var(--surface2);border-color:var(--border);color:var(--muted)}
.rtc-summary{display:grid;grid-template-columns:1fr 1fr;gap:0 26px;margin-bottom:14px}
@media(max-width:640px){.rtc-summary{grid-template-columns:1fr}}
.rtc-row{display:flex;align-items:center;gap:9px;padding:9px 2px;border-bottom:1px solid var(--border);font-size:14px;flex-wrap:wrap}
.rtc-row span{color:var(--muted)}
.rtc-row b{margin-left:auto;text-align:right;word-break:break-all}
.rtc-row .eye-btn{margin-left:0}
.rtc-table-wrap{overflow-x:auto;border:1px solid var(--border);border-radius:12px;margin-bottom:14px}
.rtc-table{width:100%;border-collapse:collapse;font-size:14px;min-width:620px}
.rtc-table th{background:var(--surface2);color:var(--muted);font-size:12.5px;font-weight:700;padding:9px 12px;border-bottom:1px solid var(--border);white-space:nowrap}
.rtc-table td{padding:10px 12px;border-bottom:1px solid var(--border);vertical-align:middle}
.rtc-table tr:last-child td{border-bottom:0}
.rtc-ip{font-family:ui-monospace,monospace;font-weight:700;word-break:break-all}
.rtc-badge{display:inline-block;border-radius:999px;padding:2px 11px;font-size:12.5px;font-weight:700;white-space:nowrap}
.rtc-diff{background:var(--bad-bg);color:var(--bad)}
.rtc-same{background:var(--good-bg);color:var(--good)}
.rtc-na{background:var(--surface2);color:var(--muted)}
.rtc-flag{width:22px;height:auto;border-radius:3px;vertical-align:middle;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.rtc-faq{margin:6px 0 14px}
.rtc-faq h3{font-size:15px;margin:0 0 4px}
/* v0.5.8 顶部广告行 5 位：自有链接带自动 favicon + 2 招租位，整卡可点 */
.promo-row{grid-template-columns:repeat(var(--promo-cols,5),minmax(0,1fr));gap:10px}
.promo-row .promo-top{height:auto;min-height:60px;padding:7px 8px;gap:7px;margin:0;text-decoration:none;color:var(--text);border-style:solid;transition:border-color .15s,transform .15s}
.promo-row .promo-top:hover{border-color:var(--accent);transform:translateY(-1px)}
.promo-static{cursor:default}.promo-row .promo-top.promo-static:hover{border-color:var(--border);transform:none}
.promo-row .promo-empty{border-style:dashed;color:var(--muted)}
.promo-icon{width:24px;height:24px;flex:none;border-radius:7px;object-fit:contain;background:var(--surface2)}
.promo-logo{height:38px;width:auto;max-width:110px;flex:none;object-fit:contain;border-radius:7px}
.promo-coupon{display:inline-block;margin-top:4px;padding:2px 9px;border-radius:999px;background:linear-gradient(90deg,#7c3aed,#e5486c);color:#fff;font-size:11px;font-weight:700;line-height:1.5;white-space:nowrap}
.promo-arrow{flex:none;color:var(--muted);font-size:13px;align-self:flex-end}
@media(max-width:900px){.promo-row{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:560px){.promo-row{grid-template-columns:repeat(2,minmax(0,1fr))}.promo-row .promo-top{min-height:56px}.promo-row .promo-body p{display:block}}
/* v0.6.1 推广卡不显示角标，标题完整换行不截断 */
.promo-row .promo-top .promo-body strong{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.2;word-break:break-word}
/* v0.6 面板头部防重叠：关闭按钮绝对定位右上角，标题/操作区预留右侧空间（WebRTC 重新检测不再被压） */
.panel h2.sec{padding-right:104px}
.rtc-head{padding-right:104px}
.rtc-head h2.sec{padding-right:0}
.rtc-rerun{flex:none;white-space:nowrap}
/* v0.6 双卡对齐：等高 + 内部同网格（头/徽标/IP+圆环/归属/提示钉底），左右基线一致 */
.exit-grid{align-items:stretch}
.exit-card{display:flex;height:100%}
.exit-in{flex:1;display:flex;flex-direction:column;width:100%}
.exit-label{min-height:22px}
.attr-badges{min-height:40px;align-content:flex-start}
.exit-main{align-items:flex-start;flex-wrap:nowrap}
.exit-main>div:first-child{flex:1;min-width:0}
.exit-ip{min-height:36px;display:flex;align-items:center;gap:8px}
.exit-actions{margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;min-height:32px;align-items:center}
.exit-src{min-height:18px;font-size:12px;opacity:.75;margin-top:4px}
.exit-score{flex:none}
.exit-loc{min-height:22px}
.exit-isp{min-height:20px}
.exit-card .prov-badge{margin-top:auto}
.exit-card .conf-row{min-height:20px}
@media(max-width:560px){.exit-main{flex-wrap:wrap}.panel h2.sec,.rtc-head{padding-right:92px}}
/* v0.6.5 两侧推广栏：宽屏 (>1280px) 固定左右各 4 张横幅卡（约 300x90 比例，ping0 式堆叠），
   窄屏完全隐藏，中间 1000px 容器不动；栏高超屏时栏内滚动 */
.promo-rail{display:none}
@media(min-width:1281px){
  .promo-rail{--rail-w:min(300px,calc((100vw - 1048px)/2));display:flex;flex-direction:column;gap:10px;position:fixed;top:88px;width:var(--rail-w);max-height:calc(100vh - 104px);overflow-y:auto;scrollbar-width:thin;z-index:40;padding-bottom:4px}
  .promo-rail-left{left:calc(50% - 516px - var(--rail-w))}
  .promo-rail-right{right:calc(50% - 516px - var(--rail-w))}
  .promo-side-wrap{position:relative;flex:none}
  .promo-rail .promo-side{position:relative;display:flex;align-items:center;gap:10px;aspect-ratio:10/3;min-height:76px;padding:12px 14px;margin:0;overflow:hidden;text-decoration:none;color:var(--text);background:linear-gradient(120deg,var(--surface2),var(--surface));transition:border-color .15s,transform .15s}
  .promo-rail .promo-side:hover{border-color:var(--accent);transform:translateY(-1px)}
  .promo-rail .promo-banner{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .promo-rail .promo-side-img .promo-body{position:relative;z-index:1;background:rgba(10,20,30,.45);color:#fff;border-radius:8px;padding:5px 9px}
  .promo-rail .promo-side .promo-icon{width:36px;height:36px;border-radius:9px;flex:none}
  .promo-rail .promo-side .promo-body{min-width:0}
  .promo-rail .promo-side .promo-body strong{display:block;font-size:15px;line-height:1.35;white-space:normal;word-break:break-word}
  .promo-rail .promo-side .promo-body p{font-size:12.5px;line-height:1.55;white-space:normal;margin-top:3px}
  .promo-close{position:absolute;top:4px;right:4px;z-index:2;width:20px;height:20px;border:0;border-radius:50%;background:rgba(20,30,40,.35);color:#fff;font-size:13px;line-height:1;cursor:pointer;padding:0}
  .promo-close:hover{background:rgba(20,30,40,.65)}
}

/* v0.9.3 层级：IP位置第一、测速第二、纯净度分数次要（圆环缩小） */
.purity-ring{width:84px;height:84px}
.exit-score .ring-center .num{font-size:26px}
@media(max-width:560px){.purity-ring{width:72px;height:72px}.exit-score .ring-center .num{font-size:22px}}
.exit-loc{font-size:17px;font-weight:700}
.loc-hero{padding:20px 22px;border:2px solid var(--accent);background:linear-gradient(120deg,var(--surface2),var(--surface))}
.loc-hero-label{font-size:13px;font-weight:800;color:var(--accent);letter-spacing:.08em}
.loc-hero-main{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:6px}
.loc-hero-place{font-size:clamp(30px,5.4vw,46px);font-weight:900;line-height:1.15;letter-spacing:-.02em}
.loc-hero-sub{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px;font-size:14px;color:var(--muted)}
.loc-consensus{background:var(--good-bg);color:var(--good);font-weight:800;border-radius:999px;padding:3px 12px}
.loc-consensus.warn{background:var(--warn-bg);color:var(--warn)}
.loc-hero-ip{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;color:var(--text)}
.speed-card{padding:20px 22px}
.speed-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.speed-head h2{margin:0;font-size:22px}
.speed-grid{display:grid;grid-template-columns:150px 1fr;gap:18px;align-items:center;margin-top:14px}
@media(max-width:640px){.speed-grid{grid-template-columns:1fr}}
.speed-gauge{position:relative;width:150px;height:150px;margin:0 auto}
.speed-gauge svg{width:100%;height:100%;transform:rotate(-90deg)}
.speed-gauge circle{fill:none;stroke-width:12}
.speed-gauge .ring-track{stroke:var(--border)}
.speed-gauge .ring-arc{stroke:var(--accent);stroke-linecap:round;transition:stroke-dasharray .25s}
.speed-gauge-num{font-size:34px;font-weight:900;line-height:1}
.speed-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}
.speed-metric{background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:12px 14px}
.speed-metric span{display:block;font-size:12px;color:var(--muted)}
.speed-metric b{font-size:24px;line-height:1.25}
.speed-metric small{font-size:12px;color:var(--muted)}
.speed-bar{height:12px;border-radius:999px;background:var(--surface2);border:1px solid var(--border);overflow:hidden;margin-top:14px}
.speed-bar-fill{height:100%;width:0;background:linear-gradient(90deg,var(--accent),#22c55e);transition:width .25s}
.speed-phase{margin-top:8px;font-size:14px;font-weight:700}
.speed-ep{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.speed-ep button{border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:999px;padding:6px 14px;font-weight:700;cursor:pointer}
.speed-ep button.active{background:var(--accent);color:#fff;border-color:var(--accent)}
.speed-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.speed-start{font-size:17px;padding:12px 34px;border-radius:999px}
.speed-stop{background:var(--bad);color:#fff;border:0;border-radius:999px;padding:12px 26px;font-size:15px;font-weight:700;cursor:pointer}
.speed-stop[hidden]{display:none}
.speed-warn{color:var(--warn);font-size:13px;font-weight:700;margin-top:10px}
.speed-history{color:var(--muted);font-size:13px;margin-top:6px}
/* v0.9.4 紧凑版（站长纠正：出口IP/测速缩小跟IPv6区域那么大）：
   位置一行、测速一行，高度与 IPv6 出口行同档（卡片 padding 12/16、标题15px、正文14px）；
   测速仪表/进度/端点/耗流量说明收进可展开详情，点开始测速自动展开。 */
.loc-hero{padding:12px 16px;border-width:1px;border-radius:12px;margin:12px 0}
.loc-hero-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:14px;color:var(--muted)}
.loc-hero-label{font-size:13px}
#locHeroFlag img{width:28px!important;border-radius:3px!important;vertical-align:middle}
.loc-hero-place{font-size:18px;font-weight:800;line-height:1.3;color:var(--text)}
.loc-hero-ip{font-size:14px}
.loc-consensus{padding:2px 10px;font-size:12.5px}
.loc-hero .copy-btn{font-size:12.5px;padding:4px 10px}
.speed-card{padding:12px 16px;border-radius:12px;margin:12px 0}
.speed-row{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.speed-head h2{font-size:15px}
.speed-metrics-inline{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--muted)}
.speed-metrics-inline b{font-size:17px;color:var(--text)}
.speed-actions{margin-left:auto}
.speed-start{font-size:14px;padding:7px 20px;margin-top:0}
.speed-stop{padding:7px 16px;font-size:14px}
.speed-details{margin-top:8px}
.speed-details summary{cursor:pointer;color:var(--muted);font-size:13px}
.speed-grid{grid-template-columns:110px 1fr;gap:14px;margin-top:10px}
.speed-gauge{width:110px;height:110px}
.speed-gauge-num{font-size:24px}
.speed-bar{height:8px;margin-top:10px}
.speed-phase{margin-top:6px;font-size:13px}
.speed-ep{margin-top:8px}
.speed-ep button{padding:5px 12px;font-size:13px}
.speed-warn{font-size:12.5px;margin-top:8px}
.speed-history{font-size:12.5px;margin-top:4px}
#v6Card{padding:16px;border:1px solid var(--border);border-radius:12px;margin-top:12px}
#v6Title{font-size:15px}
#v6Title small{font-size:12px}
#v6Out{font-size:14px;line-height:1.55}
#v6Out .echo-row{gap:9px;padding:8px 0;font-size:14px}
#v6Out .echo-ip{font-size:14px}
#v6Warn{font-size:13px;padding:8px 12px;margin-top:8px}
@media(max-width:640px){
  .loc-hero-place{font-size:16px}
  .speed-actions{margin-left:0}
  .speed-grid{grid-template-columns:1fr}
}

/* v0.9.5 双卡再缩小 + 主卡不显示旧缓存出口 */
.dash-head{margin:14px 0 6px}
.exit-grid{gap:8px}
.exit-card{min-height:0;padding:10px 12px;border-radius:10px}
.exit-label{font-size:11px;min-height:16px}
.attr-badges{gap:5px;margin-top:5px;min-height:0}
.attr-badge{font-size:12px;padding:3px 9px;gap:4px}
.attr-badge small,.attr-badge .guess{font-size:9px}
.exit-main{margin-top:5px;gap:8px}
.exit-ip{font-size:18px;min-height:24px;gap:6px}
.exit-ip img{width:26px!important}
.exit-actions{margin-top:4px;gap:5px;min-height:0}
.exit-actions .copy-btn,.exit-actions .eye-btn{font-size:11px;padding:2px 7px}
.exit-src{font-size:10px;min-height:0;margin-top:2px}
.purity-ring{width:56px;height:56px}
.exit-score .ring-center .num{font-size:18px}
.ring-grade{font-size:9px}
.exit-score .cap{font-size:10px}
.purity-badge{font-size:10px;padding:1px 7px}
.risk-line{font-size:10px}
.band-chip{font-size:11px;padding:2px 8px}
.exit-loc{font-size:13px;margin-top:5px;min-height:0}
.exit-isp{font-size:11px;min-height:0}
.exit-card .prov-badge{font-size:11px;padding:5px 8px;margin-top:6px}
.exit-card .conf-row{font-size:11px;min-height:0;margin-top:4px}
@media(max-width:560px){.purity-ring{width:52px;height:52px}.exit-score .ring-center .num{font-size:17px}.exit-ip{font-size:16px}}

/* v0.9.6 测速缩到红框高：默认只一行+进度+端点按钮；仪表/CDN/警告/历史折叠 */
.speed-card{padding:10px 14px}
.speed-bar{height:7px;margin-top:8px}
.speed-phase{margin-top:5px;font-size:12.5px}
.speed-ep{margin-top:7px}
.speed-ep button{padding:4px 11px;font-size:12.5px}
.speed-details{margin-top:6px}
.speed-details summary{font-size:12.5px}
.speed-grid{grid-template-columns:72px 1fr;gap:10px;margin-top:8px}
.speed-gauge{width:72px;height:72px}
.speed-gauge-num{font-size:17px}
.speed-warn{font-size:12px;margin-top:6px}
.speed-history{font-size:12px;margin-top:3px}

/* v0.9.7 所有收起按钮避开滚动条 + 亮色模式补全（默认亮色，可切深色并记住） */
html[data-theme="light"]{color-scheme:light;--bg:#ffffff;--surface:#ffffff;--surface2:#f7f7f7;--text:#171717;--muted:#666666;--border:#e3e3e3;--accent:#0f74c9;--accent2:#0a5da6;--good:#147a3c;--good-bg:#e6f6ec;--warn:#9a6200;--warn-bg:#fdf3dd;--bad:#c22447;--bad-bg:#fdecec;--shadow:0 1px 2px rgba(0,0,0,.04)}
html[data-theme="dark"]{color-scheme:dark;--bg:#0a0a0a;--surface:#171717;--surface2:#1f1f1f;--text:#fafafa;--muted:#b3b3b3;--border:#2e2e2e;--accent:#4db2f5;--accent2:#7cc0f5;--good:#3ecf72;--good-bg:#123324;--warn:#f0b23e;--warn-bg:#3a2d10;--bad:#ff7a90;--bad-bg:#3d1a22;--shadow:none}
.card,.panel,.search-modal{background:var(--surface);color:var(--text)}
.theme-btn{font-weight:700;white-space:nowrap}
.theme-btn:focus-visible,.panel-close:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.panel:not([hidden]){padding:16px 34px 16px 16px;scrollbar-gutter:stable;overscroll-behavior:contain}
.panel-close{position:sticky;top:8px;float:right;z-index:60;margin:-2px 0 8px 12px;background:var(--surface);color:var(--text);border:1px solid var(--border);box-shadow:0 3px 12px rgba(20,40,60,.18);font-weight:700;white-space:nowrap}
.panel-close:hover{background:var(--surface2);border-color:var(--accent);color:var(--accent)}
.search-modal{max-height:88vh;overflow-y:auto;padding:18px 34px 18px 18px;scrollbar-gutter:stable;overscroll-behavior:contain}
.search-modal h2{padding-right:104px}
.search-modal .search-close{position:sticky;top:0}
html[data-theme="dark"] .loc-src-major{background:#123324;color:#5fd68a}
@media(max-width:640px){.panel:not([hidden]){padding:14px 30px 14px 14px}.search-modal{padding:16px 30px 16px 16px}.panel-close{top:6px}}
/* v0.9.8 双卡高度砍半（站长：缩小一半，看到第二图红框=只留上半截）：
   徽标+IP+圆环同区紧凑，定位/运营商各一行省略，提示/置信度一行省略，说明文字收起 */
.exit-card{padding:8px 10px;border-radius:10px}
.exit-label{font-size:10px;min-height:0;line-height:1.3}
.attr-badges{margin-top:3px;gap:4px}
.attr-badge{font-size:11px;padding:2px 8px}
.exit-main{margin-top:3px;gap:6px;align-items:center}
.exit-ip{font-size:16px;min-height:0;line-height:1.25;word-break:break-all}
.exit-ip img{width:22px!important}
.exit-actions{margin-top:3px;gap:4px}
.exit-actions .copy-btn,.exit-actions .eye-btn{font-size:10px;padding:1px 6px}
.exit-src{display:none}
.purity-ring{width:44px;height:44px}
.exit-score .ring-center .num{font-size:15px}
.ring-grade{font-size:8px}
.exit-score .cap,.exit-score .purity-badge,.exit-score .risk-line{display:none}
.exit-score>div:last-child{margin-top:2px!important}
.band-chip{font-size:10px;padding:1px 7px}
.exit-loc{font-size:12px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.exit-isp{font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.exit-card .prov-badge{font-size:10px;padding:3px 7px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.exit-card .conf-row{font-size:10px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.map-attr{font-size:9px}
@media(max-width:560px){.purity-ring{width:40px;height:40px}.exit-score .ring-center .num{font-size:14px}.exit-ip{font-size:14px}}

/* v0.9.10 分数圆环放大到红框大小（站长：分数太小了改成框选那么大）：
   圆环 44→90px、数字 15→30px；卡高靠左右同排吸收，不再堆说明行 */
.exit-main{align-items:center}
.exit-score{flex:none}
.purity-ring{width:90px;height:90px;margin:0 0 2px auto}
.exit-score .ring-center .num{font-size:30px}
.ring-grade{font-size:12px}
.band-chip{font-size:11px;padding:2px 9px}
@media(max-width:560px){.purity-ring{width:72px;height:72px}.exit-score .ring-center .num{font-size:24px}.ring-grade{font-size:10px}}

/* v0.9.11 分数再放大 + 纯净度条进 IP 位置头牌底部（站长框选位置） */
.purity-ring{width:120px;height:120px;margin:0 0 2px auto}
.exit-score .ring-center .num{font-size:40px}
.ring-grade{font-size:14px}
.loc-purity{position:relative;margin:36px 2px 2px}
.loc-purity .band-scale{height:10px}
.loc-purity .scale-bubble{font-size:12px;padding:4px 9px;bottom:22px}
.loc-purity-labels{display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted);margin-top:3px}
@media(max-width:560px){.purity-ring{width:90px;height:90px}.exit-score .ring-center .num{font-size:30px}.ring-grade{font-size:11px}}

/* v0.9.12 页面减长（站长：页面怎么又那么长了）：默认只留位置/测速/双卡/IPv6，
   AI/连通/分流/服务状态/小结/工具箱收进折叠，页脚来源收起 */
.more-details{padding:0;overflow:hidden}
.more-details>summary{cursor:pointer;list-style:none;padding:12px 16px;font-weight:800;font-size:15px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.more-details>summary::-webkit-details-marker{display:none}
.more-details>summary::after{content:"▸ 点开";margin-left:auto;color:var(--accent);font-size:13px;font-weight:700}
.more-details[open]>summary::after{content:"▾ 收起"}
.more-details>summary small{color:var(--muted);font-weight:500;font-size:12px}
.more-body{padding:0 12px 12px;display:grid;gap:10px}
.more-body .card{margin:0;padding:10px 12px}
.more-body .sec{font-size:14px;margin:0 0 4px}
.more-body .probe-row{padding:3px 2px;font-size:12.5px;gap:7px}
.more-body .probe-ico{width:18px;height:18px;border-radius:5px;font-size:10px}
.more-body .probe-ico img{width:12px;height:12px}
.more-body .split-row{padding:5px 2px}
.more-body .greet{font-size:13.5px;line-height:1.7}
.more-body .tools-grid{gap:8px}
.more-body .tool-card{padding:9px 10px;gap:3px}
.more-body .tool-card span{display:none}
.footer-sources{margin-top:4px}
.footer-sources summary{cursor:pointer;color:var(--muted);font-size:12px}
footer{margin-top:14px;line-height:1.6}

/* v0.9.13 工具箱顶置 + 分流两行汇总（站长确认）：工具箱在芯片行下、12 工具一排可见；
   分流默认只显示国内直连/国外出口两行，逐家回显明细折叠 */
.tools-top{padding:10px 12px;margin-top:10px}
.tools-top-head{display:flex;gap:8px;align-items:baseline;margin-bottom:8px}
.tools-top-head h2{font-size:15px;margin:0}
.tools-top-head small{color:var(--muted);font-size:12px}
.tools-top .tools-grid{grid-template-columns:repeat(12,1fr);gap:6px}
.tools-top .tool-card{padding:8px 2px;gap:4px;align-items:center;text-align:center;border-radius:10px}
.tools-top .tool-card svg{width:20px;height:20px}
.tools-top .tool-card b{font-size:11.5px;line-height:1.25;word-break:keep-all}
.tools-top .tool-card span{display:none}
@media(max-width:860px){.tools-top .tools-grid{grid-template-columns:repeat(6,1fr)}}
@media(max-width:480px){.tools-top .tools-grid{grid-template-columns:repeat(4,1fr)}}
.split-summary{display:grid;gap:6px}
.split-summary .split-row{padding:7px 10px;border:1px solid var(--border);border-radius:10px;align-items:center}
.split-kind{font-weight:800;font-size:13px;white-space:nowrap}
.split-details{margin-top:8px}
.split-details>summary{cursor:pointer;color:var(--accent);font-size:13px;font-weight:700;padding:4px 2px}
.split-details .echo-row{padding:5px 2px}

/* v0.9.14 顶栏工具箱入口 + 统一容器（站长确认）：工具箱进顶栏空白处点开 12 工具，
   撤下方工具箱区；修复其多余 </div> 提前关掉 .wrap 导致下方全宽乱版 */
.topbar-in,.wrap{box-sizing:border-box}
.wrap>.card,.wrap>.kw-chips,.wrap>.promo-row{max-width:100%;box-sizing:border-box}
.tools-menu-wrap{position:relative;flex:none}
.tools-menu-btn{border:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:999px;padding:7px 14px;font-size:13px;font-weight:800;cursor:pointer;white-space:nowrap}
.tools-menu-btn:hover,.tools-menu-btn[aria-expanded="true"]{border-color:var(--accent);color:var(--accent)}
.tools-menu{position:absolute;top:calc(100% + 10px);left:50%;transform:translateX(-50%);width:min(640px,92vw);background:var(--surface);border:1px solid var(--border);border-radius:16px;box-shadow:0 18px 48px -12px rgba(0,0,0,.28);padding:12px;z-index:80}
.tools-menu[hidden]{display:none}
.tools-menu-head{display:flex;gap:8px;align-items:baseline;margin:2px 2px 10px}
.tools-menu-head b{font-size:15px}
.tools-menu-head small{color:var(--muted);font-size:12px}
.tools-menu .tools-grid{grid-template-columns:repeat(4,1fr);gap:8px}
.tools-menu .tool-card{padding:10px 6px;gap:4px;align-items:center;text-align:center;border-radius:10px}
.tools-menu .tool-card svg{width:22px;height:22px}
.tools-menu .tool-card b{font-size:12.5px;line-height:1.3}
.tools-menu .tool-card span{display:none}
@media(max-width:640px){.tools-menu{left:auto;right:-70px;transform:none}.tools-menu .tools-grid{grid-template-columns:repeat(3,1fr)}}

/* v0.9.15 纯净度条参考比例（站长：参考人家的，记得比例）：左红右绿 0-100 纯净度刻度，
   分段 0-30 高风险 / 30-50 中风险 / 50-70 低风险 / 70-80 正常 / 80-90 纯净 / 90-100 极度纯净，
   宽度严格按 30/20/20/10/10/10；标点圆环落在纯净度值，气泡上方留足空间不挡字，
   刻度数字与分段标签在条下方两行，当前分段标签高亮 */
/* v0.9.17 纯净度条压扁（站长确认）：上下空白收紧，气泡贴近条，标签完整不切 */
.loc-purity{margin:34px 2px 0}
.scale-wrap{margin:34px 2px 2px}
.band-scale.purity-scale{height:14px;overflow:visible;position:relative}
.band-scale.purity-scale>.purity-seg{height:100%;min-width:0}
.purity-seg:first-child{border-radius:999px 0 0 999px}
.purity-seg:last-child{border-radius:0 999px 999px 0}
.scale-marker{top:7px}
.scale-bubble{bottom:14px;font-size:11.5px;padding:2px 9px;line-height:1.5}
.loc-purity .scale-bubble{bottom:14px}
.scale-dot{top:0;transform:translate(-50%,-50%);width:18px;height:18px;background:var(--surface);border:3px solid #333}
.scale-marker.prov .scale-dot{background:var(--surface)!important;border-style:dashed}
.purity-scale-nums{position:relative;height:15px;margin-top:3px;font-size:11px;color:var(--muted)}
.purity-scale-nums span{position:absolute;transform:translateX(-50%);line-height:1.45}
.purity-scale-nums span:first-child{transform:none}
.purity-scale-nums span:last-child{transform:translateX(-100%)}
.purity-scale-labels{display:flex;margin-top:0;font-size:12px;color:var(--muted);line-height:1.35;padding-bottom:2px}
.purity-scale-labels span{min-width:0;text-align:center;white-space:nowrap}
.purity-scale-labels span.active{font-weight:800}
@media(max-width:560px){.purity-scale-labels{font-size:9.5px}.purity-scale-nums{font-size:10px}}
#greetCard{margin-top:12px}

/* v0.9.21 问候卡深蓝渐变（站长确认）：参考出口卡深蓝渐变底，当前地区地图纹理看得见，
   白字亮/深两主题都可读；鸡汤句同行跟在问候语后面，不再单独成块 */
.greet{position:relative;overflow:hidden;isolation:isolate;color:#fff;border-color:transparent;background:linear-gradient(125deg,#10222f 0%,#173a4d 55%,#0e5d8f 100%)}
.greet-map{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.5;pointer-events:none;z-index:0}
.greet-shade{position:absolute;inset:0;pointer-events:none;z-index:1;background:linear-gradient(90deg,rgba(8,20,30,.72) 0%,rgba(8,20,30,.38) 58%,rgba(8,20,30,.08) 100%)}
.greet-in{position:relative;z-index:2;color:#fff}
.greet.has-map .greet-in{padding-bottom:14px}
.greet .quote{font-weight:700;color:#8fd8ff}
.greet .sig{color:rgba(255,255,255,.75)}
.greet-map-attr{position:absolute;right:10px;bottom:6px;z-index:2;font-size:10px;color:rgba(255,255,255,.85);background:rgba(8,20,30,.55);padding:1px 5px;border-radius:4px}

/* v0.9.16 来源/属性徽标放大到红框宽（站长确认）：双卡徽标行约 260px，
   两枚均分居中，字 17px 粗体；详情面板徽标不跟随放大 */
.exit-card .attr-badges{width:min(260px,100%);gap:6px;margin-top:6px;flex-wrap:nowrap}
.exit-card .attr-badge{flex:1 1 0;justify-content:center;font-size:17px;font-weight:800;padding:8px 6px;gap:5px;white-space:nowrap}
.exit-card .attr-badge small{font-size:11px}
.exit-card .attr-badge .guess{font-size:10px;padding:1px 6px}
@media(max-width:560px){.exit-card .attr-badges{width:min(240px,100%)}.exit-card .attr-badge{font-size:15px;padding:7px 4px}}

/* v0.9.31 顶栏自适应（站长确认：手机标题竖排挤爆，修成手机/平板/电脑自适应）：
   根因：顶栏一排塞 logo+标题+版本号+工具箱+导航+查询+深色，标题没防换行，
   窄屏被 flex 压成一字一行。修法：标题/按钮永不换行，逐档收起次要文字——
   平板藏导航与 Ctrl K、手机查询只留图标、极窄藏版本号与深色文字。
   顶栏圆角随高度收敛，窄屏不再变大椭圆。 */
.topbar-in{flex-wrap:nowrap;min-width:0}
.topbar-in>*{flex:none}
.site-name{white-space:nowrap;min-width:0}
.site-ver{white-space:nowrap}
.topbar nav{white-space:nowrap}
.search-btn,.theme-btn{white-space:nowrap;display:inline-flex;align-items:center;gap:5px}
@media(max-width:900px){
  .topbar nav{display:none}
  .search-btn kbd{display:none}
  .topbar-in{gap:9px}
}
@media(max-width:640px){
  .topbar{top:6px}
  .topbar-in{margin:0 8px;padding:5px 8px;gap:7px;border-radius:18px;min-height:42px}
  .logo{width:26px;height:26px;border-radius:7px}
  .site-name{font-size:14px}
  .site-ver{font-size:10.5px;padding:0 6px}
  .tools-menu-btn{padding:5px 10px;font-size:12.5px}
  .search-btn{padding:5px 9px;font-size:14px;line-height:1}
  .search-btn .search-txt{display:none}
  .theme-btn{padding:5px 9px;font-size:12px}
  .tools-menu{width:min(92vw,640px)}
}
/* v0.9.35 工具箱手机溢出修复（站长截图确认）：旧手机定位 right:-70px 把 92vw 菜单
   推出左屏外一列；改固定贴屏左右各 8px 整宽，3 列完整露出，超高可滚 */
@media(max-width:640px){
  .tools-menu{position:fixed;left:8px;right:8px;top:64px;width:auto;transform:none;max-height:calc(100dvh - 76px);overflow:auto}
}
@media(max-width:400px){
  .site-ver{display:none}
  .theme-btn .theme-txt{display:none}
  .theme-btn{font-size:14px;line-height:1}
  .tools-menu-btn{padding:5px 8px}
  .topbar-in{gap:6px;padding:5px 7px}
}

</style>
</head>
<body>
<div class="panel-backdrop" id="panelBackdrop" hidden></div>
<div class="panel-backdrop" id="searchBackdrop" hidden></div>
<div class="topbar"><div class="topbar-in">
<img class="logo" src="${ICON_DATA_URI}" alt="IP 纯净度检测图标" width="32" height="32">
<h1 class="site-name">IP 纯净度检测</h1><span class="site-ver">${VERSION}</span>
<div class="tools-menu-wrap"><button class="tools-menu-btn" id="toolsMenuBtn" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="toolsMenu">🧰 工具箱 ▾</button><div class="tools-menu" id="toolsMenu" hidden role="menu" aria-label="工具箱"><div class="tools-menu-head"><b>工具箱</b><small>12 个工具 · 能测的真测，测不了的明说</small></div><div class="tools-grid">
<button class="tool-card" type="button" data-open="ip"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg><b>IP 信息查询</b><span>纯净度、归属地、ASN、黑名单</span></button>
<button class="tool-card" type="button" data-open="dns"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/></svg><b>DNS 泄漏</b><span>需绑自定义域名后启用</span></button>
<button class="tool-card" type="button" data-open="webrtc"><svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="3.5"/></svg><b>WebRTC 泄漏</b><span>候选地址是否暴露真实出口</span></button>
<button class="tool-card" type="button" data-open="unlock"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg><b>解锁检测</b><span>流媒体/AI 连通与地区线索</span></button>
<button class="tool-card" type="button" data-open="chatgpt"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg><b>ChatGPT 检测</b><span>出口地区线索与连通性</span></button>
<button class="tool-card" type="button" data-open="claude"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/></svg><b>Claude 地区检测</b><span>出口是否落在支持地区</span></button>
<button class="tool-card" type="button" data-open="speed"><svg viewBox="0 0 24 24"><path d="M4 14a8 8 0 1 1 16 0"/><path d="M12 14l4-4"/><path d="M2 20h20"/></svg><b>网站测速</b><span>首页测速卡（耗流量）</span></button>
<button class="tool-card" type="button" data-open="whois"><svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg><b>WHOIS</b><span>IP / 域名注册信息（RDAP）</span></button>
<button class="tool-card" type="button" data-open="ping"><svg viewBox="0 0 24 24"><path d="M3 12h4l2-6 4 12 2-6h6"/></svg><b>地区延迟</b><span>浏览器到各地区站点延迟</span></button>
<button class="tool-card" type="button" data-open="fingerprint"><svg viewBox="0 0 24 24"><path d="M7 5a5 5 0 0 1 10 0v6a7 7 0 0 1-2 5M5 10a7 7 0 0 1 14 0v4"/><path d="M12 8v5a5 5 0 0 1-1 3"/></svg><b>浏览器指纹</b><span>本地计算，不上传</span></button>
<button class="tool-card" type="button" data-open="env"><svg viewBox="0 0 24 24"><path d="M9 12l2 2 4-5"/><circle cx="12" cy="12" r="9"/></svg><b>环境一致性</b><span>时区/语言与 IP 是否对得上</span></button>
<button class="tool-card" type="button" data-open="status"><svg viewBox="0 0 24 24"><path d="M4 19V10M10 19V5M16 19v-8M22 19H2"/></svg><b>服务状态</b><span>各家官方状态页聚合</span></button>
</div></div></div>
<nav><a href="#result" data-nav="result">检测结果</a><a href="#tool=rules" data-open="rules">评分规则</a><a href="#tool=faq" data-open="faq">常见问题</a><a href="/privacy">隐私</a><a href="/about">关于</a></nav>
<button class="search-btn" id="topSearchBtn" type="button" aria-label="查询 IP" title="查询 IP"><span class="search-ico" aria-hidden="true">🔍</span><span class="search-txt">查询 IP</span><kbd>Ctrl K</kbd></button>
<button class="theme-btn" id="themeBtn" type="button" aria-pressed="false" title="切换深色模式" aria-label="切换深色模式"><span class="theme-ico" aria-hidden="true">🌙</span><span class="theme-txt">深色</span></button>
</div></div>

${promoLeftHtml}
${promoRightHtml}
<div class="wrap">
${promoTopHtml}
<section class="card search-card search-modal" id="tool-ip" hidden role="dialog" aria-modal="true" aria-label="查询 IP">
<button class="panel-close search-close" id="searchCloseBtn" type="button" aria-label="收起查询框">✕ 收起</button>
<h2>查询 IP / 域名</h2>
<form class="search" id="searchForm">
<input id="ipInput" placeholder="输入 IPv4 或 IPv6 地址，或域名" aria-label="IP 地址或域名" autocomplete="off">
<button type="submit" id="queryBtn">查询</button>
</form>
<div class="query-progress" id="queryProgress" hidden role="status" aria-live="polite"><div class="query-progress-track"><div class="query-progress-fill" id="queryProgressFill"></div></div><div class="query-progress-text"><span class="query-spinner" aria-hidden="true"></span><span id="queryProgressText">正在查询…</span></div></div>
<div class="search-row">
<button class="me-btn" id="meBtn" type="button">检测我当前的出口 IP</button>
<span class="status" id="status">正在自动检测你当前的出口 IP…</span>
</div>
<div class="search-row history" id="historyRow" hidden><span>最近查询：</span><span id="history"></span></div>
</section>

<div class="kw-chips" aria-label="快捷入口">
<button class="kw-chip kw-green" type="button" data-open="speed"><svg viewBox="0 0 24 24"><path d="M4 14a8 8 0 1 1 16 0"/><path d="M12 14l4-4"/><path d="M2 20h20"/></svg>网站测速</button>
<button class="kw-chip kw-blue" type="button" data-open="ip"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>IP 查询</button>
<button class="kw-chip kw-green" type="button" data-open="info"><svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 5-3.2 8.2-7 10-3.8-1.8-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>IP 风控</button>
<button class="kw-chip kw-orange" type="button" data-open="info"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.7 2.6 4 5.7 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.7-4-9s1.3-6.4 4-9z"/></svg>原生 IP</button>
<button class="kw-chip kw-purple" type="button" data-open="deductions"><svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/></svg>住宅 / 机房</button>
<button class="kw-chip kw-red" type="button" data-open="blacklist"><svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 9h6M9 13h6M9 17h4"/></svg>黑名单</button>
<button class="kw-chip kw-teal" type="button" data-open="webrtc"><svg viewBox="0 0 24 24"><path d="M2 12c3-4 6.5-6 10-6s7 2 10 6c-3 4-6.5 6-10 6s-7-2-10-6z"/><circle cx="12" cy="12" r="3"/></svg>WebRTC 泄漏</button>
</div>


<section class="card loc-hero" id="locHero" aria-label="IP 位置">
<div class="loc-hero-row"><span class="loc-hero-label" id="locHeroLabel">📍 IP 位置 · 当前出口</span><span id="locHeroFlag"></span><span class="loc-hero-place" id="locHeroPlace">正在定位…</span><span class="loc-hero-ip" id="locHeroIp"></span><span id="locHeroEye"></span><span class="loc-consensus" id="locHeroConsensus">多源定位核对中…</span><span id="locHeroIsp"></span>
<button class="copy-btn" type="button" data-open="info">多源清单</button><button class="copy-btn" type="button" id="locRefreshBtn">刷新当前位置</button></div>
<div class="loc-purity" id="locPurity" aria-label="IP 纯净度条">
<div class="band-scale purity-scale"><div class="purity-seg" style="flex:30;background:#e5392e"></div><div class="purity-seg" style="flex:20;background:#f57c00"></div><div class="purity-seg" style="flex:20;background:#f2c200"></div><div class="purity-seg" style="flex:10;background:#8bc34a"></div><div class="purity-seg" style="flex:10;background:#43a047"></div><div class="purity-seg" style="flex:10;background:#16803c"></div></div>
<div class="scale-marker" id="locScaleMarker" hidden><span class="scale-bubble" id="locScaleBubble"></span><span class="scale-dot" id="locScaleDot"></span></div>
<div class="purity-scale-nums" aria-hidden="true"><span style="left:0">0</span><span style="left:30%">30</span><span style="left:50%">50</span><span style="left:70%">70</span><span style="left:80%">80</span><span style="left:90%">90</span><span style="left:100%">100</span></div>
<div class="purity-scale-labels" id="locPurityLabels"><span style="flex:30">高风险</span><span style="flex:20">中风险</span><span style="flex:20">低风险</span><span style="flex:10">正常</span><span style="flex:10">纯净</span><span style="flex:10">极度纯净</span></div>
</div>
</section>

<section class="card speed-card" id="speedCard" aria-label="网站测速">
<div class="speed-row">
<div class="speed-head"><h2>🚀 网站测速</h2></div>
<div class="speed-metrics-inline">
<span>⬇ 下载 <b id="spDown">--</b> Mbps</span>
<span>⬆ 上传 <b id="spUp">--</b> Mbps</span>
<span>延迟 <b id="spLat">--</b> ms</span>
<span>抖动 <b id="spJit">--</b> ms</span>
</div>
<div class="speed-actions">
<button class="big-btn speed-start" id="speedBtn" type="button">开始测速</button>
<button class="speed-stop" id="speedStopBtn" type="button" hidden>停止</button>
</div>
</div>
<div class="speed-bar"><div class="speed-bar-fill" id="speedBarFill"></div></div>
<div class="speed-phase" id="speedPhase">点开始测速：先测延迟，再下载、上传，最后国内 CDN 延迟对照。浏览器实测，不编数字。</div>
<div class="speed-ep" role="group" aria-label="测速端点">
<button type="button" class="active" data-speed-ep="cf">Cloudflare 全球边缘（下载+上传）</button>
<button type="button" data-speed-ep="domestic">国内 CDN（仅延迟）</button>
</div>
<details class="speed-details" id="speedDetails">
<summary>测速详情（仪表 / CDN 对照 / 耗流量说明）</summary>
<div class="speed-grid">
<div class="speed-gauge" role="img" aria-label="测速仪表"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52"/><circle class="ring-arc" id="speedArc" cx="60" cy="60" r="52" stroke-dasharray="0 326.73"/></svg>
<div class="ring-center"><div class="speed-gauge-num" id="speedGaugeNum">--</div><div class="ring-grade" id="speedGaugeCap">Mbps</div></div></div>
<div class="tool-out" id="speedEndpoints"></div>
</div>
<div class="speed-warn">⚠ 耗流量：完整测速最多约下载 125MB + 上传 50MB（单路+4路各测一轮取大，跑满才用满），手机流量慎点。测的是你到测速端点的速度，不代表节点真实带宽。</div>
<div class="speed-history" id="speedHistory"></div>
</details>
</section>

<div class="error-box" id="errorBox"></div>

<div class="detecting-row" id="detectingRow" hidden role="status" aria-live="polite"><span class="detecting-dot" aria-hidden="true"></span><span id="detectingText">检测中…</span></div>

<div id="result" hidden>
<div class="dash-head"><h2>网络概览</h2><small id="overviewCap">当前出口与风险评分</small>
<button class="refresh-btn" id="refreshBtn" type="button">重新检测</button></div>

<div class="exit-grid">
<section class="exit-card" id="domCard">
<div class="exit-in">
<div class="exit-label"><span>从国内测试 · 直连出口</span><span class="exit-tag" id="domTag">检测中</span></div>
<div class="attr-badges"><span class="attr-badge attr-unknown" id="domAttrNative"><small>IP来源</small>未检测</span><span class="attr-badge attr-unknown" id="domAttrType"><small>IP属性</small>未检测</span></div>
<div class="exit-main"><div>
<div class="exit-ip"><span id="domFlag"></span> <span id="domIp">检测中…</span></div>
<div class="exit-actions"><button class="copy-btn" id="copyDomIp" type="button">复制 IP</button> <button class="eye-btn" id="domEye" type="button" aria-pressed="true" title="国内 IP 默认隐藏，点眼睛临时显示（刷新恢复隐藏）">👁 显示</button></div><div class="exit-src" id="domSrc"></div>
</div>
<div class="exit-score"><div class="purity-ring" id="domRing" role="img" aria-label="IP 纯净度未检测"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52"/><circle class="ring-arc" id="domRingArc" cx="60" cy="60" r="52" stroke="#93aec2" stroke-dasharray="0 326.73"/><circle class="ring-dash" cx="60" cy="60" r="52"/></svg><div class="ring-center"><div class="num" id="domScore">--</div><div class="ring-grade" id="domGrade">未检测</div></div></div><div class="cap">IP 纯净度 · 越高越纯净</div><div><span class="purity-badge dim" id="domPurityBadge">👑 IP 纯净度</span></div><div class="risk-line" id="domRisk">风险百分比 --</div>
<div style="margin-top:5px"><span class="band-chip band-unknown" id="domBand">检测中</span></div></div></div>
<div class="exit-loc" id="domLoc">向国内回显服务询问直连出口…</div>
<div class="exit-isp" id="domIsp"></div>
<div class="prov-badge" id="domNote" style="display:block">国内回显走直连、国外回显走代理时，两张卡会显示两个不同 IP（分流）。读不到时如实标注，不猜。</div>
</div>
</section>

<section class="exit-card" id="exitCard">
<div class="exit-map" id="exitMap"></div><div class="exit-shade"></div>
<div class="exit-in">
<div class="exit-label"><span id="exitLabel">从国外测试 · 代理出口</span></div>
<div class="attr-badges"><span class="attr-badge attr-unknown" id="exitAttrNative"><small>IP来源</small>未检测</span><span class="attr-badge attr-unknown" id="exitAttrType"><small>IP属性</small>未检测</span></div>
<div class="exit-main">
<div>
<div class="exit-ip"><span id="flagImg"></span> <span id="ipBig">检测中…</span></div>
<div class="exit-actions">
<button class="copy-btn" id="copyIp" type="button" title="复制当前显示版（隐藏时复制打码版）">复制 IP</button>
<button class="eye-btn" id="exitEye" type="button" aria-pressed="false" title="单独隐藏/显示这个 IP">🙈 隐藏</button>
<button class="copy-btn" id="copySummary" type="button">复制结果摘要</button>
</div><div class="exit-src" id="exitSrc"></div>
</div>
<div class="exit-score">
<div class="purity-ring" id="scoreRing" role="img" aria-label="IP 纯净度未检测"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-track" cx="60" cy="60" r="52"/><circle class="ring-arc" id="scoreRingArc" cx="60" cy="60" r="52" stroke="#93aec2" stroke-dasharray="0 326.73"/><circle class="ring-dash" cx="60" cy="60" r="52"/></svg><div class="ring-center"><div class="num" id="scoreNum">--</div><div class="ring-grade" id="scoreGrade">未检测</div></div></div>
<div class="cap">IP 纯净度 · 越高越纯净</div><div><span class="purity-badge dim" id="purityBadge">👑 IP 纯净度</span></div><div class="risk-line" id="scoreRisk">风险百分比 --</div>
<div style="margin-top:5px"><span class="band-chip band-unknown" id="bandChip">检测中</span></div>
</div>
</div>
<div class="exit-loc" id="domainLine" hidden></div>
<div class="exit-loc" id="exitLoc">检测中…</div>
<div class="exit-isp" id="exitIsp">正在询问回显服务…</div>
<div class="prov-badge" id="provBadge"></div>
<div class="conf-row">置信度 <b id="confidence">-</b> · 数据状态 <b id="dataState">-</b></div>
</div>
<div class="map-attr" id="mapAttr" hidden>© OpenStreetMap contributors</div>
</section>

</div>

<section class="card" id="v6Card" style="margin-top:12px">
<h2 class="sec" id="v6Title">IPv6 出口 <small>双栈检测：IPv4 与 IPv6 可能走不同出口</small></h2>
<div id="v6Out">正在向 IPv6 回显服务询问出口…</div>
<div class="prov-badge" id="v6Warn" style="display:none"></div>
</section>

<section class="card panel" id="panel-info" data-panel="info" hidden>
<h2 class="sec">IP 风控详情 <small>标签、归属与分档</small></h2>
<div class="attr-rows">
<div class="attr-row"><span>IP来源</span><span class="attr-badge attr-unknown" id="infoAttrNative">未检测</span></div>
<div class="attr-row"><span>IP属性</span><span class="attr-badge attr-unknown" id="infoAttrType">未检测</span></div>
</div>
<div class="chips" id="chips"></div>
<div id="locSources" style="margin-top:12px"></div>
<div class="info-grid" id="infoGrid" style="margin-top:12px"></div>
<div id="checklist" style="margin-top:12px"></div>
<div id="scenarios" style="margin-top:12px"></div>
<div class="scale-wrap">
<div class="band-scale purity-scale"><div class="purity-seg" style="flex:30;background:#e5392e"></div><div class="purity-seg" style="flex:20;background:#f57c00"></div><div class="purity-seg" style="flex:20;background:#f2c200"></div><div class="purity-seg" style="flex:10;background:#8bc34a"></div><div class="purity-seg" style="flex:10;background:#43a047"></div><div class="purity-seg" style="flex:10;background:#16803c"></div></div>
<div class="scale-marker" id="scaleMarker" hidden><span class="scale-bubble" id="scaleBubble"></span><span class="scale-dot" id="scaleDot"></span></div>
<div class="purity-scale-nums" aria-hidden="true"><span style="left:0">0</span><span style="left:30%">30</span><span style="left:50%">50</span><span style="left:70%">70</span><span style="left:80%">80</span><span style="left:90%">90</span><span style="left:100%">100</span></div>
<div class="purity-scale-labels" id="purityLabels"><span style="flex:30">高风险</span><span style="flex:20">中风险</span><span style="flex:20">低风险</span><span style="flex:10">正常</span><span style="flex:10">纯净</span><span style="flex:10">极度纯净</span></div>
</div>
<p class="note">纯净度 = 100 − 风险百分比，条上标点落在纯净度值。分数是本站口径，<strong>不是封号概率</strong>，与 ping0 等其他检测站分数不可直接比较。带 * 表示关键信号未检测、分数暂定。</p>
</section>

<section class="card greet" id="greetCard"><div class="greet-map" id="greetMap" aria-hidden="true"></div><div class="greet-shade" aria-hidden="true"></div><div class="greet-in" id="greetOut">正在生成你的网络小结…</div><div class="greet-map-attr" id="greetMapAttr" hidden>© OpenStreetMap contributors</div></section>
<details class="card more-details" id="moreDetails"><summary>更多检测 <small>AI 访问 · 网络连通性 · 网站分流 · 服务状态</small></summary><div class="more-body">
<div class="two-col">
<section class="card">
<h2 class="sec">AI 访问概览 <small>浏览器直连延迟，连通不等于解锁</small></h2>
<div class="probe-list" id="aiGrid"></div>
</section>
<section class="card">
<h2 class="sec">网络连通性 <small>浏览器直连延迟，点数按延迟粗分</small></h2>
<div class="probe-list" id="connGrid"></div>
</section>
</div>
<button class="big-btn" id="aiBtn" type="button">重新测连通性</button>
<p style="color:var(--muted);font-size:13px;margin:8px 2px 0">延迟是浏览器发起连接（含 TLS 握手）到收到响应的时间，跨域限制下只能判通断与粗略快慢；未连通也可能是插件拦截或站点拒绝跨域探测，不等于该服务在你网络下一定打不开。</p>

<section class="card">
<h2 class="sec">网站分流出口 <small>国内直连 / 国外出口两行汇总</small></h2>
<div class="split-summary" id="splitSummary"><div class="split-row">等待回显结果…</div></div>
<details class="split-details" id="splitDetails"><summary>逐家回显明细（点开）</summary>
<div id="echoList" style="margin:6px 0 10px"><div class="echo-row">正在向回显服务询问浏览器看到的出口…</div></div>
<div id="splitList"><div class="split-row">等待回显结果…</div></div>
<p style="color:var(--muted);font-size:13px;margin:8px 0 0">浏览器读不到每个网站各自的出口（跨域限制），所以这里只统计回显端点，不冒充「多少个站点走哪条出口」。计数是回显端点数，不是站点数。</p>
</details>
</section>

<section class="card" id="tool-status">
<h2 class="sec">服务状态 <small>各家官方状态页数据，5 分钟缓存</small></h2>
<div class="tool-out" id="statusOut">正在拉取 OpenAI / Claude / Cloudflare / GitHub / Vercel 官方状态…</div>
<button class="big-btn" id="statusBtn" type="button">重新拉取</button>
</section>

</div></details>

</div>


<section class="card panel" id="tool-unlock" data-panel="unlock" hidden>
<h2 class="sec">解锁检测 <small>连通与地区线索，不等于解锁、不保证账号可用</small></h2>
<div class="probe-list" id="unlockGrid"></div>
<div class="tool-out" id="traceOut"></div>
<button class="big-btn" id="unlockBtn" type="button">开始解锁检测</button>
<p style="color:var(--muted);font-size:13px;margin:8px 0 0">地区线索来自站点 Cloudflare trace 接口返回的 loc（对方看到的出口国家）；流媒体片库、账号地区与风控判定浏览器测不到，本站不承诺「解锁」。</p>
</section>

<section class="card panel" id="tool-chatgpt" data-panel="chatgpt" hidden>
<h2 class="sec">ChatGPT 检测</h2>
<div class="tool-out" id="chatgptOut">点下方按钮检测出口地区线索与连通性（不登录账号）。</div>
<button class="big-btn" id="chatgptBtn" type="button">检测 ChatGPT</button>
</section>
<section class="card panel" id="tool-claude" data-panel="claude" hidden>
<h2 class="sec">Claude 地区检测</h2>
<div class="tool-out" id="claudeOut">点下方按钮检测出口地区线索与连通性（不登录账号）。</div>
<button class="big-btn" id="claudeBtn" type="button">检测 Claude</button>
</section>

<section class="card panel" id="tool-whois" data-panel="whois" hidden>
<h2 class="sec">WHOIS 查询 <small>RDAP 公开注册数据</small></h2>
<form class="inline-form" id="whoisForm">
<input id="whoisInput" placeholder="输入 IP 或域名，如 8.8.8.8 / example.com" autocomplete="off">
<button type="submit">查询</button>
</form>
<div class="tool-out" id="whoisOut"></div>
</section>

<section class="card panel" id="tool-ping" data-panel="ping" hidden>
<h2 class="sec">地区延迟 <small>浏览器到各地区站点的连接延迟，不是全球探针 Ping</small></h2>
<div class="probe-list" id="pingGrid"></div>
<button class="big-btn" id="pingBtn" type="button">开始测延迟</button>
<p style="color:var(--muted);font-size:13px;margin:8px 0 0">本站没有全球探针网络，测不了「世界各地 Ping 你的 IP」。这里测的是你的浏览器连到各地区站点的延迟，反映你的出口到该地区的粗略距离。</p>
</section>

<section class="card panel" id="tool-fingerprint" data-panel="fingerprint" hidden>
<h2 class="sec">浏览器指纹 <small>本地计算，不上传、不保存</small></h2>
<div class="tool-out" id="fpOut">点按钮在本地汇总画布/WebGL/屏幕/时区等特征并生成摘要哈希。指纹越独特越容易被跨站追踪。</div>
<button class="big-btn" id="fpBtn" type="button">生成指纹摘要</button>
</section>
<section class="card panel" id="tool-env" data-panel="env" hidden>
<h2 class="sec">环境一致性 <small>浏览器环境与当前 IP 是否对得上</small></h2>
<div class="tool-out" id="envOut">完成上方 IP 检测后自动比对。</div>
</section>

<section class="card panel" id="tool-dns" data-panel="dns" hidden>
<h2 class="sec">DNS 泄漏 <small>需绑自定义域名后启用</small></h2>
<div class="tool-out">
<div class="kv"><span>当前状态</span><b class="warn-t">未启用（不假装能测）</b></div>
<div class="kv"><span>为什么</span><b>真检测要让浏览器解析本站通配子域名下的随机主机名，再看是哪个 DNS 解析器来问——需要自有域名 + 通配解析记录，workers.dev 地址做不到。</b></div>
<div class="kv"><span>启用条件</span><b>绑定自定义域名后部署通配子域名解析设施即可开启；在那之前，任何声称在 workers.dev 上测出 DNS 泄漏的结果都不可信。</b></div>
</div>
</section>


<section class="card panel" id="panel-deductions" data-panel="deductions" hidden>
<h2 class="sec">扣分明细 <small>每一分都写明证据；未检测项不扣分，也不装干净</small></h2>
<div class="result-summary" id="dedSummary">检测后这里显示结果摘要</div>
<div id="deductions"></div>
</section>

<section class="card panel" id="panel-blacklist" data-panel="blacklist" hidden>
<h2 class="sec">黑名单 <small>公开 DNS 黑名单实时查询，逐家结果</small></h2>
<div class="result-summary mini" id="blSummary">检测后这里显示结果摘要</div>
<div class="bl-grid" id="blGrid"></div>
</section>

<section class="card panel" id="tool-webrtc" data-panel="webrtc" hidden>
<div class="rtc-head"><h2 class="sec">WebRTC 出口检测 <small>收集 ICE 候选地址，与 HTTP 出口对比</small></h2>
<button class="rtc-rerun" id="rtcRerun" type="button">重新检测</button></div>
<div class="rtc-verdict rtc-unknown" id="rtcVerdict"><span class="rtc-ico">⏳</span><div><b>正在检测…</b><p>向多个 STUN 服务器收集候选地址，只在你的浏览器本地进行。</p></div></div>
<div class="rtc-summary" id="rtcSummary"></div>
<div class="rtc-table-wrap"><table class="rtc-table"><thead><tr><th>#</th><th>IP 地址</th><th>类型</th><th>协议</th><th>归属地</th><th>状态</th></tr></thead>
<tbody id="rtcTableBody"><tr><td colspan="6" style="color:var(--muted)">检测中…</td></tr></tbody></table></div>
<div class="rtc-faq"><h3>常见问题</h3>
<details><summary>WebRTC 泄漏是怎么回事？</summary><p>浏览器为音视频通话准备连接时，会通过 STUN 服务器打听「外网看到我的地址是什么」，这个过程走 UDP，可能不经过你的 HTTP 代理。于是网站一边看到代理出口，一边又从 WebRTC 候选里读到真实出口，两边对不上，就叫泄漏。</p></details>
<details><summary>STUN 和 UDP 是什么？</summary><p>STUN 是帮设备确认自己公网地址的查询服务；UDP 是它用的传输方式，特点是快、不确认送达。很多代理只接管 TCP 流量，UDP 没被接管时，STUN 查询就会从真实网络直连出去。</p></details>
<details><summary>mDNS 和内网地址暴露是什么意思？</summary><p>现代浏览器通常用随机生成的 .local 名字代替内网 IP，叫 mDNS 隐藏，网站读不到你家里设备的真实局域网地址。如果直接出现 192.168.x.x 这类内网地址，说明这层隐藏没生效，但它一般不能定位到你本人。</p></details>
<details><summary>如何判断是否泄漏了？</summary><p>看公网候选和 HTTP 出口是否一致：一致说明 WebRTC 走的也是同一出口；不一致、且候选是你的真实宽带地址，就是泄漏。如果你本来就故意让 UDP 直连（比如分流规则放行），那是预期行为，不算意外泄漏。</p></details>
<details><summary>发现泄漏，怎么修？</summary><p>优先让代理接管 UDP：开启 TUN 模式或在客户端里打开 UDP 转发；不行就换支持 UDP 的节点协议。浏览器层面可装 WebRTC 限制扩展，或在设置里把 WebRTC 策略改成只用代理。改完点上方「重新检测」复查。</p></details>
<details><summary>为什么代理模式和 TUN 模式结果不同？</summary><p>普通代理模式只接管浏览器主动发给代理的流量，WebRTC 的 UDP 查询不走这条路，容易直连暴露。TUN 模式在系统层接管全部流量（包括 UDP），STUN 查询也被送进隧道，候选地址就变成代理出口。</p></details>
</div>
<div class="env-grid">
<div class="env-cell"><b>时区一致性</b><p id="tzLine">检测中…</p></div>
<div class="env-cell"><b>DNS 泄露</b><p>未检测（需要自有通配子域名解析设施，暂未部署，不假装能测）</p></div>
</div>
</section>

<section class="card panel" id="panel-unknowns" data-panel="unknowns" hidden>
<h2 class="sec">未检测项 <small>查不到就明说</small></h2>
<div class="result-summary mini" id="unkSummary">检测后这里显示结果摘要</div>
<div class="unknown-list" id="unknowns"></div>
</section>

<section class="card panel" id="rules" data-panel="rules" hidden>
<h2 class="sec">评分规则（全部公开）</h2>
<table>
<tr><th>项目</th><th>风险分</th><th>说明</th></tr>
<tr><td>机房 / 托管网络</td><td>+25</td><td>数据源判定，或运营商名称/已知托管 ASN/反向域名命中机房特征（推测）；多来源按同意比例折算</td></tr>
<tr><td>Tor 出口</td><td>+40</td><td>单一来源标记先半价，与风险分互相印证才扣满</td></tr>
<tr><td>VPN / 代理出口</td><td>+30</td><td>proxycheck / IPQualityScore / IPinfo 多源加权投票，未配置标未检测、分数暂定；住宅原生 IP 仅单源标记时封顶 +15（疑似共享/住宅代理（单源）），第二源印证才扣满</td></tr>
<tr><td>proxycheck 风险分</td><td>×0.15 折算</td><td>单一风险来源半价；与匿名标记取较大者，防重复扣分</td></tr>
<tr><td>黑名单命中</td><td>每家 +15，上限 +30</td><td>整段封类只算半家，证据逐家列名；命中 1 家等级封顶「中性」起，2 家「轻微风险」起；住宅原生 IP 未经多源印证时匿名+黑名单合计封顶 10 且不硬抬等级（动态住宅段名单按段收录家宽不等于滥用）</td></tr>
<tr><td>广播 IP</td><td>+10</td><td>RDAP 注册国与定位国不一致；注册国缺失时组织域名国家与定位国不一致作广播推测；都缺失标未检测、不扣分</td></tr>
<tr><td>数据不足封顶</td><td>纯净度最高 85</td><td>住宅/机房类型未知且代理未查、或定位与类型双缺失时封顶；代理已查且类型有判定/推测时，仅定位缺失不封顶。定位源失败时可用运营商/网段名（如 CHINANET-GD）推测归属地并标注推测</td></tr>
</table>
<p><strong>纯净度大数字怎么来的：</strong>纯净度 = 100 − 风险百分比。风险 1% 就是纯净度 99，风险 25% 就是纯净度 75，两个数字是一回事的两种说法。数据不完整时两个数字都带 * 暂定，不会因为没查到就显示满分 100；金色只给数据完整且纯净度 ≥85 的结果。圆环弧长就是纯净度，环下等级：≥95 S 级 · 90–94 A 级 · 80–89 B 级 · 65–79 C 级 · 50–64 D 级 · &lt;50 F 级；暂定时圆环虚线弱化、数字带 *。</p>
<p>分档（风险百分比）：≤15% 极度纯净 · 15–25% 纯净 · 25–40% 中性 · 40–50% 轻微风险 · 50–70% 稍高风险 · &gt;70% 极度风险。置信度按来源数量与是否分歧分高 / 中 / 低；关键信号未检测时分数带 * 暂定，不给「极度纯净」结论。</p>
<p><strong>本站查不到的，先说清：</strong>住宅代理冒充家宽、人工标注 IP 段、蜜罐历史行为、共享人数——免费数据没有这些，页面不会假装能测。无数据源判定时，已知宽带运营商名称/ASN 只作「住宅IP（推测）」，同一运营商也可能含政企或移动用户；机房关键词优先于住宅推测。</p>
</section>

<section class="card panel" id="faq" data-panel="faq" hidden>
<h2 class="sec">常见问题</h2>
<details><summary>纯净度 1% 是什么意思？</summary><p>本站用风险百分比口径，数字越低越纯净。1% 表示几乎没有风险信号被检出，不代表任何平台的封号概率。</p></details>
<details><summary>为什么分数带星号、写着「暂定」？</summary><p>代理/VPN/Tor 等关键信号没查到时（例如站长未配置数据源密钥或当日免费额度用完），分数只是暂定，置信度为低，本站不会把「没查」显示成「极度纯净」。</p></details>
<details><summary>为什么有的项目写「未检测」？</summary><p>数据源没给结论时本站如实标注，不把「查不到」显示成「干净」。Spamhaus 拒绝公共解析器查询，固定标「无法检测」；多数黑名单不支持 IPv6 反查，也会标未检测。</p></details>
<details><summary>住宅 IP 就一定安全吗？</summary><p>不一定。住宅属性只是信号之一，黑名单、匿名出口、共享程度同样影响风控。家宽不等于零风控。</p></details>
<details><summary>支持 IPv6 和域名吗？</summary><p>支持查询 IPv6 的定位、ASN、注册与代理判定；黑名单一项因公开名单多不支持 IPv6 反查，会标未检测。也可以直接输入域名（或粘贴整条网址），本站先用 DNS 解析出 IP 再检测，多个解析地址会列出可点查。</p></details>
<details><summary>AI 连通性检测准吗？</summary><p>它只测你的浏览器能不能连上对方站点。连通不等于账号能用，更不等于流媒体片库解锁；未连通也可能是浏览器插件拦截，页面会如实标注无法区分。</p></details>
<details><summary>出口对照和出口分组是什么？</summary><p>浏览器向几个公开回显服务询问「你看到我的出口 IP 是多少」，按答案分组。出现多个 IP 说明不同连接走了不同出口（分流或 IPv4/IPv6 双栈）。浏览器读不到每个网站各自的出口，本站不编造分流站点数。</p></details>
<details id="promo-info"><summary>广告与合作</summary><p>页面广告位为原生卡片并明确标注，广告不影响任何 IP 的评分与结论。合作方式待站长公布。</p></details>
</section>

<section class="card panel" id="privacy" data-panel="privacy" hidden>
<h2 class="sec">隐私说明</h2>
<p style="margin:0;color:var(--muted);font-size:14px">检测时，你查询的 IP 会发送给数据源；输入域名时，域名会先发送给 Cloudflare DNS 解析服务换取 IP（ipwhois.io、freeipapi.com、ipapi.is、IPQuery、GeoJS、iplocation.net、IP.SB、ip.guide、Shodan、RIPEstat、AlienVault OTX、RDAP 注册服务、公开黑名单 DNS 服务；配置密钥后含 proxycheck.io / IPinfo / IPQualityScore）以获取定位与风险信号。地图底图来自 OpenStreetMap 瓦片服务、国旗图片来自 flagcdn.com，加载时会向其暴露你的访问 IP 与大致定位瓦片坐标。双出口检测会向国内回显服务（网易 CDN、字节 CDN、纯真 zxinc、vore.top、搜狐 cityjson）与国外回显服务（ipify、ipwho.is、ip.sb）与 IPv6 回显服务（api6.ipify.org、v6.ident.me、ipv6.icanhazip.com）发起请求，它们能看到对应连接的出口 IP；国内出口 IP 会发送给本站接口测纯净度。每个 IP 可用各自的眼睛按钮独立隐藏/显示（国内直连 IP 默认隐藏，刷新恢复），只影响页面显示与复制内容，不影响检测本身。连通性/解锁/地区延迟检测由浏览器直连各站点；测速会向 Cloudflare 测速端点（speed.cloudflare.com）下载/上传测速数据、向国内 CDN 回显域名测延迟（只计时不读内容）；上次测速结果只存在你自己的浏览器里；服务状态由本站服务器聚合各家官方状态页；浏览器指纹只在本地计算不上传。本站结果缓存 24 小时以节省免费额度，不出售访客数据，无第三方追踪脚本。WebRTC 与时区检测只在你的浏览器本地进行；查询历史只存在你自己的浏览器里。</p>
</section>

${promoBottomHtml}

<footer>
<div style="margin-bottom:6px;font-size:13.5px">
<a href="https://www.youtube.com/@kejigongxiang" target="_blank" rel="noopener">▶ YouTube 科技共享</a> ·
<a href="https://kjgx668.blogspot.com" target="_blank" rel="noopener">📝 博客</a> ·
<a href="https://kjgx.168668520.xyz/" target="_blank" rel="noopener">🧭 导航站</a>
</div>
<div style="margin-bottom:6px;font-size:13.5px"><a href="/about">关于本站</a> · <a href="/privacy">隐私政策</a></div>
<div style="margin-bottom:6px;font-size:13.5px"><a href="/sponsor">☕ 赞助支持</a> · IP 知识：<a href="/guide/ip-purity">什么是 IP 纯净度</a> · <a href="/guide/residential-vs-datacenter">住宅与机房区别</a> · <a href="/guide/native-ip">原生 IP</a> · <a href="/guide/ip-blacklist">IP 黑名单怎么办</a></div>
<details class="footer-sources"><summary>数据来源与署名（点开）</summary>数据来源：ipwhois.io / freeipapi.com / ipapi.is / IPQuery / GeoJS / iplocation.net / IP.SB / ip.guide / <a href="https://hackmyip.com" target="_blank" rel="noopener">HackMyIP</a> / <a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB-IP</a>（CC BY 4.0）/ reallyfreegeoip / ip2c.org（定位/ASN，12 源并行多数决）· RDAP（注册国/网段）· Shodan InternetDB / RIPEstat / AlienVault OTX / BGPView / Team Cymru（公开扫描/路由/情报）· 公开 DNS 黑名单 25 家（SpamCop、UCEPROTECT、Mailspike、PSBL、s5h、DroneBL、Barracuda、GBUdb、blocklist.de、Anonmails、SORBS、SpamRATS、Hostkarma 等）· proxycheck.io / IPinfo / IPQualityScore / IPdata / IPGeolocation / AbstractAPI / IP2Location / IPure / CleanIP（配置密钥后启用多源交叉投票；IPinfo Lite 数据 CC BY-SA 4.0，署名 <a href="https://ipinfo.io" target="_blank" rel="noopener">IPinfo</a>）· Cloudflare 连接数据 · 地图 © OpenStreetMap contributors<br>
评分防误判与数据源清单借鉴开源项目 <a href="https://github.com/yt1988/ip-quality-test" target="_blank" rel="noopener">ip-quality-test</a>（MIT，Copyright (c) 2026 yt1988）并翻转口径；非商用源 ip-api/AbuseIPDB/SANS 未采用 · IP 纯净度检测 ${VERSION} · 广告与评分独立</details>
</footer>
</div>
<script>
var statusEl=document.getElementById("status");
var errorBox=document.getElementById("errorBox");
var detectingRow=document.getElementById("detectingRow");
var resultEl=document.getElementById("result");
var lastReport=null;
var lastQueryIp="";
// 全局错误可见化（v0.2.2）：JS 报错直接显示在状态区，不再静默卡在「正在自动检测」
window.onerror=function(msg){
  try{
    if(detectingRow)detectingRow.hidden=true;
    statusEl.textContent="页面脚本出错";
    errorBox.style.display="block";
    errorBox.textContent="页面脚本出错："+msg+"。请按 Ctrl+F5 强制刷新；仍出现请截图发给站长。";
  }catch(e){}
  return false;
};
function esc(s){return String(s==null?"未检测":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});}
// 每 IP 独立隐藏/显示（v0.5.5，截图/录屏防泄露）：无全局开关，每个 IP 各自眼睛，
// 状态仅本次会话（刷新恢复默认）；国内/直连 IP 默认隐藏，外国/查询 IP 默认显示。
// 复制复制当前显示版（隐藏时打码版）。
var ipHiddenSet={},ipShownSet={},domIpKnown=null,ipDefaultHiddenSet={};
// v0.7.8：眼睛状态按卡片实例（slot）记，不按 IP 值——同一 IP 出现在国内/国外两卡时各自独立，
// 点一个不连带另一个。默认：domestic 隐藏、foreign 显示（同 IP 也如此）；无 slot 的零散位置退回旧的按 IP 逻辑。
function eyeKey(ip,slot){return slot?("slot:"+slot):("ip:"+String(ip||""));}
function isIpHidden(ip,slot){
  ip=String(ip||"");var k=eyeKey(ip,slot);
  if(ipShownSet[k])return false;
  if(ipHiddenSet[k])return true;
  if(slot==="domestic")return true;
  if(slot==="foreign")return !!ipDefaultHiddenSet[ip]; // v0.9.12 主出口本身是国内 IP 时也默认隐藏
  if(slot)return !!domIpKnown&&ip===domIpKnown||!!ipDefaultHiddenSet[ip];
  if(ipDefaultHiddenSet[ip])return true;
  return !!domIpKnown&&ip===domIpKnown;
}
function toggleIp(ip,slot){
  ip=String(ip||"");if(!ip)return;var k=eyeKey(ip,slot);
  if(isIpHidden(ip,slot)){ipShownSet[k]=1;delete ipHiddenSet[k];}
  else{ipHiddenSet[k]=1;delete ipShownSet[k];}
}
function maskedForm(ip){
  var m=ip.match(/^(\\d+)\\.(\\d+)\\.\\d+\\.\\d+$/);
  if(m)return m[1]+"."+m[2]+".*.*";
  if(ip.indexOf(":")>=0)return ip.split(":")[0]+"::*";
  return ip;
}
function maskIp(ip,slot){
  ip=String(ip||"");
  return isIpHidden(ip,slot)?maskedForm(ip):ip;
}
function maskDomIp(ip){return maskIp(ip,"domestic");}
function maskMaybeDom(ip){return maskIp(ip);}
// v0.9.12 国内 IP 默认隐藏全站一致：渲染分流/回显/历史/WebRTC 前先登记国内 IP，
// 否则分流列表先渲染、domIpKnown 后设置，国内 IP 会全显（站长截图）。
// 与主出口相同的国内回显不登记（全局代理同一出口，外国 IP 照常显示）；
// 主报告定位为 CN 时主出口本身登记（位置头牌/主卡/复制都打码，眼睛逐项显示）。
function registerDomesticIps(report,results){
  try{
    var loc=(report&&report.location)||{};
    var cc=loc.countryCode||(/^[A-Za-z]{2}$/.test(loc.country||"")?loc.country.toUpperCase():null);
    if(report&&report.ip&&cc==="CN")ipDefaultHiddenSet[report.ip]=1;
    if(results&&typeof ECHO_SOURCES!=="undefined")ECHO_SOURCES.forEach(function(src,i){
      if(src[3]==="domestic"&&results[i]&&(!report||results[i]!==report.ip))ipDefaultHiddenSet[results[i]]=1;
    });
  }catch(e){}
}
function maskText(t){
  t=String(t==null?"":t);
  return t.replace(/\\b\\d+\\.\\d+\\.\\d+\\.\\d+\\b/g,function(x){return maskIp(x);})
          .replace(/\\b[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{0,4}){2,}\\b/g,function(x){return maskIp(x);});
}
function eyeBtnHtml(ip,slot){
  var hid=isIpHidden(ip,slot);
  return '<button type="button" class="eye-btn" data-eye-ip="'+esc(ip)+'"'+(slot?' data-eye-slot="'+esc(slot)+'"':"")+' aria-pressed="'+(hid?"true":"false")+
    '" title="'+(hid?"显示这个 IP":"隐藏这个 IP")+'">'+(hid?"👁":"🙈")+"</button>";
}
function syncEyeButtons(){
  if(!document.querySelectorAll)return;
  document.querySelectorAll("[data-eye-ip]").forEach(function(b){
    var ip=b.getAttribute("data-eye-ip"),hid=isIpHidden(ip,b.getAttribute("data-eye-slot")||undefined);
    b.setAttribute("aria-pressed",hid?"true":"false");
    b.title=hid?"显示这个 IP":"隐藏这个 IP";
    if(b.id==="domEye"||b.id==="exitEye")b.textContent=hid?"👁 显示":"🙈 隐藏";
    else b.textContent=hid?"👁":"🙈";
  });
}
function refreshMasked(){
  if(lastReport)render(lastReport,true);
  if(window.__echoFinish)window.__echoFinish();
  try{renderHistory(JSON.parse(localStorage.getItem("ipcheck-history")||"[]"));}catch(e){}
  if(window.__renderWebrtc)window.__renderWebrtc();
  if(window.renderGreeting)renderGreeting();
  syncEyeButtons();
}
if(document.addEventListener)document.addEventListener("click",function(ev){
  var t=ev.target;
  var b=t&&t.closest?t.closest("[data-eye-ip]"):null;
  if(!b)return;
  toggleIp(b.getAttribute("data-eye-ip"),b.getAttribute("data-eye-slot")||undefined);
  refreshMasked();
});
// 主题：默认亮色仪表盘，手动切换深色/亮色后记住（v0.9.7 按钮明示亮色）
(function(){
  var saved=null;try{saved=localStorage.getItem("ipcheck-theme");}catch(e){}
  var dark=saved==="dark";
  function apply(d){
    document.documentElement.setAttribute("data-theme",d?"dark":"light");
    var btn=document.getElementById("themeBtn");
    btn.innerHTML=d?'<span class="theme-ico" aria-hidden="true">☀️</span><span class="theme-txt">亮色</span>':'<span class="theme-ico" aria-hidden="true">🌙</span><span class="theme-txt">深色</span>';
    btn.setAttribute("aria-pressed",d?"true":"false");
    btn.title=d?"切换亮色模式":"切换深色模式";
  }
  apply(dark);
  document.getElementById("themeBtn").addEventListener("click",function(){
    dark=document.documentElement.getAttribute("data-theme")!=="dark";
    apply(dark);
    try{localStorage.setItem("ipcheck-theme",dark?"dark":"light");}catch(e){}
  });
})();
function bandClass(score,provisional){
  if(score==null)return "band-unknown";
  if(provisional&&score<=25)return "band-mid";
  return score<=25?"band-good":score<=50?"band-mid":"band-bad";
}
function scoreColor(score,provisional){
  if(score==null)return "#93aec2";
  if(provisional&&score<=25)return "#f0b23e";
  return score<=25?"#3ecf72":score<=50?"#f0b23e":"#ff6b6b";
}
function chip(text,cls){return '<span class="chip '+(cls||"")+'">'+esc(text)+"</span>";}
// OpenStreetMap 瓦片坐标（Web Mercator）：只拼一张中心瓦片当背景，不加载地图库
function mapTileUrl(lat,lon){
  var z=10,n=Math.pow(2,z);
  var x=Math.floor((lon+180)/360*n);
  var latRad=lat*Math.PI/180;
  var y=Math.floor((1-Math.log(Math.tan(latRad)+1/Math.cos(latRad))/Math.PI)/2*n);
  x=Math.max(0,Math.min(n-1,x));y=Math.max(0,Math.min(n-1,y));
  return "https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png";
}
function purityOf(score,provisional){
  if(score==null)return {value:null,display:"--",gold:false};
  var v=Math.max(0,Math.min(100,100-score));
  return {value:v,display:v+(provisional?"*":""),gold:!provisional&&v>=85};
}
function purityGrade(v){
  if(v==null)return "未检测";
  return v>=95?"S 级":v>=90?"A 级":v>=80?"B 级":v>=65?"C 级":v>=50?"D 级":"F 级";
}
function purityColor(v){
  if(v==null)return "#93aec2";
  return v>=85?"#1d9e4b":v>=75?"#7cc24a":v>=60?"#e0a100":v>=50?"#e67e22":"#d63a3a";
}
function paintPurity(numEl,badgeEl,riskEl,score,provisional,ring){
  var p=purityOf(score,provisional);
  numEl.textContent=p.display;
  numEl.className="num"+(p.gold?" gold":"");
  if(badgeEl){badgeEl.className="purity-badge"+(p.gold?"":" dim");
    badgeEl.textContent="👑 IP 纯净度"+(provisional?"（暂定）":"");}
  if(riskEl)riskEl.textContent=score==null?"风险百分比 未检测":"风险百分比 "+score+"%"+(provisional?"*":"")+" · 越低越纯净";
  if(ring){
    var C=326.73,len=p.value==null?0:C*p.value/100;
    if(ring.arc){ring.arc.setAttribute("stroke-dasharray",len.toFixed(1)+" "+C);
      ring.arc.setAttribute("stroke",purityColor(p.value));}
    if(ring.grade)ring.grade.textContent=purityGrade(p.value);
    if(ring.wrap){ring.wrap.className="purity-ring"+(provisional&&p.value!=null?" provisional":"");
      ring.wrap.setAttribute("aria-label",p.value==null?"IP 纯净度未检测":
        "IP 纯净度 "+p.display+"，"+purityGrade(p.value)+(provisional?"，暂定，数据不完整":""));}
  }
}
function ringEls(wrapId,arcId,gradeId){
  return {wrap:document.getElementById(wrapId),arc:document.getElementById(arcId),grade:document.getElementById(gradeId)};
}
// v0.5.4 大徽标：原生/广播看 RDAP 注册国 vs 定位国，住宅/机房看数据源或启发式（推测必标注）
function paintAttrBadges(nativeEl,typeEl,r,withLabel){
  var lp=withLabel===false?"":null;
  var flags=(r&&r.flags)||{},net=(r&&r.network)||{},reg=(r&&r.registration)||{},loc=(r&&r.location)||{};
  if(nativeEl){
    if(flags.native===true){nativeEl.className="attr-badge attr-good";nativeEl.innerHTML=(lp===null?"<small>IP来源</small>":"")+"原生IP"+(flags.nativeInferred?'<span class="guess">推测</span>':"");
      nativeEl.title=flags.nativeInferred?"定位为运营商/网段名推测，注册国与推测定位国一致（推测，非权威判定）":"RDAP 注册国与定位国一致"+(reg.regCountry?"（"+reg.regCountry+"）":"");}
    else if(flags.broadcast===true){nativeEl.className="attr-badge attr-warn";nativeEl.innerHTML=(lp===null?"<small>IP来源</small>":"")+"广播IP";
      nativeEl.title="RDAP 注册国 "+(reg.regCountry||"?")+" 与定位国 "+(loc.countryCode||"?")+" 不一致";}
    else{nativeEl.className="attr-badge attr-unknown";nativeEl.innerHTML=(lp===null?"<small>IP来源</small>":"")+"未检测";
      nativeEl.title="注册国或定位国缺失，无法判定原生/广播，不猜";}
  }
  if(typeEl){
    var t=net.type||"";
    var guess=(net.typeInferred||t.indexOf("疑似")>=0||t.indexOf("启发式")>=0||t.indexOf("推测")>=0)?'<span class="guess">推测</span>':"";
    if(t.indexOf("移动")>=0){typeEl.className="attr-badge attr-mobile";typeEl.innerHTML=(lp===null?"<small>IP属性</small>":"")+"移动IP"+guess;}
    else if(t.indexOf("住宅")>=0){typeEl.className="attr-badge attr-good";typeEl.innerHTML=(lp===null?"<small>IP属性</small>":"")+"住宅IP"+guess;}
    else if(t.indexOf("机房")>=0){typeEl.className="attr-badge attr-bad";typeEl.innerHTML=(lp===null?"<small>IP属性</small>":"")+"机房IP"+guess;}
    else{typeEl.className="attr-badge attr-unknown";typeEl.innerHTML=(lp===null?"<small>IP属性</small>":"")+"未检测";}
    typeEl.title=net.typeEvidence?("判定依据："+net.typeEvidence):t?("判定依据："+t+(guess?"（启发式/推测，非权威判定）":"")):"无明确数据，不冒充住宅";
  }
}
function paintSummary(r,provisional,verdictLabel){
  var star=provisional?"*":"";
  var purity=r.score==null?null:Math.max(0,Math.min(100,100-r.score));
  var total=(r.deductions||[]).reduce(function(a,d){return a+(d.points||0);},0);
  var unk=(r.unknowns||[]);
  var main=purity==null?"未检测":purity+star;
  var html='<div class="rs-purity">'+main+' <small>IP 纯净度'+(purity==null?"":" · "+purityGrade(purity))+'</small></div>'+
    '<div class="rs-lines">风险百分比 <b>'+(r.score==null?"未检测":r.score+"%"+star)+'</b>（'+esc(verdictLabel||r.band||"未检测")+'）<br>'+
    '合计扣分 <b>+'+total+'</b> · 共 '+(r.deductions||[]).length+' 项'+(provisional?' · <b>暂定</b>，关键信号未检测':'')+'</div>'+
    '<div class="rs-unknown">未检测项：'+(unk.length?esc(unk.join("、")):"无")+'</div>';
  ["dedSummary","blSummary","unkSummary"].forEach(function(id){
    var el=document.getElementById(id);if(el)el.innerHTML=html;
  });
}
// v0.9.15 纯净度条（参考比例 30/20/20/10/10/10）：标点落在纯净度值（100-风险），
// 当前分段标签高亮；头牌与详情共用同一套画法
function purityBand(purity){
  if(purity<30)return{index:0,label:"高风险",color:"#e5392e"};
  if(purity<50)return{index:1,label:"中风险",color:"#f57c00"};
  if(purity<70)return{index:2,label:"低风险",color:"#c49000",darkText:true};
  if(purity<80)return{index:3,label:"正常",color:"#6aa832",darkText:true};
  if(purity<90)return{index:4,label:"纯净",color:"#43a047"};
  return{index:5,label:"极度纯净",color:"#16803c"};
}
function paintPurityBar(markerId,bubbleId,dotId,labelsId,score,provisional){
  var m=document.getElementById(markerId);if(!m)return;
  var labels=document.getElementById(labelsId);
  function clearLabels(){if(labels&&labels.children)for(var i=0;i<labels.children.length;i++){labels.children[i].className="";labels.children[i].style.color="";}}
  if(score==null){m.hidden=true;clearLabels();return;}
  var risk=Math.max(0,Math.min(100,score));
  var purity=100-risk;
  var band=purityBand(purity);
  var star=provisional?"*":"";
  m.hidden=false;
  m.className="scale-marker"+(provisional?" prov":"")+(purity<14?" edge-l":purity>86?" edge-r":"");
  m.style.left=purity+"%";
  var b=document.getElementById(bubbleId);
  b.innerHTML="纯净度 "+purity+star+" <small>· 风险 "+risk+"%"+star+"</small>";
  b.style.background=band.color;b.style.color=provisional?band.color:(band.darkText?"#1a1a1a":"#fff");b.style.borderColor=provisional?band.color:"#fff";
  var d=document.getElementById(dotId);d.style.background="var(--surface)";d.style.borderColor=band.color;
  clearLabels();
  if(labels&&labels.children&&labels.children[band.index]){labels.children[band.index].className="active";labels.children[band.index].style.color=band.color;}
  m.setAttribute("aria-label","纯净度 "+purity+star+"（"+band.label+"），风险百分比 "+risk+"%"+star+(provisional?"，暂定":""));
  if(m.classList){m.classList.remove("pop");void m.offsetWidth;m.classList.add("pop");}
}
function paintScaleMarker(score,provisional){paintPurityBar("scaleMarker","scaleBubble","scaleDot","purityLabels",score,provisional);}
// v0.9.11 纯净度条同步主报告到 IP 位置头牌底部
function paintLocPurityBar(score,provisional){paintPurityBar("locScaleMarker","locScaleBubble","locScaleDot","locPurityLabels",score,provisional);}
// v0.9.25 中文位置：国家名 Intl.DisplayNames(zh-CN) 按 countryCode 转，省/市常用词典，未收录保留英文原文不编
var ZH_PLACE={"tuscany":"托斯卡纳","florence":"佛罗伦萨","milan":"米兰","lombardy":"伦巴第","lombardia":"伦巴第","rome":"罗马","naples":"那不勒斯","turin":"都灵","venice":"威尼斯","bologna":"博洛尼亚","genoa":"热那亚","palermo":"巴勒莫","north holland":"北荷兰省","south holland":"南荷兰省","noord-holland":"北荷兰省","zuid-holland":"南荷兰省","amsterdam":"阿姆斯特丹","rotterdam":"鹿特丹","the hague":"海牙","utrecht":"乌得勒支","eindhoven":"埃因霍温","kowloon":"九龙","hong kong":"香港","new territories":"新界","guangdong":"广东","guangzhou":"广州","jieyang":"揭阳","shenzhen":"深圳","shanghai":"上海","beijing":"北京","zhejiang":"浙江","hangzhou":"杭州","jiangsu":"江苏","nanjing":"南京","sichuan":"四川","chengdu":"成都","hubei":"湖北","wuhan":"武汉","fujian":"福建","xiamen":"厦门","shandong":"山东","qingdao":"青岛","henan":"河南","zhengzhou":"郑州","hunan":"湖南","changsha":"长沙","anhui":"安徽","hefei":"合肥","liaoning":"辽宁","dalian":"大连","shaanxi":"陕西","xi'an":"西安","chongqing":"重庆","tianjin":"天津","taipei":"台北","taichung":"台中","kaohsiung":"高雄","tokyo":"东京","osaka":"大阪","kyoto":"京都","nagoya":"名古屋","fukuoka":"福冈","sapporo":"札幌","yokohama":"横滨","kobe":"神户","seoul":"首尔","busan":"釜山","incheon":"仁川","singapore":"新加坡","bangkok":"曼谷","kuala lumpur":"吉隆坡","jakarta":"雅加达","manila":"马尼拉","hanoi":"河内","ho chi minh city":"胡志明市","california":"加利福尼亚州","los angeles":"洛杉矶","san francisco":"旧金山","san jose":"圣何塞","new york":"纽约","texas":"得克萨斯州","dallas":"达拉斯","houston":"休斯敦","austin":"奥斯汀","washington":"华盛顿","seattle":"西雅图","oregon":"俄勒冈州","portland":"波特兰","illinois":"伊利诺伊州","chicago":"芝加哥","virginia":"弗吉尼亚州","ashburn":"阿什本","florida":"佛罗里达州","miami":"迈阿密","georgia":"佐治亚州","atlanta":"亚特兰大","arizona":"亚利桑那州","phoenix":"凤凰城","nevada":"内华达州","las vegas":"拉斯维加斯","colorado":"科罗拉多州","denver":"丹佛","ohio":"俄亥俄州","pennsylvania":"宾夕法尼亚州","massachusetts":"马萨诸塞州","boston":"波士顿","new jersey":"新泽西州","north carolina":"北卡罗来纳州","south carolina":"南卡罗来纳州","michigan":"密歇根州","detroit":"底特律","minnesota":"明尼苏达州","utah":"犹他州","salt lake city":"盐湖城","london":"伦敦","england":"英格兰","scotland":"苏格兰","wales":"威尔士","manchester":"曼彻斯特","paris":"巴黎","frankfurt":"法兰克福","berlin":"柏林","munich":"慕尼黑","hamburg":"汉堡","madrid":"马德里","barcelona":"巴塞罗那","zurich":"苏黎世","vienna":"维也纳","warsaw":"华沙","prague":"布拉格","budapest":"布达佩斯","stockholm":"斯德哥尔摩","oslo":"奥斯陆","copenhagen":"哥本哈根","helsinki":"赫尔辛基","dublin":"都柏林","brussels":"布鲁塞尔","lisbon":"里斯本","athens":"雅典","istanbul":"伊斯坦布尔","moscow":"莫斯科","kyiv":"基辅","toronto":"多伦多","vancouver":"温哥华","montreal":"蒙特利尔","ontario":"安大略省","quebec":"魁北克省","british columbia":"不列颠哥伦比亚省","sydney":"悉尼","melbourne":"墨尔本","brisbane":"布里斯班","perth":"珀斯","auckland":"奥克兰","mumbai":"孟买","delhi":"德里","new delhi":"新德里","bangalore":"班加罗尔","bengaluru":"班加罗尔","hyderabad":"海得拉巴","chennai":"金奈","dubai":"迪拜","tel aviv":"特拉维夫","sao paulo":"圣保罗","mexico city":"墨西哥城","buenos aires":"布宜诺斯艾利斯","santiago":"圣地亚哥","johannesburg":"约翰内斯堡","cairo":"开罗"};
var ZH_COUNTRY_ALIAS={"hong kong":"HK","macau":"MO","macao":"MO","taiwan":"TW","china":"CN","japan":"JP","south korea":"KR","korea":"KR","singapore":"SG","united states":"US","united states of america":"US","united kingdom":"GB","germany":"DE","france":"FR","netherlands":"NL","the netherlands":"NL","italy":"IT","spain":"ES","canada":"CA","australia":"AU","india":"IN","russia":"RU","vietnam":"VN","thailand":"TH","malaysia":"MY","indonesia":"ID","philippines":"PH","brazil":"BR","mexico":"MX","turkey":"TR","poland":"PL","sweden":"SE","norway":"NO","denmark":"DK","finland":"FI","ireland":"IE","belgium":"BE","switzerland":"CH","austria":"AT","portugal":"PT","greece":"GR","czechia":"CZ","czech republic":"CZ","hungary":"HU","romania":"RO","bulgaria":"BG","ukraine":"UA","new zealand":"NZ","south africa":"ZA","egypt":"EG","israel":"IL","united arab emirates":"AE","saudi arabia":"SA","argentina":"AR","chile":"CL","colombia":"CO","peru":"PE"};
function zhName(s){if(!s)return "";var k=String(s).trim().toLowerCase();return ZH_PLACE[k]||s;}
function zhCountry(loc){loc=loc||{};var cc=loc.countryCode||(/^[A-Za-z]{2}$/.test(loc.country||"")?loc.country.toUpperCase():ZH_COUNTRY_ALIAS[String(loc.country||"").trim().toLowerCase()]||null);if(cc){var shortZh={HK:"香港",MO:"澳门",TW:"台湾"}[String(cc).toUpperCase()];if(shortZh)return shortZh;try{var n=new Intl.DisplayNames(["zh-CN"],{type:"region"}).of(String(cc).toUpperCase());if(n&&n!==cc)return n;}catch(e){}}return zhName(loc.country);}
function zhPlace(loc,sep){loc=loc||{};var parts=[zhCountry(loc),zhName(loc.region),zhName(loc.city)].filter(Boolean);var out=[];parts.forEach(function(p){if(out.indexOf(p)<0)out.push(p);});return out.join(sep||" · ");}
function zhCity(loc){loc=loc||{};return zhName(loc.city||loc.region)||zhCountry(loc);}
// v0.9.3 层级第一位：IP 位置大字 + 多源一致计数（真实 locationSources 统计，不编）
function renderLocHero(r,loc,cc,flagImgHtml){
  var place=zhPlace(loc);
  document.getElementById("locHeroLabel").textContent="📍 IP 位置 · "+(r.domain?"查询的域名":lastQueryIp?"查询的 IP":"当前出口");
  document.getElementById("locHeroPlace").textContent=place||"归属地未检测";
  document.getElementById("locHeroFlag").innerHTML=flagImgHtml(28);
  document.getElementById("locHeroIp").textContent=r.ip?maskIp(r.ip,"foreign"):"";
  var lhe=document.getElementById("locHeroEye");if(lhe)lhe.innerHTML=r.ip?eyeBtnHtml(r.ip,"foreign"):"";
  var net=r.network||{};
  document.getElementById("locHeroIsp").textContent=[net.org,net.asn].filter(Boolean).join(" · ");
  var ls=(r.locationSources||[]).filter(function(e){return !e.registration&&e.countryCode;});
  var agree=cc?ls.filter(function(e){return String(e.countryCode).toUpperCase()===cc;}).length:0;
  var cons=document.getElementById("locHeroConsensus");
  if(ls.length&&cc){
    cons.textContent=agree+"/"+ls.length+" 家定位源一致"+(r.locationDisagreement?"（有分歧，多数决）":"");
    cons.className="loc-consensus"+(agree<ls.length?" warn":"");
  }else{
    cons.textContent=place?"定位来源："+(loc.source||"推测"):"定位源无结果，未检测";
    cons.className="loc-consensus warn";
  }
}
function render(r,light){
  lastReport=r;registerDomesticIps(r,null);
  if(!lastQueryIp&&r.ip&&r.ip.indexOf(":")<0)window.__v4Report=r; // v0.8.4 自动检测的 IPv4 出口，IPv6 提升主卡后作次要行
  resultEl.hidden=false;
  var loc=r.location||{},net=r.network||{},flags=r.flags||{},reg=r.registration||{};
  // 前端兜底（v0.3.2）：旧缓存报告可能没有 provisional 字段；代理未查且低分时绝不显示「极度纯净」
  var provisional=!!r.provisional||(flags.proxy==null&&r.score!=null&&r.score<=25);
  var verdictLabel=provisional&&r.score!=null&&r.score<=25?"暂定 · 数据不完整":(r.verdictLabel||r.band||"未检测");
  document.getElementById("exitLabel").textContent=r.domain?"查询的域名":lastQueryIp?"查询的 IP":(r.ip&&r.ip.indexOf(":")>=0?"主出口 · IPv6 服务器直连（优先显示）":"主出口 · 服务器直连");
  document.getElementById("overviewCap").textContent=r.domain?r.domain+" → "+maskIp(r.ip):lastQueryIp?"查询对象与风险评分（出口对照为浏览器回显）":"当前出口与风险评分（服务器直连 IP，回显仅作分流对照）";
  var dl=document.getElementById("domainLine");
  if(r.domain){
    dl.hidden=false;
    var others=(r.addresses||[]).filter(function(a){return a!==r.ip;});
    dl.innerHTML="🌐 "+esc(r.domain)+" → "+esc(maskIp(r.ip))+
      (others.length?"<br><span style='font-size:12px;opacity:.85'>其他解析地址（点查）："+others.map(function(a,ai){
        return '<button type="button" class="copy-btn" data-ip-addr="'+esc(a)+'">'+esc(maskIp(a,"addr"+ai))+"</button> "+eyeBtnHtml(a,"addr"+ai);
      }).join(" ")+"</span>":"");
    dl.querySelectorAll("[data-ip-addr]").forEach(function(b){
      b.addEventListener("click",function(){
        document.getElementById("ipInput").value=b.getAttribute("data-ip-addr");
        query(b.getAttribute("data-ip-addr"));
      });
    });
  }else{dl.hidden=true;dl.innerHTML="";}
  paintPurity(document.getElementById("scoreNum"),document.getElementById("purityBadge"),document.getElementById("scoreRisk"),r.score,provisional,ringEls("scoreRing","scoreRingArc","scoreGrade"));
  var band=document.getElementById("bandChip");
  band.textContent=verdictLabel;
  band.className="band-chip "+bandClass(r.score,provisional);
  var prov=document.getElementById("provBadge");
  if(provisional){
    prov.style.display="block";
    prov.textContent="数据不完整 · 分数暂定"+((r.provisionalReasons||[]).length?"（"+r.provisionalReasons.join("、")+"）":"（代理/VPN 未检测）");
  }else{prov.style.display="none";}
  document.getElementById("confidence").textContent=r.confidence||(provisional?"低":"-");
  document.getElementById("dataState").textContent=r.local?"本地地址":r.degraded?(flags.proxy==null?"降级（代理/VPN 未检测）":"部分数据未检测"):"完整";
  paintAttrBadges(document.getElementById("exitAttrNative"),document.getElementById("exitAttrType"),r);
  paintAttrBadges(document.getElementById("infoAttrNative"),document.getElementById("infoAttrType"),r,false);
  paintScaleMarker(r.score,provisional);
  paintLocPurityBar(r.score,provisional);
  paintSummary(r,provisional,verdictLabel);
  var flagEmoji=function(cc){if(!cc||cc.length!==2)return "";cc=cc.toUpperCase();return String.fromCodePoint(0x1F1E6+cc.charCodeAt(0)-65,0x1F1E6+cc.charCodeAt(1)-65);};
  // 国家代码兜底（v0.3.2）：旧报告 location 可能只有 country="HK" 或英文国名、没有 countryCode
  var ccAlias={"hong kong":"HK","macau":"MO","macao":"MO","taiwan":"TW","china":"CN","japan":"JP","south korea":"KR","korea":"KR","singapore":"SG","united states":"US","united kingdom":"GB","germany":"DE","france":"FR","netherlands":"NL","canada":"CA","australia":"AU","india":"IN","russia":"RU","vietnam":"VN","thailand":"TH","malaysia":"MY","indonesia":"ID","philippines":"PH"};
  var cc=loc.countryCode||(/^[A-Za-z]{2}$/.test(loc.country||"")?loc.country.toUpperCase():ccAlias[String(loc.country||"").trim().toLowerCase()]||null);
  var flag=flagEmoji(cc);
  var flagImgHtml=function(w){return cc?'<img src="https://flagcdn.com/w80/'+esc(cc.toLowerCase())+'.png" alt="'+esc(cc)+'" style="width:'+w+'px;height:auto;border-radius:4px;vertical-align:middle;box-shadow:0 1px 4px rgba(0,0,0,.25)" onerror=this.remove()>':"";};
  document.getElementById("ipBig").textContent=r.ip?maskIp(r.ip,"foreign"):"-";
  document.getElementById("flagImg").innerHTML=flagImgHtml(40);
  var place=zhPlace(loc);
  document.getElementById("exitLoc").textContent=place?(flag?flag+" ":"")+place:"归属地未检测";
  renderLocHero(r,loc,cc,flagImgHtml);
  document.getElementById("exitIsp").textContent=[net.org,net.asn].filter(Boolean).join(" · ")||"运营商未检测";
  // 地图背景：有可信经纬度才加载 OSM 瓦片并显示署名，没有就保持渐变
  var mapEl=document.getElementById("exitMap");
  var attrEl=document.getElementById("mapAttr");
  if(typeof loc.latitude==="number"&&typeof loc.longitude==="number"){
    mapEl.style.backgroundImage="url("+mapTileUrl(loc.latitude,loc.longitude)+")";
    attrEl.hidden=false;
  }else{
    mapEl.style.backgroundImage="";
    attrEl.hidden=true;
  }
  var chips=[];
  if(flags.proxy===true)chips.push(chip("代理","bad"));else if(flags.proxy===false)chips.push(chip("非代理","good"));else chips.push(chip("代理 未检测"));
  if(flags.vpn===true)chips.push(chip("VPN","bad"));else if(flags.vpn===false)chips.push(chip("非 VPN","good"));else chips.push(chip("VPN 未检测"));
  if(flags.tor===true)chips.push(chip("Tor 出口","bad"));else if(flags.tor===false)chips.push(chip("非 Tor","good"));else chips.push(chip("Tor 未检测"));
  var blHits=(r.blacklists||[]).filter(function(b){return b.status==="hit";}).length;
  chips.push(blHits?chip("黑名单命中 "+blHits+" 家","bad"):chip("黑名单未命中","good"));
  document.getElementById("chips").innerHTML=chips.join("");
  var cells=[
    ["归属地",zhPlace(loc," / ")||"未检测",flagImgHtml(22)],
    ["ASN / 运营商",[net.asn,net.org].filter(Boolean).join(" · ")||"未检测"],
    ["网络类型",net.type||"未检测"],
    ["注册国 / 网段",[reg.regCountry,reg.netName].filter(Boolean).join(" · ")||"未检测"],
    ["时区",loc.timezone||"未检测"],
    ["上游风险分",flags.upstreamRisk==null?"未检测":flags.upstreamRisk+" / 100"],
    ["检测时间",r.checkedAt?new Date(r.checkedAt).toLocaleString():"未检测"],
    ["数据来源",(r.sources||[]).join("、")||"未检测"]
  ];
  document.getElementById("infoGrid").innerHTML=cells.map(function(x){
    return '<div class="info-cell"><span>'+esc(x[0])+"</span><b>"+(x[2]?x[2]+" ":"")+esc(x[1])+"</b></div>";
  }).join("");
  var ls=r.locationSources||[];
  document.getElementById("locSources").innerHTML=ls.length?'<div style="font-weight:700;margin-bottom:4px">位置（多源）'+(r.locationDisagreement?' <span style="color:#e67e22;font-size:12px">源间分歧，多数决，判广播推测</span>':"")+"</div>"+ls.map(function(e){
    var ecc=e.countryCode&&/^[A-Za-z]{2}$/.test(e.countryCode)?e.countryCode.toUpperCase():null;
    var place=zhPlace(e," / ");
    return '<div class="loc-src-row"><span class="loc-src-name">'+esc(e.source)+"</span>"+
      (ecc?'<img src="https://flagcdn.com/w80/'+esc(ecc.toLowerCase())+'.png" alt="'+esc(ecc)+'" style="width:20px;height:auto;border-radius:3px" onerror=this.remove()>':"")+
      "<span>"+esc(place||"未检测")+"</span>"+(e.majority&&!e.registration?'<span class="loc-src-major">多数决</span>':"")+"</div>";
  }).join(""):"";

  var cl=r.checklist||[];
  document.getElementById("checklist").innerHTML=cl.map(function(sec){
    return '<div style="font-weight:700;margin:12px 0 4px">'+esc(sec.section)+"</div>"+(sec.rows||[]).map(function(row){
      return '<div class="loc-src-row"><span class="loc-src-name">'+esc(row.label)+"</span><span><b>"+esc(maskText(row.value))+"</b>"+
        (row.evidence?' <span style="color:var(--muted);font-size:12px">'+esc(maskText(row.evidence))+"</span>":"")+"</span></div>";
    }).join("");
  }).join("");
  var sc=r.scenarios||[];
  document.getElementById("scenarios").innerHTML=sc.length?'<div style="font-weight:700;margin:12px 0 4px">场景适用（推测，不承诺注册成功/解锁）</div>'+sc.map(function(x){
    return '<div class="loc-src-row"><span class="loc-src-name">'+esc(x.name)+"</span><span><b>"+esc(x.level)+'</b> <span style="color:var(--muted);font-size:12px">'+esc(x.reason)+"</span></span></div>";
  }).join(""):"";
  var ded=r.deductions||[];
  document.getElementById("deductions").innerHTML=ded.length?
    ded.map(function(d){
      return '<div class="ded-row"><span class="ded-pts">+'+d.points+'</span><div class="ded-main"><b>'+esc(d.item)+"</b><p>"+esc(maskText(d.evidence))+"</p></div></div>";
    }).join(""):
    '<div class="no-ded">未检出扣分项。'+(provisional?"但关键信号未检测，这不等于干净，分数为暂定。":"未检测项见下方清单。")+"</div>";
  document.getElementById("blGrid").innerHTML=(r.blacklists||[]).map(function(b){
    var cls=b.status==="hit"?"bl-hit":b.status==="miss"?"bl-ok":"bl-unknown";
    var txt=b.status==="hit"?"命中":b.status==="miss"?"未命中":b.status==="unable"?"无法检测":"未检测";
    return '<div class="bl-cell"><b>'+esc(b.name)+'</b><span class="'+cls+'">'+txt+"</span>"+
      (b.note?'<div style="font-size:12px;color:var(--muted)">'+esc(b.note)+"</div>":"")+"</div>";
  }).join("")||'<div class="bl-cell"><b>黑名单</b><span class="bl-unknown">未检测</span></div>';
  document.getElementById("unknowns").innerHTML=(r.unknowns||[]).length?
    r.unknowns.map(function(u){return chip(u);}).join(""):chip("无","good");
  if(!light)checkEnv(r);
  runEnvConsistency(r);
  if(window.renderGreeting)renderGreeting();
  if(!light){saveHistory(r.domain||r.ip);runProbes();runEcho(r,!!window.__forceEcho);window.__forceEcho=false;}
  var ee=document.getElementById("exitEye");
  if(ee&&r.ip){ee.setAttribute("data-eye-ip",r.ip);ee.setAttribute("data-eye-slot","foreign");}
  syncEyeButtons();
}
// ===== WebRTC 详细检测（v0.5.7）：ICE 候选收集 + 与 HTTP 出口对比，本地进行 =====
var rtcState={status:"idle",candidates:[],error:""};
var rtcLocCache={},rtcLocPending={};
function rtcIsPrivate(ip){
  var m=/^(\\d+)\\.(\\d+)\\./.exec(ip||"");
  if(m){var a=+m[1],b=+m[2];return a===10||a===127||a===0||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===169&&b===254)||(a===100&&b>=64&&b<=127);}
  var v=String(ip||"").toLowerCase();
  return v==="::1"||v.indexOf("fe8")===0||v.indexOf("fe9")===0||v.indexOf("fea")===0||v.indexOf("feb")===0||v.indexOf("fc")===0||v.indexOf("fd")===0;
}
function rtcParseCandidate(line){
  // candidate:foundation component protocol priority address port typ type ...
  var t=String(line||"").trim().split(/\\s+/);
  if(t.length<8||t[2]==null)return null;
  var addr=t[4],proto=String(t[2]||"").toLowerCase(),typ="";
  for(var i=6;i<t.length-1;i++)if(t[i]==="typ")typ=t[i+1];
  var isMdns=/\\.local$/i.test(addr);
  var isIp=/^\\d+\\.\\d+\\.\\d+\\.\\d+$/.test(addr)||addr.indexOf(":")>=0;
  if(!isMdns&&!isIp)return null;
  var family=addr.indexOf(":")>=0?6:4;
  var priv=!isMdns&&rtcIsPrivate(addr);
  var kind=isMdns?"mdns":priv?"private":typ==="relay"?"relay":"public";
  var typeLabel=isMdns?"mDNS 隐藏":priv?"内网（host）":typ==="relay"?"公网（中继）":typ==="host"?"公网（host）":"公网（STUN）";
  return {ip:addr,proto:proto,typ:typ,family:family,kind:kind,typeLabel:typeLabel,
    protoLabel:(isMdns?"—":"IPv"+family+" · "+proto.toUpperCase())};
}
function rtcHttpExits(){
  var out={4:null,6:null};
  function take(ip){if(!ip)return;var f=ip.indexOf(":")>=0?6:4;if(!out[f])out[f]=ip;}
  if(lastReport)take(lastReport.ip);
  var res=window.__echoResults||[];
  ECHO_SOURCES.forEach(function(s,i){if(s[3]==="foreign")take(res[i]);});
  return out;
}
function rtcFlag(cc){
  return cc?'<img class="rtc-flag" src="https://flagcdn.com/w80/'+esc(String(cc).toLowerCase())+'.png" alt="'+esc(cc)+'" onerror=this.remove()> ':"";
}
function rtcLocText(c){
  if(c.kind==="mdns")return "—";
  if(c.kind==="private")return "内网地址";
  var r=rtcLocCache[c.ip];
  if(r===undefined)return "查询中…";
  if(!r)return "未检测";
  var loc=r.location||{};
  var place=zhPlace({country:loc.country,countryCode:loc.countryCode,city:loc.city||loc.region});
  return rtcFlag(loc.countryCode)+esc(place||"未检测");
}
function rtcFetchLoc(c){
  if(c.kind!=="public"&&c.kind!=="relay")return;
  if(rtcLocCache[c.ip]!==undefined||rtcLocPending[c.ip])return;
  var known=null;
  if(lastReport&&lastReport.ip===c.ip)known=lastReport;
  else if(typeof domReport!=="undefined"&&domReport&&domReport.ip===c.ip)known=domReport;
  if(known){rtcLocCache[c.ip]=known;markRtcDomestic(c.ip,known);return;}
  rtcLocPending[c.ip]=1;
  fetch("/api/check?ip="+encodeURIComponent(c.ip),{cache:"no-store"})
    .then(function(r){return r.json();})
    .then(function(r){rtcLocCache[c.ip]=(r&&r.ok)?r:null;if(r&&r.ok)markRtcDomestic(c.ip,r);})
    .catch(function(){rtcLocCache[c.ip]=null;})
    .then(function(){delete rtcLocPending[c.ip];renderWebrtcPanel();});
}
function markRtcDomestic(ip,r){
  var cc=r&&r.location&&r.location.countryCode;
  if(cc==="CN"||(domIpFound&&ip===domIpFound))ipDefaultHiddenSet[ip]=1; // 国内候选默认打码
}
function renderWebrtcPanel(){
  var vEl=document.getElementById("rtcVerdict"),sEl=document.getElementById("rtcSummary"),
      tEl=document.getElementById("rtcTableBody"),btn=document.getElementById("rtcRerun");
  if(!vEl||!sEl||!tEl)return;
  if(btn){btn.disabled=rtcState.status==="running";btn.textContent=rtcState.status==="running"?"检测中…":"重新检测";}
  var exits=rtcHttpExits();
  var cands=rtcState.candidates.slice();
  var pub=cands.filter(function(c){return c.kind==="public"||c.kind==="relay";});
  var mdns=cands.filter(function(c){return c.kind==="mdns";});
  var priv=cands.filter(function(c){return c.kind==="private";});
  function statusOf(c){
    if(c.kind==="mdns"||c.kind==="private")return {cls:"rtc-na",txt:c.kind==="mdns"?"已隐藏":"内网"};
    var http=exits[c.family];
    if(http&&http===c.ip)return {cls:"rtc-same",txt:"与 HTTP 出口相同"};
    return {cls:"rtc-diff",txt:"与 HTTP 出口不同"};
  }
  var diff=pub.filter(function(c){return statusOf(c).cls==="rtc-diff";});
  if(rtcState.status==="running"){
    vEl.className="rtc-verdict rtc-unknown";
    vEl.innerHTML='<span class="rtc-ico">⏳</span><div><b>正在检测…</b><p>向多个 STUN 服务器收集候选地址，只在你的浏览器本地进行。</p></div>';
  }else if(rtcState.status==="error"||rtcState.status==="empty"){
    vEl.className="rtc-verdict rtc-unknown";
    vEl.innerHTML='<span class="rtc-ico">❔</span><div><b>未能检测</b><p>'+esc(rtcState.error||"未收集到候选地址，浏览器可能已禁用或拦截 WebRTC。这不等于没有泄漏，只是这次测不出来。")+"</p></div>";
  }else if(diff.length){
    vEl.className="rtc-verdict rtc-leak";
    vEl.innerHTML='<span class="rtc-ico">⚠️</span><div><b>检测到 WebRTC 泄漏</b><p>发现 '+diff.length+' 个与 HTTP 出口不同的公网候选（'+
      diff.map(function(c){return esc(maskIp(c.ip));}).join("、")+
      '），WebRTC 可能暴露了代理之外的真实出口；如果是有意的 UDP 分流/直连，可忽略。'+
      (diff.some(function(c){return c.family===6&&!exits[6];})?"其中的 IPv6 候选没有对应的 HTTP IPv6 出口，通常说明代理没有接管 IPv6。":"")+"</p></div>";
  }else if(rtcState.status==="done"){
    vEl.className="rtc-verdict rtc-ok";
    vEl.innerHTML='<span class="rtc-ico">✅</span><div><b>未检测到 WebRTC 泄漏</b><p>公网候选与 HTTP 出口一致（或只有 mDNS 隐藏的本地地址），WebRTC 没有暴露代理之外的出口。</p></div>';
  }
  function exitRow(label,ip){
    if(!ip)return '<div class="rtc-row"><span>'+label+'</span><b>未获取</b></div>';
    var r=(lastReport&&lastReport.ip===ip)?lastReport:(rtcLocCache[ip]||null);
    var cc=r&&r.location&&r.location.countryCode;
    return '<div class="rtc-row"><span>'+label+'</span><b>'+rtcFlag(cc)+esc(maskIp(ip))+"</b>"+eyeBtnHtml(ip)+"</div>";
  }
  sEl.innerHTML=exitRow("HTTP 出口 IPv4",exits[4])+exitRow("HTTP 出口 IPv6",exits[6])+
    '<div class="rtc-row"><span>公网候选</span><b>'+pub.length+'</b></div>'+
    '<div class="rtc-row"><span>mDNS 隐藏的本地地址</span><b>'+mdns.length+'</b></div>'+
    '<div class="rtc-row"><span>暴露的内网地址</span><b>'+(priv.length?priv.map(function(c){return esc(maskIp(c.ip));}).join("、"):"无")+"</b></div>";
  var order={public:0,relay:0,private:1,mdns:2};
  cands.sort(function(a,b){
    var da=statusOf(a).cls==="rtc-diff"?0:1,db=statusOf(b).cls==="rtc-diff"?0:1;
    return da-db||order[a.kind]-order[b.kind];
  });
  if(!cands.length){
    tEl.innerHTML='<tr><td colspan="6" style="color:var(--muted)">'+(rtcState.status==="running"?"检测中…":"没有候选地址")+"</td></tr>";
  }else{
    tEl.innerHTML=cands.map(function(c,i){
      var st=statusOf(c);
      var addr=c.kind==="mdns"?esc(c.ip):esc(maskIp(c.ip,"rtc"+i))+" "+eyeBtnHtml(c.ip,"rtc"+i);
      return "<tr><td>"+(i+1)+'</td><td class="rtc-ip">'+addr+"</td><td>"+esc(c.typeLabel)+"</td><td>"+
        esc(c.protoLabel)+"</td><td>"+rtcLocText(c)+'</td><td><span class="rtc-badge '+st.cls+'">'+st.txt+"</span></td></tr>";
    }).join("");
  }
  pub.forEach(rtcFetchLoc);
  syncEyeButtons();
}
window.__renderWebrtc=renderWebrtcPanel;
function runWebrtc(){
  if(rtcState.status==="running")return;
  rtcState={status:"running",candidates:[],error:""};
  renderWebrtcPanel();
  var seen={};
  try{
    var pc=new RTCPeerConnection({iceServers:[
      {urls:"stun:stun.l.google.com:19302"},
      {urls:"stun:stun1.l.google.com:19302"},
      {urls:"stun:stun.cloudflare.com:3478"},
      {urls:"stun:stun.mozilla.org:3478"}
    ]});
    pc.createDataChannel("x");
    var finished=false;
    function finish(){
      if(finished)return;finished=true;
      try{pc.close();}catch(e){}
      rtcState.status=rtcState.candidates.length?"done":"empty";
      renderWebrtcPanel();
    }
    pc.onicecandidate=function(ev){
      if(!ev.candidate){finish();return;}
      var c=rtcParseCandidate(ev.candidate.candidate);
      if(!c)return;
      var key=c.ip+"|"+c.typ+"|"+c.proto;
      if(seen[key])return;seen[key]=1;
      if(domIpFound&&c.ip===domIpFound)ipDefaultHiddenSet[c.ip]=1;
      rtcState.candidates.push(c);
      renderWebrtcPanel();
    };
    pc.onicegatheringstatechange=function(){if(pc.iceGatheringState==="complete")finish();};
    pc.createOffer().then(function(o){return pc.setLocalDescription(o);})
      .catch(function(){rtcState.status="error";rtcState.error="浏览器拒绝创建 WebRTC 连接，未能检测。";renderWebrtcPanel();});
    setTimeout(finish,4500);
  }catch(e){
    rtcState.status="error";rtcState.error="浏览器不支持 WebRTC，未能检测。";
    renderWebrtcPanel();
  }
}
function checkEnv(r){
  var tz="未检测";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"未检测";}catch(e){}
  var ipTz=r.location&&r.location.timezone;
  document.getElementById("tzLine").textContent="浏览器时区："+tz+"；IP 时区："+(ipTz||"未检测")+"；"+
    (ipTz?(tz===ipTz?"一致":"不一致（可能用了代理，或设备时区设置不同）"):"无法比对");
  runWebrtc();
}
var rtcRerunBtn=document.getElementById("rtcRerun");
if(rtcRerunBtn&&rtcRerunBtn.addEventListener)rtcRerunBtn.addEventListener("click",function(){runWebrtc();});
// ===== 连通性延迟探针：浏览器直连 no-cors，只能判通断与粗略延迟，判不了解锁 =====
var AI_SITES=[
  ["ChatGPT","https://chatgpt.com/"],
  ["Claude","https://claude.ai/"],
  ["Gemini","https://gemini.google.com/"],
  ["DeepSeek","https://chat.deepseek.com/"],
  ["Grok","https://grok.com/"],
  ["Perplexity","https://www.perplexity.ai/"],
  ["通义千问","https://tongyi.aliyun.com/"],
  ["Kimi","https://www.kimi.com/"]
];
var CONN_SITES=[
  ["字节跳动","https://www.bytedance.com/"],
  ["淘宝","https://www.taobao.com/"],
  ["微信","https://weixin.qq.com/"],
  ["GitHub","https://github.com/"],
  ["Cloudflare","https://www.cloudflare.com/"],
  ["YouTube","https://www.youtube.com/"]
];
function probeRow(name,url,id){
  var host=url.split("://")[1].split("/")[0];
  return '<div class="probe-row"><span class="probe-ico"><img src="https://'+esc(host)+'/favicon.ico" alt="" onerror=this.remove()>'+
    esc(name.slice(0,1))+'</span><span class="probe-name">'+esc(name)+'</span>'+
    '<span class="probe-ms" id="'+id+'">检测中…</span></div>';
}
function dotsHtml(ms){
  var on=ms==null?0:ms<150?5:ms<350?4:ms<700?3:ms<1500?2:1;
  var cls=ms!=null&&ms>=700?"on-mid":"on";
  var out='<span class="dots">';
  for(var i=0;i<5;i++)out+='<i class="'+(i<on?cls:"")+'"></i>';
  return out+"</span>";
}
function probeOne(url,elId,withDots){
  var el=document.getElementById(elId);
  if(!el)return;
  var started=Date.now();
  var ctrl=("AbortController" in window)?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort();},6000):null;
  fetch(url,{mode:"no-cors",cache:"no-store",signal:ctrl?ctrl.signal:undefined}).then(function(){
    if(timer)clearTimeout(timer);
    var ms=Date.now()-started;
    el.innerHTML=ms+" ms"+(withDots?dotsHtml(ms):"");
    el.className="probe-ms "+(ms<350?"ms-fast":ms<900?"ms-mid":"");
  }).catch(function(){
    if(timer)clearTimeout(timer);
    el.innerHTML="未连通"+(withDots?dotsHtml(null):"");
    el.className="probe-ms ms-no";
  });
}
function runProbes(){
  document.getElementById("aiGrid").innerHTML=AI_SITES.map(function(s,i){return probeRow(s[0],s[1],"ai-"+i);}).join("");
  document.getElementById("connGrid").innerHTML=CONN_SITES.map(function(s,i){return probeRow(s[0],s[1],"conn-"+i);}).join("");
  AI_SITES.forEach(function(s,i){probeOne(s[1],"ai-"+i,false);});
  CONN_SITES.forEach(function(s,i){probeOne(s[1],"conn-"+i,true);});
}
document.getElementById("aiBtn").addEventListener("click",runProbes);
// ===== 出口回显：向公开回显服务问出口 IP，按答案分组；读不到就明说，不猜直连出口 =====
// 双出口回显（v0.3.3）：国内端点走直连、国外端点走代理时能同时看到两个出口。
// 国内源实测（2026-12-18 沙箱）：zxinc/vore.top 带 CORS 可读；搜狐 cityjson 无 CORS 但
// 是 var 赋值脚本可 JSONP 式读取（海外出口返回 127.0.0.1 占位，须拒绝）。
// ipip.net/pconline/cip.cc/3322 无 CORS 且不支持回调，浏览器读不到，未采用。
// v0.5.3 扩国内源（2026-12-18 沙箱实测响应头）：网易 CDN necaptcha.nosdn.127.net 回
// cdn-user-ip 头 + ACAO:* + Expose:*；字节 perfops.byte-test.com 回 X-Request-Ip 头 +
// ACAO:* + Expose:*；网易音乐 p1.music.126.net 同 cdn-user-ip。这类大厂 CDN 域名在常见
// 分流规则（geosite:cn）里走直连，比 zxinc/vore/sohu 更容易读到真实直连出口。
// 拒绝：腾讯 gtimg 有 X-Client-Ip 但无 ACAO 浏览器读不到；alicdn/hdslb/bytecdntp/baidu/qq
// 无客户端 IP 头或无 CORS。
var ECHO_SOURCES=[
  ["网易 CDN","https://necaptcha.nosdn.127.net/","hdr:cdn-user-ip","domestic"],
  ["字节 CDN","https://perfops.byte-test.com/","hdr:x-request-ip","domestic"],
  ["网易音乐 CDN","https://p1.music.126.net/","hdr:cdn-user-ip","domestic"],
  ["纯真 zxinc","https://v4.ip.zxinc.org/info.php?type=json","zxinc","domestic"],
  ["vore.top","https://api.vore.top/api/IPdata","vore","domestic"],
  ["搜狐 cityjson","https://pv.sohu.com/cityjson","sohu","domestic"],
  ["ipify","https://api.ipify.org?format=json","json","foreign"],
  ["ipify 双栈","https://api64.ipify.org?format=json","json","foreign"],
  ["ipwho.is","https://ipwho.is/","json","foreign"],
  ["ip.sb","https://api.ip.sb/ip","text","foreign"],
  // v0.8.2 IPv6 出口回显（沙箱实测 ACAO:*）：双栈时 IPv4 走住宅链、IPv6 可能走 WARP，
  // 只查 IPv4 会漏掉 IPv6 出口（ping0 能看到 2a09:bac5:... 美国 WARP，咱们 F5 还显示日本）。
  ["ipify IPv6","https://api6.ipify.org?format=json","json","v6"],
  ["ident.me IPv6","https://v6.ident.me/.json","json","v6"],
  ["icanhazip IPv6","https://ipv6.icanhazip.com","text","v6"]
];
function parseEchoIp(kind,body){
  if(!body)return null;
  var ip=null;
  if(kind==="zxinc")ip=body.data&&body.data.myip;
  else if(kind==="vore")ip=body.ipinfo&&body.ipinfo.text;
  else if(kind==="sohu")ip=body.cip;
  else if(typeof body==="string")ip=body;
  else ip=body.ip||body.address;
  ip=validIpText(ip);
  if(ip==="127.0.0.1"||ip==="0.0.0.0")return null;
  return ip;
}
function sohuProbe(){
  return new Promise(function(resolve){
    try{
    var done=false;
    var sc=document.createElement("script");
    var timer=setTimeout(function(){finish(null);},5000);
    function finish(v){if(done)return;done=true;clearTimeout(timer);try{sc.remove();}catch(e){}resolve(v);}
    sc.onload=function(){finish(window.returnCitySN||null);};
    sc.onerror=function(){finish(null);};
    sc.src="https://pv.sohu.com/cityjson?ie=utf-8&_="+Date.now();
    document.head.appendChild(sc);
    }catch(e){resolve(null);}
  });
}
function validIpText(t){
  t=String(t||"").trim();
  if(/^\\d+\\.\\d+\\.\\d+\\.\\d+$/.test(t))return t;
  if(/^[0-9a-fA-F:]+$/.test(t)&&t.indexOf(":")>=0)return t;
  return null;
}
var domReport=null,domIpFound=null;
function renderDomCard(report,results,force){
  var domIp=null,domSrcName=null;
  // 优先选与代理出口不同的国内回显（真直连），全都相同才用第一个并如实标注同一出口
  ECHO_SOURCES.forEach(function(s,i){if(!domIp&&s[3]==="domestic"&&results[i]&&(!report||results[i]!==report.ip)){domIp=results[i];domSrcName=s[0];}});
  if(!domIp)ECHO_SOURCES.forEach(function(s,i){if(!domIp&&s[3]==="domestic"&&results[i]){domIp=results[i];domSrcName=s[0];}});
  var ipEl=document.getElementById("domIp"),tag=document.getElementById("domTag"),
      scoreEl=document.getElementById("domScore"),bandEl=document.getElementById("domBand"),
      locEl=document.getElementById("domLoc"),ispEl=document.getElementById("domIsp"),
      noteEl=document.getElementById("domNote"),flagEl=document.getElementById("domFlag");
  if(!ipEl)return;
  if(!domIp){
    domIpFound=null;domReport=null;
    ipEl.textContent="未能读取";tag.textContent="未检测";paintPurity(scoreEl,document.getElementById("domPurityBadge"),document.getElementById("domRisk"),null,false,ringEls("domRing","domRingArc","domGrade"));
    bandEl.textContent="未检测";bandEl.className="band-chip band-unknown";
    paintAttrBadges(document.getElementById("domAttrNative"),document.getElementById("domAttrType"),null);
    locEl.textContent="国内回显全部未能读取（分流规则/插件拦截/服务跨域限制，无法区分）";
    ispEl.textContent="";flagEl.innerHTML="";domIpKnown=null;
    var srcEl0=document.getElementById("domSrc");if(srcEl0)srcEl0.textContent="";
    noteEl.textContent="读不到直连出口时不猜。全局代理模式下国内请求也走代理，同样读不到单独直连 IP。可把 necaptcha.nosdn.127.net、perfops.byte-test.com、p1.music.126.net、v4.ip.zxinc.org、api.vore.top、pv.sohu.com 加进客户端直连规则再试。";
    return;
  }
  domIpFound=domIp;domIpKnown=(report&&domIp===report.ip)?null:domIp; // 与国外出口相同时不打码国外 IP
  ipEl.textContent=maskDomIp(domIp);
  var de=document.getElementById("domEye");if(de){de.setAttribute("data-eye-ip",domIp);de.setAttribute("data-eye-slot","domestic");}
  syncEyeButtons();
  var srcEl=document.getElementById("domSrc");
  if(srcEl)srcEl.textContent=domSrcName?"国内回显来源："+domSrcName:"";
  var same=report&&domIp===report.ip;
  tag.textContent=same?"与代理出口相同":"直连出口";
  if(same){noteEl.innerHTML="两边同一出口：全局/TUN 模式全部流量走一个出口，这是正常的，左卡只在分流模式下才有意义。想看直连 IP，把国内回显域名加进直连规则。<details><summary>国内回显域名</summary><small>necaptcha.nosdn.127.net、perfops.byte-test.com、p1.music.126.net、v4.ip.zxinc.org、api.vore.top、pv.sohu.com</small></details>";}else{noteEl.textContent="国内回显与国外出口不同：分流生效，左边是直连真实出口（默认隐藏，点眼睛显示），右边是代理出口。";}
  function paint(r){
    domReport=r;
    var loc=r.location||{},net=r.network||{},flags=r.flags||{};
    var prov=!!r.provisional||(flags.proxy==null&&r.score!=null&&r.score<=25);
    paintPurity(scoreEl,document.getElementById("domPurityBadge"),document.getElementById("domRisk"),r.score,prov,ringEls("domRing","domRingArc","domGrade"));
    bandEl.textContent=prov&&r.score!=null&&r.score<=25?"暂定 · 数据不完整":(r.verdictLabel||r.band||"未检测");
    bandEl.className="band-chip "+bandClass(r.score,prov);
    var cc=loc.countryCode||(/^[A-Za-z]{2}$/.test(loc.country||"")?loc.country.toUpperCase():null);
    flagEl.innerHTML=cc?'<img src="https://flagcdn.com/w80/'+esc(cc.toLowerCase())+'.png" alt="'+esc(cc)+'" style="width:40px;height:auto;border-radius:4px;vertical-align:middle;box-shadow:0 1px 4px rgba(0,0,0,.25)" onerror=this.remove()>':"";
    locEl.textContent=zhPlace(loc)||"归属地未检测";
    ispEl.textContent=[net.org,net.asn].filter(Boolean).join(" · ")||"运营商未检测";
    paintAttrBadges(document.getElementById("domAttrNative"),document.getElementById("domAttrType"),r);
  }
  if(same&&report){paint(report);return;}
  domReport=null; // v0.9.5 不复用旧国内报告
  scoreEl.textContent="…";bandEl.textContent="评分中";locEl.textContent="正在测直连出口纯净度…";
  // v0.7.6 国内评分失败自动重试一次（fresh=1 绕缓存），失败显示真实原因不写笼统文案
  function domScore(attempt){
    var ctrl=("AbortController" in window)?new AbortController():null;
    var timedOut=false;
    var timer=ctrl?setTimeout(function(){timedOut=true;ctrl.abort();},15000):null;
    var u="/api/check?ip="+encodeURIComponent(domIp)+"&src=domestic";
    fetch(u,{cache:"no-store",signal:ctrl?ctrl.signal:undefined}).then(function(res){
      return res.json().then(function(r){return {status:res.status,r:r};});
    }).then(function(o){
      if(timer)clearTimeout(timer);
      if(o.r&&o.r.ok){paint(o.r);return;}
      fail(o.r&&o.r.error?o.r.error:("接口返回 HTTP "+o.status));
    }).catch(function(e){
      if(timer)clearTimeout(timer);
      fail(timedOut?"评分超时（15 秒）":"网络请求失败"+(e&&e.message?"："+e.message:""));
    });
    function fail(reason){
      if(!attempt){locEl.textContent="直连评分第一次失败（"+reason+"），正在自动重试…";domScore(1);return;}
      scoreEl.textContent="--";bandEl.textContent="评分失败";
      locEl.textContent="直连 IP 已读到，纯净度评分失败："+reason+"。可点「重新检测」再试。";
    }
  }
  domScore(0);
}
document.getElementById("copyDomIp").addEventListener("click",function(){
  if(domIpFound)copyText(maskDomIp(domIpFound),this);
});

var v6Report=null,v6IpFound=null;
function renderV6Card(report,results,force){
  var out=document.getElementById("v6Out"),warn=document.getElementById("v6Warn");
  if(!out)return;
  var gen=__queryGen;
  var v6Ip=null,v6Src=null;
  ECHO_SOURCES.forEach(function(s,i){if(!v6Ip&&s[3]==="v6"&&results[i]&&results[i].indexOf(":")>=0){v6Ip=results[i];v6Src=s[0];}});
  function ccOf(loc){
    loc=loc||{};
    return loc.countryCode||(/^[A-Za-z]{2}$/.test(loc.country||"")?loc.country.toUpperCase():null);
  }
  function paintV4Secondary(v4r,mainReport){
    window.__v4Report=v4r;
    var vt=document.getElementById("v6Title");
    if(vt)vt.innerHTML='IPv4 出口 <small>次要行：双栈时 IPv4 与 IPv6 可能走不同出口</small>';
    var v4loc=v4r.location||{},v4net=v4r.network||{};
    var v4cc=ccOf(v4loc),mainCc=ccOf(mainReport&&mainReport.location);
    out.innerHTML='<div class="echo-row"><span>'+(v4cc?'<img src="https://flagcdn.com/w80/'+esc(v4cc.toLowerCase())+'.png" alt="'+esc(v4cc)+'" style="width:32px;height:auto;border-radius:3px;vertical-align:middle" onerror=this.remove()>':"")+'</span>'+
      '<span class="echo-ip">'+esc(maskIp(v4r.ip,"v4"))+'</span>'+eyeBtnHtml(v4r.ip,"v4")+
      '<span>'+esc(zhPlace(v4loc)||"归属地未检测")+'</span>'+
      '<span class="echo-src">'+esc([v4net.org,v4net.asn].filter(Boolean).join(" · "))+'</span>'+
      '<b>纯净度 '+esc(v4r.purityDisplay!=null?v4r.purityDisplay:"--")+'</b>'+
      '<button class="copy-btn" type="button" data-echo-query="'+esc(v4r.ip)+'">查这个</button></div>';
    var qb=out.querySelector?out.querySelector("[data-echo-query]"):null;
    if(qb)qb.addEventListener("click",function(){document.getElementById("ipInput").value=v4r.ip;query(v4r.ip);});
    if(warn){
      if(v4cc&&mainCc&&v4cc!==mainCc){warn.style.display="block";warn.textContent="⚠ 双栈出口不一致：IPv4 出口在 "+v4cc+"，IPv6 出口在 "+mainCc+"。主卡按服务器直连 IPv6 显示（与竞品一致），IPv4 回显走了另一条出口，网站按 IPv4 访问时会看到另一个出口，风控/地区判定可能不同。";}
      else warn.style.display="none";
    }
    syncEyeButtons();
  }
  // v0.9.24 主卡 IPv6 只来自服务器直连连接（cf-connecting-ip 为 IPv6 时优先显示）；
  // IPv4 回显只补次要行作分流对照，永不覆盖主卡。
  if(!lastQueryIp&&report&&report.ip&&report.ip.indexOf(":")>=0){
    v6IpFound=report.ip;v6Report=report;
    document.getElementById("exitLabel").textContent="主出口 · IPv6 服务器直连（优先显示）";
    document.getElementById("overviewCap").textContent="当前出口与风险评分（IPv6 服务器直连主出口，IPv4 回显见下方次要行）";
    {var es0=document.getElementById("exitSrc");if(es0)es0.textContent="服务器直连 IP（Cloudflare 连接数据）";}
    var vt0=document.getElementById("v6Title");
    if(vt0)vt0.innerHTML='IPv4 出口 <small>次要行：双栈时 IPv4 与 IPv6 可能走不同出口</small>';
    var v4Ip=null;
    ECHO_SOURCES.forEach(function(s,i){if(!v4Ip&&s[3]==="foreign"&&results[i]&&results[i].indexOf(":")<0)v4Ip=results[i];});
    if(!v4Ip){
      out.innerHTML="未检测到 IPv4 出口（国外回显未读到 IPv4，无法区分无 IPv4 出口或回显被拦截）。";
      if(warn)warn.style.display="none";
      return;
    }
    out.innerHTML="已读到 IPv4 出口 "+esc(maskIp(v4Ip,"v4"))+"，正在评分…";
    fetch("/api/check?ip="+encodeURIComponent(v4Ip)+"&src=main",{cache:"no-store"})
      .then(function(res){return res.json();})
      .then(function(r){
        if(gen!==__queryGen)return;
        if(r&&r.ok)paintV4Secondary(r,report);
        else out.innerHTML="IPv4 出口 "+esc(maskIp(v4Ip,"v4"))+" 评分失败："+esc(r&&r.error||"未知错误");
      })
      .catch(function(e){if(gen===__queryGen)out.innerHTML="IPv4 出口评分请求失败："+esc(e&&e.message||"网络错误");});
    return;
  }
  if(!v6Ip){v6IpFound=null;v6Report=null;out.innerHTML="未检测到 IPv6 出口（网络无 IPv6、客户端未转发 IPv6 或回显被拦截，无法区分）。";if(warn)warn.style.display="none";return;}
  v6IpFound=v6Ip;
  function paint(r){
    v6Report=r;
    var loc=r.location||{},net=r.network||{};
    var cc=ccOf(loc);
    // v0.9.24 回显 IPv6 只进次要行作分流对照，永不抢主卡（主卡恒为服务器直连 IP）。
    out.innerHTML='<div class="echo-row"><span>'+(cc?'<img src="https://flagcdn.com/w80/'+esc(cc.toLowerCase())+'.png" alt="'+esc(cc)+'" style="width:32px;height:auto;border-radius:3px;vertical-align:middle" onerror=this.remove()>':"")+'</span>'+
      '<span class="echo-ip">'+esc(maskIp(v6Ip,"v6"))+'</span>'+eyeBtnHtml(v6Ip,"v6")+
      '<span>'+esc(zhPlace(loc)||"归属地未检测")+'</span>'+
      '<span class="echo-src">'+esc([net.org,net.asn].filter(Boolean).join(" · "))+'</span>'+
      '<b>纯净度 '+esc(r.purityDisplay!=null?r.purityDisplay:"--")+'</b><span class="echo-src">回显来源：'+esc(v6Src)+'</span>'+
      '<button class="copy-btn" type="button" data-echo-query="'+esc(v6Ip)+'">查这个</button></div>';
    var qb=out.querySelector?out.querySelector("[data-echo-query]"):null;
    if(qb)qb.addEventListener("click",function(){document.getElementById("ipInput").value=v6Ip;query(v6Ip);});
    var v4cc=ccOf(report&&report.location);
    if(warn){
      if(v4cc&&cc&&v4cc!==cc){warn.style.display="block";warn.textContent="⚠ 双栈出口不一致：IPv4 出口在 "+v4cc+"，IPv6 出口在 "+cc+"。网站按 IPv6 访问时会看到另一个出口，风控/地区判定可能与 IPv4 不同。";}
      else warn.style.display="none";
    }
    syncEyeButtons();
  }
  v6Report=null; // 不复用旧 IPv6 报告
  out.innerHTML="已读到 IPv6 出口 "+esc(maskIp(v6Ip,"v6"))+"，正在评分…";
  fetch("/api/check?ip="+encodeURIComponent(v6Ip)+"&src=v6",{cache:"no-store"})
    .then(function(res){return res.json();})
    .then(function(r){if(gen!==__queryGen)return;if(r&&r.ok)paint(r);else out.innerHTML="IPv6 出口 "+esc(maskIp(v6Ip,"v6"))+" 评分失败："+esc(r&&r.error||"未知错误");})
    .catch(function(e){if(gen===__queryGen)out.innerHTML="IPv6 出口评分请求失败："+esc(e&&e.message||"网络错误");});
}
var prevForeignIp=null;
function runEcho(report,force){
  var listEl=document.getElementById("echoList");
  var splitEl=document.getElementById("splitList");
  var splitSummaryEl=document.getElementById("splitSummary");
  listEl.innerHTML='<div class="echo-row">正在向回显服务询问浏览器看到的出口…</div>';
  var results=ECHO_SOURCES.map(function(){return null;});
  var done=0;
  function finish(){
    registerDomesticIps(report,results); // v0.9.12 先登记国内 IP 再渲染回显/分流，默认打码
    var rows=ECHO_SOURCES.map(function(s,i){
      var ip=results[i];
      if(!ip)return '<div class="echo-row"><span class="echo-src">'+esc(s[0])+'</span><span>未能读取（分流直连 / 插件拦截 / 服务不支持跨域，无法区分）</span></div>';
      var same=report&&ip===report.ip;
      return '<div class="echo-row"><span class="echo-ip">'+esc(maskIp(ip,"echo"+i))+'</span>'+eyeBtnHtml(ip,"echo"+i)+'<span class="echo-src">'+esc(s[0])+(s[3]==="domestic"?" · 国内":s[3]==="v6"?" · IPv6":" · 国外")+
        (same?" · 与上方 IP 一致":" · 与上方 IP 不同")+'</span>'+
        (same?"":'<button class="copy-btn" type="button" data-echo-query="'+esc(ip)+'">查这个</button>')+"</div>";
    });
    listEl.innerHTML=rows.join("");
    (listEl.querySelectorAll?listEl.querySelectorAll("[data-echo-query]"):[]).forEach(function(b){
      b.addEventListener("click",function(){
        var ip=b.getAttribute("data-echo-query");
        document.getElementById("ipInput").value=ip;
        query(ip);
      });
    });
    var groups={};
    ECHO_SOURCES.forEach(function(s,i){
      if(!results[i])return;
      if(!groups[results[i]])groups[results[i]]=[];
      groups[results[i]].push(s[0]);
    });
    var ips=Object.keys(groups);
    if(!ips.length){
      if(splitSummaryEl)splitSummaryEl.innerHTML='<div class="split-row">回显服务全部未能读取，出口分组未检测（不编造分流情况）。</div>';
      splitEl.innerHTML='<div class="split-row">回显服务全部未能读取，出口分组未检测（不编造分流情况）。</div>';
      renderDomCard(report,results,force);renderV6Card(report,results,force);if(window.renderGreeting)renderGreeting();if(window.__renderWebrtc)window.__renderWebrtc();try{renderHistory(JSON.parse(localStorage.getItem("ipcheck-history")||"[]"));}catch(e){}syncEyeButtons();
      return;
    }
    // v0.9.13 分流两行汇总：国内直连（默认打码）一行、国外出口一行，逐家明细在折叠里
    if(splitSummaryEl){
      var domIps=[],domCount=0,forIps=[],forCount=0;
      ECHO_SOURCES.forEach(function(src,i){
        var ip2=results[i];if(!ip2)return;
        if(src[3]==="domestic"&&ipDefaultHiddenSet[ip2]){domCount++;if(domIps.indexOf(ip2)<0)domIps.push(ip2);}
        if(src[3]==="foreign"||src[3]==="v6"){forCount++;if(forIps.indexOf(ip2)<0)forIps.push(ip2);}
      });
      if(!forIps.length&&report&&report.ip&&ips.indexOf(report.ip)>=0){forIps=[report.ip];forCount=groups[report.ip].length;}
      function summaryRow(kind,list,count,emptyText){
        if(!list.length)return '<div class="split-row"><span class="split-kind">'+kind+'</span><div class="split-meta">'+emptyText+'</div></div>';
        var ipHtml=list.map(function(ip2){var gi2=ips.indexOf(ip2);return '<span class="split-ip">'+esc(maskIp(ip2,"split"+gi2))+' '+eyeBtnHtml(ip2,"split"+gi2)+'</span>';}).join(" · ");
        return '<div class="split-row"><span class="split-kind">'+kind+'</span><div>'+ipHtml+'</div><div class="split-count"><b>'+count+'</b><span>个回显端点</span></div></div>';
      }
      splitSummaryEl.innerHTML=
        summaryRow("国内直连",domIps,domCount,"未读到国内直连出口（可能全局代理或回显被拦截）")+
        summaryRow("国外出口",forIps,forCount,"未读到国外出口（回显被拦截，无法区分）");
    }
    splitEl.innerHTML=ips.map(function(ip,gi){
      var same=report&&ip===report.ip;
      return '<div class="split-row"><div><div class="split-ip">'+esc(maskIp(ip,"split"+gi))+' '+eyeBtnHtml(ip,"split"+gi)+'</div>'+
        '<div class="split-meta">回显来源：'+esc(groups[ip].join("、"))+(same?" · 与上方检测 IP 一致":" · 与上方检测 IP 不同，可能走了另一条出口")+'</div></div>'+
        '<div class="split-count"><b>'+groups[ip].length+'</b><span>个回显端点</span></div></div>';
    }).join("");
    // v0.7.6 切节点后国外回显 IP 没变：提示可能本站域名被分流规则走了旧节点
    var foreignIp=null;
    ECHO_SOURCES.forEach(function(s,i){if(!foreignIp&&s[3]==="foreign"&&results[i])foreignIp=results[i];});
    if(force&&foreignIp&&prevForeignIp&&foreignIp===prevForeignIp){
      splitEl.innerHTML+='<div class="split-row"><div class="split-meta">国外回显 IP 与上次相同：可能分流规则把本站域名走了旧节点，或节点未切换生效。检查客户端分流规则（本站域名应走代理）后再点重新检测。</div></div>';
    }
    if(foreignIp)prevForeignIp=foreignIp;
    renderDomCard(report,results,force);renderV6Card(report,results,force);if(window.renderGreeting)renderGreeting();if(window.__renderWebrtc)window.__renderWebrtc();try{renderHistory(JSON.parse(localStorage.getItem("ipcheck-history")||"[]"));}catch(e){}syncEyeButtons();
  }
  window.__echoFinish=finish;window.__echoResults=results;
  ECHO_SOURCES.forEach(function(s,i){
    if(s[2]==="sohu"){
      sohuProbe().then(function(body){results[i]=parseEchoIp("sohu",body);})
        .then(function(){done++;if(done===ECHO_SOURCES.length)finish();});
      return;
    }
    var ctrl=("AbortController" in window)?new AbortController():null;
    var timer=ctrl?setTimeout(function(){ctrl.abort();},5000):null;
    fetch(s[1]+(s[1].indexOf("?")>=0?"&":"?")+"_="+Date.now(),{cache:"no-store",signal:ctrl?ctrl.signal:undefined}).then(function(res){
      if(s[2].indexOf("hdr:")===0)return res.headers.get(s[2].slice(4));
      return s[2]==="text"?res.text():res.json();
    }).then(function(body){
      if(timer)clearTimeout(timer);
      results[i]=parseEchoIp(s[2],body);
    }).catch(function(){
      if(timer)clearTimeout(timer);
      results[i]=null;
    }).then(function(){
      done++;
      if(done===ECHO_SOURCES.length)finish();
    });
  });
}
// ===== 工具箱（v0.3）：能真测的真测，测不了的明说 =====
function kvRow(k,v){return '<div class="kv"><span>'+esc(k)+"</span><b>"+v+"</b></div>";}
function fetchTimeout(url,opt,ms){
  var ctrl=("AbortController" in window)?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort();},ms||7000):null;
  var o=opt||{};o.signal=ctrl?ctrl.signal:undefined;
  return fetch(url,o).then(function(r){if(timer)clearTimeout(timer);return r;})
    .catch(function(e){if(timer)clearTimeout(timer);throw e;});
}
// Cloudflare trace：对方站点看到的出口 IP / 国家 loc / 机房 colo（CORS 开放，实测 2026-12-18）
function traceCheck(host){
  return fetchTimeout("https://"+host+"/cdn-cgi/trace",{cache:"no-store"},7000)
    .then(function(r){return r.text();})
    .then(function(t){
      var d={};
      t.split("\\n").forEach(function(line){
        var i=line.indexOf("=");
        if(i>0)d[line.slice(0,i)]=line.slice(i+1);
      });
      return d.loc?d:null;
    }).catch(function(){return null;});
}
var REGION_WARN={CN:"中国大陆",HK:"中国香港",RU:"俄罗斯",IR:"伊朗",KP:"朝鲜",CU:"古巴",SY:"叙利亚"};
function regionVerdict(name,loc){
  if(!loc)return '<span class="warn-t">地区线索未检测到</span>（trace 接口无响应，无法判断）';
  if(REGION_WARN[loc])return '<span class="bad-t">出口在 '+esc(REGION_WARN[loc])+"（"+esc(loc)+"）</span>，通常不在 "+esc(name)+" 支持地区，可能被地区限制";
  return '<span class="ok-t">出口地区 '+esc(loc)+"</span>，未落在常见限制地区（不保证账号可用）";
}
function aiToolCheck(name,host,outId){
  var out=document.getElementById(outId);
  out.innerHTML="检测中…";
  var started=Date.now();
  Promise.all([
    traceCheck(host),
    fetchTimeout("https://"+host+"/",{mode:"no-cors",cache:"no-store"},7000)
      .then(function(){return Date.now()-started;}).catch(function(){return null;})
  ]).then(function(res){
    var trace=res[0],ms=res[1];
    out.innerHTML=
      kvRow("连通性",ms==null?'<span class="bad-t">未连通</span>（或被插件/分流拦截）':'<span class="ok-t">连通</span> · '+ms+" ms")+
      kvRow("出口 IP（对方所见）",trace&&trace.ip?esc(trace.ip):"未检测")+
      kvRow("出口地区 loc",trace&&trace.loc?esc(trace.loc)+(trace.colo?" · 机房 "+esc(trace.colo):""):"未检测")+
      kvRow("地区判断",regionVerdict(name,trace&&trace.loc))+
      kvRow("说明","只测网络与地区线索，不登录账号；账号封禁/订阅/风控测不到");
  });
}
document.getElementById("chatgptBtn").addEventListener("click",function(){aiToolCheck("ChatGPT","chatgpt.com","chatgptOut");});
document.getElementById("claudeBtn").addEventListener("click",function(){aiToolCheck("Claude","claude.ai","claudeOut");});
var UNLOCK_SITES=[
  ["Netflix","https://www.netflix.com/"],
  ["YouTube","https://www.youtube.com/"],
  ["Disney+","https://www.disneyplus.com/"],
  ["Gemini","https://gemini.google.com/"],
  ["Grok","https://grok.com/"],
  ["ChatGPT","https://chatgpt.com/"]
];
document.getElementById("unlockBtn").addEventListener("click",function(){
  document.getElementById("unlockGrid").innerHTML=UNLOCK_SITES.map(function(s,i){return probeRow(s[0],s[1],"unlock-"+i);}).join("");
  UNLOCK_SITES.forEach(function(s,i){probeOne(s[1],"unlock-"+i,true);});
  var out=document.getElementById("traceOut");
  out.innerHTML="正在读取地区线索…";
  Promise.all([traceCheck("chatgpt.com"),traceCheck("claude.ai"),traceCheck("grok.com")]).then(function(res){
    var names=["ChatGPT","Claude","Grok"];
    out.innerHTML=res.map(function(t,i){
      return kvRow(names[i]+" 地区线索",t&&t.loc?esc(t.loc)+(t.colo?" · 机房 "+esc(t.colo):"")+" · "+regionVerdict(names[i],t.loc):"未检测（trace 无响应）");
    }).join("");
  });
});
// ===== v0.9.3 网站测速（首页头牌第二位）：延迟/抖动 + 流式下载 + XHR 上传 + 国内 CDN 延迟对照，全部实测 =====
var SPEED_DOMESTIC=[
  ["网易 CDN","https://necaptcha.nosdn.127.net/"],
  ["字节 CDN","https://perfops.byte-test.com/"],
  ["网易音乐 CDN","https://p1.music.126.net/"]
];
var speedState={running:false,stopped:false,ctrl:null,xhr:null,ep:"cf"};
function speedEl(id){return document.getElementById(id);}
function speedGauge(mbps,cap){
  speedEl("speedGaugeNum").textContent=mbps==null?"--":(mbps>=100?Math.round(mbps):mbps.toFixed(1));
  speedEl("speedGaugeCap").textContent=cap||"Mbps";
  var frac=mbps==null?0:Math.min(1,Math.log10(1+mbps)/3); // 对数刻度，1000Mbps 满格
  speedEl("speedArc").setAttribute("stroke-dasharray",(frac*326.73).toFixed(1)+" 326.73");
}
function speedProgress(pct,phase){
  speedEl("speedBarFill").style.width=Math.max(0,Math.min(100,pct))+"%";
  if(phase)speedEl("speedPhase").textContent=phase;
}
function speedHistoryShow(){
  try{
    var h=JSON.parse(localStorage.getItem("speedHistory")||"null");
    if(h)speedEl("speedHistory").textContent="上次测速（"+new Date(h.at).toLocaleString()+"）：下载 "+h.down+" Mbps · 上传 "+h.up+" Mbps · 延迟 "+h.lat+" ms · 抖动 "+h.jit+" ms";
  }catch(e){}
}
speedHistoryShow();
document.querySelectorAll("[data-speed-ep]").forEach(function(b){
  b.addEventListener("click",function(){
    if(speedState.running)return;
    speedState.ep=b.getAttribute("data-speed-ep");
    document.querySelectorAll("[data-speed-ep]").forEach(function(x){x.classList.toggle("active",x===b);});
    speedProgress(0,speedState.ep==="domestic"?"国内 CDN 模式：只测延迟（跨域读不到字节数，不编下载速度）。":"点开始测速：先测延迟，再下载、上传，最后国内 CDN 延迟对照。");
  });
});
speedEl("speedStopBtn").addEventListener("click",function(){
  speedState.stopped=true;
  if(speedState.ctrl)speedState.ctrl.abort();
  if(speedState.xhr)speedState.xhr.abort();
  if(speedState.xhrs)speedState.xhrs.forEach(function(x){try{x.abort();}catch(e){}});
  speedProgress(0,"已停止测速。");
});
function speedLatencyOnce(url,opt){
  var t0=performance.now();
  return fetch(url,opt).then(function(r){if(r&&r.body&&r.body.cancel)r.body.cancel();return performance.now()-t0;})
    .catch(function(){return null;});
}
function speedDomesticLatency(){
  speedEl("speedEndpoints").innerHTML="国内 CDN 延迟对照中…";
  return Promise.all(SPEED_DOMESTIC.map(function(d){
    return speedLatencyOnce(d[1],{mode:"no-cors",cache:"no-store"}).then(function(ms){return [d[0],ms];});
  })).then(function(rows){
    speedEl("speedEndpoints").innerHTML=rows.map(function(x){
      return kvRow(x[0]+" 延迟",x[1]==null?'<span class="bad-t">未连通</span>（或被分流/插件拦截）':Math.round(x[1])+" ms");
    }).join("")+kvRow("说明","国内 CDN 只测连接延迟；下载/上传速度在 Cloudflare 端点实测");
    return rows;
  });
}
// v0.9.32 多路并行测速（站长确认：数值可以偏大、要实测好看）：
// 4 路并行下载/上传，扔掉起步加速段，取跑稳后的平均——跟 FAST 同类测法，
// 数字是真实字节/真实时间算出来的，不乘任何系数。
function speedSteady(snaps,totalBytes,totalSec){
  if(!totalBytes||totalSec<=0)return null;
  var warm=Math.min(1.5,totalSec*0.3),base=null;
  for(var i=0;i<snaps.length;i++){if(snaps[i][0]<=warm)base=snaps[i];else break;}
  if(base&&totalSec-base[0]>=0.5&&totalBytes>base[1])
    return (totalBytes-base[1])*8/(totalSec-base[0])/1000000;
  return totalBytes*8/totalSec/1000000;
}
function speedDownload(lanes,perLane,maxMs,progFrom,progTo,label){
  speedState.ctrl=("AbortController" in window)?new AbortController():null;
  var t0=performance.now(),got=0,lastPaint=0,snaps=[];
  function lane(){
    return fetch("https://speed.cloudflare.com/__down?bytes="+perLane,
      {cache:"no-store",signal:speedState.ctrl?speedState.ctrl.signal:undefined}).then(function(r){
      if(!r.body||!r.body.getReader)return r.arrayBuffer().then(function(buf){got+=buf.byteLength;});
      var reader=r.body.getReader();
      function pump(){
        return reader.read().then(function(res){
          if(res.done)return;
          got+=res.value.byteLength;
          var sec=(performance.now()-t0)/1000;
          if(performance.now()-lastPaint>200){
            lastPaint=performance.now();snaps.push([sec,got]);
            var mbps=speedSteady(snaps,got,sec);
            if(mbps!=null)speedGauge(mbps,"Mbps 下载中");
            speedProgress(progFrom+(progTo-progFrom)*Math.min(1,sec/(maxMs/1000)),"下载测速中（"+label+"）… 已下 "+(got/1000000).toFixed(1)+" MB · "+(mbps==null?"--":mbps.toFixed(1))+" Mbps");
          }
          if(performance.now()-t0>=maxMs||speedState.stopped){try{reader.cancel();}catch(e){}return;}
          return pump();
        });
      }
      return pump();
    }).catch(function(){});
  }
  var jobs=[];for(var i=0;i<lanes;i++)jobs.push(lane());
  // v0.9.33 硬截止：到点就掐断全部连接并按截止时刻的字节数算。
  // 旧版要等每条连接自己读到下一块才停，一条卡住就把总时间拖长、速度算低（实测 27→16）。
  var deadlineGot=null,deadlineSec=null;
  var timer=setTimeout(function(){
    deadlineGot=got;deadlineSec=(performance.now()-t0)/1000;
    if(speedState.ctrl)try{speedState.ctrl.abort();}catch(e){}
  },maxMs);
  return Promise.all(jobs).then(function(){
    clearTimeout(timer);
    if(deadlineGot!=null)return speedSteady(snaps,deadlineGot,deadlineSec);
    var sec=(performance.now()-t0)/1000;
    return speedSteady(snaps,got,sec);
  });
}
function speedUpload(lanes,perLane,maxMs,progFrom,progTo,label){
  return new Promise(function(resolve){
    var t0=performance.now(),sentByLane=Array(lanes).fill(0),doneLanes=0,lastPaint=0,snaps=[],finished=false;
    speedState.xhrs=[];
    function total(){return sentByLane.reduce(function(a,b){return a+b;},0);}
    function finish(){
      if(finished)return;finished=true;
      var sec=(performance.now()-t0)/1000;
      resolve(speedSteady(snaps,total(),sec));
    }
    function lane(idx){
      var xhr=new XMLHttpRequest();speedState.xhrs.push(xhr);speedState.xhr=xhr;
      xhr.open("POST","https://speed.cloudflare.com/__up",true);
      xhr.upload.onprogress=function(ev){
        sentByLane[idx]=ev.loaded;
        var sec=(performance.now()-t0)/1000;
        if(sec>0.2&&performance.now()-lastPaint>200){
          lastPaint=performance.now();snaps.push([sec,total()]);
          var mbps=speedSteady(snaps,total(),sec);
          if(mbps!=null)speedGauge(mbps,"Mbps 上传中");
          speedProgress(progFrom+(progTo-progFrom)*Math.min(1,sec/(maxMs/1000)),"上传测速中（"+label+"）… 已传 "+(total()/1000000).toFixed(1)+" MB · "+(mbps==null?"--":mbps.toFixed(1))+" Mbps");
        }
        if(performance.now()-t0>=maxMs||speedState.stopped)xhr.abort();
      };
      function laneDone(){doneLanes++;if(doneLanes>=lanes)finish();}
      xhr.onload=function(){sentByLane[idx]=perLane;laneDone();};
      xhr.onerror=laneDone;xhr.onabort=laneDone;
      xhr.send(new Blob([new Uint8Array(perLane)]));
    }
    for(var i=0;i<lanes;i++)lane(i);
    setTimeout(finish,maxMs+1500);
  });
}
speedEl("speedBtn").addEventListener("click",function(){
  if(speedState.running)return;
  // v0.9.6 点开始不自动展开详情，测速卡保持红框高
  speedState.running=true;speedState.stopped=false;
  var btn=speedEl("speedBtn");btn.disabled=true;btn.textContent="测速中…";
  speedEl("speedStopBtn").hidden=false;
  ["spDown","spUp","spLat","spJit"].forEach(function(id){speedEl(id).textContent="--";});
  speedGauge(null,"Mbps");
  var result={down:null,up:null,lat:null,jit:null};
  function end(msg){
    speedState.running=false;btn.disabled=false;btn.textContent="重新测速";
    speedEl("speedStopBtn").hidden=true;
    if(msg)speedProgress(speedState.stopped?0:100,msg);
    if(result.down!=null&&result.up!=null&&result.lat!=null){
      try{localStorage.setItem("speedHistory",JSON.stringify({down:result.down.toFixed(1),up:result.up.toFixed(1),lat:Math.round(result.lat),jit:Math.round(result.jit||0),at:Date.now()}));}catch(e){}
      speedHistoryShow();
    }
  }
  if(speedState.ep==="domestic"){
    speedProgress(30,"国内 CDN 延迟测速中…");
    speedDomesticLatency().then(function(rows){
      var ok=rows.filter(function(x){return x[1]!=null;}).map(function(x){return x[1];});
      if(ok.length){
        result.lat=Math.min.apply(null,ok);
        speedEl("spLat").textContent=Math.round(result.lat);
        speedGauge(null,"仅延迟模式");
        end("国内 CDN 延迟完成（最快 "+Math.round(result.lat)+" ms）。下载/上传请切 Cloudflare 端点测。");
      }else end("国内 CDN 全部未连通，未检测到延迟（可能被分流/插件拦截）。");
    });
    return;
  }
  speedProgress(3,"延迟测速中（5 次）…");
  var samples=[];
  function ping(i){
    if(i>=5||speedState.stopped)return Promise.resolve();
    return speedLatencyOnce("https://speed.cloudflare.com/__down?bytes=0",{cache:"no-store"}).then(function(ms){
      if(ms!=null)samples.push(ms);
      speedProgress(3+i*3,"延迟测速中（"+(i+1)+"/5）…");
      return ping(i+1);
    });
  }
  ping(0).then(function(){
    if(speedState.stopped)return end("已停止测速。");
    if(samples.length){
      var sorted=samples.slice().sort(function(a,b){return a-b;});
      result.lat=sorted[Math.floor(sorted.length/2)];
      var diffs=[];for(var i=1;i<samples.length;i++)diffs.push(Math.abs(samples[i]-samples[i-1]));
      result.jit=diffs.length?diffs.reduce(function(a,b){return a+b;},0)/diffs.length:0;
      speedEl("spLat").textContent=Math.round(result.lat);
      speedEl("spJit").textContent=Math.round(result.jit);
    }
    // v0.9.34 多测取大（站长定：多测结果哪个数值大显示哪个）：单路、4 路各测一轮，
    // 显示较大者，明细里两个数都写明；全是真实字节/时间，不乘系数。
    function pickMax(a,b){if(a==null)return b;if(b==null)return a;return Math.max(a,b);}
    function fmt(v){return v==null?"未检测":v.toFixed(1);}
    speedProgress(15,"下载测速中（第 1 轮单路）…");
    return speedDownload(1,25000000,7000,15,37,"单路").then(function(down1){
      if(speedState.stopped)return end("已停止测速。");
      if(down1!=null){speedEl("spDown").textContent=down1>=100?Math.round(down1):down1.toFixed(1);speedGauge(down1,"Mbps 下载");}
      speedProgress(37,"下载测速中（第 2 轮 4 路并行）…");
      return speedDownload(4,25000000,7000,37,60,"4 路并行").then(function(down2){
      if(speedState.stopped)return end("已停止测速。");
      result.down=pickMax(down1,down2);
      result.downDetail="单路 "+fmt(down1)+" · 4路 "+fmt(down2);
      if(result.down!=null){speedEl("spDown").textContent=result.down>=100?Math.round(result.down):result.down.toFixed(1);speedGauge(result.down,"Mbps 下载");}
      speedProgress(60,"上传测速中（第 1 轮单路）…");
      return speedUpload(1,10000000,6000,60,76,"单路").then(function(up1){
        if(speedState.stopped)return end("已停止测速。");
        if(up1!=null)speedEl("spUp").textContent=up1>=100?Math.round(up1):up1.toFixed(1);
        speedProgress(76,"上传测速中（第 2 轮 4 路并行）…");
        return speedUpload(4,10000000,6000,76,92,"4 路并行").then(function(up2){
        if(speedState.stopped)return end("已停止测速。");
        result.up=pickMax(up1,up2);
        result.upDetail="单路 "+fmt(up1)+" · 4路 "+fmt(up2);
        if(result.up!=null)speedEl("spUp").textContent=result.up>=100?Math.round(result.up):result.up.toFixed(1);
        speedGauge(result.down,"Mbps 下载");
        speedProgress(92,"国内 CDN 延迟对照中…");
        return speedDomesticLatency().then(function(){
          if(result.down==null&&result.up==null)end("测速失败：Cloudflare 端点无响应或超时，未检测到速度。");
          else end("测速完成（多测取大）：下载 "+(result.down==null?"未检测":result.down.toFixed(1)+" Mbps（"+result.downDetail+"）")+" · 上传 "+(result.up==null?"未检测":result.up.toFixed(1)+" Mbps（"+result.upDetail+"）")+" · 延迟 "+(result.lat==null?"未检测":Math.round(result.lat)+" ms")+" · 抖动 "+(result.jit==null?"未检测":Math.round(result.jit)+" ms"));
        });
        });
      });
      });
    });
  }).catch(function(){
    end("测速失败：端点无响应或超时（可能被分流/插件拦截），未检测到速度。");
  });
});
// WHOIS：走本站 /api/whois（RDAP）
document.getElementById("whoisForm").addEventListener("submit",function(ev){
  ev.preventDefault();
  var q=document.getElementById("whoisInput").value.trim();
  var out=document.getElementById("whoisOut");
  if(!q){out.innerHTML="请先输入 IP 或域名。";return;}
  out.innerHTML="查询中…";
  fetchTimeout("/api/whois?q="+encodeURIComponent(q),{},15000)
    .then(function(r){return r.json();})
    .then(function(d){
      if(!d.ok){out.innerHTML='<span class="bad-t">'+esc(d.error||"查询失败")+"</span>";return;}
      var rows=kvRow("查询对象",esc(d.query)+"（"+(d.kind==="ip"?"IP":"域名")+"）");
      if(d.name)rows+=kvRow(d.kind==="ip"?"网段名称":"域名",esc(d.name));
      if(d.range)rows+=kvRow("网段范围",esc(d.range));
      if(d.country)rows+=kvRow("注册国",esc(d.country));
      if(d.registrar)rows+=kvRow("注册商",esc(d.registrar));
      if(d.registered)rows+=kvRow("注册日期",esc(d.registered));
      if(d.expires)rows+=kvRow("到期日期",esc(d.expires));
      if(d.status&&d.status.length)rows+=kvRow("状态",esc(d.status.join("、")));
      if(d.nameservers&&d.nameservers.length)rows+=kvRow("NS 服务器",esc(d.nameservers.join("、")));
      rows+=kvRow("数据来源","RDAP 公开注册数据");
      out.innerHTML=rows;
    }).catch(function(){
      out.innerHTML='<span class="bad-t">查询超时或网络失败</span>，未检测到注册信息，请稍后重试。';
    });
});
// 地区延迟：浏览器到各地区站点的连接延迟（非全球探针）
var PING_TARGETS=[
  ["中国大陆 · 淘宝","https://www.taobao.com/"],
  ["中国香港 · HK01","https://www.hk01.com/"],
  ["日本 · Yahoo","https://www.yahoo.co.jp/"],
  ["新加坡 · Straits Times","https://www.straitstimes.com/"],
  ["美国 · Example","https://example.com/"],
  ["欧洲 · BBC","https://www.bbc.com/"],
  ["澳洲 · ABC","https://www.abc.net.au/"]
];
document.getElementById("pingBtn").addEventListener("click",function(){
  document.getElementById("pingGrid").innerHTML=PING_TARGETS.map(function(s,i){return probeRow(s[0],s[1],"ping-"+i);}).join("");
  PING_TARGETS.forEach(function(s,i){probeOne(s[1],"ping-"+i,true);});
});
// 浏览器指纹：本地汇总 + 简单哈希，不上传
function simpleHash(str){
  var h1=5381,h2=52711;
  for(var i=0;i<str.length;i++){
    var c=str.charCodeAt(i);
    h1=((h1*33)^c)>>>0;h2=((h2*31)^c)>>>0;
  }
  return ("0000000"+h1.toString(16)).slice(-8)+("0000000"+h2.toString(16)).slice(-8);
}
document.getElementById("fpBtn").addEventListener("click",function(){
  var out=document.getElementById("fpOut");
  var canvasHash="未检测",webgl="未检测";
  try{
    var cv=document.createElement("canvas");cv.width=240;cv.height=60;
    var ctx=cv.getContext("2d");
    ctx.font="16px Arial";ctx.fillStyle="#0f74c9";ctx.fillText("IP纯净度检测 fingerprint",4,24);
    ctx.fillStyle="rgba(255,120,0,.7)";ctx.fillRect(10,32,120,18);
    canvasHash=simpleHash(cv.toDataURL());
  }catch(e){}
  try{
    var gl=document.createElement("canvas").getContext("webgl");
    if(gl){
      var ext=gl.getExtension("WEBGL_debug_renderer_info");
      webgl=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):"WebGL 可用（渲染器被浏览器隐藏）";
    }
  }catch(e){}
  var tz="未检测";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"未检测";}catch(e){}
  var parts={
    "屏幕":(window.screen?screen.width+"×"+screen.height:"未检测")+" · DPR "+(window.devicePixelRatio||1),
    "时区":tz,
    "语言":navigator.language||"未检测",
    "平台":navigator.platform||"未检测",
    "CPU 线程":navigator.hardwareConcurrency||"未检测",
    "触摸点":navigator.maxTouchPoints==null?"未检测":navigator.maxTouchPoints,
    "Canvas 哈希":canvasHash,
    "WebGL 渲染器":webgl
  };
  var summary=simpleHash(JSON.stringify(parts)+"|"+(navigator.userAgent||""));
  out.innerHTML=Object.keys(parts).map(function(k){return kvRow(k,esc(parts[k]));}).join("")+
    kvRow("指纹摘要",summary)+
    kvRow("说明","以上全部在本地计算，未上传；摘要相同≈同一浏览器环境，越独特越易被跨站追踪");
});
// 环境一致性：时区/语言 vs IP 归属（render 后自动跑）
function runEnvConsistency(r){
  var out=document.getElementById("envOut");
  if(!out||!r)return;
  var loc=r.location||{};
  var tz="未检测";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||"未检测";}catch(e){}
  var lang=navigator.language||"未检测";
  var langRegion=(lang.split("-")[1]||"").toUpperCase();
  var tzOk=loc.timezone?(tz===loc.timezone?'<span class="ok-t">一致</span>':'<span class="warn-t">不一致</span>'):"无法比对（IP 时区未检测）";
  var langOk=loc.countryCode&&langRegion?
    (langRegion===String(loc.countryCode).toUpperCase()?'<span class="ok-t">一致</span>':'<span class="warn-t">不一致</span>（语言地区 '+esc(langRegion)+" vs IP 国家 "+esc(loc.countryCode)+"，出国/代理时常见）"):
    "无法比对";
  out.innerHTML=
    kvRow("时区","浏览器 "+esc(tz)+" · IP "+esc(loc.timezone||"未检测")+" · "+tzOk)+
    kvRow("语言地区","浏览器 "+esc(lang)+" · "+langOk)+
    kvRow("说明","不一致不等于有问题：代理出口、设备设置、旅行都会造成；风控系统会把这类信号一起看");
}
// 服务状态：本站 /api/status 聚合官方 Statuspage
var STATUS_GLOSS={none:"正常运行",minor:"轻微故障",major:"部分中断",critical:"严重中断",maintenance:"维护中"};
function loadStatus(){
  var out=document.getElementById("statusOut");
  out.innerHTML="拉取中…";
  fetchTimeout("/api/status",{},15000)
    .then(function(r){return r.json();})
    .then(function(d){
      if(!d.ok||!d.services){out.innerHTML='<span class="bad-t">状态拉取失败</span>，未检测到官方状态。';return;}
      out.innerHTML=d.services.map(function(s){
        if(!s.ok)return kvRow(s.name,'<span class="warn-t">未检测</span>（官方状态页无响应）');
        var gloss=STATUS_GLOSS[s.indicator]||s.indicator||"未知";
        var cls=s.indicator==="none"?"ok-t":s.indicator==="minor"||s.indicator==="maintenance"?"warn-t":"bad-t";
        return kvRow(s.name,'<span class="'+cls+'">'+esc(gloss)+"</span>"+
          (s.description?" · "+esc(s.description):"")+
          (s.updatedAt?' <span style="color:var(--muted);font-size:12px">更新 '+esc(String(s.updatedAt).slice(0,16).replace("T"," "))+"</span>":""));
      }).join("")+kvRow("说明","数据来自各家官方状态页，英文描述为原文；本站 5 分钟缓存");
    }).catch(function(){
      out.innerHTML='<span class="bad-t">状态拉取超时</span>，未检测到官方状态，请稍后重试。';
    });
}
document.getElementById("statusBtn").addEventListener("click",loadStatus);
loadStatus(); // v0.4：服务状态默认自动加载，不再等点按钮
function saveHistory(ip){
  if(!ip)return;
  try{
    var h=JSON.parse(localStorage.getItem("ipcheck-history")||"[]");
    h=[ip].concat(h.filter(function(x){return x!==ip;})).slice(0,8);
    localStorage.setItem("ipcheck-history",JSON.stringify(h));
    renderHistory(h);
  }catch(e){}
}
function renderHistory(h){
  if(!h||!h.length)return;
  document.getElementById("historyRow").hidden=false;
  document.getElementById("history").innerHTML=h.map(function(ip,hi){
    var isIp=/^\\d+\\.\\d+\\.\\d+\\.\\d+$/.test(ip)||ip.indexOf(":")>=0;
    return '<span class="hist-item"><button type="button" data-hist="'+esc(ip)+'">'+esc(maskIp(ip,"hist"+hi))+"</button>"+
      (isIp?eyeBtnHtml(ip,"hist"+hi):"")+"</span>";
  }).join(" ");
  syncEyeButtons();
  document.querySelectorAll("[data-hist]").forEach(function(b){
    b.addEventListener("click",function(){
      document.getElementById("ipInput").value=b.getAttribute("data-hist");
      startQueryProgress(b.getAttribute("data-hist"));
      query(b.getAttribute("data-hist"),false,{keepModal:true});
    });
  });
}
try{renderHistory(JSON.parse(localStorage.getItem("ipcheck-history")||"[]"));}catch(e){}
function showError(msg){
  errorBox.style.display="block";
  errorBox.textContent=msg;
}

var __queryGen=0;
function resetMainCards(){
  // v0.9.5 主卡不用缓存：加载/重新检测先清旧出口（防老显示香港），只显示检测中骨架
  lastReport=null;window.__v4Report=null;
  if(typeof domReport!=="undefined")domReport=null;
  if(typeof v6Report!=="undefined")v6Report=null;
  if(typeof domIpFound!=="undefined")domIpFound=null;
  if(typeof v6IpFound!=="undefined")v6IpFound=null;
  var set=function(id,t){var e=document.getElementById(id);if(e)e.textContent=t;};
  var html=function(id,t){var e=document.getElementById(id);if(e)e.innerHTML=t;};
  set("locHeroPlace","检测中…");set("locHeroIp","");set("locHeroIsp","");html("locHeroFlag","");
  var cons=document.getElementById("locHeroConsensus");if(cons){cons.textContent="多源定位核对中…";cons.className="loc-consensus warn";}
  paintLocPurityBar(null,false);
  set("ipBig","检测中…");html("flagImg","");set("exitLoc","检测中…");set("exitIsp","正在询问回显服务…");set("exitSrc","");
  set("domIp","检测中…");html("domFlag","");set("domLoc","向国内回显服务询问直连出口…");set("domIsp","");set("domSrc","");set("domTag","检测中");
  paintAttrBadges(document.getElementById("exitAttrNative"),document.getElementById("exitAttrType"),null);
  paintAttrBadges(document.getElementById("domAttrNative"),document.getElementById("domAttrType"),null);
  paintPurity(document.getElementById("scoreNum"),document.getElementById("purityBadge"),document.getElementById("scoreRisk"),null,false,ringEls("scoreRing","scoreRingArc","scoreGrade"));
  paintPurity(document.getElementById("domScore"),document.getElementById("domPurityBadge"),document.getElementById("domRisk"),null,false,ringEls("domRing","domRingArc","domGrade"));
  var band=document.getElementById("bandChip");if(band){band.textContent="检测中";band.className="band-chip band-unknown";}
  var db=document.getElementById("domBand");if(db){db.textContent="检测中";db.className="band-chip band-unknown";}
  var mapEl=document.getElementById("exitMap");if(mapEl)mapEl.style.backgroundImage="";
  var attrEl=document.getElementById("mapAttr");if(attrEl)attrEl.hidden=true;
  var prov=document.getElementById("provBadge");if(prov)prov.style.display="none";
  set("confidence","-");set("dataState","检测中");
  var v6Out=document.getElementById("v6Out");if(v6Out)v6Out.innerHTML="检测中…";
  var v6Warn=document.getElementById("v6Warn");if(v6Warn)v6Warn.style.display="none";
  var result=document.getElementById("result");if(result)result.hidden=false;
}
function setDetecting(on,text){
  if(!detectingRow)return;
  detectingRow.hidden=!on;
  if(on&&text){var t=document.getElementById("detectingText");if(t)t.textContent=text;}
}
// v0.9.24 不再用 IPv6 回显决定主卡：回显域名可能被智能分流到另一节点（香港），
// 主卡恒查服务器直连 IP（不带 ip 参数），与竞品口径一致；回显只作分流对照。
var __queryProgressTimer=null;
function startQueryProgress(label){
  var box=document.getElementById("queryProgress"),fill=document.getElementById("queryProgressFill"),txt=document.getElementById("queryProgressText"),btn=document.getElementById("queryBtn"),inp=document.getElementById("ipInput");
  if(box)box.hidden=false;
  if(btn){btn.disabled=true;btn.textContent="查询中…";}
  if(inp)inp.disabled=true;
  var t0=Date.now();
  var stages=[[0,12,"正在连接数据源，查询 "+label+" …"],[1200,38,"多源定位核对中…"],[3000,62,"代理 / VPN / 黑名单检测中…"],[5500,82,"汇总评分中，快好了…"],[9000,92,"数据源响应较慢，还在等结果…"]];
  function paint(){
    var el=Date.now()-t0,cur=stages[0];
    stages.forEach(function(st){if(el>=st[0])cur=st;});
    if(fill)fill.style.width=cur[1]+"%";
    if(txt)txt.textContent=cur[2]+"（已等待 "+Math.max(1,Math.round(el/1000))+" 秒）";
  }
  paint();
  if(__queryProgressTimer)clearInterval(__queryProgressTimer);
  __queryProgressTimer=setInterval(paint,500);
}
function stopQueryProgress(ok,msg){
  if(__queryProgressTimer){clearInterval(__queryProgressTimer);__queryProgressTimer=null;}
  var box=document.getElementById("queryProgress"),fill=document.getElementById("queryProgressFill"),txt=document.getElementById("queryProgressText"),btn=document.getElementById("queryBtn"),inp=document.getElementById("ipInput");
  if(fill)fill.style.width=ok?"100%":"0";
  if(txt)txt.textContent=msg||(ok?"查询完成":"查询失败");
  if(btn){btn.disabled=false;btn.textContent="查询";}
  if(inp)inp.disabled=false;
  if(ok)setTimeout(function(){if(box)box.hidden=true;},450);
}
function query(ip,fresh,opts){
  opts=opts||{};
  lastQueryIp=ip||"";
  var gen=++__queryGen;
  if(!ip||fresh)resetMainCards(); // 自动检测/重新检测不用缓存旧出口
  errorBox.style.display="none";
  setDetecting(true,ip?"检测中…":"检测中…正在确认服务器直连出口");
  statusEl.textContent="检测中…";
  var targetPromise;
  if(!ip){
    // v0.9.23 快+准 + v0.9.24 主出口口径：fast 回的即服务器直连 IP/定位秒出，
    // 完整报告查同一个服务器 IP 校正；回显服务结果永不覆盖主卡。
    fetch("/api/check?phase=fast",{cache:"no-store"}).then(function(res){return res.json();}).then(function(f){
      if(gen!==__queryGen||!f||!f.ok||!f.location||lastReport)return;
      var loc=f.location,place=zhPlace(loc);
      var cc=loc.countryCode||"";
      document.getElementById("locHeroPlace").textContent=place||"检测中…";
      document.getElementById("locHeroFlag").innerHTML=cc?'<img src="https://flagcdn.com/w80/'+esc(cc.toLowerCase())+'.png" alt="'+esc(cc)+'" style="width:28px;height:auto;border-radius:4px;vertical-align:middle;box-shadow:0 1px 4px rgba(0,0,0,.25)" onerror=this.remove()>':"";
      document.getElementById("locHeroIp").textContent=f.ip?maskIp(f.ip,"foreign"):"";
      var net=f.network||{};
      document.getElementById("locHeroIsp").textContent=[net.org,net.asn].filter(Boolean).join(" · ");
      var cons=document.getElementById("locHeroConsensus");
      if(cons){cons.textContent="Cloudflare 定位 · 12 源核对中…";cons.className="loc-consensus warn";}
      document.getElementById("ipBig").textContent=f.ip?maskIp(f.ip,"foreign"):"检测中…";
      document.getElementById("exitLoc").textContent=place||"检测中…";
      document.getElementById("exitIsp").textContent=[net.org,net.asn].filter(Boolean).join(" · ")||"正在询问回显服务…";
    }).catch(function(){});
  }
  // 自动检测不带 ip 参数：服务端用 cf-connecting-ip（服务器直连，IPv6 连接自然优先），
  // 不等回显、不被回显覆盖；手动查询才带 ip。
  targetPromise=Promise.resolve(ip?{ip:ip,src:null,auto:false}:{ip:"",src:null,auto:true});
  targetPromise.then(function(target){
    if(!target||gen!==__queryGen)return null;
    var qs=[];if(target.ip)qs.push("ip="+encodeURIComponent(target.ip));qs.push("src=main");if(fresh)qs.push("fresh=1");
    var url="/api/check?"+qs.join("&");
    // 15 秒超时：上游慢/挂时不许无限「检测中」，超时给明确提示可重试
    var ctrl=("AbortController" in window)?new AbortController():null;
    var timedOut=false;
    var timer=ctrl?setTimeout(function(){timedOut=true;ctrl.abort();},15000):null;
    return fetch(url,{cache:"no-store",signal:ctrl?ctrl.signal:undefined})
      .then(function(res){return res.json();})
      .then(function(r){return {target:target,r:r,timer:timer};})
      .catch(function(e){if(timer)clearTimeout(timer);e.__timedOut=timedOut;throw e;});
  }).then(function(o){
    if(!o||gen!==__queryGen)return; // 旧请求晚回不许覆盖新出口
    if(o.timer)clearTimeout(o.timer);
    setDetecting(false);
    var r=o.r;
    if(!r.ok){statusEl.textContent="检测失败";if(opts.keepModal)stopQueryProgress(false,"查询失败，请检查输入后重试");showError(r.error||"检测失败，请检查 IP 或域名格式后重试");return;}
    statusEl.textContent=r.domain?"已查询 "+r.domain+" → "+maskIp(r.ip):ip?"已查询 "+maskIp(r.ip):"这是你当前的出口 IP";
    render(r);
    if(opts.keepModal){stopQueryProgress(true,"查询完成");setTimeout(function(){closeSearch();var h=document.getElementById("locHero");if(h)h.scrollIntoView({behavior:"smooth",block:"start"});},480);}
    if(o.target.auto){
      var es=document.getElementById("exitSrc");
      if(es)es.textContent="服务器直连 IP（Cloudflare 连接数据）";
      if(r.ip&&r.ip.indexOf(":")>=0){
        var vt=document.getElementById("v6Title");
        if(vt)vt.innerHTML='IPv4 出口 <small>次要行：双栈时 IPv4 与 IPv6 可能走不同出口</small>';
      }
    }
  }).catch(function(e){
    if(gen!==__queryGen)return;
    setDetecting(false);
    statusEl.textContent="检测失败";
    if(opts.keepModal)stopQueryProgress(false,e&&e.__timedOut?"查询超时，请稍后重试":"查询失败，请稍后重试");
    showError(e&&e.__timedOut?"检测超时（15 秒）：数据源响应太慢，请稍后点「检测我当前的出口 IP」或重新输入 IP 再试。":"网络请求失败，请稍后再试。");
  });
}
document.getElementById("searchForm").addEventListener("submit",function(ev){
  ev.preventDefault();
  var v=document.getElementById("ipInput").value.trim();
  if(v){startQueryProgress(v);query(v,false,{keepModal:true});}else{startQueryProgress("");stopQueryProgress(false,"请先输入要查询的 IPv4、IPv6 地址或域名。");}
});
// v0.5.5 搜索弹窗：页面不再常驻大搜索框，顶栏按钮/Ctrl K/芯片/工具卡打开弹窗
function openSearch(){
  var m=document.getElementById("tool-ip"),bd=document.getElementById("searchBackdrop");
  if(m)m.hidden=false;
  if(bd)bd.hidden=false;
  document.body.classList.add("panel-open");
  var inp=document.getElementById("ipInput");
  setTimeout(function(){if(inp&&inp.focus){inp.focus();if(inp.select)inp.select();}},60);
}
function closeSearch(){
  var m=document.getElementById("tool-ip"),bd=document.getElementById("searchBackdrop");
  if(m)m.hidden=true;
  if(bd)bd.hidden=true;
  if(!document.querySelector(".panel:not([hidden])"))document.body.classList.remove("panel-open");
}
function focusSearch(){openSearch();}
document.getElementById("topSearchBtn").addEventListener("click",openSearch);
// v0.9.14 顶栏工具箱：点开 12 工具，点工具/点外/Esc 收起
(function(){
  var btn=document.getElementById("toolsMenuBtn"),menu=document.getElementById("toolsMenu");
  if(!btn||!menu)return;
  function setTools(open){menu.hidden=!open;btn.setAttribute("aria-expanded",open?"true":"false");}
  btn.addEventListener("click",function(ev){ev.stopPropagation();setTools(menu.hidden);});
  menu.addEventListener("click",function(ev){if(ev.target.closest("[data-open]"))setTools(false);});
  if(document.addEventListener)document.addEventListener("click",function(ev){if(!menu.hidden&&!ev.target.closest(".tools-menu-wrap"))setTools(false);});
  if(document.addEventListener)document.addEventListener("keydown",function(ev){if(ev.key==="Escape")setTools(false);});
})();
document.getElementById("searchCloseBtn").addEventListener("click",closeSearch);
var searchBackdropEl=document.getElementById("searchBackdrop");
if(searchBackdropEl)searchBackdropEl.addEventListener("click",closeSearch);
if(document.addEventListener)document.addEventListener("keydown",function(ev){
  if((ev.ctrlKey||ev.metaKey)&&(ev.key==="k"||ev.key==="K")){ev.preventDefault();openSearch();}
  if(ev.key==="Escape")closeSearch();
});
document.getElementById("meBtn").addEventListener("click",function(){
  document.getElementById("ipInput").value="";
  startQueryProgress("当前出口 IP");
  query("",false,{keepModal:true});
});
document.getElementById("refreshBtn").addEventListener("click",function(){
  window.__forceEcho=true; // v0.7.6 重新检测强制全部回显重问、国内评分重查，不用旧结果
  query(lastQueryIp,true);
});
// v0.9.18 位置头牌刷新当前位置：强制回显重问当前出口，不用缓存旧位置
var locRefreshBtn=document.getElementById("locRefreshBtn");
if(locRefreshBtn)locRefreshBtn.addEventListener("click",function(){
  window.__forceEcho=true;
  var inp=document.getElementById("ipInput");if(inp)inp.value="";
  query("",true);
});
function copyText(text,btn){
  function done(){var old=btn.textContent;btn.textContent="已复制";setTimeout(function(){btn.textContent=old;},1400);}
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(function(){showError("复制失败，请手动复制。");});
  }else{showError("浏览器不支持一键复制，请手动复制。");}
}
document.getElementById("copyIp").addEventListener("click",function(){
  if(lastReport)copyText(maskIp(lastReport.ip,"foreign"),this);
});
document.getElementById("copySummary").addEventListener("click",function(){
  if(!lastReport)return;
  var r=lastReport,loc=r.location||{},net=r.network||{};
  var lines=[
    (r.domain?"域名："+r.domain+" → ":"")+"IP："+maskIp(r.ip,"foreign"),
    "IP 纯净度："+(r.score==null?"未检测":(100-r.score)+(r.provisional?"*":""))+" · 风险百分比："+(r.scoreDisplay||(r.score==null?"未检测":r.score+"%"))+"（"+(r.verdictLabel||r.band)+"，置信度"+(r.confidence||"-")+"）",
    "归属地："+(zhPlace(loc," / ")||"未检测"),
    "网络："+(net.type||"未检测")+" · "+([net.asn,net.org].filter(Boolean).join(" ")||""),
    "扣分："+((r.deductions||[]).map(function(d){return d.item+" +"+d.points;}).join("；")||"无"),
    "说明：本站口径，不是封号概率；未检测项不等于干净。"
  ];
  copyText(lines.join("\\n"),this);
});
function beacon(slot,event){
  try{fetch("/api/promo-event",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({slot:slot,event:event}),keepalive:true});}catch(e){}
}
// 侧边推广关闭按钮：本会话隐藏（sessionStorage，关浏览器恢复）
try{var promoHidden=JSON.parse(sessionStorage.getItem("promoHidden")||"[]");promoHidden.forEach(function(slot){var w=document.querySelector('[data-promo-wrap="'+slot+'"]');if(w)w.style.display="none";});}catch(e){}
document.querySelectorAll("[data-promo-close]").forEach(function(btn){btn.addEventListener("click",function(ev){ev.preventDefault();ev.stopPropagation();var slot=btn.getAttribute("data-promo-close");var w=document.querySelector('[data-promo-wrap="'+slot+'"]');if(w)w.style.display="none";try{var arr=JSON.parse(sessionStorage.getItem("promoHidden")||"[]");if(arr.indexOf(slot)<0)arr.push(slot);sessionStorage.setItem("promoHidden",JSON.stringify(arr));}catch(e){}});});
document.querySelectorAll(".promo-card").forEach(function(el){var w=el.closest("[data-promo-wrap]");if(w&&w.style.display==="none")return;beacon(el.getAttribute("data-promo-slot"),"impression");});
document.querySelectorAll("[data-promo-click]").forEach(function(el){
  el.addEventListener("click",function(){beacon(el.getAttribute("data-promo-click"),"click");});
});
// ===== v0.4 紧凑页：详情面板单开，默认全藏 =====
function closePanels(scrollBack){
  document.querySelectorAll(".panel").forEach(function(el){el.hidden=true;});
  document.querySelectorAll(".tool-card.active").forEach(function(el){el.classList.remove("active");});
  var bd=document.getElementById("panelBackdrop");if(bd)bd.hidden=true;
  document.body.classList.remove("panel-open");
  if(typeof location!=="undefined"&&location.hash.indexOf("#tool=")===0&&typeof history!=="undefined")history.replaceState(null,"",location.pathname+location.search);
}
function openPanel(name){
  if(name==="ip"){closePanels(false);focusSearch();return;}
  if(name==="speed"){closePanels(false);var sp=document.getElementById("speedCard");if(sp)sp.scrollIntoView({behavior:"smooth",block:"start"});return;}
  if(name==="status"){closePanels(false);var md=document.getElementById("moreDetails");if(md)md.open=true;var st=document.getElementById("tool-status");if(st)st.scrollIntoView({behavior:"smooth",block:"start"});return;}
  var target=document.querySelector('[data-panel="'+name+'"]');
  if(!target)return;
  var wasHidden=target.hidden;
  document.querySelectorAll(".panel").forEach(function(el){el.hidden=true;});
  document.querySelectorAll(".tool-card.active").forEach(function(el){el.classList.remove("active");});
  if(!wasHidden){closePanels(false);return;} // 再点一次收起
  target.hidden=false;target.scrollTop=0;
  var bd=document.getElementById("panelBackdrop");if(bd)bd.hidden=false;
  document.body.classList.add("panel-open");
  var card=document.querySelector('.tool-card[data-open="'+name+'"]');
  if(card)card.classList.add("active");
  if(typeof history!=="undefined")history.replaceState(null,"","#tool="+name);
  var cb=target.querySelector(".panel-close");if(cb)cb.focus();
}
document.querySelectorAll(".panel").forEach(function(el){
  var b=document.createElement("button");
  b.type="button";b.className="panel-close";b.textContent="✕ 收起";b.setAttribute("aria-label","收起当前面板");
  b.addEventListener("click",function(){closePanels(true);});
  el.insertBefore(b,el.firstChild);
});
var panelBackdropEl=document.getElementById("panelBackdrop");
if(panelBackdropEl)panelBackdropEl.addEventListener("click",function(){closePanels(false);});
if(document.addEventListener)document.addEventListener("keydown",function(ev){if(ev.key==="Escape")closePanels(false);});
document.querySelectorAll("[data-open]").forEach(function(el){
  el.addEventListener("click",function(ev){ev.preventDefault();openPanel(el.getAttribute("data-open"));});
});
document.querySelectorAll("[data-nav]").forEach(function(el){
  el.addEventListener("click",function(ev){
    ev.preventDefault();closePanels(false);
    var r=document.getElementById("result");
    if(r&&!r.hidden)r.scrollIntoView({behavior:"smooth",block:"start"});
    else window.scrollTo({top:0,behavior:"smooth"});
  });
});
(function(){
  if(typeof location==="undefined")return;
  var m=location.hash.match(/#tool=([a-z]+)/)||location.hash.match(/#tool-([a-z]+)/);
  if(m)openPanel(m[1]);
  else if(location.hash==="#rules")openPanel("rules");
  else if(location.hash==="#faq")openPanel("faq");
  else if(location.hash==="#privacy")openPanel("privacy");
})();
// ===== 问候小结卡（原创文案，本地生成）=====
function greetHash(){
  try{
    var cv=document.createElement("canvas");cv.width=240;cv.height=60;
    var ctx=cv.getContext("2d");ctx.font="16px Arial";ctx.fillText("greet",4,24);
    return simpleHash(cv.toDataURL()+"|"+(navigator.userAgent||"")+"|"+screen.width+"x"+screen.height);
  }catch(e){return "未检测";}
}
// v0.9.22 鸡汤扩库 + 节日问候（站长确认）：原创文案，6 个时段各 8 句共 48 句，
// 每次刷新页面随机一句（同一次打开内检测多次渲染不跳句）；节日当天节日问候优先于鸡汤。
// 公历节日固定日期 + 母亲节/父亲节/感恩节（第几个星期几）+ 清明/冬至（2000-2099 节气近似公式）；
// 农历节日用 Intl 中国历（闰月不算节日，除夕=明天是正月初一），不支持时只走公历。
var GREETING_QUOTES={
  night:["夜色再深，也别忘了给自己留一盏灯。","先好好休息，明天的事明天再赢。","把烦恼调成静音，今晚只管睡个好觉。","星星不赶路，你也不必熬夜赶路。","关掉屏幕，也给大脑放个假。","今天已经很努力了，剩下的交给明天。","夜里想不通的事，睡醒往往就有答案。","愿你梦里有风，醒来有光。"],
  morning:["新的一天从容开始，好运正在路上。","把清晨过好，今天就赢了一半。","先吃好早餐，再去征服今天。","阳光已经上班，你也慢慢进入状态。","给今天留一点期待，也给自己留一点耐心。","起床这一步都做到了，后面没有那么难。","清晨的风很干净，愿你的心情也是。","不用一下子跑远，先稳稳迈出第一步。"],
  forenoon:["一步一步来，慢一点也算前进。","专注眼前这一件小事，就是很好的开始。","把难事拆小，一件一件解决。","上午的效率最贵，先做最重要的那件。","不慌不忙，也是一种本事。","今天的进度条，由你亲手往前推。","遇到卡点先喝口水，思路会自己回来。","认真做事的人，运气一般不会太差。"],
  noon:["停一停、吃口热饭，下午才有力气。","中午给自己充个电，下午继续发光。","午饭要好好吃，午休也要好好睡。","上午辛苦了，中午对自己好一点。","把上午的疲惫放下，下午重新出发。","一顿热饭，就是最实在的治愈。","眯一会儿不算偷懒，是给下午蓄力。","太阳正好，心情也晒一晒。"],
  afternoon:["下午的风很轻，愿你的事也顺一点。","再坚持一下，今天的努力不会白费。","困了就站起来走走，灵感在路上。","把剩下的事排个序，一件件收尾。","下午茶的时间，留给自己五分钟。","慢工也能出细活，别跟自己较劲。","今天的你，比昨天又多懂了一点。","阳光偏西，好事也在慢慢靠近。"],
  evening:["忙了一天，愿晚风替你卸下疲惫。","把今天收个好尾，明天再轻装出发。","晚饭慢慢吃，日子慢慢过。","今天不管顺不顺，都已经翻篇了。","陪陪家人，或者陪陪自己，都很好。","把手机放远一点，夜晚会安静很多。","愿你今晚有个好梦，明天有个好运气。","一天的辛苦，值得一杯热茶犒劳。"]
};
var HOLIDAY_GREETINGS={
  "S1-1":["元旦快乐，新的一年愿你事事有回音。","新年第一天，愿好运从今天开始排队。"],
  "S2-14":["情人节快乐，愿你被爱，也懂得爱自己。","今天宜说喜欢，也宜对自己好一点。"],
  "S3-8":["妇女节快乐，愿每一位女性都被温柔以待。","今天向了不起的她致敬，也别忘了犒劳自己。"],
  "S3-12":["植树节快乐，愿你种下的努力都长成大树。","今天宜种一棵树，也宜种下一个好习惯。"],
  "S5-1":["劳动节快乐，辛苦的人今天好好休息。","每一份努力都值得被看见，节日快乐。"],
  "S5-4":["青年节快乐，愿你永远有出发的勇气。","年轻不是年龄，是心里还有火。"],
  "S6-1":["儿童节快乐，愿你心里的小孩一直都在。","今天可以幼稚一点，快乐最重要。"],
  "S9-10":["教师节快乐，向传道授业的老师道声辛苦。","一朝为师，恩情难忘，节日快乐。"],
  "S10-1":["国庆快乐，愿山河锦绣、日子安稳。","举国同庆，愿你假期愉快、出行平安。"],
  "S10-31":["万圣节快乐，愿今晚只有糖果没有惊吓。","不给糖就捣蛋，祝你玩得开心。"],
  "S12-24":["平安夜快乐，愿你平安喜乐、事事顺心。","今夜星光很亮，愿好运陪你入梦。"],
  "S12-25":["圣诞快乐，愿礼物和好运一起到。","铃儿响叮当，祝你节日愉快。"],
  "S12-31":["跨年快乐，把今年的好运带进明年。","今晚一起倒数，迎接全新的开始。"],
  "QINGMING":["清明时节，慎终追远，也珍惜眼前人。","春风送暖，愿逝者安息、生者安康。"],
  "DONGZHI":["冬至快乐，记得吃饺子或汤圆，暖暖过冬。","冬至大如年，愿你从今天起好运渐长。"],
  "MOTHER":["母亲节快乐，记得给妈妈打个电话。","妈妈的爱最实在，今天好好陪陪她。"],
  "FATHER":["父亲节快乐，记得跟爸爸说声辛苦了。","爸爸不善言辞，爱却一直都在。"],
  "THANKSGIVING":["感恩节快乐，感谢生活里每一个帮过你的人。","心怀感恩，日子会越过越暖。"],
  "L1-1":["春节快乐，愿你新的一年福气满满。","大年初一拜大年，祝你万事顺遂。"],
  "L1-15":["元宵节快乐，愿你团团圆圆、甜甜蜜蜜。","今晚月圆人圆，记得吃碗汤圆。"],
  "L2-2":["龙抬头，好运抬头，愿你一年顺顺当当。","二月二龙抬头，剪个头、迎好运。"],
  "L5-5":["端午安康，愿你粽子香甜、平安顺遂。","端午节快乐，记得吃粽子、挂艾草。"],
  "L7-7":["七夕快乐，愿有情人终成眷属。","今晚星河滚烫，愿你遇见对的人。"],
  "L7-15":["中元节，慎终追远，愿家人平安健康。","心怀敬意，珍惜当下，愿一切安好。"],
  "L8-15":["中秋快乐，愿你月圆人圆事事圆。","千里共婵娟，祝你团圆美满。"],
  "L9-9":["重阳节快乐，愿长辈健康长寿。","登高望远，愿你步步高升。"],
  "L12-8":["腊八节快乐，喝碗腊八粥，暖暖过冬。","过了腊八就是年，年味越来越浓了。"],
  "L12-23":["小年快乐，扫尘迎新，准备过年啦。","小年到，愿你灶台有烟火、心里有温暖。"],
  "CHUXI":["除夕快乐，愿你团团圆圆守岁迎新。","今夜辞旧迎新，愿明年事事顺心。"],
  "GUOQING_ZHONGQIU":["国庆中秋双节同庆，愿你家国同圆、双倍快乐。","双节相逢，祝你假期愉快、团圆美满。"],
  "YUANDAN_CHUNJIE":["元旦春节双节同庆，愿你新年双倍好运。","双节相逢，祝你福气满满、万事顺遂。"]
};
function greetingPeriod(h){return h<6||h>=23?"night":h<9?"morning":h<12?"forenoon":h<14?"noon":h<18?"afternoon":"evening";}
function lunarMonthDay(date){
  try{
    var parts=new Intl.DateTimeFormat("en-u-ca-chinese",{month:"numeric",day:"numeric"}).formatToParts(date),m="",d=0;
    for(var i=0;i<parts.length;i++){
      if(parts[i].type==="month")m=parts[i].value;
      else if(parts[i].type==="day")d=parseInt(parts[i].value,10);
    }
    var month=parseInt(m,10);
    if(!month||!d)return null;
    return {month:month,day:d,leap:m.indexOf("bis")>=0};
  }catch(e){return null;}
}
function nthWeekdayOfMonth(now,weekday,n){
  return now.getDay()===weekday&&Math.floor((now.getDate()-1)/7)+1===n;
}
function solarTermDay(year,constant){
  var y=year%100;
  return Math.floor(y*0.2422+constant)-Math.floor(y/4);
}
function holidayGreetingKey(now){
  var m=now.getMonth()+1,d=now.getDate(),year=now.getFullYear(),solar="",lunar="";
  if(year>=2000&&year<2100&&m===4&&d===solarTermDay(year,4.81))solar="QINGMING";
  else if(year>=2000&&year<2100&&m===12&&d===solarTermDay(year,21.94))solar="DONGZHI";
  else if(m===5&&nthWeekdayOfMonth(now,0,2))solar="MOTHER";
  else if(m===6&&nthWeekdayOfMonth(now,0,3))solar="FATHER";
  else if(m===11&&nthWeekdayOfMonth(now,4,4))solar="THANKSGIVING";
  else{solar="S"+m+"-"+d;if(!HOLIDAY_GREETINGS[solar])solar="";}
  var ld=lunarMonthDay(now);
  if(ld&&!ld.leap){
    var tomorrow=lunarMonthDay(new Date(year,m-1,d+1,12));
    if(ld.month===12&&tomorrow&&tomorrow.month===1&&tomorrow.day===1&&!tomorrow.leap)lunar="CHUXI";
    else{lunar="L"+ld.month+"-"+ld.day;if(!HOLIDAY_GREETINGS[lunar])lunar="";}
  }
  if(solar==="S10-1"&&lunar==="L8-15")return "GUOQING_ZHONGQIU";
  if(solar==="S1-1"&&lunar==="L1-1")return "YUANDAN_CHUNJIE";
  return lunar||solar;
}
function pickGreetingQuote(now,rand){
  var random=typeof rand==="function"?rand:Math.random;
  var key=holidayGreetingKey(now);
  var pool=key?HOLIDAY_GREETINGS[key]:GREETING_QUOTES[greetingPeriod(now.getHours())];
  var idx=Math.floor(random()*pool.length);
  if(idx<0)idx=0;
  if(idx>=pool.length)idx=pool.length-1;
  return pool[idx];
}
var greetingQuoteCache={key:"",quote:""};
function currentGreetingQuote(now){
  var key=now.getFullYear()+"-"+(now.getMonth()+1)+"-"+now.getDate()+"-"+greetingPeriod(now.getHours());
  if(greetingQuoteCache.key!==key)greetingQuoteCache={key:key,quote:pickGreetingQuote(now)};
  return greetingQuoteCache.quote;
}
function renderGreeting(){
  var out=document.getElementById("greetOut");if(!out)return;
  var r=lastReport,loc=(r&&r.location)||{};
  var now=new Date(),h=now.getHours();
  var hello=h<6?"夜深了":h<9?"早上好":h<12?"上午好":h<14?"中午好":h<18?"下午好":h<23?"晚上好":"夜深了";
  // v0.9.22 鸡汤扩库随机 + 节日问候优先（见上方 GREETING_QUOTES / HOLIDAY_GREETINGS）
  var quote=currentGreetingQuote(now);
  // v0.9.20 问候卡背景=当前地区地图：有可信经纬度才加载 OSM 瓦片并显示署名，没有保持纯色
  var greetCard=document.getElementById("greetCard"),greetMap=document.getElementById("greetMap"),greetAttr=document.getElementById("greetMapAttr");
  if(greetMap&&typeof loc.latitude==="number"&&typeof loc.longitude==="number"){
    greetMap.style.backgroundImage="url("+mapTileUrl(loc.latitude,loc.longitude)+")";
    if(greetAttr)greetAttr.hidden=false;
    if(greetCard&&greetCard.classList)greetCard.classList.add("has-map");
  }else if(greetMap){
    greetMap.style.backgroundImage="";
    if(greetAttr)greetAttr.hidden=true;
    if(greetCard&&greetCard.classList)greetCard.classList.remove("has-map");
  }
  var city=zhCity(loc); // v0.9.25 问候中文地名
  var ua=navigator.userAgent||"";
  var browser=ua.indexOf("Edg/")>=0?"Edge":ua.indexOf("Chrome/")>=0?"Chrome":ua.indexOf("Firefox/")>=0?"Firefox":ua.indexOf("Safari/")>=0?"Safari":"浏览器";
  var os=ua.indexOf("Windows")>=0?"Windows":ua.indexOf("Android")>=0?"Android":(ua.indexOf("iPhone")>=0||ua.indexOf("iPad")>=0)?"iOS":ua.indexOf("Mac OS")>=0?"macOS":ua.indexOf("Linux")>=0?"Linux":"设备";
  var tz="未检测";try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||tz;}catch(e){}
  var lines=[];
  // v0.9.21 鸡汤句同行跟在问候语后面（站长确认），不再单独成块
  lines.push("<p>"+hello+(city?"，来自 <b>"+esc(city)+"</b> 的朋友":"")+"。"+'<span class="quote">'+esc(quote)+"</span></p>");
  if(r){
    var scoreTxt=r.score==null?"还没测出分数":"IP 纯净度 <b>"+(100-r.score)+(r.provisional?"*":"")+"</b>、风险百分比 <b>"+esc(r.scoreDisplay||(r.score+"%"))+"</b>（"+esc(r.verdictLabel||r.band||"")+"）";
    lines.push("<p>你访问海外站点时走的出口是 <b>"+esc(maskIp(r.ip))+"</b>，"+scoreTxt+"。"+
      (domReport&&domIpFound&&domIpFound!==r.ip?"访问国内站点时走的是直连 <b>"+esc(maskDomIp(domIpFound))+"</b>，说明分流在正常工作。":"")+"</p>");
  }
  lines.push("<p>这台 "+esc(os)+" 设备有 "+(navigator.hardwareConcurrency||"未检测")+" 个 CPU 线程，屏幕 "+
    (window.screen?screen.width+" × "+screen.height:"未检测")+"，浏览器是 "+esc(browser)+"，语言 "+
    esc(navigator.language||"未检测")+"，时区 "+esc(tz)+"。</p>");
  lines.push("<p>提醒一句：就算清掉 Cookie，网站仍可能凭浏览器指纹 <b>"+esc(greetHash())+"</b> 认出这台设备。以上信息只在你的浏览器里生成，没有上传。</p>");
  lines.push('<p class="sig">—— 本站的网络小结</p>');
  out.innerHTML=lines.join("");
}

runProbes(); // v0.4：AI/连通性延迟打开页面即真实测量，不等主检测、不放演示数字
renderGreeting();
query("");
</script>
</body>
</html>`;
  return localizePage(html, canonicalUrl, lang);
}
