// ============================================================
// Mihomo 覆写脚本（自维护仓库 clash-rules）
// 版本：2026-12-01
// 本版改动（对比 2026-11-25）：
//   1. DNS：国内规则集（geolocation-cn / apple_cn / microsoft_cn / games_cn / nvidia_cn）
//      统一走国内加密 DNS，不再被海外 DoH 解析到海外 CDN；海外 DoH 改挂「自动选择」
//   2. 节点过滤：垃圾节点过滤同时作用于订阅内联节点（config.proxies），关键词收窄防误杀；
//      直连伪节点改为精确匹配，并从「手动选择」中排除
//   3. 分组：删除 13 个无人引用的「XX节点」孤岛组和整套 NODE_FILTER_*；
//      地区组统一一套正则，新增「韩国」「其他」；新增 Discord 分组
//   4. 规则：private_ip 前移并加 no-resolve；广告白名单改为 sub-rules + PASS
//      （放行后继续按正常分流走，海外误伤域名也能用）；删除未使用的 cn_additional
//   5. 性能：anti-AD 换官方 mrs 二进制并走 jsdmirror；测速统一 generate_204；
//      select 组不再带无效的测速参数；新增 sniffer（TUN 下纯 IP 连接也能按域名分流）
// 维护说明见仓库 README.md，逐条记录见 CHANGELOG.md
// ============================================================

var TEST_URL = 'https://www.gstatic.com/generate_204'
var ICON_BASE = 'https://cdn.jsdmirror.com/gh/AIsouler/MyClash@main/Icons/svg/'
var OASIS_ICON = 'https://cdn.jsdmirror.com/gh/Hawaiine/Oasisic-Icons@main/icons/'
var BETT_GEO = 'https://cdn.jsdmirror.com/gh/appshubcc/bett-rules@meta/geo'

// ------------------------------------------------------------
// 地区识别：一套正则同时用于地区分组与「其他」的反向排除
// 不含单字（港/美/台/坡/日），避免「美西中转」「台式机」之类串组
// 英文缩写用 (?<![A-Za-z]) … (?![A-Za-z]) 卡边界，HK01 / US-02 能匹配，Plus / Russia 不会误中
// ------------------------------------------------------------
var REGIONS = [
  {
    name: '香港',
    icon: ICON_BASE + 'HongKong.svg',
    pattern: String.raw`🇭🇰|香港|深港|沪港|九龙|新界|(?<![A-Za-z])HKG?(?![A-Za-z])|hong\s*kong|kowloon`
  },
  {
    name: '日本',
    icon: ICON_BASE + 'Japan.svg',
    pattern: String.raw`🇯🇵|日本|东京|大阪|京都|埼玉|(?<![A-Za-z])JPN?(?![A-Za-z])|japan|tokyo|osaka`
  },
  {
    name: '美国',
    icon: ICON_BASE + 'America.svg',
    pattern: String.raw`🇺🇸|美国|纽约|洛杉矶|旧金山|芝加哥|休斯顿|迈阿密|西雅图|波士顿|华盛顿|拉斯维加斯|圣何塞|硅谷|达拉斯|凤凰城|(?<![A-Za-z])USA?(?![A-Za-z])|america|united\s*states`
  },
  {
    name: '新加坡',
    icon: ICON_BASE + 'Singapore.svg',
    pattern: String.raw`🇸🇬|新加坡|狮城|(?<![A-Za-z])SGP?(?![A-Za-z])|singapore`
  },
  {
    name: '台湾',
    icon: ICON_BASE + 'Taiwan.svg',
    pattern: String.raw`🇹🇼|台湾|臺灣|台北|新北|台中|高雄|彰化|(?<![A-Za-z])TWN?(?![A-Za-z])|taiwan|taipei`
  },
  {
    name: '韩国',
    icon: OASIS_ICON + 'Country/Korea/Korea.png',
    pattern: String.raw`🇰🇷|韩国|韓國|首尔|春川|(?<![A-Za-z])(?:KR|KOR)(?![A-Za-z])|korea|seoul`
  }
]

// 不属于以上任何地区的节点（英国、德国、土耳其……）统一进「其他」
var OTHER_REGION = { name: '其他', icon: ICON_BASE + 'Global.svg' }

