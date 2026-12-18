// ==UserScript==
// @name         淘宝天猫商品页验证码弹窗关闭助手
// @namespace    https://github.com/zhiqiangme/UserScripts
// @version      1.1.0
// @description  淘宝和天猫商品页出现可关闭的验证码弹窗时刷新一次。同一标签页内同一商品不重复刷新。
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

    // 仅识别商品页上带关闭图标的弹窗，独立验证页和其他对话框交给用户处理。
    const widgets = document.getElementsByClassName('J_MIDDLEWARE_FRAME_WIDGET');
    const frameHosts = ['h5api.m.taobao.com', 'h5api.m.tmall.com'];
    const closeIcon = '/tfs/TB1QZN.CYj1gK0jSZFuXXcrHpXa-200-200.png';
    let pending = false;

    function reloadOnce() {
        const ids = new URLSearchParams(location.search).getAll('id');
        if (ids.length !== 1 || !/^\d+$/.test(ids[0])) return;
        // 仅按商品 ID 记录，换规格或清理跟踪参数不会重置次数。无法可靠记录时不刷新。
        const key = 'taobao-popup-closer:reloaded:' + ids[0];
        try {
            if (sessionStorage.getItem(key)) return;
            sessionStorage.setItem(key, '1');
        } catch {
            return;
        }
        location.reload();
    }

    function checkPopup() {
        pending = false;
        if (location.pathname !== '/item.htm') return;
        for (const widget of widgets) {
            if (widget.parentElement !== document.body) continue;
            const frame = widget.querySelector(':scope > iframe');
            const icon = frame?.previousElementSibling;
            if (!icon?.matches('img')) continue;

            const url = URL.parse(frame.src);
            if (url?.protocol !== 'https:' || !frameHosts.includes(url.host)
                || !url.pathname.endsWith('/_____tmd_____/punish')
                || URL.parse(icon.src)?.pathname !== closeIcon) continue;

            // 只处理当前可见的弹窗，多层叠加时也只触发一次。
            const rect = icon.getBoundingClientRect();
            if (!rect.width || !rect.height || !frame.getClientRects().length) continue;
            if (document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) !== icon) continue;
            observer.disconnect();
            if (!document.body.innerText.includes('访问异常提示')) reloadOnce();
            return;
        }
    }

    function scheduleCheck() {
        if (pending || !widgets.length) return;
        pending = true;
        requestAnimationFrame(checkPopup);
    }

    const observer = new MutationObserver(scheduleCheck);
    observer.observe(document.body, {
        childList: true, subtree: true, attributeFilter: ['src', 'class', 'style', 'hidden'],
    });
    scheduleCheck();
})();
