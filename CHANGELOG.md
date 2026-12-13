# CHANGELOG

## 2026-12-13 (3) — 修复 empty-fallback 指向组导致 FlClash 报错

- 用户实测报错 `empty fallback proxy '链式前置-香港' not found`：FlClash 内核的 empty-fallback 只能指向节点、不能指向策略组（本地 Mihomo v1.19.13 `-t` 未检出此问题）
- 移除台湾/新加坡前置组的组兜底，恢复默认 REJECT；三毛有台湾、新加坡节点，前置组实际非空，不受影响
- 静态版 flclash-static.yaml 同步修复

## 2026-12-13 (2) — 脚本版链式改同地区前置 + LinuxDo 增加干净出口

- 用户决定继续用覆写脚本版（静态版保留在仓库作备选）；脚本链式落地由「美国 + 亚洲（香港专线统一前置）」改为同地区前置：药丸美国/香港/台湾家宽分别经主订阅美国/香港/台湾节点前置，马来西亚家宽经新加坡节点前置，台湾/新加坡前置组 empty-fallback 兜底香港前置；provider 拆为 yaowan-us / yaowan-hk / yaowan-tw / yaowan-my
- LinuxDo 分组标记 clean，成员首位为「干净出口」并默认走它（与 Google / AI 一致）
- 验证：node --check 通过；Node 模拟断言（四 provider、四前置组、干净出口 use、LinuxDo/Google/AI 默认、反重力 REJECT 置顶）通过；生成配置经 Mihomo v1.19.13 内核 `-t` 校验通过
- 注意：更新脚本后需重新填写 YAOWAN_SUB_URL（FlClash 脚本无自动更新，手动重新导入才会覆盖）

## 2026-12-13 — 新增静态配置版 flclash-static.yaml（方案二）

- 背景：FlClash 每订阅只能绑一个脚本，脚本版每次手动更新都会冲掉本地填的药丸云链接；静态版把三毛与药丸云都作为 proxy-provider 写进本地配置文件，规则走远程 rule-provider 自动更新，链接只填一次、永不被覆盖
- 由 override.js 实际运行生成，分流逻辑（服务组 / 地区组 / 规则 / DNS / 反重力 REJECT 置顶）与脚本版一致；仓库内为占位链接版，填链接后的文件只存在本地设备
- 链式改为同地区前置：药丸美国/香港/台湾家宽分别经三毛美国/香港/台湾节点前置（url-test 自动优选），马来西亚家宽经三毛新加坡节点前置；台湾/新加坡前置组 empty-fallback 兜底到香港前置
- 药丸四个地区 provider 共用 YAML 锚点 `&yaowan-url`，订阅链接只需填一次
- 验证：占位链接替换为示例 URL 后经 Mihomo v1.19.13 内核 `-t` 校验通过

## 2026-12-10 — 新增可选「链式落地」（三毛专线前置 + 药丸云家宽落地）

- 新增 `YAOWAN_SUB_URL` 配置项（默认留空=不启用）：在本地填入药丸云订阅链接后，脚本将药丸云作为两个 proxy-provider 挂进主配置——`yaowan-us`（美国.*家宽）、`yaowan-asia`（香港|台湾|马来西亚.*家宽），均通过 provider `override.dialer-proxy` 实现链式代理；节点名加 `[药丸] ` 前缀，排除 HY2 与「不稳定」节点
- 前置不写死单个节点：新增隐藏 url-test 组「链式前置-美国」（主订阅美国/洛杉矶/凤凰城/圣克拉拉节点）与「链式前置-亚洲」（`2x专线-香港` 节点），dialer-proxy 指向组、自动挑最快前置（初版写死洛杉矶-1 实测链式延迟 357ms，改为自动优选）
- 新增「干净出口」策略组（use 上述两个 provider）；`Google` / `AI` 服务组默认首选干净出口（账号类流量走家宽落地），面板可手动切回；自动选择 / 负载均衡池排除 `[药丸]` 节点，避免日常流量误走家宽
- 守卫：未填链接、主配置无前置节点、或当前配置本身就是药丸云（含「真家宽」节点）时自动跳过，不影响原有行为；订阅链接只存在本地设备，公开仓库不含任何订阅地址
- 验证：Node 模拟四种场景（未填链接 / 三毛主配置 / 药丸云自身配置 / 无前置节点）断言通过；生成配置经 Mihomo v1.19.13 内核 `-t` 校验通过

## 2026-12-06 — 新增 LinuxDo 分组