// 垃圾节点（公告 / 到期 / 剩余流量 / 官网地址等）关键词
// 已去掉容易误杀正常节点的词：国内（国内中转）、支持（支持GPT）、公益、选择、以下、通路、地址、@
var FILTER_JUNK_BODY = String.raw`群|返利|循环|官网|客服|网站|网址|获取|订阅|流量|到期|机场|下次|版本|官址|过期|已用|联系|邮箱|工单|贩卖|通知|倒卖|防止|电报|频道|无法|说明|提示|访问|教程|关注|更新|作者|加入|超时|收藏|优惠|福利|邀请|好友|失联|剩余|发布|DIZTNA|登录|定时|渠道|牢记|永久|余额|阁下|本站|刷新|导航|建议|重置|过滤|⚠️|t\.me\/\+|\bexpire\b|\bhttps?:\/\/|\.com|\btraffic\b`
var FILTER_JUNK = '(?i)(?:' + FILTER_JUNK_BODY + ')'

var ENABLE_JUNK_FILTER = true

var BASE_SETTINGS = {
  'mixed-port': 7890,
  'allow-lan': true,
  'bind-address': '*',
  ipv6: true,
  mode: 'rule',
  'log-level': 'info',
  'unified-delay': true,
  'tcp-concurrent': true,
  'keep-alive-interval': 60,
  'find-process-mode': 'strict'
}

var DIRECT_PROXIES = [
  { name: '🇨🇳 直连 | 双栈', type: 'direct' },
  { name: '🇨🇳 直连 | IPv4优先', type: 'direct', 'ip-version': 'ipv4-prefer' },
  { name: '🇨🇳 直连 | IPv6优先', type: 'direct', 'ip-version': 'ipv6-prefer' },
  { name: '🇨🇳 直连 | 仅IPv4', type: 'direct', 'ip-version': 'ipv4' },
  { name: '🇨🇳 直连 | 仅IPv6', type: 'direct', 'ip-version': 'ipv6' }
]

// 精确匹配上面注入的直连伪节点；不再用宽泛的「直连」，以免误排除机场的「香港直连-01」这类真节点
var DIRECT_NODE_FILTER = String.raw`^🇨🇳 直连 \|`

var CUSTOM_GROUP = '自定义'
var CUSTOM_DIRECT_IPS = []
var CUSTOM_DIRECT_DOMAINS = []

// 广告拦截白名单：被 anti-AD / category-ads 误伤的域名填这里（裸域名，按后缀匹配）
// 命中后只是「跳过广告拦截」，随后继续按正常规则分流：国内域名照样直连，海外域名照样走代理
// 例：'example.com'
var AD_WHITELIST_DOMAINS = []
var AD_SUB_RULE_NAME = 'adblock'

// 应用专项拦截规则：排在所有规则最前面（在 cn 直连规则之前，否则会被直连先放行）
// 新增某个 App 的专项拦截时往这个数组里加，格式与 RULES 相同
var APP_AD_RULES = [
  // 反重力（Antigravity）遥测掐断：仅拦其两个进程（language_server.exe / agy.exe）访问
  // play.googleapis.com 的遥测上报，其他应用访问该域名不受影响，正常对话与写代码不受影响
  // 注意：DOMAIN 只写主机名，不带 http:// 前缀（带前缀永远匹配不上）
  'AND,((DOMAIN,play.googleapis.com),(PROCESS-NAME,language_server.exe)),REJECT',
  'AND,((DOMAIN,play.googleapis.com),(PROCESS-NAME,agy.exe)),REJECT',
  // 红果短剧（com.phoenix.read）：广告走字节穿山甲 SDK，仅对该 App 生效，不误伤其他应用
  //   pangolin 关键词   → 覆盖 pangolin-sdk-toutiao / pangolin-dsp-toutiao 全家族（开屏、插播广告下发）
  //   pglstatp-toutiao  → 穿山甲广告素材 CDN
  //   -ad-sign.byteimg  → 广告素材签名域（p3/p6/p9-ad-sign.byteimg.com）；注意 byteimg 整域是正片图床，不能拦
  //   zlink.ugsdk.cn    → 广告落地页跳转
  // 注意：拦截后「看广告得金币 / 解锁集数」的激励广告会加载失败；红果自家 API 下发的广告
  //      （*.snssdk.com 路径带 /api/ad/）域名层拦不了，不要整域拦 snssdk/zijieapi/fqnovel，正片会一起死
  'AND,((PROCESS-NAME,com.phoenix.read),(OR,((DOMAIN-KEYWORD,pangolin),(DOMAIN-SUFFIX,pglstatp-toutiao.com),(DOMAIN-SUFFIX,pglstatp-toutiao-b.com),(DOMAIN-KEYWORD,-ad-sign.byteimg.com),(DOMAIN,zlink.ugsdk.cn)))),REJECT'
]

