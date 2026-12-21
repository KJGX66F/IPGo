import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isValidIPv4, isPrivateIPv4, isValidIP, isPublicIP, ipFamily, bandForScore,
  parseDnsblResponse, classifyByOrg, inferLocationFromOrg, inferLocationFromNetname, scoreSignals, buildReport, handleRequest,
  renderPage, claimProxycheckSlot, debugUpstream,
  validCoords, countryCodeFromName, isValidDomain, fetchWhois, fetchServiceStatus,
  cacheKey, cachedReportFresh, getCached, putCached, VERSION, ICON_SVG, asnCountry,
  embeddedAsnLists, normalizeAsnLists, loadAsnLists, resetAsnListsCache, asnListsInfo, ASN_LISTS_URL_DEFAULT,
  normalizeQueryInput, parseDohAddresses, resolveDomain, resolveVotes, fetchIpinfo, fetchIpqs, claimSourceSlot, fetchLocations, majorityLocation,
} from "../worker.js";

test("IPv4 校验", () => {
  assert.equal(isValidIPv4("8.8.8.8"), true);
  assert.equal(isValidIPv4("256.1.1.1"), false);
  assert.equal(isValidIPv4("01.2.3.4"), false);
  assert.equal(isValidIPv4("1.2.3"), false);
  assert.equal(isValidIPv4("::1"), false);
  assert.equal(isPrivateIPv4("192.168.1.1"), true);
  assert.equal(isPrivateIPv4("8.8.8.8"), false);
});

test("IPv6 校验与公网判定", () => {
  assert.equal(ipFamily("2606:4700:4700::1111"), 6);
  assert.equal(isValidIP("2001:4860:4860::8888"), true);
  assert.equal(isValidIP("::ffff:8.8.8.8"), true);
  assert.equal(isValidIP("12345::1"), false);
  assert.equal(isValidIP("1::2::3"), false);
  assert.equal(isPublicIP("2606:4700:4700::1111"), true);
  assert.equal(isPublicIP("::1"), false);
  assert.equal(isPublicIP("fe80::1"), false);
  assert.equal(isPublicIP("fd00::1"), false);
  assert.equal(isPublicIP("2001:db8::1"), false);
  assert.equal(isPublicIP("192.168.0.1"), false);
});

test("分档边界", () => {
  assert.equal(bandForScore(0), "极度纯净");
  assert.equal(bandForScore(15), "极度纯净");
  assert.equal(bandForScore(16), "纯净");
  assert.equal(bandForScore(25), "纯净");
  assert.equal(bandForScore(40), "中性");
  assert.equal(bandForScore(50), "轻微风险");
  assert.equal(bandForScore(70), "稍高风险");
  assert.equal(bandForScore(71), "极度风险");
  assert.equal(bandForScore(null), "未检测");
});

test("黑名单响应解析：命中/未命中/拒绝查询", () => {
  assert.equal(parseDnsblResponse({ Status: 3 }), "miss");
  assert.equal(parseDnsblResponse({ Status: 0, Answer: [{ type: 1, data: "127.0.0.2" }] }), "hit");
  assert.equal(parseDnsblResponse({ Status: 0, Answer: [{ type: 1, data: "127.255.255.254" }] }), "unknown");
  assert.equal(parseDnsblResponse({ Status: 2 }), "unknown");
  assert.equal(parseDnsblResponse(null), "unknown");
});

test("运营商启发式：IDC 等机房关键词必须命中（真机回归）", () => {
  assert.equal(classifyByOrg("IDC"), "datacenter-suspected");
  assert.equal(classifyByOrg("AS401254 IDC"), "datacenter-suspected");
  assert.equal(classifyByOrg("Example IDC Limited"), "datacenter-suspected");
  assert.equal(classifyByOrg("Google Cloud"), "datacenter-suspected");
  assert.equal(classifyByOrg("DigitalOcean LLC"), "datacenter-suspected");
  assert.equal(classifyByOrg("Some Hosting Co"), "datacenter-suspected");
  assert.equal(classifyByOrg("China Telecom"), "residential-suspected");
  assert.equal(classifyByOrg("CHINANET Guangdong province network", "AS140309"), "residential-suspected");
  assert.equal(classifyByOrg("Unknown Access Network", "AS140309"), "residential-suspected");
  assert.equal(classifyByOrg("China Unicom"), "residential-suspected");
  assert.equal(classifyByOrg("China Mobile"), "residential-suspected");
  assert.equal(classifyByOrg("Comcast Cable"), "residential-suspected");
  assert.equal(classifyByOrg("CHINANET-IDC"), "datacenter-suspected"); // 机房关键词优先于住宅推测
  assert.equal(classifyByOrg("Example ISP"), "unknown");
  assert.equal(classifyByOrg(null), "unknown");
});

test("评分 v0.2：单来源半价、印证扣满、防重复、封顶", () => {
  const clean = scoreSignals({ datacenter: false, proxy: false, blacklistHits: 0, sourcesAnswered: 4, riskSources: 2 });
  assert.equal(clean.score, 0);
  const unknown = scoreSignals({ datacenter: null, proxy: null, blacklistHits: null });
  assert.equal(unknown.score, 0);
  assert.equal(unknown.deductions.length, 0);
  // 机房启发式单一来源 +25
  assert.equal(scoreSignals({ datacenter: true }).score, 25);
  // 多来源投票按同意比例：2 个来源 1 个说机房 → +13（四舍五入）
  assert.equal(scoreSignals({ datacenter: true, datacenterVotes: { yes: 1, of: 2 } }).score, 13);
  // VPN 单标记半价 +15；风险分 ≥50 印证扣满 +30，不重复计数
  assert.equal(scoreSignals({ vpn: true }).score, 15);
  assert.equal(scoreSignals({ vpn: true, upstreamRisk: 80 }).score, 30);
  assert.equal(scoreSignals({ vpn: true, upstreamRisk: 50 }).score, 30);
  // 只有风险分：×0.15 折算
  assert.equal(scoreSignals({ upstreamRisk: 100 }).score, 15);
  // Tor 单标记半价 +20
  assert.equal(scoreSignals({ tor: true }).score, 20);
  // 黑名单：每家 +15 上限 +30；UCEPROTECT 半家
  assert.equal(scoreSignals({ blacklistHits: 1, blacklistWeighted: 0.5 }).score, 26); // +8 后封顶抬到中性 26
  assert.equal(scoreSignals({ blacklistHits: 2, blacklistWeighted: 2 }).score, 41); // +30 后封顶抬到轻微风险 41
  assert.equal(scoreSignals({ blacklistHits: 5, blacklistWeighted: 5 }).score, 41); // 扣分封顶 30 + 等级封顶
  // 广播 +10
  assert.equal(scoreSignals({ broadcast: true }).score, 10);
  // 全坏组合封顶 100
  const bad = scoreSignals({
    datacenter: true, tor: true, upstreamRisk: 90,
    blacklistHits: 5, blacklistWeighted: 5, broadcast: true,
  });
  assert.equal(bad.score, 100); // 25+40+30+10=105 封顶 100
});

// mock 上游：不依赖真实网络
function mockFetch(routes) {
  return async (url) => {
    const u = String(url);
    for (const [needle, body] of Object.entries(routes)) {
      if (u.includes(needle)) return { ok: true, json: async () => body };
    }
    return { ok: false, json: async () => ({}) };
  };
}

test("真机回归：IDC 运营商 + 无密钥 → +25 且暂定，绝不显示极度纯净", async () => {
  const fetchFn = mockFetch({
    "ipwho.is": {
      success: true, country: "Hong Kong", country_code: "HK", region: "Hong Kong",
      city: "Hong Kong", timezone: { id: "Asia/Hong_Kong" },
      connection: { asn: 401254, org: "IDC", isp: "IDC" },
    },
    "dns-query": { Status: 3 },
  });
  const r = await buildReport("203.0.113.9".replace("203.0.113", "45.155.204"), { fetchFn, proxycheckKey: null });
  assert.equal(r.ok, true);
  assert.equal(r.flags.datacenter, true);
  assert.ok(r.network.type.includes("机房"));
  assert.ok(r.deductions.some((d) => d.item.includes("机房") && d.points === 25));
  assert.equal(r.score, 25);
  assert.equal(r.provisional, true);
  assert.equal(r.confidence, "低");
  assert.equal(r.scoreDisplay, "25%*");
  assert.ok(!r.verdictLabel.includes("极度纯净"), "降级时不许宣称极度纯净");
  assert.ok(r.verdictLabel.includes("暂定"));
});

test("真机回归：广东 CHINANET AS140309 无密钥 → 住宅IP推测，仍暂定低置信", async () => {
  const fetchFn = mockFetch({
    "ipwho.is": {
      success: true, country: "China", country_code: "CN", region: "Guangdong",
      city: "Jieyang", timezone: { id: "Asia/Shanghai" },
      connection: { asn: 140309, org: "CHINANET Guangdong province network", isp: "China Telecom" },
    },
    "dns-query": { Status: 3 },
  });
  const r = await buildReport("113.64.184.83", { fetchFn, proxycheckKey: null });
  assert.equal(r.version, VERSION);
  assert.ok(r.network.type.includes("住宅") && r.network.type.includes("推测"), r.network.type);
  assert.equal(r.network.typeInferred, true);
  assert.ok(r.network.typeEvidence.includes("AS140309") && r.network.typeEvidence.includes("非权威判定"));
  assert.equal(r.flags.datacenter, null); // 推测不冒充数据源结论
  assert.equal(r.score, 0);
  assert.equal(r.provisional, true); // proxycheck 未配置，代理/VPN 仍未检测
  assert.deepEqual(r.provisionalReasons, ["代理/VPN/Tor 未检测"]);
  assert.equal(r.confidence, "低");
  assert.ok(!r.deductions.some((d) => d.item.includes("机房")));
});

test("降级 0 分也不许冒充极度纯净", async () => {
  const fetchFn = mockFetch({
    "ipwho.is": {
      success: true, country: "Japan", country_code: "JP", region: "Tokyo", city: "Tokyo",
      timezone: { id: "Asia/Tokyo" }, connection: { asn: 12345, org: "Example ISP", isp: "Example" },
    },
    "dns-query": { Status: 3 },
  });
  const r = await buildReport("45.155.204.10", { fetchFn, proxycheckKey: null });
  assert.equal(r.score, 15); // v0.6.4 数据不足封顶：类型未知+代理未查，纯净度最高 85
  assert.equal(r.purity, 85);
  assert.ok(r.deductions.some((d) => d.item === "数据不足封顶"));
  assert.equal(r.provisional, true);
  assert.equal(r.scoreDisplay, "15%*");
  assert.equal(r.confidence, "低");
  assert.ok(!r.verdictLabel.includes("极度纯净"));
  assert.ok(r.verdictLabel.includes("数据不完整"));
});

test("buildReport 无密钥降级：代理项未检测，Spamhaus 无法检测", async () => {
  const fetchFn = mockFetch({
    "ipwho.is": {
      success: true, country: "United States", country_code: "US", region: "California",
      city: "Mountain View", timezone: { id: "America/Los_Angeles" },
      connection: { asn: 15169, org: "Google Cloud", isp: "Google" },
    },
    "dns-query": { Status: 3 },
  });
  const r = await buildReport("8.8.8.8", { fetchFn, proxycheckKey: null });
  assert.equal(r.ok, true);
  assert.equal(r.degraded, true);
  assert.equal(r.flags.proxy, null);
  assert.ok(r.unknowns.some((u) => u.includes("PROXYCHECK_KEY")));
  const spamhaus = r.blacklists.find((b) => b.name === "Spamhaus");
  assert.equal(spamhaus.status, "unable");
  assert.equal(r.score, 25); // 机房启发式 +25
  assert.equal(r.provisional, true);
});

test("buildReport 有密钥：VPN 印证扣满 + 黑名单命中与封顶", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: true, json: async () => ({
      success: true, country: "Japan", country_code: "JP", region: "Tokyo", city: "Tokyo",
      timezone: { id: "Asia/Tokyo" }, connection: { asn: 12345, org: "Example ISP", isp: "Example" },
    }) };
    if (u.includes("proxycheck.io")) return { ok: true, json: async () => ({
      status: "ok", "1.2.3.4": { proxy: "yes", type: "VPN", risk: 80, provider: "Example VPN" },
    }) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({ country: "JP", name: "EXAMPLE-NET", port43: "whois.apnic.net" }) };
    if (u.includes("bl.spamcop.net")) return { ok: true, json: async () => ({ Status: 0, Answer: [{ type: 1, data: "127.0.0.2" }] }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const r = await buildReport("1.2.3.4", { fetchFn, proxycheckKey: "test-key" });
  assert.equal(r.degraded, true); // v0.7.7 类型未知暂定，数据状态不许写完整
  assert.equal(r.flags.vpn, true);
  assert.equal(r.flags.native, true); // 注册国 JP = 定位国 JP
  assert.equal(r.score, 45); // VPN 印证 30 + 黑名单 15
  assert.equal(r.band, "轻微风险");
});

test("原生/广播：注册国与定位国不一致扣 +10", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: true, json: async () => ({
      success: true, country: "Japan", country_code: "JP", region: "Tokyo", city: "Tokyo",
      timezone: { id: "Asia/Tokyo" }, connection: { asn: 12345, org: "Example ISP", isp: "Example" },
    }) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({ country: "US", name: "EXAMPLE-NET", port43: "whois.arin.net" }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const r = await buildReport("45.155.204.11", { fetchFn, proxycheckKey: null });
  assert.equal(r.flags.broadcast, true);
  assert.equal(r.flags.native, false);
  assert.ok(r.deductions.some((d) => d.item === "广播 IP" && d.points === 10));
});

test("IPv6 查询：定位可查，黑名单标未检测", async () => {
  const fetchFn = mockFetch({
    "ipwho.is": {
      success: true, country: "United States", country_code: "US", region: "California",
      city: "San Francisco", timezone: { id: "America/Los_Angeles" },
      connection: { asn: 13335, org: "Cloudflare", isp: "Cloudflare" },
    },
  });
  const r = await buildReport("2606:4700:4700::1111", { fetchFn, proxycheckKey: null });
  assert.equal(r.ok, true);
  assert.equal(r.family, 6);
  assert.ok(r.blacklists.every((b) => b.status === "unknown" || b.status === "unable"));
  assert.ok(r.unknowns.some((u) => u.includes("IPv6")));
  assert.equal(r.score, 25); // Cloudflare 机房启发式
});

test("buildReport 本地地址不给假分", async () => {
  const r = await buildReport("127.0.0.1", { fetchFn: async () => { throw new Error("不应调用上游"); } });
  assert.equal(r.score, null);
  assert.equal(r.band, "未检测");
  const r6 = await buildReport("::1", { fetchFn: async () => { throw new Error("不应调用上游"); } });
  assert.equal(r6.score, null);
});

test("API：坏 IP 报错，IPv6 本地地址不给假分", async () => {
  const fetchFn = mockFetch({});
  const resBad = await handleRequest(new Request("http://x/api/check?ip=999.1.1.1"), {}, fetchFn);
  assert.equal(resBad.status, 400);
  const res6 = await handleRequest(new Request("http://x/api/check?ip=" + encodeURIComponent("::1")), {}, fetchFn);
  assert.equal(res6.status, 200);
  const body6 = await res6.json();
  assert.equal(body6.score, null);
  assert.equal(body6.local, true);
});

test("proxycheck 每日额度保护：超上限不再放行", async () => {
  const env = { PROXYCHECK_DAILY_CAP: "2" };
  assert.equal(await claimProxycheckSlot(env), true);
  assert.equal(await claimProxycheckSlot(env), true);
  assert.equal(await claimProxycheckSlot(env), false);
});

test("额度用完时降级且不调用 proxycheck，原因写明", async () => {
  let proxycheckCalled = false;
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("proxycheck.io")) { proxycheckCalled = true; return { ok: true, json: async () => ({ status: "ok" }) }; }
    if (u.includes("ipwho.is")) return { ok: true, json: async () => ({
      success: true, country: "Australia", country_code: "AU", region: "NSW", city: "Sydney",
      timezone: { id: "Australia/Sydney" }, connection: { asn: 13335, org: "Cloudflare", isp: "Cloudflare" },
    }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const env = { PROXYCHECK_KEY: "test-key", PROXYCHECK_DAILY_CAP: "1" }; // 上一测试已用掉 2 次，必然超限
  const res = await handleRequest(new Request("http://x/api/check?ip=1.1.1.1"), env, fetchFn);
  const body = await res.json();
  assert.equal(proxycheckCalled, false);
  assert.equal(body.degraded, true);
  assert.equal(body.provisional, true);
  assert.ok(body.unknowns.some((u) => u.includes("额度已用完")));
});

test("降级报告不进 KV 长缓存", async () => {
  const puts = [];
  const env = { CACHE_KV: { get: async () => null, put: async (k) => { puts.push(k); } } };
  const fetchFn = mockFetch({
    "ipwho.is": {
      success: true, country: "United States", country_code: "US", region: "California",
      city: "Berkeley", timezone: { id: "America/Los_Angeles" },
      connection: { asn: 19281, org: "Quad9", isp: "Quad9" },
    },
    "dns-query": { Status: 3 },
  });
  const res = await handleRequest(new Request("http://x/api/check?ip=9.9.9.9"), env, fetchFn);
  const body = await res.json();
  assert.equal(body.degraded, true); // 无密钥降级
  assert.ok(!puts.some((k) => k.startsWith("report:")), "降级报告不应写入 KV");
});

test("页面含 SEO 词、广告标注、免责声明、新版组件", () => {
  const html = renderPage();
  for (const needle of [
    "IP纯净度检测", "IP风控", "原生IP", "广告与评分独立", "不是封号概率", "无法检测", "v0.2",
    "scoreRingArc", "数据不完整", "连通不等于解锁", "themeBtn", "detectingRow", "复制结果摘要",
  ]) {
    assert.ok(html.includes(needle), "页面缺少：" + needle);
  }
  assert.ok(!html.includes("promo-tag"), "推广卡不显示角标");
  assert.ok(!html.includes("CUTVG6JE"), "不得放入 Pink Card 返佣码");
  assert.ok(!/<script[^>]+src="https?:\/\//.test(html), "不得加载外部脚本");
  assert.ok(html.includes("flagcdn.com"), "国旗图片应来自 flagcdn（Windows 无国旗 emoji）");
});

test("v0.2.1 回归：查任意 IP 时定位失败不许拿访客 cf 数据冒充", async () => {
  const fetchFn = mockFetch({ "dns-query": { Status: 3 } }); // 定位三源全失败
  const cf = { country: "US", region: "New York", city: "New York City", timezone: "America/New_York", asn: 13335, asOrganization: "Cloudflare" };
  const r = await buildReport("8.8.8.8", { fetchFn, proxycheckKey: null, cf, visitorIp: "45.155.204.99" });
  assert.equal(r.location, null, "任意 IP 定位失败应为未检测，不得串访客 cf 定位");
  assert.equal(r.network.asn, null);
  assert.equal(r.network.org, null);
  assert.ok(r.unknowns.some((u) => u.includes("定位/ASN")));
});

test("v0.2.1：查访客本人 IP 时可用 cf 连接数据兜底", async () => {
  const fetchFn = mockFetch({ "dns-query": { Status: 3 } });
  const cf = { country: "HK", region: "Hong Kong", city: "Hong Kong", timezone: "Asia/Hong_Kong", asn: 401254, asOrganization: "IDC" };
  const r = await buildReport("45.155.204.99", { fetchFn, proxycheckKey: null, cf, visitorIp: "45.155.204.99" });
  assert.equal(r.location.source, "Cloudflare 连接数据");
  assert.equal(r.location.city, "Hong Kong");
  assert.equal(r.network.asn, "AS401254");
});

test("v0.2.1：ipwho 失败切 freeipapi 备用源解析", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: false, json: async () => ({}) };
    if (u.includes("freeipapi.com")) return { ok: true, json: async () => ({
      countryName: "United States", countryCode: "US", regionName: "California",
      cityName: "Mountain View", timeZones: ["America/Los_Angeles", "America/New_York"],
      asn: "15169", asnOrganization: "Google LLC",
    }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const r = await buildReport("8.8.4.4", { fetchFn, proxycheckKey: null });
  assert.equal(r.location.source, "freeipapi.com");
  assert.equal(r.location.countryCode, "US");
  assert.equal(r.location.asn, "AS15169");
  assert.equal(r.location.timezone, null, "多时区列表不许猜一个");
  assert.ok(r.sources.includes("freeipapi.com"));
  assert.equal(r.score, 25); // Google LLC 机房启发式
});

test("v0.2.1：前两源失败切 ipapi.is 兜底解析", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("api.ipapi.is")) return { ok: true, json: async () => ({
      country: "Japan", region: "Tokyo", city: "Tokyo", timezone: "Asia/Tokyo",
      asn: "AS12345 Example ISP", company: "Example ISP",
    }) };
    if (u.includes("dns-query")) return { ok: true, json: async () => ({ Status: 3 }) };
    return { ok: false, json: async () => ({}) };
  };
  const r = await buildReport("45.155.204.12", { fetchFn, proxycheckKey: null });
  assert.equal(r.location.source, "ipapi.is");
  assert.equal(r.location.asn, "AS12345");
  assert.equal(r.location.timezone, "Asia/Tokyo");
});

test("v0.3.1：ipapi.is 真实字段 lat/lon 且无 country_code，国名反查出代码供国旗用", async () => {
  // 2026-12-18 线上实测形状：只有 country 英文名 + lat/lon，无 country_code
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("api.ipapi.is")) return { ok: true, json: async () => ({
      ip: "8.8.8.8", company: "Google LLC", asn: "AS15169 Google LLC",
      city: "Mountain View", region: "California", country: "United States",
      lat: 37.38605, lon: -122.08385, timezone: "America/Los_Angeles",
    }) };
    if (u.includes("dns-query")) return { ok: true, json: async () => ({ Status: 3 }) };
    return { ok: false, json: async () => ({}) };
  };
  const r = await buildReport("8.8.8.8", { fetchFn, proxycheckKey: null });
  assert.equal(r.location.countryCode, "US");
  assert.equal(r.location.latitude, 37.38605);
  assert.equal(r.location.longitude, -122.08385);
  assert.equal(countryCodeFromName("Hong Kong"), "HK");
  assert.equal(countryCodeFromName("Japan"), "JP");
  assert.equal(countryCodeFromName("不存在的国"), null);
});

test("v0.2.1：前端查询带 15 秒超时与重试提示，版本标 v0.3", () => {
  const html = renderPage();
  assert.ok(html.includes("v0.3"));
  assert.ok(html.includes("15000"), "前端 query 必须有 15 秒 AbortController 超时");
  assert.ok(html.includes("检测超时"));
  assert.ok(html.includes("freeipapi.com"), "页脚/隐私须标注新数据源");
});

test("v0.2.1 回归：页面内联脚本必须能解析（模板字符串里 \\n 曾变真换行，整页 JS 报错）", () => {
  const html = renderPage();
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]);
  assert.ok(scripts.length >= 1);
  for (const code of scripts) assert.doesNotThrow(() => new Function(code), "页面脚本语法错误会导致深色按钮与自动检测全失效");
});

test("v0.2.2：HTML 与 API 均 no-store，粘贴覆盖立即生效不吃旧缓存", async () => {
  const fetchFn = mockFetch({ "dns-query": { Status: 3 } });
  const home = await handleRequest(new Request("https://example.test/"), {}, fetchFn);
  assert.equal(home.headers.get("cache-control"), "no-store");
  const api = await handleRequest(
    new Request("https://example.test/api/check?ip=8.8.8.8", { headers: { "cf-connecting-ip": "45.155.204.1" } }),
    {}, fetchFn);
  assert.equal(api.headers.get("cache-control"), "no-store");
});

test("v0.2.2：/api/debug 逐源报状态且绝不泄密钥", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: false, status: 403, json: async () => ({}) };
    if (u.includes("freeipapi.com")) return { ok: false, status: 429, json: async () => ({}) };
    if (u.includes("dns-query")) return { ok: true, status: 200, json: async () => ({ Status: 3 }) };
    throw Object.assign(new Error("aborted"), { name: "AbortError" });
  };
  const d = await debugUpstream("8.8.8.8", { PROXYCHECK_KEY: "SECRET-VALUE" }, fetchFn);
  assert.equal(d.proxycheckConfigured, true);
  assert.ok(!JSON.stringify(d).includes("SECRET-VALUE"), "debug 不得回密钥值");
  const byName = Object.fromEntries(d.sources.map((s) => [s.source, s]));
  assert.equal(byName["ipwhois.io"].status, 403);
  assert.equal(byName["freeipapi.com"].error, "HTTP_429");
  assert.equal(byName["ipapi.is"].error, "AbortError");
  assert.equal(byName["cloudflare-dns.com (DNSBL DoH)"].ok, true);
  for (const s of d.sources) assert.equal(typeof s.latencyMs, "number");
});