- 新增 `LinuxDo` 服务分组（成员：手动选择 / 自动选择 / 负载均衡 + 全部地区组，不含直连，与 GitHub 组同一模式）
- 规则新增 `DOMAIN-SUFFIX,linux.do,LinuxDo`，位置在 `private_ip` 之后、`cn` / `geolocation-cn` 直连规则之前——linux.do 域名可能被国内规则集收录，放在后面会被直连先命中、分组形同虚设
- 背景：linux.do 国内直连常被 Cloudflare 拦截，独立成组后可单独为它挑节点，不影响其他国内站点直连
- 图标：现有图标库无 linux.do / 论坛专用图标，暂借 `Global.svg`，仅影响显示
- 验证：`node --check` 通过；以模拟订阅运行 `main()` 实测——LinuxDo 组生成正常，规则序第 7 条（在 `RULE-SET,cn` 之前），反重力两条 REJECT 仍居首两条

## 2026-12-01 (2) — AI 规则集前移至 Google 之前

- 将 `RULE-SET,ai,AI` 移到 `RULE-SET,google,Google` 之前：此前 `category-ai-!cn`（`ai.mrs`）里的反重力（`antigravity.*` / `daily-cloudcode-pa.googleapis.com` / `aicode.googleapis.com`）、Gemini、AI Studio 等 Google 系 AI 域名会被 `Google` 分组提前命中，调整后统一归入 `AI` 分组管理

## 2026-12-01 (hotfix) — 修复节点与策略组重名导致内核启动失败、垃圾过滤误杀及链式代理兼容

- **修复内核启动失败（`proxy group 韩国: the duplicate name`）**：Mihomo 中 `proxies` 与 `proxy-groups` 共用命名空间，订阅中若存在直接叫「韩国」等与策略组/内置策略同名的节点会导致解析崩溃。新增 `dedupeProxyNames()`，自动将冲突节点重命名为 `原名 [节点]`（仍匹配对应地区正则）并处理订阅内重名节点，同时同步修正 `dialer-proxy` 引用
- **修复垃圾节点过滤误杀正常节点**：此前 `FILTER_JUNK_BODY` 扩大到 `config.proxies` 后，裸词 `流量` 误删「勿跑大流量」节点（含香港原生 IP 与台湾节点），裸词 `群` 误删「法罗群岛」。已收窄为复合词（如 `剩余流量`/`交流群`/`更新订阅` 等）并去除过宽词
- **链式代理订阅兼容**：新增 `preserveDialerGroups()`，若节点通过 `dialer-proxy` 引用了原订阅策略组（如「前置-机场」），自动保留被引用的前置组，避免覆盖 `proxy-groups` 后启动报错
- **验证**：用本机 Mihomo Meta v1.19.34 `-t` 对全部 7 份真实订阅（含重名节点与链式代理订阅）、广告白名单 `sub-rules` 分支及 `override.yaml` 合并配置全量实测通过

## 2026-12-01 — 结构精简 + DNS / 过滤 / 广告白名单优化，新增 Discord 分组

**DNS**
- `nameserver-policy` 补齐 `geolocation-cn` / `apple_cn` / `microsoft_cn` / `games_cn` / `nvidia_cn`，统一走国内加密 DNS（`https://223.5.5.5/dns-query`、`https://1.12.12.12/dns-query`）。此前只有 `cn` 走国内 DNS，其余国内规则集被海外 DoH（经代理）解析到海外 CDN，又按规则直连，绕路
- `direct-nameserver` 同步改为国内加密 DNS；`douyin` 的 `180.184.x.x` 补 `#DIRECT`
- 海外 DoH 由 `#手动选择` 改挂 `#自动选择`：手动选中的节点挂掉时不再连带全部海外解析失败
- 新增 `sniffer`（HTTP/TLS/QUIC，`parse-pure-ip`，不改写目标），TUN 下纯 IP 连接也能按域名分流

**节点过滤 / 分组**
- 垃圾节点过滤（`FILTER_JUNK`）此前只作用于 `proxy-providers`，现在同时过滤订阅内联节点 `config.proxies`
- `FILTER_JUNK` 去掉易误杀的关键词：国内、支持、公益、选择、以下、通路、地址、`@`（「国内中转-日本」「香港 01 | 支持GPT」「HK@IEPL」不再被删）
- 直连伪节点的排除改为精确匹配 `^🇨🇳 直连 \|`（此前用「直连」会误排除机场的「香港直连-01」），并从「手动选择」中排除
- 删除 13 个无人引用的「XX节点」url-test 组及整套 `NODE_FILTER_*`（含近 2000 字符的负向预查）；地区组统一用一套带边界的正则，新增「韩国」「其他」（其他 = 排除全部已知地区，用原生 `exclude-filter`）
- 新增 `Discord` 分组：`discord` 规则集（bett）+ `Discord.exe` / `DiscordPTB.exe` / `DiscordCanary.exe` / `com.discord` 进程兜底（语音 UDP 直连 IP 只能靠进程识别）
- 「漏网之鱼」可选项补齐自动选择 / 负载均衡 / 各地区
- 测速统一 `https://www.gstatic.com/generate_204`（苹果测速页国内有 CDN，测不出真实出墙质量）；`select` 组不再携带无效的 url/interval 等测速参数
- 图标改走 jsdmirror（Oasis 图标原先走 raw.githubusercontent.com）

