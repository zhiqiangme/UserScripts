// ==UserScript==
// @name         弹窗清理助手
// @name:en      Popup Cleaner
// @namespace    https://github.com/zhiqiangme/UserScripts
// @version      1.5.0
// @description  淘宝、天猫出现可关闭的验证码弹窗、电脑版商品页扫码领券弹窗，或淘宝首页超值好物精选、红包即将过期弹窗时限次刷新，不模拟点击。
// @description:en Reload Taobao and Tmall pages once for dismissible captchas, desktop product coupon QR popups, or Taobao homepage deals and red-packet reminders, without simulating clicks.
// @author       zhiqiangme
// @license      MIT
// @homepageURL  https://github.com/zhiqiangme/UserScripts/tree/main/scripts/popup-cleaner
// @supportURL   https://github.com/zhiqiangme/UserScripts/issues
// @updateURL    https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/popup-cleaner/popup-cleaner.user.js
// @downloadURL  https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/popup-cleaner/popup-cleaner.user.js
// @icon         data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2040%2040%22%3E%3Crect%20width%3D%2240%22%20height%3D%2240%22%20rx%3D%2210%22%20fill%3D%22%231b4965%22%2F%3E%3Cpath%20d%3D%22M20%2011H12a4%204%200%200%200-4%204v13a4%204%200%200%200%204%204h15a4%204%200%200%200%204-4v-8M15.5%2017.5l8%208m0-8l-8%208%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%223.2%22%20stroke-linecap%3D%22round%22%2F%3E%3Cpath%20fill%3D%22%23b9f37b%22%20d%3D%22M30%204l1.6%204.4L36%2010l-4.4%201.6L30%2016l-1.6-4.4L24%2010l4.4-1.6z%22%2F%3E%3C%2Fsvg%3E
// @match        https://item.taobao.com/item.htm*
// @match        https://detail.tmall.com/item.htm*
// @match        https://s.taobao.com/search*
// @match        https://www.taobao.com/
// @match        https://www.taobao.com/?*
// @match        https://www.taobao.com/index.htm*
// @match        https://cart.taobao.com/
// @match        https://cart.taobao.com/?*
// @match        https://cart.taobao.com/cart.htm*
// @match        https://cart.tmall.com/cart/myCart.htm*
// @match        https://buyertrade.taobao.com/trade/itemlist/list_bought_items.htm*
// @match        https://trade.taobao.com/trade/itemlist/list_bought_items.htm*
// @match        https://trade.taobao.com/trade/detail/trade_order_detail.htm*
// @match        https://trade.tmall.com/detail/orderDetail.htm*
// @match        https://wuliu.taobao.com/user/order_detail*
// @match        https://i.taobao.com/
// @match        https://i.taobao.com/?*
// @match        https://i.taobao.com/my_itaobao*
// @match        https://shoucang.taobao.com/item_collect.htm*
// @match        https://shoucang.taobao.com/shop_collect_list.htm*
// @match        https://footmark.taobao.com/
// @match        https://footmark.taobao.com/?*
// @match        https://footmark.taobao.com/footmark.htm*
// @match        https://rate.taobao.com/myRate.htm*
// @match        https://rate.taobao.com/user-rate.htm*
// @match        https://taojinbi.taobao.com/
// @match        https://taojinbi.taobao.com/?*
// @match        https://www.tmall.com/
// @match        https://www.tmall.com/?*
// @match        https://www.tmall.com/index.htm*
// @match        https://s.taobao.com/
// @match        https://s.taobao.com/?*
// @match        https://s.taobao.com/list*
// @match        https://shopsearch.taobao.com/search*
// @match        https://list.tmall.com/search_product*
// @match        https://list.tmall.com/list.htm*
// @match        https://chaoshi.tmall.com/
// @match        https://chaoshi.tmall.com/?*
// @match        https://chaoshi.tmall.com/index.htm*
// @match        https://world.taobao.com/
// @match        https://world.taobao.com/?*
// @match        https://world.taobao.com/search/search.htm*
// @match        https://world.taobao.com/item/*
// @match        https://world.taobao.com/category/*
// @match        https://world.taobao.com/product/*
// @match        https://world.taobao.com/dianpu/*
// @match        https://www.taobao.com/list/*
// @match        https://huodong.taobao.com/wow/z/tbhome/tbpc-venue/rank*
// @match        https://huodong.taobao.com/wow/z/tbhome/pc-growth/tao-coin*
// @match        https://pages-fast.m.taobao.com/wow/z/blackvip/v/pc-super*
// @match        https://consumerservice.taobao.com/
// @match        https://consumerservice.taobao.com/?*
// @match        https://helpcenter.taobao.com/index*
// @match        https://helpcenter.taobao.com/servicehall/home*
// @match        https://helpcenter.tmall.com/index*
// @match        https://helpcenter.tmall.com/servicehall/home*
// @match        https://m.taobao.com/
// @match        https://m.taobao.com/?*
// @match        https://main.m.taobao.com/
// @match        https://main.m.taobao.com/?*
// @match        https://shop.m.taobao.com/shop/shop_index.htm*
// @match        https://shop.m.taobao.com/shop/shopIndex.htm*
// @match        https://h5.m.taobao.com/awp/core/detail.htm*
// @match        https://detail.m.tmall.com/item.htm*
// @match        https://s.m.taobao.com/h5*
// @match        https://s.m.taobao.com/search.htm*
// @include      /^https:\/\/(ju|qiang|tbzb|3c|home|fushi|food|outdoor)\.taobao\.com\/([?#].*)?$/
// @include      /^https:\/\/shop\d+\.(taobao|tmall)\.com\/([?#].*)?$/
// @include      /^https:\/\/[a-z0-9-]+\.(taobao|tmall)\.com\/(index|search|category-[\d-]+|shop\/view_shop|page\/[\w-]+)\.htm([?#].*)?$/
// @exclude      /^https:\/\/(login|reg|passport|auth|oauth|pay|cashier|buy|order|checkout|refund|tousu|dispute|account|security)\.(taobao|tmall)\.com\//
// @run-at       document-end
// @noframes
// @grant        none
// ==/UserScript==

