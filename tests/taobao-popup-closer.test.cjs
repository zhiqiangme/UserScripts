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
const search = 'https://s.taobao.com/search?page=1&q=%E6%B5%8B%E8%AF%95%20RS485&tab=all';
const searchPopup = popup.replace(frame, 'https://h5api.m.taobao.com//h5/mtop.trade.querybagcount/1.0/_____tmd_____/punish');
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
    // 保留顶层页面和跨域框架的关系，所有资源只用本地模拟响应。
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

test('淘宝搜索页识别购物车数量接口的弹窗，保留完整网址且不存明文搜索词', async t => {
    assert.match(script, /^\/\/ @match\s+https:\/\/s\.taobao\.com\/search\*$/m);
    const page = await open(t, searchPopup.repeat(2), search, 2);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    assert.equal(page.url(), search);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'reload');
    const markers = await page.evaluate(() => Object.entries(sessionStorage));
    assert.equal(markers.length, 1);
    assert.doesNotMatch(JSON.stringify(markers), /测试|RS485|%E6%B5%8B/);
});

test('同一搜索词的默认页和第一页共用次数，原地翻页和换词各可刷新一次', async t => {
    const page = await open(t, searchPopup, search, 5);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await page.goto('https://s.taobao.com/search?q=测试+RS485&sort=sale-desc&spm=demo');
    await afterPaint(page);
    assert.equal(await page.evaluate(() => window.loadNumber), 3);

    const secondPage = search.replace('page=1', 'page=2');
    for (const [url, load] of [[secondPage, 4], [secondPage.replace('RS485', 'USB'), 5]]) {
        await page.evaluate(({ url, html }) => {
            history.pushState(null, '', url);
            document.body.innerHTML = html;
        }, { url, html: searchPopup });
        await page.waitForFunction(n => window.loadNumber === n, load, { timeout: 3000 });
        await afterPaint(page);
        assert.equal(page.url(), url);
    }
});

test('搜索页计算刷新标记期间关闭弹窗，不刷新也不消耗次数', async t => {
    const page = await open(t, '', search);
    await page.evaluate(html => {
        crypto.subtle.digest = async () => {
            document.querySelector('.J_MIDDLEWARE_FRAME_WIDGET').remove();
            return new ArrayBuffer(32);
        };
        document.body.innerHTML = html;
    }, searchPopup);
    await afterPaint(page);
    assert.equal(await page.locator('iframe').count(), 0);
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
});

test('搜索词或页码不明确、切换到非搜索路径时不刷新', async t => {
    const page = await open(t, '', search);
    for (const path of ['/search?page=1', '/search?q=+', '/search?q=a&q=b', '/search?q=a&page=0',
        '/search?q=a&page=1.5', '/search?q=a&page=1&page=2', '/search/other?q=a']) {
        await page.evaluate(({ path, html }) => {
            history.replaceState(null, '', path);
            document.body.innerHTML = html;
        }, { path, html: searchPopup });
        await afterPaint(page);
    }
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
});

test('搜索页显示访问异常提示时不刷新', async t => {
    await afterPaint(await open(t, '<p>访问异常提示</p>' + searchPopup, search));
});

test('淘宝首页无需商品或搜索参数，两个入口及不同来源共用一次刷新机会', async t => {
    const home = 'https://www.taobao.com/';
    const matches = Array.from(script.matchAll(/^\/\/ @match\s+(\S+)/gm), match => match[1]);
    for (const path of ['', '?*', 'index.htm*']) {
        assert.ok(matches.includes(home + path));
    }
    const page = await open(t, searchPopup.repeat(2), home, 4);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    assert.equal(page.url(), home);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'reload');
    await page.goto(home + '?spm=demo');
    await afterPaint(page);
    await page.goto(home + 'index.htm?spm=other');
    await afterPaint(page);
    assert.equal(await page.evaluate(() => window.loadNumber), 4);
});

test('从带参数的淘宝首页入口进入，延迟弹窗刷新后保留网址', async t => {
    const url = 'https://www.taobao.com/index.htm?spm=demo';
    const page = await open(t, '', url, 2);
    await page.evaluate(html => { document.body.innerHTML = html; }, searchPopup);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    assert.equal(page.url(), url);
});

test('淘宝首页原地跳转到其他路径后不再处理弹窗', async t => {
    const page = await open(t, '', 'https://www.taobao.com/');
    await page.evaluate(html => {
        history.pushState(null, '', '/other');
        document.body.innerHTML = html;
    }, searchPopup);
    await afterPaint(page);
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
});

test('仅支持指定的 HTTPS 首页、商品详情和淘宝搜索路径', async t => {
    for (const url of ['https://detail.tmall.com/item.htm/other?id=123', 'https://login.taobao.com/item.htm?id=123',
        'https://www.taobao.com/index.htm/other', 'https://www.taobao.com/search?q=a', 'http://www.taobao.com/',
        'https://s.taobao.com/item.htm?id=123', 'https://item.taobao.com/search?q=a',
        'https://s.taobao.com/searchother?q=a', 'http://s.taobao.com/search?q=a']) {
        const page = await open(t, popup, url);
        await afterPaint(page);
    }
});