// ------------------------------------------------------------
// 代理分组
// ------------------------------------------------------------

// 只有 url-test / load-balance 用得上的健康检查参数（select 组不再携带）
var HEALTH_CHECK = {
  url: TEST_URL,
  interval: 300,
  timeout: 3000,
  'max-failed-times': 3,
  lazy: true
}

var MEMBERS_BASE = ['手动选择', '自动选择', '负载均衡']

var SERVICE_GROUPS = [
  { name: 'FCM', icon: ICON_BASE + 'Fcm.svg', direct: true },
  { name: 'YouTube', icon: ICON_BASE + 'YouTube.svg' },
  { name: 'Google', icon: ICON_BASE + 'Google.svg' },
  { name: 'AI', icon: ICON_BASE + 'OpenAI.svg' },
  { name: 'GitHub', icon: ICON_BASE + 'GitHub.svg' },
  { name: 'Microsoft', icon: ICON_BASE + 'Microsoft.svg', direct: true },
  { name: 'Apple', icon: ICON_BASE + 'Apple.svg', direct: true },
  { name: 'Telegram', icon: ICON_BASE + 'Telegram.svg' },
  { name: 'Discord', icon: OASIS_ICON + 'Communication/Discord/Discord.png' },
  { name: 'Steam', icon: ICON_BASE + 'Steam.svg', direct: true },
  { name: 'TikTok', icon: ICON_BASE + 'TikTok.svg' },
  { name: 'Twitter', icon: ICON_BASE + 'Twitter.svg' },
  { name: 'Meta', icon: ICON_BASE + 'Meta.svg' },
  { name: 'Line', icon: ICON_BASE + 'Line.svg' },
  { name: 'Netflix', icon: ICON_BASE + 'Netflix.svg' },
  { name: 'Emby', icon: ICON_BASE + 'Emby.svg', direct: true },
  { name: 'PikPak', icon: ICON_BASE + 'PikPak.svg', direct: true },
  { name: 'Spotify', icon: ICON_BASE + 'Spotify.svg', direct: true },
  { name: 'Crypto', icon: ICON_BASE + 'Bitcoin.svg' },
  { name: 'PayPal', icon: ICON_BASE + 'PayPal.svg' },
  { name: 'Patreon', icon: ICON_BASE + 'Patreon.svg' },
  { name: 'EHentai', icon: ICON_BASE + 'EHentai.svg', direct: true }
]

