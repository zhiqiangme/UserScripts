# 淘宝天猫商品页验证码弹窗关闭助手

[GitHub 安装](https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/taobao-popup-closer/taobao-popup-closer.user.js) · [反馈问题](https://github.com/zhiqiangme/UserScripts/issues)

安装后刷新已打开的商品页即可。脚本只在 `item.taobao.com/item.htm` 和 `detail.tmall.com/item.htm` 的 HTTPS 顶层页面运行，无需配置。

当验证码弹窗出现时，脚本会点击右上角的 **×**。如果有多个弹窗重叠，脚本会等上一层消失后再关闭下一层。每个弹窗只尝试一次，找不到对应的关闭图标时保留原样。脚本不会刷新页面。

关闭弹窗后，商品详情等需要验证才能加载的内容可能仍然缺失。如需手动验证，可在 Tampermonkey 中暂时停用本脚本，再刷新商品页。

## 识别方式与隐私

脚本在商品页中核对弹窗容器、验证码框架的网址和关闭图标的资源路径，只点击当前能点到的图标。网站更换图标或调整结构后可能无法识别。

脚本不读取框架内的图片，不填写或提交验证码，不保存数据，也不主动发送网络请求。反馈兼容问题时请遮挡个人信息，避免粘贴带有验证参数的完整网址。
