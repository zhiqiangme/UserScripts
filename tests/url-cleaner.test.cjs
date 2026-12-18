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

async function open(t, url, html = '', fallback = false, settings = {}) {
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
    await page.evaluate(({ fallback, settings }) => {
        if (fallback) Object.defineProperty(window, 'navigation', { value: undefined });
        if (fallback === 'urlchange') window.onurlchange = null;
        window.commands = {};
        window.GM_registerMenuCommand = (name, fn) => {
            if (commands[name]) throw new Error('重复注册菜单 ' + name);
            commands[name] = fn;
            return name;
        };
        window.GM_unregisterMenuCommand = name => { delete commands[name]; };
        window.GM_setClipboard = (text, type, callback) => {
            window.copied = text;
            callback();
        };
        window.storage = { settings };
        window.GM_getValue = (key, fallback) => structuredClone(storage[key] ?? fallback);
        window.GM_setValue = (key, value) => { storage[key] = structuredClone(value); };
        window.copyCommands = () => Object.keys(commands).filter(name => name.startsWith('复制'));
        window.copyBoth = () => copyCommands().map(name => {
            commands[name]();
            return copied;
        });
        history.replaceState({ page: 1 }, '');
        window.initialLength = history.length;
    }, { fallback, settings });
    await page.evaluate(script);
    return page;
}

const home = 'https://www.taobao.com/';
const cartRoot = 'https://cart.taobao.com/';
const cart = cartRoot + 'cart.htm';
const purchases = 'https://buyertrade.taobao.com/trade/itemlist/list_bought_items.htm';
const favorites = 'https://i.taobao.com/my_itaobao/itao-tool/collect';
const cartQuery = '?spm=demo&from=mini&ad_id=&am_id=&cm_id=&pm_id=sample';
const bilibili = 'https://www.bilibili.com';
const video = bilibili + '/video/BV1U8mQz8EBr';

for (const [name, base, query] of [
    ['购物车根路径', cartRoot, '?spm=pc_detail.30350276.addcart.message'],
    ['购物车', cart, cartQuery],
    ['已买到的商品', purchases, '?spm=demo/path.bought.1'],
    ['收藏夹', favorites, '?spm=demo.boughtlist'],
    ['淘宝首页', home, '?spm=demo.collect'],
    ['B 站视频', video, '/?trackid=web_pegasus_0.router-web-pegasus-demo.123.456'],
]) {
    test(name + '净化地址栏和网页链接，关闭后恢复，不显示商品复制菜单', async t => {
        const url = base + query;
        const page = await open(t, url, '<a href="' + url + '">入口</a>');
        assert.equal(page.url(), base);
        assert.equal(await page.locator('a').getAttribute('href'), base);
        assert.deepEqual(await page.evaluate(() => copyCommands()), []);
        assert.deepEqual(await page.evaluate(() => [history.length - initialLength, history.state]), [0, { page: 1 }]);
        await page.evaluate(() => {
            commands['✅ 自动净化地址栏']();
            commands['✅ 自动净化网页链接']();
        });
        assert.equal(page.url(), url);
        assert.equal(await page.locator('a').getAttribute('href'), url);
    });
}

test('B 站同页切换视频保留分 P、播放时间、原始编码和评论锚点', async t => {
    const page = await open(t, video + '/');
    assert.equal(page.url(), video);
    await page.evaluate(() => history.pushState({ part: 2 }, '',
        '/video/av12345/?trackid=x&p=2&spm_id_from=y&t=90&vd_source=z&q=A%20B~C&trackid#reply123'));
    assert.equal(page.url(), bilibili + '/video/av12345?p=2&t=90&q=A%20B~C#reply123');
    assert.deepEqual(await page.evaluate(() => history.state), { part: 2 });
});