**规则**
- `private_ip` 从倒数第二行前移到 `private` 之后，并加 `no-resolve`
- 广告白名单改为 `sub-rules` + `PASS`：白名单域名命中后跳过广告拦截、继续按正常规则分流（此前硬编码走直连，海外误伤域名放行后仍打不开）；白名单为空时仍是两条普通 RULE-SET
- 订阅自带的 `sub-rules` 一律清除（会引用已被替换的分组）
- 删除未使用的 `cn_additional` 规则集（引用它的 QUIC 规则早已注释）
- B 站 PCDN hosts 屏蔽补 IPv6 黑洞 `::`

**性能**
- anti-AD 由 `https://anti-ad.net/clash.yaml`（yaml，直连慢）换成官方 mihomo mrs 二进制，走 jsdmirror

**验证**
- node 实跑 `main()`：43 个分组、47 个 rule-providers、67 条规则；分组成员 / 规则目标 / RULE-SET / DNS 引用全部存在；地区正则对 26 个样例节点分类正确，垃圾节点（剩余流量 / 到期 / 官网）被删，正常节点保留
- 用 Mihomo Meta v1.19.33 `-t` 测试生成配置（含白名单分支的 sub-rules 版本）均通过；反向测试（坏正则 / 不存在的 RULE-SET）确认 `-t` 会报错
- `override.yaml` 的 rule-providers 段由脚本从 override.js 重新生成（+discord、-cn_additional、anti_ad 换 mrs），prepend-rules 不变

**更正**：此前怀疑 `fake-ip-filter` 中的 `googlefcm` 会让 TUN 下 FCM 分流失效，查 mihomo 源码确认 fake-ip 模式对真实 IP 应答同样记录域名映射，不影响分流，保留不动

## 2026-11-25 — 新增反重力遥测掐断规则

- 规则表最前面新增两条 AND 规则：仅拦 Antigravity 的 `language_server.exe` 与 `agy.exe` 两个进程访问 `play.googleapis.com`（遥测上报），REJECT；其他应用访问该域名不受影响
- 用户给的原始写法 DOMAIN 带 `http://` 前缀，已去掉——DOMAIN 只匹配主机名，带前缀永远命中不了
- override.js（APP_AD_RULES 头部）与 override.yaml（prepend-rules 头部）已同步；node 实跑 main() 验证两条规则确为规则表第 1、2 条

## 2026-11-19 — 仓库建立，广告拦截细化

以用户在用的 JS 覆写脚本为基线建仓，本版改动：

- 新增 `APP_AD_RULES` 应用专项拦截区，首条为红果短剧（com.phoenix.read）穿山甲拦截：
  `pangolin` 关键词、pglstatp-toutiao.com、pglstatp-toutiao-b.com、-ad-sign.byteimg.com、zlink.ugsdk.cn（清单来源：社区项目 HongGuo Lite 抓包验证版）
- 新增 anti-AD 规则集（`anti_ad` provider，https://anti-ad.net/clash.yaml），与 `category-ads` 一起前置到 cn 直连规则之前——此前广告规则排在 cn 之后，字节系广告域名被直连先放行、拦不住
- 新增 `AD_WHITELIST_DOMAINS` 广告白名单机制（生成的直连规则排在所有拦截规则之前）
- 自动选择 / 负载均衡 / 国家组加 `exclude-filter: 直连`，防止直连伪节点被 url-test 选出
- 修复 `NODE_FILTER_*` 全部 13 处写坏的量词 `{2|}` → `{1,2}`
- FCM 去掉 `selected: '直连'`，不再默认直连
- 新增 `override.yaml`：规则层 YAML 覆写（47 个 rule-providers + 3 条 prepend-rules），providers 段由脚本从 override.js 自动生成、保持一致
- 已用 node 实跑 main() 验证：51 个分组、47 个 rule-providers、60 条规则，顺序与排除项符合预期
