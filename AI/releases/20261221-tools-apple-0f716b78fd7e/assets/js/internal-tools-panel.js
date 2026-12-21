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
let adminCache = null;

const PROVIDERS = [
    { id: 'solari', short: 'SL', title: 'Solari 沙盒 & 云浏览器', hint: '每行一个 slr_live_... Key（支持 备注:Key / SOLARI_API_KEY=），自动去重，无导入数量上限。失败自动冷却至次月 1 日。', placeholder: 'slr_live_xxxx...\nslr_live_yyyy...\n备注名:slr_live_zzzz...\n每行一个 Key，支持一次导入数百上千个，自动去重' },
    { id: 'exa', short: 'EX', title: 'Exa 搜索', hint: '多个 Key 用换行、逗号或分号分隔，自动去重，无数量上限。导入后自动启用并发搜索。', placeholder: 'key1\nkey2\nkey3' },
    { id: 'anysearch', short: 'AS', title: 'AnySearch 搜索', hint: '多个 Key 用换行、逗号或分号分隔，自动去重，无数量上限。导入后自动启用并发搜索。', placeholder: 'key1\nkey2\nkey3' },
    { id: 'keenable', short: 'KN', title: 'Keenable 搜索', hint: '多个 Key 用换行、逗号或分号分隔，自动去重，无数量上限。导入后自动启用并发搜索。', placeholder: 'key1\nkey2\nkey3' },
    { id: 'cloudflare', short: 'CF', title: 'Cloudflare 备用云浏览器', hint: '每行或逗号分隔填写 AccountID:Token，同一 Account ID 自动更新 Token，无导入数量上限。', placeholder: 'AccountID:Token\nAccountID:Token' },
];
const PROVIDER_MAP = Object.fromEntries(PROVIDERS.map(p => [p.id, p]));
const PAGE_SIZE = 25;

// Persist admin UI navigation state so refreshes/actions never lose where you are!
const uiState = {
    tab: sessionStorage.getItem('wawa_tools_tab') || 'keys',
    filterProvider: 'all',
    searchQuery: '',
    importProvider: sessionStorage.getItem('wawa_tools_import_provider') || 'solari',
    importOpen: false,
    expanded: {},       // providerId -> true/false (undefined = auto: open if <=6 else folded)
    pageLimits: {},     // providerId -> visible count
    justUpdated: '',    // providerId highlighted after batch import / save
    memorySearch: '',
    bindingsOpen: false,
    usersOpen: true,
    failuresOpen: false,
};
if (!['general', 'keys', 'memory'].includes(uiState.tab)) uiState.tab = 'keys';

const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
};

const btn = (text, fn, cls = 'ap-btn') => {
    const b = el('button', text, cls);
    b.type = 'button';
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
    notice.append(el('span', message, 'ap-notice-text'));
    const actions = el('span', undefined, 'ap-notice-actions');
    if (action && action.label && action.onClick) {
        actions.append(btn(action.label, action.onClick, 'ap-btn is-sm is-tinted'));
    }
    const close = btn('×', () => setNotice(''), 'ap-btn is-sm');
    close.setAttribute('aria-label', '关闭提示');
    actions.append(close);
    notice.append(actions);
}

function showError(e) {
    const msg = e && (e.name === 'AbortError' || e.name === 'TimeoutError' || /abort|timed?\s*out/i.test(String(e.message || '')))
        ? '操作请求超时，请稍后刷新查看或重试'
        : (e instanceof TypeError ? '网络连接失败，请检查网络后重试' : (e?.message || '操作失败，请稍后重试'));
    setNotice(msg, 'error');
}

async function api(op, data = null, query = {}, timeoutMs = null) {
    const q = new URLSearchParams({ op, ...query });
    const controller = new AbortController();
    const limit = timeoutMs || (data ? (data.action === 'credentials_batch' ? 120000 : 45000) : 15000);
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
            throw Error('操作请求超时，请稍后刷新查看或重试');
        }
        if (e instanceof TypeError) throw Error('网络连接失败，请检查网络后重试');
        throw e;
    } finally {
        clearTimeout(t);
    }
}

function clearView(keepNotice = false) {
    clearTimeout(timer);
    const memDialog = document.getElementById('toolsMemoryEditor');
    if (memDialog?.open) memDialog.close();
    const credDialog = document.getElementById('toolsCredModal');
    if (credDialog?.open) credDialog.close();
    main.replaceChildren();
    if (!keepNotice) setNotice('');
    return ++viewVersion;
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

    const enabledSwitch = makeSwitchRow('启用该凭据', '停用后将暂时不参与调度，不会删除历史记录', old ? Boolean(Number(old.enabled)) : true);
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
            await api('admin', { action: 'credential', credential: payload });
            dialog.close();
            uiState.justUpdated = provSel.value;
            uiState.expanded[provSel.value] = true;
            await refreshAdmin(`已保存 ${PROVIDER_MAP[provSel.value]?.title || provSel.value} 凭据。`, 'success');
        }, 'ap-btn is-primary')
    );
    form.append(actions);
    dialog.append(form);
    dialog.showModal();
}