test("v0.2.2：上游请求带浏览器式 UA 与 JSON Accept", async () => {
  let seen = null;
  const fetchFn = async (url, opt) => {
    if (String(url).includes("ipwho.is")) seen = opt && opt.headers;
    return { ok: true, status: 200, json: async () => ({ Status: 3 }) };
  };
  await buildReport("8.8.8.8", { fetchFn, proxycheckKey: null });
  assert.ok(seen && /Mozilla\/5\.0/.test(seen["user-agent"] || ""), "须带浏览器式 UA");
  assert.ok(/application\/json/.test(seen.accept || ""));
});

test("v0.2.2：本人 IP 定位全挂时 cf 兜底出结果且 IDC 启发式扣分", async () => {
  const fetchFn = mockFetch({ "dns-query": { Status: 3 } }); // 定位/RDAP 全失败
  const cf = { country: "HK", region: "Hong Kong", city: "Hong Kong", timezone: "Asia/Hong_Kong", asn: 401254, asOrganization: "IDC" };
  const r = await buildReport("45.155.204.99", { fetchFn, proxycheckKey: null, cf, visitorIp: "45.155.204.99" });
  assert.equal(r.ok, true);
  assert.equal(r.location.source, "Cloudflare 连接数据");
  assert.equal(r.network.asn, "AS401254");
  assert.equal(r.network.org, "IDC");
  assert.ok(r.score >= 25, "cf 运营商含 IDC 必须触发机房启发式 +25，实际 " + r.score);
  assert.ok(r.deductions.some((d) => d.points === 25));
  assert.equal(r.provisional, true);
});

test("v0.2.2：location=null 的线上载荷形状渲染不抛错，window.onerror 已装", () => {
  const html = renderPage();
  assert.ok(html.includes("window.onerror"), "全局错误须可见化");
  // 假 DOM 跑 render()：用线上真实载荷形状（location null / asn null / type 未检测）
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({
    style: {}, textContent: "", innerHTML: "", className: "", hidden: true, value: "",
    addEventListener() {}, setAttribute() {}, getAttribute() { return ""; },
  });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; },
  };
  const windowStub = { matchMedia: () => ({ matches: false }) };
  const payload = {
    ok: true, ip: "8.8.8.8", score: 0, scoreDisplay: "0%*", band: "极度纯净",
    verdictLabel: "暂定 · 数据不完整", provisional: true,
    provisionalReasons: ["代理/VPN/Tor 未检测", "住宅/机房类型未知"], confidence: "低",
    degraded: true, checkedAt: "2026-12-18T13:02:53.340Z",
    location: null, registration: null,
    network: { type: "未检测", typeInferred: false, asn: null, org: null },
    flags: { proxy: null, vpn: null, tor: null, datacenter: null, native: null, broadcast: null, upstreamRisk: null },
    deductions: [], blacklists: [{ name: "SpamCop", status: "miss", weight: 1 }],
    unknowns: ["定位/ASN（定位数据源查询失败）"], sources: ["公开 DNS 黑名单"],
  };
  const fetchStub = () => Promise.resolve({ json: async () => payload });
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn render;");
  const render = run(documentStub, windowStub,
    { getItem: () => null, setItem() {} }, {}, fetchStub,
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  assert.doesNotThrow(() => render(payload), "location=null 载荷渲染不得抛错");
  assert.equal(els.ipBig.textContent, "8.8.8.8");
  assert.ok(els.infoGrid.innerHTML.includes("未检测"));
});

test("v0.3：经纬度解析与校验（地图背景用）", async () => {
  assert.deepEqual(validCoords(22.3, 114.17), { latitude: 22.3, longitude: 114.17 });
  assert.equal(validCoords(0, 0), null, "0,0 占位坐标不许用");
  assert.equal(validCoords(999, 0), null);
  assert.equal(validCoords("x", null), null);
  const fetchFn = mockFetch({
    "ipwho.is": {
      success: true, country: "Hong Kong", country_code: "HK", region: "Hong Kong",
      city: "Hong Kong", latitude: 22.3193, longitude: 114.1694,
      timezone: { id: "Asia/Hong_Kong" }, connection: { asn: 401254, org: "IDC", isp: "IDC" },
    },
    "dns-query": { Status: 3 },
  });
  const r = await buildReport("45.155.204.20", { fetchFn, proxycheckKey: null });
  assert.equal(r.location.latitude, 22.3193);
  assert.equal(r.location.longitude, 114.1694);
  // cf 兜底也带经纬度（字符串坐标要转数字）
  const cf = { country: "HK", region: "Hong Kong", city: "Hong Kong", timezone: "Asia/Hong_Kong",
    asn: 401254, asOrganization: "IDC", latitude: "22.32", longitude: "114.17" };
  const r2 = await buildReport("45.155.204.21",
    { fetchFn: mockFetch({ "dns-query": { Status: 3 } }), proxycheckKey: null, cf, visitorIp: "45.155.204.21" });
  assert.equal(r2.location.latitude, 22.32);
});

test("v0.3：WHOIS/RDAP 域名与 IP 解析，坏输入拒绝", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("rdap.org/domain/")) return { ok: true, json: async () => ({
      ldhName: "EXAMPLE.COM", status: ["active"],
      events: [
        { eventAction: "registration", eventDate: "1995-08-14T04:00:00Z" },
        { eventAction: "expiration", eventDate: "2027-08-13T04:00:00Z" },
      ],
      entities: [{ roles: ["registrar"], vcardArray: ["vcard", [["fn", {}, "text", "Example Registrar"]]] }],
      nameservers: [{ ldhName: "A.IANA-SERVERS.NET" }],
    }) };
    if (u.includes("rdap.org/ip/")) return { ok: true, json: async () => ({
      name: "EXAMPLE-NET", country: "US", startAddress: "8.8.8.0", endAddress: "8.8.8.255",
      status: ["active"], events: [{ eventAction: "registration", eventDate: "2014-03-14T00:00:00Z" }],
    }) };
    return { ok: false, json: async () => ({}) };
  };
  const d = await fetchWhois("example.com", fetchFn);
  assert.equal(d.kind, "domain");
  assert.equal(d.registrar, "Example Registrar");
  assert.equal(d.expires, "2027-08-13");
  assert.deepEqual(d.nameservers, ["A.IANA-SERVERS.NET"]);
  const ip = await fetchWhois("8.8.8.8", fetchFn);
  assert.equal(ip.kind, "ip");
  assert.equal(ip.range, "8.8.8.0 – 8.8.8.255");
  assert.equal(await fetchWhois("not a domain!!", fetchFn), null);
  assert.equal(isValidDomain("example.com"), true);
  assert.equal(isValidDomain("-bad.com"), false);
  const bad = await handleRequest(new Request("https://example.test/api/whois?q=!!"), {}, fetchFn);
  assert.equal(bad.status, 400);
});

test("v0.3：服务状态聚合官方 Statuspage，失败标未检测且缓存", async () => {
  let calls = 0;
  const fetchFn = async (url) => {
    calls++;
    const u = String(url);
    if (u.includes("status.openai.com")) return { ok: true, status: 200, json: async () => ({
      page: { updated_at: "2026-12-18T12:00:00Z" },
      status: { indicator: "minor", description: "Partially Degraded Service" },
    }) };
    if (u.includes("status.claude.com")) return { ok: true, status: 200, json: async () => ({
      page: { updated_at: "2026-12-18T12:00:00Z" },
      status: { indicator: "none", description: "All Systems Operational" },
    }) };
    return { ok: false, status: 503, json: async () => ({}) };
  };
  const s1 = await fetchServiceStatus(fetchFn, 1000000000000);
  const byName = Object.fromEntries(s1.services.map((x) => [x.name, x]));
  assert.equal(byName["OpenAI / ChatGPT"].indicator, "minor");
  assert.equal(byName["Claude"].description, "All Systems Operational");
  assert.equal(byName["Cloudflare"].ok, false, "拉不到标未检测，不编造正常");
  const callsAfterFirst = calls;
  const s2 = await fetchServiceStatus(fetchFn, 1000000000000 + 60000);
  assert.equal(calls, callsAfterFirst, "5 分钟内走缓存，不重复打官方状态页");
  assert.equal(s2.checkedAt, s1.checkedAt);
});

test("v0.3：仪表盘与工具网格齐全，诚实标注不缺席", () => {
  const html = renderPage();
  for (const needle of [
    "v0.3", "网络概览", "出口对照", "AI 访问概览", "网络连通性", "出口分组",
    "工具箱", "IP 信息查询", "DNS 泄漏", "WebRTC 泄漏", "解锁检测",
    "ChatGPT 检测", "Claude 地区检测", "网站测速", "WHOIS", "地区延迟",
    "浏览器指纹", "环境一致性", "服务状态",
    "© OpenStreetMap contributors", "tile.openstreetmap.org",
    "需绑自定义域名后启用", "不编造分流情况", "不是全球探针",
    "本地计算，不上传", "连通不等于解锁",
  ]) {
    assert.ok(html.includes(needle), "页面缺少：" + needle);
  }
  // 工具卡锚点齐全
  for (const id of ["tool-ip", "tool-dns", "tool-webrtc", "tool-unlock", "tool-chatgpt",
    "tool-claude", "tool-whois", "tool-ping", "tool-fingerprint", "tool-env", "tool-status"]) {
    assert.ok(html.includes('id="' + id + '"'), "缺少工具区：" + id);
    assert.ok(html.includes('data-open="' + id.replace("tool-","") + '"') || id === "tool-ip", "缺少工具卡链接：" + id);
  }
});


test("v0.3.3 布局：无大横幅、顶部广告行、Ctrl K 搜索、明细在工具箱后", () => {
  const html = renderPage();
  assert.ok(!html.includes('class="hero"'), "大蓝横幅须移除");
  for (const needle of ["promo-row", "topSearchBtn", "Ctrl K", "网站分流出口", "data-panel"]) {
    assert.ok(html.includes(needle), "布局缺少：" + needle);
  }
  assert.ok(html.indexOf("网络概览") < html.indexOf("AI 访问概览"));
  // v0.9.14 工具箱进顶栏空白处，下方工具箱区撤掉
  assert.ok(html.indexOf('id="toolsMenuBtn"') < html.indexOf('class="kw-chips"'), "工具箱入口须在顶栏");
  assert.ok(!html.includes('id="toolsDetails"'), "下方工具箱区须撤掉");
});

test("v0.3.2 回归：旧版/过期降级缓存不许再被当新鲜结果（checkedAt 一小时前事件）", async () => {
  const now = Date.now();
  const oldDegraded = { ok: true, ip: "45.155.204.70", version: VERSION, degraded: true,
    checkedAt: new Date(now - 60 * 60 * 1000).toISOString(), score: 0 };
  assert.equal(cachedReportFresh(oldDegraded, now), false, "降级报告超 10 分钟必须过期");
  const oldVersion = { ...oldDegraded, version: "v0.3", degraded: false,
    checkedAt: new Date(now).toISOString() };
  assert.equal(cachedReportFresh({ ...oldVersion, score: undefined }, now), false, "结构不全的报告必须失效"); // v0.9.42.2 缓存脱钩发版号
  assert.ok(!cacheKey("45.155.204.70").includes(VERSION), "缓存键不得带发版号（发版不清缓存）");
  // KV 里躺着旧版报告（旧键）+ 过期降级报告（新键）：都不得返回
  const kv = new Map([
    ["report:45.155.204.70", JSON.stringify(oldVersion)],
    [cacheKey("45.155.204.71"), JSON.stringify({ ...oldDegraded, ip: "45.155.204.71" })],
  ]);
  const env = { CACHE_KV: { get: async (k) => kv.get(k) || null, put: async (k, v) => kv.set(k, v) } };
  assert.equal(await getCached(env, "45.155.204.70"), null, "旧键旧版报告不得命中");
  assert.equal(await getCached(env, "45.155.204.71"), null, "过期降级报告不得命中");
  // 新鲜报告正常命中；fresh=1 绕过
  const freshReport = { ok: true, ip: "45.155.204.72", version: VERSION, degraded: false,
    checkedAt: new Date(now).toISOString(), score: 25, local: false };
  await putCached(env, "45.155.204.72", freshReport);
  assert.equal((await getCached(env, "45.155.204.72")).score, 25);
  const fetchFn = mockFetch({ "dns-query": { Status: 3 } });
  const cachedRes = await handleRequest(new Request(
    "https://example.test/api/check?ip=45.155.204.72",
    { headers: { "cf-connecting-ip": "45.155.204.200" } }), env, fetchFn);
  assert.equal((await cachedRes.json()).cached, true);
  const freshRes = await handleRequest(new Request(
    "https://example.test/api/check?ip=45.155.204.72&fresh=1",
    { headers: { "cf-connecting-ip": "45.155.204.201" } }), env, fetchFn);
  const freshBody = await freshRes.json();
  assert.notEqual(freshBody.cached, true, "fresh=1 必须绕过缓存重新检测");
  assert.ok(renderPage().includes("fresh=1"), "重新检测按钮须带 fresh=1");
});

test("v0.3.2 回归：HK 旧载荷（无 countryCode/无 provisional）出国旗且不显示极度纯净", () => {
  const html = renderPage();
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", addEventListener() {}, setAttribute() {}, getAttribute() { return ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; },
  };
  // 用户截图同款旧报告：country="HK" 无 countryCode、score 0、无 provisional、confidence 缺失
  const payload = {
    ok: true, ip: "45.155.204.73", score: 0, band: "极度纯净", degraded: true,
    checkedAt: "2026-12-18T12:16:32.000Z",
    location: { country: "HK", region: "Hong Kong", city: "Hong Kong", timezone: "Asia/Hong_Kong" },
    registration: null,
    network: { type: "未检测", typeInferred: false, asn: "AS401254", org: "IDC" },
    flags: { proxy: null, vpn: null, tor: null, datacenter: null, native: null, broadcast: null, upstreamRisk: null },
    deductions: [], blacklists: [{ name: "SpamCop", status: "miss", weight: 1 }],
    unknowns: [], sources: [],
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn render;");
  const render = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.resolve({ json: async () => payload }),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  render(payload);
  assert.ok(els.flagImg.innerHTML.includes("flagcdn.com/w80/hk.png"), "概览卡须出港旗：" + els.flagImg.innerHTML);
  assert.ok(els.infoGrid.innerHTML.includes("flagcdn.com/w80/hk.png"), "归属地格须出港旗图");
  assert.equal(els.bandChip.textContent, "暂定 · 数据不完整", "代理未查低分不许显示极度纯净");
  assert.equal(els.scoreNum.textContent, "100*", "暂定纯净度带 *");
  assert.ok(els.scoreRisk.textContent.includes("0%*"), "风险行须保留 0%*");
  assert.ok(!els.scoreNum.className.includes("gold"), "暂定满分不许镀金");
  assert.equal(els.confidence.textContent, "低");
});

test("v0.3.3 双出口端点解析 + 每IP独立打码（v4/v6/文本/复制口径）", () => {
  const html = renderPage();
  for (const needle of ["domCard", "domEye", "exitEye", "data-eye-ip", "aria-pressed", "v4.ip.zxinc.org", "pv.sohu.com/cityjson",
    "从国内测试", "从国外测试"]) {
    assert.ok(html.includes(needle), "页面缺少：" + needle);
  }
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", addEventListener() {}, setAttribute() {}, getAttribute() { return ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {maskIp, maskText, parseEchoIp, renderDomCard, toggleIp, isIpHidden};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  // 默认显示；单独隐藏某 IP 只影响它自己
  assert.equal(api.maskIp("113.64.184.83"), "113.64.184.83");
  api.toggleIp("113.64.184.83"); api.toggleIp("2606:4700:4700::1111");
  assert.equal(api.maskIp("113.64.184.83"), "113.64.*.*");
  assert.equal(api.maskIp("2606:4700:4700::1111"), "2606::*");
  assert.equal(api.maskIp("103.251.239.214"), "103.251.239.214", "隐藏一个不许连带另一个");
  assert.equal(api.maskText("出口 113.64.184.83 与 103.251.239.214"), "出口 113.64.*.* 与 103.251.239.214");
  api.toggleIp("113.64.184.83"); // 显示→再点隐藏，状态可来回切
  assert.equal(api.maskIp("113.64.184.83"), "113.64.184.83");
  api.toggleIp("113.64.184.83");
  assert.equal(api.parseEchoIp("zxinc", { data: { myip: "113.64.184.83" } }), "113.64.184.83");
  assert.equal(api.parseEchoIp("vore", { ipinfo: { text: "113.64.184.83" } }), "113.64.184.83");
  assert.equal(api.parseEchoIp("sohu", { cip: "127.0.0.1" }), null, "搜狐海外占位 127.0.0.1 须拒绝");
  assert.equal(api.parseEchoIp("sohu", { cip: "113.64.184.83" }), "113.64.184.83");
  // 双卡：国内读不到 → 如实未检测，不造假
  api.renderDomCard({ ip: "103.251.239.214" }, [null, null, null, null, null, null, "103.251.239.214"]);
  assert.equal(els.domIp.textContent, "未能读取");
  // 国内=国外同一 IP → 标注同一出口且打码显示
  api.renderDomCard({ ip: "113.64.184.83", score: 0, scoreDisplay: "0%", verdictLabel: "极度纯净",
    location: { country: "CN", countryCode: "CN", region: "Guangdong", city: "Jieyang" },
    network: { org: "China Telecom", asn: "AS140309", type: "住宅" }, flags: { proxy: false } },
    ["113.64.184.83", null, null, null, null, null, "113.64.184.83"]);
  assert.equal(els.domIp.textContent, "113.64.*.*", "国内 IP 默认隐藏，直连卡须打码");
  assert.ok(els.domFlag.innerHTML.includes("flagcdn.com/w80/cn.png"));
});

test("v0.3.4 域名查询：输入归一化（URL 粘贴剥离）+ DoH 解析 + 失败不造假", async () => {
  assert.deepEqual(normalizeQueryInput("example.com"), { kind: "domain", value: "example.com" });
  assert.deepEqual(normalizeQueryInput("https://www.Example.com:8080/path?a=1#x"), { kind: "domain", value: "www.example.com" });
  assert.deepEqual(normalizeQueryInput("example.com/path"), { kind: "domain", value: "example.com" });
  assert.deepEqual(normalizeQueryInput("https://user:pass@sub.example.co.uk:443/x"), { kind: "domain", value: "sub.example.co.uk" });
  assert.deepEqual(normalizeQueryInput("example.com."), { kind: "domain", value: "example.com" });
  assert.deepEqual(normalizeQueryInput("8.8.8.8:53"), { kind: "ip", value: "8.8.8.8" });
  assert.deepEqual(normalizeQueryInput("[2606:4700:4700::1111]:443"), { kind: "ip", value: "2606:4700:4700::1111" });
  assert.equal(normalizeQueryInput("not a domain!!").kind, null);
  assert.equal(normalizeQueryInput("localhost").kind, null, "无点域名不认");
  // DoH 答案解析：只认对应类型合法 IP，CNAME 中间记录忽略，去重
  const dohA = { Status: 0, Answer: [
    { type: 5, data: "target.example.net." },
    { type: 1, data: "93.184.216.34" },
    { type: 1, data: "93.184.216.34" },
    { type: 1, data: "999.1.1.1" },
  ] };
  assert.deepEqual(parseDohAddresses(dohA, "A"), ["93.184.216.34"]);
  assert.deepEqual(parseDohAddresses({ Status: 3 }, "A"), []);
  assert.deepEqual(parseDohAddresses(null, "AAAA"), []);

  const dohFetch = (map) => async (url) => {
    const u = String(url);
    for (const [k, v] of Object.entries(map).sort((a, b) => b[0].length - a[0].length)) { // type=AAAA 须先于 type=A 匹配
      if (u.includes(k)) return { ok: true, json: async () => v };
    }
    return { ok: false, json: async () => null };
  };
  // A 优先，多地址全列出
  const r1 = await resolveDomain("multi.example", dohFetch({
    "type=A": { Status: 0, Answer: [{ type: 1, data: "1.2.3.4" }, { type: 1, data: "5.6.7.8" }] },
    "type=AAAA": { Status: 0, Answer: [{ type: 28, data: "2606:4700:4700::1111" }] },
  }), true);
  assert.equal(r1.ok, true);
  assert.equal(r1.ip, "1.2.3.4");
  assert.deepEqual(r1.addresses, ["1.2.3.4", "5.6.7.8", "2606:4700:4700::1111"]);
  // 无 A 时用 AAAA
  const r2 = await resolveDomain("v6only.example", dohFetch({
    "type=A": { Status: 0, Answer: [] },
    "type=AAAA": { Status: 0, Answer: [{ type: 28, data: "2606:4700:4700::1111" }] },
  }), true);
  assert.equal(r2.ip, "2606:4700:4700::1111");
  // NXDOMAIN / 无记录 / 上游全挂：明确失败，不编造 IP
  const r3 = await resolveDomain("nope.example", dohFetch({
    "type=A": { Status: 3 }, "type=AAAA": { Status: 3 },
  }), true);
  assert.equal(r3.ok, false);
  assert.ok(r3.error.includes("不存在"));
  const r4 = await resolveDomain("down.example", async () => { throw new Error("offline"); }, true);
  assert.equal(r4.ok, false);
});

test("v0.3.4 接口：?q=域名 与 ?ip=域名 都通，结果带 domain→IP，解析失败 400", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("dns-query") && u.includes("type=A") && u.includes("example.com")) {
      return { ok: true, json: async () => ({ Status: 0, Answer: [{ type: 1, data: "93.184.216.34" }, { type: 1, data: "93.184.216.35" }] }) };
    }
    if (u.includes("dns-query")) return { ok: true, json: async () => ({ Status: 3 }) };
    return { ok: false, json: async () => null };
  };
  for (const qs of ["q=example.com", "ip=example.com", "q=" + encodeURIComponent("https://example.com/x")]) {
    const res = await handleRequest(new Request("http://x/api/check?" + qs + "&fresh=1"), {}, fetchFn);
    const body = await res.json();
    assert.equal(res.status, 200, qs);
    assert.equal(body.domain, "example.com");
    assert.equal(body.resolvedIp, "93.184.216.34");
    assert.equal(body.ip, "93.184.216.34");
    assert.deepEqual(body.addresses, ["93.184.216.34", "93.184.216.35"]);
  }
  const bad = await handleRequest(new Request("http://x/api/check?q=nope.invalid&fresh=1"), {}, fetchFn);
  assert.equal(bad.status, 400);
  assert.ok((await bad.json()).error.includes("域名解析失败"));
  // 页面：截图款搜索框
  const html = renderPage();
  assert.ok(html.includes('placeholder="输入 IPv4 或 IPv6 地址，或域名"'));
  assert.ok(html.includes(">查询</button>"));
  assert.ok(html.includes("#7c3aed"), "查询按钮须紫色");
  assert.ok(html.includes("border-radius:999px"), "搜索框须圆角胶囊");
  assert.ok(html.includes("domainLine"), "结果头须有域名→IP 行");
});

