# UserScripts

一组可以独立安装的浏览器用户脚本。选择需要的脚本即可，无需下载整个仓库。

| 脚本 | 适用网站 | 功能 | 版本 | 安装 |
| --- | --- | --- | --- | --- |
| [网址净化助手](scripts/url-cleaner/README.md) | 淘宝、天猫、哔哩哔哩、Google 搜索 | 精简商品、搜索、店铺、个人中心、购物车、订单、物流、B 站视频与个人空间和 Google 搜索链接 | 1.5.0 | [Greasy Fork](https://greasyfork.org/zh-CN/scripts/611356) · [GitHub](https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/url-cleaner.user.js) |
| [弹窗清理助手](scripts/popup-cleaner/README.md) | 淘宝、天猫的首页、商品、搜索、购物车、已买到、收藏等页面 | 遇到可关闭的验证码弹窗，或淘宝首页的超值好物精选、红包过期提醒弹窗时限次刷新 | 1.5.0 | [Greasy Fork](https://greasyfork.org/zh-CN/scripts/612336) · [GitHub](https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/popup-cleaner/popup-cleaner.user.js) |

![网址净化助手处理同一商品链接的两种结果](scripts/url-cleaner/assets/example.png)

![弹窗清理助手处理淘宝验证码弹窗的前后对比效果](scripts/popup-cleaner/assets/example.png)

## 安装

1. 安装并启用 [Tampermonkey](https://www.tampermonkey.net/)、[Violentmonkey](https://violentmonkey.github.io/)（暴力猴）或 [ScriptCat](https://docs.scriptcat.org/)（脚本猫）。
2. 从上表选择对应的 Greasy Fork（进入页面后点击“安装此脚本”）或 GitHub 链接安装。在脚本管理器中核对站点和权限后确认安装。
3. 刷新目标网页。支持设置的脚本可通过浏览器工具栏中的脚本管理器菜单调整。

同一脚本只需选择一个渠道安装。

## 隐私与反馈

网址净化助手在本地处理链接，只持久保存功能开关。脚本不读取剪贴板，不上传浏览记录，不插入广告或返利链接。点击复制命令时才写入剪贴板。

弹窗清理助手在当前标签页的会话存储中按栏目、商品 ID 或搜索词与页码的组合摘要记录刷新次数，不保存明文搜索词、购物车内容或订单号，也不读取验证码框架内的内容。刷新会重新请求当前网页，未保存的选择可能重置。

[反馈问题](https://github.com/zhiqiangme/UserScripts/issues/new/choose)时，请提供浏览器、脚本管理器和脚本版本，以及能复现问题的操作步骤。请用示例值替换网址中的跟踪标识、令牌等私人信息。

## 开发和测试

使用 Node.js 24 或更新版本和本机 Chrome。以下依赖仅用于开发测试。

```powershell
npm ci
npm test
```

如需使用本机 Edge，先执行 `$env:BROWSER = 'msedge'`。测试在独立浏览器中模拟页面响应和油猴接口，不访问真实商品，不修改系统剪贴板。GitHub Actions 在推送和拉取请求时运行 Chrome 测试。

## 版本与发布

在 [GitHub Releases](https://github.com/zhiqiangme/UserScripts/releases) 可以下载历史版本的 `.user.js`。安装文件仍使用脚本声明的自动更新地址。

每个脚本单独维护版本。发布新版时修改脚本头中的 `@version`，并同步更新上表。脚本目录使用小写英文、数字、连字符或下划线，每个目录只放一个同样命名规则的 `.user.js` 安装文件。

推送到 `main` 后，GitHub Actions 在测试通过后为未发布的脚本版本创建标签和 Release。例如，`url-cleaner-v1.1.0` 对应的发布标题是“网址净化助手 v1.1.0”。新标签指向本次通过测试的提交，说明按脚本汇总自上个正式版以来的变化。

仅修改文档不会重复发布。已发布的版本号不可用于替换安装文件。需要重试时可在 Actions 中从 `main` 手动运行工作流。Greasy Fork 通过独立的推送 Webhook 同步，不等待 GitHub 测试完成。

源码和文档采用 [MIT 许可证](LICENSE)。