function getGroupedCredentials(data) {
    const groups = Object.fromEntries(PROVIDERS.map(p => [p.id, []]));
    const solariById = new Map((data.solari?.keys || []).map(k => [Number(k.id), k]));
    for (const c of (data.credentials || [])) {
        const merged = c.provider === 'solari' && solariById.has(Number(c.id))
            ? { ...c, ...solariById.get(Number(c.id)) }
            : c;
        if (groups[merged.provider]) groups[merged.provider].push(merged);
    }
    return groups;
}

function renderToolbar(data, groups) {
    const bar = el('div', undefined, 'ap-toolbar');
    const seg = el('div', undefined, 'ap-segmented');
    seg.setAttribute('role', 'tablist');

    const totalKeys = Object.values(groups).reduce((n, list) => n + list.length, 0);
    const totalMem = (data.memory_users || []).length;
    const tabs = [
        { id: 'general', label: '总览与开关', count: null },
        { id: 'keys', label: '密钥与账户池', count: totalKeys },
        { id: 'memory', label: '绑定与记忆', count: totalMem },
    ];
    for (const t of tabs) {
        const b = el('button', undefined, 'ap-seg-btn' + (uiState.tab === t.id ? ' is-active' : ''));
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(uiState.tab === t.id));
        b.append(el('span', t.label));
        if (t.count !== null) b.append(el('span', String(t.count), 'ap-seg-count'));
        b.onclick = () => {
            uiState.tab = t.id;
            sessionStorage.setItem('wawa_tools_tab', t.id);
            renderAdminView(data);
        };
        seg.append(b);
    }

    const right = el('div', undefined, 'ap-toolbar-right');
    right.append(
        btn('+ 批量导入 Key', () => {
            uiState.tab = 'keys';
            uiState.importOpen = true;
            sessionStorage.setItem('wawa_tools_tab', 'keys');
            renderAdminView(data);
            requestAnimationFrame(() => {
                const ta = document.getElementById('toolsCredentialBatch');
                if (ta) {
                    ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    ta.focus();
                }
            });
        }, 'ap-btn is-primary'),
        btn('刷新', () => refreshAdmin('已刷新最新集群状态。', 'info'), 'ap-btn')
    );

    bar.append(seg, right);
    return bar;
}