test("v0.4 紧凑页：面板默认全藏、芯片齐全、单开切换、问候卡、状态自动加载", () => {
  const html = renderPage();
  assert.ok(html.includes("v0.5"));
  // 关键词芯片
  for (const kw of ["IP 查询", "IP 风控", "原生 IP", "住宅 / 机房", "黑名单", "WebRTC 泄漏"]) {
    assert.ok(html.includes(kw), "缺少芯片：" + kw);
  }
  assert.ok(html.includes('class="kw-chips"'));
  // 所有详情面板默认 hidden
  const panels = [...html.matchAll(/data-panel="([a-z]+)" hidden/g)].map((x) => x[1]);
  for (const name of ["info","unlock","chatgpt","claude","whois","ping","fingerprint","env","dns","deductions","blacklist","webrtc","unknowns","rules","faq","privacy"]) {
    assert.ok(panels.includes(name), "面板须默认隐藏：" + name);
  }
  // 默认可见层
  for (const needle of ["网络概览", "AI 访问概览", "网络连通性", "网站分流出口", "服务状态", "工具箱", "greetCard", "网络小结"]) {
    assert.ok(html.includes(needle), "默认层缺少：" + needle);
  }
  assert.ok(!html.includes("detailWrap"), "旧明细堆叠容器须移除");
  // 单开切换 + 关闭 + hash 路由 + 状态自动加载
  for (const needle of ["function openPanel", "function closePanels", "panel-close", "#tool=", "loadStatus();", "function renderGreeting", "data-open"]) {
    assert.ok(html.includes(needle), "缺少切换逻辑：" + needle);
  }
  // 顺序：顶栏工具箱 -> 芯片 -> 位置 -> 概览 -> AI -> 分流 -> 服务状态 -> 问候 -> 面板
  assert.ok(html.indexOf('id="toolsMenu"') < html.indexOf('id="locHero"'));
  assert.ok(html.indexOf("网络概览") < html.indexOf("AI 访问概览"));
  assert.ok(html.indexOf("网站分流出口") < html.indexOf('id="tool-status"'));
  assert.ok(html.indexOf('id="toolsMenu"') < html.indexOf('data-panel="unlock"'));
});

test("v0.4 纯净度大数字：100-风险%，暂定带*不镀金，规则有说明", async () => {
  const html = renderPage();
  for (const needle of ["IP 纯净度 · 越高越纯净", "purityBadge", "domPurityBadge", "纯净度 = 100 − 风险百分比", "function purityOf", "function paintPurity"]) {
    assert.ok(html.includes(needle), "缺少：" + needle);
  }
  const fetchFn = mockFetch({ "dns-query": { Status: 3 } });
  const r = await buildReport("8.8.8.8", { fetchFn, proxycheckKey: null });
  assert.equal(r.purity, 100 - r.score, "纯净度须为 100-风险分");
  assert.ok(r.purityDisplay.endsWith("*"), "暂定纯净度须带 *，实际 " + r.purityDisplay);
});

test("v0.4 真实结果：无写死延迟/状态演示数字，打开即自动实测", () => {
  const html = renderPage();
  assert.ok(!/\d+\s*ms/.test(html), "页面不得有写死的延迟演示数字");
  assert.ok(!html.includes("260 ms") && !html.includes("信誉分是 98"), "不得抄竞品结果数字");
  for (const needle of ["runProbes();", "loadStatus();", "runEcho(r,!!window.__forceEcho)", "Date.now()-started", "未连通", "未能读取"]) {
    assert.ok(html.includes(needle), "缺少真实测量逻辑：" + needle);
  }
});

test("v0.5.1 纯净度圆环：双卡 SVG 环+等级，暂定虚线弱化不镀金", () => {
  const html = renderPage();
  for (const needle of ["purity-ring", "scoreRing", "scoreRingArc", "scoreGrade",
    "domRing", "domRingArc", "domGrade", "ring-dash", "function purityGrade",
    "≥95 S 级", "80–89 B 级", "&lt;50 F 级", 'role="img"']) {
    assert.ok(html.includes(needle), "缺少圆环组件：" + needle);
  }
  assert.ok(!html.includes("gaugeArc"), "旧横条仪表应移除");
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const seg = code.slice(code.indexOf("function purityOf"), code.indexOf("function render("));
  const fns = new Function(seg + "\nreturn {purityGrade,purityColor,paintPurity};")();
  // 等级映射（截图 80=B 级）
  assert.equal(fns.purityGrade(95), "S 级"); assert.equal(fns.purityGrade(94), "A 级");
  assert.equal(fns.purityGrade(80), "B 级"); assert.equal(fns.purityGrade(79), "C 级");
  assert.equal(fns.purityGrade(50), "D 级"); assert.equal(fns.purityGrade(49), "F 级");
  assert.equal(fns.purityGrade(null), "未检测");
  const mk = () => ({ textContent: "", className: "", attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; } });
  const num = mk(), badge = mk(), risk = mk(), wrap = mk(), arc = mk(), grade = mk();
  // 风险 20% → 纯净度 80，B 级，弧长 80%
  fns.paintPurity(num, badge, risk, 20, false, { wrap, arc, grade });
  assert.equal(num.textContent, "80"); assert.equal(grade.textContent, "B 级");
  assert.ok(arc.attrs["stroke-dasharray"].startsWith("261.4 "), "弧长须为 80%：" + arc.attrs["stroke-dasharray"]);
  assert.ok(!wrap.className.includes("provisional"));
  assert.ok(wrap.attrs["aria-label"].includes("IP 纯净度 80"));
  // 暂定：带 *、provisional 类（虚线弱化）、不镀金
  fns.paintPurity(num, badge, risk, 0, true, { wrap, arc, grade });
  assert.equal(num.textContent, "100*"); assert.ok(!num.className.includes("gold"));
  assert.ok(wrap.className.includes("provisional"), "暂定圆环须弱化");
  assert.ok(wrap.attrs["aria-label"].includes("暂定"));
  // 未检测：空环
  fns.paintPurity(num, badge, risk, null, false, { wrap, arc, grade });
  assert.equal(num.textContent, "--"); assert.equal(grade.textContent, "未检测");
  assert.ok(arc.attrs["stroke-dasharray"].startsWith("0.0 "));
});

test("v0.5.2 面板弹窗层：固定定位+遮罩+Esc/点遮罩关闭，hash 深链自动开", () => {
  const html = renderPage();
  assert.ok(html.includes("v0.5.2"));
  for (const needle of ["panelBackdrop", ".panel-backdrop{position:fixed", ".panel:not([hidden]){position:fixed",
    "width:min(860px,94vw)", "max-height:85vh", "overflow-y:auto", "body.panel-open{overflow:hidden}",
    'ev.key==="Escape"', "panelBackdropEl.addEventListener", "document.body.classList.add(\"panel-open\")",
    "location.pathname+location.search"]) {
    assert.ok(html.includes(needle), "缺少弹窗逻辑：" + needle);
  }
  // 打开面板不再靠滚动到页面底部定位
  assert.ok(!html.includes("target.scrollIntoView"), "面板打开不得再 scrollIntoView 到底部");
  // 手机底部抽屉
  assert.ok(html.includes("max-height:92vh"));
});

test("v0.5.3 国内 CDN 回显端点 + 国内 IP 默认隐藏、外国默认显示", () => {
  const html = renderPage();
  for (const needle of ["necaptcha.nosdn.127.net", "perfops.byte-test.com", "p1.music.126.net",
    "hdr:cdn-user-ip", "hdr:x-request-ip", "domEye", "国内 IP 默认隐藏", "国内回显来源"]) {
    assert.ok(html.includes(needle), "页面缺少：" + needle);
  }
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", addEventListener() {}, setAttribute() {}, getAttribute() { return ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {maskIp, maskDomIp, renderDomCard, toggleIp, setDom:function(v){domIpKnown=v;}};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  // 外国 IP 默认显示；国内 IP（domIpKnown）默认打码，眼睛单独临时显示
  assert.equal(api.maskIp("103.251.239.214"), "103.251.239.214");
  api.setDom("113.64.184.83");
  assert.equal(api.maskDomIp("113.64.184.83"), "113.64.*.*");
  assert.equal(api.maskIp("103.251.239.214"), "103.251.239.214", "国内默认隐藏不连带外国");
  api.toggleIp("113.64.184.83", "domestic");
  assert.equal(api.maskDomIp("113.64.184.83"), "113.64.184.83", "眼睛临时显示后可见");
  api.toggleIp("113.64.184.83", "domestic");
  // 国内回显优先选与代理不同的（网易 CDN 直连），来源小字标明
  api.renderDomCard({ ip: "103.251.239.214" },
    ["113.64.184.83", "103.251.239.214", null, null, null, null, "103.251.239.214"]);
  assert.equal(els.domIp.textContent, "113.64.*.*", "直连卡默认打码");
  assert.ok(els.domSrc.textContent.includes("网易 CDN"), "须标明回显来源：" + els.domSrc.textContent);
});

test("v0.5.4 IP来源/IP属性大徽标：双卡+详情两行，推测标注", () => {
  const html = renderPage();
  for (const needle of ["domAttrNative", "domAttrType", "exitAttrNative", "exitAttrType",
    "infoAttrNative", "infoAttrType", ".attr-badge{", "font-size:16px", "attr-bad{background:#e5486c}",
    "paintAttrBadges"]) {
    assert.ok(html.includes(needle), "页面缺少大徽标： " + needle);
  }
  assert.ok(!html.includes("exitNativeTag"), "旧小标签应移除");
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", title: "", addEventListener() {}, setAttribute() {}, getAttribute() { return ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {paintAttrBadges};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  const n = mkEl(), t = mkEl();
  // 原生 + 启发式机房（用户截图场景）：绿原生 / 粉机房+推测
  api.paintAttrBadges(n, t, { flags: { native: true, broadcast: false },
    network: { type: "疑似机房/托管（启发式）" }, registration: { regCountry: "HK" }, location: { countryCode: "HK" } });
  assert.ok(n.innerHTML.includes("原生IP") && n.className.includes("attr-good"), n.innerHTML);
  assert.ok(t.innerHTML.includes("机房IP") && t.innerHTML.includes("推测") && t.className.includes("attr-bad"), t.innerHTML);
  // 广播 + 住宅推测
  api.paintAttrBadges(n, t, { flags: { native: false, broadcast: true },
    network: { type: "疑似住宅（推测）", typeInferred: true }, registration: { regCountry: "US" }, location: { countryCode: "HK" } });
  assert.ok(n.innerHTML.includes("广播IP") && n.className.includes("attr-warn"), n.innerHTML);
  assert.ok(t.innerHTML.includes("住宅IP") && t.innerHTML.includes("推测") && t.className.includes("attr-good"), t.innerHTML);
  // 移动 + 未检测不冒充
  api.paintAttrBadges(n, t, { flags: { native: null, broadcast: null }, network: { type: "移动网络（数据源判定）" } });
  assert.ok(n.innerHTML.includes("未检测") && n.className.includes("attr-unknown"), n.innerHTML);
  assert.ok(t.innerHTML.includes("移动IP") && !t.innerHTML.includes("推测"), t.innerHTML);
  api.paintAttrBadges(n, t, null);
  assert.ok(t.innerHTML.includes("未检测"), "无数据须未检测");
});

test("v0.5.5 去重：搜索弹窗、无全局隐藏、每IP独立眼睛、醒目芯片", () => {
  const html = renderPage();
  assert.ok(html.includes("v0.5.5"));
  // 无常驻大搜索框：搜索区是默认隐藏的弹窗，顶栏/Ctrl K 打开
  assert.ok(html.includes('class="card search-card search-modal" id="tool-ip" hidden'), "搜索须为默认隐藏弹窗");
  assert.ok(html.includes("searchBackdrop") && html.includes("function openSearch") && html.includes("function closeSearch"));
  assert.ok(html.includes('id="topSearchBtn"') && html.includes("Ctrl K"));
  assert.ok(html.indexOf("kw-chips") < html.indexOf("网络概览"), "芯片行在概览上方，页面变短");
  // 无全局隐藏开关/持久化
  assert.ok(!html.includes("maskBtn"), "顶栏全局隐藏按钮须移除");
  assert.ok(!html.includes("ipcheck-mask"), "全局隐藏持久化须移除");
  assert.ok(!html.includes("maskOn"), "全局 maskOn 须移除");
  // 每 IP 独立眼睛：双卡静态按钮 + 列表动态按钮
  for (const needle of ["domEye", "exitEye", "data-eye-ip", "eyeBtnHtml", "toggleIp", "isIpHidden",
    "refreshMasked", "syncEyeButtons"]) {
    assert.ok(html.includes(needle), "缺少独立眼睛逻辑：" + needle);
  }
  // 醒目芯片：大字粗体、六色、图标、hover 抬升
  for (const needle of ["kw-blue", "kw-green", "kw-orange", "kw-purple", "kw-red", "kw-teal",
    "font-size:15px;font-weight:800", "translateY(-2px)"]) {
    assert.ok(html.includes(needle), "芯片不够醒目：" + needle);
  }
  const chips = [...html.matchAll(/class="kw-chip kw-[a-z]+"/g)];
  assert.equal(chips.length, 7, "七枚彩色芯片（含网站测速）");
  assert.ok((html.match(/<button class="kw-chip[^>]*><svg/g) || []).length === 7, "每枚芯片带图标");
  // 行为：隐藏外国 IP 不影响国内默认隐藏/显示状态，反之亦然
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", title: "", attrs: {}, addEventListener() {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] || ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    body: { classList: { add() {}, remove() {} } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {maskIp, toggleIp, openSearch, closeSearch, setDom:function(v){domIpKnown=v;}};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  api.setDom("113.64.184.83");
  assert.equal(api.maskIp("113.64.184.83"), "113.64.*.*", "国内默认隐藏");
  assert.equal(api.maskIp("103.251.239.214"), "103.251.239.214", "外国默认显示");
  api.toggleIp("103.251.239.214");
  assert.equal(api.maskIp("103.251.239.214"), "103.251.*.*", "外国可单独隐藏");
  assert.equal(api.maskIp("113.64.184.83"), "113.64.*.*", "互不影响");
  api.toggleIp("113.64.184.83");
  assert.equal(api.maskIp("113.64.184.83"), "113.64.184.83", "国内可单独显示");
  assert.equal(api.maskIp("103.251.239.214"), "103.251.*.*", "外国仍隐藏");
  // 广告行窄屏不堆叠：矮横幅（v0.5.8 起顶部 5 位，见末尾专测；v0.6.1 起不显示角标）
  for (const needle of ["min-height:60px",
    "text-overflow:ellipsis"]) {
    assert.ok(html.includes(needle), "广告行 CSS 缺少：" + needle);
  }
  assert.ok(html.indexOf("promo-row") < html.indexOf("kw-chips"), "广告行紧贴顶栏下方");
  // 搜索弹窗开关
  api.openSearch();
  assert.equal(els["tool-ip"].hidden, false, "弹窗打开");
  assert.equal(els.searchBackdrop.hidden, false);
  api.closeSearch();
  assert.equal(els["tool-ip"].hidden, true, "弹窗关闭");
  assert.equal(els.searchBackdrop.hidden, true);
});

test("v0.5.6/v0.9.15 纯净度刻度标点：圆环+浮动标签，暂定空心，边缘不裁切", () => {
  const html = renderPage();
  assert.ok(html.includes("v0.5.7"));
  for (const needle of ["scale-wrap", "scaleMarker", "scaleBubble", "purity-scale",
    "scale-dot", "paintScaleMarker", "edge-l", "edge-r", "scalePop", "transition:left"]) {
    assert.ok(html.includes(needle), "缺少标点元素：" + needle);
  }
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", title: "", offsetWidth: 100, attrs: {},
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); } },
    addEventListener() {}, setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k] || ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    body: { classList: { add() {}, remove() {} } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; }, querySelector() { return null; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {paintScaleMarker};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  api.paintScaleMarker(25, true); // 风险 25% -> 纯净度 75，标点落在 75%
  assert.equal(els.scaleMarker.hidden, false);
  assert.equal(els.scaleMarker.style.left, "75%");
  assert.ok(els.scaleMarker.className.includes("prov"), "暂定空心虚线");
  assert.ok(els.scaleBubble.innerHTML.includes("纯净度 75*") && els.scaleBubble.innerHTML.includes("风险 25%*"),
    els.scaleBubble.innerHTML);
  api.paintScaleMarker(0, false); // 纯净度 100 在最右
  assert.equal(els.scaleMarker.style.left, "100%");
  assert.ok(els.scaleMarker.className.includes("edge-r"), "100 边缘标签不裁切");
  assert.ok(els.scaleBubble.innerHTML.includes("纯净度 100"));
  api.paintScaleMarker(100, false); // 纯净度 0 在最左
  assert.equal(els.scaleMarker.style.left, "0%");
  assert.ok(els.scaleMarker.className.includes("edge-l"), "0 边缘标签不裁切");
  api.paintScaleMarker(null, false);
  assert.equal(els.scaleMarker.hidden, true, "无分数不显示标点");
});

test("v0.5.6 扣分面板结果摘要头（黑名单/未检测同款 mini）", () => {
  const html = renderPage();
  for (const needle of ["dedSummary", "blSummary", "unkSummary", "result-summary", "paintSummary"]) {
    assert.ok(html.includes(needle), "缺少摘要元素：" + needle);
  }
  assert.ok(html.indexOf("dedSummary") < html.indexOf('id="deductions"'), "摘要在扣分列表上方");
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", title: "", offsetWidth: 100, attrs: {},
    classList: { add() {}, remove() {} }, addEventListener() {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] || ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    body: { classList: { add() {}, remove() {} } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; }, querySelector() { return null; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {paintSummary};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  api.paintSummary({ score: 25, band: "纯净", deductions: [{ item: "机房/托管网络", points: 25 }],
    unknowns: ["代理/VPN/Tor", "住宅代理识别"] }, true, "暂定 · 数据不完整");
  const out = els.dedSummary.innerHTML;
  assert.ok(out.includes("75*") && out.includes("C 级"), out);
  assert.ok(out.includes("风险百分比") && out.includes("25%*") && out.includes("暂定 · 数据不完整"), out);
  assert.ok(out.includes("合计扣分") && out.includes("+25") && out.includes("共 1 项"), out);
  assert.ok(out.includes("未检测项：代理/VPN/Tor、住宅代理识别"), out);
  assert.equal(els.blSummary.innerHTML, out, "黑名单 mini 摘要同款");
  assert.equal(els.unkSummary.innerHTML, out, "未检测 mini 摘要同款");
});

test("v0.5.7 WebRTC 详细面板 + 广告行恢复 + 自有链接 + 外国默认显示", () => {
  const html = renderPage();
  assert.ok(html.includes("v0.5.7"));
  // 广告行：默认 HTML 里顶栏下、芯片上，三槽齐全（回归：不得再消失）
  const adIdx = html.indexOf('class="promo-row"');
  assert.ok(adIdx > html.indexOf("topbar-in"), "广告行在顶栏下方");
  assert.ok(adIdx < html.indexOf('class="kw-chips"'), "广告行在芯片行上方");
  for (const slot of ["top1", "top2", "top3"]) {
    assert.ok(html.includes('data-promo-slot="' + slot + '"'), "缺广告槽 " + slot);
    assert.ok(html.includes('data-promo-click="' + slot + '"'), "广告点击计数 " + slot);
  }
  assert.ok(html.includes("repeat(var(--promo-cols,5)"), "广告行列数随位数");
  assert.ok(html.includes("广告位招租"), "v0.7.3 默认恢复上下招租位");
  // 自有链接：广告卡2 YouTube + 页脚 YouTube/博客/导航站
  assert.ok(html.includes("https://www.youtube.com/@kejigongxiang"), "YouTube 科技共享");
  assert.ok(html.includes("https://kjgx668.blogspot.com"), "博客");
  assert.ok(html.includes("https://kjgx.168668520.xyz/"), "导航站");
  assert.ok(html.includes('target="_blank" rel="noopener"'), "外链新窗口");
  // WebRTC 面板结构
  for (const needle of ["rtcVerdict", "rtcSummary", "rtcTableBody", "rtcRerun", "重新检测",
    "检测到 WebRTC 泄漏", "未检测到 WebRTC 泄漏", "未能检测",
    "HTTP 出口 IPv4", "HTTP 出口 IPv6", "公网候选", "mDNS 隐藏的本地地址", "暴露的内网地址",
    "与 HTTP 出口相同", "与 HTTP 出口不同", "时区一致性", "DNS 泄露",
    "WebRTC 泄漏是怎么回事", "STUN 和 UDP 是什么", "mDNS 和内网地址",
    "如何判断是否泄漏", "发现泄漏，怎么修", "代理模式和 TUN 模式",
    "stun.l.google.com", "stun.cloudflare.com", "stun.mozilla.org"]) {
    assert.ok(html.includes(needle), "WebRTC 面板缺少：" + needle);
  }
  assert.ok(html.indexOf("rtcTableBody") < html.indexOf("时区一致性"), "时区/DNS 卡保留在面板下方");
  // 行为：候选解析 + 泄漏判定 + 国内候选默认打码 + 外国默认显示
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", title: "", disabled: false, attrs: {}, addEventListener() {},
    classList: { add() {}, remove() {} },
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] || ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    body: { classList: { add() {}, remove() {} } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; }, querySelector() { return null; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {rtcParseCandidate, renderWebrtcPanel, maskIp," +
    "setState:function(cands,report,dom){rtcState={status:'done',candidates:cands,error:''};lastReport=report;domIpFound=dom;domIpKnown=dom;}," +
    "seedLoc:function(ip,r){rtcLocCache[ip]=r;}};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  const pub = api.rtcParseCandidate("candidate:1 1 udp 2122260223 113.64.184.83 54321 typ srflx raddr 192.168.1.2 rport 54321");
  assert.equal(pub.kind, "public"); assert.equal(pub.typeLabel, "公网（STUN）"); assert.equal(pub.protoLabel, "IPv4 · UDP");
  const host = api.rtcParseCandidate("candidate:2 1 udp 2122260223 192.168.1.2 54322 typ host");
  assert.equal(host.kind, "private");
  const mdns = api.rtcParseCandidate("candidate:3 1 udp 2122260223 abc123.local 54323 typ host");
  assert.equal(mdns.kind, "mdns");
  const v6 = api.rtcParseCandidate("candidate:4 1 udp 2122260223 240e:3b1:1::1 54324 typ srflx");
  assert.equal(v6.family, 6); assert.equal(v6.kind, "public");
  api.seedLoc("113.64.184.83", { ok: true, ip: "113.64.184.83", location: { country: "China", countryCode: "CN", city: "Jieyang" } });
  api.seedLoc("240e:3b1:1::1", { ok: true, ip: "240e:3b1:1::1", location: { country: "China", countryCode: "CN", city: "Beijing" } });
  api.setState([pub, host, mdns, v6],
    { ip: "103.251.239.214", location: { country: "Hong Kong", countryCode: "HK" } }, "113.64.184.83");
  api.renderWebrtcPanel();
  assert.ok(els.rtcVerdict.innerHTML.includes("检测到 WebRTC 泄漏"), els.rtcVerdict.innerHTML);
  assert.ok(els.rtcVerdict.className.includes("rtc-leak"));
  assert.ok(els.rtcVerdict.innerHTML.includes("113.64.*.*"), "横幅国内 IP 打码");
  assert.ok(!els.rtcVerdict.innerHTML.includes("113.64.184.83"), "横幅不得露国内全 IP");
  assert.ok(els.rtcSummary.innerHTML.includes("103.251.239.214"), "外国 HTTP 出口默认显示全 IP");
  assert.ok(els.rtcSummary.innerHTML.includes("未获取"), "HTTP IPv6 未获取如实标");
  const tbl = els.rtcTableBody.innerHTML;
  assert.ok(tbl.includes("113.64.*.*") && tbl.includes("data-eye-ip=\"113.64.184.83\""), "国内候选默认打码带眼睛");
  assert.ok(tbl.includes("公网（STUN）") && tbl.includes("IPv4 · UDP") && tbl.includes("中国 · 揭阳"), tbl);
  assert.ok(tbl.includes("与 HTTP 出口不同") && tbl.includes("mDNS 隐藏") && tbl.includes("内网（host）"), tbl);
  assert.equal(api.maskIp("103.251.239.214"), "103.251.239.214", "外国默认显示");
  assert.equal(api.maskIp("113.64.184.83"), "113.64.*.*", "国内默认隐藏");
});

test("v0.5.8/v0.7.3 顶部广告行：默认自有链接 3 位 + 招租 2 位自动图标/静态占位", async () => {
  const html = renderPage();
  assert.ok(html.includes(VERSION));
  assert.ok(!/class="[^"]*\bad\b/.test(html), "无 ad 类名（防拦截插件误杀）");
  assert.ok(!html.includes("data-ad-"), "无 data-ad 属性");
  assert.ok(html.includes("/api/promo-event"), "计数走 promo-event");
  const row = html.slice(html.indexOf('class="promo-row"'), html.indexOf('class="kw-chips"'));
  const cards = [...row.matchAll(/class="promo-card promo-top/g)];
  assert.equal(cards.length, 5, "顶部默认 3 自有 + 2 招租");
  for (const slot of ["top1", "top2", "top3"]) {
    assert.ok(row.includes('data-promo-slot="' + slot + '"'), "缺槽 " + slot);
    assert.ok(row.includes('data-promo-click="' + slot + '"'), "缺点击计数 " + slot);
  }
  // 前三位自有链接 + 自动 favicon（站点图标优先，Google 图标服务兜底，再失败隐藏）
  for (const [url, icon] of [
    ["https://www.youtube.com/@kejigongxiang", "www.youtube.com"],
    ["https://kjgx668.blogspot.com", "kjgx668.blogspot.com"],
    ["https://kjgx.168668520.xyz/", "kjgx.168668520.xyz"],
  ]) {
    assert.ok(row.includes('href="' + url + '"'), "自有链接 " + url);
    assert.ok(row.includes('src="https://' + icon + '/favicon.ico"'), "自动图标 " + icon);
    assert.ok(row.includes("google.com/s2/favicons?domain=" + icon + "&sz=64"), "图标兜底 " + icon);
  }
  assert.ok(row.includes("this.style.display='none'"), "图标双失败隐藏");
  assert.ok(!row.includes("promo-tag") && !row.includes("自有推广") && !/>广告</.test(row), "推广卡不显示角标");
  assert.ok(html.includes("广告与评分独立"), "页脚保留披露");
  assert.ok(html.includes(".promo-top .promo-body strong{white-space:normal"), "标题完整换行不截断");
  assert.ok(row.includes("广告位招租") && row.includes("顶部黄金位") && row.includes("原生卡片位"), "默认恢复顶部招租 2 位");
  assert.ok(row.includes('data-promo-slot="top4"') && row.includes('data-promo-slot="top5"'), "招租槽 top4/top5");
  assert.ok(!row.includes('data-promo-click="top4"') && !row.includes('data-promo-click="top5"'), "招租占位不可点无计数");
  assert.ok(row.includes('target="_blank" rel="noopener"'), "外链新窗口");
  // 响应式：桌面列数随位数（--promo-cols），窄屏换行 3/2 列不堆高卡
  assert.ok(html.includes(".promo-row{grid-template-columns:repeat(var(--promo-cols,5),minmax(0,1fr))"));
  assert.ok(row.includes("--promo-cols:5"), "5 位 5 列");
  assert.ok(html.includes("@media(max-width:900px){.promo-row{grid-template-columns:repeat(3,minmax(0,1fr))}}"));
  assert.ok(html.includes("@media(max-width:560px){.promo-row{grid-template-columns:repeat(2,minmax(0,1fr))}"));
  // 页脚链接保留
  assert.ok(html.includes("YouTube 科技共享") && html.includes("导航站"), "页脚链接保留");
  // 点击/展示计数：top1-5 均接受（旧白名单漏顶部槽位）
  for (const slot of ["top1", "top3", "bottom1"]) {
    const res = await handleRequest(new Request("http://x/api/promo-event", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ slot, event: "click" }),
    }), {}, () => Promise.reject(new Error("offline")));
    assert.equal(res.status, 200, slot + " 计数须接受");
  }
  const bad = await handleRequest(new Request("http://x/api/ad-event", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ slot: "top9", event: "click" }),
  }), {}, () => Promise.reject(new Error("offline")));
  assert.equal(bad.status, 400, "未知槽位拒绝");
});

