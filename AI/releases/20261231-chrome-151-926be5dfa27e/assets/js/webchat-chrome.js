(() => {
    'use strict';
    const appNow = () => typeof app === 'undefined' ? null : app;
    const tw = document.documentElement.lang.startsWith('zh-Hant');
    const t = (cn, trad) => tw ? trad : cn;
    const waiting = new Map();
    const ZIP_NAME = 'wami-browser-extension-1.5.1.zip';
    const EXT_VER = '1.5.1';
    let grant = null;
    let paused = false;
    let extState = null; // null = unknown, false = missing, object = status reply
    let connecting = null;
    let probing = null;

    const context = () => ({ user: Number(appNow()?.currentUser?.id), session: Number(appNow()?.currentSession?.id) });
    const validCtx = c => Number.isSafeInteger(c.user) && c.user > 0 && Number.isSafeInteger(c.session) && c.session > 0;
    const same = (g, c = context()) => Boolean(g && g.id && g.user === c.user && g.session === c.session);
    const chip = document.getElementById('chromeShare');
    const entry = document.getElementById('myChrome');
    if (!chip || !entry) return;

    function call(op, args = {}, timeout = 45000) {
        return new Promise((resolve, reject) => {
            const call = crypto.randomUUID();
            const timer = setTimeout(() => {
                waiting.delete(call);
                reject(new Error(t('插件未响应，请检查连接。', '擴充功能未回應，請檢查連線。')));
            }, timeout);
            waiting.set(call, msg => {
                clearTimeout(timer);
                waiting.delete(call);
                if (msg.error) reject(new Error(msg.error));
                else resolve(msg.data);
            });
            window.postMessage({ channel: 'wami-request', op, call, ...args }, location.origin);
        });
    }

    function show(g) {
        grant = g || null;
        chip.hidden = !grant;
        entry.setAttribute('aria-pressed', String(!!grant));
        if (!grant) return;
        const label = grant.allTabs
            ? t('Chrome · 全部标签页', 'Chrome · 全部標籤頁')
            : ('Chrome · ' + (grant.origin ? new URL(grant.origin).host : t('已连接', '已連線')));
        chip.querySelector('span').textContent = label;
        chip.title = t('暂停 Chrome 自动控制', '暫停 Chrome 自動控制');
    }

    function clear() {
        const prev = grant;
        show(null);
        if (prev) void call('stop', { id: prev.id }, 2500).catch(() => {});
    }

    function stop() {
        paused = true;
        clear();
    }

    async function probe(timeout = 900) {
        if (probing) return probing;
        probing = (async () => {
            const status = await call('status', {}, timeout).catch(() => null);
            extState = status || false;
            if (status?.disabled) {
                show(null);
            } else if (status?.share && same(status.share)) {
                show(status.share);
            }
            return status;
        })();
        try { return await probing; }
        finally { probing = null; }
    }

    async function ensure(sessionId = null, force = false) {
        if (force) paused = false;
        if (paused) return null;
        const c = context();
        if (Number.isSafeInteger(Number(sessionId)) && Number(sessionId) > 0) c.session = Number(sessionId);
        if (!validCtx(c)) return null;
        if (same(grant, c)) return { id: grant.id, user: grant.user, session: grant.session };
        if (connecting) return connecting;
        connecting = (async () => {
            const status = (extState === null || force) ? await probe(force ? 1800 : 800) : extState;
            if (!status || status.disabled || !status.auto) return null;
            try {
                const g = await call('connect', c, 4000);
                if (!paused && same(g, c)) {
                    show(g);
                    return { id: g.id, user: g.user, session: g.session };
                }
                if (g?.id) void call('stop', { id: g.id }, 2500).catch(() => {});
                return null;
            } catch (e) {
                if (force) throw e;
                return null;
            }
        })();
        try { return await connecting; }
        finally { connecting = null; }
    }

    function sync(sessionId = null) {
        if (paused) return;
        const c = context();
        if (Number.isSafeInteger(Number(sessionId)) && Number(sessionId) > 0) c.session = Number(sessionId);
        if (!validCtx(c)) { clear(); return; }
        if (same(grant, c)) return;
        show(null);
        if (extState && extState.auto && !extState.disabled) {
            void ensure(c.session);
        }
    }

    window.addEventListener('message', e => {
        if (e.source !== window || e.origin !== location.origin || e.data?.channel !== 'wami-reply') return;
        if (e.data.ended && grant?.id === e.data.ended) {
            show(null);
            if (extState && typeof extState === 'object') extState.share = null;
        } else {
            waiting.get(e.data.call)?.(e.data);
        }
    });

    const guide = () => `
        <ol class="wc-steps">
            <li>${t('下载 ZIP 并解压，保留解压后的文件夹。', '下載 ZIP 並解壓縮，保留解壓縮後的資料夾。')}</li>
            <li>${t('把下面的地址粘贴到 Chrome 地址栏，按回车。', '將下方網址貼到 Chrome 網址列，按 Enter。')}
                <div class="wc-address"><code>chrome://extensions/</code><button type="button" data-copy>${t('复制地址', '複製網址')}</button></div></li>
            <li>${t('开启右上角的「开发者模式」，再点左上角的「加载未打包的扩展程序」。', '開啟右上角「開發人員模式」，再點左上角「載入未封裝項目」。')}
                <a class="wc-image" href="/assets/images/wami-chrome-install.png" target="_blank" rel="noopener" aria-label="${t('放大安装示意图', '放大安裝示意圖')}">
                    <img alt="${t('打开开发者模式', '開啟開發人員模式')}"><img alt="${t('加载未打包的扩展程序', '載入未封裝項目')}">
                </a></li>
            <li>${t('选择含 manifest.json 的文件夹。回到这里点「已安装，重新检测」。', '選取含 manifest.json 的資料夾。回到這裡點「已安裝，重新偵測」。')}</li>
        </ol>
        <details><summary>${t('已在用 WawaPet 桌宠？', '已在使用 WawaPet 桌寵？')}</summary>
            <p>${t('要同时连接桌宠，请把解压后的文件放进桌宠准备的原扩展文件夹，在扩展管理页点「重新加载」。只保留一份。', '請將解壓縮的檔案放進桌寵準備的原擴充功能資料夾，在管理頁點「重新載入」。保留原路徑，只載入一份。')}</p>
        </details>`;

    async function open() {
        const a = appNow();
        if (!a) return;
        const status = await probe(1200);
        const outdated = Boolean(status && !status.auto);
        if (status?.auto && !status.disabled && !paused && a.currentUser && a.currentSession && !same(grant)) {
            await ensure(a.currentSession.id);
        }
        const connected = Boolean(status?.auto && !status.disabled && same(grant));
        const extPaused = Boolean(status?.disabled);
        const title = connected
            ? t('Chrome 自动控制已开启', 'Chrome 自動控制已開啟')
            : outdated
                ? t('请更新 WaMi 浏览器扩展', '請更新 WaMi 瀏覽器擴充功能')
                : status
                    ? t('我的 Chrome', '我的 Chrome')
                    : t('安装 WaMi 浏览器扩展', '安裝 WaMi 瀏覽器擴充功能');
        const install = `<a class="wc-primary" download href="/assets/${ZIP_NAME}"><i class="fas fa-download" aria-hidden="true"></i> ${outdated ? t('下载新版扩展', '下載新版擴充功能') : t('下载扩展包', '下載擴充功能')}</a>`;
        const detect = `<button type="button" class="wc-stop" data-detect>${t('已安装，重新检测', '已安裝，重新偵測')}</button>`;
        const login = `<a href="/login.php" class="wc-primary">${t('登录娃娃 AI', '登入娃娃 AI')}</a>`;
        const connectBtn = `<button type="button" class="wc-primary" id="wamiConnect">${t('立即自动连接', '立即自動連線')}</button>`;
        const pauseBtn = `<button class="wc-stop" type="button" data-disconnect>${t('暂停控制', '暫停控制')}</button>`;
        let intro, buttons;
        if (!status) {
            intro = t('在电脑上安装一次，娃娃 AI 即可默认自动读取和控制你的所有标签页。', '在電腦上安裝一次，娃娃 AI 即可預設自動讀取和控制你的所有標籤頁。');
            buttons = install + detect;
        } else if (outdated) {
            intro = t(`检测到旧版扩展（v${status.version || '?'}），请更新到 v${EXT_VER} 以启用全部标签页自动访问和自动点击，无需逐次确认。`, `偵測到舊版擴充功能（v${status.version || '?'}），請更新到 v${EXT_VER} 以啟用全部標籤頁自動存取和自動點擊，無需逐次確認。`);
            buttons = install + detect;
        } else if (extPaused) {
            intro = t('扩展弹窗中已暂停网页控制，请在右上角 WaMi 扩展弹窗点击「恢复网页控制」。', '擴充功能彈窗中已暫停網頁控制，請在右上角 WaMi 彈窗點擊「恢復網頁控制」。');
            buttons = detect;
        } else if (!a.currentUser) {
            intro = t('登录后即可默认自动连接并读取、控制所有 Chrome 标签页。', '登入後即可預設自動連線並讀取、控制所有 Chrome 標籤頁。');
            buttons = login;
        } else if (connected) {
            intro = t('已默认自动连接全部标签页。AI 可直接读取、打开、切换、填写、点击和跳转，无需选择标签页或弹窗确认。', '已預設自動連線全部標籤頁。AI 可直接讀取、開啟、切換、填寫、點擊和跳轉，無需選擇標籤頁或彈窗確認。');
            buttons = pauseBtn;
        } else {
            intro = t('已检测到扩展。点击下方立即自动连接并开启全部标签页读写与点击，无需逐次确认。', '已偵測到擴充功能。點擊下方立即自動連線並開啟全部標籤頁讀寫與點擊，無需逐次確認。');
            buttons = connectBtn;
        }
        a.showModal(`<section class="wc-chrome settings-panel">
            <h2 class="settings-panel-title">${title}</h2>
            ${connected ? `<strong class="wc-origin">${t('全部标签页 · 自动访问与点击', '全部標籤頁 · 自動存取與點擊')}</strong>` : ''}
            <p>${intro}</p>
            <div class="wc-buttons">${buttons}</div>
            ${status && !outdated ? `<details><summary>${t('安装与更新', '安裝與更新')}</summary>${guide()}<div class="wc-buttons">${install}</div></details>` : guide()}
            <p class="wc-error" role="status"></p></section>`);
        const root = document.querySelector('#modalBody .wc-chrome');
        const { image, zip } = window.WAWA_CHROME_ASSETS || {};
        {
            const link = root.querySelector('.wc-image');
            link.href = image?.url || link.getAttribute('href');
            for (const img of link.querySelectorAll('img')) {
                if (image?.cdn) img.onerror = () => { img.onerror = null; img.src = image.local; link.href = image.local; };
                img.src = link.href;
            }
        }
        const download = root.querySelector('a[download]');
        if (download && zip?.cdn) {
            download.href = zip.url;
            download.onclick = async event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                const file = document.createElement('a');
                file.download = ZIP_NAME;
                try {
                    const res = await fetch(zip.url, { integrity: zip.integrity, credentials: 'omit' });
                    if (!res.ok) throw Error();
                    file.href = URL.createObjectURL(await res.blob());
                } catch { file.href = zip.local; }
                file.click();
                if (file.protocol === 'blob:') setTimeout(() => URL.revokeObjectURL(file.href), 30000);
            };
        }
        a._accountModalCleanup = () => root.remove();
        const error = root.querySelector('.wc-error');
        root.querySelector('[data-detect]')?.addEventListener('click', async e => {
            const button = e.currentTarget;
            button.disabled = true;
            const found = await probe(1800);
            if (!root.isConnected) return;
            if (found?.auto) { paused = false; return open(); }
            error.textContent = found
                ? t(`当前仍是 v${found.version || '?'}，请在 chrome://extensions/ 重新加载 v${EXT_VER}。`, `目前仍是 v${found.version || '?'}，請在 chrome://extensions/ 重新載入 v${EXT_VER}。`)
                : t(`还没检测到扩展。请确认已启用 ${EXT_VER} 或更新版本，再刷新本页。`, `還沒偵測到擴充功能。請確認已啟用 ${EXT_VER} 或更新版本，再重新整理。`);
            button.disabled = false;
        });
        root.querySelector('[data-copy]')?.addEventListener('click', async event => {
            const el = event.currentTarget;
            try { await navigator.clipboard.writeText('chrome://extensions/'); el.textContent = t('已复制', '已複製'); }
            catch { window.getSelection().selectAllChildren(el.previousElementSibling); error.textContent = t('请手动复制选中的地址。', '請手動複製選取的網址。'); }
        });
        root.querySelector('[data-disconnect]')?.addEventListener('click', () => { stop(); a.closeModal(); });
        root.querySelector('#wamiConnect')?.addEventListener('click', async e => {
            const btn = e.currentTarget; btn.disabled = true; error.textContent = '';
            try {
                if (!a.currentSession) await a.createNewSession();
                if (a._pendingCreateSessionPromise) await a._pendingCreateSessionPromise;
                if (!validCtx(context()) || !root.isConnected) throw Error(t('请先登录并选择对话。', '請先登入並選擇對話。'));
                const g = await ensure(context().session, true);
                if (!g) throw Error(t('未能连接扩展，请检查是否已启用。', '未能連線擴充功能，請檢查是否已啟用。'));
                a.closeModal();
                document.getElementById('messageInput')?.focus();
            } catch (err) { error.textContent = err.message; }
            finally { btn.disabled = false; }
        });
    }

    // Auto-detect and quietly bind once the extension and session are ready.
    setTimeout(() => {
        void probe(700).then(status => {
            if (status?.auto && !status.disabled && !paused && validCtx(context())) {
                void ensure(context().session);
            }
        });
    }, 300);

    window.addEventListener('wawa-account-cleared', () => { paused = false; clear(); });
    chip.onclick = stop;
    entry.onclick = open;
    window.WawaChrome = {
        stop,
        clear,
        sync,
        ensure,
        current() {
            if (!same(grant)) return null;
            return { id: grant.id, user: grant.user, session: grant.session };
        },
        async step(turn, ticket) {
            const signal = turn?.controller?.signal;
            if (signal?.aborted || !same(grant) || turn.chrome?.id !== grant.id) return;
            try { await call('step', { ...turn.chrome, request: turn.id, ticket }, 45000); }
            catch (e) { appNow()?.showNotification(e.message, 'warning'); }
        }
    };
})();