function copyInto(target, source) {
  if (source) for (var k in source) target[k] = source[k]
  return target
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function caseless(pattern) {
  return '(?i)(?:' + pattern + ')'
}

function makeGroup(name, type, extra) {
  var group = { name: name, type: type, 'empty-fallback': 'REJECT' }
  if (type !== 'select') copyInto(group, HEALTH_CHECK)
  return copyInto(group, extra)
}

// 节点来源：订阅内联节点 + 全部 proxy-providers
function nodeSources(providerNames, extra) {
  var out = { 'include-all-proxies': true }
  if (providerNames && providerNames.length > 0) out.use = providerNames.slice(0)
  return copyInto(out, extra)
}

function regionNames() {
  var names = []
  for (var i = 0; i < REGIONS.length; i++) names.push(REGIONS[i].name)
  names.push(OTHER_REGION.name)
  return names
}

function otherRegionExclude() {
  var parts = []
  for (var i = 0; i < REGIONS.length; i++) parts.push(REGIONS[i].pattern)
  return caseless(parts.join('|')) + '|' + DIRECT_NODE_FILTER
}

function buildProxyGroups(providerNames) {
  var groups = []
  var regions = regionNames()
  var i

  groups.push(makeGroup('手动选择', 'select', nodeSources(providerNames, {
    'exclude-filter': DIRECT_NODE_FILTER,
    icon: ICON_BASE + 'Static.svg'
  })))

  // 自动选择 / 负载均衡：排除注入的直连伪节点，否则测速可能选出直连
  groups.push(makeGroup('自动选择', 'url-test', nodeSources(providerNames, {
    tolerance: 50,
    hidden: true,
    'exclude-filter': DIRECT_NODE_FILTER,
    icon: ICON_BASE + 'Auto.svg'
  })))

  groups.push(makeGroup('负载均衡', 'load-balance', nodeSources(providerNames, {
    strategy: 'sticky-sessions',
    hidden: true,
    'exclude-filter': DIRECT_NODE_FILTER,
    icon: ICON_BASE + 'RoundRobin.svg'
  })))

  for (i = 0; i < SERVICE_GROUPS.length; i++) {
    var svc = SERVICE_GROUPS[i]
    var members = MEMBERS_BASE.slice(0)
    if (svc.direct) members.push('直连')
    members = members.concat(regions)
    var extra = { proxies: members, icon: svc.icon }
    if (svc.selected) extra['default-selected'] = svc.selected
    groups.push(makeGroup(svc.name, 'select', extra))
  }

  groups.push(makeGroup('AdBlock', 'select', {
    proxies: ['REJECT', 'DIRECT', 'REJECT-DROP', 'PASS'],
    icon: ICON_BASE + 'AdBlock.svg'
  }))

  groups.push(makeGroup('漏网之鱼', 'select', {
    proxies: MEMBERS_BASE.concat(['直连'], regions),
    icon: ICON_BASE + 'Stack.svg'
  }))

  var directMembers = []
  for (i = 0; i < DIRECT_PROXIES.length; i++) directMembers.push(DIRECT_PROXIES[i].name)
  groups.push(makeGroup('直连', 'select', {
    proxies: directMembers,
    icon: ICON_BASE + 'China.svg'
  }))

  groups.push(makeGroup(CUSTOM_GROUP, 'select', {
    proxies: ['直连'].concat(MEMBERS_BASE, regions),
    icon: ICON_BASE + 'Proxy.svg'
  }))

  // 地区组：select（含该地区自动测速子组 + 该地区全部节点）+ 隐藏的 url-test 子组
  for (i = 0; i < REGIONS.length; i++) {
    var region = REGIONS[i]
    var filter = caseless(region.pattern)
    groups.push(makeGroup(region.name, 'select', nodeSources(providerNames, {
      proxies: [region.name + '-自动选择'],
      filter: filter,
      icon: region.icon
    })))
    groups.push(makeGroup(region.name + '-自动选择', 'url-test', nodeSources(providerNames, {
      filter: filter,
      tolerance: 50,
      hidden: true,
      icon: ICON_BASE + 'Auto.svg'
    })))
  }

  // 「其他」：排除全部已知地区与直连伪节点，剩下的就是它的
  var otherExclude = otherRegionExclude()
  groups.push(makeGroup(OTHER_REGION.name, 'select', nodeSources(providerNames, {
    proxies: [OTHER_REGION.name + '-自动选择'],
    'exclude-filter': otherExclude,
    icon: OTHER_REGION.icon
  })))
  groups.push(makeGroup(OTHER_REGION.name + '-自动选择', 'url-test', nodeSources(providerNames, {
    'exclude-filter': otherExclude,
    tolerance: 50,
    hidden: true,
    icon: ICON_BASE + 'Auto.svg'
  })))

  return groups
}

// ------------------------------------------------------------
// 规则集
// ------------------------------------------------------------

var BETT_PROVIDERS = [
  ['private', 'domain', 'private'],
  ['private_ip', 'ipcidr', 'private'],
  ['games_cn', 'domain', 'category-games@cn'],
  ['nvidia_cn', 'domain', 'nvidia@cn'],
  ['apple_cn', 'domain', 'apple@cn'],
  ['microsoft_cn', 'domain', 'microsoft@cn'],
  ['geolocation-cn', 'domain', 'geolocation-cn'],
  ['cn_ip', 'ipcidr', 'cn'],
  ['googlefcm', 'domain', 'googlefcm'],
  ['youtube', 'domain', 'youtube'],
  ['google', 'domain', 'google'],
  ['google_ip', 'ipcidr', 'google'],
  ['ai', 'domain', 'category-ai-!cn'],
  ['github', 'domain', 'github'],
  ['microsoft', 'domain', 'microsoft'],
  ['microsoft_ip', 'ipcidr', 'microsoft'],
  ['apple', 'domain', 'apple'],
  ['apple_ip', 'ipcidr', 'apple'],
  ['telegram', 'domain', 'telegram'],
  ['telegram_ip', 'ipcidr', 'telegram'],
  ['discord', 'domain', 'discord'],
  ['steam', 'domain', 'steam'],
  ['steam_ip', 'ipcidr', 'steam'],
  ['tiktok', 'domain', 'tiktok'],
  ['tiktok_ip', 'ipcidr', 'tiktok'],
  ['twitter', 'domain', 'twitter'],
  ['twitter_ip', 'ipcidr', 'twitter'],
  ['meta', 'domain', 'meta'],
  ['facebook_ip', 'ipcidr', 'facebook'],
  ['line', 'domain', 'line'],
  ['netflix', 'domain', 'netflix'],
  ['netflix_ip', 'ipcidr', 'netflix'],
  ['pikpak', 'domain', 'pikpak'],
  ['spotify', 'domain', 'spotify'],
  ['spotify_ip', 'ipcidr', 'spotify'],
  ['cryptocurrency', 'domain', 'category-cryptocurrency'],
  ['paypal', 'domain', 'paypal'],
  ['patreon', 'domain', 'patreon'],
  ['ehentai', 'domain', 'ehentai'],
  ['geolocation-!cn', 'domain', 'geolocation-!cn'],
  ['category-ads', 'domain', 'category-ads'],
  ['fakeip_filter', 'domain', 'fakeip-filter'],
  ['cn', 'domain', 'cn'],
  ['douyin', 'domain', 'douyin']
]

function makeBettProvider(name, behavior, file) {
  var dir = behavior === 'ipcidr' ? 'geoip' : 'geosite'
  return {
    type: 'http',
    format: 'mrs',
    interval: 86400,
    behavior: behavior,
    url: BETT_GEO + '/' + dir + '/' + file + '.mrs',
    path: './ruleset/' + name + '.mrs',
    'path-in-bundle': 'geo/' + dir + '/' + file + '.mrs'
  }
}

var RULE_PROVIDERS = {}
for (var bp = 0; bp < BETT_PROVIDERS.length; bp++) {
  var item = BETT_PROVIDERS[bp]
  RULE_PROVIDERS[item[0]] = makeBettProvider(item[0], item[1], item[2])
}

RULE_PROVIDERS.emby = {
  type: 'http',
  format: 'mrs',
  interval: 86400,
  behavior: 'domain',
  url: 'https://cdn.jsdmirror.com/gh/666OS/rules@release/mihomo/domain/Emby.mrs',
  path: './ruleset/emby.mrs',
  'path-in-bundle': 'geo/geosite/category-emby.mrs'
}

RULE_PROVIDERS.emos = {
  type: 'http',
  format: 'mrs',
  interval: 86400,
  behavior: 'domain',
  url: 'https://cdn.jsdmirror.com/gh/binaryu/emos-proxy-rule@main/rules/emos-mihomo.mrs',
  path: './ruleset/emos.mrs',
  'path-in-bundle': 'geo/geosite/category-emby.mrs'
}

// anti-AD：中文区广告/跟踪域名大表（privacy-protection-tools 维护），补 category-ads 对国内 App 覆盖不足
// 用官方编译好的 mihomo mrs 二进制（比几万行 yaml 加载快、省内存），走 jsdmirror（已在规则首行直连）
// 误伤时把域名填进 AD_WHITELIST_DOMAINS
RULE_PROVIDERS.anti_ad = {
  type: 'http',
  format: 'mrs',
  interval: 86400,
  behavior: 'domain',
  url: 'https://cdn.jsdmirror.com/gh/privacy-protection-tools/anti-ad.github.io@master/docs/mihomo.mrs',
  path: './ruleset/anti_ad.mrs'
}

// ------------------------------------------------------------
// DNS / 嗅探 / hosts
// ------------------------------------------------------------

// 国内加密 DNS：国内域名、直连出站的二次解析都用它，拿到的是国内 CDN 地址
var CN_DNS = ['https://223.5.5.5/dns-query#DIRECT', 'https://1.12.12.12/dns-query#DIRECT']

var DNS = {
  enable: true,
  ipv6: true,
  'use-hosts': true,
  'cache-algorithm': 'arc',
  'use-system-hosts': true,
  'enhanced-mode': 'fake-ip',
  'fake-ip-range': '198.18.0.1/15',
  'fake-ip-range6': '2001:2::1/48',
  'fake-ip-filter-mode': 'blacklist',
  'fake-ip-filter': [
    'rule-set:private',
    'rule-set:fakeip_filter',
    'rule-set:geolocation-cn',
    'rule-set:cn',
    'rule-set:googlefcm',
    'localhost',
    '*.lan',
    '*.local',
    '*.arpa',
    'time.apple.com',
    '+.pool.ntp.org',
    '+.msftconnecttest.com',
    '+.msftncsi.com',
    '+.pub.3gppnetwork.org',
    'localhost.ptlogin2.qq.com',
    'localhost.sec.qq.com',
    'localhost.*.weixin.qq.com',
    'id6.me',
    'open.e.189.cn',
    'hmrz.wo.cn',
    'nishub1.10010.com',
    'enrichgw.10010.com',
    '*.cmpassport.com',
    '*.wosms.cn'
  ],
  'default-nameserver': [
    'tls://223.5.5.5#DIRECT',
    'https://1.12.12.12/dns-query#DIRECT'
  ],
  'proxy-server-nameserver': [
    'tls://223.5.5.5#DIRECT',
    'https://doh.pub/dns-query#DIRECT'
  ],
  // 海外 DoH 挂「自动选择」而不是「手动选择」：手动选中的节点挂了时不至于连带全部海外解析失败
  nameserver: [
    'https://cloudflare-dns.com/dns-query#自动选择',
    'https://dns.google/dns-query#自动选择'
  ],
  // 顺序即优先级：douyin 必须排在 cn 前面
  'nameserver-policy': {
    'rule-set:private': 'system',
    'rule-set:douyin': ['system', '180.184.1.1#DIRECT', '180.184.2.2#DIRECT'],
    'rule-set:geolocation-cn': CN_DNS,
    'rule-set:cn': CN_DNS,
    'rule-set:apple_cn': CN_DNS,
    'rule-set:microsoft_cn': CN_DNS,
    'rule-set:games_cn': CN_DNS,
    'rule-set:nvidia_cn': CN_DNS
  },
  'direct-nameserver': CN_DNS,
  'direct-nameserver-follow-policy': true
}

// 域名嗅探：TUN 模式下应用直接连 IP 时（如 Discord 语音、部分游戏/App）仍能识别域名走对分流
// override-destination 关闭：嗅探结果只用于规则匹配，不改写实际连接目标，兼容性最好
var SNIFFER = {
  enable: true,
  'force-dns-mapping': true,
  'parse-pure-ip': true,
  'override-destination': false,
  sniff: {
    HTTP: { ports: [80, '8080-8880'] },
    TLS: { ports: [443, 8443] },
    QUIC: { ports: [443, 8443] }
  },
  'skip-domain': ['Mijia Cloud', '+.push.apple.com']
}

var HOSTS = {
  'doh.pub': ['1.12.12.12', '120.53.53.53'],
  'cloudflare-dns.com': ['1.1.1.1', '1.0.0.1'],
  'dns.google': ['8.8.8.8', '8.8.4.4'],
  'services.googleapis.cn': 'services.googleapis.com',
  // B 站 PCDN 屏蔽：同时给 IPv6 黑洞，否则开了 IPv6 依然会连上 PCDN
  '+.mcdn.bilivideo.com': ['0.0.0.0', '::'],
  '+.mcdn.bilivideo.cn': ['0.0.0.0', '::'],
  '+.edge.mountaintoys.cn': ['0.0.0.0', '::'],
  '+.h2.smtcdns.net': ['0.0.0.0', '::']
}

// ------------------------------------------------------------
// 规则
// ------------------------------------------------------------

function buildCustomRules() {
  var rules = []
  var i
  var ip
  var domain
  for (i = 0; i < CUSTOM_DIRECT_IPS.length; i++) {
    ip = CUSTOM_DIRECT_IPS[i]
    if (!ip) continue
    rules.push('IP-CIDR,' + ip + (String(ip).indexOf('/') >= 0 ? '' : '/32') + ',' + CUSTOM_GROUP + ',no-resolve')
  }
  for (i = 0; i < CUSTOM_DIRECT_DOMAINS.length; i++) {
    domain = CUSTOM_DIRECT_DOMAINS[i]
    if (!domain) continue
    rules.push('DOMAIN-SUFFIX,' + domain + ',' + CUSTOM_GROUP)
  }
  return rules
}

// 广告拦截：
// - 白名单为空：直接两条 RULE-SET（连接面板里看得最清楚）
// - 白名单非空：整体放进 sub-rules，白名单域名命中 PASS → 跳出子规则继续往下按正常分流走
var AD_RULES = [
  'RULE-SET,anti_ad,AdBlock',
  'RULE-SET,category-ads,AdBlock'
]

function buildAdBlock() {
  var whitelist = []
  for (var i = 0; i < AD_WHITELIST_DOMAINS.length; i++) {
    if (AD_WHITELIST_DOMAINS[i]) whitelist.push('DOMAIN-SUFFIX,' + AD_WHITELIST_DOMAINS[i] + ',PASS')
  }
  if (whitelist.length === 0) return { rules: AD_RULES.slice(0), subRules: null }
  return {
    rules: ['SUB-RULE,(OR,((NETWORK,TCP),(NETWORK,UDP))),' + AD_SUB_RULE_NAME],
    subRules: whitelist.concat(AD_RULES)
  }
}

function buildMainRules(adRules) {
  return [
    'DOMAIN,cdn.jsdmirror.com,直连',
    'RULE-SET,private,直连',
    // 局域网 IP 提前判定，no-resolve：访问 192.168.x.x 不必空跑后面几十条规则
    'RULE-SET,private_ip,直连,no-resolve'
  ].concat(
    // 广告规则集前置：国内 App 的广告域名大多在 cn 域名表内，放在 cn 直连之前才拦得住
    adRules,
    [
      'RULE-SET,geolocation-cn,直连',
      'RULE-SET,cn,直连',
      'RULE-SET,games_cn,直连',
      'RULE-SET,nvidia_cn,直连',
      'RULE-SET,apple_cn,直连',
      'RULE-SET,microsoft_cn,直连',
      'DOMAIN,fsend.cn,直连',
      'DOMAIN,international-gfe.download.nvidia.com,直连',
      'DOMAIN-SUFFIX,ctaiot.com,直连',
      'RULE-SET,googlefcm,FCM',
      'RULE-SET,youtube,YouTube',
      'RULE-SET,google,Google',
      'RULE-SET,google_ip,Google,no-resolve',
      'RULE-SET,ai,AI',
      'RULE-SET,github,GitHub',
      'RULE-SET,microsoft,Microsoft',
      'RULE-SET,microsoft_ip,Microsoft,no-resolve',
      'RULE-SET,apple,Apple',
      'RULE-SET,apple_ip,Apple,no-resolve',
      'RULE-SET,telegram,Telegram',
      'RULE-SET,telegram_ip,Telegram,no-resolve',
      // Discord：域名规则集 + 进程兜底（语音走 UDP 直连 IP，没有域名，只能靠进程识别；进程规则需 TUN 或本机系统代理）
      'RULE-SET,discord,Discord',
      'PROCESS-NAME,Discord.exe,Discord',
      'PROCESS-NAME,DiscordPTB.exe,Discord',
      'PROCESS-NAME,DiscordCanary.exe,Discord',
      'PROCESS-NAME,com.discord,Discord',
      'RULE-SET,steam,Steam',
      'RULE-SET,steam_ip,Steam,no-resolve',
      'RULE-SET,tiktok,TikTok',
      'RULE-SET,tiktok_ip,TikTok,no-resolve',
      'RULE-SET,twitter,Twitter',
      'RULE-SET,twitter_ip,Twitter,no-resolve',
      'RULE-SET,meta,Meta',
      'RULE-SET,facebook_ip,Meta,no-resolve',
      'RULE-SET,line,Line',
      'RULE-SET,netflix,Netflix',
      'RULE-SET,netflix_ip,Netflix,no-resolve',
      'RULE-SET,emby,Emby',
      'RULE-SET,emos,Emby',
      'DOMAIN-SUFFIX,mb3admin.com,Emby',
      'DOMAIN-SUFFIX,nubebelle.com,Emby',
      'DOMAIN-KEYWORD,emby,Emby',
      'PROCESS-NAME,com.mb.android,Emby',
      'PROCESS-NAME,tv.emby.embyatv,Emby',
      'PROCESS-NAME,com.hush.yamby,Emby',
      'PROCESS-NAME,com.jellycine.app,Emby',
      'PROCESS-NAME,com.mountains.hills,Emby',
      'PROCESS-NAME,RodelPlayer.App.exe,Emby',
      'PROCESS-NAME,com.feifeiduck.capyplayer,Emby',
      'RULE-SET,pikpak,PikPak',
      'RULE-SET,spotify,Spotify',
      'RULE-SET,spotify_ip,Spotify,no-resolve',
      'RULE-SET,cryptocurrency,Crypto',
      'RULE-SET,paypal,PayPal',
      'RULE-SET,patreon,Patreon',
      'RULE-SET,ehentai,EHentai',
      'RULE-SET,geolocation-!cn,手动选择',
      'RULE-SET,cn_ip,直连',
      'MATCH,漏网之鱼'
    ]
  )
}

// ------------------------------------------------------------
// 入口
// ------------------------------------------------------------

function applyDefaults(target, defaults) {
  for (var key in defaults) {
    if (target[key] === undefined || target[key] === null) target[key] = defaults[key]
  }
}

// 订阅里直接写在 proxies 的节点也要过滤垃圾节点（之前只过滤了 proxy-providers）
function filterJunkProxies(config) {
  if (!ENABLE_JUNK_FILTER || !Array.isArray(config.proxies)) return
  var junk = new RegExp(FILTER_JUNK_BODY, 'i')
  config.proxies = config.proxies.filter(function (p) {
    return !(p && typeof p.name === 'string' && junk.test(p.name))
  })
}

function mergeDirectProxies(config) {
  if (!Array.isArray(config.proxies)) config.proxies = []
  var existing = {}
  var i
  for (i = 0; i < config.proxies.length; i++) {
    var p = config.proxies[i]
    if (p && p.name) existing[p.name] = true
  }
  for (i = 0; i < DIRECT_PROXIES.length; i++) {
    if (!existing[DIRECT_PROXIES[i].name]) config.proxies.push(clone(DIRECT_PROXIES[i]))
  }
}

function sanitizeProviders(providers) {
  if (!ENABLE_JUNK_FILTER) return
  if (!providers || typeof providers !== 'object') return
  for (var key in providers) {
    var provider = providers[key]
    if (!provider || typeof provider !== 'object') continue
    if (!provider['exclude-filter']) {
      provider['exclude-filter'] = FILTER_JUNK
    } else {
      provider['exclude-filter'] = '(?:' + provider['exclude-filter'] + ')|' + FILTER_JUNK
    }
  }
}

function main(config, profileName) {
  config = config || {}

  applyDefaults(config, BASE_SETTINGS)

  filterJunkProxies(config)

  mergeDirectProxies(config)

  sanitizeProviders(config['proxy-providers'])

  config['proxy-groups'] = buildProxyGroups(Object.keys(config['proxy-providers'] || {}))

  config['rule-providers'] = Object.assign({}, config['rule-providers'] || {}, clone(RULE_PROVIDERS))

  config.dns = clone(DNS)

  config.sniffer = clone(SNIFFER)

  config.hosts = Object.assign({}, config.hosts || {}, HOSTS)

  config.profile = Object.assign({ 'store-selected': true, 'store-fake-ip': true }, config.profile || {})

  // 订阅自带的 sub-rules 会引用已被替换掉的分组，一律重建
  var ad = buildAdBlock()
  if (ad.subRules) {
    config['sub-rules'] = {}
    config['sub-rules'][AD_SUB_RULE_NAME] = ad.subRules
  } else {
    delete config['sub-rules']
  }

  // 规则顺序：应用专项拦截 → 自定义规则 → 主规则表（内含广告拦截 / 白名单）
  config.rules = APP_AD_RULES.concat(buildCustomRules(), buildMainRules(ad.rules))

  return config
}
