(function (root) {
    'use strict';
    if (root.MoviePlayerControls) return;
    var doc = root.document;
    var groupSelector = '.yzmplayer-setting-speeds';
    var dismissed = 'movie-speed-dismissed';
    var opened = 'movie-speed-open';
    var hiddenDanmaku = 'movie-danmaku-disabled';
    var closing = new WeakMap();
    var style = doc.createElement('style');
    style.id = 'movie-player-controls-style';
    style.textContent = '.yzmplayer .showdan-setting .yzmplayer-toggle input:not(:checked)+label{background:#666!important;border-color:#666!important}'
        + '.yzmplayer .showdan-setting .yzmplayer-toggle input:not(:checked)+label:after{left:0!important}'
        // The vendor leaves a five-pixel hole between the button and its popup.
        // Overlap their hit areas; explicitly hold the popup open while crossing it.
        + '.yzmplayer ' + groupSelector + ' .speed-stting{bottom:calc(100% - 1px)!important}'
        + '.yzmplayer ' + groupSelector + '.' + opened + ' .speed-stting{transform:scale(1)!important;-webkit-transform:scale(1)!important;visibility:visible;pointer-events:auto;transition:none!important}'
        // The legacy 40%-wide composer overlaps the speed button in embedded players.
        // Only its actual controls, not its transparent empty area, may intercept clicks.
        + '.yzmplayer .yzmplayer-comment-box{pointer-events:none}.yzmplayer .yzmplayer-comment-box>*{pointer-events:auto}'
        // Vendor right:100px moves this link over the time display when inputs disappear.
        + '.yzmplayer.' + hiddenDanmaku + ' .dmrules{position:absolute!important;left:16px!important;right:auto!important;top:0!important;width:auto!important;margin:0!important;padding:0 6px!important}'
        + '.yzmplayer.' + hiddenDanmaku + ' .yzmplayer-comment-setting-icon,.yzmplayer.' + hiddenDanmaku + ' .yzmplayer-comment-setting-box,.yzmplayer.' + hiddenDanmaku + ' .yzmplayer-comment-input,.yzmplayer.' + hiddenDanmaku + ' .yzm-yzmplayer-comment-input,.yzmplayer.' + hiddenDanmaku + ' .yzmplayer-send-icon,.yzmplayer.' + hiddenDanmaku + ' .yzm-yzmplayer-send-icon{display:none!important}'
        + '.yzmplayer ' + groupSelector + '.' + dismissed + ' .speed-stting{transform:scale(0)!important;-webkit-transform:scale(0)!important;visibility:hidden;pointer-events:none;transition:none!important}';
    (doc.head || doc.documentElement).appendChild(style);
    function closest(target, selector) {
        if (target && target.nodeType !== 1) target = target.parentElement;
        return target && target.closest ? target.closest(selector) : null;
    }
    function cancelClose(group) {
        if (!closing.has(group)) return;
        root.clearTimeout(closing.get(group));
        closing.delete(group);
    }
    function close(group) {
        cancelClose(group);
        group.classList.add(dismissed);
        group.classList.remove(opened);
        group.classList.remove('speed-stting-open');
        var menu = group.querySelector('.speed-stting');
        if (menu) menu.classList.remove('speed-stting-open');
        group.setAttribute('aria-expanded', 'false');
    }
    function open(group) {
        cancelClose(group);
        group.classList.remove(dismissed);
        group.classList.add(opened);
        var menu = group.querySelector('.speed-stting');
        if (menu) menu.classList.add('speed-stting-open');
        group.setAttribute('aria-expanded', 'true');
    }
    function syncDanmaku(player) {
        if (!player) return;
        var toggle = player.querySelector('.yzmplayer-showdan-setting-input');
        if (!toggle) return;
        if (toggle.checked) player.classList.remove(hiddenDanmaku);
        else {
            player.classList.add(hiddenDanmaku);
            var panel = player.querySelector('.yzmplayer-comment-setting-box');
            if (panel) panel.classList.remove('yzmplayer-comment-setting-open');
        }
    }
    function scan(node) {
        if (!node || node.nodeType !== 1) return;
        var toggle = closest(node, '.yzmplayer-showdan-setting-input') || node.querySelector('.yzmplayer-showdan-setting-input');
        if (toggle) syncDanmaku(closest(toggle, '.yzmplayer'));
        var players = node.querySelectorAll('.yzmplayer');
        for (var i = 0; i < players.length; i++) syncDanmaku(players[i]);
    }
    function danmakuChange(event) {
        var toggle = closest(event.target, '.showdan-setting');
        if (!toggle) return;
        var player = closest(toggle, '.yzmplayer');
        // A macrotask is intentional: WebKit can flush Promise callbacks between
        // capture and target listeners of a real native click. Read AFTER vendor toggles.
        root.setTimeout(function () { if (player && player.isConnected) syncDanmaku(player); }, 0);
    }
    function closeAll() {
        var groups = doc.querySelectorAll(groupSelector);
        for (var i = 0; i < groups.length; i++) close(groups[i]);
    }
    function click(event) {
        danmakuChange(event);
        var group = closest(event.target, groupSelector);
        if (!group) { closeAll(); return; }
        var item = closest(event.target, '.yzmplayer-setting-speed-item');
        var wasOpen = group.classList.contains(opened);
        // Run after legacy handlers even if they stop propagation. Let the original
        // player set/persist playback speed exactly once; only manage the menu here.
        root.setTimeout(function () {
            if (!group.isConnected) return;
            if (item || wasOpen) { close(group); return; }
            open(group);
        }, 0);
    }
    function over(event) {
        var group = closest(event.target, groupSelector);
        if (!group) return;
        cancelClose(group);
        if (!group.contains(event.relatedTarget)) open(group);
    }
    function out(event) {
        var group = closest(event.target, groupSelector);
        if (!group || group.contains(event.relatedTarget)) return;
        cancelClose(group);
        closing.set(group, root.setTimeout(function () {
            closing.delete(group);
            if (group.isConnected) close(group);
        }, 250));
    }
    function key(event) { if (event.key === 'Escape') closeAll(); }
    doc.addEventListener('click', click, true);
    doc.addEventListener('mouseover', over, true);
    doc.addEventListener('mouseout', out, true);
    doc.addEventListener('keydown', key, true);
    doc.addEventListener('change', danmakuChange, true);
    doc.addEventListener('DOMContentLoaded', function () { scan(doc.documentElement); }, true);
    scan(doc.documentElement);
    if (root.MutationObserver) {
        new root.MutationObserver(function (records) {
            for (var i = 0; i < records.length; i++) {
                for (var j = 0; j < records[i].addedNodes.length; j++) scan(records[i].addedNodes[j]);
            }
        }).observe(doc.documentElement, {childList: true, subtree: true});
    }
    root.MoviePlayerControls = {version: '20261017i'};
})(window);
