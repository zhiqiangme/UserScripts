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

async function open(t, html, url = product) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let loads = 0;
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
        assert.equal(loads, 1);
    });
    // 保留商品页和跨域框架的关系，所有资源只用本地模拟响应。
    await page.route('**/*', route => {
        if (route.request().url() !== url) return route.fulfill({ contentType: 'text/html', body: '' });
        loads++;
        return route.fulfill({ contentType: 'text/html', body: `
            <style>
                .J_MIDDLEWARE_FRAME_WIDGET { position:fixed; inset:0; z-index:2147483647 }
                img { position:absolute; top:24px; left:336px; width:15px; height:15px; z-index:1; cursor:pointer }
                iframe { width:375px; height:665px; border:0 }
            </style>
            <script>
                window.clicks = [];
                document.addEventListener('click', event => {
                    clicks.push(event.target.parentElement.id || event.target.tagName);
                    if (event.target.matches('.J_MIDDLEWARE_FRAME_WIDGET > img') && !event.target.closest('#stay')) {
                        event.target.parentElement.remove();
                    }
                });
            </script>
            <body>${html}</body>` });
    });
    await page.goto(url);
    await page.evaluate(script);
    return page;
}

async function clicksAfterPaint(page) {
    return page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.clicks)))));
}

test('天猫多个验证码弹窗按从上到下的顺序关闭，保留商品规格和其他弹窗', async t => {
    const layers = ['bottom', 'middle', 'top'].map(id => popup.replace('<div', `<div id="${id}"`));
    const page = await open(t, '<button aria-label="关闭">×</button>' + layers.join(''));
    await page.waitForFunction(() => clicks.length === 3, null, { timeout: 3000 });
    assert.deepEqual(await clicksAfterPaint(page), ['top', 'middle', 'bottom']);
    assert.equal(page.url(), product);
    assert.equal(await page.locator('iframe').count(), 0);
});

test('淘宝延迟插入、先隐藏后显示，关闭无响应时只点击一次', async t => {
    const page = await open(t, '', 'https://item.taobao.com/item.htm?id=123');
    await page.evaluate(html => { document.body.innerHTML = html; },
        popup.replace('<div', '<div hidden id="stay"').replace('m.tmall.com', 'm.taobao.com'));
    assert.deepEqual(await clicksAfterPaint(page), []);
    await page.evaluate(() => { document.querySelector('#stay').hidden = false; });
    assert.deepEqual(await clicksAfterPaint(page), ['stay']);
    await page.evaluate(() => document.body.append('商品信息更新'));
    assert.deepEqual(await clicksAfterPaint(page), ['stay']);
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
        assert.deepEqual(await clicksAfterPaint(page), []);
        await page.evaluate(() => document.body.lastElementChild.remove());
    }
});

test('商品详情以外的页面不操作', async t => {
    for (const url of ['https://detail.tmall.com/item.htm/other', 'https://login.taobao.com/item.htm']) {
        const page = await open(t, popup, url);
        assert.deepEqual(await clicksAfterPaint(page), []);
    }
});
