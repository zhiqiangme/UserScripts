**网址净化助手** 会精简淘宝、天猫、哔哩哔哩（B 站）和 Google 搜索的常用链接。查订单时保留订单号，搜索时保留关键词、视图和筛选条件，分享视频时保留分 P 和播放时间。分享商品时可以选择是否保留颜色或尺寸。

[Greasy Fork 安装页](https://greasyfork.org/zh-CN/scripts/611356) · [项目主页](https://github.com/zhiqiangme/UserScripts) · [反馈问题](https://github.com/zhiqiangme/UserScripts/issues)

![同一商品的原始链接、保留规格链接和仅商品 ID 链接](https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/assets/example.png)

## 如何使用

安装后刷新已打开的淘宝、天猫、B 站或 Google 搜索页面。脚本自动精简地址栏和页面中符合条件的链接，包括滚动加载的商品、视频卡片和搜索标签。净化地址栏时不会重新加载页面，也不会新增浏览历史记录。

打开商品详情页，点击 Tampermonkey 图标，选择 **复制商品链接（保留规格）** 或 **复制商品链接（仅商品 ID）**。复制命令只改变剪贴板内容。无法安全处理当前网址时，菜单不显示这两条命令。

## 菜单设置

- **自动净化地址栏**　关闭后，地址栏保留完整参数，商品页仍可手动复制精简链接。
- **自动净化网页链接**　关闭后，脚本不再改写网页中的视频、商品和导航链接。
- **保留商品规格**　仅影响商品详情链接。关闭后，自动净化时移除 `skuId`，打开链接时可能显示默认规格。

点击选项可切换状态，选择 **恢复默认设置** 可重新开启全部选项。设置对当前页面立即生效，其他已打开的标签页刷新后生效。

切换设置时，脚本会尽可能恢复本页中由它改写的原始链接。原始值仅保存在当前页面内存中。刷新、离开页面或通过已经去掉 SKU 的链接打开商品后，脚本无法找回丢失的规格。

## 适用范围

### B 站

脚本只处理主站、个人空间、搜索、动态和直播中匹配的浏览链接。移除 `trackid`、`track_id`、`spm_id_from`、`from_spmid`、`vd_source` 以及分享来源和会话字段（`share_from`、`share_medium`、`share_plat`、`share_session_id`、`share_source`、`share_tag`）。只有普通视频和个人空间会去掉末尾多余的斜杠。

- **普通视频**支持 `www.bilibili.com/video/BV…` 和 `/video/av…`。只有当 `bvid` 与路径中的 BV 号完全一致时，才会去掉这个重复参数。分 P（`p`）、播放时间（包括 `t=0.9` 这样的小数秒）和评论锚点都会保留。
  - 原链接 `https://www.bilibili.com/video/BV18CynzzECn/?spm_id_from=demo&bvid=BV18CynzzECn&t=0.9`
  - 精简后 `https://www.bilibili.com/video/BV18CynzzECn?t=0.9`
- **个人空间**支持 `space.bilibili.com/<UID>` 主页以及动态、投稿、合集和系列、收藏夹、追番追剧、关注、粉丝和空间搜索等栏目。保留合集类型（`type`）、收藏夹编号（`fid`）、收藏夹类型（`ftype`）、筛选、分页、搜索词和锚点。空间设置等未列入的子路径保持原样。
  - 原链接 `https://space.bilibili.com/123456?spm_id_from=demo`
  - 精简后 `https://space.bilibili.com/123456`
- **站内搜索**（`search.bilibili.com`）支持综合、视频、番剧、影视、直播、专栏和用户搜索。额外移除 `from_source` 和 `search_source`，保留关键词、排序、时长、分区和分页。
  - 原链接 `https://search.bilibili.com/all?keyword=A%20B&from_source=web_dynamic_tag&spm_id_from=demo`
  - 精简后 `https://search.bilibili.com/all?keyword=A%20B`
- **动态、专栏和话题**支持 `t.bilibili.com` 动态首页和数字详情页，以及主站的 `/opus/…`、`/read/home`、`/read/cv…`、`/v/topic/detail`，保留话题编号和评论定位。
- **番剧和影视**支持剧集（`ep`）、整季（`ss`）、详情（`md`），以及番剧、国创、电影、电视剧、综艺和纪录片的频道与索引。保留选集、时间点和锚点中的筛选条件。
- **首页和列表**支持主站首页、分区、热门、每周必看、入站必刷、排行榜、历史记录、稍后再看和收藏夹播放页。保留周刊期数、列表中选中的视频和播放进度。
- **直播**（`live.bilibili.com`）支持直播首页、数字房间号和分区页，额外移除 `live_from`、`session_id`、`launch_id`，保留分区编号、直播类型等其他参数。

带有已识别的签名（包括 `w_rid`、`wts`）、授权或回跳参数的链接会整条跳过。脚本不展开 `b23.tv` 短链，也不改写活动页、支付页或接口地址。

### Google 搜索

在 `www.google.com`、`www.google.com.hk`、`www.google.com.tw` 和 `www.google.co.jp` 的 `/search` 页面上，脚本只清理已确认的追踪、会话、视口和已知入口参数（如 `sca_esv`、`sxsrf`、`ei`、`sei`、`ved`、`oq`、`uact`、`gs_lcrp`、`gs_lp`、`gs_lcp`、`gs_l`、`sclient`、`aqs`、`sourceid`、`client`、`rlz`、`iflsig`、`biw`、`bih`、`dpr`、`sa`、`fbs`、`sstk`、`cshid`、`opi` 以及 `source=hp`、`source=lnms`、`source=lnt`）。搜索词的原始编码（`q`）、视图与标签（`udm`、`tbm`）、时间及高级筛选（`tbs`）、分页（`start`）、语言地区和图片预览锚点（`#sv=...`）都会保留。

- 原链接 `https://www.google.com/search?q=%E6%B7%98%E5%AE%9D&sca_esv=demo&sxsrf=sample&ei=demo`
- 精简后 `https://www.google.com/search?q=%E6%B7%98%E5%AE%9D`

为避免影响会话和交互，遇到 AI 模式（`udm=50`）、人机验证豁免（`google_abuse`）、识图会话（`gsessionid`、`vsrid`、`lsessionid`、`lns_surface`）、手气不错（`btnI`）以及多账号（`authuser`）等认证或签名参数时，整条链接保持原样。脚本不运行在 `/sorry/index` 或其他 Google 服务页面，也不修改外链的 `ping` 属性和 `/goto` 跳转地址。

### 淘宝、天猫的订单与个人中心

以下查看页面只移除 `spm`，保留订单号、物流编号、分页、筛选和锚点。精简后的链接仍可能包含个人信息，请勿公开分享订单或物流链接。

- [已买到的商品](https://buyertrade.taobao.com/trade/itemlist/list_bought_items.htm)、淘宝订单详情、物流详情。订单详情仅匹配 `trade.taobao.com/trade/detail/trade_order_detail.htm`，并要求存在唯一的纯数字 `biz_order_id`。
- [我的淘宝](https://i.taobao.com/my_itaobao)、[收藏夹](https://i.taobao.com/my_itaobao/itao-tool/collect)、[足迹](https://i.taobao.com/my_itaobao/itao-tool/footMark)、[优惠券](https://i.taobao.com/my_itaobao/coupon)、[关注店铺](https://i.taobao.com/my_itaobao/subscription)、[买过的店](https://i.taobao.com/my_itaobao/boughtshops)，以及部分评价、淘金币和帮助中心页面。

[购物车](https://cart.taobao.com/)、[cart.htm 入口](https://cart.taobao.com/cart.htm) 和天猫购物车还会移除 `from=mini`、`ad_id`、`am_id`、`cm_id` 和 `pm_id`，保留其他来源值和原始路径。

### 搜索、店铺与频道

以下页面只清理 `spm`、`scm`、`scm_id`、`scm-url`、`pvid` 和 `utparam`。保留搜索词的原始编码、排序、价格区间、分类、分页和其他参数。

- 淘宝和天猫首页、淘宝商品和店铺搜索、天猫搜索结果。
- 数字店铺域名的首页，店铺的 `index.htm`、`search.htm`、分类页、店铺展示页和部分自定义页面。
- 天猫超市、聚划算、淘抢购、直播、排行榜等部分频道，以及部分淘宝海外站和移动端页面。

例如，`https://s.taobao.com/search?spm=demo&q=book&sort=sale-desc&s=44` 会精简为 `https://s.taobao.com/search?q=book&sort=sale-desc&s=44`。

### 商品详情链接

- `item.taobao.com/item.htm` 和 `detail.tmall.com/item.htm` 默认保留数字形式的 `id`、`skuId` 和页面锚点。切换规格时，脚本以网址变化为准，无法读取只在界面中变更的规格。
- 缺失或重复的商品 ID、异常 SKU 会使链接保持原样。
- **特殊优惠仍可能受影响。** 符合净化条件的商品详情链接会删除其余查询参数。需要完整保留活动或来源信息时，请在打开原始链接前关闭两项自动净化功能。

### 跳过的链接

- 不处理登录、提交订单、付款和退款等操作页。遇到可识别的签名、授权、回跳、优惠券、预售或活动参数，整条链接保持原样。
- 页面内只修改普通链接的 `href`，跳过内嵌框架和下载链接。短链接、点击时临时生成的跳转地址，以及页面加载时已经发出的网络请求不在处理范围内。

## 权限与隐私

脚本通过油猴菜单提供开关和复制操作，监听网址变化，并在脚本管理器中保存三个布尔设置。复制时只写入选定的链接，不读取剪贴板。脚本不向其他服务发送网址。“问题反馈”会打开 GitHub Issues 页面。