function renderGeneralTab(data, groups) {
    const frag = document.createDocumentFragment();
    const solariKeys = groups.solari || [];
    const solariUsable = solariKeys.filter(keyIsUsable).length;
    const solariBusy = solariKeys.filter(k => k.sandbox_busy).length;
    const searchKeys = [...(groups.exa || []), ...(groups.anysearch || []), ...(groups.keenable || [])];
    const searchUsable = searchKeys.filter(keyIsUsable).length;
    const cfKeys = groups.cloudflare || [];
    const cfUsable = cfKeys.filter(keyIsUsable).length;

    // 1. Apple KPI Strip
    const kpis = el('div', undefined, 'ap-kpi-grid');
    for (const [lbl, val, sub, onClick] of [
        ['Solari Key 池', `${solariUsable} / ${solariKeys.length}`, solariBusy ? `当前 ${solariBusy} 个沙盒运行中` : '点击管理 Solari Key', () => { uiState.tab = 'keys'; uiState.filterProvider = 'solari'; uiState.expanded.solari = true; renderAdminView(data); }],
        ['并发搜索 Key', `${searchUsable} / ${searchKeys.length}`, data.settings.search_backend === 'dual' ? '已启用 Exa / AnySearch / Keenable' : '当前使用原 DeepSeek 搜索', () => { uiState.tab = 'keys'; uiState.filterProvider = 'all'; renderAdminView(data); }],
        ['Cloudflare 备用浏览器', `${cfUsable} / ${cfKeys.length}`, `已绑定 ${(data.bindings || []).length} 位用户`, () => { uiState.tab = 'keys'; uiState.filterProvider = 'cloudflare'; uiState.expanded.cloudflare = true; renderAdminView(data); }],
        ['用户长期记忆', `${(data.memory_users || []).length} 位`, data.settings.memory_enabled ? '自动记忆与 Cookie 同步已开启' : '长期记忆当前已关闭', () => { uiState.tab = 'memory'; renderAdminView(data); }],
    ]) {
        const card = el('div', undefined, 'ap-kpi');
        card.style.cursor = 'pointer';
        card.onclick = onClick;
        card.append(el('span', lbl, 'ap-kpi-label'), el('div', val, 'ap-kpi-val'), el('span', sub, 'ap-kpi-sub'));
        kpis.append(card);
    }
    frag.append(kpis);

    // 2. Solari Inset Grouped Settings
    if (data.solari) {
        const ss = data.solari.settings || {};
        const group = el('div', undefined, 'ap-group');
        const head = el('div', undefined, 'ap-group-header');
        head.append(el('h3', 'SOLARI 沙盒与云浏览器', 'ap-group-title'), el('span', '主通道 · 自动故障转移与降级', 'ap-group-hint'));
        const list = el('div', undefined, 'ap-list');

        const swSandbox = makeSwitchRow('启用 Solari 沙盒', '每个 Key 严格最多 1 个沙盒，全部繁忙或冷却时自动降级 Gemini 沙盒', ss.sandbox_enabled);
        const swBrowser = makeSwitchRow('启用 Solari 云浏览器', '不限用户使用时长，失败或不可用时自动降级 Cloudflare 云浏览器', ss.browser_enabled);
        const swAnon = makeSwitchRow('匿名模式开放沙盒与 OSS 上传', '未登录访客也可调用沙盒实算并上传 ≤25MB 文档（走 OSS `am/` 前缀）', ss.allow_anonymous_sandbox);
        list.append(swSandbox.row, swBrowser.row, swAnon.row);

        const numInputs = {};
        for (const [k, title, desc, min, max, def] of [
            ['sandbox_cpu', '单沙盒 CPU 核数', 'Solari Free 套餐支持 1–2 核', 1, 2, 1],
            ['browser_concurrency_per_key', '单 Key 浏览器并发数', 'Solari Free 套餐每 Key 最多 3 个浏览器并发（1–5）', 1, 5, 3],
            ['browser_migrate_minutes', '近 1 小时自动迁移阈值（分钟）', '会话达到该时长自动导出 Cookie 切新 Key 无缝续期（15–55）', 15, 55, 52],
            ['cookie_max_kb', 'Cookie 随记忆加密保存上限（KB）', '超限时自动丢弃过期项及过大 localStorage（16–512）', 16, 512, 128],
        ]) {
            const inp = el('input', undefined, 'ap-input is-num');
            inp.type = 'number';
            inp.min = String(min);
            inp.max = String(max);
            inp.value = String(ss[k] ?? def);
            numInputs[k] = inp;
            list.append(makeControlRow(title, desc, inp));
        }

        const footer = el('div', undefined, 'ap-list-footer');
        footer.append(
            el('small', '修改即时写入数据库并刷新全集群 Redis 缓存'),
            btn('保存 Solari 配置', async () => {
                await api('admin', {
                    action: 'solari_settings',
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
                await refreshAdmin('Solari 沙盒与云浏览器配置已保存。', 'success');
            }, 'ap-btn is-primary')
        );
        list.append(footer);
        group.append(head, list);
        frag.append(group);
    }

    // 3. Global Search, Backup Browser & Memory Settings
    const g2 = el('div', undefined, 'ap-group');
    const h2 = el('div', undefined, 'ap-group-header');
    h2.append(el('h3', '全局工具开关', 'ap-group-title'), el('span', '搜索后端 · 备用云浏览器 · 长期记忆', 'ap-group-hint'));
    const list2 = el('div', undefined, 'ap-list');

    const backendSel = el('select', undefined, 'ap-select');
    for (const [v, t] of [['legacy', '原 DeepSeek 搜索'], ['dual', 'Exa + AnySearch + Keenable 并发搜索']]) {
        const o = el('option', t);
        o.value = v;
        backendSel.append(o);
    }
    backendSel.value = data.settings.search_backend || 'legacy';
    list2.append(makeControlRow('搜索后端引擎', '控制 WebChat 联网按钮与 AI 搜索工具通道', backendSel));

    const swCfBrowser = makeSwitchRow('启用 Cloudflare 备用云浏览器', '当 Solari Key 全部不可用或繁忙时自动兜底接管', data.settings.browser_enabled);
    const swMemory = makeSwitchRow('启用用户长期记忆', '登录用户自动沉淀偏好记忆，并同步保存云浏览器 Cookie', data.settings.memory_enabled);
    list2.append(swCfBrowser.row, swMemory.row);

    const modelInp = el('input', undefined, 'ap-input is-wide');
    modelInp.value = data.settings.browser_model || '';
    modelInp.placeholder = '留空沿用本次路由模型';
    list2.append(makeControlRow('云浏览器规划模型', '可选填支持视觉/工具调用的模型 ID，留空默认沿用路由模型', modelInp));

    const footer2 = el('div', undefined, 'ap-list-footer');
    footer2.append(
        el('small', '节点级部署开关仍需允许对应功能'),
        btn('保存全局开关', async () => {
            await api('admin', {
                action: 'settings',
                settings: {
                    internal_tools_search_backend: backendSel.value,
                    internal_tools_browser_enabled: swCfBrowser.input.checked,
                    internal_tools_memory_enabled: swMemory.input.checked,
                    internal_tools_browser_model: modelInp.value,
                },
            });
            await refreshAdmin('全局工具开关已保存。', 'success');
        }, 'ap-btn is-primary')
    );
    list2.append(footer2);
    g2.append(h2, list2);
    frag.append(g2);

    return frag;
}

function renderKeysTab(data, groups) {
    const frag = document.createDocumentFragment();
    const solariTotal = (groups.solari || []).length;

    // 1. Always-discoverable Collapsible Batch Import Card (auto-open if user clicked "+ 批量导入" OR 0 Solari keys exist)
    const importDetails = el('details', undefined, 'ap-import-card');
    importDetails.open = uiState.importOpen || solariTotal === 0;
    importDetails.ontoggle = () => { uiState.importOpen = importDetails.open; };

    const importSum = el('summary', undefined, 'ap-import-summary');
    const titleWrap = el('div', undefined, 'ap-import-title-wrap');
    titleWrap.append(el('span', '+', 'ap-import-icon'));
    const titleText = el('div');
    titleText.append(
        el('div', '批量导入 Key / 账户', 'ap-import-title'),
        el('span', '一行一个自动去重 · 已解除 100 个上限，导入后自动展开并定位到目标分组', 'ap-import-sub')
    );
    titleWrap.append(titleText);
    const sumRight = el('div', undefined, 'ap-acc-right');
    sumRight.append(el('span', '›', 'ap-chevron'));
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
        lineCounter.textContent = n > 0 ? `已识别 ${n} 条 · 自动去重` : '待粘贴（无条数上限）';
        lineCounter.classList.toggle('has-items', n > 0);
        if (submitBtn) {
            submitBtn.textContent = n > 0 ? `导入 ${n} 条到 ${meta.title.split(' ')[0]}` : `批量保存到 ${meta.title.split(' ')[0]}`;
        }
    };

    for (const p of PROVIDERS) {
        const pill = el('button', undefined, 'ap-pill');
        pill.type = 'button';
        pill.dataset.provider = p.id;
        pill.append(el('span', p.title.split(' ')[0]), el('span', String((groups[p.id] || []).length), 'ap-pill-count'));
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
        const origText = b.textContent;
        b.textContent = '正在去重导入…';
        try {
            const res = await api('admin', { action: 'credentials_batch', credential: { provider, secrets: raw } });
            const c = res.import || {};
            textarea.value = '';
            uiState.filterProvider = 'all';
            uiState.searchQuery = '';
            uiState.expanded[provider] = true;
            uiState.justUpdated = provider;
            uiState.importOpen = false;
            const title = PROVIDER_MAP[provider]?.title || provider;
            const msg = `${title} 导入完成：新增 ${c.added || 0} 个，更新 ${c.updated || 0} 个，跳过重复 ${c.skipped || 0} 个。`
                + (res.search_backend_enabled === true ? ' 已自动启用并发搜索。' : '');
            await refreshAdmin(msg, 'success', {
                label: '定位到该分组 ↓',
                onClick: () => scrollToGroup(provider),
            });
            requestAnimationFrame(() => scrollToGroup(provider));
        } finally {
            b.disabled = false;
            b.textContent = origText;
        }
    }, 'ap-btn is-primary');
    btnGroup.append(lineCounter, clearBtn, submitBtn);
    metaBar.append(helpText, btnGroup);

    importBody.append(provPills, textarea, metaBar);
    importDetails.append(importBody);
    syncProviderUi();
    frag.append(importDetails);

    // 2. Provider Filter Pills + Real-Time Search + Expand/Collapse All
    const filterBar = el('div', undefined, 'ap-filter-bar');
    const filterPills = el('div', undefined, 'ap-filter-pills');
    const allCount = Object.values(groups).reduce((n, l) => n + l.length, 0);
    const filters = [{ id: 'all', label: '全部', count: allCount }, ...PROVIDERS.map(p => ({ id: p.id, label: p.title.split(' ')[0], count: (groups[p.id] || []).length }))];
    for (const f of filters) {
        const pBtn = el('button', undefined, 'ap-pill' + (uiState.filterProvider === f.id ? ' is-active' : ''));
        pBtn.type = 'button';
        pBtn.append(el('span', f.label), el('span', String(f.count), 'ap-pill-count'));
        pBtn.onclick = () => {
            uiState.filterProvider = f.id;
            if (f.id !== 'all') uiState.expanded[f.id] = true;
            renderAdminView(data);
        };
        filterPills.append(pBtn);
    }

    const searchWrap = el('div', undefined, 'ap-search-wrap');
    const searchInp = el('input', undefined, 'ap-search');
    searchInp.type = 'search';
    searchInp.placeholder = '搜索备注、掩码 Key、状态(可用/冷却/占用)…';
    searchInp.value = uiState.searchQuery;
    searchInp.oninput = () => {
        uiState.searchQuery = searchInp.value;
        renderKeyGroupsInto(groupsContainer, data, groups);
    };
    const anyExpanded = PROVIDERS.some(p => isGroupExpanded(p.id, (groups[p.id] || []).length));
    const toggleAllBtn = btn(anyExpanded ? '全部折叠' : '全部展开', () => {
        const nextOpen = !anyExpanded;
        for (const p of PROVIDERS) uiState.expanded[p.id] = nextOpen;
        renderAdminView(data);
    }, 'ap-btn is-sm');
    searchWrap.append(searchInp, toggleAllBtn);
    filterBar.append(filterPills, searchWrap);
    frag.append(filterBar);

    // 3. Grouped Collapsible Accordions Container
    const groupsContainer = el('div');
    renderKeyGroupsInto(groupsContainer, data, groups);
    frag.append(groupsContainer);

    // 4. Collapsible Solari Recent Failure Log
    const failures = Array.isArray(data.solari?.recent_failures) ? data.solari.recent_failures : [];
    if (failures.length) {
        const fDet = el('details', undefined, 'ap-accordion');
        fDet.open = uiState.failuresOpen;
        fDet.ontoggle = () => { uiState.failuresOpen = fDet.open; };
        const fSum = el('summary', undefined, 'ap-acc-head');
        const fLeft = el('div', undefined, 'ap-acc-left');
        fLeft.append(el('span', '!', 'ap-provider-badge p-fail'));
        const fTxt = el('div', undefined, 'ap-acc-title-block');
        const fTitle = el('div', undefined, 'ap-acc-title');
        fTitle.append(el('span', '最近 Solari Key 失败记录'), el('span', `${failures.length} 条`, 'ap-badge is-err'));
        fTxt.append(fTitle, el('span', '失败 Key 已自动轮换并冷却至下个月 1 日 UTC', 'ap-row-desc'));
        fLeft.append(fTxt);
        fSum.append(fLeft, el('span', '›', 'ap-chevron'));
        fDet.append(fSum);

        const fBody = el('div', undefined, 'ap-acc-body');
        for (const f of failures.slice(0, 30)) {
            const row = el('div', undefined, 'ap-fail-row');
            row.append(
                el('strong', `${f.label || 'Solari'} (${f.masked || '-'})`),
                el('span', ` · ${f.service || ''} · HTTP ${f.http_code || 0} ${f.error_code || ''}`),
                el('div', `${f.ts || ''} — ${f.message || ''}${f.cooldown_until ? ' → 冷却至 ' + f.cooldown_until + ' UTC' : ''}`, 'ap-row-desc')
            );
            fBody.append(row);
        }
        fDet.append(fBody);
        frag.append(fDet);
    }

    return frag;
}

