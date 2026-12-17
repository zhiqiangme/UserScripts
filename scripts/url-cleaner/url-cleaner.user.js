// ==UserScript==
// @name         网址净化助手
// @namespace    UserScripts/url-cleaner
// @version      1.0.0
// @description  精简淘宝、天猫商品网址和页面内的商品链接，保留所选规格，可单独复制无规格链接。
// @match        https://*.taobao.com/*
// @match        https://*.tmall.com/*
// @match        http://*.taobao.com/*
// @match        http://*.tmall.com/*
// @run-at       document-end
// @noframes
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        window.onurlchange
// ==/UserScript==

(() => {
    'use strict';

    // 这些页面可能嵌有带回跳参数的商品链接，保留整个页面的原始行为。
    if (/^(login|passport|auth|oauth|pay|cashier|trade|buy|order)\./i.test(location.hostname)) return;

    // 仅精确匹配商品详情路由。增加站点时同步检查上面的 @match 范围。
    const rules = new Map([
        ['item.taobao.com/item.htm', { product: 'id', variant: 'skuId' }],
        ['detail.tmall.com/item.htm', { product: 'id', variant: 'skuId' }],
    ]);

    function productLink(href, includeVariant = true) {
        let url;
        try {
            url = new URL(href);
        } catch {
            return null;
        }
        if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
        const rule = rules.get(url.host + url.pathname);
        if (!rule) return null;

        const params = url.searchParams;
        // 签名、临时授权或跳转链接可能依赖完整查询串，整条跳过。
        for (const key of params.keys()) {
            if (/(sign|token|auth|credential|redirect|callback|expires)|^(sig|code|policy|return_?url)$/i.test(key)) {
                return null;
            }
        }

        const ids = params.getAll(rule.product);
        const variants = params.getAll(rule.variant);
        // 以字符串保留长 ID，遇到重复或无法确定的规格时不擅自选取。
        if (ids.length !== 1 || !/^\d+$/.test(ids[0])) return null;
        if (variants.length > 1 || (variants.length && !/^\d+$/.test(variants[0]))) return null;

        url.search = '';
        url.searchParams.set(rule.product, ids[0]);
        if (includeVariant && variants.length) url.searchParams.set(rule.variant, variants[0]);
        return url.href;
    }

    function cleanAddress() {
        const clean = productLink(location.href);
        if (clean && clean !== location.href) {
            // 保留站点路由状态，不增加一次后退操作。
            history.replaceState(history.state, '', clean);
        }
    }

    function cleanAnchor(anchor) {
        const raw = anchor.getAttribute('href')?.trim();
        if (!raw || raw.startsWith('#') || anchor.hasAttribute('download')) return;
        const href = anchor.href;
        const clean = productLink(href);
        // 写 href 也会触发观察器，已净化的链接不再写入。
        if (clean && clean !== href) anchor.href = clean;
    }

    function scan(root) {
        if (root.matches('a[href]')) cleanAnchor(root);
        root.querySelectorAll('a[href]').forEach(cleanAnchor);
    }

    function copyProduct(includeVariant) {
        const link = productLink(location.href, includeVariant);
        if (link) GM_setClipboard(link, 'text');
    }

    if (productLink(location.href)) {
        GM_registerMenuCommand('复制商品链接（保留规格）', () => copyProduct(true));
        GM_registerMenuCommand('复制商品链接（仅商品 ID）', () => copyProduct(false));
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
    scan(document.documentElement);

    // 只检查新增的子树和被重写的 href，覆盖滚动加载及卡片复用。
    const observer = new MutationObserver(records => {
        for (const record of records) {
            if (record.type === 'attributes') {
                if (record.target.matches('a[href]')) cleanAnchor(record.target);
            } else {
                for (const node of record.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE && node.isConnected) scan(node);
                }
            }
        }
    });
    observer.observe(document.documentElement, {
        subtree: true, childList: true, attributeFilter: ['href'],
    });
})();
