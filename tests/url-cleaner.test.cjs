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
const detail = 'https://trade.taobao.com/trade/detail/trade_order_detail.htm';
const orderId = 'biz_order_id=9007199254740993123';
const favorites = 'https://i.taobao.com/my_itaobao/itao-tool/collect';
const cartQuery = '?spm=demo&from=mini&ad_id=&am_id=&cm_id=&pm_id=sample';
const bilibili = 'https://www.bilibili.com';
const video = bilibili + '/video/BV1U8mQz8EBr';
const bilibiliSpace = 'https://space.bilibili.com/123456';
const googleSearch = 'https://www.google.com/search';

for (const [name, base, query] of [
    ['购物车根路径', cartRoot, '?spm=pc_detail.30350276.addcart.message'],
    ['购物车', cart, cartQuery],
    ['已买到的商品', purchases, '?spm=demo/path.bought.1'],
    ['收藏夹', favorites, '?spm=demo.boughtlist'],
    ['淘宝首页', home, '?spm=demo.collect'],
    ['B 站视频', video, '/?trackid=web_pegasus_0.router-web-pegasus-demo.123.456'],
    ['B 站嵌入视频', bilibili + '/video/BV18CynzzECn', '/?spm_id_from=888.80997.embed_other.whitelist&bvid=BV18CynzzECn'],
    ['B 站个人主页', bilibiliSpace, '?spm_id_from=333.337.0.0'],
    ['B 站搜索', 'https://search.bilibili.com/all?keyword=A%20B~C', '&from_source=web_dynamic_tag&search_source=5&spm_id_from=demo'],
    ['B 站动态', 'https://t.bilibili.com/9007199254740993', '?share_source=copy_web&vd_source=demo'],
    ['B 站直播间', 'https://live.bilibili.com/12345', '?session_id=demo&launch_id=123&live_from=71008&trackid=x'],
    ['Google 搜索', googleSearch + '?q=%E6%B7%98%E5%AE%9D', '&sca_esv=demo&sxsrf=sample%3A1700000000000&ei=demo'],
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

test('B 站只去掉与路径完全相同的 bvid，保留小数播放时间', async t => {
    const base = bilibili + '/video/BV18CynzzECn';
    const keep = [
        base + '?t=0.9',
        base + '?bvid=BV18CynzzECN',
        bilibili + '/video/av12345?bvid=BV18CynzzECn',
        base + '?bvid=BV18CynzzECn&sign=demo',
    ];
    const links = [...keep, base + '?bvid=BV18CynzzECn'];
    const page = await open(t, base + '?bvid=BV18CynzzECn&t=0.9',
        links.map(href => '<a href="' + href + '">视频</a>').join(''));
    assert.equal(page.url(), base + '?t=0.9');
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)), [...keep, base]);
});

test('B 站同页切换视频保留分 P、播放时间、原始编码和评论锚点', async t => {
    const page = await open(t, video + '/');
    assert.equal(page.url(), video);
    await page.evaluate(() => history.pushState({ part: 2 }, '',
        '/video/av12345/?trackid=x&p=2&spm_id_from=y&t=90&vd_source=z&q=A%20B~C&trackid#reply123'));
    assert.equal(page.url(), bilibili + '/video/av12345?p=2&t=90&q=A%20B~C#reply123');
    assert.deepEqual(await page.evaluate(() => history.state), { part: 2 });
});

test('B 站首页和动态加载的链接只清理指定域名和路径，跳过签名及回跳链接', async t => {
    const url = bilibili + '/?trackid=demo&foo=keep';
    const page = await open(t, url);
    const keep = [
        '/bangumi/play/ep123/edit?trackid=x', '/video/BVshort/?trackid=x',
        video + '/other?trackid=x', video + '/?trackid=x&sign=demo',
        video + '/?trackid=x&redirect_url=demo', video + '?trackid_extra=x',
        'https://www.bilibili.com.example.com/video/av123/?trackid=x',
        '/blackboard/era/demo.html?spm_id_from=x', '/opus/123?share_source=x&w_rid=demo&wts=123',
        '/read/edit?spm_id_from=x', '/list/edit?vd_source=x', '/v/popular/other?track_id=x',
        '//t.bilibili.com/settings?spm_id_from=x', '//live.bilibili.com/pay?live_from=x',
        '//search.bilibili.com/other?from_source=x', '//search.bilibili.com/all?from_source=x&token=demo',
        '//live.bilibili.com.example.com/123?live_from=x', '//b23.tv/abc?share_source=x',
    ];
    await page.evaluate(links => {
        for (const href of links) {
            const anchor = document.createElement('a');
            anchor.setAttribute('href', href);
            document.body.append(anchor);
        }
    }, [...keep, '/video/BV1U8mQz8EBr?trackid=x&p=3', '//space.bilibili.com/123456/?spm_id_from=333.788.upinfo.head.click']);
    assert.equal(page.url(), bilibili + '/?foo=keep');
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.getAttribute('href'))),
        [...keep, video + '?p=3', bilibiliSpace]);
});

