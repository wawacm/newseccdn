(() => {
'use strict';

const taskIdPattern = /^[a-f0-9]{32}$/;
const finished = new Set(['completed', 'failed', 'cancelled', 'quota_exhausted']);
const waiting = new Set(['waiting_user', 'needs_confirmation']);
const runningStates = new Set(['queued', 'creating', 'running']);
let activeRunningBrowser = null;
const originalDocTitle = document.title;
let titleAlertJobId = '';
function setTitleAlert(jobId, active) {
    if (active) {
        titleAlertJobId = jobId;
        if (!document.title.startsWith('【需要操作】')) {
            document.title = '【需要操作】' + originalDocTitle;
        }
    } else if (!jobId || titleAlertJobId === jobId) {
        titleAlertJobId = '';
        if (document.title.startsWith('【需要操作】')) {
            document.title = originalDocTitle;
        }
    }
}
function playAttentionPing() {
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        const now = ctx.currentTime;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        g.connect(ctx.destination);
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(660, now);
        o.frequency.setValueAtTime(880, now + 0.12);
        o.connect(g);
        o.start(now);
        o.stop(now + 0.38);
        setTimeout(() => { try { ctx.close(); } catch {} }, 500);
    } catch {}
}
function setActiveRunningBrowser(entry) {
    const prevId = activeRunningBrowser?.id || '';
    const nextId = entry?.id || '';
    activeRunningBrowser = entry;
    if (prevId !== nextId && typeof app !== 'undefined') {
        app?.updateSendButton?.();
    }
}
const stateLabels = {
    queued: '排队中', creating: '正在启动浏览器', running: 'AI 正在操作',
    waiting_user: '等待你操作', needs_confirmation: '等待确认', closing: '正在关闭浏览器',
    completed: '已完成', failed: '任务失败', cancelled: '已关闭', quota_exhausted: '今日额度已用完',
};
const actionLabels = {
    navigate: '打开网页', read: '读取网页', click: '点击元素', type: '填写内容',
    select: '选择选项', scroll: '滚动页面', screenshot: '记录画面',
    fallback: '自动切换通道', migrate: '无缝续期', followup: '衔接新指令', pause: '停止 AI 操作',
};

function element(tag, className = '', text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

function button(text, className, onClick) {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
}

function normalizeRequestError(error, fallback = '暂时无法连接云浏览器') {
    if (error && (error.name === 'AbortError' || error.name === 'TimeoutError' || /abort|timed?\s*out/i.test(String(error.message || '')))) {
        const next = new Error('操作请求超时，请稍后确认状态或重试');
        next.isTimeout = true;
        return next;
    }
    if (error instanceof TypeError || /failed to fetch|network/i.test(String(error?.message || ''))) {
        return new Error('网络连接暂时中断，请检查网络后重试');
    }
    return error instanceof Error ? error : new Error(String(error || fallback));
}

async function request(op, id, body, csrf) {
    const url = '/api/internal-tools.php?' + new URLSearchParams({op, id});
    const controller = new AbortController();
    const limitMs = body ? (body.action === 'to_research' ? 45000 : 25000) : 10000;
    const timeout = setTimeout(() => controller.abort(new DOMException('请求超时', 'TimeoutError')), limitMs);
    try {
        const response = await fetch(url, {
            credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
            method: body ? 'POST' : 'GET',
            headers: body ? {'Content-Type': 'application/json', 'X-Tool-CSRF': csrf} : {},
            body: body ? JSON.stringify({op, id, ...body}) : undefined,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) {
            const error = new Error(data.error || '暂时无法连接云浏览器');
            error.status = response.status;
            throw error;
        }
        return data;
    } catch (error) {
        throw normalizeRequestError(error);
    } finally {
        clearTimeout(timeout);
    }
}

function liveFrame(url, interactive) {
    const source = new URL(url);
    if (source.origin !== 'https://live.browser.run' || source.username || source.password ||
        !['/ui/view', '/ui/inspector'].includes(source.pathname)) {
        throw new Error('实时画面地址无效');
    }
    const frame = element('iframe', 'browser-chat-frame');
    frame.title = interactive ? '接管云浏览器，在网页内操作' : '云浏览器实时只读画面';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.referrerPolicy = 'no-referrer';
    if (interactive) {
        frame.setAttribute('allow', 'clipboard-read; clipboard-write');
    } else {
        frame.tabIndex = -1;
        frame.inert = true;
        frame.setAttribute('aria-hidden', 'true');
    }
    frame.src = source.href;
    return frame;
}

function mountBrowser(message) {
    const saved = Array.isArray(message?.attachments)
        ? message.attachments.find(attachment => attachment?.type === 'browser_job')
        : null;
    const initial = message?.browser_job || saved;
    if (!taskIdPattern.test(initial?.id || '')) return false;

    const root = document.getElementById('chatMessages');
    if (!root) return false;
    const existingRow = root.querySelector('[data-browser-job="' + initial.id + '"]');
    if (existingRow) {
        // Relocate the live browser card to the latest follow-up turn and refresh immediately.
        root.append(existingRow);
        existingRow._wawaSyncJob?.(initial);
        return true;
    }
    root.querySelector('.welcome-message')?.remove();

    const row = element('div', 'message ai browser-chat-row');
    row.dataset.browserJob = initial.id;
    const card = element('section', 'message-bubble bubble-ai browser-chat');
    card.setAttribute('aria-label', '云浏览器任务');
    const header = element('div', 'browser-chat-header');
    const title = element('h3', 'browser-chat-title', '云浏览器');
    const state = element('span', 'browser-chat-state', '正在查询任务');
    state.setAttribute('role', 'status');
    const quota = element('span', 'browser-chat-quota');
    header.append(title, state, quota);

    const locBar = element('div', 'browser-chat-loc');
    locBar.hidden = true;
    const locUrl = element('span', 'browser-chat-loc-url');
    const locDetail = element('span', 'browser-chat-loc-detail');
    locBar.append(locUrl, locDetail);

    const alertBox = element('div', 'browser-chat-alert');
    alertBox.hidden = true;
    alertBox.setAttribute('role', 'alert');
    const alertIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    alertIcon.setAttribute('viewBox', '0 0 24 24');
    alertIcon.setAttribute('width', '20');
    alertIcon.setAttribute('height', '20');
    alertIcon.setAttribute('fill', 'none');
    alertIcon.setAttribute('stroke', 'currentColor');
    alertIcon.setAttribute('stroke-width', '2');
    alertIcon.setAttribute('aria-hidden', 'true');
    const alertPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    alertPath.setAttribute('d', 'M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z');
    alertIcon.append(alertPath);
    const alertBody = element('div', 'browser-chat-alert-body');
    const alertTitle = element('strong', 'browser-chat-alert-title', '需要您操作 — AI 已暂停等待');
    const alertText = element('p', 'browser-chat-alert-text');
    alertBody.append(alertTitle, alertText);
    const alertCta = button('立即接管浏览器', 'browser-chat-alert-cta', openTakeover);
    alertBox.append(alertIcon, alertBody, alertCta);

    const stage = element('div', 'browser-chat-stage');
    const placeholder = element('p', 'browser-chat-placeholder', '正在准备实时画面');
    stage.append(placeholder);
    const steps = element('ol', 'browser-chat-progress');
    steps.setAttribute('aria-label', '操作进度');
    const summary = element('p', 'browser-chat-summary');
    const actions = element('div', 'browser-chat-actions');
    const notice = element('p', 'browser-chat-notice');
    notice.setAttribute('role', 'status');
    const startUrl = element('input', 'browser-chat-url');
    startUrl.type = 'url';
    startUrl.placeholder = 'https://';
    startUrl.setAttribute('aria-label', '要打开的网址');
    const pauseBtn = button('停止 AI 操作', 'browser-chat-secondary browser-chat-pause', pauseAI);
    const takeOver = button('接管浏览器', 'browser-chat-primary', openTakeover);
    const resumeInline = button('让 AI 继续', 'browser-chat-primary', continueTask);
    const toResearch = button('转交深度研究写报告', 'browser-chat-primary', handoffToResearch);
    const stop = button('关闭浏览器', 'browser-chat-secondary', closeBrowser);
    const idle = element('span', 'browser-chat-idle');
    actions.append(startUrl, idle, toResearch, pauseBtn, takeOver, resumeInline, stop);
    card.append(header, alertBox, locBar, stage, steps, summary, actions, notice);

    const dialog = element('dialog', 'browser-takeover');
    const dialogBar = element('div', 'browser-takeover-bar');
    const dialogTitle = element('h2', 'browser-takeover-title', '接管浏览器');
    dialogTitle.id = 'browser-takeover-title-' + initial.id;
    dialog.setAttribute('aria-labelledby', dialogTitle.id);
    const dismiss = button('收起', 'browser-chat-secondary', () => dialog.close());
    const stopDialog = button('关闭浏览器', 'browser-chat-secondary', closeBrowser);
    const windowButtons = element('div', 'browser-takeover-buttons');
    windowButtons.append(dismiss, stopDialog);
    dialogBar.append(dialogTitle, windowButtons);
    const largeStage = element('div', 'browser-takeover-stage');
    const largePlaceholder = element('p', 'browser-chat-placeholder', '正在连接浏览器');
    largeStage.append(largePlaceholder);
    const dialogFooter = element('div', 'browser-takeover-footer');
    const instruction = element('p', 'browser-takeover-instruction', '请在网页里完成操作，然后让 AI 继续。');
    const resumeDialog = button('让 AI 继续', 'browser-chat-primary', continueTask);
    dialogFooter.append(instruction, resumeDialog);
    dialog.append(dialogBar, largeStage, dialogFooter);

    row.append(card, dialog);
    root.append(row);

    let job = initial;
    let prevStatus = '';
    let csrf = '';
    let failures = 0;
    let actionEpoch = 0;
    let busy = false;
    let shownSteps = '';
    let previewFrame = null;
    let previewRevision = '';
    let previewPending = false;
    let previewRetryAt = 0;
    let previewTimer = null;
    let takeoverFrame = null;
    let takeoverTimer = null;
    let takeoverHeartbeatTimer = null;
    let lastTakeoverInteractionAt = 0;
    let activeTakeoverInputUrl = '';
    let activeUrlInput = null;
    let mountedResearchId = '';

    function isUserActivelyOperating() {
        return dialog.open && lastTakeoverInteractionAt > 0 && (Date.now() - lastTakeoverInteractionAt < 35000);
    }

    function markTakeoverActivity() {
        if (!dialog.open) return;
        const wasActive = isUserActivelyOperating();
        lastTakeoverInteractionAt = Date.now();
        if (!wasActive) {
            updateText(idle, '');
            idle.hidden = true;
            updateText(instruction, '正在接管操作 · 停止操作 3 分钟后自动关闭，完成后点「让 AI 继续」');
        }
    }

    function sendTakeoverHeartbeat() {
        if (!dialog.open || !csrf || !activeTakeoverInputUrl || !isUserActivelyOperating()) return;
        fetch(activeTakeoverInputUrl, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {'Content-Type': 'application/json', 'X-Tool-CSRF': csrf},
            body: JSON.stringify({op: 'browser_input', id: initial.id, type: 'heartbeat'}),
        }).catch(() => {});
    }

    function startTakeoverHeartbeat(inputUrl) {
        activeTakeoverInputUrl = inputUrl || ('/api/internal-tools.php?op=browser_input&id=' + encodeURIComponent(initial.id));
        lastTakeoverInteractionAt = Date.now();
        clearInterval(takeoverHeartbeatTimer);
        takeoverHeartbeatTimer = setInterval(sendTakeoverHeartbeat, 25000);
    }

    let lastMoveTrack = 0;
    dialog.addEventListener('pointerdown', markTakeoverActivity, {passive: true});
    dialog.addEventListener('touchstart', markTakeoverActivity, {passive: true});
    dialog.addEventListener('keydown', markTakeoverActivity, {passive: true});
    dialog.addEventListener('input', markTakeoverActivity, {passive: true});
    dialog.addEventListener('wheel', markTakeoverActivity, {passive: true});
    dialog.addEventListener('pointermove', () => {
        const now = Date.now();
        if (now - lastMoveTrack >= 4000) {
            lastMoveTrack = now;
            markTakeoverActivity();
        }
    }, {passive: true});

    function mountLinkedResearch(researchId, sessionId) {
        if (!taskIdPattern.test(researchId || '') || mountedResearchId === researchId) return;
        mountedResearchId = researchId;
        const currentApp = typeof app !== 'undefined' ? app : null;
        if (window.WawaResearch?.mountChat) {
            window.WawaResearch.mountChat({
                research_job: {
                    id: researchId,
                    session_id: sessionId || currentApp?.currentSession?.id || null,
                },
            }, currentApp);
            currentApp?.scrollToBottom?.();
        }
    }

    let previewBlobUrl = '';
    let takeoverBlobUrl = '';

    function clearPreview() {
        clearInterval(previewTimer);
        previewTimer = null;
        if (previewBlobUrl) { try { URL.revokeObjectURL(previewBlobUrl); } catch {} previewBlobUrl = ''; }
        previewFrame?.remove();
        previewFrame = null;
        previewRevision = '';
        placeholder.hidden = false;
    }

    function releaseTakeoverFrame() {
        clearInterval(takeoverTimer);
        takeoverTimer = null;
        clearInterval(takeoverHeartbeatTimer);
        takeoverHeartbeatTimer = null;
        activeTakeoverInputUrl = '';
        activeUrlInput = null;
        lastTakeoverInteractionAt = 0;
        if (takeoverBlobUrl) { try { URL.revokeObjectURL(takeoverBlobUrl); } catch {} takeoverBlobUrl = ''; }
        takeoverFrame?.remove();
        takeoverFrame = null;
        largePlaceholder.hidden = false;
    }

    function mountSolariPreview(frameUrl, revision) {
        const img = element('img', 'browser-chat-frame browser-chat-solari-img');
        img.alt = '云浏览器实时画面';
        img.draggable = false;
        img.hidden = true;
        let inflight = false;
        let lastFrameEtag = '';
        const refresh = async () => {
            if (inflight || previewFrame !== img || document.hidden || dialog.open || !card.isConnected) return;
            inflight = true;
            try {
                const sep = frameUrl.includes('?') ? '&' : '?';
                const qUrl = frameUrl + sep + (lastFrameEtag ? ('etag=' + encodeURIComponent(lastFrameEtag) + '&') : '') + 't=' + Date.now();
                const res = await fetch(qUrl, {
                    credentials: 'same-origin',
                    cache: 'no-store',
                    headers: lastFrameEtag ? {'If-None-Match': '"' + lastFrameEtag + '"'} : {},
                });
                if (res.status === 200 && previewFrame === img) {
                    const hdrHash = res.headers.get('X-Frame-Hash') || (res.headers.get('ETag') || '').replace(/"/g, '');
                    if (hdrHash) lastFrameEtag = hdrHash;
                    const blob = await res.blob();
                    if (blob && blob.size > 100 && previewFrame === img) {
                        const nextUrl = URL.createObjectURL(blob);
                        const prevUrl = previewBlobUrl;
                        previewBlobUrl = nextUrl;
                        img.onload = () => {
                            if (prevUrl) { try { URL.revokeObjectURL(prevUrl); } catch {} }
                            img.hidden = false;
                            placeholder.hidden = true;
                        };
                        img.src = nextUrl;
                    }
                }
            } catch {}
            finally { inflight = false; }
        };
        previewFrame = img;
        previewRevision = revision;
        stage.append(img);
        void refresh();
        previewTimer = setInterval(refresh, 900);
    }

    function mountSolariTakeover(data) {
        const frameUrl = data.frame_url;
        const inputUrl = data.input_url;
        const vw = Number(data.viewport?.width || 1280);
        const vh = Number(data.viewport?.height || 720);
        const wrap = element('div', 'browser-solari-takeover');

        const toolbar = element('div', 'browser-solari-toolbar');
        const backBtn = button('←', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'back'}));
        backBtn.title = '后退';
        const fwdBtn = button('→', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'forward'}));
        fwdBtn.title = '前进';
        const reloadBtn = button('↻', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'reload'}));
        reloadBtn.title = '刷新';
        const scrollUpBtn = button('↑', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'wheel', x: Math.round(vw / 2), y: Math.round(vh / 2), dx: 0, dy: -480}));
        scrollUpBtn.title = '向上滚动页面';
        scrollUpBtn.setAttribute('aria-label', '向上滚动页面');
        const scrollDownBtn = button('↓', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'wheel', x: Math.round(vw / 2), y: Math.round(vh / 2), dx: 0, dy: 480}));
        scrollDownBtn.title = '向下滚动页面';
        scrollDownBtn.setAttribute('aria-label', '向下滚动页面');
        const urlInput = element('input', 'browser-solari-url');
        urlInput.type = 'url';
        urlInput.placeholder = '输入网址并跳转，如 https://...';
        urlInput.value = job.current_url || '';
        activeUrlInput = urlInput;
        const goBtn = button('跳转', 'browser-chat-secondary browser-solari-mini', () => {
            const u = urlInput.value.trim();
            if (/^https?:\/\//i.test(u)) sendInput({type: 'goto', url: u});
        });
        urlInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); goBtn.click(); }
        });
        toolbar.append(backBtn, fwdBtn, reloadBtn, scrollUpBtn, scrollDownBtn, urlInput, goBtn);

        const viewport = element('div', 'browser-solari-viewport');
        viewport.tabIndex = 0;
        const screen = element('img', 'browser-solari-screen');
        screen.alt = '云浏览器可交互画面（点击页面元素即可操作）';
        screen.draggable = false;
        screen.hidden = true;
        viewport.append(screen);

        const kbdBar = element('div', 'browser-solari-kbdbar');
        const textInput = element('input', 'browser-solari-text');
        textInput.type = 'text';
        textInput.placeholder = '先点击上方画面中的输入框，再在此输入文字或密码发送（支持中文）…';
        textInput.autocomplete = 'off';
        const sendText = () => {
            const val = textInput.value;
            if (!val) return;
            textInput.value = '';
            sendInput({type: 'insertText', text: val});
        };
        textInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); sendText(); }
        });
        const sendBtn = button('输入文本', 'browser-chat-secondary browser-solari-mini', sendText);
        const enterBtn = button('回车', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'key', key: 'Enter'}));
        const bsBtn = button('退格', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'key', key: 'Backspace'}));
        const tabBtn = button('Tab', 'browser-chat-secondary browser-solari-mini', () => sendInput({type: 'key', key: 'Tab'}));
        kbdBar.append(textInput, sendBtn, enterBtn, bsBtn, tabBtn);

        wrap.append(toolbar, viewport, kbdBar);

        let inflight = false;
        let lastTakeoverEtag = '';
        const refresh = async () => {
            if (inflight || takeoverFrame !== wrap || !dialog.open || !card.isConnected) return;
            inflight = true;
            try {
                const sep = frameUrl.includes('?') ? '&' : '?';
                const qUrl = frameUrl + sep + (lastTakeoverEtag ? ('etag=' + encodeURIComponent(lastTakeoverEtag) + '&') : '') + 't=' + Date.now();
                const res = await fetch(qUrl, {
                    credentials: 'same-origin',
                    cache: 'no-store',
                    headers: lastTakeoverEtag ? {'If-None-Match': '"' + lastTakeoverEtag + '"'} : {},
                });
                if (res.status === 200 && takeoverFrame === wrap) {
                    const hdrHash = res.headers.get('X-Frame-Hash') || (res.headers.get('ETag') || '').replace(/"/g, '');
                    if (hdrHash) lastTakeoverEtag = hdrHash;
                    const blob = await res.blob();
                    if (blob && blob.size > 100 && takeoverFrame === wrap) {
                        const nextUrl = URL.createObjectURL(blob);
                        const prevUrl = takeoverBlobUrl;
                        takeoverBlobUrl = nextUrl;
                        screen.onload = () => {
                            if (prevUrl) { try { URL.revokeObjectURL(prevUrl); } catch {} }
                            screen.hidden = false;
                            largePlaceholder.hidden = true;
                            resumeDialog.disabled = false;
                        };
                        screen.src = nextUrl;
                    }
                }
            } catch {}
            finally { inflight = false; }
        };

        const showClickRipple = (clientX, clientY) => {
            const vrect = viewport.getBoundingClientRect();
            if (!vrect.width || !vrect.height) return;
            const dot = element('span', 'browser-solari-ripple');
            // Percentage coords are invariant to root CSS zoom (e.g. desktop-density.css html { zoom: 0.9 }).
            dot.style.left = (((clientX - vrect.left) / vrect.width) * 100) + '%';
            dot.style.top = (((clientY - vrect.top) / vrect.height) * 100) + '%';
            viewport.append(dot);
            setTimeout(() => dot.remove(), 420);
        };
        let scrollHudTimer = null;
        const scrollHud = element('span', 'browser-solari-scrollhud');
        scrollHud.hidden = true;
        viewport.append(scrollHud);
        const showScrollHud = (dy) => {
            scrollHud.textContent = dy > 0 ? '↓ 向下滚动中…' : '↑ 向上滚动中…';
            scrollHud.hidden = false;
            clearTimeout(scrollHudTimer);
            scrollHudTimer = setTimeout(() => { scrollHud.hidden = true; }, 520);
        };

        async function sendInput(payload) {
            markTakeoverActivity();
            if (payload.type === 'wheel' && payload.dy) showScrollHud(payload.dy);
            try {
                await fetch(inputUrl, {
                    method: 'POST',
                    credentials: 'same-origin',
                    cache: 'no-store',
                    headers: {'Content-Type': 'application/json', 'X-Tool-CSRF': csrf},
                    body: JSON.stringify({op: 'browser_input', id: initial.id, ...payload}),
                });
                setTimeout(refresh, 110);
                setTimeout(refresh, 340);
            } catch {}
        }

        let suppressClickUntil = 0;
        const toRemoteCoords = (clientX, clientY) => {
            const rect = screen.getBoundingClientRect();
            if (!rect.width || !rect.height) return {x: Math.round(vw / 2), y: Math.round(vh / 2), inside: false};
            const x = Math.max(0, Math.min(vw - 1, Math.round(((clientX - rect.left) / rect.width) * vw)));
            const y = Math.max(0, Math.min(vh - 1, Math.round(((clientY - rect.top) / rect.height) * vh)));
            return {x, y, inside: true};
        };

        screen.addEventListener('click', e => {
            if (Date.now() < suppressClickUntil) return;
            const pt = toRemoteCoords(e.clientX, e.clientY);
            if (!pt.inside) return;
            showClickRipple(e.clientX, e.clientY);
            viewport.focus({preventScroll: true});
            sendInput({type: 'click', x: pt.x, y: pt.y});
        });

        let pendingWheelDx = 0;
        let pendingWheelDy = 0;
        let pendingWheelX = Math.round(vw / 2);
        let pendingWheelY = Math.round(vh / 2);
        let wheelFlushTimer = null;
        const flushWheel = () => {
            wheelFlushTimer = null;
            const rawDx = pendingWheelDx;
            const rawDy = pendingWheelDy;
            pendingWheelDx = 0;
            pendingWheelDy = 0;
            if (!rawDx && !rawDy) return;
            const norm = v => v === 0 ? 0 : Math.sign(v) * Math.max(160, Math.min(2200, Math.abs(Math.round(v * 1.6))));
            sendInput({type: 'wheel', x: pendingWheelX, y: pendingWheelY, dx: norm(rawDx), dy: norm(rawDy)});
        };
        viewport.addEventListener('wheel', e => {
            e.preventDefault();
            markTakeoverActivity();
            const pt = toRemoteCoords(e.clientX, e.clientY);
            pendingWheelX = pt.x;
            pendingWheelY = pt.y;
            pendingWheelDx += e.deltaX;
            pendingWheelDy += e.deltaY;
            if (!wheelFlushTimer) wheelFlushTimer = setTimeout(flushWheel, 55);
        }, {passive: false});

        // Mobile touch: single tap -> remote click; drag swipe -> remote vertical/horizontal scroll.
        let touchState = null;
        let touchScrollTimer = null;
        let touchPendingDx = 0;
        let touchPendingDy = 0;
        const flushTouchScroll = () => {
            touchScrollTimer = null;
            const dx = Math.round(touchPendingDx);
            const dy = Math.round(touchPendingDy);
            touchPendingDx = 0;
            touchPendingDy = 0;
            if (!dx && !dy) return;
            sendInput({
                type: 'wheel',
                x: touchState ? touchState.rx : Math.round(vw / 2),
                y: touchState ? touchState.ry : Math.round(vh / 2),
                dx: Math.max(-2200, Math.min(2200, dx)),
                dy: Math.max(-2200, Math.min(2200, dy)),
            });
        };
        screen.addEventListener('touchstart', e => {
            if (e.touches.length !== 1) return;
            const t = e.touches[0];
            const pt = toRemoteCoords(t.clientX, t.clientY);
            markTakeoverActivity();
            touchState = {startX: t.clientX, startY: t.clientY, lastX: t.clientX, lastY: t.clientY, rx: pt.x, ry: pt.y, moved: false};
        }, {passive: true});
        screen.addEventListener('touchmove', e => {
            if (!touchState || e.touches.length !== 1) return;
            const t = e.touches[0];
            const totalDist = Math.hypot(t.clientX - touchState.startX, t.clientY - touchState.startY);
            if (totalDist >= 12) touchState.moved = true;
            if (touchState.moved) {
                e.preventDefault();
                touchPendingDx += (touchState.lastX - t.clientX) * 2.4;
                touchPendingDy += (touchState.lastY - t.clientY) * 2.4;
                touchState.lastX = t.clientX;
                touchState.lastY = t.clientY;
                if (!touchScrollTimer) touchScrollTimer = setTimeout(flushTouchScroll, 65);
            }
        }, {passive: false});
        screen.addEventListener('touchend', e => {
            if (!touchState) return;
            const st = touchState;
            touchState = null;
            if (touchScrollTimer) {
                clearTimeout(touchScrollTimer);
                flushTouchScroll();
            }
            if (!st.moved) {
                suppressClickUntil = Date.now() + 450;
                showClickRipple(st.startX, st.startY);
                sendInput({type: 'click', x: st.rx, y: st.ry});
            }
        }, {passive: true});
        screen.addEventListener('touchcancel', () => {
            touchState = null;
            if (touchScrollTimer) { clearTimeout(touchScrollTimer); touchScrollTimer = null; }
            touchPendingDx = touchPendingDy = 0;
        }, {passive: true});

        viewport.addEventListener('keydown', e => {
            const special = ['Enter', 'Backspace', 'Tab', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'];
            if (special.includes(e.key)) {
                e.preventDefault();
                sendInput({type: 'key', key: e.key});
            }
        });

        takeoverFrame = wrap;
        largeStage.append(wrap);
        startTakeoverHeartbeat(inputUrl);
        refresh();
        takeoverTimer = setInterval(refresh, 280);
    }

    function updateText(node, value) {
        if (node.textContent !== value) node.textContent = value;
    }

    function paint(next) {
        job = next;
        message.browser_job = next;
        const done = finished.has(job.status);
        const paused = waiting.has(job.status);
        const isRunningNow = runningStates.has(job.status);
        const askForUrl = paused && Boolean(job.needs_url);
        const askForDomain = paused && Boolean(job.requested_domain);
        card.dataset.status = job.status || 'queued';
        if (isRunningNow && card.isConnected) {
            setActiveRunningBrowser({id: initial.id, card, pause: pauseAI});
        } else if (activeRunningBrowser?.id === initial.id) {
            setActiveRunningBrowser(null);
        }

        updateText(state, dialog.open && job.can_takeover ? '你正在接管' : (stateLabels[job.status] || '正在查询任务'));
        let locHost = '';
        if (job.current_url) {
            try { locHost = new URL(job.current_url).host; } catch { locHost = job.current_url; }
        }
        const locTitle = job.current_title ? (locHost ? locHost + ' · ' + job.current_title : job.current_title) : locHost;
        const liveDetail = isRunningNow ? (job.current_action_detail || '') : '';
        updateText(locUrl, locTitle ? ('当前页面：' + locTitle) : '');
        locUrl.hidden = !locTitle;
        updateText(locDetail, liveDetail);
        locDetail.hidden = !liveDetail;
        locBar.hidden = done || (!locTitle && !liveDetail);
        if (job.unlimited_duration) {
            const mig = Number(job.migration_count || 0);
            const ck = Number(job.cookies_saved_count || 0);
            const parts = ['云浏览器 · 不限时长'];
            if (mig > 0) parts.push('已续期 ' + mig + ' 次');
            if (ck > 0) parts.push('Cookie ' + ck);
            updateText(quota, done ? (ck > 0 ? '已保存会话 Cookie' : '会话已结束') : parts.join(' · '));
        } else {
            const seconds = Number(job.remaining_seconds);
            updateText(quota, Number.isFinite(seconds) && !done
                ? '备用通道剩余 ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : '');
        }

        const detail = (done ? job.result?.summary || job.error : job.error) || '';
        const transitionedToWait = paused && runningStates.has(prevStatus);
        prevStatus = job.status || '';
        const showAlert = paused && !dialog.open;
        if (showAlert) {
            const alertHeadline = askForUrl ? '需要您输入要打开的网址'
                : askForDomain ? ('需要您确认访问新域名：' + job.requested_domain)
                : 'AI 已暂停，等待您操作浏览器';
            const alertReason = detail || '请点击「接管浏览器」查看或手动操作，完成后点击「让 AI 继续」。';
            updateText(alertTitle, alertHeadline);
            updateText(alertText, alertReason);
            alertCta.hidden = !job.can_takeover;
            alertCta.disabled = busy;
            setTitleAlert(initial.id, true);
        } else {
            setTitleAlert(initial.id, false);
        }
        alertBox.hidden = !showAlert;
        if (transitionedToWait && !dialog.open) {
            card.classList.remove('is-attention-pulse');
            void card.offsetWidth;
            card.classList.add('is-attention-pulse');
            playAttentionPing();
            if (typeof app !== 'undefined' && typeof app.showNotification === 'function') {
                app.showNotification('云浏览器已暂停等待您操作：' + (detail || '请点击「接管浏览器」查看页面'), 'warning');
            }
            try { card.scrollIntoView({behavior: 'smooth', block: 'nearest'}); } catch {}
        }
        updateText(summary, showAlert ? '' : detail);
        summary.hidden = showAlert || !detail;
        startUrl.hidden = !askForUrl;
        const linkedResearchId = job.result?.research_job_id || '';
        toResearch.hidden = !job.can_handoff_research || Boolean(linkedResearchId) || job.status === 'closing';
        pauseBtn.hidden = !isRunningNow;
        takeOver.hidden = !job.can_takeover;
        resumeInline.hidden = !paused;
        updateText(resumeInline, askForDomain ? '确认并继续' : '让 AI 继续');
        stop.hidden = !job.status || done || job.status === 'closing';
        const idleSeconds = typeof job.idle_seconds === 'number' ? job.idle_seconds : null;
        const operatingNow = isUserActivelyOperating();
        const idleLabel = paused && !operatingNow && idleSeconds !== null ? '空闲关闭 ' + idleSeconds + ' 秒' : '';
        updateText(idle, idleLabel);
        idle.hidden = !idleLabel;
        updateText(instruction, operatingNow
            ? '正在接管操作 · 停止操作 3 分钟后自动关闭，完成后点「让 AI 继续」'
            : (idleLabel ? '完成后让 AI 继续 · ' + idleLabel : '请在网页里完成操作，然后让 AI 继续。'));
        if (activeUrlInput && document.activeElement !== activeUrlInput && job.current_url && activeUrlInput.value !== job.current_url) {
            activeUrlInput.value = job.current_url;
        }
        actions.hidden = toResearch.hidden && pauseBtn.hidden && takeOver.hidden && resumeInline.hidden && stop.hidden;
        resumeDialog.disabled = busy || !job.can_takeover || !takeoverFrame;
        toResearch.disabled = busy || !csrf;
        pauseBtn.disabled = busy || !csrf;
        takeOver.disabled = busy;
        resumeInline.disabled = busy;
        stop.disabled = stopDialog.disabled = busy || !csrf;
        if (linkedResearchId) {
            mountLinkedResearch(linkedResearchId, job.result?.research_session_id);
        }
        if (done) document.removeEventListener('visibilitychange', onVisibility);

        const recent = Array.isArray(job.actions) ? job.actions.slice(0, 5) : [];
        const signature = recent.map(item => [item.seq, item.action, item.status, item.summary || '']).join('|');
        if (shownSteps !== signature) {
            steps.replaceChildren(...recent.map(item => {
                const line = element('li', 'is-' + (item.status || 'completed'));
                const main = element('div', 'browser-step-main');
                const labelText = actionLabels[item.action] || '处理网页';
                main.append(element('strong', 'browser-step-act', labelText));
                const sum = String(item.summary || '').trim();
                if (sum && sum !== item.action && sum !== labelText) {
                    main.append(element('span', 'browser-step-desc', sum));
                }
                const progress = item.status === 'completed' ? '已完成' : item.status === 'pending' ? '进行中' : '待确认';
                line.append(main, element('span', 'browser-step-status', progress));
                return line;
            }));
            shownSteps = signature;
        }
        steps.hidden = recent.length === 0;
        stage.hidden = done || (paused && !job.view_revision);
        if (previewRevision !== (job.view_revision || '')) clearPreview();
        if (!job.can_takeover && dialog.open && !busy) dialog.close();

        if (!stage.hidden && !previewFrame) {
            updateText(placeholder, job.view_revision ? '正在连接实时画面' : '正在准备实时画面');
        }
        void preview();
    }

    async function preview() {
        const revision = job.view_revision;
        if (!revision || !csrf || busy || document.hidden || dialog.open || previewFrame || previewPending ||
            Date.now() < previewRetryAt || !card.isConnected) return;
        previewPending = true;
        try {
            const data = await request('browser_live', initial.id, {mode: 'preview'}, csrf);
            if (!card.isConnected || busy || document.hidden || dialog.open || job.view_revision !== revision ||
                data.view_revision !== revision) return;
            if (data.engine === 'solari' && data.frame_url) {
                mountSolariPreview(data.frame_url, revision);
                return;
            }
            const frame = liveFrame(data.live_url, false);
            frame.addEventListener('load', () => {
                if (previewFrame === frame) placeholder.hidden = true;
            }, {once: true});
            previewFrame = frame;
            previewRevision = revision;
            stage.append(frame);
        } catch {
            previewRetryAt = Date.now() + 4000;
            updateText(placeholder, '正在重新连接实时画面');
        } finally {
            previewPending = false;
        }
    }

    async function openTakeover() {
        if (!job.can_takeover || !csrf || busy || dialog.open) return;
        busy = true;
        actionEpoch++;
        updateText(notice, '');
        clearPreview();
        updateText(largePlaceholder, '正在连接浏览器');
        dialog.showModal();
        paint(job);
        try {
            const data = await request('browser_live', initial.id, {mode: 'takeover'}, csrf);
            if (!dialog.open || !card.isConnected) return;
            paint(data.browser_job);
            if (!job.can_takeover || data.view_revision !== job.view_revision) {
                dialog.close();
                return;
            }
            if (data.engine === 'solari' && data.frame_url) {
                mountSolariTakeover(data);
                return;
            }
            const frame = liveFrame(data.live_url, true);
            frame.addEventListener('load', () => {
                if (takeoverFrame === frame) {
                    largePlaceholder.hidden = true;
                    resumeDialog.disabled = false;
                    frame.focus();
                }
            }, {once: true});
            takeoverFrame = frame;
            largeStage.append(frame);
            startTakeoverHeartbeat();
        } catch (error) {
            if (dialog.open) dialog.close();
            updateText(notice, error.message || '暂时无法接管浏览器');
        } finally {
            busy = false;
            takeOver.disabled = false;
            if (!dialog.open) void preview();
        }
    }

    async function continueTask() {
        if (!waiting.has(job.status) || busy || !csrf) return;
        const data = {action: 'continue'};
        if (job.requested_domain) data.approve_domain = job.requested_domain;
        if (job.needs_url) {
            data.url = startUrl.value.trim();
            if (!/^https?:\/\//i.test(data.url) || !startUrl.checkValidity()) {
                updateText(notice, '请输入完整的 HTTP 或 HTTPS 网址');
                startUrl.focus();
                return;
            }
        }
        await changeJob(data);
    }

    async function pauseAI() {
        if (!runningStates.has(job.status) || busy || !csrf) return;
        await changeJob({action: 'pause'});
    }

    async function closeBrowser() {
        if (stop.hidden || busy || !csrf) return;
        clearPreview();
        await changeJob({action: 'cancel'});
    }

    async function handoffToResearch() {
        if (toResearch.hidden || busy || !csrf) return;
        clearPreview();
        await changeJob({action: 'to_research'});
    }

    let pollTimer = null;
    function schedulePoll(delay) {
        clearTimeout(pollTimer);
        pollTimer = setTimeout(poll, delay);
    }

    async function changeJob(data) {
        busy = true;
        actionEpoch++;
        updateText(notice, '');
        releaseTakeoverFrame();
        if (dialog.open) dialog.close();
        paint(job);
        try {
            job = (await request('browser', initial.id, data, csrf)).browser_job;
            updateText(notice, '');
        } catch (error) {
            let recovered = false;
            try {
                const latest = await request('browser', initial.id);
                if (latest?.browser_job) {
                    csrf = latest.csrf || csrf;
                    const nextJob = latest.browser_job;
                    const synced = (data.action === 'to_research' && Boolean(nextJob.result?.research_job_id))
                        || (data.action === 'cancel' && ['closing', 'cancelled'].includes(nextJob.status))
                        || (data.action === 'pause' && waiting.has(nextJob.status))
                        || (data.action === 'continue' && !waiting.has(nextJob.status));
                    job = nextJob;
                    if (synced) {
                        recovered = true;
                        updateText(notice, '');
                    }
                }
            } catch {}
            if (!recovered) {
                const fallback = data.action === 'cancel' ? '暂时无法关闭浏览器'
                    : data.action === 'pause' ? '暂时无法停止 AI 操作'
                    : data.action === 'to_research' ? '暂时无法转交深度研究，请稍后重试'
                    : '任务暂时无法继续';
                updateText(notice, normalizeRequestError(error, fallback).message || fallback);
            }
        } finally {
            busy = false;
            paint(job);
            if (!finished.has(job.status) && card.isConnected) schedulePoll(1500);
        }
    }

    dialog.addEventListener('close', () => {
        releaseTakeoverFrame();
        if (!busy) paint(job);
    });

    function onVisibility() {
        if (!card.isConnected || finished.has(job.status)) {
            document.removeEventListener('visibilitychange', onVisibility);
        } else if (document.hidden) {
            clearPreview();
        } else {
            void preview();
        }
    }

    async function poll() {
        if (!card.isConnected) {
            if (activeRunningBrowser?.id === initial.id) setActiveRunningBrowser(null);
            setTitleAlert(initial.id, false);
            document.removeEventListener('visibilitychange', onVisibility);
            return;
        }
        const epoch = actionEpoch;
        let interval = 1500;
        try {
            const data = await request('browser', initial.id);
            if (!card.isConnected) return;
            if (epoch === actionEpoch && !busy) {
                csrf = data.csrf || '';
                paint(data.browser_job);
            }
            failures = 0;
            if (finished.has(job.status)) return;
        } catch (error) {
            if ([401, 403, 404].includes(error.status)) {
                clearPreview();
                document.removeEventListener('visibilitychange', onVisibility);
                stage.hidden = true;
                actions.hidden = true;
                updateText(state, error.status === 401 ? '请登录后查看' : '无法查看任务');
                updateText(notice, error.message || '请使用任务所属账号登录');
                return;
            }
            interval = Math.min(12000, 1500 * 2 ** Math.min(++failures, 3));
        }
        schedulePoll(document.hidden ? Math.max(interval, 4000) : interval);
    }
    row._wawaSyncJob = (nextInitial) => {
        if (nextInitial && typeof nextInitial === 'object') {
            paint({...job, ...nextInitial});
        }
        clearTimeout(pollTimer);
        void poll();
    };
    document.addEventListener('visibilitychange', onVisibility);
    paint(job);
    void poll();
    return true;
}

let routeObserver;
function routeBrowser() {
    routeObserver?.disconnect();
    const root = document.getElementById('chatMessages');
    if (!root) return;
    const id = location.hash.match(/^#\/?browser\/([a-f0-9]{32})$/)?.[1];
    for (const row of root.querySelectorAll('[data-browser-route]')) {
        if (row.dataset.browserJob !== id) row.remove();
    }
    if (!id) return;
    const show = () => {
        if (root.querySelector('[data-browser-job="' + id + '"]')) return;
        if (mountBrowser({browser_job: {id}})) {
            root.querySelector('[data-browser-job="' + id + '"]').dataset.browserRoute = 'true';
        }
    };
    show();
    routeObserver = new MutationObserver(show);
    routeObserver.observe(root, {childList: true});
}

window.addEventListener('hashchange', routeBrowser);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', routeBrowser, {once: true});
else routeBrowser();

window.WawaInternalTools = {
    mountBrowser,
    hasActiveRunningBrowser() {
        if (activeRunningBrowser && !activeRunningBrowser.card?.isConnected) {
            activeRunningBrowser = null;
        }
        return Boolean(activeRunningBrowser);
    },
    pauseActiveBrowser() {
        if (activeRunningBrowser && !activeRunningBrowser.card?.isConnected) {
            activeRunningBrowser = null;
        }
        if (activeRunningBrowser?.pause) {
            void activeRunningBrowser.pause();
            return true;
        }
        return false;
    },
    memoryAllowed() { return true; },
    searchStatus(phase, thinking) {
        if (!thinking) return;
        const labels = {searching: '正在搜索资料', extending: '正在继续查找资料', summarizing: '正在整理搜索资料'};
        (thinking.thinkingTimers || []).forEach(clearTimeout);
        thinking.thinkingTimers = [];
        thinking.classList.add('search-mode');
        if (thinking.dataset.searchPhase === phase) return;
        thinking.dataset.searchPhase = phase;
        const status = thinking.querySelector('.thinking-text, .thinking-status, .thinking-title');
        if (status) {
            status.textContent = labels[phase] || labels.searching;
            status.setAttribute('role', 'status');
            status.setAttribute('aria-live', 'polite');
        }
    },
};
fetch('/api/internal-tools-capabilities.php', {cache: 'no-store', credentials: 'same-origin'})
    .then(response => response.ok ? response.json() : {})
    .then(data => {
        window.WAWA_INTERNAL_DUAL_SEARCH = Boolean(data.dual_search);
        if (typeof app !== 'undefined') app?.updateModelSelector();
    }).catch(() => {});
})();