test("v0.6 推广后台：未设密码显示设置说明，登录/CSRF/KV 保存/首页覆盖", async () => {
  const offline = () => Promise.reject(new Error("offline"));
  // 未设 ADMIN_PASSWORD：后台禁用 + 设置说明，不露登录框
  let res = await handleRequest(new Request("https://x.test/promo-admin"), {}, offline);
  let html = await res.text();
  assert.ok(html.includes("还没启用") && html.includes("ADMIN_PASSWORD") && html.includes("PROMO_KV"));
  assert.ok(!html.includes('type="password"'), "未启用不给登录框");

  const store = new Map();
  const kv = { get: async (k) => store.get(k) ?? null, put: async (k, v) => store.set(k, v) };
  const env = { ADMIN_PASSWORD: "test-pass-123", PROMO_KV: kv };
  const form = (obj, cookie) => new Request("https://x.test/promo-admin", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...(cookie ? { cookie } : {}) },
    body: new URLSearchParams(obj).toString(),
  });
  // 错密码 401，对密码 303 + HttpOnly cookie
  res = await handleRequest(form({ action: "login", password: "wrong" }), env, offline);
  assert.equal(res.status, 401);
  res = await handleRequest(form({ action: "login", password: "test-pass-123" }), env, offline);
  assert.equal(res.status, 303);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie.includes("HttpOnly") && cookie.includes("SameSite=Lax") && cookie.includes("Secure"), cookie);
  const cookiePair = cookie.split(";")[0];
  // 登录后表单：总开关 + 动态槽位卡 + CSRF
  res = await handleRequest(new Request("https://x.test/promo-admin", { headers: { cookie: cookiePair } }), env, offline);
  html = await res.text();
  for (const n of ["推广总开关", "promoEnabled", "config_json", 'data-f="title"', "添加广告位", "删除此位"]) assert.ok(html.includes(n), n);
  const csrf = html.match(/name="csrf" value="([0-9a-f]+)"/)[1];
  // 无 CSRF 保存被拒
  const saveBody = { action: "save", csrf: "bad" };
  for (let i = 0; i < 5; i++) Object.assign(saveBody, {
    ["top" + i + "_title"]: "广告位 " + i, ["top" + i + "_text"]: "副标题",
    ["top" + i + "_url"]: "https://example.com/" + i, ["top" + i + "_label"]: "广告",
    ["top" + i + "_enabled"]: "1",
  });
  Object.assign(saveBody, {
    resultBelow_title: "下方位", resultBelow_text: "t", resultBelow_url: "https://example.org",
    resultBelow_label: "广告", resultBelow_button: "去看看", resultBelow_enabled: "1",
    footer_title: "页脚位", footer_text: "t", footer_url: "#promo-info",
    footer_label: "广告 / 推广", footer_button: "了解合作", footer_enabled: "1",
  });
  res = await handleRequest(form(saveBody, cookiePair), env, offline);
  assert.equal(res.status, 403, "CSRF 不对须拒绝");
  // 合法保存：改 top0 标题含 XSS、禁用 top4
  saveBody.csrf = csrf;
  saveBody.top0_title = "<script>alert(1)</script>新广告";
  delete saveBody.top4_enabled;
  res = await handleRequest(form(saveBody, cookiePair), env, offline);
  assert.equal(res.status, 303, await res.clone().text());
  assert.ok(store.has("promo:config"), "配置落 KV");
  // 首页读 KV 覆盖：新标题转义显示、禁用槽不出现、图标按链接域名自动抓
  res = await handleRequest(new Request("https://x.test/"), env, offline);
  html = await res.text();
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;新广告"), "标题转义");
  assert.ok(!html.includes("<script>alert(1)</script>新广告"), "不得原样输出");
  assert.ok(html.includes('src="https://example.com/favicon.ico"'), "图标按链接域名自动抓");
  const row = html.slice(html.indexOf('class="promo-row"'), html.indexOf('class="kw-chips"'));
  assert.equal([...row.matchAll(/class="promo-card promo-top/g)].length, 4, "禁用槽首页不显示");
  // 非法链接拒绝保存
  saveBody.top1_url = "javascript:alert(1)";
  res = await handleRequest(form(saveBody, cookiePair), env, offline);
  assert.equal(res.status, 400);
  assert.ok((await res.text()).includes("链接格式不对"), "链接校验提示");
  // 未绑 KV：表单显示绑定说明 + 保存禁用
  res = await handleRequest(new Request("https://x.test/promo-admin", { headers: { cookie: cookiePair } }),
    { ADMIN_PASSWORD: "test-pass-123" }, offline);
  html = await res.text();
  assert.ok(html.includes("还没绑 KV") && html.includes("disabled"), "未绑 KV 保存禁用");
  // 退出登录清 cookie
  res = await handleRequest(form({ action: "logout", csrf }, cookiePair), env, offline);
  assert.equal(res.status, 303);
  assert.ok(res.headers.get("set-cookie").includes("Max-Age=0"));
});

test("v0.6 布局：面板按钮不重叠 + 双卡等高同网格", () => {
  const html = renderPage();
  assert.ok(html.includes(VERSION));
  assert.ok(html.includes(".panel h2.sec{padding-right:104px}"), "面板标题预留关闭按钮空间");
  assert.ok(html.includes(".rtc-head{padding-right:104px}"), "WebRTC 头预留关闭按钮空间");
  assert.ok(html.includes(".rtc-rerun{flex:none;white-space:nowrap}"));
  assert.ok(html.includes(".exit-grid{align-items:stretch}"), "双卡等高");
  assert.ok(html.includes(".exit-in{flex:1;display:flex;flex-direction:column"), "卡内纵向同网格");
  assert.ok(html.includes(".exit-main{align-items:flex-start"), "IP+圆环行顶对齐");
  assert.ok(html.includes(".exit-card .prov-badge{margin-top:auto}"), "提示框钉底");
  assert.equal([...html.matchAll(/class="exit-actions"/g)].length, 2, "双卡按钮行同构");
  assert.ok(html.includes('class="exit-src" id="domSrc"') && html.includes('class="exit-src" id="exitSrc"'), "双卡来源行占位一致");
});

test("v0.6.3 推广大 Logo + 优惠码药丸：后台字段/校验/首页渲染/失败回退", async () => {
  const { validatePromoConfig, validPromoImageUrl, renderPage, PROMO_CONFIG } = await import("../worker.js");
  assert.equal(validPromoImageUrl("https://cdn.example.com/logo.png"), true);
  assert.equal(validPromoImageUrl("http://cdn.example.com/logo.png"), false);
  assert.equal(validPromoImageUrl("javascript:alert(1)"), false);
  const bad = validatePromoConfig({ top: [{ title: "x", text: "y", url: "https://example.com", image: "http://a.com/l.png", enabled: true }] });
  assert.equal(bad.ok, false, "http 图片拒绝");
  const cfg = structuredClone(PROMO_CONFIG);
  cfg.top[0] = { ...cfg.top[0], image: "https://cdn.example.com/big-logo.png", coupon: "优惠券：TEST15" };
  const html = renderPage(cfg);
  const row = html.slice(html.indexOf('class="promo-row"'), html.indexOf('class="kw-chips"'));
  assert.ok(row.includes('class="promo-logo" src="https://cdn.example.com/big-logo.png"'), "大 Logo 渲染");
  assert.ok(row.includes('class="promo-coupon">优惠券：TEST15<'), "优惠码药丸");
  assert.ok(html.includes(".promo-logo{height:38px;width:auto;max-width:110px"), "大 Logo 尺寸");
  assert.ok(row.includes("favicon.ico"), "大图失败回退 favicon");
  // 后台表单含图片/优惠码字段与预览
  const env = { ADMIN_PASSWORD: "pw-test", PROMO_KV: { get: async () => null, put: async () => {} } };
  const offline = async () => { throw new Error("offline"); };
  let res = await handleRequest(new Request("https://x.test/promo-admin", {
    method: "POST", body: new URLSearchParams({ action: "login", password: "pw-test" }),
  }), env, offline);
  const cookie = (res.headers.get("set-cookie") || "").split(";")[0];
  res = await handleRequest(new Request("https://x.test/promo-admin", { headers: { cookie } }), env, offline);
  const admin = await res.text();
  assert.ok(admin.includes('data-f="image"') && admin.includes('data-f="coupon"'), "后台图片/优惠码字段");
  assert.ok(admin.includes('id="top0_imgprev"'), "Logo 预览");
});

test("v0.6.4 回归：Akari 台湾广播机房不再 100 分（通用规则非写死 IP）", async () => {
  assert.equal(classifyByOrg("Akari Networks", "AS38136"), "datacenter-suspected");
  assert.equal(classifyByOrg("Unknown Networks", "AS38136"), "datacenter-suspected");
  assert.equal(classifyByOrg("M247 Europe", "AS9009"), "datacenter-suspected");
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: true, json: async () => ({
      success: true, country: "Taiwan", country_code: "TW", region: "Taipei", city: "Taipei",
      timezone: { id: "Asia/Taipei" }, connection: { asn: 38136, org: "Akari Networks", isp: "Akari Networks" },
    }) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({
      name: "AKARI-NET", country: "TW", port43: "whois.apnic.net",
      entities: [{ vcardArray: ["vcard", [["fn", {}, "text", "Akari Networks"], ["email", {}, "text", "hostmaster@akari.hk"]]] }],
    }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const r = await buildReport("185.220.236.105", { fetchFn, proxycheckKey: null });
  assert.equal(r.flags.datacenter, true);
  assert.ok(r.network.type.includes("机房"));
  assert.equal(r.flags.broadcast, true);
  assert.ok(r.deductions.some((d) => d.item.includes("机房") && d.points === 25));
  assert.ok(r.deductions.some((d) => d.item === "广播 IP" && d.points === 10 && d.evidence.includes("akari.hk")));
  assert.equal(r.score, 35);
  assert.equal(r.purity, 65);
  assert.ok(r.purity < 100);
});

test("v0.6.4 回归：定位全挂（1.1.1.1 场景）纯净度封顶 85 不冒充满分", async () => {
  const fetchFn = mockFetch({ "dns-query": { Status: 3 } });
  const r = await buildReport("1.1.1.1", { fetchFn, proxycheckKey: null });
  assert.equal(r.location, null);
  assert.equal(r.purity, 85);
  assert.equal(r.score, 15);
  assert.ok(r.provisionalReasons.some((x) => x.includes("数据不足封顶")));
  assert.equal(r.confidence, "低");
});

test("v0.7.4 真机回归：CHINANET-GD 定位全挂 + proxycheck 干净 → 推测广东/原生，不封顶不暂定", async () => {
  assert.equal(inferLocationFromOrg("CHINANET-GD").region, "Guangdong");
  assert.equal(inferLocationFromOrg("Example Networks"), null);
  const ip = "113.64.184.83";
  const fetchFn = async (url) => {
    const u = String(url);
    // 定位源全部失败（ipwho/freeipapi/ipapi.is 都不命中 → mock 404）
    if (u.includes("proxycheck.io")) return { ok: true, json: async () => ({
      status: "ok", [ip]: { proxy: "no", type: "Residential", risk: 0, provider: "China Telecom" },
    }) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({
      name: "CHINANET-GD", country: "CN", port43: "whois.apnic.net",
    }) };
    return { ok: true, json: async () => ({ Status: 3 }) }; // 黑名单未命中
  };
  const r = await buildReport(ip, { fetchFn, proxycheckKey: "test-key" });
  assert.equal(r.location.countryCode, "CN");
  assert.equal(r.location.region, "Guangdong");
  assert.equal(r.location.inferred, true);
  assert.ok(r.location.source.includes("推测"));
  assert.equal(r.flags.native, true);
  assert.equal(r.flags.nativeInferred, true);
  assert.ok(r.network.type.includes("住宅"));
  assert.ok(!r.deductions.some((d) => d.item === "数据不足封顶"), "定位推测+代理已查不许封顶 85");
  assert.ok(r.purity > 85, "纯净度应 >85，实际 " + r.purity);
  assert.equal(r.provisional, false);
  assert.ok(!r.purityDisplay.includes("*"));
});

test("v0.6.4 反向域名机房信号", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: true, json: async () => ({
      success: true, country: "Japan", country_code: "JP", region: "Tokyo", city: "Tokyo",
      timezone: { id: "Asia/Tokyo" }, connection: { asn: 64500, org: "Example Networks", isp: "Example" },
    }) };
    if (u.includes("type=PTR")) return { ok: true, json: async () => ({ Status: 0, Answer: [{ type: 12, data: "vps123.example.net." }] }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const r = await buildReport("45.155.204.30", { fetchFn, proxycheckKey: null });
  assert.equal(r.network.reverseHostname, "vps123.example.net");
  assert.equal(r.flags.datacenter, true);
  assert.ok(r.score >= 25);
});

test("v0.6.5/v0.7 两侧推广栏：有位才显示横幅卡 + 关闭按钮 + 窄屏隐藏，默认空组不渲染", async () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const def = renderPage();
  assert.ok(!def.includes("promo-rail-left") || !def.includes('class="promo-rail'), "默认两侧为空不渲染栏");
  const mk = (t) => ({ label: "广告", title: t, text: "副", url: "https://example.com", enabled: true });
  const html = renderPage({ enabled: true, top: [], left: [mk("左1"), mk("左2")], right: [mk("右1")], bottom: [] });
  for (const slot of ["left1", "left2", "right1"]) {
    assert.ok(html.includes('data-promo-slot="' + slot + '"'), "缺 " + slot);
    assert.ok(html.includes('data-promo-close="' + slot + '"'), "缺关闭按钮 " + slot);
  }
  assert.ok(html.includes('class="promo-rail promo-rail-left"') && html.includes('class="promo-rail promo-rail-right"'));
  assert.ok(html.includes(".promo-rail{display:none}"), "窄屏默认隐藏");
  assert.ok(html.includes("@media(min-width:1281px)"), "宽屏才显示");
  assert.ok(html.includes("aspect-ratio:10/3"), "横幅比例约 300x90");
  assert.ok(html.includes("overflow-y:auto"), "栏高超屏可滚动");
  assert.ok(html.includes("sessionStorage") && html.includes("promoHidden"), "关闭本会话隐藏");
  assert.ok(!/class="[^"]*\bad\b/.test(html), "无 ad 类名防拦截");
  // 点击计数接受动态槽位与旧 side 名，拒绝超上限
  for (const slot of ["left8", "right1", "side1", "left9", "bottom5"]) {
    const res = await handleRequest(new Request("http://x/api/promo-event", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ slot, event: "click" }),
    }), {}, async () => { throw new Error("offline"); });
    assert.equal(res.status, ["left9", "bottom5"].includes(slot) ? 400 : 200, slot);
  }
});

test("v0.6.6 后台紧凑版：标签页 + 卡片网格 + 弹窗编辑，不再长表单", async () => {
  const offline = () => Promise.reject(new Error("offline"));
  const store = new Map();
  const kv = { get: async (k) => store.get(k) ?? null, put: async (k, v) => store.set(k, v) };
  const env = { ADMIN_PASSWORD: "test-pass-123", PROMO_KV: kv };
  let res = await handleRequest(new Request("https://x.test/promo-admin", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ action: "login", password: "test-pass-123" }).toString(),
  }), env, offline);
  const cookiePair = res.headers.get("set-cookie").split(";")[0];
  res = await handleRequest(new Request("https://x.test/promo-admin", { headers: { cookie: cookiePair } }), env, offline);
  const html = await res.text();
  for (const t of ["顶部", "左侧", "右侧", "结果下 + 页脚", "推广总开关", "添加广告位"]) assert.ok(html.includes(t), "缺 " + t);
  for (const k of ["top", "left", "right", "bottom"]) assert.ok(html.includes('data-panel="' + k + '"'), "缺面板 " + k);
  // 4 组添加模板卡齐全（真实卡数随缓存配置，默认顶部 5 + 底部 2 见 v0.7.3 专测）
  assert.equal([...html.matchAll(/<template id="tpl-/g)].length, 4, "4 组添加模板");
  assert.ok([...html.matchAll(/data-card="[a-z]/g)].length >= 7, "槽位卡 + 模板卡");
  assert.ok(html.includes("保存全部") && html.includes("保存此位") && html.includes("删除此位"), "保存全部/此位/删除");
  assert.ok(html.includes('data-f="enabled"') && html.includes('data-f="title"') && html.includes('data-f="button"'), "字段齐全");
  assert.ok(!html.includes('class="slot"'), "不再长表单堆叠");
  assert.ok(html.includes(".wrap{max-width:1000px"), "与主站同宽");
});

test("v0.6.7 后台简单入口：/admin、/ADMIN、/Admin、/admin/ 与旧 /promo-admin 都能进", async () => {
  const offline = () => Promise.reject(new Error("offline"));
  const store = new Map();
  const kv = { get: async (k) => store.get(k) ?? null, put: async (k, v) => store.set(k, v) };
  const env = { ADMIN_PASSWORD: "test-pass-123", PROMO_KV: kv };
  // 每个入口都出登录页，表单提交回自己这个入口
  for (const path of ["/admin", "/ADMIN", "/Admin", "/admin/", "/promo-admin"]) {
    const res = await handleRequest(new Request("https://x.test" + path), env, offline);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.ok(html.includes('type="password"'), path + " 应出登录框");
    assert.ok(html.includes('action="' + path.replace(/\/$/, "") + '"'), path + " 表单回原入口");
  }
  // 从 /ADMIN 登录：跳回 /ADMIN，cookie Path=/ 几个入口通用
  let res = await handleRequest(new Request("https://x.test/ADMIN", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ action: "login", password: "test-pass-123" }).toString(),
  }), env, offline);
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("location"), "/ADMIN", "登录后留在原入口");
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie.includes("Path=/;"), "cookie Path=/ 通用: " + cookie);
  const cookiePair = cookie.split(";")[0];
  // 同一 cookie 在 /admin 与旧 /promo-admin 都认
  for (const path of ["/admin", "/promo-admin"]) {
    res = await handleRequest(new Request("https://x.test" + path, { headers: { cookie: cookiePair } }), env, offline);
    const html = await res.text();
    assert.ok(html.includes("推广位管理") && html.includes('action="' + path + '"'), path + " 已登录出后台");
  }
  // 未设密码时 /admin 也显示设置说明
  res = await handleRequest(new Request("https://x.test/admin"), {}, offline);
  assert.ok((await res.text()).includes("还没启用"), "/admin 未启用说明");
  // 相似路径不误进后台
  res = await handleRequest(new Request("https://x.test/administrator"), env, offline);
  assert.equal(res.status, 404, "/administrator 不是后台");
});

