/* Movie uses a single first-party player. A source provides media, never script or frame URLs. */
(function (root, doc) {
    'use strict';
    var data = root.player_data || root.player_aaaa;
    if (!data || data.flag === 'down') return;

    function media(value) {
        try {
            var raw = String(value || '').trim();
            if (data.encrypt == 2) raw = unescape(root.atob(raw));
            else if (data.encrypt == 1) raw = unescape(raw);
            if (!/^(?:https?:\/\/|\/upload\/)/i.test(raw) || /[\x00-\x20\x7f<>"'`\\#$]/.test(raw)) return '';
            var url = new URL(raw, root.location.href);
            if (url.username || url.password || /(^|\.)knsvw\.com\.?$/i.test(url.hostname)) return '';
            if (!/\.(m3u8|mp4|m4v|webm|flv|mkv|mov|ts|mp3)$/i.test(url.pathname)) return '';
            return url.href;
        } catch (_) { return ''; }
    }
    var id = Number(data.id), sid = Number(data.sid), nid = Number(data.nid);
    var next = '/vodplay/' + id + '-' + sid + '-' + (nid + 1) + '/';
    if (!data.link_next || data.link_next !== next || !/^[1-9]\d*-\d+-\d+$/.test(id + '-' + sid + '-' + nid)) next = '';
    var host = doc.getElementById('playleft');
    if (!host) {
        // Cached pre-upgrade pages have no static shell.
        var script = doc.currentScript, box = doc.createElement('div');
        box.className = 'MacPlayer';
        box.style.cssText = 'background:#000;width:100%;height:100%;position:relative;overflow:hidden';
        host = doc.createElement('div');
        host.id = 'playleft';
        host.style.cssText = 'width:100%;height:100%';
        box.appendChild(host);
        if (script && script.parentNode) script.parentNode.insertBefore(box, script);
        else (doc.querySelector('.embed-responsive') || doc.body).appendChild(box);
    }
    var url = media(data.url);
    root.MacPlayer = {
        Id: id, Sid: sid, Nid: nid, PlayFrom: 'dplayer', PlayUrl: url,
        PlayLinkNext: next, PlayUrlNext: media(data.url_next), Trysee: data.trysee, Points: data.points
    };
    if (!url) {
        host.style.cssText += ';display:grid;place-items:center;color:#fff;text-align:center';
        host.textContent = '此线路没有可用的视频地址，请切换线路。';
        return;
    }

    var frame = doc.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture; encrypted-media');
    frame.setAttribute('allowfullscreen', '');
    frame.setAttribute('title', '视频播放器');
    frame.setAttribute('data-movie-player-frame', '1');
    frame.style.cssText = 'display:block;width:100%;height:100%;border:0';
    // Child requests a fixed action. No URL from a message or player setting is ever navigated.
    root.addEventListener('message', function (event) {
        if (event.source !== frame.contentWindow || event.origin !== root.location.origin || !frame.parentNode) return;
        if (event.data === 'movie:next' && next) {
            var target = next;
            next = '';
            if (root.location.search === '?lang=zh-tw') target += '?lang=zh-tw';
            root.location.assign(target);
        }
    });
    host.appendChild(frame);
    try {
        if (root.MoviePlayerFrame && root.MoviePlayerFrame.version === '20261231b') {
            root.MoviePlayerFrame.mount(frame);
            return;
        }
    } catch (_) {}
    frame.src = '/static/player/cj/dplayer-dm-20261231b.html';
})(window, document);
