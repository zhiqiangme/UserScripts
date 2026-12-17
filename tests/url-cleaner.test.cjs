const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright-core');

const script = readFileSync(join(__dirname, '../scripts/url-cleaner/url-cleaner.user.js'), 'utf8');
const item = 'https://item.taobao.com/item.htm';
const product = item + '?id=536108876046';
const selected = product + '&skuId=3199080294660';
const original = item + '?abbucket=demo&id=536108876046&mi_id=sample&ns=demo&priceTId=123&skuId=3199080294660&spm=search&utparam=%7B%22aplus_abtest%22%3A%22demo%22%7D&xxc=demo';
let browser;
before(async () => { browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' }); });
after(async () => { await browser?.close(); });

async function open(t, url, html = '', fallback = false) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
    });
    // 离线响应，保留真实来源、相对链接解析和浏览器历史行为。
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: html }));
    await page.goto(url);
    await page.evaluate(fallback => {
        if (fallback) Object.defineProperty(window, 'navigation', { value: undefined });
        window.commands = {};
        window.GM_registerMenuCommand = (name, fn) => { commands[name] = fn; };
        window.GM_setClipboard = text => { window.copied = text; };
        history.replaceState({ page: 1 }, '');
        window.initialLength = history.length;
    }, fallback);
    await page.evaluate(script);
    return page;
}

test('淘宝原始网址、两种复制模式及历史状态', async t => {
    const page = await open(t, original);
    assert.equal(page.url(), selected);
    assert.deepEqual(await page.evaluate(() => [history.length - initialLength, history.state]), [0, { page: 1 }]);
    assert.deepEqual(await page.evaluate(() => Object.values(commands).map(copy => {
        copy();
        return copied;
    })), [selected, product]);
    assert.equal(page.url(), selected);
});

test('规格切换、清除规格及后退前进', async t => {
    const page = await open(t, original);
    await page.evaluate(() => history.pushState({ page: 2 }, '', '?skuId=9007199254740993&id=42&spm=x#details'));
    assert.equal(page.url(), item + '?id=42&skuId=9007199254740993#details');
    await page.evaluate(() => history.replaceState(history.state, '', '?id=42&spm=y'));
    assert.equal(page.url(), item + '?id=42');
    await page.goBack();
    assert.equal(page.url(), selected);
    await page.goForward();
    assert.equal(page.url(), item + '?id=42');
    assert.deepEqual(await page.evaluate(() => history.state), { page: 2 });
});

test('缺少导航事件时仍能检测地址变化', async t => {
    const page = await open(t, product, '', true);
    await page.evaluate(url => history.replaceState(null, '', url), original);
    await page.waitForURL(selected, { timeout: 3000 });
});

test('天猫商品保留锚点，菜单读取切换后的规格', async t => {
    const base = 'https://detail.tmall.com/item.htm?id=22';
    const page = await open(t, base + '&spm=a#reviews');
    assert.equal(page.url(), base + '#reviews');
    await page.evaluate(() => history.replaceState(null, '', '?skuId=23&id=22&spm=b#reviews'));
    assert.deepEqual(await page.evaluate(() => Object.values(commands).map(copy => {
        copy();
        return copied;
    })), [base + '&skuId=23#reviews', base + '#reviews']);
});

test('登录页面及签名商品地址不被改写', async t => {
    const login = await open(t, 'https://login.taobao.com/', '<a href="' + original + '">返回商品</a>');
    assert.equal(await login.locator('a').getAttribute('href'), original);
    const signed = product + '&spm=x&signature=abc';
    const page = await open(t, signed);
    assert.equal(page.url(), signed);
    assert.deepEqual(await page.evaluate(() => Object.keys(commands)), []);
});

test('搜索页保持原样，处理静态、动态及被改写的商品链接', async t => {
    const search = 'https://s.taobao.com/search?q=abc&spm=a';
    const page = await open(t, search, '<a href="' + original + '">商品</a>');
    assert.equal(page.url(), search);
    assert.equal(await page.locator('a').getAttribute('href'), selected);
    await page.evaluate(() => {
        document.body.insertAdjacentHTML('beforeend', '<div><a href="//detail.tmall.com/item.htm?spm=x&id=22#reviews">天猫</a></div>');
        document.querySelector('a').href = 'https://item.taobao.com/item.htm?id=77&spm=y';
    });
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)),
        [item + '?id=77', 'https://detail.tmall.com/item.htm?id=22#reviews']);
});

test('相对链接、页内锚点、下载、授权和异常参数', async t => {
    const unchanged = [
        '#reviews', 'javascript:void(0)', '/other?id=3&spm=x', '?skuId=1&spm=x',
        '?id=01&id=02&spm=x', '?id=5&skuId=abc&spm=x', '?id=5&skuId=1&skuId=2',
        '?id=5&sign=abc&spm=x', '?id=5&access_token=xyz', '?id=5&redirect_uri=x',
        'https://item.taobao.com.example.com/item.htm?id=1&spm=x',
        'https://login.taobao.com/?id=5&spm=x', 'https://pay.taobao.com/pay?id=2&spm=x',
    ];
    const page = await open(t, product, '<a href="/item.htm?spm=x&id=3">商品</a><a download href="' + original + '">下载</a>');
    await page.evaluate(links => {
        for (const href of links) {
            const anchor = document.createElement('a');
            anchor.setAttribute('href', href);
            document.body.append(anchor);
        }
    }, unchanged);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.getAttribute('href'))),
        [item + '?id=3', original, ...unchanged]);
});