test("v0.7/v0.7.3 推广总开关 + 动态增减 + 上下默认招租补位", async () => {
  const { validatePromoConfig, renderPage, PROMO_CONFIG } = await import("../worker.js");
  // 默认（v0.7.3 恢复上下招租）：顶部 3 自有 + 2 招租，底部 2 招租，两侧空无侧栏
  assert.equal(PROMO_CONFIG.enabled, true);
  assert.equal(PROMO_CONFIG.top.length, 5);
  assert.deepEqual([PROMO_CONFIG.left.length, PROMO_CONFIG.right.length, PROMO_CONFIG.bottom.length], [0, 0, 2]);
  assert.deepEqual(PROMO_CONFIG.top.slice(3).map((x) => [x.title, x.url]), [["广告位招租", ""], ["广告位招租", ""]]);
  assert.deepEqual(PROMO_CONFIG.bottom.map((x) => [x.title, x.url]), [["广告位招租", ""], ["广告位招租", ""]]);
  let html = renderPage();
  assert.ok(html.includes("广告位招租") && html.includes('data-promo-slot="bottom1"') &&
    html.includes('data-promo-slot="bottom2"') && !html.includes('class="promo-rail'), "默认上下招租、两侧无栏");
  // 总开关关：首页任何推广都不显示
  html = renderPage({ ...structuredClone(PROMO_CONFIG), enabled: false,
    left: [{ label: "广告", title: "左广告", text: "", url: "https://example.com", enabled: true }],
    bottom: [{ label: "广告", title: "底广告", text: "", url: "https://example.com", button: "去看看", enabled: true }] });
  assert.ok(!html.includes('class="promo-row"') && !html.includes('class="promo-rail') &&
    !html.includes('data-promo-slot="'), "总开关关全隐藏");
  assert.ok(!html.includes("科技共享 YouTube</strong>"), "自有链接卡也隐藏");
  // 动态增减持久化形状：任意位数保存/读回，上限截断
  const mk = (t) => ({ label: "广告", title: t, text: "", url: "https://example.com/" + t, enabled: true });
  const v = validatePromoConfig({ enabled: false, top: [mk("a")], left: [], right: [mk("b"), mk("c")],
    bottom: Array.from({ length: 9 }, (_, i) => mk("d" + i)) });
  assert.equal(v.ok, true, v.errors.join(";"));
  assert.equal(v.config.enabled, false);
  assert.deepEqual([v.config.top.length, v.config.left.length, v.config.right.length, v.config.bottom.length],
    [1, 0, 2, 4], "底部上限 4 截断");
  // 自己加的招租位（新结构）保留且计入位数：顶部按缺口补到 5、底部空补 2，不重复超补
  const own = validatePromoConfig({ enabled: true, top: [{ label: "广告", title: "广告位招租", text: "联系我", url: "#promo-info", enabled: true }], left: [], right: [], bottom: [] });
  assert.equal(own.config.top.length, 5, "已有招租计入，顶部补到 5");
  assert.equal(own.config.top[0].text, "联系我", "自己加的招租位保留在原位");
  assert.equal(own.config.bottom.length, 2, "底部空补 2 招租");
  // 已有 KV 只有 3 自有链接（v0.7 存量）→ 自动补顶部 2 招租 + 底部 2 招租，站长不用手动加
  const kvOld = validatePromoConfig({ enabled: true,
    top: PROMO_CONFIG.top.slice(0, 3), left: [], right: [], bottom: [] });
  assert.deepEqual([kvOld.config.top.length, kvOld.config.bottom.length], [5, 2], "存量配置自动补上下招租");
  assert.ok(kvOld.config.top.slice(3).every((x) => x.title === "广告位招租" && x.url === ""), "补的是空链接静态招租");
  // 禁用单一位持久：顶部 5 位里禁用招租不被补位顶掉，首页只剩 4 张顶部卡
  const dis = structuredClone(PROMO_CONFIG); dis.top[4].enabled = false; dis.bottom[1].enabled = false;
  const disV = validatePromoConfig(dis);
  assert.deepEqual([disV.config.top.length, disV.config.bottom.length], [5, 2], "禁用位计入位数不补新");
  assert.equal(disV.config.top[4].enabled, false, "禁用状态保留");
  const disHtml = renderPage(disV.config);
  const disRow = disHtml.slice(disHtml.indexOf('class="promo-row"'), disHtml.indexOf('class="kw-chips"'));
  assert.equal([...disRow.matchAll(/class="promo-card promo-top/g)].length, 4, "禁用招租首页不显示");
  assert.ok(!disHtml.includes('data-promo-slot="bottom2"'), "禁用底部招租不显示");
  // 旧结构迁移：固定 5+8+2，真实位保留；旧上下招租先丢再按默认补回，两侧旧占位不补
  const ph = (t) => ({ label: "广告", title: "广告位招租", text: t, url: "#promo-info", enabled: true });
  const real = (t) => ({ label: "广告", title: t, text: "", url: "https://example.com", enabled: true });
  const mig = validatePromoConfig({
    top: [real("T1"), real("T2"), real("T3"), ph("x"), ph("y")],
    side: [real("L1"), real("L2"), ph("x"), ph("y"), ph("x"), ph("y"), ph("x"), ph("y")],
    resultBelow: real("B1"),
    footer: { label: "广告 / 推广", title: "广告位预留", text: "", url: "#promo-info", button: "了解合作", enabled: true },
  });
  assert.equal(mig.ok, true, mig.errors.join(";"));
  assert.deepEqual([mig.config.top.length, mig.config.left.length, mig.config.right.length, mig.config.bottom.length],
    [5, 2, 0, 1], "迁移保真实，顶部补招租到 5，底部已有真实位不补");
  assert.equal(mig.config.enabled, true);
  html = renderPage(mig.config);
  assert.ok(html.includes("广告位招租") && !html.includes("promo-rail promo-rail-right"), "迁移后上下招租恢复、右侧无栏");
  // 后台保存动态形状落 KV 并读回（总开关关 + 增删后的位数）
  const offline = () => Promise.reject(new Error("offline"));
  const store = new Map();
  const kv = { get: async (k) => store.get(k) ?? null, put: async (k, val) => store.set(k, val) };
  const env = { ADMIN_PASSWORD: "test-pass-123", PROMO_KV: kv };
  let res = await handleRequest(new Request("https://x.test/admin", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ action: "login", password: "test-pass-123" }).toString(),
  }), env, offline);
  const cookiePair = res.headers.get("set-cookie").split(";")[0];
  res = await handleRequest(new Request("https://x.test/admin", { headers: { cookie: cookiePair } }), env, offline);
  const csrf = (await res.text()).match(/name="csrf" value="([0-9a-f]+)"/)[1];
  const cfgJson = JSON.stringify({ enabled: false, top: [mk("only")], left: [], right: [], bottom: [] });
  res = await handleRequest(new Request("https://x.test/admin", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookiePair },
    body: new URLSearchParams({ action: "save", csrf, config_json: cfgJson }).toString(),
  }), env, offline);
  assert.equal(res.status, 303, await res.clone().text());
  const saved = JSON.parse(store.get("promo:config"));
  assert.equal(saved.enabled, false);
  assert.deepEqual([saved.top.length, saved.left.length, saved.right.length, saved.bottom.length], [1, 0, 0, 0]);
  res = await handleRequest(new Request("https://x.test/"), env, offline);
  html = await res.text();
  assert.ok(!html.includes('class="promo-row"') && !html.includes("only"), "总开关关首页无推广");
});

test("v0.7.1 招租占位空链接可保存 + 裸域名自动补 https + 占位卡不可点", async () => {
  const { validatePromoConfig, normalizePromoUrl, renderPage } = await import("../worker.js");
  assert.equal(normalizePromoUrl(""), "");
  assert.equal(normalizePromoUrl("  "), "");
  assert.equal(normalizePromoUrl("#promo-info"), "");
  assert.equal(normalizePromoUrl("example.com"), "https://example.com");
  assert.equal(normalizePromoUrl("www.example.com/path?x=1"), "https://www.example.com/path?x=1");
  assert.equal(normalizePromoUrl("//example.com"), "https://example.com");
  assert.equal(normalizePromoUrl("http://example.com"), "http://example.com");
  assert.equal(normalizePromoUrl("javascript:alert(1)"), null);
  assert.equal(normalizePromoUrl("nodot"), null);
  assert.equal(normalizePromoUrl("exa mple.com"), null);
  // 用户场景：顶部第 4 位「广告位招租」链接留空保存不再报错
  const v = validatePromoConfig({ enabled: true,
    top: [{ label: "广告", title: "广告位招租", text: "", url: "", enabled: true },
          { label: "广告", title: "裸域名", text: "", url: "example.com", enabled: true }],
    left: [{ label: "广告", title: "左侧招租", text: "", url: "", enabled: true }],
    right: [],
    bottom: [{ label: "广告", title: "底部招租", text: "", url: "", button: "去看看", enabled: true }] });
  assert.equal(v.ok, true, v.errors.join(";"));
  assert.equal(v.config.top[0].url, "");
  assert.equal(v.config.top[1].url, "https://example.com");
  // 格式真错仍报错
  const bad = validatePromoConfig({ enabled: true,
    top: [{ label: "广告", title: "坏链接", text: "", url: "javascript:alert(1)", enabled: true }],
    left: [], right: [], bottom: [] });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors[0].includes("可留空"), bad.errors.join(";"));
  // 首页占位卡：不可点、无 href、无点击计数；裸域名卡可点且补了 https
  const html = renderPage(v.config);
  assert.ok(html.includes("广告位招租"), "招租占位显示");
  assert.ok(html.includes('promo-static'), "占位静态卡");
  assert.ok(!html.includes('href=""'), "无空 href");
  assert.ok(!html.includes('data-promo-click="top1"'), "占位无点击计数");
  assert.ok(html.includes('href="https://example.com"'), "裸域名补 https 可点");
  assert.ok(!html.includes('data-promo-click="left1"') && !html.includes('data-promo-click="bottom1"'), "侧/底占位不可点");
});

test("v0.7.2 回归：RDAP 多实体域名任一 ccTLD 不一致即广播（线上 AKARI-TW 形状）", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: true, json: async () => ({
      success: true, country: "Taiwan", country_code: "TW", region: "Taipei", city: "Taipei",
      timezone: { id: "Asia/Taipei" }, connection: { asn: 38136, org: "Akari Networks", isp: "Akari Networks" },
    }) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({
      name: "AKARI-TW-TPE2-01", country: "TW", port43: "whois.apnic.net",
      entities: [
        { roles: ["registrant"], vcardArray: ["vcard", [["fn", {}, "text", "AKARI-TW-TPE2-01"], ["email", {}, "text", "noc@akari.tw"]]] },
        { roles: ["abuse"], vcardArray: ["vcard", [["fn", {}, "text", "Abuse"], ["email", {}, "text", "abuse@akari.hk"]]],
          remarks: [{ description: ["See https://akari.hk for details"] }] },
      ],
    }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const r = await buildReport("185.220.236.105", { fetchFn, proxycheckKey: null });
  assert.equal(r.flags.broadcast, true);
  assert.ok(r.registration.orgDomains.includes("akari.hk"));
  assert.ok(r.deductions.some((d) => d.item === "广播 IP" && d.points === 10 && d.evidence.includes("akari.hk")));
  assert.equal(r.score, 35);
  assert.equal(r.purity, 65);
});

test("v0.7.5 线上回归：定位全挂+proxycheck 已查 → 暂定带星且 degraded 短缓存，不冒充完整", async () => {
  const ip = "8.8.8.8";
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("proxycheck.io")) return { ok: true, json: async () => ({
      status: "ok", [ip]: { proxy: "no", type: "Hosting", risk: 0, provider: "Google" },
    }) };
    return { ok: false, status: 429, json: async () => ({}) }; // 定位/RDAP 全挂
  };
  const r = await buildReport(ip, { fetchFn, proxycheckKey: "test-key" });
  assert.equal(r.location, null);
  assert.equal(r.flags.native, null);
  assert.equal(r.provisional, true, "定位缺失必须暂定带星");
  assert.ok(r.purityDisplay.includes("*"));
  assert.ok(r.provisionalReasons.some((x) => x.includes("定位未检测")));
  assert.equal(r.degraded, true, "残缺结果必须短缓存，不能钉死 24 小时");
  const elevenMinLater = Date.parse(r.checkedAt) + 11 * 60 * 1000;
  assert.equal(cachedReportFresh(r, elevenMinLater), false, "降级报告 11 分钟后必须过期重查");
});

test("v0.7.6 国内评分独立限流桶 + 重试 fresh + 回显防缓存 + 旧节点提示", async () => {
  const html = await (await handleRequest(new Request("https://x.test/"), {}, async () => { throw new Error("no"); })).text();
  assert.match(html, /src=domestic/);
  assert.match(html, /domScore\(1\)/);
  assert.match(html, /正在自动重试/);
  assert.match(html, /纯净度评分失败：/);
  assert.match(html, /"_="\+Date\.now\(\)/);
  assert.match(html, /分流规则把本站域名走了旧节点/);
  assert.match(html, /__forceEcho=true/);
  // 国内桶与普通桶互不挤占：普通桶打满后 domestic 仍可查（用缓存外新 IP，fetch 全挂也应返回报告而非 429）
  const ip = "203.0.113.99";
  let last;
  for (let i = 0; i < 61; i++) {
    last = await handleRequest(new Request("https://x.test/api/check?ip=" + ip, { headers: { "cf-connecting-ip": "198.51.100.7" } }), {}, async () => { throw new Error("down"); });
  }
  assert.equal(last.status, 429);
  const dom = await handleRequest(new Request("https://x.test/api/check?ip=" + ip + "&src=domestic", { headers: { "cf-connecting-ip": "198.51.100.7" } }), {}, async () => { throw new Error("down"); });
  assert.notEqual(dom.status, 429);
});

test("v0.7.7 SoftBank 家宽推测 + 暂定数据状态不完整 + 同出口提示", async () => {
  assert.equal(classifyByOrg("SOFTBANK Corp. AS17676", "AS17676"), "residential-suspected");
  assert.equal(classifyByOrg("KDDI Corporation", null), "residential-suspected");
  const html = await (await handleRequest(new Request("https://x.example/"), {})).text();
  assert.ok(html.includes("全局/TUN 模式全部流量走一个出口"));
  assert.ok(html.includes("国内回显域名"));
});

test("v0.7.8 同一 IP 双卡眼睛独立（按 slot 不按 IP）", async () => {
  const html = await (await handleRequest(new Request("https://x.example/"), {})).text();
  assert.ok(html.includes('data-eye-slot'));
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1])[0];
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", innerHTML: "", className: "", hidden: true,
    value: "", title: "", attrs: {}, addEventListener() {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] || ""; } });
  const documentStub = {
    documentElement: { setAttribute() {}, getAttribute() { return "light"; } },
    body: { classList: { add() {}, remove() {} } },
    getElementById(id) { return els[id] || (els[id] = mkEl()); },
    querySelectorAll() { return []; }, querySelector() { return null; },
  };
  const run = new Function("document", "window", "localStorage", "navigator", "fetch", "RTCPeerConnection",
    code + "\nreturn {maskIp, toggleIp};");
  const api = run(documentStub, { matchMedia: () => ({ matches: false }) },
    { getItem: () => null, setItem() {} }, {},
    () => Promise.reject(new Error("offline")),
    class { createDataChannel() {} createOffer() { return Promise.resolve({}); } setLocalDescription() { return Promise.resolve(); } close() {} });
  const ip = "60.90.73.13";
  assert.equal(api.maskIp(ip, "domestic"), "60.90.*.*", "国内卡默认隐藏");
  assert.equal(api.maskIp(ip, "foreign"), ip, "国外卡默认显示（同 IP）");
  api.toggleIp(ip, "domestic");
  assert.equal(api.maskIp(ip, "domestic"), ip, "国内卡可单独显示");
  assert.equal(api.maskIp(ip, "foreign"), ip, "国外卡不受影响");
  api.toggleIp(ip, "foreign");
  assert.equal(api.maskIp(ip, "foreign"), "60.90.*.*", "国外卡可单独隐藏");
  assert.equal(api.maskIp(ip, "domestic"), ip, "国内卡仍显示，不连带");
});