test('B 站跨栏目链接保留播放、列表、分区、索引和评论定位参数', async t => {
    const cases = [
        ['/video/BV18CynzzECn/', '?p=2&t=0.9#reply123', '/video/BV18CynzzECn'],
        ['/bangumi/play/ep123', '?t=0.9&bvid=BV18CynzzECn#reply123'],
        ['/bangumi/play/ss456', '?ep_id=123'], ['/bangumi/media/md789/', '#detail'],
        ['/anime/index/', '#area=2&order=3&page=2'], ['/guochuang/', ''], ['/movie/', ''],
        ['/v/popular/weekly', '?num=123'], ['/v/popular/rank/all', '?day=3'],
        ['/v/topic/detail/', '?topic_id=42'], ['/c/game/', '?tid=17'],
        ['/read/home/', '?category=1'], ['/read/cv123/', '#reply42'],
        ['/opus/9007199254740993', '?jump_opus=1&comment_on=1#reply123'],
        ['/history', '?keyword=A%20B&page=2'], ['/watchlater/list', '?order=1'],
        ['/list/watchlater', '?bvid=BV18CynzzECn&oid=987&t=0.9'],
        ['/list/ml456', '?bvid=BV18CynzzECn&p=2&from_source=keep&session_id=keep'],
    ];
    const html = cases.map(([path, suffix]) => '<a href="' + path +
        '?track_id=demo&share_source=copy_web&share_session_id=x&from_spmid=demo' +
        suffix.replace(/^\?/, '&') + '">入口</a>').join('');
    const page = await open(t, bilibili + '/', html);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)),
        cases.map(([path, suffix, clean = path]) => bilibili + clean + suffix));
});

test('B 站搜索同页切换保留筛选和原始编码，直播与搜索的来源参数各自限定', async t => {
    const search = 'https://search.bilibili.com';
    const query = '?keyword=A%20B~C&order=click&duration=2&tids=17&page=3&o=60&live_from=keep';
    const page = await open(t, search + '/all?keyword=demo',
        '<a href="//live.bilibili.com/123?live_from=81003&broadcast_type=0&is_room_feed=1&from_source=keep">直播</a>' +
        '<a href="//live.bilibili.com/p/eden/area-tags?parentAreaId=1&areaId=2&spm_id_from=x">分区</a>');
    for (const type of ['video', 'bangumi', 'pgc', 'live', 'article', 'upuser']) {
        await page.evaluate(url => history.pushState({ type: 'search' }, '', url),
            '/' + type + query + '&from_source=webtop_search&search_source=5&spm_id_from=x#top');
        assert.equal(page.url(), search + '/' + type + query + '#top');
    }
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)), [
        'https://live.bilibili.com/123?broadcast_type=0&is_room_feed=1&from_source=keep',
        'https://live.bilibili.com/p/eden/area-tags?parentAreaId=1&areaId=2',
    ]);
});