function isGroupExpanded(providerId, count) {
    if (uiState.searchQuery.trim() !== '') return true;
    if (uiState.filterProvider === providerId) return true;
    if (uiState.expanded[providerId] !== undefined) return Boolean(uiState.expanded[providerId]);
    // Smart Apple folding: compact groups (<=6) open; large lists (>6) folded cleanly by default!
    return count > 0 && count <= 6;
}

function matchesKeyQuery(k, q) {
    if (!q) return true;
    const hay = [
        k.label, k.masked, k.account_id, k.quota_group, k.state, k.last_error, k.cooldown_until,
        keyIsUsable(k) ? '可用 ready' : '',
        keyIsCooled(k) ? '冷却 exhausted cooldown' : '',
        k.sandbox_busy ? '占用 busy 运行中' : '',
        !Number(k.enabled) ? '停用 disabled' : '',
    ].join(' ').toLowerCase();
    return hay.includes(q);
}

function scrollToGroup(providerId) {
    const node = document.getElementById('ap-group-' + providerId);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderKeyGroupsInto(container, data, groups) {
    container.replaceChildren();
    const q = uiState.searchQuery.trim().toLowerCase();
    const visibleProviders = uiState.filterProvider === 'all'
        ? PROVIDERS
        : PROVIDERS.filter(p => p.id === uiState.filterProvider);

    let totalMatches = 0;
    for (const p of visibleProviders) {
        const allItems = groups[p.id] || [];
        const items = q ? allItems.filter(k => matchesKeyQuery(k, q)) : allItems;
        if (q && items.length === 0) continue;
        totalMatches += items.length;

        const usableCount = allItems.filter(keyIsUsable).length;
        const cooledCount = allItems.filter(keyIsCooled).length;
        const busyCount = p.id === 'solari' ? allItems.filter(k => k.sandbox_busy).length : 0;

        const det = el('details', undefined, 'ap-accordion' + (uiState.justUpdated === p.id ? ' is-just-updated' : ''));
        det.id = 'ap-group-' + p.id;
        det.open = isGroupExpanded(p.id, items.length);
        det.ontoggle = () => {
            if (!q) uiState.expanded[p.id] = det.open;
        };

        const sum = el('summary', undefined, 'ap-acc-head');
        const left = el('div', undefined, 'ap-acc-left');
        left.append(el('span', p.short, 'ap-provider-badge p-' + p.id));

        const titleBlock = el('div', undefined, 'ap-acc-title-block');
        const titleLine = el('div', undefined, 'ap-acc-title');
        titleLine.append(el('span', p.title));
        const badges = el('div', undefined, 'ap-acc-badges');
        badges.append(el('span', `共 ${allItems.length} 个`, 'ap-badge'));
        if (allItems.length > 0) {
            badges.append(el('span', `可用 ${usableCount}`, 'ap-badge is-ok'));
            if (cooledCount > 0) badges.append(el('span', `冷却 ${cooledCount}`, 'ap-badge is-err'));
            if (busyCount > 0) badges.append(el('span', `沙盒占用 ${busyCount}`, 'ap-badge is-warn'));
            if (q && items.length !== allItems.length) badges.append(el('span', `命中 ${items.length}`, 'ap-badge is-blue'));
        }
        titleBlock.append(titleLine, badges);
        left.append(titleBlock);

        const right = el('div', undefined, 'ap-acc-right');
        right.append(
            btn('+ 导入', () => {
                uiState.importProvider = p.id;
                uiState.importOpen = true;
                sessionStorage.setItem('wawa_tools_import_provider', p.id);
                renderAdminView(data);
                requestAnimationFrame(() => {
                    const ta = document.getElementById('toolsCredentialBatch');
                    if (ta) {
                        ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        ta.focus();
                    }
                });
            }, 'ap-btn is-sm is-tinted'),
            el('span', '›', 'ap-chevron')
        );
        sum.append(left, right);
        det.append(sum);

        const body = el('div', undefined, 'ap-acc-body');
        if (items.length === 0) {
            body.append(el('div', `暂无 ${p.title} Key，点击右上角「+ 导入」添加。`, 'ap-empty'));
        } else {
            const limit = uiState.pageLimits[p.id] || PAGE_SIZE;
            const shown = items.slice(0, limit);
            for (const cred of shown) {
                body.append(renderKeyRow(cred, p.id));
            }
            if (items.length > shown.length) {
                const remain = items.length - shown.length;
                const more = el('div', undefined, 'ap-more-bar');
                more.append(
                    btn(`展开更多（剩余 ${remain} 个）`, () => {
                        uiState.pageLimits[p.id] = limit + PAGE_SIZE;
                        uiState.expanded[p.id] = true;
                        renderKeyGroupsInto(container, data, groups);
                    }, 'ap-btn is-sm'),
                    btn(`显示全部 ${items.length} 个`, () => {
                        uiState.pageLimits[p.id] = items.length;
                        uiState.expanded[p.id] = true;
                        renderKeyGroupsInto(container, data, groups);
                    }, 'ap-btn is-sm is-tinted')
                );
                body.append(more);
            }
        }
        det.append(body);
        container.append(det);
    }

    if (q && totalMatches === 0) {
        container.append(el('div', `未找到匹配「${uiState.searchQuery}」的 Key 或账户。`, 'ap-empty'));
    }
    uiState.justUpdated = '';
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
        top.append(el('span', '沙盒运行中 (1/1)', 'ap-badge is-warn'));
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
            const prev = b.textContent;
            b.textContent = '测试中…';
            try {
                const r = await api('admin', { action: 'test', id: cred.id });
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
                b.textContent = prev;
            }
        }, 'ap-btn is-sm'),
        btn('编辑', () => openCredentialModal(cred), 'ap-btn is-sm')
    );

    if (providerId === 'solari' && cooled) {
        acts.append(btn('重置冷却', async () => {
            await api('admin', { action: 'solari_reset_cooldown', id: cred.id });
            uiState.expanded.solari = true;
            await refreshAdmin(`已手动解除「${cred.label}」冷却并恢复可用。`, 'success');
        }, 'ap-btn is-sm is-warn'));
    }

    acts.append(btn('删除', async () => {
        if (!confirm(`确定删除 ${cred.label} (${cred.masked})？此操作不可撤销。`)) return;
        await api('admin', { action: providerId === 'solari' ? 'solari_delete' : 'credential_delete', id: cred.id });
        uiState.expanded[providerId] = true;
        await refreshAdmin(`已删除「${cred.label}」。`, 'info');
    }, 'ap-btn is-sm is-danger'));

    row.append(info, acts);
    return row;
}

