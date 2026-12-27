// ==UserScript==
// @name         网址净化助手
// @name:en      URL Cleaner
// @namespace    https://github.com/zhiqiangme/UserScripts
// @version      1.6.0
// @description  精简淘宝、天猫、B 站和 Google 搜索链接。支持 B 站视频、空间、搜索、动态、专栏、番剧和直播，保留筛选条件和播放进度，支持复制商品链接。
// @description:en Clean Taobao, Tmall, Bilibili and Google Search links. Keep order IDs, filters, search views and playback times.
// @author       zhiqiangme
// @license      MIT
// @homepageURL  https://github.com/zhiqiangme/UserScripts/tree/main/scripts/url-cleaner
// @supportURL   https://github.com/zhiqiangme/UserScripts/issues
// @updateURL    https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/url-cleaner.user.js
// @downloadURL  https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/url-cleaner/url-cleaner.user.js
// @icon         data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2040%2040%22%3E%3Crect%20width%3D%2240%22%20height%3D%2240%22%20rx%3D%2210%22%20fill%3D%22%23075c59%22%2F%3E%3Cpath%20d%3D%22M13%2019l-4%204a6%206%200%200%200%208%208l5-5m5-5%204-4a6%206%200%200%200-8-8l-5%205M15%2025l10-10%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%223.5%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20fill%3D%22%23b9f37b%22%20d%3D%22M11%204l2%205%205%202-5%202-2%205-2-5-5-2%205-2z%22%2F%3E%3C%2Fsvg%3E
// @match        *://*.taobao.com/*
// @match        *://*.tmall.com/*
// @match        *://www.bilibili.com/*
// @match        *://space.bilibili.com/*
// @match        *://search.bilibili.com/*
// @match        *://t.bilibili.com/*
// @match        *://live.bilibili.com/*
// @match        *://www.google.com/search*
// @match        *://www.google.com.hk/search*
// @match        *://www.google.com.tw/search*
// @match        *://www.google.co.jp/search*
// @run-at       document-end
// @noframes
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @grant        window.onurlchange
// ==/UserScript==

