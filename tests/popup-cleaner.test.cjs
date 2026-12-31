const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const { chromium } = require('playwright-core');

const script = readFileSync(join(__dirname, '../scripts/popup-cleaner/popup-cleaner.user.js'), 'utf8');
const product = 'https://detail.tmall.com/item.htm?id=123&skuId=456';
const icon = 'https://gw.alicdn.com/tfs/TB1QZN.CYj1gK0jSZFuXXcrHpXa-200-200.png';
const frame = 'https://h5api.m.tmall.com//h5/demo/1.0/_____tmd_____/punish?sample=1';
const popup = `<div class="J_MIDDLEWARE_FRAME_WIDGET"><img src="${icon}"><iframe src="${frame}"></iframe></div>`;
const taobaoProduct = 'https://item.taobao.com/item.htm?id=123&skuId=456';
const couponFrame = 'https://market.m.taobao.com/app/bsop-static/bsop-punish-test-webapp/pc_itemid_qrcode.html?sample=1';
const couponPopup = popup.replace(frame, couponFrame);
const search = 'https://s.taobao.com/search?page=1&q=%E6%B5%8B%E8%AF%95%20RS485&tab=all';
const searchPopup = popup.replace(frame, 'https://h5api.m.taobao.com//h5/mtop.trade.querybagcount/1.0/_____tmd_____/punish');
const collectionPopup = popup.replace(frame, 'https://h5api.m.taobao.com//h5/mtop.taobao.mercury.platform.collections.get/5.1/_____tmd_____/punish');
const cart = 'https://cart.taobao.com/cart.htm';
const purchases = 'https://buyertrade.taobao.com/trade/itemlist/list_bought_items.htm';
const home = 'https://www.taobao.com/';
// 保留首页两种弹窗的模块结构，使用虚构的类名后缀，标题背景图不提供文字。
function homePromotion(content) {
    return `<div id="J_TBPC_POP_home"><div class="custom-pop-tmpl-wrapper">
        <div class="index_module_popMask__demo" style="position:fixed;inset:0">${content}</div>
    </div></div>`;
}
const deals = homePromotion(`<div class="index_module_wrap__abc">
    <div class="index_module_closeBtn__abc"><div class="index_module_cross__abc">×</div></div>
    <div class="index_module_header__abc"><div class="index_module_titleImage__abc"></div></div>
    <div class="index_module_contentWrap__abc"><a>示例商品</a></div>
    <div class="index_module_footerWrap__abc"><a class="index_module_footer__abc">去抢购</a></div>
</div>`);
const reminder = homePromotion(`<div class="index_module_redPacketReminderWrapper__xyz">
    <div class="index_module_redPacketReminderTitle__xyz">你的红包 01 天后失效</div>
    <div class="index_module_redPacketPopupContent__xyz">
        <div>你有 8 元<br>红包即将过期</div>
        <div><a class="index_module_redPacketPopupActionBtn__xyz">查看可用商品</a></div>
    </div>
    <div class="index_module_redPacketPopupClose__xyz"><img style="position:static"></div>
</div>`);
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

test('淘宝商品页扫码领券框架显示后刷新，保留规格，与同商品验证码共用次数', async t => {
    const page = await open(t, couponPopup.replace('<iframe', '<iframe style="opacity:0"'), taobaoProduct, 2);
    await afterPaint(page);
    assert.equal(await page.evaluate(() => window.loadNumber), 1);
    await page.evaluate(() => { document.querySelector('iframe').style.opacity = '1'; });
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    assert.equal(page.url(), taobaoProduct);
    await page.evaluate(html => { document.body.innerHTML = html; }, searchPopup);
    await afterPaint(page);
    assert.equal(await page.evaluate(() => window.loadNumber), 2);
});

test('天猫电脑版商品页重复出现同款扫码领券弹窗时只刷新一次', async t => {
    const page = await open(t, couponPopup, product, 2);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
});

test('淘宝普通商品码、相似地址、遮挡和异常提示不触发领券刷新', async t => {
    const page = await open(t, '', taobaoProduct);
    for (const html of [
        couponPopup.replace('J_MIDDLEWARE_FRAME_WIDGET', 'product-code'),
        couponPopup.replace('market.m.taobao.com', 'market.m.taobao.com.example.org'),
        couponPopup.replace('pc_itemid_qrcode.html', 'other.html'),
        couponPopup.replace(couponFrame, couponFrame.replace('https:', 'http:')),
        couponPopup.replace(icon, 'https://gw.alicdn.com/other.png'),
        couponPopup + '<div style="position:fixed;inset:0;z-index:2147483647"></div>',
        couponPopup + '<p>访问异常提示</p>',
    ]) {
        await page.evaluate(content => { document.body.innerHTML = content; }, html);
        await afterPaint(page);
    }
});