(() => {
    'use strict';

    // 同一站点的别名共用标记。交易域名只列查看页，绝不按域名整体放行。
    const routes = new Map();
    function register(type, ...paths) {
        for (const path of paths) routes.set(path, type);
    }
    const desktopProducts = ['item.taobao.com/item.htm', 'detail.tmall.com/item.htm'];
    register('product', ...desktopProducts,
        'h5.m.taobao.com/awp/core/detail.htm', 'detail.m.tmall.com/item.htm');
    register('home', 'www.taobao.com/', 'www.taobao.com/index.htm', 'www.tmall.com/', 'www.tmall.com/index.htm',
        'world.taobao.com/', 'm.taobao.com/', 'main.m.taobao.com/', 'chaoshi.tmall.com/', 'chaoshi.tmall.com/index.htm');
    register('search', 's.taobao.com/search', 'shopsearch.taobao.com/search', 'list.tmall.com/search_product.htm',
        'list.tmall.com/search_product', 'world.taobao.com/search/search.htm', 's.m.taobao.com/h5', 's.m.taobao.com/search.htm');
    register('catalog', 's.taobao.com/', 's.taobao.com/list', 'list.tmall.com/list.htm');
    register('cart', 'cart.taobao.com/', 'cart.taobao.com/cart.htm', 'cart.tmall.com/cart/myCart.htm');
    register('purchases', 'buyertrade.taobao.com/trade/itemlist/list_bought_items.htm',
        'trade.taobao.com/trade/itemlist/list_bought_items.htm');
    register('order', 'trade.taobao.com/trade/detail/trade_order_detail.htm', 'trade.tmall.com/detail/orderDetail.htm');
    register('logistics', 'wuliu.taobao.com/user/order_detail_new', 'wuliu.taobao.com/user/order_detail_new.htm',
        'wuliu.taobao.com/user/order_detail.htm');
    register('account', 'i.taobao.com/', 'i.taobao.com/my_itaobao');
    register('favorites', 'i.taobao.com/my_itaobao/itao-tool/collect', 'shoucang.taobao.com/item_collect.htm');
    register('following', 'i.taobao.com/my_itaobao/subscription', 'shoucang.taobao.com/shop_collect_list.htm');
    register('footprints', 'i.taobao.com/my_itaobao/itao-tool/footMark', 'footmark.taobao.com/', 'footmark.taobao.com/footmark.htm');
    register('coupons', 'i.taobao.com/my_itaobao/coupon');
    register('shops', 'i.taobao.com/my_itaobao/boughtshops');
    register('priceList', 'i.taobao.com/my_itaobao/pricelist');
    register('purchaseReport', 'i.taobao.com/my_itaobao/purchaseReport');
    register('ratings', 'rate.taobao.com/myRate.htm', 'rate.taobao.com/user-rate.htm');
    register('coins', 'taojinbi.taobao.com/', 'huodong.taobao.com/wow/z/tbhome/pc-growth/tao-coin');
    register('ranking', 'huodong.taobao.com/wow/z/tbhome/tbpc-venue/rank', 'huodong.taobao.com/wow/z/tbhome/tbpc-venue/ranklist');
    register('membership', 'pages-fast.m.taobao.com/wow/z/blackvip/v/pc-super');
    register('help', 'consumerservice.taobao.com/', 'helpcenter.taobao.com/index', 'helpcenter.taobao.com/servicehall/home',
        'helpcenter.tmall.com/index', 'helpcenter.tmall.com/servicehall/home');
    register('shop', 'shop.m.taobao.com/shop/shop_index.htm', 'shop.m.taobao.com/shop/shopIndex.htm');
    register('channel', 'ju.taobao.com/', 'qiang.taobao.com/', 'tbzb.taobao.com/', '3c.taobao.com/',
        'home.taobao.com/', 'fushi.taobao.com/', 'food.taobao.com/', 'outdoor.taobao.com/');

    // 已有明确路径的站点不再参与自定义店铺匹配，防止相同文件名误命中。
    const siteHosts = new Set(Array.from(routes.keys(), route => route.split('/')[0]));
    const protectedHost = /^(login|reg|passport|auth|oauth|pay|cashier|buy|order|checkout|refund|tousu|dispute|account|security|taoquan|trade|buyertrade|cart|i|rate|wuliu)\./;
    function currentPage() {
        const { protocol, host, pathname } = location;
        if (protocol !== 'https:') return;
        const path = host === 'i.taobao.com' && pathname !== '/' ? pathname.replace(/\/$/, '') : pathname;
        const route = host + path;
        if (routes.has(route)) return routes.get(route);
        if (/^(?:world\.taobao\.com\/|www\.taobao\.com\/list\/)(?:item|category|product|dianpu)\/[^/]+\.htm$/.test(route)) return 'catalog';

        // 自定义店铺域名只接受展示路径，登录、交易和个人中心不能套用店铺规则。
        if (siteHosts.has(host) || protectedHost.test(host) || !/^[a-z0-9-]+\.(taobao|tmall)\.com$/.test(host)) return;
        if ((path === '/' && /^shop\d+\./.test(host))
            || /^\/(index|search|category-\d+(-\d+)*|shop\/view_shop|page\/[\w-]+)\.htm$/.test(path)) return 'shop';
    }
    if (window !== window.top || !currentPage()) return;

    // 仅识别带关闭图标的弹窗，独立验证页和其他对话框交给用户处理。
    const widgets = document.getElementsByClassName('J_MIDDLEWARE_FRAME_WIDGET');
    const homePopups = location.host === 'www.taobao.com' ? document.getElementsByClassName('custom-pop-tmpl-wrapper') : [];
    const captchaHosts = ['h5api.m.taobao.com', 'h5api.m.tmall.com'];
    const couponPath = '/app/bsop-static/bsop-punish-test-webapp/pc_itemid_qrcode.html';
    const closeIcon = '/tfs/TB1QZN.CYj1gK0jSZFuXXcrHpXa-200-200.png';
    let pending = false;
    let handledTarget;

    function reloadTarget() {
        // 个人中心会原地切换栏目。每次重新判定路径，切到未列出的页面立即停止处理。
        const pageType = currentPage();
        if (pageType !== 'product' && pageType !== 'search') return pageType;

        const params = new URLSearchParams(location.search);
        if (pageType === 'product') {
            const ids = params.getAll('id');
            if (ids.length === 1 && /^\d+$/.test(ids[0])) return ids[0];
            return;
        }

        // 省略页码和显式第一页共用次数，排序、筛选和跟踪参数不影响计数。
        const queries = params.getAll('q');
        const pages = params.getAll('page');
        if (queries.length !== 1 || !queries[0].trim() || pages.length > 1) return;
        const rawPage = pages[0] ?? '1';
        const page = Number(rawPage);
        if (!/^\d+$/.test(rawPage) || !Number.isSafeInteger(page) || page < 1) return;
        return page + ':' + queries[0].trim();
    }

    async function reloadOnce(target) {
        try {
            let key = 'popup-cleaner:reloaded:';
            if (currentPage() === 'search') {
                // 不把搜索词明文写入会话存储。计算摘要期间，站内翻页或关闭弹窗都应取消本次刷新。
                const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(target));
                if (target !== reloadTarget() || !hasVisiblePopup()) return;
                key += 'search:' + btoa(String.fromCharCode(...new Uint8Array(digest)));
            } else {
                key += target;
            }
            // 已刷新过的结果跳过后续 DOM 变动，继续监听原地翻页或换词。
            if (sessionStorage.getItem(key)) {
                handledTarget = target;
                return;
            }
            sessionStorage.setItem(key, '1');
        } catch {
            return;
        }
        observer.disconnect();
        location.reload();
    }

    function isVisibleAtCenter(element) {
        if (!element?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        // 首页关闭按钮中心可能命中内部的叉号或图片。
        return element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    }

    function hasHomePromotion() {
        if (!homePopups.length || currentPage() !== 'home') return false;
        for (const wrapper of homePopups) {
            if (!wrapper.closest('#J_TBPC_POP_home')) continue;
            // 模块类名末尾的构建哈希会变。“9.9 元超值好物精选”是背景图，页面文本中只有按钮和商品信息。
            const panel = wrapper.querySelector(':scope > [class*="_popMask__"] > div');
            if (!panel) continue;
            let close;
            if (panel.querySelector('[class*="_header__"] > [class*="_titleImage__"]')
                && panel.querySelector('a[class*="_footer__"]')?.innerText.trim() === '去抢购') {
                close = panel.querySelector(':scope > [class*="_closeBtn__"]');
            } else if (panel.matches('[class*="_redPacketReminderWrapper__"]')
                && panel.innerText.includes('红包即将过期')
                && panel.querySelector('a[class*="_redPacketPopupActionBtn__"]')?.innerText.trim() === '查看可用商品') {
                close = panel.querySelector(':scope > [class*="_redPacketPopupClose__"]');
            }
            if (isVisibleAtCenter(close)) return true;
        }
        return false;
    }

    function hasVisibleWidget() {
        for (const widget of widgets) {
            if (widget.parentElement !== document.body) continue;
            const frame = widget.querySelector(':scope > iframe');
            const icon = frame?.previousElementSibling;
            if (!icon?.matches('img')) continue;

            const url = URL.parse(frame.src);
            if (url?.protocol !== 'https:' || URL.parse(icon.src)?.pathname !== closeIcon) continue;
            const captcha = captchaHosts.includes(url.host) && url.pathname.endsWith('/_____tmd_____/punish');
            // 扫码领券和验证码共用外壳。活动标题随促销变化，只认电脑版商品页的专用框架。
            const coupon = url.host === 'market.m.taobao.com' && url.pathname === couponPath
                && desktopProducts.includes(location.host + location.pathname);
            if (!captcha && !coupon) continue;

            // 只处理当前可见的弹窗，多层叠加时也只触发一次。
            if (!isVisibleAtCenter(icon)) continue;
            if (coupon ? !isVisibleAtCenter(frame) : !frame.getClientRects().length) continue;
            return true;
        }
        return false;
    }

    function hasVisiblePopup() {
        return (hasVisibleWidget() || hasHomePromotion()) && !document.body.innerText.includes('访问异常提示');
    }

    function checkPopup() {
        pending = false;
        const target = reloadTarget();
        if (!target || target === handledTarget || !hasVisiblePopup()) return;
        reloadOnce(target);
    }

    function scheduleCheck() {
        if (pending || (!widgets.length && !homePopups.length)) return;
        pending = true;
        requestAnimationFrame(checkPopup);
    }

    const observer = new MutationObserver(scheduleCheck);
    observer.observe(document.body, {
        childList: true, subtree: true, attributeFilter: ['src', 'class', 'style', 'hidden'],
    });
    scheduleCheck();
})();
