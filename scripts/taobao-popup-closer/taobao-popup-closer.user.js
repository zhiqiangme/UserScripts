// ==UserScript==
// @name         淘宝天猫商品页验证码弹窗关闭助手
// @namespace    https://github.com/zhiqiangme/UserScripts
// @version      1.0.0
// @description  在淘宝和天猫商品详情页自动点击验证码弹窗自带的关闭按钮，保留当前页面。
// @author       zhiqiangme
// @license      MIT
// @homepageURL  https://github.com/zhiqiangme/UserScripts/tree/main/scripts/taobao-popup-closer
// @supportURL   https://github.com/zhiqiangme/UserScripts/issues
// @updateURL    https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/taobao-popup-closer/taobao-popup-closer.user.js
// @downloadURL  https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/taobao-popup-closer/taobao-popup-closer.user.js
// @match        https://item.taobao.com/item.htm*
// @match        https://detail.tmall.com/item.htm*
// @run-at       document-end
// @noframes
// @grant        none
// ==/UserScript==

(() => {
    'use strict';

    const sites = ['https://item.taobao.com', 'https://detail.tmall.com'];
    if (window !== window.top || !sites.includes(location.origin) || location.pathname !== '/item.htm') return;

    // 关闭图标在商品页中，与跨域验证码框架并列。只认这组控件，避免误点客服等弹窗的关闭按钮。
    const widgets = document.getElementsByClassName('J_MIDDLEWARE_FRAME_WIDGET');
    const frameHosts = ['h5api.m.taobao.com', 'h5api.m.tmall.com'];
    const closeIcon = '/tfs/TB1QZN.CYj1gK0jSZFuXXcrHpXa-200-200.png';
    const clicked = new WeakSet();
    let pending = false;

    function closeTopPopup() {
        pending = false;
        if (location.pathname !== '/item.htm') return;
        for (const widget of widgets) {
            if (widget.parentElement !== document.body || clicked.has(widget)) continue;
            const frame = widget.querySelector(':scope > iframe');
            const icon = frame?.previousElementSibling;
            if (!icon?.matches('img')) continue;

            const url = URL.parse(frame.src);
            if (url?.protocol !== 'https:' || !frameHosts.includes(url.host)
                || !url.pathname.endsWith('/_____tmd_____/punish')
                || URL.parse(icon.src)?.pathname !== closeIcon) continue;

            // 多个请求可能同时生成重叠弹窗。等站点移除当前层后再处理下一层，未响应的同一层只点一次。
            const rect = icon.getBoundingClientRect();
            if (!rect.width || !rect.height || !frame.getClientRects().length) continue;
            if (document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) !== icon) continue;
            clicked.add(widget);
            icon.click();
            return;
        }
    }

    function scheduleCheck() {
        if (pending || !widgets.length) return;
        pending = true;
        requestAnimationFrame(closeTopPopup);
    }

    new MutationObserver(scheduleCheck).observe(document.body, {
        childList: true, subtree: true, attributeFilter: ['src', 'class', 'style', 'hidden'],
    });
    scheduleCheck();
})();