test('B 站首页动态视频链接只清理指定域名和路径，跳过签名及回跳链接', async t => {
    const url = bilibili + '/?trackid=keep';
    const page = await open(t, url);
    const keep = [
        '/bangumi/play/ep123?trackid=x', '/video/BVshort/?trackid=x',
        video + '/other?trackid=x', video + '/?trackid=x&sign=demo',
        video + '/?trackid=x&redirect_url=demo', video + '?trackid_extra=x',
        'https://www.bilibili.com.example.com/video/av123/?trackid=x',
    ];
    await page.evaluate(links => {
        for (const href of links) {
            const anchor = document.createElement('a');
            anchor.setAttribute('href', href);
            document.body.append(anchor);
        }
    }, [...keep, '/video/BV1U8mQz8EBr?trackid=x&p=3']);
    assert.equal(page.url(), url);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.getAttribute('href'))),
        [...keep, video + '?p=3']);
});

test('订单筛选和同页翻页保留原始编码、重复参数、无值标记和锚点', async t => {
    const page = await open(t, purchases + '?spm=x&page=2&q=A%20B~C&tag=a&spm=y&tag=b&flag#list');
    assert.equal(page.url(), purchases + '?page=2&q=A%20B~C&tag=a&tag=b&flag#list');
    await page.evaluate(() => history.pushState({ page: 3 }, '', '?page=3&spm=z&status=paid#top'));
    assert.equal(page.url(), purchases + '?page=3&status=paid#top');
    assert.deepEqual(await page.evaluate(() => history.state), { page: 3 });
});

test('动态导航只清理指定路径和来源，保留交易、签名和其他参数', async t => {
    const page = await open(t, home);
    const keep = [
        cart + '?spm=x&signature=demo',
        cartRoot + '?spm=x&signature=demo',
        cart + '?spm=x&redirect_url=demo',
        'https://cart.taobao.com/checkout.htm?spm=x&from=mini',
        'https://buyertrade.taobao.com/trade/detail.htm?spm=x',
        favorites + '/other?spm=x',
        home + 'search?spm=x',
    ];
    await page.evaluate(urls => {
        for (const url of urls) {
            const a = document.createElement('a');
            a.href = url;
            document.body.append(a);
        }
    }, [...keep, cartRoot + cartQuery + '&filter=active#cart', cart + '?spm=x&from=other&ad_id=demo&spm_id=keep#cart',
        favorites + '?spm=x&from=mini&pm_id=keep', '//www.taobao.com/?spm=x#top', original]);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)), [
        ...keep, cartRoot + '?filter=active#cart', cart + '?from=other&spm_id=keep#cart',
        favorites + '?from=mini&pm_id=keep', home + '#top', selected,
    ]);
});

test('淘宝原始网址、两种复制模式及历史状态', async t => {
    const page = await open(t, original);
    assert.equal(page.url(), selected);
    assert.deepEqual(await page.evaluate(() => [history.length - initialLength, history.state]), [0, { page: 1 }]);
    assert.deepEqual(await page.evaluate(() => copyBoth()), [selected, product]);
    assert.equal(await page.locator('[role=status]').textContent(), '已复制商品链接');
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
    assert.deepEqual(await page.evaluate(() => copyBoth()), [base + '&skuId=23#reviews', base + '#reviews']);
});

