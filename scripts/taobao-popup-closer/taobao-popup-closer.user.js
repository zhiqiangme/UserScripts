// ==UserScript==
// @name         淘宝天猫商品页验证码弹窗关闭助手
// @namespace    https://github.com/zhiqiangme/UserScripts
// @version      1.2.0
// @description  淘宝搜索页和淘宝、天猫商品页出现可关闭的验证码弹窗时自动刷新。同一标签页内按搜索词和页码或商品 ID 限一次。
// @author       zhiqiangme
// @license      MIT
// @homepageURL  https://github.com/zhiqiangme/UserScripts/tree/main/scripts/taobao-popup-closer
// @supportURL   https://github.com/zhiqiangme/UserScripts/issues
// @updateURL    https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/taobao-popup-closer/taobao-popup-closer.user.js
// @downloadURL  https://raw.githubusercontent.com/zhiqiangme/UserScripts/main/scripts/taobao-popup-closer/taobao-popup-closer.user.js
// @match        https://item.taobao.com/item.htm*
// @match        https://detail.tmall.com/item.htm*
// @match        https://s.taobao.com/search*
// @run-at       document-end
// @noframes
// @grant        none
// ==/UserScript==

(() => {
    'use strict';

    const paths = {
        'https://item.taobao.com': '/item.htm',
        'https://detail.tmall.com': '/item.htm',
        'https://s.taobao.com': '/search',
    };
    const path = paths[location.origin];
    if (window !== window.top || location.pathname !== path) return;
    const isSearch = path === '/search';

    // 仅识别带关闭图标的弹窗，独立验证页和其他对话框交给用户处理。
    const widgets = document.getElementsByClassName('J_MIDDLEWARE_FRAME_WIDGET');
    const frameHosts = ['h5api.m.taobao.com', 'h5api.m.tmall.com'];
    const closeIcon = '/tfs/TB1QZN.CYj1gK0jSZFuXXcrHpXa-200-200.png';
    let pending = false;
    let handledTarget;

    function reloadTarget() {
        if (location.pathname !== path) return;
        const params = new URLSearchParams(location.search);
        if (!isSearch) {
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
            let key = 'taobao-popup-closer:reloaded:';
            if (isSearch) {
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

    function hasVisiblePopup() {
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
            return !document.body.innerText.includes('访问异常提示');
        }
        return false;
    }

    function checkPopup() {
        pending = false;
        const target = reloadTarget();
        if (!target || target === handledTarget || !hasVisiblePopup()) return;
        reloadOnce(target);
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