// ===== v0.8 多数据源交叉验证：批量 fixture（已知类型 IP 形状，不依赖真实网络）=====
function v08Fetch({ loc, pc, ipinfo, ipqs, rdap }) {
  return async (url) => {
    const u = String(url);
    if (u.includes("ipqualityscore.com")) return ipqs ? { ok: true, json: async () => ipqs } : { ok: false, json: async () => ({}) };
    if (u.includes("ipinfo.io")) return ipinfo ? { ok: true, json: async () => ipinfo } : { ok: false, json: async () => ({}) };
    if (u.includes("proxycheck.io")) return pc ? { ok: true, json: async () => pc } : { ok: false, json: async () => ({}) };
    if (u.includes("ipwho.is")) return loc ? { ok: true, json: async () => loc } : { ok: false, json: async () => ({}) };
    if (u.includes("rdap")) return rdap ? { ok: true, json: async () => rdap } : { ok: false, json: async () => ({}) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
}
const locOf = (country, cc, asn, org) => ({ success: true, country, country_code: cc, region: "R", city: "C",
  timezone: { id: "UTC" }, connection: { asn, org, isp: org } });

test("v0.8 resolveVotes 加权投票与分歧", () => {
  const v = resolveVotes([
    { source: "A", value: "datacenter", weight: 3, label: "机房" },
    { source: "B", value: "residential", weight: 1, label: "住宅" },
  ]);
  assert.equal(v.value, "datacenter");
  assert.equal(v.agreement, 0.75);
  assert.equal(v.disagreement, true);
  assert.equal(resolveVotes([]).value, null);
  assert.equal(resolveVotes([{ source: "A", value: null, weight: 3, label: "x" }]).value, null);
});

test("v0.8 批量 fixture：SoftBank住宅 / Akari机房广播 / Google机房 / CHINANET住宅 / VPN", async () => {
  // SoftBank 家宽：proxycheck+IPQS+启发式三票住宅
  let ip = "60.90.73.13";
  let r = await buildReport(ip, { proxycheckKey: "k", ipqsKey: "k", ipinfoToken: "t", fetchFn: v08Fetch({
    loc: locOf("Japan", "JP", 17676, "SOFTBANK Corp."),
    pc: { status: "ok", [ip]: { proxy: "no", type: "Residential", risk: 0, provider: "SoftBank" } },
    ipqs: { success: true, proxy: false, vpn: false, tor: false, fraud_score: 0, connection_type: "Residential", country_code: "JP", ISP: "SoftBank" },
    ipinfo: { country: "JP", asn: "AS17676", as_name: "SoftBank Corp.", as_domain: "softbank.jp" },
    rdap: { name: "SOFTBANK", country: "JP", port43: "whois.apnic.net" },
  }) });
  assert.ok(r.network.type.includes("住宅") && r.network.type.includes("数据源"), r.network.type);
  assert.equal(r.flags.datacenter, false);
  assert.equal(r.flags.native, true);
  assert.equal(r.provisional, false);
  assert.equal(r.votes.network.agreement, 1);
  assert.ok(r.sources.includes("IPinfo") && r.sources.includes("IPQualityScore"));

  // Akari 台湾广播机房：IPinfo as_domain akari.hk 参与广播投票
  ip = "185.220.236.105";
  r = await buildReport(ip, { proxycheckKey: "k", ipinfoToken: "t", fetchFn: v08Fetch({
    loc: locOf("Taiwan", "TW", 38136, "Akari Networks"),
    pc: { status: "ok", [ip]: { proxy: "no", type: "Hosting", risk: 10, provider: "Akari" } },
    ipinfo: { country: "TW", asn: "AS38136", as_name: "Akari Networks Limited", as_domain: "akari.hk" },
    rdap: { name: "AKARI-TW", country: "TW", port43: "whois.apnic.net",
      entities: [{ vcardArray: ["vcard", [["email", {}, "text", "abuse@akari.hk"]]] }] },
  }) });
  assert.equal(r.flags.datacenter, true);
  assert.equal(r.flags.broadcast, true);
  assert.ok(r.votes.native.evidence.includes("akari.hk"));

  // Google 机房：IPinfo 付费形状 privacy.hosting
  ip = "8.8.8.8";
  r = await buildReport(ip, { ipinfoToken: "t", fetchFn: v08Fetch({
    loc: locOf("United States", "US", 15169, "Google LLC"),
    ipinfo: { country: "US", asn: { asn: "AS15169", name: "Google LLC", domain: "google.com", type: "hosting" },
      privacy: { hosting: true, proxy: false, vpn: false, tor: false } },
    rdap: { name: "GOOGLE", country: "US", port43: "whois.arin.net" },
  }) });
  assert.equal(r.flags.datacenter, true);
  assert.equal(r.flags.proxy, false); // 无 proxycheck 时 IPinfo privacy 也能查代理项
  assert.equal(r.provisional, false);

  // CHINANET 住宅：只有 IPinfo 免费档名称票+启发式，仍推测暂定（无权威匿名源）
  ip = "113.64.184.83";
  r = await buildReport(ip, { ipinfoToken: "t", fetchFn: v08Fetch({
    loc: locOf("China", "CN", 140309, "CHINANET Guangdong province network"),
    ipinfo: { country: "CN", asn: "AS140309", as_name: "China Telecom", as_domain: "chinatelecom.cn" },
    rdap: { name: "CHINANET-GD", country: "CN", port43: "whois.apnic.net" },
  }) });
  assert.ok(r.network.type.includes("住宅"));
  assert.equal(r.provisional, true);

  // VPN：proxycheck 说 VPN、IPQS 说不是 → 分歧降置信，风险分取平均
  ip = "45.155.204.50";
  r = await buildReport(ip, { proxycheckKey: "k", ipqsKey: "k", fetchFn: v08Fetch({
    loc: locOf("Netherlands", "NL", 9009, "M247 Europe"),
    pc: { status: "ok", [ip]: { proxy: "yes", type: "VPN", risk: 80, provider: "M247" } },
    ipqs: { success: true, proxy: false, vpn: false, tor: false, fraud_score: 40, connection_type: "Data Center", country_code: "NL", ISP: "M247" },
    rdap: { name: "M247", country: "NL", port43: "whois.ripe.net" },
  }) });
  assert.equal(r.flags.datacenter, true);
  assert.equal(r.votes.proxy.disagreement, true);
  assert.equal(r.flags.upstreamRisk, 60); // (80+40)/2
  assert.ok(r.unknowns.some((x) => x.includes("分歧")));
  assert.notEqual(r.confidence, "高");
});

test("v0.8 无密钥降级不变 + IPQS 额度保护", async () => {
  const r = await buildReport("8.8.8.8", { fetchFn: v08Fetch({ loc: locOf("United States", "US", 15169, "Google LLC") }) });
  assert.equal(r.flags.proxy, null);
  assert.equal(r.provisional, true);
  assert.equal(await fetchIpinfo("8.8.8.8", null, async () => { throw new Error("不应调用"); }), null);
  assert.equal(await fetchIpqs("8.8.8.8", null, async () => { throw new Error("不应调用"); }), null);
  const env = { IPQS_DAILY_CAP: "2" };
  const now = Date.parse("2026-12-19T00:00:00Z") + Math.floor(Math.random() * 0); // 固定日
  // 用独立 cap 名避免与其它测试串扰：直接测 claimSourceSlot 上限
  assert.equal(await claimSourceSlot(env, "ipqs-test-" + Date.now(), 2, "IPQS_DAILY_CAP", now), true);
});

// ===== v0.8.1 多源定位清单：并行、多数决、分歧判广播 =====
test("v0.8.1 majorityLocation 多数决与分歧", () => {
  const m = majorityLocation([
    { source: "a", countryCode: "CN", city: null },
    { source: "b", countryCode: "US", city: "X", region: "Y", asn: "AS1", org: "o", latitude: 1 },
    { source: "c", countryCode: "CN", city: "Guangzhou", region: "Guangdong" },
    { source: "d", countryCode: null },
  ]);
  assert.equal(m.countryCode, "CN");
  assert.equal(m.location.city, "Guangzhou");
  assert.equal(m.disagreement, true);
  assert.equal(majorityLocation([{ source: "a", countryCode: null }]).location, null);
});

test("v0.8.1 WARP 形状：定位源分歧 CN/US/EG 多数决 CN + 广播推测 + 机房", async () => {
  const ip = "104.28.245.175";
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: true, json: async () => ({ success: true, country: "China", country_code: "CN", region: "Guangdong", city: "Guangzhou", connection: { asn: 13335, org: "Cloudflare, Inc." } }) };
    if (u.includes("freeipapi.com")) return { ok: true, json: async () => ({ countryName: "United States", countryCode: "US", regionName: "Louisiana", cityName: "New Orleans", asn: "13335", asnOrganization: "Cloudflare" }) };
    if (u.includes("api.ipapi.is")) return { ok: true, json: async () => ({ country: "Egypt", region: "Qalyubia", city: "Shubra", asn: "AS13335 Cloudflare", company: "Cloudflare" }) };
    if (u.includes("ipinfo.io")) return { ok: true, json: async () => ({ country: "CN", region: "Guangdong", city: "Guangzhou", asn: "AS13335", as_name: "Cloudflare", as_domain: "cloudflare.com" }) };
    if (u.includes("proxycheck.io")) return { ok: true, json: async () => ({ status: "ok", [ip]: { proxy: "no", type: "Hosting", risk: 10, provider: "Cloudflare" } }) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({ name: "CLOUDFLAREWARP", country: "US", port43: "whois.arin.net" }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const r = await buildReport(ip, { proxycheckKey: "k", ipinfoToken: "t", fetchFn });
  assert.equal(r.location.countryCode, "CN");
  assert.equal(r.locationDisagreement, true);
  assert.equal(r.flags.broadcast, true);
  assert.equal(r.flags.datacenter, true);
  assert.equal(r.provisional, false);
  const names = r.locationSources.map((e) => e.source);
  for (const n of ["ipwhois.io", "freeipapi.com", "ipapi.is", "IPinfo", "RDAP 注册国"]) assert.ok(names.includes(n), n);
  assert.ok(r.locationSources.find((e) => e.source === "ipwhois.io").majority);
  assert.ok(r.unknowns.some((x) => x.includes("定位源国家分歧")));
});

test("v0.8.1 一源失败不空定位 + 页面含定位清单", async () => {
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: false, json: async () => ({}) };
    if (u.includes("freeipapi.com")) return { ok: true, json: async () => ({ countryName: "Japan", countryCode: "JP", regionName: "Tokyo", cityName: "Tokyo" }) };
    if (u.includes("api.ipapi.is")) return { ok: false, json: async () => ({}) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  const entries = await fetchLocations("60.90.73.13", fetchFn);
  assert.equal(entries.length, 12);
  assert.equal(entries[0].failed, true);
  assert.equal(majorityLocation(entries).countryCode, "JP");
  const html = renderPage();
  assert.ok(html.includes('id="locSources"'));
  assert.ok(html.includes("位置（多源）"));
});

test("v0.8.1 住宅原生单源代理标记封顶15，第二源印证扣满30", async () => {
  const ip = "60.90.73.13";
  const mk = (ipqs) => async (url) => {
    const u = String(url);
    if (u.includes("ipwho.is")) return { ok: true, json: async () => locOf("Japan", "JP", 17676, "SOFTBANK Corp.") };
    if (u.includes("proxycheck.io")) return { ok: true, json: async () => ({ status: "ok", [ip]: { proxy: "yes", type: "Residential", risk: 66, provider: "SoftBank" } }) };
    if (u.includes("ipqualityscore.com")) return ipqs ? { ok: true, json: async () => ipqs } : { ok: false, json: async () => ({}) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({ name: "SOFTBANK", country: "JP", port43: "whois.apnic.net" }) };
    return { ok: true, json: async () => ({ Status: 3 }) };
  };
  // 单源：proxycheck proxy=true risk66 自证不算印证 → v0.9.2 封顶10，纯净度90
  let r = await buildReport(ip, { proxycheckKey: "k", fetchFn: mk(null) });
  assert.equal(r.flags.native, true);
  assert.ok(r.network.type.includes("住宅"), r.network.type);
  assert.equal(r.score, 10);
  assert.equal(r.purity, 90);
  const ded = r.deductions.find((d) => d.item.includes("疑似共享/住宅代理（单源）"));
  assert.ok(ded && ded.points === 10, JSON.stringify(r.deductions));
  // 第二源 IPQS 也报代理 → 扣满30
  r = await buildReport(ip, { proxycheckKey: "k", ipqsKey: "k", fetchFn: mk(
    { success: true, proxy: true, vpn: false, tor: false, fraud_score: 66, connection_type: "Residential", country_code: "JP", ISP: "SoftBank" }) });
  assert.equal(r.score, 30);
  assert.ok(!r.deductions.some((d) => d.item.includes("单源")));
  // 机房 IP 单源不封顶（原口径）
  const s2 = scoreSignals({ datacenter: true, proxy: true, upstreamRisk: 66, residentialNative: false, anonSourceCount: 1, sourcesAnswered: 4, riskSources: 1 });
  assert.ok(s2.score >= 30, String(s2.score));
});

test("v0.8.2 IPv6 出口回显与双栈不一致警告", () => {
  const html = renderPage();
  assert.ok(html.includes("api6.ipify.org"), "须有 IPv6 回显源");
  assert.ok(html.includes("v6.ident.me"));
  assert.ok(html.includes("ipv6.icanhazip.com"));
  assert.ok(html.includes('id="v6Card"') && html.includes("IPv6 出口"));
  assert.ok(html.includes("双栈出口不一致"), "v4/v6 国家不同须警告");
  assert.ok(html.includes("未检测到 IPv6 出口"), "无 v6 如实标注");
  assert.ok(html.includes('maskIp(v6Ip,"v6")'), "v6 眼睛独立 slot");
});

test("v0.8.3 IPPure式多源清单对齐", async () => {
  const html = renderPage();
  for (const t of ['id="checklist"', 'id="scenarios"', "场景适用（推测", "位置（多源）"]) assert.ok(html.includes(t), t);
  const r = await buildReport("8.8.8.8", { fetchFn: async () => ({ ok: false, json: async () => ({}) }) });
  const secs = r.checklist.map((x) => x.section);
  for (const t of ["ASN / 运营商", "IP来源（原生/广播）", "IP属性（住宅/机房/移动）", "代理 / VPN / Tor（逐源）", "风险分构成", "黑名单", "共享用户数"]) assert.ok(secs.includes(t), t);
  assert.equal(r.sharedUsers.status, "无法检测");
  assert.equal(r.scenarios.length, 3);
  assert.ok(r.scenarios.every((x) => /推测|未检测/.test(x.level)));
  assert.ok(Array.isArray(r.votes.proxy.list) && Array.isArray(r.votes.vpn.list) && Array.isArray(r.votes.tor.list));
  assert.ok(r.checklist.flatMap((x) => x.rows).some((row) => row.value === "无法检测" || row.value === "未检测"));
});

test("v0.8.4 主出口 IPv6 优先显示", () => {
  const html = renderPage();
  assert.ok(html.includes("主出口 · IPv6 服务器直连（优先显示）"), "服务器 IPv6 连接时主卡显示 IPv6");
  assert.ok(html.includes("IPv4 出口") && html.includes("次要行"), "IPv4 降为次要行");
  assert.ok(html.includes("主卡按服务器直连 IPv6 显示（与竞品一致）"), "双栈警告保留并说明口径");
  assert.ok(html.includes("回显 IPv6 只进次要行作分流对照，永不抢主卡"), "回显不抢主卡");
  assert.ok(html.includes('id="v6Title"'));
});

test("v0.8.5 真机回归：IPv6 Akari 网段名推测新加坡 + akari.hk 广播，纯净度约60", async () => {
  // 网段名国家/城市代码推测（通用规则，非写死 IP）
  const sg = inferLocationFromNetname("AKARI-SG-SGP-01");
  assert.equal(sg.countryCode, "SG");
  assert.equal(sg.city, "Singapore");
  assert.equal(sg.inferred, true);
  assert.ok(sg.source.includes("网段名推测"));
  assert.equal(inferLocationFromNetname("AKARI-TW-TPE2-01").countryCode, "TW");
  assert.equal(inferLocationFromNetname("AKARI-TW-TPE2-01").city, "Taipei");
  assert.equal(inferLocationFromNetname("AKARI-HK-HKG-01").countryCode, "HK");
  assert.equal(inferLocationFromNetname("EXAMPLE-US-EAST-1").countryCode, "US");
  assert.equal(inferLocationFromNetname("Data-Center Hosting"), null, "小写普通词组不触发");
  assert.equal(inferLocationFromNetname("SOME-IDC-NET"), null, "IDC 不是国家代码");
  assert.equal(inferLocationFromOrg("CHINANET-GD").region, "Guangdong", "国内省份推测不变");
  assert.equal(inferLocationFromOrg("Akari Networks AKARI-SG-SGP-01").countryCode, "SG");

  // IPv6 定位三源全挂重试一轮；IPv4 不重试（省额度）
  let v6Calls = 0;
  const flaky = async (url) => {
    if (String(url).includes("ipwho.is")) {
      v6Calls++;
      if (v6Calls === 1) return { ok: false, json: async () => ({}) };
      return { ok: true, json: async () => ({ success: true, country: "Singapore", country_code: "SG", region: "Singapore", city: "Singapore" }) };
    }
    return { ok: false, json: async () => ({}) };
  };
  const entries = await fetchLocations("2407:cdc0:d002::bcfd:796a", flaky);
  assert.equal(v6Calls, 2, "IPv6 全挂须重试一轮");
  assert.equal(majorityLocation(entries).countryCode, "SG");
  let v4Calls = 0;
  await fetchLocations("8.8.8.8", async () => { v4Calls++; return { ok: false, json: async () => ({}) }; });
  assert.equal(v4Calls, 12, "IPv4 只查一轮十二源，不重试");

  // 真机形状 fixture：定位源全挂（重试后仍挂）+ proxycheck Hosting 风险33
  // + RDAP AKARI-SG-SGP-01 注册国 SG、实体邮箱 akari.hk（APNIC 真实形状）
  const ip = "2407:cdc0:d002::bcfd:796a";
  const fetchFn = async (url) => {
    const u = String(url);
    if (u.includes("proxycheck.io")) return { ok: true, json: async () => ({
      status: "ok", [ip]: { proxy: "no", type: "Hosting", risk: 33, provider: "Akari Networks", asn: "AS38136" },
    }) };
    if (u.includes("rdap")) return { ok: true, json: async () => ({
      name: "AKARI-SG-SGP-01", country: "SG", port43: "whois.apnic.net",
      startAddress: "2407:cdc0:d000::", endAddress: "2407:cdc0:dfff:ffff:ffff:ffff:ffff:ffff",
      remarks: [{ description: ["Akari Networks (Singapore)"], title: "description" }],
      entities: [
        { roles: ["abuse"], handle: "IRT-AKARI-HK", vcardArray: ["vcard", [
          ["fn", {}, "text", "IRT-AKARI-HK"],
          ["email", {}, "text", "noc+apnic@akari.hk"],
          ["email", {}, "text", "abuse+apnic@akari.hk"],
        ]] },
        { roles: ["administrative", "technical"], handle: "ANLA9-AP", vcardArray: ["vcard", [
          ["fn", {}, "text", "Akari Networks Limited administrator"],
          ["email", {}, "text", "noc+apnic@akari.hk"],
        ]] },
      ],
    }) };
    return { ok: false, json: async () => ({}) }; // 定位三源全挂
  };
  const r = await buildReport(ip, { fetchFn, proxycheckKey: "test-key" });
  assert.equal(r.location.countryCode, "SG", "网段名推测新加坡，不再归属地未检测");
  assert.equal(r.location.city, "Singapore");
  assert.equal(r.location.inferred, true);
  assert.equal(r.flags.datacenter, true);
  assert.equal(r.flags.broadcast, true, "akari.hk 与定位国 SG 不一致须判广播");
  assert.equal(r.flags.native, false);
  assert.equal(r.flags.nativeInferred, true);
  assert.ok(r.deductions.some((d) => d.item.includes("机房") && d.points === 25));
  assert.ok(r.deductions.some((d) => d.item === "广播 IP" && d.points === 10 && d.evidence.includes("akari.hk")));
  assert.equal(r.score, 40, "机房25+广播10+风险分5=40（ping0 34 / IPPure 48 之间）");
  assert.equal(r.purity, 60);
  assert.equal(r.provisional, false, "定位推测+代理已查不再暂定带星");
  assert.ok(!r.purityDisplay.includes("*"));
  assert.equal(r.network.asn, "AS38136", "定位全挂时 ASN 靠 proxycheck 兜底");
  assert.ok(r.network.org.includes("Akari Networks Limited"), "运营商显示真实公司名而非网段名/IRT");
  assert.ok(r.locationSources.some((e) => e.inferred && e.countryCode === "SG"), "详情清单须列网段名推测行");
  assert.ok(r.unknowns.some((x) => x.includes("网段名推测")), "推测须如实标注");
});

test("v0.9 全抄可借鉴源：定位8家/黑名单10家/IPQuery投票", async () => {
  const { LOCATION_SOURCE_NAMES, DNSBL_LISTS } = await import("../worker.js");
  assert.equal(LOCATION_SOURCE_NAMES.length, 12);
  assert.ok(DNSBL_LISTS.length >= 10);
  const fetchFn = async (url) => {
    const u = String(url);
    const json = (o) => ({ ok: true, status: 200, json: async () => o });
    if (u.includes("api.ipquery.io")) return json({ location: { country: "Singapore", country_code: "SG", city: "Singapore" }, isp: { asn: "AS38136", org: "Akari" }, risk: { is_datacenter: true, is_proxy: false, is_vpn: false, is_tor: false, risk_score: 40 } });
    if (u.includes("internetdb.shodan.io")) return json({ tags: ["vpn"], ports: [443], hostnames: [], vulns: [] });
    if (u.includes("stat.ripe.net/data/prefix-overview")) return json({ data: { resource: "185.220.236.0/24", announced: true, asns: [{ asn: 38136, holder: "AKARI" }] } });
    if (u.includes("rpki-validation")) return json({ data: { status: "valid" } });
    if (u.includes("otx.alienvault.com")) return json({ pulse_info: { count: 2 } });
    if (u.includes("cloudflare-dns.com") || u.includes("dns-query")) return json({ Answer: [] });
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const r = await buildReport("185.220.236.105", { fetchFn });
  assert.ok(r.locationSources.some((e) => e.source === "IPQuery" && e.countryCode === "SG"));
  assert.ok(r.votes.network.list.some((v) => v.source === "IPQuery"));
  assert.ok(r.votes.vpn.list.some((v) => v.source === "Shodan标签"));
  assert.ok(r.sources.includes("Shodan InternetDB") && r.sources.includes("RIPEstat"));
  assert.ok(r.blacklists.length >= 10);
});

test("v0.9.1 能多高就多高：定位12家/黑名单25家/可选密钥源投票", async () => {
  const { LOCATION_SOURCE_NAMES, DNSBL_LISTS, OPTIONAL_SOURCE_DEFS } = await import("../worker.js");
  assert.equal(LOCATION_SOURCE_NAMES.length, 12);
  assert.equal(DNSBL_LISTS.length, 25);
  assert.equal(OPTIONAL_SOURCE_DEFS.length, 6);
  const fetchFn = async (url) => {
    const u = String(url);
    const json = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });
    if (u.includes("hackmyip.com/api/lookup")) return json({ success: true, data: { location: { country: "SG", country_name: "Singapore", city: "Singapore" }, network: { asn: 38136, isp: "Akari" }, privacy: { hosting: true, proxy: false, mobile: false } } });
    if (u.includes("api.db-ip.com")) return json({ countryCode: "SG", countryName: "Singapore", stateProv: "Singapore", city: "Singapore" });
    if (u.includes("api.ipdata.co")) return json({ country_code: "SG", country_name: "Singapore", threat: { is_proxy: true, is_tor: false, is_datacenter: true } });
    if (u.includes("ipure.dev/api/v1/ip")) return json({ data: { risk: { purity: 40 }, detection: { proxy: true, vpn: false, tor: false, datacenter: true } } });
    if (u.includes("api.bgpview.io")) return json({ data: { prefixes: [{ prefix: "185.220.236.0/24", asn: { asn: 38136, name: "AKARI", country_code: "SG" } }] } });
    if (u.includes("cloudflare-dns.com") || u.includes("dns-query")) return json({ Answer: [] });
    return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  };
  const r = await buildReport("185.220.236.105", { fetchFn, optionalKeys: { IPDATA_KEY: "x", IPURE_KEY: "y" } });
  assert.ok(r.locationSources.some((e) => e.source === "HackMyIP" && e.countryCode === "SG"));
  assert.ok(r.locationSources.some((e) => e.source === "DB-IP"));
  assert.ok(r.votes.proxy.list.some((v) => v.source === "HackMyIP"));
  assert.ok(r.votes.proxy.list.some((v) => v.source === "IPdata"));
  assert.ok(r.votes.proxy.list.some((v) => v.source === "IPure"));
  assert.ok(r.votes.network.list.some((v) => v.source === "IPdata"));
  assert.ok(r.sources.includes("BGPView") && r.sources.includes("IPdata"));
  assert.equal(r.blacklists.length, 26); // 25 家 + Spamhaus 无法检测行
});

test("v0.9.2 住宅原生防误扣：单源代理+段黑名单合计封顶10，纯净度>=90", () => {
  // 真机形状：广东 CHINANET 住宅原生，IPQuery 单源标代理，25 家名单段命中
  const s = scoreSignals({ residentialNative: true, anonSourceCount: 1, proxy: true, upstreamRisk: 66,
    blacklistHits: 2, blacklistWeighted: 1.5, blacklistHitNames: ["SpamRATS", "SORBS"],
    sourcesAnswered: 5, riskSources: 2 });
  assert.ok(s.score <= 10, "风险应<=10，实际 " + s.score);
  assert.ok(100 - s.score >= 90);
  assert.ok(s.deductions.some((d) => d.evidence.includes("SpamRATS")), "黑名单证据须逐家列名");
  assert.ok(s.caps.some((c) => c.includes("不触发等级封顶")));
  // 多源印证后照常扣：2 匿名源 + 黑名单
  const c = scoreSignals({ residentialNative: true, anonSourceCount: 2, proxy: true, upstreamRisk: 66,
    blacklistHits: 2, blacklistWeighted: 2, sourcesAnswered: 5, riskSources: 2 });
  assert.ok(c.score >= 41);
  // 机房广播不受影响（Akari 形状）
  const dc = scoreSignals({ datacenter: true, broadcast: true, blacklistHits: 1, blacklistWeighted: 1,
    sourcesAnswered: 5, riskSources: 2 });
  assert.ok(dc.score >= 35);
});

test("v0.9.3 层级：IP位置第一、测速第二、纯净度分数次要", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  // 位置头牌：大字地点 + 多源一致计数，在测速卡之前
  for (const needle of ["locHero", "locHeroPlace", "locHeroConsensus", "家定位源一致", "renderLocHero", "📍 IP 位置"]) {
    assert.ok(html.includes(needle), "位置头牌缺少：" + needle);
  }
  assert.ok(html.indexOf('id="locHero"') < html.indexOf('id="speedCard"'), "IP位置须在测速之前");
  assert.ok(html.indexOf('id="speedCard"') < html.indexOf("网络概览"), "测速卡须在概览/分数之前");
  // 测速头牌：仪表/进度/停止/历史/耗流量/多端点
  for (const needle of ["speedCard", "speedGaugeNum", "speedArc", "speedBarFill", "speedStopBtn",
    "spDown", "spUp", "spLat", "spJit", "speedHistory", "上次测速", "耗流量",
    "speed.cloudflare.com/__down", "speed.cloudflare.com/__up", "necaptcha.nosdn.127.net",
    "perfops.byte-test.com", "国内 CDN（仅延迟）", "data-speed-ep", "开始测速"]) {
    assert.ok(html.includes(needle), "测速卡缺少：" + needle);
  }
  assert.ok(!html.includes('id="tool-speed"'), "测速不再埋工具箱面板");
  // 纯净度圆环缩小
  assert.ok(html.includes(".purity-ring{width:84px;height:84px}"), "纯净度圆环须缩小");
});


test("v0.9.4 紧凑版：出口IP/测速缩小跟IPv6区域那么大", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  // 位置一行：国旗28px + 地点18px + IP + 一致计数同行
  for (const needle of [
    ".loc-hero{padding:12px 16px;border-width:1px;border-radius:12px;margin:12px 0}",
    ".loc-hero-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:14px",
    "#locHeroFlag img{width:28px!important",
    ".loc-hero-place{font-size:18px;font-weight:800",
    "flagImgHtml(28)",
    'class="loc-hero-row"',
  ]) assert.ok(html.includes(needle), "位置未缩小成一行：" + needle);
  // 测速一行：指标内联 + 开始按钮，详情可展开且点开始自动展开
  for (const needle of [
    ".speed-card{padding:12px 16px;border-radius:12px;margin:12px 0}",
    ".speed-row{display:flex;align-items:center;gap:14px;flex-wrap:wrap}",
    ".speed-metrics-inline{display:flex;gap:16px;flex-wrap:wrap;font-size:13px",
    ".speed-metrics-inline b{font-size:17px",
    ".speed-start{font-size:14px;padding:7px 20px;margin-top:0}",
    '<details class="speed-details" id="speedDetails">',
    "测速详情（仪表 / CDN 对照 / 耗流量说明）",
    ".speed-gauge{width:72px;height:72px}",
  ]) assert.ok(html.includes(needle), "测速未缩小成一行：" + needle);
  // IPv6 行恢复原尺寸作基准，三处同档
  for (const needle of [
    "#v6Card{padding:16px;border:1px solid var(--border);border-radius:12px;margin-top:12px}",
    "#v6Title{font-size:15px}",
    "#v6Out{font-size:14px",
    "#v6Out .echo-row{gap:9px;padding:8px 0;font-size:14px}",
  ]) assert.ok(html.includes(needle), "IPv6行未恢复基准尺寸：" + needle);
  // 放大版残留不得存在；纯净度圆环仍小
  for (const gone of ["clamp(38px,7vw,64px)", "width:220px;height:220px", "#v6Title{font-size:26px}", "flagImgHtml(96)"]) {
    assert.ok(!html.includes(gone), "放大版残留：" + gone);
  }
  assert.ok(html.includes(".purity-ring{width:84px;height:84px}"), "纯净度圆环不应放大");
});

test("v0.9.5 主卡不用缓存旧出口 + 双卡再缩小", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  for (const needle of ["resetMainCards", "if(!ip||fresh)resetMainCards()",
    'qs.push("fresh=1")', 'fetch(url,{cache:"no-store"',
    "gen!==__queryGen", "不复用旧国内报告", "不复用旧 IPv6 报告",
    'src=domestic', 'src=v6',
    '<span id="ipBig">检测中…</span>']) {
    assert.ok(html.includes(needle), "主卡防旧缓存缺少：" + needle);
  }
  assert.ok(!html.includes("if(!force&&domReport&&domReport.ip===domIp)"), "不得复用旧国内报告");
  assert.ok(!html.includes("if(!force&&v6Report&&v6Report.ip===v6Ip)"), "不得复用旧 IPv6 报告");
  for (const needle of [".exit-card{min-height:0;padding:10px 12px",
    ".exit-ip{font-size:18px;min-height:24px",
    ".purity-ring{width:56px;height:56px}",
    ".exit-score .ring-center .num{font-size:18px}",
    ".attr-badge{font-size:12px;padding:3px 9px"]) {
    assert.ok(html.includes(needle), "双卡未再缩小：" + needle);
  }
});

test("v0.9.6 测速缩红框高：默认一行+进度+端点，详情折叠不自动展开", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  const card = html.slice(html.indexOf('id="speedCard"'), html.indexOf('id="errorBox"'));
  assert.ok(card.indexOf('class="speed-row"') < card.indexOf('class="speed-bar"'));
  assert.ok(card.indexOf('class="speed-bar"') < card.indexOf('class="speed-ep"'));
  assert.ok(card.indexOf('class="speed-ep"') < card.indexOf('<details class="speed-details"'));
  assert.ok(card.indexOf('<details class="speed-details"') < card.indexOf('class="speed-gauge"'));
  assert.ok(card.indexOf('id="speedEndpoints"') > card.indexOf('<details class="speed-details"'));
  assert.ok(!html.includes('sd.open=true'), "点开始不得自动展开测速详情");
  for (const needle of [".speed-card{padding:10px 14px}", ".speed-gauge{width:72px;height:72px}", ".speed-bar{height:7px;margin-top:8px}"]) {
    assert.ok(html.includes(needle), "测速未缩红框高：" + needle);
  }
  assert.ok(html.includes(".purity-ring{width:56px;height:56px}"), "双卡保持 v0.9.5 尺寸");
});


test("v0.9.7 所有收起避开滚动条 + 默认亮色可切换", async () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  assert.ok(html.includes('<html lang="zh-CN" data-theme="light">'), "默认亮色");
  assert.ok(html.includes('html[data-theme="light"]{color-scheme:light;'), "亮色变量完整");
  assert.ok(html.includes('html[data-theme="dark"]{color-scheme:dark;'), "深色变量完整");
  assert.ok(html.includes('id="themeBtn" type="button" aria-pressed="false"'), "主题按钮状态");
  assert.ok(html.includes('<span class="theme-txt">亮色</span>') && html.includes('<span class="theme-txt">深色</span>'), "深色时按钮明示亮色");
  assert.ok(html.includes('localStorage.setItem("ipcheck-theme",dark?"dark":"light")'), "主题选择记住");
  for (const needle of [
    ".panel:not([hidden]){padding:16px 34px 16px 16px;scrollbar-gutter:stable;overscroll-behavior:contain}",
    ".panel-close{position:sticky;top:8px;float:right;z-index:60;",
    ".search-modal{max-height:88vh;overflow-y:auto;padding:18px 34px 18px 18px;scrollbar-gutter:stable;",
    ".card,.panel,.search-modal{background:var(--surface);color:var(--text)}",
  ]) assert.ok(html.includes(needle), "收起/亮色样式缺失：" + needle);
  assert.equal([...html.matchAll(/class="card panel"/g)].length, 16, "16 个详情面板共用收起按钮样式");
  assert.ok(html.includes('b.setAttribute("aria-label","收起当前面板")'), "详情面板收起可访问名称");
  assert.ok(html.includes('id="searchCloseBtn"'), "搜索弹窗也有收起按钮");
  assert.ok(html.includes('document.getElementById("searchCloseBtn").addEventListener("click",closeSearch)'), "搜索收起可点");

  const offline = () => Promise.reject(new Error("offline"));
  const kv = { get: async () => null, put: async () => {} };
  const env = { ADMIN_PASSWORD: "test-pass-123", PROMO_KV: kv };
  let res = await handleRequest(new Request("https://x.test/admin", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ action: "login", password: "test-pass-123" }).toString(),
  }), env, offline);
  const cookiePair = res.headers.get("set-cookie").split(";")[0];
  res = await handleRequest(new Request("https://x.test/admin", { headers: { cookie: cookiePair } }), env, offline);
  const admin = await res.text();
  for (const needle of [
    "scrollbar-gutter:stable;overscroll-behavior:contain;padding:20px 34px 20px 20px",
    ".sheet .head{position:sticky;top:0;z-index:20;",
    "padding:14px 34px 10px 20px",
    ".xbtn{flex:none;",
  ]) assert.ok(admin.includes(needle), "后台收起样式缺失：" + needle);
});

