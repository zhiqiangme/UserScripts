# 淘宝天猫商品页验证码弹窗关闭助手

[GitHub 安装](https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/taobao-popup-closer/taobao-popup-closer.user.js) · [反馈问题](https://github.com/zhiqiangme/UserScripts/issues)

安装后刷新已打开的商品页即可。脚本只在 `item.taobao.com/item.htm` 和 `detail.tmall.com/item.htm` 的 HTTPS 顶层页面运行，无需配置。

从 1.1.0 起，脚本遇到带关闭图标的验证码弹窗时，会按当前网址刷新页面一次，取消了模拟点击。刷新会保留网址里的商品和规格参数，尚未写入网址的选择可能重置。

同一标签页内，同一商品最多自动刷新一次。叠加多个弹窗或更换规格都不会增加次数。如果刷新后仍有验证码，请手动处理。页面已经显示“访问异常提示”时，脚本不会自动刷新。刷新不能保证恢复被限制的商品详情。

## 识别方式与隐私

脚本在商品页中核对弹窗容器、验证码框架的网址和关闭图标的资源路径，确认图标可见且未被遮挡后才处理。网站更换图标或调整结构后可能无法识别。

为防止循环刷新，脚本在当前站点的 `sessionStorage` 中按商品 ID 保存刷新标记。无法识别唯一的商品 ID 或会话存储不可用时，脚本保留页面原状。

刷新会重新请求当前网页。脚本不读取验证码图片，不填写或提交验证码，也不向第三方发送数据。反馈兼容问题时请遮挡个人信息，避免粘贴带有验证参数的完整网址。