function renderMemoryTab(data) {
    const frag = document.createDocumentFragment();
    const users = data.memory_users || [];
    const bindings = data.bindings || [];

    // 1. User Memory Management (Collapsible + Quick Lookup)
    const memDet = el('details', undefined, 'ap-accordion');
    memDet.open = uiState.usersOpen;
    memDet.ontoggle = () => { uiState.usersOpen = memDet.open; };

    const memSum = el('summary', undefined, 'ap-acc-head');
    const memLeft = el('div', undefined, 'ap-acc-left');
    memLeft.append(el('span', '记', 'ap-provider-badge p-solari'));
    const memTitle = el('div', undefined, 'ap-acc-title-block');
    const mLine = el('div', undefined, 'ap-acc-title');
    mLine.append(el('span', '用户长期记忆与云浏览器 Cookie'), el('span', `${users.length} 位用户`, 'ap-badge is-blue'));
    memTitle.append(mLine, el('span', '查看/编辑指定用户记忆，或清理其加密保存的云浏览器 Cookie', 'ap-row-desc'));
    memLeft.append(memTitle);
    memSum.append(memLeft, el('span', '›', 'ap-chevron'));
    memDet.append(memSum);

    const memBody = el('div', undefined, 'ap-acc-body');
    const lookupBar = el('div', undefined, 'ap-row');
    const lookupInput = el('input', undefined, 'ap-search');
    lookupInput.type = 'search';
    lookupInput.placeholder = '输入用户 ID 直接打开，或按用户名筛选…';
    lookupInput.value = uiState.memorySearch;

    const userListWrap = el('div');
    const paintUsers = () => {
        userListWrap.replaceChildren();
        const q = uiState.memorySearch.trim().toLowerCase();
        const filtered = q ? users.filter(u => String(u.user_id).includes(q) || String(u.username || '').toLowerCase().includes(q)) : users;
        if (!filtered.length) {
            userListWrap.append(el('div', q ? '无匹配用户，若输入了数字 ID 可点击右侧「打开」。' : '暂无已记录长期记忆的用户。', 'ap-empty'));
            return;
        }
        const lim = uiState.pageLimits._mem || PAGE_SIZE;
        for (const u of filtered.slice(0, lim)) {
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
            row.append(info, btn('管理记忆 ›', () => { location.hash = 'internal-tools/memory/' + u.user_id; }, 'ap-btn is-sm is-tinted'));
            userListWrap.append(row);
        }
        if (filtered.length > lim) {
            const more = el('div', undefined, 'ap-more-bar');
            more.append(btn(`展开更多（剩余 ${filtered.length - lim} 位）`, () => {
                uiState.pageLimits._mem = lim + PAGE_SIZE;
                paintUsers();
            }, 'ap-btn is-sm'));
            userListWrap.append(more);
        }
    };
    lookupInput.oninput = () => { uiState.memorySearch = lookupInput.value; paintUsers(); };
    lookupInput.onkeydown = ev => {
        if (ev.key === 'Enter' && /^[1-9][0-9]*$/.test(lookupInput.value.trim())) {
            location.hash = 'internal-tools/memory/' + lookupInput.value.trim();
        }
    };
    const openByIdBtn = btn('按 ID 打开', () => {
        const v = lookupInput.value.trim();
        if (!/^[1-9][0-9]*$/.test(v)) throw Error('请输入有效的正整数用户 ID');
        location.hash = 'internal-tools/memory/' + v;
    }, 'ap-btn is-sm is-primary');
    lookupBar.append(lookupInput, openByIdBtn);
    memBody.append(lookupBar, userListWrap);
    paintUsers();
    memDet.append(memBody);
    frag.append(memDet);

    // 2. Cloudflare Browser Bindings (Collapsible)
    const bindDet = el('details', undefined, 'ap-accordion');
    bindDet.open = uiState.bindingsOpen || (bindings.length > 0 && bindings.length <= 6);
    bindDet.ontoggle = () => { uiState.bindingsOpen = bindDet.open; };

    const bindSum = el('summary', undefined, 'ap-acc-head');
    const bindLeft = el('div', undefined, 'ap-acc-left');
    bindLeft.append(el('span', 'CF', 'ap-provider-badge p-cloudflare'));
    const bindTitle = el('div', undefined, 'ap-acc-title-block');
    const bLine = el('div', undefined, 'ap-acc-title');
    bLine.append(el('span', 'Cloudflare 备用云浏览器用户绑定'), el('span', `${bindings.length} 条`, 'ap-badge'));
    bindTitle.append(bLine, el('span', 'Solari 降级到 Cloudflare 时为用户分配的专属绑定关系', 'ap-row-desc'));
    bindLeft.append(bindTitle);
    bindSum.append(bindLeft, el('span', '›', 'ap-chevron'));
    bindDet.append(bindSum);

    const bindBody = el('div', undefined, 'ap-acc-body');
    if (!bindings.length) {
        bindBody.append(el('div', '当前没有 Cloudflare 云浏览器绑定记录。', 'ap-empty'));
    } else {
        for (const b of bindings) {
            const row = el('div', undefined, 'ap-key-row');
            const info = el('div', undefined, 'ap-key-info');
            const top = el('div', undefined, 'ap-key-top');
            top.append(
                el('span', undefined, b.active_run ? 'ap-dot is-warn' : 'ap-dot is-ok'),
                el('span', `${b.username} (#${b.user_id})`, 'ap-key-name'),
                el('span', `凭据 #${b.credential_id}`, 'ap-badge'),
                ...(b.active_run ? [el('span', '有活动任务', 'ap-badge is-warn')] : [])
            );
            info.append(top);
            row.append(info, btn('解除绑定', async () => {
                if (!confirm('解除绑定后下次降级 Cloudflare 将重新分配；当日用户额度不会重置。')) return;
                await api('admin', { action: 'reassign', user_id: b.user_id });
                await refreshAdmin(`已解除 ${b.username} 的 Cloudflare 绑定。`, 'info');
            }, 'ap-btn is-sm is-danger'));
            bindBody.append(row);
        }
    }
    bindDet.append(bindBody);
    frag.append(bindDet);

    return frag;
}

