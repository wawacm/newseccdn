(() => {
'use strict';

const panel = document.querySelector('[data-tools-mode]');
if (!panel) return;
const adminMode = panel.dataset.toolsMode === 'admin';
const main = document.getElementById('toolsContent');
const notice = document.getElementById('toolsNotice');

let csrf = '';
let status = {};
let memory = null;
let target = null;
let editing = null;
let timer = null;
let viewVersion = 0;
let summaryCache = null;

// Clean SF-Symbols-inspired monochrome SVG icon set (zero emojis)
const SVG_PATHS = {
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    brain: '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M12 5v13"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    chevron: '<polyline points="9 18 15 12 9 6"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    solari: '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/>',
    cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    rotate: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    arrowDown: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
    cookie: '<circle cx="12" cy="12" r="9"/><circle cx="9.5" cy="9.5" r="1" fill="currentColor"/><circle cx="15" cy="11" r="1" fill="currentColor"/><circle cx="11" cy="15" r="1" fill="currentColor"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
};

function icon(name, size = 15, cls = 'ap-ico') {
    const span = document.createElement('span');
    span.className = cls;
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${SVG_PATHS[name] || ''}</svg>`;
    return span;
}

const PROVIDERS = [
    { id: 'solari', icon: 'solari', title: 'Solari 沙盒 & 云浏览器', shortTitle: 'Solari', hint: '每行粘贴一个 slr_live_... Key（支持 备注:Key / SOLARI_API_KEY=），自动去重，无导入数量上限。失败自动冷却至次月 1 日。', placeholder: 'slr_live_xxxx...\nslr_live_yyyy...\n备注名:slr_live_zzzz...\n每行一个 Key，支持一次导入数百上千个，自动去重' },
    { id: 'exa', icon: 'compass', title: 'Exa 搜索', shortTitle: 'Exa', hint: '多个 Key 用换行、逗号或分号分隔，自动去重，无数量上限。导入后自动启用并发搜索。', placeholder: 'key1\nkey2\nkey3' },
    { id: 'anysearch', icon: 'search', title: 'AnySearch 搜索', shortTitle: 'AnySearch', hint: '多个 Key 用换行、逗号或分号分隔，自动去重，无数量上限。导入后自动启用并发搜索。', placeholder: 'key1\nkey2\nkey3' },
    { id: 'keenable', icon: 'layers', title: 'Keenable 搜索', shortTitle: 'Keenable', hint: '多个 Key 用换行、逗号或分号分隔，自动去重，无数量上限。导入后自动启用并发搜索。', placeholder: 'key1\nkey2\nkey3' },
    { id: 'cloudflare', icon: 'cloud', title: 'Cloudflare 备用云浏览器', shortTitle: 'Cloudflare', hint: '每行或逗号分隔填写 AccountID:Token，同一 Account ID 自动更新 Token，无数量上限。', placeholder: 'AccountID:Token\nAccountID:Token' },
];
const PROVIDER_MAP = Object.fromEntries(PROVIDERS.map(p => [p.id, p]));

// Lazy-loaded state per provider / section (never loads full table on tab click!)
const uiState = {
    tab: sessionStorage.getItem('wawa_tools_tab') || 'keys',
    filterProvider: 'all',
    importProvider: sessionStorage.getItem('wawa_tools_import_provider') || 'solari',
    importOpen: false,
    justUpdated: '',
    // Per-provider lazy accordion & server-side pagination state
    groups: Object.fromEntries(PROVIDERS.map(p => [p.id, {
        open: false, loading: false, loaded: false, error: '',
        page: 1, perPage: 25, status: 'all', q: '',
        items: [], total: 0, totalPages: 1, reqSeq: 0,
    }])),
    failures: { open: false, loading: false, loaded: false, items: [], error: '' },
    memUsers: { open: true, loading: false, loaded: false, page: 1, perPage: 25, q: '', items: [], total: 0, totalPages: 1, error: '', reqSeq: 0 },
    bindings: { open: false, loading: false, loaded: false, page: 1, perPage: 25, items: [], total: 0, totalPages: 1, error: '', reqSeq: 0 },
};
if (!['general', 'keys', 'memory'].includes(uiState.tab)) uiState.tab = 'keys';

const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
};

const btn = (text, fn, cls = 'ap-btn', iconName = null) => {
    const b = el('button', undefined, cls);
    b.type = 'button';
    if (iconName) b.append(icon(iconName, cls.includes('is-sm') ? 13 : 15));
    if (text) b.append(el('span', text));
    b.onclick = ev => {
        ev.stopPropagation();
        Promise.resolve().then(() => fn(ev, b)).catch(showError);
    };
    return b;
};

function setNotice(message, kind = 'info', action = null) {
    notice.replaceChildren();
    notice.className = '';
    if (!message) return;
    notice.classList.add('is-' + kind);
    const icoName = kind === 'success' ? 'check' : (kind === 'error' ? 'alert' : 'sliders');
    notice.append(icon(icoName, 16, 'ap-ico ap-notice-ico'), el('span', message, 'ap-notice-text'));
    const actions = el('span', undefined, 'ap-notice-actions');
    if (action && action.label && action.onClick) {
        actions.append(btn(action.label, action.onClick, 'ap-btn is-sm is-tinted', action.icon || null));
    }
    const close = btn('', () => setNotice(''), 'ap-btn is-sm is-icon', 'x');
    close.setAttribute('aria-label', '关闭提示');
    actions.append(close);
    notice.append(actions);
}

function showError(e) {
    const msg = e && (e.name === 'AbortError' || e.name === 'TimeoutError' || /abort|timed?\s*out/i.test(String(e.message || '')))
        ? '操作请求超时，请稍后重试'
        : (e instanceof TypeError ? '网络连接失败，请检查网络后重试' : (e?.message || '操作失败，请稍后重试'));
    setNotice(msg, 'error');
}

async function api(op, data = null, query = {}, timeoutMs = null) {
    const q = new URLSearchParams({ op, ...query });
    const controller = new AbortController();
    const limit = timeoutMs || (data ? (data.action === 'credentials_batch' ? 120000 : 30000) : 15000);
    const t = setTimeout(() => controller.abort(new DOMException('请求超时', 'TimeoutError')), limit);
    try {
        const r = await fetch('/api/internal-tools.php?' + q, {
            credentials: 'same-origin',
            cache: 'no-store',
            signal: controller.signal,
            method: data ? 'POST' : 'GET',
            headers: data ? { 'Content-Type': 'application/json', 'X-Tool-CSRF': csrf } : {},
            body: data ? JSON.stringify({ op, ...data }) : undefined,
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.success) throw Error(j.error || '请求失败');
        return j;
    } catch (e) {
        if (e && (e.name === 'AbortError' || e.name === 'TimeoutError' || /abort/i.test(String(e.message || '')))) {
            throw Error('操作请求超时，请稍后重试');
        }
        if (e instanceof TypeError) throw Error('网络连接失败，请检查网络后重试');
        throw e;
    } finally {
        clearTimeout(t);
    }
}

function clearView(keepNotice = false) {
    clearTimeout(timer);
    document.getElementById('toolsMemoryEditor')?.close?.();
    document.getElementById('toolsCredModal')?.close?.();
    main.replaceChildren();
    if (!keepNotice) setNotice('');
    return ++viewVersion;
}

function makeSkeleton(rows = 3) {
    const wrap = el('div', undefined, 'ap-skeleton-wrap');
    for (let i = 0; i < rows; i++) {
        const r = el('div', undefined, 'ap-skeleton-row');
        r.append(el('div', undefined, 'ap-skel-bar is-lg'), el('div', undefined, 'ap-skel-bar is-sm'));
        wrap.append(r);
    }
    return wrap;
}

function makeSwitchRow(title, desc, checked, onChange) {
    const row = el('div', undefined, 'ap-row');
    const left = el('div', undefined, 'ap-row-main');
    left.append(el('span', title, 'ap-row-title'));
    if (desc) left.append(el('span', desc, 'ap-row-desc'));
    const right = el('div', undefined, 'ap-row-ctrl');
    const sw = el('input', undefined, 'ap-switch');
    sw.type = 'checkbox';
    sw.checked = Boolean(checked);
    sw.setAttribute('aria-label', title);
    if (onChange) sw.onchange = () => onChange(sw.checked);
    right.append(sw);
    row.append(left, right);
    return { row, input: sw };
}

function makeControlRow(title, desc, controlNode) {
    const row = el('div', undefined, 'ap-row');
    const left = el('div', undefined, 'ap-row-main');
    left.append(el('span', title, 'ap-row-title'));
    if (desc) left.append(el('span', desc, 'ap-row-desc'));
    const right = el('div', undefined, 'ap-row-ctrl');
    right.append(controlNode);
    row.append(left, right);
    return row;
}

function keyIsUsable(k) {
    if (!Number(k.enabled)) return false;
    if (k.state !== 'ready') return false;
    if (k.redis_cooldown) return false;
    if (k.cooldown_until && Date.parse(String(k.cooldown_until).replace(' ', 'T') + 'Z') > Date.now()) return false;
    return true;
}

function keyIsCooled(k) {
    if (k.redis_cooldown || k.state === 'exhausted' || k.state === 'cooldown') return true;
    if (k.cooldown_until && Date.parse(String(k.cooldown_until).replace(' ', 'T') + 'Z') > Date.now()) return true;
    return false;
}

function countNonEmptyLines(raw, provider) {
    const text = String(raw || '').trim();
    if (!text) return 0;
    if (provider === 'solari') {
        return text.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#') && !s.startsWith('//')).length;
    }
    return text.split(/[,;\r\n]+/).map(s => s.trim()).filter(Boolean).length;
}

function ensureCredModal() {
    let dialog = document.getElementById('toolsCredModal');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'toolsCredModal';
        panel.append(dialog);
    }
    return dialog;
}

function openCredentialModal(old) {
    const dialog = ensureCredModal();
    dialog.replaceChildren();
    const form = el('form');
    form.method = 'dialog';
    form.append(el('h3', old ? `编辑凭据 · ${PROVIDER_MAP[old.provider]?.title || old.provider}` : '新增单个凭据'));

    const fields = {};
    const addField = (labelText, node) => {
        const wrap = el('div', undefined, 'ap-field');
        wrap.append(el('label', labelText), node);
        form.append(wrap);
    };

    const provSel = el('select', undefined, 'ap-select');
    for (const p of PROVIDERS) {
        const o = el('option', p.title);
        o.value = p.id;
        provSel.append(o);
    }
    provSel.value = old?.provider || uiState.importProvider || 'solari';
    provSel.disabled = Boolean(old);
    addField('所属服务', provSel);

    for (const [k, lbl, type, def] of [
        ['label', '显示名称', 'text', ''],
        ['account_id', 'Cloudflare Account ID（仅 CF 需要）', 'text', ''],
        ['quota_group', '额度组（留空按默认分组）', 'text', ''],
        ['priority', '优先级排序（数字越小越优先）', 'number', 100],
        ['secret', old ? '更新 Key / Token（留空保持原值）' : 'Key / Token', 'password', ''],
    ]) {
        const inp = el('input', undefined, 'ap-input');
        inp.type = type;
        inp.autocomplete = 'off';
        inp.value = k === 'secret' ? '' : (old?.[k] ?? def);
        fields[k] = inp;
        addField(lbl, inp);
    }

    const enabledSwitch = makeSwitchRow('启用该凭据', '停用后不参与调度，不会删除历史记录', old ? Boolean(Number(old.enabled)) : true);
    enabledSwitch.row.style.padding = '8px 0';
    form.append(enabledSwitch.row);

    const actions = el('div', undefined, 'ap-dialog-actions');
    actions.append(
        btn('取消', () => dialog.close(), 'ap-btn'),
        btn('保存修改', async () => {
            const payload = {
                provider: provSel.value,
                enabled: enabledSwitch.input.checked,
                ...(old ? { id: old.id } : {}),
            };
            for (const [k, inp] of Object.entries(fields)) payload[k] = inp.value;
            if (!payload.quota_group) delete payload.quota_group;
            const res = await api('admin', { action: 'credential', credential: payload, compact: true });
            dialog.close();
            applySummaryPatch(res);
            const pid = provSel.value;
            uiState.justUpdated = pid;
            uiState.groups[pid].open = true;
            setNotice(`已保存 ${PROVIDER_MAP[pid]?.title || pid} 凭据。`, 'success');
            renderAdminView();
            await loadProviderPage(pid, uiState.groups[pid].page);
        }, 'ap-btn is-primary', 'check')
    );
    form.append(actions);
    dialog.append(form);
    dialog.showModal();
}

function applySummaryPatch(res) {
    if (!res || !res.provider_counts) return;
    summaryCache = {
        settings: res.settings || summaryCache?.settings || {},
        solari_settings: res.solari_settings || summaryCache?.solari_settings || {},
        provider_counts: res.provider_counts || {},
        bindings_count: res.bindings_count ?? 0,
        memory_users_count: res.memory_users_count ?? 0,
        recent_failures_count: res.recent_failures_count ?? 0,
    };
}

function totalKeysFromSummary(s) {
    return Object.values(s?.provider_counts || {}).reduce((n, c) => n + Number(c?.total || 0), 0);
}

// ============================================================
// Lazy Server-Side Data Loaders (Zero Full-Table Dumps!)
// ============================================================
async function loadProviderPage(providerId, page = 1) {
    const g = uiState.groups[providerId];
    if (!g) return;
    const seq = ++g.reqSeq;
    g.page = Math.max(1, page);
    g.loading = true;
    g.error = '';
    repaintProviderBody(providerId);
    try {
        const res = await api('admin', null, {
            section: 'credentials',
            provider: providerId,
            page: String(g.page),
            per_page: String(g.perPage),
            status: g.status,
            q: g.q.trim(),
        });
        if (seq !== g.reqSeq) return;
        g.items = Array.isArray(res.items) ? res.items : [];
        g.total = Number(res.total || 0);
        g.page = Number(res.page || 1);
        g.totalPages = Math.max(1, Number(res.total_pages || 1));
        g.loaded = true;
        g.loading = false;
    } catch (e) {
        if (seq !== g.reqSeq) return;
        g.loading = false;
        g.error = e?.message || '加载失败，请重试';
    }
    repaintProviderBody(providerId);
}

async function loadFailures() {
    const f = uiState.failures;
    f.loading = true;
    f.error = '';
    repaintFailuresBody();
    try {
        const res = await api('admin', null, { section: 'failures', limit: '30' });
        f.items = Array.isArray(res.failures) ? res.failures : [];
        f.loaded = true;
        f.loading = false;
    } catch (e) {
        f.loading = false;
        f.error = e?.message || '加载失败记录出错';
    }
    repaintFailuresBody();
}

async function loadMemoryUsersPage(page = 1) {
    const m = uiState.memUsers;
    const seq = ++m.reqSeq;
    m.page = Math.max(1, page);
    m.loading = true;
    m.error = '';
    repaintMemUsersBody();
    try {
        const res = await api('admin', null, {
            section: 'memory_users',
            page: String(m.page),
            per_page: String(m.perPage),
            q: m.q.trim(),
        });
        if (seq !== m.reqSeq) return;
        m.items = Array.isArray(res.items) ? res.items : [];
        m.total = Number(res.total || 0);
        m.page = Number(res.page || 1);
        m.totalPages = Math.max(1, Number(res.total_pages || 1));
        m.loaded = true;
        m.loading = false;
    } catch (e) {
        if (seq !== m.reqSeq) return;
        m.loading = false;
        m.error = e?.message || '加载用户记忆列表失败';
    }
    repaintMemUsersBody();
}

async function loadBindingsPage(page = 1) {
    const b = uiState.bindings;
    const seq = ++b.reqSeq;
    b.page = Math.max(1, page);
    b.loading = true;
    b.error = '';
    repaintBindingsBody();
    try {
        const res = await api('admin', null, {
            section: 'bindings',
            page: String(b.page),
            per_page: String(b.perPage),
        });
        if (seq !== b.reqSeq) return;
        b.items = Array.isArray(res.items) ? res.items : [];
        b.total = Number(res.total || 0);
        b.page = Number(res.page || 1);
        b.totalPages = Math.max(1, Number(res.total_pages || 1));
        b.loaded = true;
        b.loading = false;
    } catch (e) {
        if (seq !== b.reqSeq) return;
        b.loading = false;
        b.error = e?.message || '加载绑定列表失败';
    }
    repaintBindingsBody();
}

// ============================================================
// Renderers (Apple System Settings, 100% SVG, Zero Emojis)
// ============================================================
function renderToolbar(s) {
    const bar = el('div', undefined, 'ap-toolbar');
    const seg = el('div', undefined, 'ap-segmented');
    seg.setAttribute('role', 'tablist');

    const tabs = [
        { id: 'general', label: '总览与开关', ico: 'sliders', count: null },
        { id: 'keys', label: '密钥与账户池', ico: 'key', count: totalKeysFromSummary(s) },
        { id: 'memory', label: '绑定与记忆', ico: 'brain', count: Number(s.memory_users_count || 0) },
    ];
    for (const t of tabs) {
        const b = el('button', undefined, 'ap-seg-btn' + (uiState.tab === t.id ? ' is-active' : ''));
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(uiState.tab === t.id));
        b.append(icon(t.ico, 14), el('span', t.label));
        if (t.count !== null) b.append(el('span', String(t.count), 'ap-seg-count'));
        b.onclick = () => {
            uiState.tab = t.id;
            sessionStorage.setItem('wawa_tools_tab', t.id);
            renderAdminView();
            if (t.id === 'memory' && !uiState.memUsers.loaded && !uiState.memUsers.loading) {
                void loadMemoryUsersPage(1);
            }
        };
        seg.append(b);
    }

    const right = el('div', undefined, 'ap-toolbar-right');
    right.append(
        btn('批量导入 Key', () => {
            uiState.tab = 'keys';
            uiState.importOpen = true;
            sessionStorage.setItem('wawa_tools_tab', 'keys');
            renderAdminView();
            requestAnimationFrame(() => {
                const ta = document.getElementById('toolsCredentialBatch');
                if (ta) {
                    ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    ta.focus();
                }
            });
        }, 'ap-btn is-primary', 'plus'),
        btn('刷新', () => refreshSummary('已同步最新统计数据。', 'info'), 'ap-btn', 'refresh')
    );

    bar.append(seg, right);
    return bar;
}

function renderGeneralTab(s) {
    const frag = document.createDocumentFragment();
    const pc = s.provider_counts || {};
    const sl = pc.solari || { total: 0, usable: 0, cooled: 0 };
    const srTotal = (pc.exa?.total || 0) + (pc.anysearch?.total || 0) + (pc.keenable?.total || 0);
    const srUsable = (pc.exa?.usable || 0) + (pc.anysearch?.usable || 0) + (pc.keenable?.usable || 0);
    const cf = pc.cloudflare || { total: 0, usable: 0 };

    const kpis = el('div', undefined, 'ap-kpi-grid');
    for (const [ico, lbl, val, sub, onClick] of [
        ['solari', 'Solari Key 池', `${sl.usable} / ${sl.total}`, sl.cooled ? `${sl.cooled} 个冷却至下月` : '点击展开分页管理', () => jumpToProviderTab('solari')],
        ['search', '并发搜索 Key', `${srUsable} / ${srTotal}`, s.settings.search_backend === 'dual' ? 'Exa / AnySearch / Keenable' : '当前使用原 DeepSeek 搜索', () => { uiState.tab = 'keys'; uiState.filterProvider = 'all'; renderAdminView(); }],
        ['cloud', 'Cloudflare 备用', `${cf.usable} / ${cf.total}`, `已绑定 ${s.bindings_count || 0} 位用户`, () => jumpToProviderTab('cloudflare')],
        ['brain', '长期记忆用户', `${s.memory_users_count || 0} 位`, s.settings.memory_enabled ? '自动记忆与 Cookie 同步已开' : '长期记忆当前已关闭', () => { uiState.tab = 'memory'; renderAdminView(); if (!uiState.memUsers.loaded) void loadMemoryUsersPage(1); }],
    ]) {
        const card = el('div', undefined, 'ap-kpi');
        card.style.cursor = 'pointer';
        card.onclick = onClick;
        const top = el('div', undefined, 'ap-kpi-head');
        top.append(el('span', lbl, 'ap-kpi-label'), icon(ico, 15, 'ap-ico ap-kpi-ico'));
        card.append(top, el('div', val, 'ap-kpi-val'), el('span', sub, 'ap-kpi-sub'));
        kpis.append(card);
    }
    frag.append(kpis);

    // Solari Inset Grouped Settings
    const ss = s.solari_settings || {};
    const g1 = el('div', undefined, 'ap-group');
    const h1 = el('div', undefined, 'ap-group-header');
    h1.append(el('h3', 'SOLARI 沙盒与云浏览器', 'ap-group-title'), el('span', '主通道 · 自动故障转移与降级', 'ap-group-hint'));
    const list1 = el('div', undefined, 'ap-list');

    const swSandbox = makeSwitchRow('启用 Solari 沙盒', '每个 Key 严格最多 1 个沙盒，全占满或冷却时自动降级 Gemini 沙盒', ss.sandbox_enabled);
    const swBrowser = makeSwitchRow('启用 Solari 云浏览器', '不限用户总时长，失败或不可用时自动降级 Cloudflare 备用浏览器', ss.browser_enabled);
    const swAnon = makeSwitchRow('匿名模式开放沙盒与 OSS 上传', '未登录访客可调用沙盒实算并上传 ≤25MB 文档（走 OSS am/ 前缀）', ss.allow_anonymous_sandbox);
    list1.append(swSandbox.row, swBrowser.row, swAnon.row);

    const numInputs = {};
    for (const [k, title, desc, min, max, def] of [
        ['sandbox_cpu', '单沙盒 CPU 核数', 'Solari Free 套餐支持 1–2 核', 1, 2, 1],
        ['browser_concurrency_per_key', '单 Key 浏览器并发数', 'Solari Free 套餐单 Key 最多 3 个浏览器并发（1–5）', 1, 5, 3],
        ['browser_migrate_minutes', '近 1 小时自动迁移阈值（分钟）', '会话达到该时长自动导出 Cookie 切新 Key 无缝续期（15–55）', 15, 55, 52],
        ['cookie_max_kb', 'Cookie 随记忆加密保存上限（KB）', '超限时优先裁剪 localStorage，仍超限则跳过保存（16–512）', 16, 512, 128],
    ]) {
        const inp = el('input', undefined, 'ap-input is-num');
        inp.type = 'number';
        inp.min = String(min);
        inp.max = String(max);
        inp.value = String(ss[k] ?? def);
        numInputs[k] = inp;
        list1.append(makeControlRow(title, desc, inp));
    }

    const f1 = el('div', undefined, 'ap-list-footer');
    f1.append(
        el('small', '保存后即时写入主库并刷新全集群 Redis 缓存'),
        btn('保存 Solari 配置', async () => {
            const res = await api('admin', {
                action: 'solari_settings',
                compact: true,
                solari_settings: {
                    sandbox_enabled: swSandbox.input.checked,
                    browser_enabled: swBrowser.input.checked,
                    allow_anonymous_sandbox: swAnon.input.checked,
                    sandbox_cpu: Number(numInputs.sandbox_cpu.value || 1),
                    browser_concurrency_per_key: Number(numInputs.browser_concurrency_per_key.value || 3),
                    browser_migrate_minutes: Number(numInputs.browser_migrate_minutes.value || 52),
                    cookie_max_kb: Number(numInputs.cookie_max_kb.value || 128),
                },
            });
            applySummaryPatch(res);
            setNotice('Solari 配置已保存并生效。', 'success');
            renderAdminView();
        }, 'ap-btn is-primary', 'check')
    );
    list1.append(f1);
    g1.append(h1, list1);
    frag.append(g1);

    // Global Search, Backup Browser & Memory Settings
    const g2 = el('div', undefined, 'ap-group');
    const h2 = el('div', undefined, 'ap-group-header');
    h2.append(el('h3', '全局工具与备用通道开关', 'ap-group-title'), el('span', '搜索后端 · 备用浏览器 · 长期记忆', 'ap-group-hint'));
    const list2 = el('div', undefined, 'ap-list');

    const backendSel = el('select', undefined, 'ap-select');
    for (const [v, t] of [['legacy', '原 DeepSeek 搜索'], ['dual', 'Exa + AnySearch + Keenable 并发搜索']]) {
        const o = el('option', t);
        o.value = v;
        backendSel.append(o);
    }
    backendSel.value = s.settings.search_backend || 'legacy';
    list2.append(makeControlRow('搜索后端引擎', '控制 WebChat 联网按钮与 AI 搜索工具通道', backendSel));

    const swCfBrowser = makeSwitchRow('启用 Cloudflare 备用云浏览器', '当 Solari Key 不可用或全部繁忙时自动降级兜底', s.settings.browser_enabled);
    const swMemory = makeSwitchRow('启用用户长期记忆', '登录用户自动沉淀偏好记忆并同步云浏览器 Cookie', s.settings.memory_enabled);
    list2.append(swCfBrowser.row, swMemory.row);

    const modelInp = el('input', undefined, 'ap-input is-wide');
    modelInp.value = s.settings.browser_model || '';
    modelInp.placeholder = '留空沿用路由模型';
    list2.append(makeControlRow('云浏览器规划模型', '留空默认使用当前路由模型；可填支持视觉与工具调用的模型 ID', modelInp));

    const f2 = el('div', undefined, 'ap-list-footer');
    f2.append(
        el('small', '节点部署开关仍需允许对应功能'),
        btn('保存全局开关', async () => {
            const res = await api('admin', {
                action: 'settings',
                compact: true,
                settings: {
                    internal_tools_search_backend: backendSel.value,
                    internal_tools_browser_enabled: swCfBrowser.input.checked,
                    internal_tools_memory_enabled: swMemory.input.checked,
                    internal_tools_browser_model: modelInp.value,
                },
            });
            applySummaryPatch(res);
            setNotice('全局工具开关已保存。', 'success');
            renderAdminView();
        }, 'ap-btn is-primary', 'check')
    );
    list2.append(f2);
    g2.append(h2, list2);
    frag.append(g2);

    return frag;
}

function jumpToProviderTab(providerId) {
    uiState.tab = 'keys';
    uiState.filterProvider = providerId;
    uiState.groups[providerId].open = true;
    sessionStorage.setItem('wawa_tools_tab', 'keys');
    renderAdminView();
    if (!uiState.groups[providerId].loaded && !uiState.groups[providerId].loading) {
        void loadProviderPage(providerId, 1);
    }
}

function renderKeysTab(s) {
    const frag = document.createDocumentFragment();
    const pc = s.provider_counts || {};
    const solariTotal = Number(pc.solari?.total || 0);

    // 1. Always-discoverable Collapsible Batch Import Card
    const importDetails = el('details', undefined, 'ap-import-card');
    importDetails.open = uiState.importOpen || solariTotal === 0;
    importDetails.ontoggle = () => { uiState.importOpen = importDetails.open; };

    const importSum = el('summary', undefined, 'ap-import-summary');
    const titleWrap = el('div', undefined, 'ap-import-title-wrap');
    const icoBox = el('span', undefined, 'ap-import-icon');
    icoBox.append(icon('upload', 15));
    titleWrap.append(icoBox);
    const titleText = el('div');
    titleText.append(
        el('div', '批量导入 Key / 账户', 'ap-import-title'),
        el('span', '每行一个自动去重 · 无数量上限 · 导入后自动展开并定位到目标分组第 1 页', 'ap-import-sub')
    );
    titleWrap.append(titleText);
    const sumRight = el('div', undefined, 'ap-acc-right');
    sumRight.append(icon('chevron', 16, 'ap-chevron'));
    importSum.append(titleWrap, sumRight);
    importDetails.append(importSum);

    const importBody = el('div', undefined, 'ap-import-body');
    const provPills = el('div', undefined, 'ap-provider-pills');
    const textarea = el('textarea', undefined, 'ap-textarea');
    textarea.id = 'toolsCredentialBatch';
    textarea.rows = 5;
    textarea.autocomplete = 'off';
    textarea.spellcheck = false;

    const helpText = el('div', '', 'ap-import-help');
    const lineCounter = el('span', '待粘贴', 'ap-line-counter');
    let submitBtn;

    const syncProviderUi = () => {
        const meta = PROVIDER_MAP[uiState.importProvider] || PROVIDERS[0];
        textarea.placeholder = meta.placeholder;
        helpText.textContent = meta.hint;
        for (const pill of provPills.children) {
            pill.classList.toggle('is-active', pill.dataset.provider === meta.id);
        }
        const n = countNonEmptyLines(textarea.value, meta.id);
        lineCounter.textContent = n > 0 ? `已识别 ${n} 条 · 自动去重` : '待粘贴（无数量上限）';
        lineCounter.classList.toggle('has-items', n > 0);
        if (submitBtn) {
            submitBtn.querySelector('span:last-child').textContent = n > 0
                ? `导入 ${n} 条到 ${meta.shortTitle}`
                : `批量保存到 ${meta.shortTitle}`;
        }
    };

    for (const p of PROVIDERS) {
        const pill = el('button', undefined, 'ap-pill');
        pill.type = 'button';
        pill.dataset.provider = p.id;
        pill.append(icon(p.icon, 13), el('span', p.shortTitle), el('span', String(pc[p.id]?.total || 0), 'ap-pill-count'));
        pill.onclick = () => {
            uiState.importProvider = p.id;
            sessionStorage.setItem('wawa_tools_import_provider', p.id);
            syncProviderUi();
            textarea.focus();
        };
        provPills.append(pill);
    }
    textarea.oninput = syncProviderUi;

    const metaBar = el('div', undefined, 'ap-import-meta');
    const btnGroup = el('div', undefined, 'ap-toolbar-right');
    const clearBtn = btn('清空', () => { textarea.value = ''; syncProviderUi(); textarea.focus(); }, 'ap-btn');
    submitBtn = btn('批量保存', async (_ev, b) => {
        if (b.disabled) return;
        const provider = uiState.importProvider;
        const raw = textarea.value;
        if (!raw.trim()) {
            setNotice('请先粘贴要导入的 Key 或账户（每行一个）。', 'error');
            textarea.focus();
            return;
        }
        b.disabled = true;
        const labelSpan = b.querySelector('span:last-child');
        const origText = labelSpan.textContent;
        labelSpan.textContent = '正在去重导入…';
        try {
            const res = await api('admin', { action: 'credentials_batch', credential: { provider, secrets: raw }, compact: true });
            applySummaryPatch(res);
            const c = res.import || {};
            textarea.value = '';
            uiState.filterProvider = 'all';
            uiState.importOpen = false;
            uiState.justUpdated = provider;
            const g = uiState.groups[provider];
            g.open = true;
            g.q = '';
            g.status = 'all';
            g.page = 1;
            const title = PROVIDER_MAP[provider]?.title || provider;
            const msg = `${title} 导入完成：新增 ${c.added || 0} 个，更新 ${c.updated || 0} 个，跳过重复 ${c.skipped || 0} 个。`
                + (res.search_backend_enabled === true ? ' 已自动启用并发搜索。' : '');
            setNotice(msg, 'success', {
                label: '定位到该分组',
                icon: 'arrowDown',
                onClick: () => scrollToGroup(provider),
            });
            renderAdminView();
            requestAnimationFrame(() => scrollToGroup(provider));
            await loadProviderPage(provider, 1);
        } finally {
            b.disabled = false;
            labelSpan.textContent = origText;
        }
    }, 'ap-btn is-primary', 'check');
    btnGroup.append(lineCounter, clearBtn, submitBtn);
    metaBar.append(helpText, btnGroup);
    importBody.append(provPills, textarea, metaBar);
    importDetails.append(importBody);
    syncProviderUi();
    frag.append(importDetails);

    // 2. Provider Filter Pills (instant switching, zero full dump)
    const filterBar = el('div', undefined, 'ap-filter-bar');
    const filterPills = el('div', undefined, 'ap-filter-pills');
    const filters = [
        { id: 'all', label: '全部服务', ico: null, count: totalKeysFromSummary(s) },
        ...PROVIDERS.map(p => ({ id: p.id, label: p.shortTitle, ico: p.icon, count: Number(pc[p.id]?.total || 0) })),
    ];
    for (const f of filters) {
        const pBtn = el('button', undefined, 'ap-pill' + (uiState.filterProvider === f.id ? ' is-active' : ''));
        pBtn.type = 'button';
        if (f.ico) pBtn.append(icon(f.ico, 13));
        pBtn.append(el('span', f.label), el('span', String(f.count), 'ap-pill-count'));
        pBtn.onclick = () => {
            uiState.filterProvider = f.id;
            if (f.id !== 'all') {
                uiState.groups[f.id].open = true;
                renderAdminView();
                if (!uiState.groups[f.id].loaded && !uiState.groups[f.id].loading) {
                    void loadProviderPage(f.id, 1);
                }
            } else {
                renderAdminView();
            }
        };
        filterPills.append(pBtn);
    }
    const collapseAllBtn = btn('全部折叠', () => {
        for (const p of PROVIDERS) uiState.groups[p.id].open = false;
        renderAdminView();
    }, 'ap-btn is-sm');
    filterBar.append(filterPills, collapseAllBtn);
    frag.append(filterBar);

    // 3. Lazy-Loaded Collapsible Provider Accordions
    const visibleProviders = uiState.filterProvider === 'all'
        ? PROVIDERS
        : PROVIDERS.filter(p => p.id === uiState.filterProvider);

    for (const p of visibleProviders) {
        const counts = pc[p.id] || { total: 0, usable: 0, cooled: 0, disabled: 0 };
        const g = uiState.groups[p.id];

        const det = el('details', undefined, 'ap-accordion' + (uiState.justUpdated === p.id ? ' is-just-updated' : ''));
        det.id = 'ap-group-' + p.id;
        det.open = g.open;
        det.ontoggle = () => {
            g.open = det.open;
            if (det.open && !g.loaded && !g.loading) {
                void loadProviderPage(p.id, g.page);
            }
        };

        const sum = el('summary', undefined, 'ap-acc-head');
        const left = el('div', undefined, 'ap-acc-left');
        const badgeIco = el('span', undefined, 'ap-provider-badge p-' + p.id);
        badgeIco.append(icon(p.icon, 16));
        left.append(badgeIco);

        const titleBlock = el('div', undefined, 'ap-acc-title-block');
        const titleLine = el('div', undefined, 'ap-acc-title');
        titleLine.append(el('span', p.title));
        const badges = el('div', undefined, 'ap-acc-badges');
        badges.append(el('span', `共 ${counts.total} 个`, 'ap-badge'));
        if (counts.total > 0) {
            badges.append(el('span', `可用 ${counts.usable}`, 'ap-badge is-ok'));
            if (counts.cooled > 0) badges.append(el('span', `冷却 ${counts.cooled}`, 'ap-badge is-err'));
            if (counts.disabled > 0) badges.append(el('span', `停用 ${counts.disabled}`, 'ap-badge'));
        }
        titleBlock.append(titleLine, badges);
        left.append(titleBlock);

        const right = el('div', undefined, 'ap-acc-right');
        right.append(
            btn('导入', () => {
                uiState.importProvider = p.id;
                uiState.importOpen = true;
                sessionStorage.setItem('wawa_tools_import_provider', p.id);
                renderAdminView();
                requestAnimationFrame(() => {
                    const ta = document.getElementById('toolsCredentialBatch');
                    if (ta) {
                        ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        ta.focus();
                    }
                });
            }, 'ap-btn is-sm is-tinted', 'plus'),
            icon('chevron', 16, 'ap-chevron')
        );
        sum.append(left, right);
        det.append(sum);

        const body = el('div', undefined, 'ap-acc-body');
        body.id = 'ap-body-' + p.id;
        fillProviderBody(body, p.id);
        det.append(body);
        frag.append(det);

        // If accordion is already open (e.g., filtered or just imported) and not loaded, trigger lazy fetch
        if (det.open && !g.loaded && !g.loading) {
            void loadProviderPage(p.id, g.page);
        }
    }
    uiState.justUpdated = '';

    // 4. Lazy-Loaded Collapsible Solari Failure Log
    const failCount = Number(s.recent_failures_count || 0);
    if (failCount > 0 || uiState.failures.open) {
        const fDet = el('details', undefined, 'ap-accordion');
        fDet.open = uiState.failures.open;
        fDet.ontoggle = () => {
            uiState.failures.open = fDet.open;
            if (fDet.open && !uiState.failures.loaded && !uiState.failures.loading) {
                void loadFailures();
            }
        };
        const fSum = el('summary', undefined, 'ap-acc-head');
        const fLeft = el('div', undefined, 'ap-acc-left');
        const fBadge = el('span', undefined, 'ap-provider-badge p-fail');
        fBadge.append(icon('alert', 16));
        fLeft.append(fBadge);
        const fTxt = el('div', undefined, 'ap-acc-title-block');
        const fTitle = el('div', undefined, 'ap-acc-title');
        fTitle.append(el('span', '最近 Solari Key 失败记录'), el('span', `${failCount} 条`, 'ap-badge is-err'));
        fTxt.append(fTitle, el('span', '展开按需加载 · 失败 Key 已自动轮换并冷却至次月 1 日 UTC', 'ap-row-desc'));
        fLeft.append(fTxt);
        fSum.append(fLeft, icon('chevron', 16, 'ap-chevron'));
        fDet.append(fSum);

        const fBody = el('div', undefined, 'ap-acc-body');
        fBody.id = 'ap-body-failures';
        fillFailuresBody(fBody);
        fDet.append(fBody);
        frag.append(fDet);
    }

    return frag;
}

function repaintProviderBody(providerId) {
    const body = document.getElementById('ap-body-' + providerId);
    if (body) fillProviderBody(body, providerId);
}

function fillProviderBody(body, providerId) {
    const g = uiState.groups[providerId];
    const p = PROVIDER_MAP[providerId];
    body.replaceChildren();

    // Per-group server-side toolbar: status filter chips + debounced search + page size selector
    const bar = el('div', undefined, 'ap-group-toolbar');
    const chips = el('div', undefined, 'ap-status-chips');
    for (const [st, lbl] of [['all', '全部'], ['usable', '可用'], ['cooled', '冷却中'], ['disabled', '已停用']]) {
        const c = el('button', lbl, 'ap-chip' + (g.status === st ? ' is-active' : ''));
        c.type = 'button';
        c.onclick = () => {
            g.status = st;
            void loadProviderPage(providerId, 1);
        };
        chips.append(c);
    }

    const toolsRight = el('div', undefined, 'ap-group-tools-right');
    const qInp = el('input', undefined, 'ap-search is-compact');
    qInp.type = 'search';
    qInp.placeholder = '按备注 / 掩码 / 报错搜索…';
    qInp.value = g.q;
    let debounceTimer = null;
    qInp.oninput = () => {
        g.q = qInp.value;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => void loadProviderPage(providerId, 1), 300);
    };
    qInp.onkeydown = ev => {
        if (ev.key === 'Enter') {
            clearTimeout(debounceTimer);
            void loadProviderPage(providerId, 1);
        }
    };

    const perSel = el('select', undefined, 'ap-select is-sm');
    perSel.setAttribute('aria-label', '每页条数');
    for (const n of [25, 50, 100]) {
        const o = el('option', `${n} 条/页`);
        o.value = String(n);
        perSel.append(o);
    }
    perSel.value = String(g.perPage);
    perSel.onchange = () => {
        g.perPage = Number(perSel.value);
        void loadProviderPage(providerId, 1);
    };

    toolsRight.append(qInp, perSel, btn('', () => loadProviderPage(providerId, g.page), 'ap-btn is-sm is-icon', 'refresh'));
    bar.append(chips, toolsRight);
    body.append(bar);

    if (g.loading) {
        body.append(makeSkeleton(4));
        return;
    }
    if (g.error) {
        const errBox = el('div', undefined, 'ap-empty');
        errBox.append(el('p', g.error), btn('重试加载', () => loadProviderPage(providerId, g.page), 'ap-btn is-sm is-tinted', 'refresh'));
        body.append(errBox);
        return;
    }
    if (!g.loaded) {
        body.append(el('div', '展开后自动分页加载本组凭据…', 'ap-empty'));
        return;
    }
    if (!g.items.length) {
        body.append(el('div', g.q || g.status !== 'all' ? '当前筛选条件下没有匹配的凭据。' : `暂无 ${p.title} 凭据，点击右上角「导入」添加。`, 'ap-empty'));
        return;
    }

    for (const cred of g.items) {
        body.append(renderKeyRow(cred, providerId));
    }

    // Crisp Apple Server Pagination Bar
    const pager = el('div', undefined, 'ap-pager-bar');
    const startIdx = (g.page - 1) * g.perPage + 1;
    const endIdx = Math.min(g.total, g.page * g.perPage);
    pager.append(el('span', `显示第 ${startIdx}–${endIdx} 条 · 共 ${g.total} 条（第 ${g.page} / ${g.totalPages} 页）`, 'ap-pager-info'));

    const nav = el('div', undefined, 'ap-pager-nav');
    const prevBtn = btn('上一页', () => loadProviderPage(providerId, g.page - 1), 'ap-btn is-sm', 'chevronLeft');
    prevBtn.disabled = g.page <= 1;
    const nextBtn = btn('下一页', () => loadProviderPage(providerId, g.page + 1), 'ap-btn is-sm');
    nextBtn.append(icon('chevron', 13));
    nextBtn.disabled = g.page >= g.totalPages;
    nav.append(prevBtn, nextBtn);
    pager.append(nav);
    body.append(pager);
}

function renderKeyRow(cred, providerId) {
    const usable = keyIsUsable(cred);
    const cooled = keyIsCooled(cred);
    const enabled = Boolean(Number(cred.enabled));

    const row = el('div', undefined, 'ap-key-row');
    const info = el('div', undefined, 'ap-key-info');
    const top = el('div', undefined, 'ap-key-top');

    const dotCls = !enabled ? 'ap-dot' : (cooled ? 'ap-dot is-err' : (cred.sandbox_busy ? 'ap-dot is-warn' : 'ap-dot is-ok'));
    top.append(
        el('span', undefined, dotCls),
        el('span', cred.label || `${providerId} #${cred.id}`, 'ap-key-name'),
        el('code', cred.masked || '-', 'ap-key-mask')
    );

    if (!enabled) {
        top.append(el('span', '已停用', 'ap-badge'));
    } else if (cooled) {
        top.append(el('span', cred.cooldown_until ? `冷却至 ${cred.cooldown_until} UTC` : '冷却中', 'ap-badge is-err'));
    } else if (providerId === 'solari' && cred.sandbox_busy) {
        top.append(el('span', '沙盒运行中 1/1', 'ap-badge is-warn'));
    } else if (usable) {
        top.append(el('span', '可用', 'ap-badge is-ok'));
    }

    const sub = el('div', undefined, 'ap-key-sub');
    if (providerId === 'solari') {
        sub.append(el('span', `沙盒 ${cred.sandbox_busy ? '1/1' : '0/1'} · 浏览器 ${cred.browser_slots_used ?? 0}/${cred.browser_slots_max ?? 3}`));
    } else {
        const grp = cred.account_id || cred.quota_group || '';
        if (grp) sub.append(el('span', (providerId === 'cloudflare' ? 'Account: ' : '分组: ') + grp));
    }
    sub.append(el('span', `排序 ${cred.priority ?? 100}`));
    if (cred.last_error) {
        sub.append(el('span', `最近异常：${cred.last_error}`, 'ap-key-err'));
    }
    info.append(top, sub);

    const acts = el('div', undefined, 'ap-key-actions');
    acts.append(
        btn('测试', async (_ev, b) => {
            b.disabled = true;
            const span = b.querySelector('span:last-child');
            const prev = span.textContent;
            span.textContent = '测试中…';
            try {
                const r = await api('admin', { action: 'test', id: cred.id, compact: true });
                if (r.test?.success) {
                    const detail = providerId === 'solari'
                        ? `Solari「${cred.label}」探活成功（${r.test.latency_ms}ms · 套餐 ${r.test.plan || 'free'} · 并发沙盒 ${r.test.limits?.concurrentSandboxes ?? 1} / 浏览器 ${r.test.limits?.concurrentBrowsers ?? 3}）`
                        : `${cred.label} 测试通过`;
                    setNotice(detail, 'success');
                } else {
                    setNotice(`${cred.label} 测试失败：${r.test?.error || ('HTTP ' + (r.test?.http_status ?? 0))}`, 'error');
                }
            } finally {
                b.disabled = false;
                span.textContent = prev;
            }
        }, 'ap-btn is-sm', 'play'),
        btn('编辑', () => openCredentialModal(cred), 'ap-btn is-sm', 'edit')
    );

    if (providerId === 'solari' && cooled) {
        acts.append(btn('重置冷却', async () => {
            const res = await api('admin', { action: 'solari_reset_cooldown', id: cred.id, compact: true });
            applySummaryPatch(res);
            setNotice(`已解除「${cred.label}」冷却并恢复可用。`, 'success');
            renderAdminView();
            await loadProviderPage('solari', uiState.groups.solari.page);
        }, 'ap-btn is-sm is-warn', 'rotate'));
    }

    acts.append(btn('删除', async () => {
        if (!confirm(`确定删除 ${cred.label} (${cred.masked})？此操作不可撤销。`)) return;
        const res = await api('admin', { action: providerId === 'solari' ? 'solari_delete' : 'credential_delete', id: cred.id, compact: true });
        applySummaryPatch(res);
        setNotice(`已删除「${cred.label}」。`, 'info');
        renderAdminView();
        await loadProviderPage(providerId, uiState.groups[providerId].page);
    }, 'ap-btn is-sm is-danger', 'trash'));

    row.append(info, acts);
    return row;
}

function repaintFailuresBody() {
    const body = document.getElementById('ap-body-failures');
    if (body) fillFailuresBody(body);
}

function fillFailuresBody(body) {
    const f = uiState.failures;
    body.replaceChildren();
    if (f.loading) { body.append(makeSkeleton(3)); return; }
    if (f.error) { body.append(el('div', f.error, 'ap-empty')); return; }
    if (!f.items.length) { body.append(el('div', '近期没有 Solari Key 失败记录。', 'ap-empty')); return; }
    for (const item of f.items) {
        const row = el('div', undefined, 'ap-fail-row');
        row.append(
            el('strong', `${item.label || 'Solari'} (${item.masked || '-'})`),
            el('span', ` · ${item.service || ''} · HTTP ${item.http_code || 0} ${item.error_code || ''}`),
            el('div', `${item.ts || ''} — ${item.message || ''}${item.cooldown_until ? ' → 冷却至 ' + item.cooldown_until + ' UTC' : ''}`, 'ap-row-desc')
        );
        body.append(row);
    }
}

function renderMemoryTab(s) {
    const frag = document.createDocumentFragment();

    // 1. User Memories (Lazy Paginated)
    const memDet = el('details', undefined, 'ap-accordion');
    memDet.open = uiState.memUsers.open;
    memDet.ontoggle = () => {
        uiState.memUsers.open = memDet.open;
        if (memDet.open && !uiState.memUsers.loaded && !uiState.memUsers.loading) void loadMemoryUsersPage(1);
    };
    const memSum = el('summary', undefined, 'ap-acc-head');
    const memLeft = el('div', undefined, 'ap-acc-left');
    const mIco = el('span', undefined, 'ap-provider-badge p-solari');
    mIco.append(icon('brain', 16));
    memLeft.append(mIco);
    const mBlock = el('div', undefined, 'ap-acc-title-block');
    const mTitle = el('div', undefined, 'ap-acc-title');
    mTitle.append(el('span', '用户长期记忆与云浏览器 Cookie'), el('span', `${s.memory_users_count || 0} 位用户`, 'ap-badge is-blue'));
    mBlock.append(mTitle, el('span', '分页按需加载 · 查看或编辑指定用户记忆，清理其加密 Cookie', 'ap-row-desc'));
    memLeft.append(mBlock);
    memSum.append(memLeft, icon('chevron', 16, 'ap-chevron'));
    memDet.append(memSum);

    const memBody = el('div', undefined, 'ap-acc-body');
    memBody.id = 'ap-body-mem-users';
    fillMemUsersBody(memBody);
    memDet.append(memBody);
    frag.append(memDet);

    // 2. Cloudflare Bindings (Lazy Paginated)
    const bindDet = el('details', undefined, 'ap-accordion');
    bindDet.open = uiState.bindings.open;
    bindDet.ontoggle = () => {
        uiState.bindings.open = bindDet.open;
        if (bindDet.open && !uiState.bindings.loaded && !uiState.bindings.loading) void loadBindingsPage(1);
    };
    const bindSum = el('summary', undefined, 'ap-acc-head');
    const bindLeft = el('div', undefined, 'ap-acc-left');
    const bIco = el('span', undefined, 'ap-provider-badge p-cloudflare');
    bIco.append(icon('cloud', 16));
    bindLeft.append(bIco);
    const bBlock = el('div', undefined, 'ap-acc-title-block');
    const bTitle = el('div', undefined, 'ap-acc-title');
    bTitle.append(el('span', 'Cloudflare 备用云浏览器用户绑定'), el('span', `${s.bindings_count || 0} 条`, 'ap-badge'));
    bBlock.append(bTitle, el('span', '展开按需加载 · Solari 降级至 Cloudflare 时分配的专属绑定', 'ap-row-desc'));
    bindLeft.append(bBlock);
    bindSum.append(bindLeft, icon('chevron', 16, 'ap-chevron'));
    bindDet.append(bindSum);

    const bindBody = el('div', undefined, 'ap-acc-body');
    bindBody.id = 'ap-body-bindings';
    fillBindingsBody(bindBody);
    bindDet.append(bindBody);
    frag.append(bindDet);

    if (memDet.open && !uiState.memUsers.loaded && !uiState.memUsers.loading) void loadMemoryUsersPage(1);
    return frag;
}

function repaintMemUsersBody() {
    const body = document.getElementById('ap-body-mem-users');
    if (body) fillMemUsersBody(body);
}

function fillMemUsersBody(body) {
    const m = uiState.memUsers;
    body.replaceChildren();

    const bar = el('div', undefined, 'ap-group-toolbar');
    const qInp = el('input', undefined, 'ap-search is-compact');
    qInp.type = 'search';
    qInp.placeholder = '输入用户 ID 或用户名筛选…';
    qInp.value = m.q;
    let deb = null;
    qInp.oninput = () => {
        m.q = qInp.value;
        clearTimeout(deb);
        deb = setTimeout(() => void loadMemoryUsersPage(1), 300);
    };
    qInp.onkeydown = ev => {
        if (ev.key === 'Enter' && /^[1-9][0-9]*$/.test(qInp.value.trim())) {
            location.hash = 'internal-tools/memory/' + qInp.value.trim();
        }
    };
    const openBtn = btn('按 ID 打开', () => {
        const v = qInp.value.trim();
        if (!/^[1-9][0-9]*$/.test(v)) throw Error('请输入有效的正整数用户 ID');
        location.hash = 'internal-tools/memory/' + v;
    }, 'ap-btn is-sm is-primary');
    bar.append(qInp, openBtn);
    body.append(bar);

    if (m.loading) { body.append(makeSkeleton(3)); return; }
    if (m.error) { body.append(el('div', m.error, 'ap-empty')); return; }
    if (!m.items.length) { body.append(el('div', m.q ? '未找到匹配用户。' : '暂无用户长期记忆记录。', 'ap-empty')); return; }

    for (const u of m.items) {
        const row = el('div', undefined, 'ap-key-row');
        const info = el('div', undefined, 'ap-key-info');
        const top = el('div', undefined, 'ap-key-top');
        top.append(
            el('span', undefined, Number(u.enabled) ? 'ap-dot is-ok' : 'ap-dot'),
            el('span', u.username || ('用户 #' + u.user_id), 'ap-key-name'),
            el('span', `#${u.user_id}`, 'ap-badge'),
            el('span', `v${u.version}`, 'ap-badge')
        );
        info.append(top, el('div', `最近更新：${u.updated_at || '-'}`, 'ap-key-sub'));
        const manageBtn = btn('管理记忆', () => { location.hash = 'internal-tools/memory/' + u.user_id; }, 'ap-btn is-sm is-tinted');
        manageBtn.append(icon('chevron', 13));
        row.append(info, manageBtn);
        body.append(row);
    }

    if (m.totalPages > 1) {
        const pager = el('div', undefined, 'ap-pager-bar');
        pager.append(el('span', `第 ${m.page} / ${m.totalPages} 页 · 共 ${m.total} 位用户`, 'ap-pager-info'));
        const nav = el('div', undefined, 'ap-pager-nav');
        const prev = btn('上一页', () => loadMemoryUsersPage(m.page - 1), 'ap-btn is-sm', 'chevronLeft');
        prev.disabled = m.page <= 1;
        const next = btn('下一页', () => loadMemoryUsersPage(m.page + 1), 'ap-btn is-sm');
        next.append(icon('chevron', 13));
        next.disabled = m.page >= m.totalPages;
        nav.append(prev, next);
        pager.append(nav);
        body.append(pager);
    }
}

function repaintBindingsBody() {
    const body = document.getElementById('ap-body-bindings');
    if (body) fillBindingsBody(body);
}

function fillBindingsBody(body) {
    const b = uiState.bindings;
    body.replaceChildren();
    if (b.loading) { body.append(makeSkeleton(3)); return; }
    if (b.error) { body.append(el('div', b.error, 'ap-empty')); return; }
    if (!b.items.length) { body.append(el('div', '当前没有 Cloudflare 云浏览器绑定记录。', 'ap-empty')); return; }

    for (const item of b.items) {
        const row = el('div', undefined, 'ap-key-row');
        const info = el('div', undefined, 'ap-key-info');
        const top = el('div', undefined, 'ap-key-top');
        top.append(
            el('span', undefined, item.active_run ? 'ap-dot is-warn' : 'ap-dot is-ok'),
            el('span', `${item.username} (#${item.user_id})`, 'ap-key-name'),
            el('span', `凭据 #${item.credential_id}`, 'ap-badge'),
            ...(item.active_run ? [el('span', '活动任务中', 'ap-badge is-warn')] : [])
        );
        info.append(top);
        row.append(info, btn('解除绑定', async () => {
            if (!confirm('解除绑定后下次降级 Cloudflare 将重新分配；当日用户额度不会重置。')) return;
            const res = await api('admin', { action: 'reassign', user_id: item.user_id, compact: true });
            applySummaryPatch(res);
            setNotice(`已解除 ${item.username} 的 Cloudflare 绑定。`, 'info');
            await loadBindingsPage(b.page);
        }, 'ap-btn is-sm is-danger', 'trash'));
        body.append(row);
    }

    if (b.totalPages > 1) {
        const pager = el('div', undefined, 'ap-pager-bar');
        pager.append(el('span', `第 ${b.page} / ${b.totalPages} 页 · 共 ${b.total} 条绑定`, 'ap-pager-info'));
        const nav = el('div', undefined, 'ap-pager-nav');
        const prev = btn('上一页', () => loadBindingsPage(b.page - 1), 'ap-btn is-sm', 'chevronLeft');
        prev.disabled = b.page <= 1;
        const next = btn('下一页', () => loadBindingsPage(b.page + 1), 'ap-btn is-sm');
        next.append(icon('chevron', 13));
        next.disabled = b.page >= b.totalPages;
        nav.append(prev, next);
        pager.append(nav);
        body.append(pager);
    }
}

function scrollToGroup(providerId) {
    const node = document.getElementById('ap-group-' + providerId);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderAdminView() {
    if (!summaryCache) return;
    main.replaceChildren();
    main.append(renderToolbar(summaryCache));
    if (uiState.tab === 'general') {
        main.append(renderGeneralTab(summaryCache));
    } else if (uiState.tab === 'memory') {
        main.append(renderMemoryTab(summaryCache));
    } else {
        main.append(renderKeysTab(summaryCache));
    }
}

async function refreshSummary(toastMsg = '', toastKind = 'info', toastAction = null) {
    const view = clearView(true);
    main.append(makeSkeleton(4));
    const res = await api('admin', null, { section: 'summary' });
    if (view !== viewVersion) return;
    applySummaryPatch(res);
    // Invalidate open loaded lists so they refresh cleanly when open
    for (const p of PROVIDERS) uiState.groups[p.id].loaded = false;
    uiState.failures.loaded = false;
    uiState.memUsers.loaded = false;
    uiState.bindings.loaded = false;
    if (toastMsg) setNotice(toastMsg, toastKind, toastAction);
    renderAdminView();
}

async function showAdmin() {
    const view = clearView(false);
    main.append(makeSkeleton(4));
    const res = await api('admin', null, { section: 'summary' });
    if (view !== viewVersion) return;
    applySummaryPatch(res);
    renderAdminView();
}

// ============================================================
// User Memory Detail Sub-view
// ============================================================
async function showMemory(userId = null) {
    const view = clearView(false);
    target = userId;
    main.append(makeSkeleton(4));
    const j = await api('memory', null, userId ? { user_id: userId } : {});
    if (view !== viewVersion) return;
    memory = j.memory;
    main.replaceChildren();

    const head = el('div', undefined, 'ap-subhead');
    const left = el('div', undefined, 'ap-subhead-left');
    left.append(
        btn('工具与记忆', () => { uiState.tab = 'memory'; location.hash = 'internal-tools'; }, 'ap-btn', 'chevronLeft'),
        el('h2', userId ? `用户记忆 #${userId}` : '我的记忆')
    );
    const right = el('div', undefined, 'ap-toolbar-right');
    right.append(
        btn('新增记忆', () => openEditor(null), 'ap-btn is-primary', 'plus'),
        btn('刷新', () => showMemory(target), 'ap-btn', 'refresh')
    );
    head.append(left, right);
    main.append(head);

    const g1 = el('div', undefined, 'ap-group');
    const l1 = el('div', undefined, 'ap-list');
    const swAuto = makeSwitchRow(
        '自动记忆与云浏览器 Cookie 同步',
        `版本 v${memory.version} · 共 ${memory.entries.length}/20 条 · 待处理 ${j.pending} 轮（仅用于登录网页聊天，外部 API 不读写）`,
        Boolean(Number(memory.enabled)),
        val => editMemory('enabled', { enabled: val }).catch(showError)
    );
    l1.append(swAuto.row);
    const f1 = el('div', undefined, 'ap-list-footer');
    f1.append(
        el('small', '清空记忆会同时清除已保存的云浏览器 Cookie'),
        btn('清空全部记忆', async () => {
            if (confirm('清空全部记忆（含已保存的云浏览器 Cookie），并作废尚未完成的提取任务？')) {
                await editMemory('clear', {});
            }
        }, 'ap-btn is-sm is-danger', 'trash')
    );
    l1.append(f1);
    g1.append(l1);
    main.append(g1);

    const gCk = el('div', undefined, 'ap-group');
    const hCk = el('div', undefined, 'ap-group-header');
    hCk.append(el('h3', '云浏览器已保存 COOKIE', 'ap-group-title'), el('span', '随用户记忆加密存储，不注入大模型提示词', 'ap-group-hint'));
    const lCk = el('div', undefined, 'ap-list');
    if (j.browser_cookies && (j.browser_cookies.has_cookies || j.browser_cookies.skipped)) {
        const meta = j.browser_cookies;
        const kb = meta.size_bytes ? ((meta.size_bytes / 1024).toFixed(1) + ' KB') : '0 KB';
        const doms = Array.isArray(meta.domains) && meta.domains.length ? meta.domains.join(', ') : '无';
        const titleTxt = meta.skipped === 'oversized'
            ? `上次 Cookie 体积过大（${kb}）已自动跳过保存`
            : `已保存 ${meta.cookie_count || 0} 条 Cookie（${kb}）`;
        const descTxt = `域名：${doms} · 更新时间：${meta.updated_at || '-'}`;
        const row = el('div', undefined, 'ap-row');
        const rm = el('div', undefined, 'ap-row-main');
        rm.append(el('span', titleTxt, 'ap-row-title'), el('span', descTxt, 'ap-row-desc'));
        row.append(icon('cookie', 18, 'ap-ico'), rm);
        if (meta.has_cookies) {
            row.append(btn('清空 Cookie', async () => {
                if (confirm('清空该用户已保存的云浏览器 Cookie？')) await editMemory('clear_cookies', {});
            }, 'ap-btn is-sm is-danger', 'trash'));
        }
        lCk.append(row);
    } else {
        lCk.append(el('div', '暂无已保存的云浏览器 Cookie。', 'ap-empty'));
    }
    gCk.append(hCk, lCk);
    main.append(gCk);

    const g2 = el('div', undefined, 'ap-group');
    const h2 = el('div', undefined, 'ap-group-header');
    h2.append(el('h3', `记忆条目（${memory.entries.length}/20）`, 'ap-group-title'));
    const l2 = el('div', undefined, 'ap-list');
    if (!memory.entries.length) {
        l2.append(el('div', '暂无记忆条目，可点击右上角「新增记忆」。', 'ap-empty'));
    } else {
        for (const entry of memory.entries) {
            const row = el('div', undefined, 'ap-key-row');
            const info = el('div', undefined, 'ap-key-info');
            const top = el('div', undefined, 'ap-key-top');
            top.append(el('span', entry.content, 'ap-key-name'));
            if (entry.pinned) top.append(el('span', '置顶', 'ap-badge is-blue'));
            if (entry.locked) top.append(el('span', '已锁定', 'ap-badge is-warn'));
            info.append(top, el('div', `分类：${entry.category || 'general'}`, 'ap-key-sub'));
            const acts = el('div', undefined, 'ap-key-actions');
            acts.append(
                btn('编辑', () => openEditor(entry), 'ap-btn is-sm', 'edit'),
                btn('删除', () => editMemory('delete', { id: entry.id }), 'ap-btn is-sm is-danger', 'trash')
            );
            row.append(info, acts);
            l2.append(row);
        }
    }
    g2.append(h2, l2);
    main.append(g2);
}

async function editMemory(action, entry) {
    const view = viewVersion;
    const user = target;
    await api('memory', { action, entry, version: memory.version, ...(user ? { user_id: user } : {}) });
    if (view !== viewVersion) return;
    document.getElementById('toolsMemoryEditor')?.close();
    await showMemory(user);
    setNotice('记忆已更新。', 'success');
}

function openEditor(entry) {
    editing = entry;
    document.getElementById('memoryText').value = entry?.content || '';
    document.getElementById('pinned').checked = Boolean(entry?.pinned);
    document.getElementById('locked').checked = Boolean(entry?.locked);
    document.getElementById('lockLabel').hidden = !status.is_admin;
    document.getElementById('toolsMemoryEditor').showModal();
}

if (document.getElementById('saveMemory')) {
    document.getElementById('saveMemory').onclick = () => {
        const entry = {
            id: editing?.id || null,
            content: document.getElementById('memoryText').value.trim(),
            pinned: document.getElementById('pinned').checked,
        };
        if (status.is_admin) entry.locked = document.getElementById('locked').checked;
        editMemory('upsert', entry).catch(showError);
    };
}

// Standalone Browser Task Page (tools.php#browser/<id>)
const states = {
    queued: '排队中', creating: '正在建立会话', running: '正在操作', waiting_user: '等待用户',
    needs_confirmation: '需要确认', closing: '正在关闭会话', completed: '已完成',
    failed: '失败', cancelled: '已取消', quota_exhausted: '今日额度耗尽',
};

async function showBrowser(id = null) {
    const view = clearView(false);
    if (!id) {
        const j = await api('status');
        const list = el('div', undefined, 'ap-list');
        if (!j.browser_jobs.length) {
            list.append(el('div', '暂无云浏览器任务。在聊天中提出操作网站的要求即可创建。', 'ap-empty'));
        } else {
            for (const job of j.browser_jobs) {
                const row = el('div', undefined, 'ap-key-row');
                const info = el('div', undefined, 'ap-key-info');
                info.append(el('div', job.prompt, 'ap-key-name'), el('div', states[job.status] || job.status, 'ap-key-sub'));
                const openB = btn('打开任务', () => { location.hash = 'browser/' + job.id; }, 'ap-btn is-sm is-tinted');
                openB.append(icon('chevron', 13));
                row.append(info, openB);
                list.append(row);
            }
        }
        main.append(list);
        return;
    }

    const j = await api('browser', null, { id });
    if (view !== viewVersion) return;
    const job = j.browser_job;
    const g = el('div', undefined, 'ap-group');
    const l = el('div', undefined, 'ap-list');
    const headerRow = el('div', undefined, 'ap-row');
    const info = el('div', undefined, 'ap-row-main');
    info.append(
        el('span', states[job.status] || job.status, 'ap-row-title'),
        el('span', job.prompt, 'ap-row-desc'),
        el('span', job.unlimited_duration
            ? `Solari 云浏览器（不限时长 · 单会话近 1 小时自动迁移续期 · 已迁移 ${job.migration_count || 0} 次）`
            : `今日 Cloudflare 备用云浏览器剩余约 ${job.remaining_seconds} 秒；最多 10 分钟，等待期间也消耗额度。`, 'ap-row-desc')
    );
    headerRow.append(info, btn('查看最近画面', () => {
        const image = el('img');
        image.alt = '云浏览器最近画面';
        image.src = (job.engine === 'solari' ? '/api/internal-tools.php?op=browser_frame&id=' : '/api/internal-tools.php?op=browser_screenshot&id=') + id + '&t=' + Date.now();
        image.onerror = () => image.replaceWith(el('div', '暂未保存画面', 'ap-empty'));
        l.append(image);
    }, 'ap-btn is-sm'));
    l.append(headerRow);

    if (job.error) l.append(makeControlRow('状态提示', job.error, el('span')));
    if (job.result?.summary) {
        const pre = el('pre', job.result.summary);
        pre.style.margin = '12px 16px';
        l.append(pre);
    }

    if (!['completed', 'failed', 'cancelled', 'quota_exhausted'].includes(job.status)) {
        const f = el('div', undefined, 'ap-list-footer');
        const acts = el('div', undefined, 'ap-toolbar-right');
        if (job.engine !== 'solari') {
            acts.append(btn('接管浏览器', async () => {
                const blank = window.open('about:blank', '_blank');
                try {
                    const r = await api('browser_live', { id });
                    if (blank) { blank.opener = null; blank.location = r.live_url; }
                    else location.href = r.live_url;
                } catch (e) { blank?.close(); throw e; }
            }, 'ap-btn is-primary'));
        }
        acts.append(
            btn('继续执行', async () => {
                const input = { id, action: 'continue' };
                if (job.requested_domain) {
                    if (!confirm('允许访问 ' + job.requested_domain + '？')) return;
                    input.approve_domain = job.requested_domain;
                } else if (job.status === 'needs_confirmation') {
                    const url = prompt('如需指定目标网站，请填写完整 HTTPS 网址；已有会话可留空继续', '');
                    if (url) input.url = url;
                }
                await api('browser', input);
                await showBrowser(id);
            }, 'ap-btn is-tinted'),
            btn('取消', async () => {
                await api('browser', { id, action: 'cancel' });
                await showBrowser(id);
            }, 'ap-btn is-danger')
        );
        f.append(el('small', '每 2.5 秒自动刷新任务状态'), acts);
        l.append(f);
        timer = setTimeout(() => showBrowser(id).catch(showError), 2500);
    }

    for (const s of job.actions || []) {
        l.append(makeControlRow(`${s.seq}. ${s.action}`, s.summary || '', el('span', s.status, 'ap-badge')));
    }
    g.append(l);
    main.append(g);
}

let initialized = false;
let loading = null;
async function initialize() {
    if (initialized) return;
    if (loading) return loading;
    loading = api('status').then(j => {
        status = j;
        csrf = j.csrf;
        if (adminMode && !j.is_admin) throw Error('需要管理员权限');
        initialized = true;
    }).finally(() => { loading = null; });
    return loading;
}

async function route() {
    await initialize();
    if (adminMode) {
        const parts = location.hash.slice(1).split('/');
        if (parts[0] === 'internal-tools' && parts[1] === 'memory' && /^\d+$/.test(parts[2] || '')) {
            await showMemory(Number(parts[2]));
        } else {
            await showAdmin();
        }
    } else {
        const m = location.hash.match(/^#browser\/([a-f0-9]{32})$/);
        if (!m) throw Error('任务链接无效');
        await showBrowser(m[1]);
    }
}

window.WawaToolsAdmin = { open() { route().catch(showError); } };
window.addEventListener('hashchange', () => {
    if (!adminMode || location.hash.startsWith('#internal-tools')) route().catch(showError);
});
if (!adminMode) route().catch(showError);
})();
