# clash-rules — Mihomo 覆写规则（自维护）

个人用的 Mihomo（Clash Meta）覆写配置仓库，专门维护分流分组、规则集与广告拦截。

## 文件

| 文件 | 说明 |
|---|---|
| `override.js` | **主版本**：完整 JS 覆写脚本（分组、DNS、hosts、规则全在这里），客户端里用这个 |
| `override.yaml` | YAML 覆写（仅规则层）：全部 rule-providers + 优先规则（prepend-rules），给支持 YAML Merge 的客户端用；与 JS 有分歧时以 JS 为准 |
| `CHANGELOG.md` | 每次改动的记录 |

## 广告拦截结构（2026-12-01 更新）

规则命中顺序（从先到后）：

1. **应用专项拦截** `APP_AD_RULES`——按 App 点名拦截，必须排在 cn 直连规则之前，否则被直连先放行
   - 红果短剧（`com.phoenix.read`）：拦穿山甲 SDK（`pangolin` 关键词）、素材域 `pglstatp-toutiao.com`、广告签名域 `-ad-sign.byteimg.com`、跳转 `zlink.ugsdk.cn`
2. **广告大表**：`anti_ad`（anti-AD 中文区大表，mrs）+ `category-ads`（bett），在 RULES 里前置到 `geolocation-cn`/`cn` 直连之前
   - **广告白名单** `AD_WHITELIST_DOMAINS`（override.js 顶部）：误伤时把域名填这里。非空时广告拦截整体放进 `sub-rules`，白名单域名命中 `PASS` 跳过拦截，**继续按正常规则分流**（国内照样直连、海外照样走代理）
3. 其余服务分流规则

### 红果拦截的注意事项

- 开屏、插播广告走穿山甲，拦掉上面几个域名基本就没了
- 「看广告得金币 / 解锁集数」的激励广告会加载失败，领不到奖励——要薅金币就把红果那条规则注释掉
- 红果自家 API 下发的广告走 `*.snssdk.com`（路径带 `/api/ad/`），域名层拦不了，需要 MITM，本仓库不做
- **红线**：`snssdk.com`、`zijieapi.com`、`fqnovel.com`、`pstatp.com`、`byteimg` 整域不能拦，正片和主 API 走这些域名

### 给新 App 加专项拦截

1. 抓包或查社区规则集，确认该 App 的广告 SDK 域名（穿山甲 `pangolin`、优量汇 `gdt`、百度 `mobads` 等）
2. 在 `APP_AD_RULES` 里加一条 `AND,((PROCESS-NAME,包名),(OR,(...域名条件...))),REJECT`
3. 同步更新 `override.yaml` 的 prepend-rules 和 CHANGELOG

## 相对原始模板的其他改动

- 手动选择 / 自动选择 / 负载均衡 / 其他 用 `exclude-filter: ^🇨🇳 直连 \|` 精确排除注入的直连伪节点（不会误伤机场的「香港直连」真节点）
- 地区组统一一套正则：香港 / 日本 / 美国 / 新加坡 / 台湾 / 韩国 / 其他（其他 = 排除以上全部地区）；原 13 个无人引用的「XX节点」组已删除
- 垃圾节点过滤同时作用于 proxy-providers 与订阅内联节点
- DNS：全部国内规则集走国内加密 DNS；海外 DoH 挂「自动选择」；带 sniffer
- Discord 独立分组：规则集 + 进程兜底（语音 UDP 只能靠进程识别）
- FCM 默认直连（mtalk.google.com 国内可直连，走代理长连接易失败/本地拒绝），googlefcm 走国内 DNS 解析，DNS 关闭 IPv6 防 GMS 解析到不可达 IPv6

## 已知取舍

- 过滤器大量使用预查/后顾（`(?<!...)` 等），需要 Mihomo（regexp2）或 Stash；老 Clash 内核会编译失败
- 地区正则不再用单字（坡/台/美/港），只写全称 / 城市 / 国旗 / 带边界的缩写；节点名只有单字（如「港01」）的会落进「其他」，需要时在 `REGIONS` 里补
- Discord **桌面端不走 Windows 系统代理**（尤其启动时的更新检查），且语音是 UDP，HTTP 系统代理转发不了：不开 TUN 时网页版正常、客户端卡「检查更新」属客户端行为，规则层解决不了，建议开 TUN（或用 Proxifier 只代理 Discord 进程）
- 所有分组带 `empty-fallback: REJECT`：订阅整体加载失败时会全网 REJECT，看起来像断网，先查订阅再查规则

## 同步到 GitHub

已同步到 GitHub 公开仓库：[LTctfer/clash-rules](https://github.com/LTctfer/clash-rules)（2026-11-19 建仓，私有起步，当晚应要求改为公开以便客户端 URL 导入）。后续改动在本地提交后 `git push` 即可。

客户端 URL 导入 override.js（任选其一）：
- `https://raw.githubusercontent.com/LTctfer/clash-rules/main/override.js`
- `https://cdn.jsdelivr.net/gh/LTctfer/clash-rules@main/override.js`（jsDelivr 缓存，更新可能延迟数小时）
