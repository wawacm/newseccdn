/* Clean ES5 player controller/bootstrap (compatible with legacy mobile browsers and WebViews). */
var YZM = {
    versions: (function () {
        var u = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
        return {
            trident: u.indexOf('Trident') > -1,
            presto: u.indexOf('Presto') > -1,
            webKit: u.indexOf('AppleWebKit') > -1,
            gecko: u.indexOf('Gecko') > -1 && u.indexOf('KHTML') === -1,
            mobile: !!u.match(/AppleWebKit.*Mobile.*/),
            ios: !!u.match(/\(i[^;]+;( U;)? CPU.+Mac OS X/),
            android: u.indexOf('Android') > -1 || u.indexOf('Adr') > -1,
            iPhone: u.indexOf('iPhone') > -1,
            iPad: u.indexOf('iPad') > -1,
            webApp: u.indexOf('Safari') === -1,
            weixin: u.indexOf('MicroMessenger') > -1,
            qq: u.match(/\sQQ/i) == ' qq'
        };
    })(),
    _safeMsg: function (msg) {
        if (typeof window !== 'undefined' && window.layer && typeof window.layer.msg === 'function') {
            window.layer.msg(msg);
        } else if (YZM.dp && typeof YZM.dp.notice === 'function') {
            YZM.dp.notice(msg);
        }
    },
    _applyDefaults: function () {
        if (typeof up === 'undefined' || !up) { window.up = { usernum: '0', pbgjz: '' }; }
        if (typeof up.pbgjz !== 'string') { up.pbgjz = ''; }
        config.logo = config.logo || '';
        config.group_id = config.group_id || 0;
        config.group = config.group || 0;
        config.user = config.user || '游客';
        if (typeof config.autoplay === 'undefined') { config.autoplay = YZM.versions.mobile ? 0 : 'on'; }
        config.sendtime = config.sendtime || 3;
        config.av = config.av || '';
        config.color = config.color || '#00ced1';
        config.background_color = config.background_color || '#111216';
        config.background_url = config.background_url || '';
        config.title = config.title || '';
        config.font_color = config.font_color || '#ffffff';
        config.style = config.style || '';
        config.time = config.time || '';
        config.fullscreen = false;
        if (typeof window.danmuon === 'undefined') { window.danmuon = 'on'; }
    },
    start: function () {
        var launched = false;
        function launchFallback() {
            if (launched) { return; }
            launched = true;
            YZM._applyDefaults();
            YZM.play(config.url);
        }
        if (typeof $ === 'undefined' || typeof $.ajax !== 'function') {
            launchFallback();
            return;
        }
        $.ajax({
            url: config.api + '?ac=getdate',
            dataType: 'json',
            timeout: 6000,
            success: function (e) {
                if (launched) { return; }
                if (!e || !e.data || typeof e.data !== 'object') {
                    launchFallback();
                    return;
                }
                launched = true;
                var d = e.data;
                config.logo = d.logo || '';
                if (typeof up === 'undefined' || !up) { window.up = { usernum: '0' }; }
                up.pbgjz = typeof d.pbgjz === 'string' ? d.pbgjz : '';
                config.group_id = d.group_id;
                config.group = d.group;
                config.user = d.user;
                config.autoplay = d.autoplay;
                config.sendtime = d.sendtime;
                config.av = d.av ? d.av : '';
                config.color = d.color || '#00ced1';
                config.background_color = d.background_color || '';
                config.background_url = d.background_url || '';
                config.title = d.title;
                config.pic = (!d.pic || d.pic === '') ? config.pic : d.pic;
                config.font_color = d.font_color || '';
                config.style = d.style || '';
                config.time = d.time;
                config.fullscreen = false;
                window.danmuon = d.danmuon;

                YZM.play(config.url);
            },
            error: function () {
                launchFallback();
            }
        });
    },
    play: function (url) {
        if (!window.danmuon || config.live) {
            YZM.player.play(url);
        } else {
            if (config.av != '') {
                YZM.player.bdplay(url);
            } else {
                YZM.player.dmplay(url);
            }
        }
        $(function () {
            $('.yzmplayer-setting-speeds,.yzmplayer-setting-speed-item').on('click', function () {
                $('.speed-stting').toggleClass('speed-stting-open');
            });
            $('.speed-stting .yzmplayer-setting-speed-item').click(function () {
                $('.yzmplayer-setting-speeds .title').text($(this).text());
            });
            $('.yzmplayer .yzmplayer-showing').css({ top: '50%', left: '50%' });
        });
        $('.yzmplayer-fulloff-icon').on('click', function () {
            if (YZM.dp && YZM.dp.fullScreen) { YZM.dp.fullScreen.cancel(); }
        });
        $('#pipBtn').on('click', function () {
            if (!YZM.dp || !YZM.dp.video) { return; }
            try {
                if (YZM.dp.video !== document.pictureInPictureElement) {
                    if (typeof YZM.dp.video.requestPictureInPicture === 'function') { YZM.dp.video.requestPictureInPicture(); }
                } else if (typeof document.exitPictureInPicture === 'function') {
                    document.exitPictureInPicture();
                }
            } catch (_) {}
        });
        $('.yzmplayer-showing').on('click', function () {
            if (YZM.dp && typeof YZM.dp.play === 'function') { YZM.dp.play(); }
            $('.vod-pic').remove();
        });
        $('.yzmplayer-setting-loop').remove();
        var css = '';
        css += '.yzm-yzmplayer-send-icon,.yzmplayer-setting-speeds:hover .title{background:' + config.color + '!important;}';
        css += '.showdan-setting .yzmplayer-toggle input+label {border: 1px solid ' + config.color + ' !important;background: ' + config.color + ' !important;}';
        css += '.yzmplayer-controller .yzmplayer-icons .yzmplayer-toggle .checked{background:' + config.color + '}';
        if (config.background_url) { css += ' .loading .pic { background: url(' + config.background_url + ') no-repeat !important; }'; }
        if (config.background_color) { css += '#loading-box{background-image:radial-gradient(' + config.background_color + ') !important ;}'; }
        if (config.font_color) { css += '#loading-box span{color:' + config.font_color + '!important ;}'; }
        if (config.style) { css += config.style; }
        var sheet = document.createElement('style');
        sheet.textContent = css;
        document.head.appendChild(sheet);
        YZM.jump.head();
    },
    dmid: function () { YZM.id = config.id; },
    load: function () {
        $('#loading-box').remove();
        YZM.danmu.send();
        YZM.danmu.list();
        YZM.def();
        if (YZM.dp && YZM.dp.danmaku && typeof YZM.dp.danmaku.opacity === 'function') {
            YZM.dp.danmaku.opacity(1);
        }
    },
    def: function () {
        YZM.stime = 0;
        YZM.headt = (typeof yzmck !== 'undefined' && yzmck.get) ? yzmck.get('headt') : null;
        YZM.lastt = (typeof yzmck !== 'undefined' && yzmck.get) ? yzmck.get('lastt') : null;
        YZM.last_tip = (parseInt(YZM.lastt, 10) || 0) + 10;
        YZM.frists = (typeof yzmck !== 'undefined' && yzmck.get) ? yzmck.get('frists') : null;
        YZM.lasts = (typeof yzmck !== 'undefined' && yzmck.get) ? yzmck.get('lasts') : null;
        YZM.playtime = Number(YZM.getCookie('time_' + config.url)) || 0;
        YZM.ctime = YZM.formatTime(YZM.playtime);
        YZM.dp.on('loadedmetadata', function () { YZM.loadedmetadataHandler(); });
        YZM.dp.on('fullscreen', function () {
            if (/Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
                try {
                    if (window.screen && screen.orientation && typeof screen.orientation.lock === 'function') {
                        var p = screen.orientation.lock('landscape');
                        if (p && typeof p.catch === 'function') { p.catch(function () {}); }
                    }
                } catch (_) {}
            }
            $('#stats').show();
            $('#vodtitle').show();
            config.fullscreen = true;
        });
        YZM.dp.on('fullscreen_cancel', function () {
            config.fullscreen = false;
            if (config.title != 'on') { $('#vodtitle').hide(); }
            $('#stats').hide();
        });
        YZM.dp.on('ended', function () { YZM.endedHandler(); });
        $('.icon-xj').off('click.movieNext').on('click.movieNext', YZM.video.next);
        YZM.dp.on('timeupdate', function () { YZM.timeupdateHandler(); });
        YZM.jump.def();
    },
    video: {
        next: function () {
            if (config.next && window.parent !== window) {
                window.parent.postMessage('movie:next', window.location.origin);
            }
        },
        seek: function () { if (YZM.dp) { YZM.dp.seek(YZM.playtime); } },
        end: function () { YZM._safeMsg('播放结束啦=。='); },
        con_play: function () {
            var cplayer = '<div class="memory-play-wrap"><div class="memory-play"><span class="close">×</span><span>已跳转到上次观看位置 </span><span>' + YZM.ctime + '</span></div></div>';
            $('.yzmplayer-cplayer').append(cplayer);
            YZM.video.seek();
            if (YZM.dp && typeof YZM.dp.play === 'function') { YZM.dp.play(); }
            $('.close').on('click', function () { $('.memory-play-wrap').remove(); });
            setTimeout(function () { $('.memory-play-wrap').remove(); }, 3000);
            $('.conplaying').on('click', function () {
                $('#loading-box').remove();
                if (YZM.dp && typeof YZM.dp.play === 'function') { YZM.dp.play(); }
                YZM.jump.head();
            });
        }
    },
    jump: {
        def: function () {
            var h = '.yzmplayer-setting-jfrist label';
            var l = '.yzmplayer-setting-jlast label';
            var f = '#fristtime';
            var j = '#jumptime';
            function er() { YZM._safeMsg('请输入有效时间哟！'); }
            function su() { YZM._safeMsg('设置完成，将在刷新或下一集生效'); }
            function a(b, c, d, e, g, t) {
                $(b).on('click', function () {
                    var o = $(t).val();
                    if (o > 0) {
                        $(b).toggleClass('checked');
                        su();
                        g = $(t).val();
                        if (typeof yzmck !== 'undefined' && yzmck.set) { yzmck.set(e, g); }
                    } else {
                        er();
                    }
                });
                if (d == 1) {
                    $(b).addClass('checked');
                    $(b).click(function () {
                        var o = $(t).val();
                        if (o > 0) { if (typeof yzmck !== 'undefined' && yzmck.set) { yzmck.set(c, 0); } } else { er(); }
                    });
                } else {
                    $(b).click(function () {
                        var o = $(t).val();
                        if (o > 0) { if (typeof yzmck !== 'undefined' && yzmck.set) { yzmck.set(c, 1); } } else { er(); }
                    });
                }
            }
            a(h, 'frists', YZM.frists, 'headt', YZM.headt, f);
            a(l, 'lasts', YZM.lasts, 'lastt', YZM.lastt, j);
            $(f).attr({ value: YZM.headt });
            $(j).attr({ value: YZM.lastt });
            YZM.jump.last();
        },
        head: function () {
            if (YZM.stime > YZM.playtime) { YZM.playtime = YZM.stime; }
            if (YZM.frists == 1) {
                if (YZM.headt > YZM.playtime || YZM.playtime == 0) { YZM.jump_f = 1; } else { YZM.jump_f = 0; }
            }
            if (YZM.jump_f == 1 && YZM.dp) {
                YZM.dp.seek(YZM.headt);
                YZM.dp.notice('已为您跳过片头');
            }
        },
        last: function () {
            if (config.next && config.next !== '') {
                if (YZM.lasts == 1) {
                    if (YZM._lastTimer) { clearInterval(YZM._lastTimer); }
                    YZM._lastTimer = setInterval(function () {
                        if (!YZM.dp || !YZM.dp.video || !isFinite(YZM.dp.video.duration)) { return; }
                        var e = YZM.dp.video.duration - YZM.dp.video.currentTime;
                        if (e < YZM.last_tip) { YZM.dp.notice('即将为您跳过片尾'); }
                        if (YZM.lastt > 0 && e < YZM.lastt) {
                            YZM.setCookie('time_' + config.url, '', -1);
                            clearInterval(YZM._lastTimer);
                            YZM.video.next();
                        }
                    }, 1000);
                }
            } else {
                $('.icon-xj').remove();
            }
        },
        ad: function () {}
    },
    danmu: {
        send: function () {
            var g = $('.yzm-yzmplayer-send-icon');
            var d = $('#dmtext');
            var h = '.yzmplayer-comment-setting-';
            $(h + 'color input').on('click', function () {
                var r = $(this).attr('value');
                setTimeout(function () { d.css({ color: r }); }, 100);
            });
            $(h + 'type input').on('click', function () {
                var t = $(this).attr('value');
                setTimeout(function () { d.attr('dmtype', t); }, 100);
            });
            $(h + 'font input').on('click', function () {
                var t = $(this).attr('value');
                setTimeout(function () { d.attr('size', t); }, 100);
            });
            g.on('click', function () {
                var el = document.getElementById('dmtext');
                var a = el ? String(el.value || '').replace(/^\s+|\s+$/g, '') : '';
                var b = d.attr('dmtype');
                var c = d.css('color');
                var z = d.attr('size');
                if (config.group > 0 && config.group_id == 0) { YZM._safeMsg('登陆才能发弹幕'); return; }
                if (config.group > 0 && config.group_id < config.group) { YZM._safeMsg('您当前的会员等级，不支持发送弹幕'); return; }
                var words = String((typeof up !== 'undefined' && up && up.pbgjz) || '');
                if (words) {
                    var jzword = words.split(',');
                    for (var i = 0; i < jzword.length; i++) {
                        if (jzword[i] && a.indexOf(jzword[i]) !== -1) {
                            YZM._safeMsg('请勿发送无意义内容，规范您的弹幕内容');
                            return;
                        }
                    }
                }
                if (a.length < 1) { YZM._safeMsg('要输入弹幕内容啊喂！'); return; }
                var e = Date.parse(new Date());
                var f = (typeof yzmck !== 'undefined' && yzmck.get) ? Number(yzmck.get('dmsent')) || 0 : 0;
                var sendInterval = Number(config.sendtime) || 3;
                if (f && e - f < sendInterval * 1000) {
                    YZM._safeMsg('请勿频繁操作！发送弹幕需间隔' + sendInterval + '秒~');
                    return;
                }
                d.val('');
                if (YZM.dp && YZM.dp.danmaku) {
                    YZM.dp.danmaku.send({ text: a, color: c, type: b, size: z });
                }
                if (typeof yzmck !== 'undefined' && yzmck.set) { yzmck.set('dmsent', e); }
            });
            function k() { g.trigger('click'); }
            d.keydown(function (e) { if (e.keyCode == 13) { k(); } });
        },
        relist: function () {
            var list = $('.list-show').empty();
            $.ajax({
                url: config.api + '?ac=get&id=' + encodeURIComponent(YZM.id || config.id),
                cache: false, dataType: 'json',
                success: function (d) {
                    if (!d || d.code != 23 || !Array.isArray(d.danmuku)) return;
                    $('.danmuku-num').text(d.danum || d.danmuku.length);
                    d.danmuku.forEach(function (item) {
                        if (!Array.isArray(item)) return;
                        var seconds = Number(item[0]), user = String(item[8] || '游客');
                        if (!isFinite(seconds) || seconds < 0) return;
                        if (/导入|douban/i.test(user)) user = '游客';
                        var text = String(item[4] || ''), label = text + ' [' + user + ']';
                        var row = $('<d class="danmuku-list">').attr('time', seconds);
                        $('<li>').text(YZM.formatTime(seconds)).appendTo(row);
                        $('<li>').text(label).attr('title', label).appendTo(row);
                        $('<li>').text(String(item[6] || '')).attr('title', '用户：' + user).appendTo(row);
                        $('<li class="report">').text('举报').on('click', function () {
                            YZM.danmu.report(item[5], d.name, '[' + user + '] ' + text, item[3]);
                        }).appendTo(row);
                        row.on('dblclick', function () { if (YZM.dp) YZM.dp.seek(seconds); });
                        list.append(row);
                    });
                }
            });
        },
        list: function () {
            $('.yzmplayer-list-icon,.yzm-yzmplayer-send-icon').on('click', function () { YZM.danmu.relist(); });
            var liyih = '<div class="dmrules"><button type="button" class="movie-etiquette-trigger" aria-haspopup="dialog">弹幕礼仪</button></div>';
            $('div.yzmplayer-comment-box:last').append(liyih);
            $('.yzmplayer-watching-number').text((typeof up !== 'undefined' && up && up.usernum) || '0');
            $('.yzmplayer-info-panel-item-title-amount .yzmplayer-info-panel-item-title').html('违规词');
            var pbgjz = (typeof up !== 'undefined' && up && up.pbgjz) || '';
            for (var i = 0; i < pbgjz.length; i++) {
                $('<e>').text(pbgjz[i]).appendTo('#vod-title');
            }
            function add(div1, div2, div3, div4) {
                $(div1).click(function () {
                    $(div2).toggleClass(div3);
                    if (div4) { $(div4).remove(); }
                });
            }
            add('.yzmplayer-list-icon', '.yzmplayer-danmu', 'show');
            $('.yzmplayer-danmu').mouseleave(function () { $('.yzmplayer-danmu').removeClass('show'); });
        },
        report: function (a, b, c, d) {
            if (!window.layer || typeof window.layer.confirm !== 'function') {
                YZM.danmu.post_r(a, b, c, d, '垃圾广告');
                return;
            }
            layer.confirm($('<span>').text(String(c)).html(), {
                anim: 1,
                title: '举报弹幕',
                btn: ['违法违禁', '色情低俗', '恶意刷屏', '赌博诈骗', '人身攻击', '侵犯隐私', '垃圾广告', '剧透', '引战'],
                btn3: function () { YZM.danmu.post_r(a, b, c, d, '恶意刷屏'); },
                btn4: function () { YZM.danmu.post_r(a, b, c, d, '赌博诈骗'); },
                btn5: function () { YZM.danmu.post_r(a, b, c, d, '人身攻击'); },
                btn6: function () { YZM.danmu.post_r(a, b, c, d, '侵犯隐私'); },
                btn7: function () { YZM.danmu.post_r(a, b, c, d, '垃圾广告'); },
                btn8: function () { YZM.danmu.post_r(a, b, c, d, '剧透'); },
                btn9: function () { YZM.danmu.post_r(a, b, c, d, '引战'); }
            }, function () {
                YZM.danmu.post_r(a, b, c, d, '违法违禁');
            }, function () {
                YZM.danmu.post_r(a, b, c, d, '色情低俗');
            });
        },
        post_r: function (a, b, c, d, type) {
            $.ajax({
                type: 'get',
                url: config.api + '?ac=report&cid=' + encodeURIComponent(d) + '&user=' + encodeURIComponent(a) + '&type=' + encodeURIComponent(type) + '&title=' + encodeURIComponent(b) + '&text=' + encodeURIComponent(c),
                cache: false,
                dataType: 'json',
                success: function () { YZM._safeMsg('举报成功！感谢您为守护弹幕作出了贡献'); },
                error: function () { YZM._safeMsg('服务故障 or 网络异常，稍后再试！'); }
            });
        }
    },
    setCookie: function (c_name, value) {
        try { window.sessionStorage.setItem(c_name, value); } catch (_) {}
    },
    getCookie: function (c_name) {
        try { return window.sessionStorage.getItem(c_name); } catch (_) { return null; }
    },
    formatTime: function (seconds) {
        var s = Number(seconds) || 0;
        return [parseInt(s / 60 / 60, 10), parseInt(s / 60 % 60, 10), parseInt(s % 60, 10)].join(':').replace(/\b(\d)\b/g, '0$1');
    },
    loadedmetadataHandler: function () {
        if (!YZM.dp || !YZM.dp.video) { return; }
        if (YZM.playtime > 0 && YZM.dp.video.currentTime < YZM.playtime) {
            setTimeout(function () { YZM.video.con_play(); }, 1000);
        } else {
            setTimeout(function () {
                if (!window.danmuon) {
                    YZM.jump.head();
                } else if (YZM.dp && typeof YZM.dp.notice === 'function') {
                    YZM.dp.notice('视频已准备就绪，即将为您播放');
                }
            }, 1000);
        }
        YZM.dp.on('timeupdate', function () { YZM.timeupdateHandler(); });
    },
    timeupdateHandler: function () {
        if (!YZM.dp || !YZM.dp.video) { return; }
        YZM.setCookie('time_' + config.url, YZM.dp.video.currentTime, 24);
    },
    endedHandler: function () {
        YZM.setCookie('time_' + config.url, '', -1);
        if (config.next && config.next !== '') {
            if (YZM.dp && typeof YZM.dp.notice === 'function') { YZM.dp.notice('2s后,将自动为您播放下一集'); }
            setTimeout(function () { YZM.video.next(); }, 2000);
        } else {
            if (YZM.dp && typeof YZM.dp.notice === 'function') { YZM.dp.notice('视频播放已结束'); }
            setTimeout(function () { YZM.video.end(); }, 2000);
        }
    },
    player: {
        play: function (url) {
            $('body').addClass('danmu-off');
            YZM.dp = new yzmplayer({
                element: document.getElementById('player'),
                autoplay: config.autoplay,
                theme: config.color,
                logo: config.logo,
                live: config.live,
                video: { url: url, pic: config.pic, type: 'auto' },
                contextmenu: []
            });
            $('body').append('<style type="text/css">#loading-box{display: none;}</style>');
            YZM.def();
            YZM.jump.head();
        },
        dmplay: function (url) {
            YZM.dmid();
            YZM.dp = new yzmplayer({
                autoplay: config.autoplay,
                element: document.getElementById('player'),
                theme: config.color,
                logo: config.logo,
                live: config.live,
                video: { url: url, pic: config.pic, type: 'auto' },
                danmaku: { id: YZM.id, api: config.api + '?ac=dm', user: config.user },
                contextmenu: []
            });
            YZM.load();
        },
        bdplay: function (url) {
            YZM.dmid();
            YZM.dp = new yzmplayer({
                autoplay: config.autoplay,
                element: document.getElementById('player'),
                theme: config.color,
                logo: config.logo,
                live: config.live,
                video: { url: url, pic: config.pic, type: 'auto' },
                danmaku: { id: YZM.id, api: config.api + '?ac=dm', user: config.user, addition: [config.api + 'bilibili/?av=' + config.av] },
                contextmenu: []
            });
            YZM.load();
        }
    }
};