test('登录页面及签名商品地址不被改写', async t => {
    const login = await open(t, 'https://login.taobao.com/', '<a href="' + original + '">返回商品</a>');
    assert.equal(await login.locator('a').getAttribute('href'), original);
    const signed = product + '&spm=x&signature=abc';
    const page = await open(t, signed);
    assert.equal(page.url(), signed);
    assert.deepEqual(await page.evaluate(() => copyCommands()), []);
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
        '?id=5&couponId=6&spm=x', '?id=5&activityId=23', '?id=5&skuProperties=blue',
        '?id=5&presale=1', '?id=5&quantity=2', '?id=5&%73ign=abc',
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

test('独立开关恢复原地址和相对链接，设置可在新页面读取', async t => {
    const relative = '/item.htm?id=7&skuId=9&spm=x';
    const html = '<a href="' + relative + '">商品</a>';
    const page = await open(t, original, html);
    await page.evaluate(() => commands['✅ 自动净化地址栏']());
    assert.equal(page.url(), original);
    assert.equal(await page.locator('a').getAttribute('href'), item + '?id=7&skuId=9');
    await page.evaluate(() => commands['✅ 自动净化网页链接']());
    assert.equal(await page.locator('a').getAttribute('href'), relative);
    const settings = await page.evaluate(() => storage.settings);
    assert.deepEqual(settings, { address: false, links: false, sku: true });
    const second = await open(t, original, html, false, settings);
    assert.equal(second.url(), original);
    await second.evaluate(() => document.body.append(document.querySelector('a').cloneNode(true)));
    assert.deepEqual(await second.evaluate(() => [...document.links].map(a => a.getAttribute('href'))), [relative, relative]);
    await second.evaluate(() => commands['恢复默认设置']());
    assert.equal(second.url(), selected);
    assert.deepEqual(await second.evaluate(() => [...document.links].map(a => a.href)), Array(2).fill(item + '?id=7&skuId=9'));
});

test('关闭规格后仍可复制原规格，复用卡片和切换规格不会恢复旧值', async t => {
    const page = await open(t, original, '<a href="' + original + '">商品</a>');
    await page.evaluate(() => commands['✅ 保留商品规格']());
    assert.equal(page.url(), product);
    assert.deepEqual(await page.evaluate(() => copyBoth()), [selected, product]);
    assert.equal(await page.locator('a').getAttribute('href'), product);
    await page.evaluate(() => {
        history.replaceState(null, '', '?id=66&skuId=88&spm=x');
        document.querySelector('a').href = '?id=77&skuId=99&spm=y';
    });
    assert.equal(page.url(), item + '?id=66');
    assert.equal(await page.locator('a').getAttribute('href'), item + '?id=77');
    await page.evaluate(() => commands['⬜ 保留商品规格']());
    assert.equal(page.url(), item + '?id=66&skuId=88');
    assert.equal(await page.locator('a').getAttribute('href'), item + '?id=77&skuId=99');
});

test('同页导航按商品地址显示复制菜单，受保护地址不允许复制', async t => {
    const page = await open(t, 'https://item.taobao.com/');
    assert.deepEqual(await page.evaluate(() => copyCommands()), []);
    await page.evaluate(url => history.pushState(null, '', url), original);
    assert.deepEqual(await page.evaluate(() => copyBoth()), [selected, product]);
    const coupon = product + '&couponId=5';
    await page.evaluate(url => history.pushState(null, '', url), coupon);
    assert.equal(page.url(), coupon);
    assert.deepEqual(await page.evaluate(() => copyCommands()), []);
});

test('剪贴板调用异常时不显示成功提示', async t => {
    const page = await open(t, product);
    await page.evaluate(() => {
        window.GM_setClipboard = () => { throw new Error('denied'); };
        commands[copyCommands()[0]]();
    });
    assert.match(await page.locator('[role=status]').textContent(), /复制失败/);
});

test('脚本管理器 urlchange 事件和动态下载链接', async t => {
    const page = await open(t, product, '<a href="' + original + '">商品</a>', 'urlchange');
    await page.evaluate(url => {
        history.replaceState(null, '', url);
        window.dispatchEvent(new Event('urlchange'));
        document.querySelector('a').download = 'item';
    }, original);
    assert.equal(page.url(), selected);
    assert.equal(await page.locator('a').getAttribute('href'), original);
    await page.evaluate(() => document.querySelector('a').removeAttribute('download'));
    assert.equal(await page.locator('a').getAttribute('href'), selected);
});

test('安装文件声明完整权限，两个更新地址指向同一份脚本', () => {
    assert.match(script, /^\/\/ @match\s+\*:\/\/www\.bilibili\.com\/\*$/m);
    const grants = new Set([...script.matchAll(/^\/\/ @grant\s+(\S+)/gm)].map(m => m[1]));
    const used = new Set(script.match(/\bGM_\w+(?=\()|window\.onurlchange(?= )/g));
    assert.deepEqual(grants, used);
    const urls = [...script.matchAll(/^\/\/ @(?:update|download)URL\s+(\S+)/gm)].map(m => m[1]);
    const raw = 'https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/url-cleaner.user.js';
    assert.deepEqual(urls, [raw, raw]);
});