function renderAdminView(data) {
    adminCache = data;
    main.replaceChildren();
    const groups = getGroupedCredentials(data);
    main.append(renderToolbar(data, groups));
    if (uiState.tab === 'general') {
        main.append(renderGeneralTab(data, groups));
    } else if (uiState.tab === 'memory') {
        main.append(renderMemoryTab(data));
    } else {
        main.append(renderKeysTab(data, groups));
    }
}

async function refreshAdmin(toastMsg = '', toastKind = 'info', toastAction = null) {
    const view = clearView(true);
    const data = await api('admin');
    if (view !== viewVersion) return;
    if (toastMsg) setNotice(toastMsg, toastKind, toastAction);
    renderAdminView(data);
}

async function showAdmin() {
    const view = clearView(false);
    const data = await api('admin');
    if (view !== viewVersion) return;
    renderAdminView(data);
}

async function showMemory(userId = null) {
    const view = clearView(false);
    target = userId;
    const j = await api('memory', null, userId ? { user_id: userId } : {});
    if (view !== viewVersion) return;
    memory = j.memory;

    const head = el('div', undefined, 'ap-subhead');
    const left = el('div', undefined, 'ap-subhead-left');
    left.append(
        btn('‹ 工具与记忆', () => { uiState.tab = 'memory'; location.hash = 'internal-tools'; }, 'ap-btn'),
        el('h2', userId ? `用户记忆 #${userId}` : '我的记忆')
    );
    const right = el('div', undefined, 'ap-toolbar-right');
    right.append(
        btn('+ 新增记忆', () => openEditor(null), 'ap-btn is-primary'),
        btn('刷新', () => showMemory(target), 'ap-btn')
    );
    head.append(left, right);
    main.append(head);

    // Settings group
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
        }, 'ap-btn is-sm is-danger')
    );
    l1.append(f1);
    g1.append(l1);
    main.append(g1);

    // Cookie storage group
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
        row.append(rm);
        if (meta.has_cookies) {
            row.append(btn('清空 Cookie', async () => {
                if (confirm('清空该用户已保存的云浏览器 Cookie？')) await editMemory('clear_cookies', {});
            }, 'ap-btn is-sm is-danger'));
        }
        lCk.append(row);
    } else {
        lCk.append(el('div', '暂无已保存的云浏览器 Cookie。', 'ap-empty'));
    }
    gCk.append(hCk, lCk);
    main.append(gCk);

    // Entries group
    const g2 = el('div', undefined, 'ap-group');
    const h2 = el('div', undefined, 'ap-group-header');
    h2.append(el('h3', `记忆条目（${memory.entries.length}/20）`, 'ap-group-title'));
    const l2 = el('div', undefined, 'ap-list');
    if (!memory.entries.length) {
        l2.append(el('div', '暂无记忆条目，可点击右上角「+ 新增记忆」。', 'ap-empty'));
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
                btn('编辑', () => openEditor(entry), 'ap-btn is-sm'),
                btn('删除', () => editMemory('delete', { id: entry.id }), 'ap-btn is-sm is-danger')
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
                row.append(info, btn('打开任务 ›', () => { location.hash = 'browser/' + job.id; }, 'ap-btn is-sm is-tinted'));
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