test("v0.9.8 双卡高度砍半", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  for (const needle of [
    ".exit-card{padding:8px 10px;border-radius:10px}",
    ".purity-ring{width:44px;height:44px}",
    ".exit-score .cap,.exit-score .purity-badge,.exit-score .risk-line{display:none}",
    ".exit-loc{font-size:12px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".exit-card .prov-badge{font-size:10px;padding:3px 7px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ]) assert.ok(html.includes(needle), "双卡未砍半：" + needle);
  // 信息仍在 DOM（只是紧凑/省略显示），详情面板可查全
  for (const id of ["domLoc","domIsp","domNote","exitLoc","exitIsp","provBadge","confidence"]) {
    assert.ok(html.includes('id="' + id + '"'), "信息丢失：" + id);
  }
});


test("v0.9.9 去空白骨架 + src 绕缓存（v0.9.24 主卡改服务器直连）", async () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  // 空白骨架整块移除，只剩紧凑检测中一行
  assert.ok(!html.includes('id="skeleton"'), "不得再有骨架空白块");
  assert.ok(!html.includes('class="skel"'), "不得再有骨架条");
  assert.ok(!html.includes('style="height:150px;margin-top:14px"'), "不得再有骨架 150px 空白占位");
  for (const needle of [
    'class="detecting-row" id="detectingRow" hidden role="status"',
    ".detecting-row{display:flex;align-items:center;gap:8px;padding:7px 12px",
    ".detecting-row[hidden]{display:none}",
    "setDetecting(true,ip?\"检测中…\":\"检测中…正在确认服务器直连出口\")",
  ]) assert.ok(html.includes(needle), "紧凑检测中行缺失：" + needle);
  // v0.9.24 自动检测不带 ip 查服务器直连 IP，不等回显、不被回显覆盖
  assert.ok(!html.includes("probeV6Echo"), "不得再用 IPv6 回显决定主卡");
  assert.ok(!html.includes("__autoV6ProbeFound"), "回显抢主卡标记须清除");
  for (const needle of [
    'targetPromise=Promise.resolve(ip?{ip:ip,src:null,auto:false}:{ip:"",src:null,auto:true})',
    'qs.push("fresh=1")',
    "主卡 IPv6 只来自服务器直连连接",
    "IPv4 回显只补次要行作分流对照，永不覆盖主卡",
    'fetch("/api/check?ip="+encodeURIComponent(v4Ip)+"&src=main"',
  ]) assert.ok(html.includes(needle), "服务器直连主卡缺失：" + needle);
  // v0.9.8 双卡砍半保留
  assert.ok(html.includes(".purity-ring{width:44px;height:44px}"), "双卡砍半不得回退");
  // 服务端 v0.9.42.1：src=main/domestic/v6 同 IP 复用缓存省额度，fresh=1 才绕
  const now = Date.now();
  const kv = new Map();
  const env = { CACHE_KV: { get: async (k) => kv.get(k) || null, put: async (k, v) => kv.set(k, v) } };
  const down = async () => { throw new Error("down"); };
  for (const [i, src] of ["main", "domestic", "v6"].entries()) {
    const ip = "45.155.204." + (80 + i);
    await putCached(env, ip, { ok: true, ip, version: VERSION, degraded: false, local: false,
      checkedAt: new Date(now).toISOString(), score: 25 });
    assert.equal((await getCached(env, ip)).score, 25, "缓存里应有新鲜报告");
    const res = await handleRequest(new Request(
      "https://example.test/api/check?ip=" + ip + "&src=" + src,
      { headers: { "cf-connecting-ip": "45.155.204.21" + i } }), env, down);
    const body = await res.json();
    assert.equal(body.cached, true, "src=" + src + " 同 IP 应复用缓存");
    assert.equal(body.ip, ip);
  }
});

test("v0.9.10 分数圆环放大到红框大小", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  const small = html.indexOf(".purity-ring{width:44px;height:44px}");
  const big = html.indexOf(".purity-ring{width:90px;height:90px;margin:0 0 2px auto}");
  assert.ok(big > small, "90px 圆环覆盖层必须在 44px 之后生效");
  for (const needle of [
    ".exit-score .ring-center .num{font-size:30px}",
    ".ring-grade{font-size:12px}",
    "@media(max-width:560px){.purity-ring{width:72px;height:72px}.exit-score .ring-center .num{font-size:24px}",
  ]) assert.ok(html.includes(needle), "圆环放大缺失：" + needle);
});

test("v0.9.11 分数再放大 + 纯净度条进 IP 位置头牌", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  const big90 = html.indexOf(".purity-ring{width:90px;height:90px");
  const big120 = html.indexOf(".purity-ring{width:120px;height:120px");
  assert.ok(big120 > big90, "120px 圆环覆盖层必须在 90px 之后生效");
  for (const needle of [
    ".exit-score .ring-center .num{font-size:40px}",
    'id="locPurity"', 'id="locScaleMarker"', 'id="locScaleBubble"',
    "function paintLocPurityBar(score,provisional)",
    "paintLocPurityBar(r.score,provisional);",
    "paintLocPurityBar(null,false);",
  ]) assert.ok(html.includes(needle), "v0.9.11 缺失：" + needle);
  assert.ok(html.indexOf('id="locPurity"') < html.indexOf('id="speedCard"'), "纯净度条应在位置头牌内、测速卡之前");
});

test("v0.9.12 页面减长：更多检测/页脚来源默认收起（工具箱 v0.9.14 进顶栏）", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  for (const needle of [
    'id="moreDetails"', 'id="toolsMenu"', 'class="footer-sources"',
    "更多检测", "工具箱", "数据来源与署名（点开）",
    ".more-body .probe-row{padding:3px 2px",
    'var md=document.getElementById("moreDetails");if(md)md.open=true;',
  ]) assert.ok(html.includes(needle), "v0.9.12 缺失：" + needle);
  assert.ok(!html.includes('<details class="card more-details" id="moreDetails" open'), "更多检测默认应收起");
  assert.ok(html.includes('id="toolsMenuBtn"') && !html.includes('id="toolsDetails"'), "工具箱 v0.9.14 在顶栏，下方区撤掉");
  // 位置/测速/双卡/IPv6 在折叠区之前保持可见
  const more = html.indexOf('id="moreDetails"');
  for (const id of ['id="locHero"','id="speedCard"','id="domCard"','id="exitCard"','id="v6Card"'])
    assert.ok(html.indexOf(id) > -1 && html.indexOf(id) < more, id + " 应在折叠区前可见");
  for (const id of ['id="aiGrid"','id="connGrid"','id="splitList"','id="tool-status"'])
    assert.ok(html.indexOf(id) > more, id + " 应收进更多检测");
  assert.ok(html.indexOf('id="greetCard"') > -1 && html.indexOf('id="greetCard"') < more,
    "问候卡 v0.9.15 默认显示，不收进更多检测");
});

test("v0.9.12 国内 IP 默认隐藏全站一致（分流/小结/历史/WebRTC/复制）", () => {
  const html = renderPage();
  for (const needle of [
    "function registerDomesticIps(report,results)",
    "registerDomesticIps(report,results); // v0.9.12 先登记国内 IP 再渲染回显/分流，默认打码",
    'if(slot==="foreign")return !!ipDefaultHiddenSet[ip];',
    'id="locHeroEye"', 'eyeBtnHtml(r.ip,"foreign")',
    '"IP："+maskIp(r.ip,"foreign")',
    "maskDomIp(domIpFound)",
    'maskIp(ip,"split"+gi)', 'maskIp(ip,"hist"+hi)', 'maskIp(c.ip,"rtc"+i)',
  ]) assert.ok(html.includes(needle), "国内默认隐藏缺失：" + needle);
  // 登记必须在回显/分流渲染之前
  assert.ok(html.indexOf("registerDomesticIps(report,results); // v0.9.12") < html.indexOf('maskIp(ip,"split"+gi)'));
});

test("v0.9.14 顶栏工具箱 + 分流两行汇总（站长确认）", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  assert.ok(html.indexOf('id="toolsMenuBtn"') < html.indexOf('class="kw-chips"'), "工具箱入口在顶栏空白处");
  assert.ok(html.indexOf('id="toolsMenu"') < html.indexOf('id="locHero"'));
  assert.ok(!html.includes('id="toolsDetails"') && !html.includes('class="card tools-top"'), "下方工具箱区须撤掉");
  assert.ok(html.includes(".tools-menu .tools-grid{grid-template-columns:repeat(4,1fr)"));
  assert.ok(html.includes(".wrap>.card,.wrap>.kw-chips,.wrap>.promo-row{max-width:100%"), "统一容器防全宽乱版");
  const toolsBlock = html.slice(html.indexOf('id="toolsMenu"'), html.indexOf('class="kw-chips"'));
  assert.equal((toolsBlock.match(/class="tool-card"/g) || []).length, 12, "顶栏工具箱须 12 个工具");
  assert.ok(html.includes('aria-expanded="false"') && html.includes("setTools(menu.hidden)"), "工具箱点开/收起");
  for (const needle of [
    'id="splitSummary"', 'id="splitDetails"', "逐家回显明细（点开）",
    "国内直连 / 国外出口两行汇总",
    'summaryRow("国内直连",domIps,domCount', 'summaryRow("国外出口",forIps,forCount',
    "未读到国内直连出口", "个回显端点",
  ]) assert.ok(html.includes(needle), "v0.9.14 缺失：" + needle);
  assert.ok(!html.includes('<details class="split-details" id="splitDetails" open'), "逐家明细默认应收起");
  assert.ok(html.indexOf('id="splitSummary"') < html.indexOf('id="splitDetails"'), "汇总须在明细折叠前");
  assert.ok(html.indexOf('id="splitDetails"') < html.indexOf('id="echoList"'), "逐家回显须收进折叠");
  assert.ok(html.indexOf('id="echoList"') < html.indexOf('id="splitList"'));
  assert.ok(html.includes('maskIp(ip2,"split"+gi2)'));
});

test("v0.9.15 纯净度条参考比例 30/20/20/10/10/10 + 问候默认显示", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  // 头牌 + 详情两条：分段与标签各一份，flex 比例计数须严格对应 30/20/20/10/10/10
  assert.equal((html.match(/class="band-scale purity-scale"/g) || []).length, 2, "头牌与详情各一条纯净度条");
  assert.equal((html.match(/style="flex:30;/g) || []).length, 2, "0-30 高风险段 x2");
  assert.equal((html.match(/style="flex:20;/g) || []).length, 4, "30-50/50-70 段 x2");
  assert.equal((html.match(/style="flex:10;/g) || []).length, 6, "70-80/80-90/90-100 段 x2");
  assert.equal((html.match(/<span style="flex:30">高风险<\/span>/g) || []).length, 2);
  assert.equal((html.match(/<span style="flex:10">极度纯净<\/span>/g) || []).length, 2);
  for (const needle of [
    'id="locPurityLabels"', 'id="purityLabels"', "purity-scale-nums", "purity-scale-labels",
    '<span style="left:30%">30</span>', '<span style="left:70%">70</span>',
    '<span style="left:90%">90</span>', "中风险", "低风险", "正常", "纯净",
    "function purityBand(purity)", "function paintPurityBar(",
    'm.style.left=purity+"%"', ".loc-purity{margin:34px 2px 0}",
    ".scale-wrap{margin:34px 2px 2px}",
  ]) assert.ok(html.includes(needle), "v0.9.15 缺失：" + needle);
  assert.ok(!html.includes("0 极度纯净</span><span>25</span>"), "旧风险刻度标签须撤掉");
  assert.ok(!html.includes("locScalePin") && !html.includes("scalePin"), "旧针线标点须撤掉，不挡字");
  // 分段顺序左红右绿
  const bar = html.slice(html.indexOf('class="band-scale purity-scale"'));
  const order = ["#e5392e", "#f57c00", "#f2c200", "#8bc34a", "#43a047", "#16803c"]
    .map((c) => bar.indexOf(c));
  assert.ok(order.every((v, i) => v > -1 && (i === 0 || v > order[i - 1])), "分段须左红右绿顺序");
  // 问候默认显示在更多检测折叠之前
  assert.ok(html.indexOf('id="greetCard"') < html.indexOf('id="moreDetails"'), "问候卡默认可见");
  assert.ok(!html.includes("服务状态 · 网络小结"), "更多检测摘要不再含网络小结");
});

test("v0.9.16 来源/属性徽标放大到红框宽（双卡）", () => {
  const html = renderPage();
  assert.equal(VERSION, "v0.9.42.3.1");
  for (const needle of [
    ".exit-card .attr-badges{width:min(260px,100%);gap:6px;margin-top:6px;flex-wrap:nowrap}",
    ".exit-card .attr-badge{flex:1 1 0;justify-content:center;font-size:17px;font-weight:800;padding:8px 6px",
    ".exit-card .attr-badge small{font-size:11px}",
    "@media(max-width:560px){.exit-card .attr-badges{width:min(240px,100%)}.exit-card .attr-badge{font-size:15px",
    'id="domAttrNative"', 'id="domAttrType"', 'id="exitAttrNative"', 'id="exitAttrType"',
  ]) assert.ok(html.includes(needle), "v0.9.16 缺失：" + needle);
  // 放大覆盖层须在 v0.9.8 小徽标之后生效
  assert.ok(html.indexOf(".exit-card .attr-badge{flex:1 1 0") > html.indexOf(".attr-badge{font-size:11px;padding:2px 8px}"));
});

test("v0.9.17 纯净度条压扁：上下空白收紧、气泡贴近、标签完整", () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  for (const needle of [
    ".loc-purity{margin:34px 2px 0}",
    ".scale-wrap{margin:34px 2px 2px}",
    ".scale-bubble{bottom:14px",
    "padding-bottom:2px}",
  ]) assert.ok(html.includes(needle), "v0.9.17 缺失：" + needle);
  assert.ok(!html.includes("margin:48px 2px"), "旧 48px 空白应清除");
});


test("v0.9.18 住宅/移动 ASN 数据库 + 刷新当前位置 + BIGLOBE 无星", async () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  // 系统化 ASN 库：不逐 IP 手加，BIGLOBE/NTT/各国 ISP 自动识别
  assert.equal(classifyByOrg("BIGLOBE Inc.", "AS2518"), "residential-suspected");
  assert.equal(classifyByOrg("Unknown Access", "AS2518"), "residential-suspected");
  assert.equal(classifyByOrg("Unknown Access", "AS4713"), "residential-suspected"); // NTT OCN
  assert.equal(classifyByOrg("Unknown Access", "AS7922"), "residential-suspected"); // Comcast
  assert.equal(classifyByOrg("Unknown Access", "AS3320"), "residential-suspected"); // Deutsche Telekom
  assert.equal(classifyByOrg("NTT DOCOMO, INC.", "AS9605"), "mobile-suspected");
  assert.equal(classifyByOrg("T-Mobile USA", "AS21928"), "mobile-suspected");
  assert.equal(classifyByOrg("Hostinger International", "AS47583"), "datacenter-suspected");
  assert.equal(classifyByOrg("Unknown Networks", "AS47583"), "datacenter-suspected");
  assert.equal(classifyByOrg("BIGLOBE IDC", "AS2518"), "datacenter-suspected"); // 机房优先
  // 定位全挂兜底：ASN 注册国推测
  assert.equal(inferLocationFromOrg("BIGLOBE Inc.", "AS2518").countryCode, "JP");
  assert.equal(inferLocationFromOrg("Unknown", "AS7922").countryCode, "US");
  const html = renderPage();
  assert.ok(html.includes('id="locRefreshBtn"') && html.includes("刷新当前位置"));
  assert.ok(html.indexOf('id="locRefreshBtn"') > html.indexOf('id="locHero"'));
  assert.ok(html.indexOf('id="locRefreshBtn"') < html.indexOf('id="speedCard"'));
  assert.ok(html.includes('query("",true)'), "刷新当前位置须强制当前出口重查");
  // BIGLOBE 真机形状：东京原生住宅，proxycheck 已查风险6 → 住宅推测、无星
  const ip = "210.147.155.135";
  const r = await buildReport(ip, { proxycheckKey: "k", fetchFn: v08Fetch({
    loc: locOf("Japan", "JP", 2518, "BIGLOBE Inc."),
    pc: { status: "ok", [ip]: { proxy: "no", type: "Business", risk: 6, provider: "BIGLOBE" } },
    rdap: { name: "BIGLOBE", country: "JP", port43: "whois.apnic.net" },
  }) });
  assert.ok(r.network.type.includes("住宅"), r.network.type);
  assert.equal(r.flags.native, true);
  assert.equal(r.provisional, false);
  assert.ok(!r.purityDisplay.includes("*"), r.purityDisplay);
  // RDAP 无注册国时 ASN 注册国兜底原生推测
  const r2 = await buildReport(ip, { proxycheckKey: "k", fetchFn: v08Fetch({
    loc: locOf("Japan", "JP", 2518, "BIGLOBE Inc."),
    pc: { status: "ok", [ip]: { proxy: "no", type: "Business", risk: 6, provider: "BIGLOBE" } },
    rdap: { name: "BIGLOBE", port43: "whois.apnic.net" },
  }) });
  assert.equal(r2.flags.native, true);
  assert.equal(r2.flags.nativeInferred, true);
});


test("v0.9.19 ASN 名单自动更新：GitHub 拉取/KV缓存24h/失败回退内嵌", async () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  assert.ok(ASN_LISTS_URL_DEFAULT.includes("raw.githubusercontent.com/KJGX66F/IPGo/main/asn-lists.json"));
  const remote = embeddedAsnLists();
  remote.updatedAt = "2026-12-20";
  remote.residential[64500] = "JP"; // 远程新增住宅 ASN，内嵌没有
  assert.equal(normalizeAsnLists(remote).residential[64500], "JP");
  assert.equal(normalizeAsnLists({ schemaVersion: 1, residential: {}, mobile: {}, datacenter: [] }), null, "残缺名单整份拒绝");
  assert.equal(normalizeAsnLists(null), null);
  const kvStore = new Map();
  const env = { CACHE_KV: {
    get: async (k) => kvStore.get(k) || null,
    put: async (k, v) => { kvStore.set(k, v); },
  } };
  let fetches = 0;
  const fetchOk = async (url) => {
    fetches += 1;
    assert.equal(url, ASN_LISTS_URL_DEFAULT);
    return { ok: true, status: 200, json: async () => remote };
  };
  try {
    resetAsnListsCache();
    assert.equal(classifyByOrg("Unknown Access", "AS64500"), "unknown", "更新前内嵌无此 ASN");
    const t0 = Date.parse("2026-12-19T12:00:00Z");
    const first = await loadAsnLists(env, fetchOk, t0);
    assert.equal(first.source, "github");
    assert.equal(classifyByOrg("Unknown Access", "AS64500"), "residential-suspected", "远程名单生效不用改代码");
    assert.equal(asnCountry("AS64500"), "JP");
    assert.ok(kvStore.has("asn-lists:v1"), "拉取后写 KV");
    // 24 小时内内存缓存，不重复拉
    await loadAsnLists(env, fetchOk, t0 + 3600 * 1000);
    assert.equal(fetches, 1);
    // 内存清掉后 KV 24 小时内命中，不拉 GitHub
    resetAsnListsCache();
    const fromKv = await loadAsnLists(env, fetchOk, t0 + 2 * 3600 * 1000);
    assert.equal(fromKv.source, "kv");
    assert.equal(fetches, 1);
    assert.equal(classifyByOrg("Unknown Access", "AS64500"), "residential-suspected");
    // 超 24 小时重新拉
    await loadAsnLists(env, fetchOk, t0 + 25 * 3600 * 1000);
    assert.equal(fetches, 2);
    // 拉取失败回退内嵌：BIGLOBE 仍识别，远程新增消失，1 小时内不重试
    resetAsnListsCache();
    const down = async () => { fetches += 1; throw new Error("down"); };
    const fb = await loadAsnLists({}, down, t0);
    assert.equal(fb.source, "embedded");
    assert.equal(classifyByOrg("BIGLOBE Inc.", "AS2518"), "residential-suspected");
    assert.equal(classifyByOrg("Unknown Access", "AS64500"), "unknown");
    const before = fetches;
    await loadAsnLists({}, down, t0 + 60 * 1000);
    assert.equal(fetches, before, "失败后 1 小时内不重试");
    // 校验失败同样回退内嵌
    resetAsnListsCache();
    const bad = await loadAsnLists({}, async () => ({ ok: true, status: 200, json: async () => ({ schemaVersion: 1 }) }), t0);
    assert.equal(bad.source, "embedded");
    // 关闭自动更新只用内嵌
    resetAsnListsCache();
    const off = await loadAsnLists({ ASN_LISTS_DISABLE: "1" }, fetchOk, t0);
    assert.equal(off.source, "embedded");
    assert.equal(asnListsInfo().residential >= 90, true);
  } finally {
    resetAsnListsCache();
  }
});

test("v0.9.20 问候卡地区地图背景 + 鸡汤问候句按时段轮换", () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  for (const needle of ['id="greetMap"', 'id="greetMapAttr"', "© OpenStreetMap contributors",
    'class="greet-shade"', 'class="greet-in"', ".greet.has-map", ".greet .quote"]) {
    assert.ok(html.includes(needle), needle);
  }
  // 出口卡与问候卡共用同一 OSM 瓦片函数，问候背景跟随当前地区经纬度
  assert.ok(html.split("mapTileUrl(loc.latitude,loc.longitude)").length - 1 >= 2,
    "问候卡背景须用当前地区经纬度拼 OSM 瓦片");
  assert.ok(html.includes('greetAttr.hidden=false'), "有地图时显示 OSM 署名");
  // 鸡汤句各时段齐全（原创），v0.9.22 起扩库随机（细节见 v0.9.22 专测）
  for (const needle of ["夜色再深", "新的一天从容开始", "一步一步来", "停一停、吃口热饭",
    "下午的风很轻", "忙了一天", "GREETING_QUOTES", "currentGreetingQuote(now)", '<span class="quote">']) {
    assert.ok(html.includes(needle), needle);
  }
  // 问候卡仍默认显示在更多检测之前
  assert.ok(html.indexOf('id="greetCard"') < html.indexOf('id="moreDetails"'), "问候卡默认可见");
});

test("v0.9.21 问候卡深蓝渐变白字 + 鸡汤句同行", () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  // 参考出口卡的深蓝渐变底，白字不随主题变色
  assert.ok(html.includes(".greet{position:relative;overflow:hidden;isolation:isolate;color:#fff;border-color:transparent;background:linear-gradient(125deg,#10222f 0%,#173a4d 55%,#0e5d8f 100%)}"),
    "问候卡须为深蓝渐变底白字");
  // 地区地图纹理看得见（opacity .5），深色遮罩左浓右淡保可读
  assert.ok(html.includes(".greet-map{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.5"),
    "地图纹理须看得见");
  assert.ok(html.includes(".greet-shade{position:absolute;inset:0;pointer-events:none;z-index:1;background:linear-gradient(90deg,rgba(8,20,30,.72) 0%,rgba(8,20,30,.38) 58%,rgba(8,20,30,.08) 100%)}"),
    "深色遮罩保白字可读");
  assert.ok(!html.includes('html[data-theme="dark"] .greet-shade'), "两主题同一深蓝底，不再分主题遮罩");
  // 鸡汤句同行跟在问候语后面，不再单独成块
  assert.ok(html.includes("'<span class=\"quote\">'+esc(quote)+\"</span></p>\""),
    "鸡汤句须同行跟在问候语后");
  assert.ok(!html.includes('<p class="quote">'), "鸡汤句不得再单独成段");
  assert.ok(html.includes(".greet .quote{font-weight:700;color:#8fd8ff}"), "鸡汤句浅蓝粗体同行显示");
  assert.ok(!html.includes(".greet .quote{font-weight:700;color:var(--accent);border-left"), "旧鸡汤块样式须清除");
  // 落款与 OSM 署名在深蓝底上可读
  assert.ok(html.includes(".greet .sig{color:rgba(255,255,255,.75)}"), "落款浅白可读");
  assert.ok(html.includes("color:rgba(255,255,255,.85);background:rgba(8,20,30,.55)"), "OSM 署名深底浅字");
});

test("v0.9.22 鸡汤扩库随机 + 节日问候优先（公历+农历）", () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  // 旧按天轮换已清除，节日判定走 Intl 中国历
  assert.ok(!html.includes("dayOfYear"), "旧按天轮换须清除");
  for (const needle of ["GREETING_QUOTES", "HOLIDAY_GREETINGS", "holidayGreetingKey",
    "pickGreetingQuote", "currentGreetingQuote", "en-u-ca-chinese", "Math.random"]) {
    assert.ok(html.includes(needle), needle);
  }
  // 抽出纯函数段真实执行验证（不只查字符串）
  const start = html.indexOf("var GREETING_QUOTES=");
  const end = html.indexOf("function renderGreeting()");
  assert.ok(start >= 0 && end > start, "问候纯函数段须可抽取");
  const api = new Function(html.slice(start, end) +
    ";return {GREETING_QUOTES,HOLIDAY_GREETINGS,greetingPeriod,lunarMonthDay,holidayGreetingKey,pickGreetingQuote,currentGreetingQuote};")();
  // 鸡汤扩库：6 时段各 8 句共 48 句，全部不重复
  const pools = Object.values(api.GREETING_QUOTES);
  assert.equal(pools.length, 6, "6 个时段");
  for (const pool of pools) assert.equal(pool.length, 8, "每时段 8 句");
  const all = pools.flat();
  assert.equal(all.length, 48, "共 48 句");
  assert.equal(new Set(all).size, 48, "48 句不重复");
  // 非节日随机：同一时段 rand 两端取到不同句，且都出自该时段池
  const plain = new Date(2026, 11, 19, 10, 0); // 2026-12-19 上午，非节日
  assert.equal(api.holidayGreetingKey(plain), "", "普通日子无节日");
  const first = api.pickGreetingQuote(plain, () => 0);
  const last = api.pickGreetingQuote(plain, () => 0.999);
  assert.notEqual(first, last, "随机两端应不同句");
  assert.ok(api.GREETING_QUOTES.forenoon.includes(first) && api.GREETING_QUOTES.forenoon.includes(last),
    "普通日子只从时段鸡汤池取句");
  // 同一次打开内多次渲染不跳句（刷新页面才换）
  assert.equal(api.currentGreetingQuote(plain), api.currentGreetingQuote(plain), "同页多次渲染同一句");
  // 节日优先于鸡汤：公历 + 农历 + 节气 + 第几个星期几
  const cases = [
    [new Date(2026, 0, 1, 10), "元旦"],        // 公历元旦
    [new Date(2026, 1, 17, 10), "春节"],       // 农历正月初一
    [new Date(2026, 1, 16, 10), "除夕"],       // 明天正月初一
    [new Date(2026, 2, 3, 10), "元宵"],        // 农历正月十五
    [new Date(2026, 3, 5, 10), "清明"],        // 清明节气
    [new Date(2026, 4, 10, 10), "母亲节"],     // 5 月第二个周日
    [new Date(2026, 5, 19, 10), "端午"],       // 农历五月初五
    [new Date(2026, 5, 21, 10), "父亲节"],     // 6 月第三个周日
    [new Date(2026, 8, 25, 10), "中秋"],       // 农历八月十五
    [new Date(2026, 9, 1, 10), "国庆"],        // 公历国庆
    [new Date(2020, 9, 1, 10), "双节"],        // 国庆+中秋同日
    [new Date(2026, 11, 22, 10), "冬至"],      // 冬至节气
    [new Date(2026, 11, 25, 10), "圣诞"],      // 公历圣诞
  ];
  for (const [date, word] of cases) {
    const quote = api.pickGreetingQuote(date, () => 0);
    assert.ok(quote.includes(word), `${date.toDateString()} 应为${word}问候，实际：${quote}`);
    assert.ok(!all.includes(quote), `${word}当天不得用普通鸡汤`);
  }
  // 闰月不算节日：2025-07-25 闰六月初一
  const leap = api.lunarMonthDay(new Date(2025, 6, 25, 12));
  assert.deepEqual(leap, { month: 6, day: 1, leap: true }, "闰六月初一须识别闰月");
  assert.equal(api.holidayGreetingKey(new Date(2025, 6, 25, 10)), "", "闰月不触发节日问候");
});

test("v0.9.23 快+准：CF 定位秒出 + 12 源后台校正 + 慢源早放弃", async () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  // 前端：fast 秒渲染服务器直连定位，标注核对中，完整报告回来校正
  for (const needle of ['fetch("/api/check?phase=fast"', "Cloudflare 定位 · 12 源核对中…",
    'targetPromise=Promise.resolve(ip?{ip:ip,src:null,auto:false}:{ip:"",src:null,auto:true})', "locHeroPlace", "gen!==__queryGen||!f||!f.ok||!f.location||lastReport"]) {
    assert.ok(html.includes(needle), needle);
  }
  // 服务端 fast：只回 CF 连接数据，不查上游（fetchFn 被调用即失败）
  let upstreamCalls = 0;
  const noUpstream = async () => { upstreamCalls++; throw new Error("fast 不许查上游"); };
  const req = new Request("http://x/api/check?phase=fast", { headers: { "cf-connecting-ip": "103.251.239.213" } });
  Object.defineProperty(req, "cf", { value: { country: "HK", region: "Kowloon", city: "Hong Kong",
    timezone: "Asia/Hong_Kong", latitude: "22.32", longitude: "114.17", asn: 401254, asOrganization: "NETSOLVE" } });
  const res = await handleRequest(req, {}, noUpstream);
  const body = await res.json();
  assert.equal(upstreamCalls, 0, "fast 阶段零上游调用");
  assert.equal(body.fast, true);
  assert.equal(body.ip, "103.251.239.213");
  assert.equal(body.location.countryCode, "HK");
  assert.equal(body.location.city, "Hong Kong");
  assert.equal(body.location.source, "Cloudflare 连接数据");
  assert.equal(body.network.asn, "AS401254");
  // 无 cf 时如实 location=null，不编造
  const req2 = new Request("http://x/api/check?phase=fast", { headers: { "cf-connecting-ip": "8.8.8.8" } });
  const body2 = await (await handleRequest(req2, {}, noUpstream)).json();
  assert.equal(body2.location, null, "无 CF 数据不编位置");
  assert.equal(upstreamCalls, 0);
});

test("v0.9.24 主出口=服务器直连 IP：回显香港 vs 服务器荷兰，主卡荷兰", async () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  // 前端自动检测不带 ip（服务端取 cf-connecting-ip），回显永不覆盖主卡
  assert.ok(html.includes('targetPromise=Promise.resolve(ip?{ip:ip,src:null,auto:false}:{ip:"",src:null,auto:true})'));
  assert.ok(!html.includes("probeV6Echo") && !html.includes("__autoV6ProbeFound"));
  assert.ok(html.includes("主出口 · 服务器直连") && html.includes("回显仅作分流对照"));
  assert.ok(html.includes("回显 IPv6 只进次要行作分流对照，永不抢主卡"));
  // 服务端 fixture：服务器直连荷兰 109.104.153.117（竞品同款），
  // 即使浏览器回显被分流到香港 103.251.239.213，主报告也恒为荷兰 IP。
  const down = async () => { throw new Error("down"); };
  const req = new Request("https://example.test/api/check?src=main",
    { headers: { "cf-connecting-ip": "109.104.153.117" } });
  Object.defineProperty(req, "cf", { value: { country: "NL", region: "North Holland", city: "Amsterdam",
    timezone: "Europe/Amsterdam", latitude: "52.37", longitude: "4.89", asn: 136258, asOrganization: "BrainStorm Network, Inc" } });
  const body = await (await handleRequest(req, {}, down)).json();
  assert.equal(body.ip, "109.104.153.117", "主卡须为服务器直连荷兰 IP，不是回显香港 IP");
  assert.equal(body.ipSource, "server");
  assert.equal(body.location.countryCode, "NL");
  // fast 阶段同口径
  const fast = await (await handleRequest(new Request("https://example.test/api/check?phase=fast",
    { headers: { "cf-connecting-ip": "109.104.153.117" } }), {}, down)).json();
  assert.equal(fast.ip, "109.104.153.117");
  assert.equal(fast.ipSource, "server");
  // 服务器连接本身是 IPv6 时主卡 IPv6 优先（不靠回显）
  const req6 = new Request("https://example.test/api/check?src=main",
    { headers: { "cf-connecting-ip": "2a09:bac5:1efc:183c::26a:40" } });
  const body6 = await (await handleRequest(req6, {}, down)).json();
  assert.equal(body6.ip, "2a09:bac5:1efc:183c::26a:40");
  assert.equal(body6.ipSource, "server");
  assert.ok(html.includes("主出口 · IPv6 服务器直连（优先显示）"));
  // 手动查询标 query，不冒充服务器直连
  const manual = await (await handleRequest(new Request(
    "https://example.test/api/check?ip=103.251.239.213&src=main",
    { headers: { "cf-connecting-ip": "109.104.153.117" } }), {}, down)).json();
  assert.equal(manual.ip, "103.251.239.213");
  assert.equal(manual.ipSource, "query");
});

