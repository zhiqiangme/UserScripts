# UserScripts

一组可以独立安装的浏览器用户脚本。选择需要的脚本即可，无需下载整个仓库。

| 脚本 | 适用网站 | 功能 | 版本 | 安装 |
| --- | --- | --- | --- | --- |
| [网址净化助手](scripts/url-cleaner/README.md) | 淘宝、天猫 | 精简商品链接及淘宝首页、购物车、已买到的商品和收藏夹网址 | 1.1.0 | [Greasy Fork](https://greasyfork.org/zh-CN/scripts/611356) · [GitHub](https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/url-cleaner.user.js) |

![网址净化助手处理同一商品链接的两种结果](scripts/url-cleaner/assets/example.png)

## 安装

1. 安装并启用 [Tampermonkey](https://www.tampermonkey.net/)。
2. 选择一个安装渠道。推荐打开 Greasy Fork 页面并点击“安装此脚本”，也可通过 GitHub 直接安装。在脚本管理器中核对站点和权限后确认安装。
3. 刷新目标网页，点击浏览器工具栏中的 Tampermonkey 图标调整设置。

两个渠道提供同一份脚本，任选其一即可。已通过 GitHub 安装的用户无需重新安装。

## 隐私与反馈

网址净化助手在本地处理链接，只持久保存功能开关。脚本不读取剪贴板，不上传浏览记录，不插入广告或返利链接。点击复制命令时才写入剪贴板。

[反馈问题](https://github.com/zhiqiangme/UserScripts/issues/new/choose)时，请提供浏览器、脚本管理器和脚本版本，以及能复现问题的操作步骤。请用示例值替换网址中的跟踪标识、令牌等私人信息。

## 开发和测试

使用 Node.js 24 或更新版本和本机 Chrome。以下依赖仅用于开发测试。

```powershell
npm ci
npm test
```

如需使用本机 Edge，先执行 `$env:BROWSER = 'msedge'`。测试在独立浏览器中模拟页面响应和油猴接口，不访问真实商品，不修改系统剪贴板。GitHub Actions 在推送和拉取请求时运行 Chrome 测试。

各脚本独立维护版本号，源码和文档采用 [MIT 许可证](LICENSE)。