test('扫码领券弹窗仅在商品 ID 明确的电脑版商品详情页触发', async t => {
    for (const url of [home, search, cart, taobaoProduct + '&id=234', 'https://detail.m.tmall.com/item.htm?id=123']) {
        await afterPaint(await open(t, couponPopup, url));
    }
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

test('淘宝首页图片标题的超值好物弹窗触发刷新，与红包和验证码共用次数', async t => {
    const page = await open(t, deals, home, 4);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    assert.deepEqual(await page.evaluate(() => Object.entries(sessionStorage)), [['popup-cleaner:reloaded:home', '1']]);
    for (const html of [reminder, searchPopup]) {
        await page.goto(home + 'index.htm');
        await page.evaluate(value => { document.body.innerHTML = value; }, html);
        await afterPaint(page);
    }
});

test('淘宝首页延迟出现的红包提醒在可见且未被遮挡时才刷新，保留网址', async t => {
    const url = home + 'index.htm?spm=demo';
    const page = await open(t, '', url, 2);
    await page.evaluate(html => {
        document.body.innerHTML = html;
        document.body.firstElementChild.hidden = true;
    }, reminder);
    await afterPaint(page);
    await page.evaluate(() => {
        document.body.firstElementChild.hidden = false;
        document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;inset:0;z-index:10"></div>');
    });
    await afterPaint(page);
    assert.equal(await page.evaluate(() => window.loadNumber), 1);
    await page.evaluate(() => document.body.lastElementChild.remove());
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    assert.equal(page.url(), url);
});

test('普通促销、其他弹窗、异常提示及离开淘宝首页后均不触发促销刷新', async t => {
    const page = await open(t, '', home);
    for (const html of [deals.replace('J_TBPC_POP_home', 'recommend'), deals.replace('去抢购', '查看更多'),
        deals.replace('_titleImage__', '_banner__'), reminder.replace('红包即将过期', '领取红包'),
        reminder.replace('_redPacketPopupClose__', '_other__'), '<p>访问异常提示</p>' + deals]) {
        await page.evaluate(value => { document.body.innerHTML = value; }, html);
        await afterPaint(page);
    }
    await page.evaluate(html => {
        history.pushState(null, '', '/other');
        document.body.innerHTML = html;
    }, reminder);
    await afterPaint(page);
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    await afterPaint(await open(t, deals, 'https://www.tmall.com/'));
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

test('购物车两个入口与不同来源共用一次机会，保留当前网址', async t => {
    const page = await open(t, searchPopup, cart, 3);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    assert.equal(page.url(), cart);
    await page.goto('https://cart.taobao.com/?from=mini');
    await afterPaint(page);
    assert.equal(await page.evaluate(() => window.loadNumber), 3);
});

test('已买到同时出现购物车和收藏弹窗只刷新一次，切换订单筛选不增加次数', async t => {
    const page = await open(t, searchPopup + collectionPopup, purchases, 3);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    assert.equal(await page.locator('iframe').count(), 2);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'reload');
    await page.goto(purchases + '?pageNum=2&orderId=12345678');
    await afterPaint(page);
    assert.deepEqual(await page.evaluate(() => Object.entries(sessionStorage)), [['popup-cleaner:reloaded:purchases', '1']]);
});

test('我的淘宝原地切换收藏和足迹分别计次，进入开票操作页不再刷新', async t => {
    const base = 'https://i.taobao.com/my_itaobao';
    const page = await open(t, collectionPopup, base + '/itao-tool/collect', 3);
    await page.waitForFunction(() => window.loadNumber === 2, null, { timeout: 3000 });
    await afterPaint(page);
    for (const path of ['/itao-tool/footMark', '/pricelist/batchInvoice']) {
        await page.evaluate(({ url, html }) => {
            history.pushState(null, '', url);
            document.body.innerHTML = html;
        }, { url: base + path, html: collectionPopup });
        if (path === '/itao-tool/footMark') {
            await page.waitForFunction(() => window.loadNumber === 3, null, { timeout: 3000 });
        }
        await afterPaint(page);
        assert.equal(page.url(), base + path);
    }
    assert.equal(await page.evaluate(() => sessionStorage.length), 2);
});

test('常用查看页同时满足脚本头声明和运行时路径检查', () => {
    // Playwright 直接注入会跳过油猴的匹配。另行核对本脚本使用的 HTTPS 通配符及正则声明。
    const patterns = Array.from(script.matchAll(/^\/\/ @(match|include|exclude)\s+(\S+)/gm), ([, type, rule]) => ({
        type,
        regex: type === 'match'
            ? new RegExp('^' + rule.split('*').map(s => RegExp.escape(s)).join('.*') + '$')
            : new RegExp(rule.slice(1, -1)),
    }));
    const program = new Script(script);
    for (const route of [
        'cart.taobao.com/cart.htm', 'cart.taobao.com/', 'cart.tmall.com/cart/myCart.htm',
        'buyertrade.taobao.com/trade/itemlist/list_bought_items.htm', 'trade.taobao.com/trade/itemlist/list_bought_items.htm',
        'trade.taobao.com/trade/detail/trade_order_detail.htm', 'trade.tmall.com/detail/orderDetail.htm',
        'wuliu.taobao.com/user/order_detail_new.htm', 'i.taobao.com/', 'i.taobao.com/my_itaobao',
        'i.taobao.com/my_itaobao/itao-tool/collect', 'i.taobao.com/my_itaobao/itao-tool/footMark',
        'i.taobao.com/my_itaobao/coupon', 'i.taobao.com/my_itaobao/subscription/', 'i.taobao.com/my_itaobao/boughtshops',
        'shoucang.taobao.com/item_collect.htm', 'footmark.taobao.com/', 'rate.taobao.com/myRate.htm',
        'taojinbi.taobao.com/', 'www.tmall.com/', 'chaoshi.tmall.com/', 's.taobao.com/list',
        'shopsearch.taobao.com/search', 'list.tmall.com/search_product.htm', 'world.taobao.com/item/demo.htm',
        'shop123.taobao.com/', 'example.taobao.com/search.htm', 'example.tmall.com/category-123.htm',
        'ju.taobao.com/', 'tbzb.taobao.com/', 'helpcenter.taobao.com/servicehall/home',
        'h5.m.taobao.com/awp/core/detail.htm', 'detail.m.tmall.com/item.htm', 's.m.taobao.com/h5',
    ]) {
        const location = new URL('https://' + route + '?spm=demo');
        const rules = patterns.filter(({ regex }) => regex.test(location.href));
        assert.ok(rules.length && !rules.some(r => r.type === 'exclude'), route);
        let observed = false;
        const window = {};
        window.top = window;
        program.runInNewContext({
            window, location, document: { getElementsByClassName: () => [] },
            MutationObserver: class { observe() { observed = true; } },
        });
        assert.ok(observed, route);
    }
});

test('非 HTTPS、相似路径、登录、交易操作和编辑页不刷新', async t => {
    for (const url of ['https://detail.tmall.com/item.htm/other?id=123', 'https://login.taobao.com/item.htm?id=123',
        'https://cart.taobao.com/checkout.htm', purchases + '/other', 'https://trade.taobao.com/trade/memo/update_buy_memo.htm',
        'https://trade.taobao.com/trade/pay.htm', 'https://refund.taobao.com/search.htm', 'https://login.taobao.com/index.htm',
        'https://buy.tmall.com/index.htm', 'https://cart.taobao.com.example.org/cart.htm', 'https://i.taobao.com/my_itaobao/payLater',
        'https://www.taobao.com/index.htm/other', 'https://www.taobao.com/search?q=a', 'http://www.taobao.com/',
        'https://s.taobao.com/item.htm?id=123', 'https://item.taobao.com/search?q=a',
        'https://s.taobao.com/searchother?q=a', 'http://s.taobao.com/search?q=a']) {
        const page = await open(t, popup, url);
        await afterPaint(page);
    }
});

test('安装文件头部的名称、图标、权限和更新地址指向当前脚本', () => {
    assert.match(script, /^\/\/ @name\s+弹窗清理助手$/m);
    assert.match(script, /^\/\/ @name:en\s+Popup Cleaner$/m);
    assert.match(script, /^\/\/ @grant\s+none$/m);
    assert.match(script, /^\/\/ @icon\s+data:image\/svg\+xml,/m);
    assert.match(script, /^\/\/ @homepageURL\s+https:\/\/github\.com\/zhiqiangme\/UserScripts\/tree\/main\/scripts\/popup-cleaner$/m);
    const urls = [...script.matchAll(/^\/\/ @(?:update|download)URL\s+(\S+)/gm)].map(m => m[1]);
    const raw = 'https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/popup-cleaner/popup-cleaner.user.js';
    assert.deepEqual(urls, [raw, raw]);
});