test('B 站个人空间净化主页与常见栏目，保留筛选参数、编码和锚点，跳过设置及异常路径', async t => {
    const longSpace = 'https://space.bilibili.com/9007199254740993';
    const keep = [
        'https://space.bilibili.com/?spm_id_from=333.337.0.0',
        'https://space.bilibili.com/abc?spm_id_from=333.337.0.0',
        bilibiliSpace + '//?spm_id_from=333.337.0.0',
        bilibiliSpace + '/setting?spm_id_from=333.999.0.0',
        bilibiliSpace + '/other?spm_id_from=333.999.0.0',
        bilibiliSpace + '/lists/78901/extra?spm_id_from=333.999.0.0',
        bilibiliSpace + '?spm_id_from=333.337.0.0&sign=demo',
        bilibiliSpace + '?spm_id_from=333.337.0.0&redirect_url=demo',
        bilibiliSpace + '?spm_id_from_extra=x',
        bilibiliSpace + '?bvid=BV18CynzzECn',
        'https://space.bilibili.com.example.com/123456?spm_id_from=333.337.0.0',
    ];
    const cleanable = [
        ['//space.bilibili.com/123456/?spm_id_from=333.788.upinfo.head.click', bilibiliSpace],
        ['//space.bilibili.com/9007199254740993/', longSpace],
        ['/123456/dynamic/?from_spmid=333.999.0.0&vd_source=demo#top', bilibiliSpace + '/dynamic#top'],
        ['/123456/upload/video?tid=0&pn=2&spm_id_from=333.1387.0.0&trackid=demo', bilibiliSpace + '/upload/video?tid=0&pn=2'],
        ['/123456/lists/78901/?type=season&spm_id_from=333.1387.0.0', bilibiliSpace + '/lists/78901?type=season'],
        ['/123456/favlist?fid=456&ftype=create&spm_id_from=333.999.0.0', bilibiliSpace + '/favlist?fid=456&ftype=create'],
        ['/123456/search/video?keyword=A%20B~C&spm_id_from=333.999.0.0', bilibiliSpace + '/search/video?keyword=A%20B~C'],
        ['//www.bilibili.com/video/BV1U8mQz8EBr/?spm_id_from=333.1387.homepage.video_card.click', video],
    ];
    const page = await open(t, bilibiliSpace + '/?spm_id_from=333.337.0.0&from_spmid=demo&vd_source=demo');
    assert.equal(page.url(), bilibiliSpace);
    assert.deepEqual(await page.evaluate(() => copyCommands()), []);
    await page.evaluate(() => history.pushState({ tab: 'lists' }, '',
        '/123456/lists/78901?type=series&spm_id_from=333.1387.0.0&trackid=demo#season'));
    assert.equal(page.url(), bilibiliSpace + '/lists/78901?type=series#season');
    assert.deepEqual(await page.evaluate(() => history.state), { tab: 'lists' });
    await page.evaluate(links => {
        for (const href of links) {
            const anchor = document.createElement('a');
            anchor.setAttribute('href', href);
            document.body.append(anchor);
        }
    }, [...keep, ...cleanable.map(([href]) => href)]);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.getAttribute('href'))),
        [...keep, ...cleanable.map(([, expected]) => expected)]);
});

test('Google 搜索多地区站点保留搜索词编码、视图、筛选、分页和图片预览锚点', async t => {
    const hosts = ['www.google.com', 'www.google.com.hk', 'www.google.com.tw', 'www.google.co.jp'];
    const track = '&sca_esv=demo&sxsrf=sample%3A1700000000000&ei=demo&sei=demo&ved=demo&oq=tb&uact=5'
        + '&gs_lcrp=demo&gs_lp=demo&gs_lcp=demo&gs_l=demo&sclient=gws-wiz-serp&aqs=demo&sourceid=chrome'
        + '&client=firefox&rlz=demo&iflsig=demo&biw=1280&bih=800&dpr=1.25&sa=X&fbs=demo&sstk=demo&cshid=demo&opi=demo';
    const cases = [
        [hosts[0], '?q=%E6%B7%98%E5%AE%9D+site%3Ataobao.com&start=10', '&source=hp'],
        [hosts[1], '?udm=2&q=A%20B~C', '&source=lnms', '#sv=demoPreview'],
        [hosts[2], '?q=book&tbs=qdr:y&hl=zh-TW', '&source=lnt'],
        [hosts[3], '?q=test&tbm=nws&source=custom&gl=jp', ''],
    ];
    const html = cases.map(([host, keep, src, hash = '']) =>
        `<a href="https://${host}/search${keep}${track}${src}${hash}">入口</a>`).join('');
    const page = await open(t, `https://${hosts[0]}/search${cases[0][1]}${track}&source=hp`, html);
    assert.equal(page.url(), `https://${hosts[0]}/search${cases[0][1]}`);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)),
        cases.map(([host, keep, , hash = '']) => `https://${host}/search${keep}${hash}`));
    assert.deepEqual(await page.evaluate(() => copyCommands()), []);
    await page.evaluate(() => history.pushState({ preview: 1 }, '',
        '/search?sa=N&sca_esv=x&sxsrf=y&udm=2&fbs=z&q=%E6%B7%98%E5%AE%9D&ved=v&biw=1280&bih=800&dpr=1.25#sv=demo'));
    assert.equal(page.url(), googleSearch + '?udm=2&q=%E6%B7%98%E5%AE%9D#sv=demo');
    assert.deepEqual(await page.evaluate(() => history.state), { preview: 1 });
});