(() => {
    'use strict';

    const orderDetail = 'trade.taobao.com/trade/detail/trade_order_detail.htm';
    const boughtItems = '/trade/itemlist/list_bought_items.htm';
    const orderRoutes = new Set([
        orderDetail, 'trade.taobao.com' + boughtItems, 'buyertrade.taobao.com' + boughtItems,
    ]);

    // 这些子域也承载非浏览页面。页面本身和其他页面指向它的链接使用相同边界。
    const bilibiliSections = new Map([
        ['search.bilibili.com', {
            path: /^\/(?:(?:all|video|bangumi|pgc|live|article|upuser)\/?)?$/,
            tracking: /^(?:from_source|search_source)(?:=|$)/,
        }],
        ['t.bilibili.com', { path: /^\/(?:\d+\/?)?$/ }],
        ['live.bilibili.com', {
            path: /^\/(?:(?:\d+|p\/eden\/area-tags)\/?)?$/,
            tracking: /^(?:live_from|session_id|launch_id)(?:=|$)/,
        }],
    ]);

    function protectedPage(url) {
        const section = bilibiliSections.get(url.host);
        if (section) return !section.path.test(url.pathname);
        // 交易域名只放行明确的查看页。
        if (/^(?:trade|buyertrade)\./i.test(url.hostname)) {
            return !orderRoutes.has(url.host + url.pathname);
        }
        return /^(?:login|reg|passport|auth|oauth|pay|cashier|buy|order|checkout|refund|tousu|dispute)\./i.test(url.hostname);
    }
    if (protectedPage(location)) return;

    // 精确匹配域名和路径，避免把订单列表规则用于交易详情或结算页。
    const productRules = new Map([
        ['item.taobao.com/item.htm', { product: 'id', variant: 'skuId' }],
        ['detail.tmall.com/item.htm', { product: 'id', variant: 'skuId' }],
    ]);
    const cartTracking = /^(?:(?:spm|ad_id|am_id|cm_id|pm_id)(?:=|$)|from=mini$)/;
    const spmOnly = /^spm(?:=|$)/;
    const browseTracking = /^(?:spm|scm|scm_id|scm-url|pvid|utparam)(?:=|$)/;
    const accountRoutes = new Set([
        'i.taobao.com/', 'i.taobao.com/my_itaobao', 'i.taobao.com/my_itaobao/itao-tool/collect',
        'i.taobao.com/my_itaobao/itao-tool/footMark', 'i.taobao.com/my_itaobao/coupon',
        'i.taobao.com/my_itaobao/subscription', 'i.taobao.com/my_itaobao/boughtshops',
        'shoucang.taobao.com/item_collect.htm', 'shoucang.taobao.com/shop_collect_list.htm',
        'footmark.taobao.com/', 'footmark.taobao.com/footmark.htm', 'taojinbi.taobao.com/',
        'rate.taobao.com/myRate.htm', 'rate.taobao.com/user-rate.htm',
        'wuliu.taobao.com/user/order_detail_new', 'wuliu.taobao.com/user/order_detail_new.htm',
        'wuliu.taobao.com/user/order_detail.htm',
        'consumerservice.taobao.com/', 'consumerservice.taobao.com/online-help',
        'helpcenter.taobao.com/index', 'helpcenter.tmall.com/index', 'helpcenter.tmall.com/servicehall/home',
    ]);
    const browseRoutes = new Set([
        'www.taobao.com/', 'www.taobao.com/index.htm', 'www.tmall.com/', 'www.tmall.com/index.htm',
        's.taobao.com/', 's.taobao.com/search', 's.taobao.com/list', 'shopsearch.taobao.com/search',
        'list.tmall.com/search_product.htm', 'list.tmall.com/search_product', 'list.tmall.com/list.htm',
        'world.taobao.com/', 'world.taobao.com/search/search.htm', 'chaoshi.tmall.com/',
        'chaoshi.tmall.com/index.htm', 'ju.taobao.com/', 'qiang.taobao.com/', 'tbzb.taobao.com/',
        '3c.taobao.com/', 'home.taobao.com/', 'fushi.taobao.com/', 'food.taobao.com/', 'outdoor.taobao.com/',
        'huodong.taobao.com/wow/z/tbhome/tbpc-venue/rank', 'huodong.taobao.com/wow/z/tbhome/tbpc-venue/ranklist',
        'huodong.taobao.com/wow/z/tbhome/pc-growth/tao-coin', 'pages-fast.m.taobao.com/wow/z/blackvip/v/pc-super',
        'shop.m.taobao.com/shop/shop_index.htm', 'shop.m.taobao.com/shop/shopIndex.htm',
        'h5.m.taobao.com/awp/core/detail.htm', 'm.taobao.com/', 'main.m.taobao.com/',
        's.m.taobao.com/h5', 's.m.taobao.com/search.htm', 'detail.m.tmall.com/item.htm',
    ]);
    // 店铺可用自定义二级域名，限定其展示路径，不按整个域名删除参数。
    const nonShopHost = /^(?:cart|wuliu|rate|i|taoquan|account|security|buyertrade|trade)\./;
    const shopPath = /^\/(?:index\.htm|search\.htm|category-\d+(?:-\d+)*\.htm|shop\/view_shop\.htm|page\/[\w-]+\.htm)$/;
    const catalogRoute = /^(?:world\.taobao\.com\/|www\.taobao\.com\/list\/)(?:item|category|product|dianpu)\/[^/]+\.htm$/;

    function navigationTracking(url, route) {
        if (route === 'cart.taobao.com/' || route === 'cart.taobao.com/cart.htm'
            || route === 'cart.tmall.com/cart/myCart.htm') return cartTracking;
        if (orderRoutes.has(route)) return spmOnly;
        // 部分单页应用在同一个入口末尾附加斜杠，只规范匹配键，不重写原路径。
        const key = url.pathname !== '/' && route.endsWith('/') ? route.slice(0, -1) : route;
        if (accountRoutes.has(key)) return spmOnly;
        if (browseRoutes.has(key) || catalogRoute.test(route)) return browseTracking;
        if (!nonShopHost.test(url.host) && /^[a-z0-9-]+\.(?:taobao|tmall)\.com$/.test(url.host)) {
            if (shopPath.test(url.pathname) || (url.pathname === '/' && /^shop\d+\./.test(url.host))) {
                return browseTracking;
            }
        }
        return null;
    }
    const videoRoute = /^www\.bilibili\.com\/video\/(?:(BV[0-9A-Za-z]{10})|av\d+)\/?$/;
    // 仅匹配 B 站个人空间主页及常见浏览栏目，跳过设置页或未确认子路径。
    const spaceSections = new Set([
        '', 'dynamic', 'upload', 'upload/video', 'upload/opus', 'upload/audio',
        'video', 'opus', 'article', 'audio', 'album', 'lists',
        'channel/index', 'channel/detail', 'channel/series', 'channel/seriesdetail', 'channel/collectiondetail',
        'favlist', 'bangumi', 'cinema', 'subs', 'pugv',
        'relation/follow', 'relation/fans', 'fans/follow', 'fans/fans', 'fans/tags',
        'search', 'search/video', 'search/dynamic', 'search/opus', 'search/article', 'search/audio',
    ]);
    function isBilibiliSpace(url) {
        if (url.host !== 'space.bilibili.com') return false;
        const match = /^\/\d+(?:\/(.+?))?\/?$/.exec(url.pathname);
        if (!match) return false;
        const section = match[1] ?? '';
        return spaceSections.has(section) || /^lists\/\d+$/.test(section);
    }
    // 专栏等页面会自动补回尾斜杠，仅在匹配时允许两种写法，保留站点生成的原路径。
    const bilibiliBrowsePaths = [
        /^\/$/,
        /^\/(?:opus\/\d+|read\/(?:home|cv\d+)|v\/topic\/detail)\/?$/,
        /^\/bangumi\/(?:play\/(?:ep|ss)\d+|media\/md\d+)\/?$/,
        /^\/(?:anime|guochuang|movie|tv|variety|documentary)(?:\/index)?\/?$/,
        /^\/v\/popular\/(?:all|weekly|history|rank(?:\/[a-z_]+)?)\/?$/,
        /^\/c\/[a-z_]+\/?$/,
        /^\/(?:history|watchlater(?:\/list)?|list\/(?:watchlater|ml\d+))\/?$/,
    ];
    const bilibiliTracking = /^(?:trackid|track_id|spm_id_from|from_spmid|vd_source|share_from|share_medium|share_plat|share_session_id|share_source|share_tag)(?:=|$)/;
    const googleSearchRoutes = new Set([
        'www.google.com/search', 'www.google.com.hk/search',
        'www.google.com.tw/search', 'www.google.co.jp/search',
    ]);
    // 仅清理确认的搜索追踪、视口和已知入口参数，保留搜索词编码、视图、筛选和分页。
    const googleSearchTracking = /^(?:(?:sca_esv|sxsrf|ei|sei|ved|oq|uact|gs_lcrp|gs_lp|gs_lcp|gs_l|sclient|aqs|sourceid|client|rlz|iflsig|biw|bih|dpr|sa|fbs|sstk|cshid|opi)(?:=|$)|source=(?:hp|lnms|lnt)$)/;
    const googleSearchProtected = /^(?:google_abuse|gsessionid|vsrid|lsessionid|lns_surface|btnI)$/i;

    const defaults = { address: true, links: true, sku: true };
    const settings = { ...defaults, ...GM_getValue('settings', {}) };

    function cleanLink(href, includeVariant, base) {
        let url;
        try {
            url = new URL(href, base);
        } catch {
            return null;
        }
        if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port || protectedPage(url)) return null;
        const route = url.host + url.pathname;
        const rule = productRules.get(route);
        const video = videoRoute.exec(route);
        const isSpace = isBilibiliSpace(url);
        const section = bilibiliSections.get(url.host);
        const isBilibili = video || isSpace || section
            || (url.host === 'www.bilibili.com' && bilibiliBrowsePaths.some(path => path.test(url.pathname)));
        const isGoogleSearch = googleSearchRoutes.has(route);
        const tracking = isBilibili ? bilibiliTracking
            : isGoogleSearch ? googleSearchTracking : navigationTracking(url, route);
        if (!rule && !tracking) return null;

        const params = url.searchParams;
        // B 站 WBI 签名依赖完整查询参数。
        if (isBilibili && (params.has('w_rid') || params.has('wts'))) return null;
        if (route === orderDetail) {
            // 订单号可能超过安全整数范围，仅验证格式，原值连同其他业务参数原样保留。
            const ids = params.getAll('biz_order_id');
            if (ids.length !== 1 || !/^\d+$/.test(ids[0])) return null;
        }
        if (isGoogleSearch) {
            // AI 模式、人机验证豁免、识图会话和手气不错依赖原始会话参数，整条跳过。
            if (params.getAll('udm').includes('50')) return null;
            for (const key of params.keys()) {
                if (googleSearchProtected.test(key)) return null;
            }
        }
        // 签名、回跳、优惠和特殊交易可能依赖完整查询串，整条跳过。
        for (const key of params.keys()) {
            if (/sign|token|auth|credential|redirect|callback|expires|^(sig|code|policy|return_?url)$/i.test(key)
                || /coupon|voucher|promotion|activity|discount|subsidy|presale|groupbuy|seckill|^(bizScene|itemType|skuProperties|quantity)$/i.test(key)) {
                return null;
            }
        }

        if (tracking) {
            // 按原始字段过滤，保留分 P、播放时间、订单筛选等参数的编码及顺序。
            const original = url.href;
            if (video || isSpace) url.pathname = url.pathname.replace(/\/$/, '');
            // BV 号区分大小写，av 路径无法确认 bvid 是否重复。
            const duplicateBvid = video?.[1] ? 'bvid=' + video[1] : null;
            const fields = url.search.slice(1).split('&');
            const kept = fields.filter(field => field !== duplicateBvid
                && !tracking.test(field) && !section?.tracking?.test(field));
            if (kept.length !== fields.length) url.search = kept.join('&');
            if (url.href === original) return null;
            return { href: url.href, isProduct: false };
        }

        const ids = params.getAll(rule.product);
        const variants = params.getAll(rule.variant);
        // 以字符串保留长 ID，遇到重复或无法确定的规格时不擅自选取。
        if (ids.length !== 1 || !/^\d+$/.test(ids[0])) return null;
        if (variants.length > 1 || (variants.length && !/^\d+$/.test(variants[0]))) return null;

        url.search = '';
        url.searchParams.set(rule.product, ids[0]);
        if (includeVariant && variants.length) url.searchParams.set(rule.variant, variants[0]);
        return { href: url.href, isProduct: true };
    }

    // 仅在内存里记录本页被改写的值。站点换了商品或规格时，旧值立即失效。
    let address;
    const originals = new WeakMap();

    function sourceAddress() {
        if (address?.clean !== location.href) address = null;
        return address?.original ?? location.href;
    }

    function cleanAddress() {
        const original = sourceAddress();
        const link = cleanLink(original, settings.sku);
        const clean = settings.address ? link?.href : original;
        if (clean && clean !== location.href) {
            try {
                history.replaceState(history.state, '', clean);
                address = clean === original ? null : { original, clean };
            } catch (error) {
                // 浏览器限制高频历史操作时，仍允许净化链接和手动复制。
                console.warn('网址净化助手无法修改地址栏', error.name);
            }
        }
        updateCopyMenu(Boolean(link?.isProduct));
    }

    function cleanAnchor(anchor) {
        const raw = anchor.getAttribute('href');
        if (originals.get(anchor)?.clean !== raw) originals.delete(anchor);
        const previous = originals.get(anchor);
        const original = previous?.original ?? raw;
        if (!original?.trim() || original.trimStart().startsWith('#')) return;
        let target = original;
        if (settings.links && !protectedPage(location) && !anchor.hasAttribute('download')) {
            const clean = cleanLink(original, settings.sku, document.baseURI)?.href;
            if (clean && (previous || clean !== anchor.href)) target = clean;
        }
        if (raw === target) return;
        if (target === original) originals.delete(anchor);
        else originals.set(anchor, { original, clean: target });
        anchor.setAttribute('href', target);
    }

    function scan(root) {
        if (root.matches('a[href]')) cleanAnchor(root);
        root.querySelectorAll('a[href]').forEach(cleanAnchor);
    }

    let toast;
    let timer;
    function notify(text) {
        clearTimeout(timer);
        toast?.remove();
        toast = document.createElement('div');
        toast.setAttribute('role', 'status');
        toast.textContent = text;
        toast.style.cssText = 'position:fixed;bottom:32px;left:50%;transform:translateX(-50%);'
            + 'z-index:2147483647;pointer-events:none;padding:10px 18px;border-radius:10px;'
            + 'background:#075c59;color:white;font:15px/1.5 sans-serif;box-shadow:0 4px 16px #0002';
        document.body.append(toast);
        timer = setTimeout(() => toast.remove(), 2200);
    }

    function copyProduct(includeVariant) {
        const link = cleanLink(sourceAddress(), includeVariant);
        if (!link?.isProduct) return notify('当前链接无法精简');
        try {
            GM_setClipboard(link.href, 'text', () => notify('已复制商品链接'));
        } catch {
            notify('复制失败，请检查剪贴板权限');
        }
    }

    const copyMenus = [];
    function updateCopyMenu(available) {
        if (available === Boolean(copyMenus.length)) return;
        if (available) {
            copyMenus.push(GM_registerMenuCommand('复制商品链接（保留规格）', () => copyProduct(true)));
            copyMenus.push(GM_registerMenuCommand('复制商品链接（仅商品 ID）', () => copyProduct(false)));
        } else {
            for (const id of copyMenus.splice(0)) GM_unregisterMenuCommand(id);
        }
    }

    const toggles = { address: '自动净化地址栏', links: '自动净化网页链接', sku: '保留商品规格' };
    const menuIds = [];
    function renderSettings() {
        for (const id of menuIds.splice(0)) GM_unregisterMenuCommand(id);
        for (const [key, label] of Object.entries(toggles)) {
            const title = (settings[key] ? '✅ ' : '⬜ ') + label;
            menuIds.push(GM_registerMenuCommand(title, () => {
                applySettings({ [key]: !settings[key] });
            }));
        }
        menuIds.push(GM_registerMenuCommand('恢复默认设置', () => applySettings(defaults)));
        menuIds.push(GM_registerMenuCommand('问题反馈', () => {
            window.open('https://github.com/zhiqiangme/UserScripts/issues', '_blank', 'noopener,noreferrer');
        }));
    }

    function applySettings(changes) {
        const rescan = (changes.links !== undefined && changes.links !== settings.links)
            || (settings.links && changes.sku !== undefined && changes.sku !== settings.sku);
        Object.assign(settings, changes);
        GM_setValue('settings', settings);
        renderSettings();
        cleanAddress();
        if (rescan) observeLinks();
        notify('网址净化设置已保存');
    }

    // 优先使用浏览器或脚本管理器的事件，避免覆盖站点的 History API。
    if (window.navigation) {
        window.navigation.addEventListener('currententrychange', () => queueMicrotask(cleanAddress));
    } else if (window.onurlchange !== undefined) {
        window.addEventListener('urlchange', cleanAddress);
    } else {
        let last = location.href;
        setInterval(() => {
            if (last !== location.href) {
                cleanAddress();
                last = location.href;
            }
        }, 500);
    }
    window.addEventListener('pageshow', cleanAddress);
    cleanAddress();
    renderSettings();

    // 列表一次渲染可能同时报告父节点、子节点和同一链接的多次改写。
    // 每批只扫描最外层新增子树，不重复处理被它覆盖的节点。
    const observer = new MutationObserver(records => {
        const roots = new Set();
        const changed = new Set();
        for (const record of records) {
            if (record.type === 'attributes') {
                if (record.target.matches('a')) changed.add(record.target);
            } else {
                for (const node of record.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE && node.isConnected) roots.add(node);
                }
            }
        }
        function covered(node) {
            for (let parent = node.parentElement; parent; parent = parent.parentElement) {
                if (roots.has(parent)) return true;
            }
            return false;
        }
        for (const root of roots) {
            if (!covered(root)) scan(root);
        }
        for (const anchor of changed) {
            if (!anchor.isConnected || roots.has(anchor) || covered(anchor)) continue;
            if (anchor.hasAttribute('download') || originals.get(anchor)?.clean !== anchor.getAttribute('href')) {
                cleanAnchor(anchor);
            }
        }
    });

    function observeLinks() {
        observer.disconnect();
        scan(document.documentElement);
        if (settings.links) observer.observe(document.documentElement, {
            subtree: true, childList: true, attributeFilter: ['href', 'download'],
        });
    }
    observeLinks();
})();
