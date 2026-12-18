const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright-core');

const script = readFileSync(join(__dirname, '../scripts/taobao-popup-closer/taobao-popup-closer.user.js'), 'utf8');
const product = 'https://detail.tmall.com/item.htm?id=123&skuId=456';
const icon = 'https://gw.alicdn.com/tfs/TB1QZN.CYj1gK0jSZFuXXcrHpXa-200-200.png';
const frame = 'https://h5api.m.tmall.com//h5/demo/1.0/_____tmd_____/punish?sample=1';
const popup = `<div class="J_MIDDLEWARE_FRAME_WIDGET"><img src="${icon}"><iframe src="${frame}"></iframe></div>`;
let browser;
before(async () => { browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' }); });
after(async () => { await browser?.close(); });

async function open(t, html, url = product, expectedLoads = 1) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let loads = 0;
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
        assert.equal(loads, expectedLoads);
    });
    // 保留商品页和跨域框架的关系，所有资源只用本地模拟响应。
    await page.route('**/*', route => {
        if (!route.request().isNavigationRequest() || route.request().frame() !== page.mainFrame()) {
            return route.fulfill({ contentType: 'text/html', body: '' });
        }
        loads++;
        // 重新加载时也注入脚本，让浏览器实际执行 reload，超过预期次数则中止循环。
        if (loads > expectedLoads) return route.fulfill({ contentType: 'text/html', body: '' });
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `
            <style>
                .J_MIDDLEWARE_FRAME_WIDGET { position:fixed; inset:0; z-index:2147483647 }
                img { position:absolute; top:24px; left:336px; width:15px; height:15px; z-index:1; cursor:pointer }
                iframe { width:375px; height:665px; border:0 }
            </style>
            <script>
                window.loadNumber = ${loads};
                document.addEventListener('click', () => { throw new Error('不应模拟点击'); });
                document.addEventListener('DOMContentLoaded', () => {
                    ${loads > 1 ? script : ''}
                });
            </script>
            <body>${html}</body>` });
    });
    await page.goto(url);
    await page.evaluate(script);
    return page;
}

async function afterPaint(page) {
    await page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

test('天猫三层弹窗只刷新一次，保留网址，再次出现时留给用户操作', async t => {
    const page = await open(t, popup.repeat(3), product, 2);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    assert.equal(page.url(), product);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'reload');
    assert.equal(await page.locator('iframe').count(), 3);
});

test('淘宝延迟插入的弹窗显示后才刷新', async t => {
    const page = await open(t, '', 'https://item.taobao.com/item.htm?id=123', 2);
    await page.evaluate(html => { document.body.innerHTML = html; },
        popup.replace('<div', '<div hidden id="stay"').replace('m.tmall.com', 'm.taobao.com'));
    await afterPaint(page);
    await page.evaluate(() => { document.querySelector('#stay').hidden = false; });
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
});

test('换规格不重复刷新，访问另一商品有独立次数', async t => {
    const page = await open(t, popup, product, 5);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await page.goto(product.replace('456', '789'));
    await afterPaint(page);
    assert.equal(await page.evaluate(() => window.loadNumber), 3);
    await page.goto(product.replace('123', '234'), { waitUntil: 'commit' });
    await page.waitForFunction(() => window.loadNumber === 5, null, { timeout: 3000 });
    await afterPaint(page);
});

test('出现访问异常提示时保留页面', async t => {
    const page = await open(t, '<p>访问异常提示</p>' + popup);
    assert.equal(await page.locator('p').innerText({ timeout: 1000 }), '访问异常提示');
    await afterPaint(page);
});

test('商品 ID 不明确时不刷新', async t => {
    await afterPaint(await open(t, popup, product + '&id=234'));
});

test('无法记录刷新次数时不刷新', async t => {
    const page = await open(t, '');
    await page.evaluate(html => {
        Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('禁止存储'); } });
        document.body.innerHTML = html;
    }, popup);
    await afterPaint(page);
});

test('普通弹窗、伪装地址、不同图标和没有关闭按钮的验证均不操作', async t => {
    const page = await open(t, [
        popup.replace('J_MIDDLEWARE_FRAME_WIDGET', 'customer-service'),
        popup.replace(frame, 'https://h5api.m.tmall.com/login?next=/_____tmd_____/punish'),
        popup.replace('tmall.com', 'tmall.com.example.org'),
        popup.replace(icon, 'https://gw.alicdn.com/submit.png'),
        popup.replace(`<img src="${icon}">`, ''),
    ].join(''));
    // 逐层移除遮挡，确保每个反例都曾位于最前方。
    for (let i = 0; i < 5; i++) {
        await afterPaint(page);
        await page.evaluate(() => document.body.lastElementChild.remove());
    }
});

test('商品详情以外的页面不操作', async t => {
    for (const url of ['https://detail.tmall.com/item.htm/other?id=123', 'https://login.taobao.com/item.htm?id=123']) {
        const page = await open(t, popup, url);
        await afterPaint(page);
    }
});