test('Google 搜索页动态链接净化相对搜索路径，跳过 AI 模式、验证豁免、识图和跳转链接', async t => {
    const page = await open(t, googleSearch + '?q=demo');
    const keep = [
        '/search?q=demo&udm=50&sca_esv=x&sxsrf=y&fbs=z&aep=1&sa=X&ved=v',
        '/search?q=demo&sca_esv=x&google_abuse=GOOGLE_ABUSE_EXEMPTION%3Ddemo',
        '/search?q=demo&sca_esv=x&gsessionid=demo',
        '/search?q=demo&sca_esv=x&vsrid=demo',
        '/search?q=demo&sca_esv=x&lsessionid=demo',
        '/search?q=demo&sca_esv=x&lns_surface=demo',
        '/search?q=demo&btnI=1&iflsig=demo&sca_esv=x',
        '/search?q=demo&sca_esv=x&authuser=1',
        '/search?q=demo&sca_esv=x&redirect_url=demo',
        '/search?q=demo&sca_esv_extra=keep',
        '/search/other?q=demo&sca_esv=x',
        '/sorry/index?continue=https%3A%2F%2Fwww.google.com%2Fsearch%3Fq%3Ddemo&q=token&sca_esv=x',
        '/goto?url=CAESdemo&gsessionid=demo',
        '/url?sa=t&source=web&url=https%3A%2F%2Fexample.com&ved=v',
        'https://maps.google.com/maps?sca_esv=x&q=demo&fbs=y&ved=z',
        'https://www.google.com/travel/flights?sca_esv=x&q=demo&fbs=y&ved=z',
        'https://www.google.com.example.com/search?q=demo&sca_esv=x',
    ];
    await page.evaluate(links => {
        for (const href of links) {
            const anchor = document.createElement('a');
            anchor.setAttribute('href', href);
            document.body.append(anchor);
        }
    }, [...keep, '/search?q=demo&start=20&sca_esv=x&sxsrf=y&ei=z&sa=N&sstk=w&ved=v']);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.getAttribute('href'))),
        [...keep, googleSearch + '?q=demo&start=20']);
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

test('订单详情只清理 spm，保留长订单号、其他参数及历史状态', async t => {
    const url = detail + '?spm=demo&' + orderId;
    const page = await open(t, url);
    assert.equal(page.url(), detail + '?' + orderId);
    assert.deepEqual(await page.evaluate(() => copyCommands()), []);
    await page.evaluate(() => history.pushState({ view: 2 }, '',
        '?spm=x&biz_order_id=00001234567890123456&scm=keep&view=A%20B#logistics'));
    assert.equal(page.url(), detail + '?biz_order_id=00001234567890123456&scm=keep&view=A%20B#logistics');
    assert.deepEqual(await page.evaluate(() => history.state), { view: 2 });
    await page.evaluate(() => commands['✅ 自动净化地址栏']());
    assert.equal(page.url(), detail + '?spm=x&biz_order_id=00001234567890123456&scm=keep&view=A%20B#logistics');
});

test('订单列表中动态生成的详情和物流链接可净化，付款、退款和异常订单原样保留', async t => {
    const page = await open(t, purchases);
    const keep = [
        detail + '?spm=x', detail + '?spm=x&biz_order_id=bad',
        detail + '?spm=x&' + orderId + '&biz_order_id=1',
        detail + '?spm=x&' + orderId + '&signature=demo',
        detail + '?spm=x&' + orderId + '&return_url=demo',
        'https://trade.taobao.com/trade/pay.htm?spm=x&' + orderId,
        'https://trade.taobao.com/trade/refund.htm?spm=x&' + orderId,
        'https://trade.taobao.com/trade/detail/trade_order_detail.htm/other?spm=x&' + orderId,
        'https://buy.taobao.com/index.htm?spm=x', 'https://refund.taobao.com/search.htm?spm=x',
        'https://trade.taobao.com.example.com/trade/detail/trade_order_detail.htm?spm=x&' + orderId,
        'https://wuliu.taobao.com/user/order_detail_new.htm?spm=x&token=demo',
    ];
    const logistics = 'https://wuliu.taobao.com/user/order_detail_new.htm?trade_id=123&mailNo=00123';
    await page.evaluate(urls => {
        for (const href of urls) document.body.append(Object.assign(document.createElement('a'), { href }));
    }, [...keep, detail + '?spm=x&' + orderId, logistics + '&spm=x']);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)),
        [...keep, detail + '?' + orderId, logistics]);
});

test('非查看类交易页面不改写地址栏和页面中的链接', async t => {
    const url = 'https://trade.taobao.com/trade/confirm.htm?spm=x';
    const page = await open(t, url, '<a href="' + original + '">商品</a>');
    assert.equal(page.url(), url);
    assert.equal(await page.locator('a').getAttribute('href'), original);
    assert.deepEqual(await page.evaluate(() => Object.keys(commands)), []);
});

