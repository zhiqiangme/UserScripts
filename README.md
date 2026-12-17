# UserScripts

每个脚本放在独立目录中，直接安装对应的 `.user.js` 文件即可，无需构建。

| 脚本 | 功能 | 文件 |
| --- | --- | --- |
| [网址净化助手](scripts/url-cleaner/README.md) | 精简淘宝、天猫商品链接，按需保留规格 | [url-cleaner.user.js](scripts/url-cleaner/url-cleaner.user.js) |

## 本地安装

1. 在浏览器中打开 Tampermonkey 管理面板，选择新建脚本。
2. 用对应 `.user.js` 文件的全部内容替换编辑器模板，按 `Ctrl+S` 保存。
3. 确认脚本已启用，刷新已打开的目标页面。手动安装后，更新时用新版文件内容覆盖原脚本即可。

## 开发测试

浏览器测试使用 Node.js、Playwright Core 和本机 Chrome。只运行油猴脚本时无需安装测试依赖。

```powershell
npm install --no-save --package-lock=false playwright-core
node --test tests/url-cleaner.test.cjs
```

使用 Edge 测试时，在运行测试之前设置 `$env:BROWSER = 'msedge'`。测试在本机模拟网页响应、油猴菜单和剪贴板接口，不会访问真实商品或改写系统剪贴板。
