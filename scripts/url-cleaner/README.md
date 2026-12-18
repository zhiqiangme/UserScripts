**网址净化助手** 会精简哔哩哔哩（B 站）视频链接、淘宝和天猫的商品网址，以及淘宝首页、购物车、已买到的商品和收藏夹链接。分享视频时保留分 P 和播放时间，分享商品时可以选择是否保留颜色或尺寸。

[Greasy Fork 安装页](https://greasyfork.org/zh-CN/scripts/611356) · [项目主页](https://github.com/zhiqiangme/UserScripts) · [反馈问题](https://github.com/zhiqiangme/UserScripts/issues)

![同一商品的原始链接、保留规格链接和仅商品 ID 链接](https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/assets/example.png)

## 如何使用

安装后刷新已打开的淘宝、天猫或 B 站页面。脚本自动精简地址栏和页面中符合条件的链接，包括滚动加载的商品和视频卡片。净化地址栏时不会重新加载页面，也不会新增浏览历史记录。

打开商品详情页，点击 Tampermonkey 图标，选择 **复制商品链接（保留规格）** 或 **复制商品链接（仅商品 ID）**。复制命令只改变剪贴板内容。无法安全处理当前网址时，菜单不显示这两条命令。

## 菜单设置

- **自动净化地址栏**　关闭后，地址栏保留完整参数，商品页仍可手动复制精简链接。
- **自动净化网页链接**　关闭后，脚本不再改写网页中的视频、商品和导航链接。
- **保留商品规格**　仅影响商品详情链接。关闭后，自动净化时移除 `skuId`，打开链接时可能显示默认规格。

点击选项可切换状态，选择 **恢复默认设置** 可重新开启全部选项。设置对当前页面立即生效，其他已打开的标签页刷新后生效。

切换设置时，脚本会尽可能恢复本页中由它改写的原始链接。原始值仅保存在当前页面内存中。刷新、离开页面或通过已经去掉 SKU 的链接打开商品后，脚本无法找回丢失的规格。

## 适用范围

### B 站视频链接

在 `www.bilibili.com` 上，脚本会精简 `/video/BV…` 和 `/video/av…` 视频链接，去掉末尾的斜杠和 `trackid`、`spm_id_from`、`vd_source`。分 P（`p`）、播放时间（`t`）、其他参数和评论锚点都会保留。带有已识别的签名、授权或回跳参数的链接会整条跳过。

- 原链接 `https://www.bilibili.com/video/BV1U8mQz8EBr/?trackid=demo`
- 精简后 `https://www.bilibili.com/video/BV1U8mQz8EBr`

### 淘宝导航链接

以下页面会移除 `spm`，保留分页、筛选、页面锚点和其他未列出的参数。购物车的两个入口都会保留各自的路径，并移除 `from=mini`、`ad_id`、`am_id`、`cm_id` 和 `pm_id`。

- [购物车](https://cart.taobao.com/)（也支持 [cart.htm 入口](https://cart.taobao.com/cart.htm)）
- [已买到的商品](https://buyertrade.taobao.com/trade/itemlist/list_bought_items.htm)
- [收藏夹](https://i.taobao.com/my_itaobao/itao-tool/collect)
- [淘宝首页](https://www.taobao.com/)

### 商品详情链接

- `item.taobao.com/item.htm` 和 `detail.tmall.com/item.htm` 默认保留数字形式的 `id`、`skuId` 和页面锚点。切换规格时，脚本以网址变化为准，无法读取只在界面中变更的规格。
- 跳过内嵌框架、常见登录和交易子域名、下载链接、缺失或重复的商品 ID、异常 SKU，以及识别出的签名、授权、优惠券、预售和活动链接。
- **特殊优惠仍可能受影响。** 符合净化条件的商品详情链接会删除其余查询参数。需要完整保留活动或来源信息时，请在打开原始链接前关闭两项自动净化功能。
- 页面内只修改普通链接的 `href`。短链接、点击时临时生成的跳转地址，以及页面加载时已经发出的网络请求不在处理范围内。

## 权限与隐私

脚本通过油猴菜单提供开关和复制操作，监听网址变化，并在脚本管理器中保存三个布尔设置。复制时只写入选定的链接，不读取剪贴板。脚本不向其他服务发送网址。“问题反馈”会打开 GitHub Issues 页面。