test('个人中心、足迹、收藏、关注、优惠券和帮助页只清理 spm', async t => {
    const routes = [
        'i.taobao.com/my_itaobao', 'i.taobao.com/my_itaobao/itao-tool/footMark',
        'i.taobao.com/my_itaobao/coupon', 'i.taobao.com/my_itaobao/subscription/',
        'i.taobao.com/my_itaobao/boughtshops', 'shoucang.taobao.com/shop_collect_list.htm',
        'shoucang.taobao.com/item_collect.htm', 'rate.taobao.com/myRate.htm',
        'consumerservice.taobao.com/online-help', 'helpcenter.tmall.com/servicehall/home',
    ];
    const urls = routes.map(route => 'https://' + route + '?page=3&scm=keep&flag');
    const page = await open(t, urls[0] + '&spm=x', urls.map(u => '<a href="' + u + '&spm=x">入口</a>').join(''));
    assert.equal(page.url(), urls[0]);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)), urls);
});

test('淘宝天猫搜索、店铺和频道保留查询词编码、分类、排序、筛选和分页', async t => {
    const routes = [
        'www.tmall.com/', 'chaoshi.tmall.com/', 's.taobao.com/list', 'shopsearch.taobao.com/search',
        'list.tmall.com/search_product.htm', 'shop12345.taobao.com/', 'shop12345.taobao.com/shop/view_shop.htm',
        'example.taobao.com/search.htm', 'example.tmall.com/index.htm', 'example.tmall.com/category-123.htm',
        'example.tmall.com/page/items.htm', 'tbzb.taobao.com/', 'world.taobao.com/item/123.htm',
        'h5.m.taobao.com/awp/core/detail.htm', 'detail.m.tmall.com/item.htm', 's.m.taobao.com/h5',
        'huodong.taobao.com/wow/z/tbhome/tbpc-venue/ranklist',
    ];
    const filters = '?q=%CA%D6%BB%FA+X%20Y&sort=sale-desc&s=88&cat=10&id=5&skuId=11&tag=1&tag=2';
    const track = '&spm=x&pvid=x&scm=x&scm_id=x&scm-url=x&utparam=x';
    const urls = routes.map(route => 'https://' + route + filters);
    const page = await open(t, urls[4] + track, urls.map(u => '<a href="' + u + track + '#list">入口</a>').join(''));
    assert.equal(page.url(), urls[4]);
    assert.deepEqual(await page.evaluate(() => [...document.links].map(a => a.href)), urls.map(u => u + '#list'));
    assert.deepEqual(await page.evaluate(() => copyCommands()), []);
});

test('搜索页去掉追踪参数，处理静态、动态及被改写的商品链接', async t => {
    const search = 'https://s.taobao.com/search?q=abc&spm=a';
    const page = await open(t, search, '<a href="' + original + '">商品</a>');
    assert.equal(page.url(), 'https://s.taobao.com/search?q=abc');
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
    assert.match(script, /^\/\/ @match\s+\*:\/\/space\.bilibili\.com\/\*$/m);
    assert.match(script, /^\/\/ @match\s+\*:\/\/search\.bilibili\.com\/\*$/m);
    assert.match(script, /^\/\/ @match\s+\*:\/\/t\.bilibili\.com\/\*$/m);
    assert.match(script, /^\/\/ @match\s+\*:\/\/live\.bilibili\.com\/\*$/m);
    assert.doesNotMatch(script, /^\/\/ @match\s+\*:\/\/\*\.bilibili\./m);
    for (const host of ['www.google.com', 'www.google.com.hk', 'www.google.com.tw', 'www.google.co.jp']) {
        assert.match(script, new RegExp(`^// @match\\s+\\*://${host.replaceAll('.', '\\.')}/search\\*$`, 'm'));
    }
    assert.doesNotMatch(script, /^\/\/ @match\s+\*:\/\/\*\.google\./m);
    const grants = new Set([...script.matchAll(/^\/\/ @grant\s+(\S+)/gm)].map(m => m[1]));
    const used = new Set(script.match(/\bGM_\w+(?=\()|window\.onurlchange(?= )/g));
    assert.deepEqual(grants, used);
    const urls = [...script.matchAll(/^\/\/ @(?:update|download)URL\s+(\S+)/gm)].map(m => m[1]);
    const raw = 'https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/url-cleaner.user.js';
    assert.deepEqual(urls, [raw, raw]);
});