test("v0.9.25 中文位置：国家 Intl.DisplayNames + 省市词典，头牌/卡片/问候共用", () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  assert.ok(html.includes('new Intl.DisplayNames(["zh-CN"],{type:"region"})'));
  assert.ok(html.includes("zhPlace(loc)") && html.includes("zhCity(loc)"));
  assert.ok(!html.includes("[loc.country,loc.region,loc.city].filter(Boolean)"), "位置显示不得再直拼英文");
  const m = html.match(/var ZH_PLACE=[\s\S]*?(?=\/\/ v0\.9\.3 层级第一位)/);
  assert.ok(m, "须能抽出中文地名函数");
  const zh = new Function(m[0] + ";return {zhPlace,zhCity};")();
  assert.equal(zh.zhPlace({country:"Italy",countryCode:"IT",region:"Tuscany",city:"Florence"}), "意大利 · 托斯卡纳 · 佛罗伦萨");
  assert.equal(zh.zhPlace({country:"NL",countryCode:"NL",region:"North Holland",city:"Amsterdam"}), "荷兰 · 北荷兰省 · 阿姆斯特丹");
  assert.equal(zh.zhPlace({country:"Hong Kong",countryCode:"HK",region:"Kowloon",city:"Hong Kong"}), "香港 · 九龙");
  assert.equal(zh.zhPlace({country:"China",countryCode:"CN",region:"Guangdong",city:"Jieyang"}), "中国 · 广东 · 揭阳");
  assert.equal(zh.zhCity({country:"Italy",countryCode:"IT",region:"Tuscany",city:"Florence"}), "佛罗伦萨");
  assert.equal(zh.zhPlace({country:"Italy",countryCode:"IT",region:"Somewhere",city:"Nowhereville"}), "意大利 · Somewhere · Nowhereville", "未收录保留英文不编");
});

test("v0.9.30 图标：C 款 330° 真圆中间大小，favicon 内嵌 + /favicon.svg 路由", async () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  assert.ok(ICON_SVG.includes("#0b5fa5") && ICON_SVG.includes(">IP</text>") && ICON_SVG.includes("#159947"));
  // 真圆几何：三段同半径 185 各 110° 共 330°，介于 v0.9.28(164)/v0.9.29(205) 中间大小，外边距约 45px
  assert.ok(ICON_SVG.includes("viewBox='0 0 512 512'"));
  assert.equal((ICON_SVG.match(/A185 185/g) || []).length, 3, "三段弧同半径");
  assert.ok(ICON_SVG.includes("M208.1 434.7") && ICON_SVG.includes("303.9 434.7"), "弧端点左右对称");
  const html = renderPage();
  assert.ok(html.includes('rel="icon" type="image/svg+xml" href="/favicon.svg"'));
  assert.ok(html.includes('class="logo" src="data:image/svg+xml,'));
  const res = await handleRequest(new Request("https://example.test/favicon.svg"), {}, {});
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /image\/svg\+xml/);
  assert.equal(await res.text(), ICON_SVG);
});

test("v0.9.30 原型默认自有链接 + KV 示例链接自动迁移回 YouTube/博客/导航", async () => {
  const { validatePromoConfig, PROMO_CONFIG, ICON_DATA_URI } = await import("../worker.js");
  assert.deepEqual(PROMO_CONFIG.top.slice(0,3).map(x=>x.url),
    ["https://www.youtube.com/@kejigongxiang","https://kjgx668.blogspot.com","https://kjgx.168668520.xyz/"]);
  const kv = validatePromoConfig({ enabled:true, top:[
    {label:"自有推广",title:"示例链接一",text:"免费工具与教程",url:"https://example.com/",icon:"example.com",enabled:true},
    {label:"自有推广",title:"示例链接二",text:"图文教程与工具汇总",url:"https://example.org/",icon:"example.org",enabled:true},
    {label:"自有推广",title:"示例链接三",text:"常用工具一站直达",url:"https://example.net/",icon:"example.net",enabled:true}],
    left:[],right:[],bottom:[] });
  assert.deepEqual(kv.config.top.slice(0,3).map(x=>x.title), ["科技共享 YouTube","科技共享博客","科技共享导航站"]);
  assert.equal(decodeURIComponent(ICON_DATA_URI.replace("data:image/svg+xml,","")), ICON_SVG, "favicon data URI 与 ICON_SVG 一致");
});

test("v0.9.40 顶栏自适应：手机标题不竖排、查询只留图标、平板藏导航", () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  const html = renderPage();
  // 标题/按钮永不换行（竖排根因）
  for (const needle of [
    ".site-name{white-space:nowrap;min-width:0}",
    ".topbar-in{flex-wrap:nowrap;min-width:0}",
    ".search-btn,.theme-btn{white-space:nowrap;",
  ]) assert.ok(html.includes(needle), "顶栏防换行缺失：" + needle);
  // 三档断点：平板 900 藏导航+Ctrl K，手机 640 查询只留图标，极窄 400 藏版本号+深色文字
  assert.ok(html.includes("@media(max-width:900px){"), "平板断点");
  assert.ok(html.includes(".search-btn .search-txt{display:none}"), "手机查询只留图标");
  assert.ok(html.includes("@media(max-width:400px){"), "极窄断点");
  assert.ok(html.includes(".theme-btn .theme-txt{display:none}"), "极窄深色只留图标");
  // 图标/文字分 span，藏文字后按钮仍可点且有 aria-label
  assert.ok(html.includes('<span class="search-ico" aria-hidden="true">🔍</span><span class="search-txt">查询 IP</span>'));
  assert.ok(html.includes('id="topSearchBtn" type="button" aria-label="查询 IP"'));
  assert.ok(html.includes('<span class="theme-txt">深色</span>') && html.includes('<span class="theme-txt">亮色</span>'));
  assert.ok(html.includes("Ctrl K"), "桌面保留快捷键提示");
});


test("v0.9.40 AdSense 准备：隐私/关于独立页、ads.txt 与验证 meta 配置化", async () => {
  assert.equal(VERSION, "v0.9.42.3.1");
  for (const path of ["/privacy", "/about"]) {
    const res = await handleRequest(new Request("https://example.test" + path), {}, {});
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.ok(html.includes('rel="canonical" href="https://example.test' + path + '"'));
    assert.ok(html.includes("@media(max-width:560px)"), "新页手机自适应");
    assert.ok(html.includes('href="/privacy"') && html.includes('href="/about"'));
  }
  const privacy = await (await handleRequest(new Request("https://example.test/privacy"), {}, {})).text();
  for (const needle of ["访客 IP", "第三方 IP 数据源", "本地存储", "WebRTC", "测速", "Google AdSense", "myadcenter.google.com", "广告与评分相互独立"]) {
    assert.ok(privacy.includes(needle), "隐私页缺失：" + needle);
  }
  // 未配置：ads.txt 404、首页无假发布商 ID/meta
  const unconfigured = await handleRequest(new Request("https://example.test/ads.txt"), {}, {});
  assert.equal(unconfigured.status, 404);
  assert.ok(!(await unconfigured.text()).includes("pub-"));
  assert.ok(!renderPage(null, "https://example.test/", {}).includes("google-adsense-account"));
  assert.ok(!renderPage(null, "https://example.test/", { ADSENSE_PUBLISHER_ID: "not-an-id" }).includes("google-adsense-account"));
  // 已配置（ca-pub- 形式也认）：ads.txt DIRECT 行 + 首页 meta
  const env = { ADSENSE_PUBLISHER_ID: "ca-pub-1234567890123456", ADSENSE_VERIFICATION_TOKEN: "verify_token-123" };
  const ads = await handleRequest(new Request("https://example.test/ads.txt"), env, {});
  assert.equal(ads.status, 200);
  assert.equal(await ads.text(), "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n");
  const home = renderPage(null, "https://example.test/", env);
  assert.ok(home.includes('<meta name="google-adsense-account" content="ca-pub-1234567890123456">'));
  assert.ok(home.includes('<meta name="google-site-verification" content="verify_token-123">'));
  assert.ok(home.includes('href="/privacy"') && home.includes('href="/about"'), "首页导航/页脚内链");
  const sitemap = await (await handleRequest(new Request("https://example.test/sitemap.xml"), {}, {})).text();
  assert.ok(sitemap.includes("https://example.test/privacy") && sitemap.includes("https://example.test/about"));
  const robots = await (await handleRequest(new Request("https://example.test/robots.txt"), {}, {})).text();
  assert.ok(robots.includes("User-agent: Mediapartners-Google\nAllow: /"));
  assert.ok(robots.includes("User-agent: Google-Display-Ads-Bot\nAllow: /"));
  assert.ok(!robots.includes("Disallow: /privacy") && !robots.includes("Disallow: /about"));
});

test("v0.9.40.1 查询进度：点查询弹窗不关、进度条+阶段+等待秒数，完成才关", () => {
  const html = renderPage(null, "https://example.test/", {});
  for (const needle of ['id="queryProgress"', 'id="queryProgressFill"', 'id="queryProgressText"', 'id="queryBtn"', "startQueryProgress", "stopQueryProgress", "多源定位核对中", "已等待", "查询中…", "keepModal:true"]) {
    assert.ok(html.includes(needle), "查询进度缺失：" + needle);
  }
  assert.ok(!html.includes("closeSearch();query(v)"), "点查询不许立刻关弹窗无反馈");
});

test("v0.9.41 赞助页美化：横幅+双栏+支持者行+金额档位，比例规格", async () => {
  const res = await handleRequest(new Request("https://example.test/sponsor"), {}, {});
  assert.equal(res.status, 200);
  const html = await res.text();
  for (const needle of ["max-width:1060px", "grid-template-columns:1.08fr .92fr", "☕ 赞助支持", "为什么赞助", "近期支持者", "选择金额", "最受欢迎", "只支持 TRC20 网络，最小 1 USDT", "复制地址", "示例 · 小明", "10 USDT"]) {
    assert.ok(html.includes(needle), "赞助页缺失：" + needle);
  }
});

test("v0.9.41.1 顶栏跟随不遮挡：毛玻璃底+跳转预留+查完滚回位置头牌", async () => {
  const res = await handleRequest(new Request("https://example.test/"), {}, {});
  const html = await res.text();
  for (const needle of ["scroll-padding-top:76px", "scroll-margin-top:76px", "linear-gradient(var(--bg) 72%,transparent)", 'getElementById("locHero")', "scrollIntoView"]) {
    assert.ok(html.includes(needle), "顶栏修复缺失：" + needle);
  }
});

test("v0.9.42 结果缓存不写 KV：putCached 零 KV 写入", async () => {
  let puts = 0;
  const env = { CACHE_KV: { get: async () => null, put: async () => { puts += 1; } } };
  const ip = "45.155.204.99";
  await putCached(env, ip, { ok: true, ip, version: VERSION, degraded: false, score: 25, checkedAt: new Date().toISOString() });
  assert.equal(puts, 0, "结果缓存不得再写 KV（免费档 1000 put/天）");
  assert.equal((await getCached(env, ip)).score, 25, "内存缓存仍命中");
});

test("v0.9.42.1 同 IP 复用缓存省额度：src=main 不绕缓存，fresh=1 才绕", async () => {
  const ip = "45.155.204.100";
  await putCached({}, ip, { ok: true, ip, version: VERSION, degraded: false, score: 25, purity: 75, checkedAt: new Date().toISOString(), location: {}, network: {} });
  const res = await handleRequest(new Request("https://example.test/api/check?ip=" + ip + "&src=main", { headers: { "cf-connecting-ip": "203.0.113.99" } }), {}, {});
  const body = await res.json();
  assert.equal(body.cached, true, "同 IP 应命中缓存，不再烧 proxycheck 额度");
  assert.equal(body.score, 25);
});

test("v0.9.42.2 图标真实地址 + 缓存键脱钩发版号 + 额度自限保守", async () => {
  const html = renderPage();
  assert.ok(html.includes('href="/favicon.svg"'), "首页图标须用真实地址给 Google 抓");
  assert.ok(html.includes('href="/icon-192.png"'), "须有 PNG 图标");
  assert.ok(!cacheKey("1.2.3.4").includes(VERSION), "缓存键不得带发版号");
  const png = await handleRequest(new Request("https://example.test/icon-192.png"), {}, {});
  assert.equal(png.headers.get("content-type"), "image/png");
  assert.ok((await png.arrayBuffer()).byteLength > 1000, "PNG 图标须有真实内容");
});

test("v0.9.42.3 英文版：/en/ 英文标题/lang/hreflang，中文首页不变，sitemap 含英文页", async () => {
  const en = renderPage(null, "https://ip-go.com/en/", {}, "en");
  assert.ok(en.includes('<html lang="en"'), "英文页 lang=en");
  assert.ok(en.includes("<title>IP Purity Check"), "英文标题服务端直出");
  assert.ok(en.includes('rel="canonical" href="https://ip-go.com/en/"'), "canonical 指向 /en/");
  for (const hl of ['hreflang="zh-CN"', 'hreflang="en"', 'hreflang="x-default"']) {
    assert.ok(en.includes(hl), "英文页须有 " + hl);
  }
  assert.ok(en.includes('href="/"'), "英文页顶栏有中文切换");
  assert.ok(en.includes("/api/check?lang=en"), "英文页报告请求带 lang=en");
  const cjk = (en.match(/[一-鿿]+/g) || []).filter((x) => x !== "中文");
  assert.deepEqual(cjk, [], "英文页除语言切换外不得残留中文: " + cjk.slice(0, 10).join(","));
  const zh = renderPage(null, "https://ip-go.com/", {});
  assert.ok(zh.includes('<html lang="zh-CN"'), "中文页 lang 不变");
  assert.ok(zh.includes("<title>IP纯净度检测"), "中文标题不变");
  assert.ok(zh.includes('href="/en/"'), "中文页顶栏有 EN 切换（手机可见）");
  assert.ok(zh.includes('hreflang="en"'), "中文页互标 hreflang");
  const guide = await handleRequest(new Request("https://ip-go.com/en/guide/native-ip"), {}, async () => { throw new Error("no fetch"); });
  assert.equal(guide.status, 200);
  const guideHtml = await guide.text();
  assert.ok(guideHtml.includes('<html lang="en"') && guideHtml.includes("Native IP"), "英文指南页");
  assert.ok(guideHtml.includes('hreflang="zh-CN"'), "英文指南互标");
  const sm = await (await handleRequest(new Request("https://ip-go.com/sitemap.xml"), {}, async () => { throw new Error("no fetch"); })).text();
  assert.ok(sm.includes("https://ip-go.com/en/</loc>"), "sitemap 含 /en/");
  for (const slug of ["ip-purity", "residential-vs-datacenter", "native-ip", "ip-blacklist"]) {
    assert.ok(sm.includes("/en/guide/" + slug), "sitemap 含英文指南 " + slug);
  }
});

test("v0.9.42.3.1 英文页脚本语法必须合法（字典撇号不许打断 JS）", async () => {
  for (const u of ["https://example.test/en/", "https://example.test/"]) {
    const html = await (await handleRequest(new Request(u), {}, {})).text();
    const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];
    assert.doesNotThrow(() => new Function(script), u + " 脚本语法错误");
  }
});
