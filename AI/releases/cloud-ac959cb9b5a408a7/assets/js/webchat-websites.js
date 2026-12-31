(() => {
    'use strict';
    const api = '/api/webchat-websites.php';
    let styled = false;
    const activeApp = () => typeof app !== 'undefined' ? app : null;

    const ICONS = {
        website: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M8 6.5h.01M11 6.5h.01"/></svg>',
        ebook: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5V22M8 7h8M8 11h6"/></svg>',
        game: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6.5" width="19" height="11" rx="5"/><path d="M8 10v4M6 12h4M15.5 11h.01M17.5 13h.01"/></svg>',
        eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
        share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.3 10.9l7.4-4.7M8.3 13.1l7.4 4.7"/></svg>',
        edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
        server: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg>',
        download: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 19h16"/></svg>',
        link: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93"/><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07L13 19.07"/></svg>',
        copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
        check: '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>',
        external: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4L10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
        trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M9 7V4h6v3"/></svg>',
    };

    function style() {
        if (styled) return;
        styled = true;
        const asset = window.WAWA_WEBSITES_ASSETS?.style;
        const local = asset?.local || '/assets/css/webchat-websites.css?v=2';
        const l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = asset?.url || local;
        l.onerror = () => {
            l.onerror = null;
            if (l.getAttribute('href') !== local) l.href = local;
            else { styled = false; l.remove(); }
        };
        document.head.append(l);
    }

    async function request(body, query = '') {
        const url = body ? api : (api + (query || '?op=list'));
        const r = await fetch(url, {
            method: body ? 'POST' : 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: body ? { 'Content-Type': 'application/json' } : {},
            body: body ? JSON.stringify(body) : undefined,
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.success) throw Error(j.error || '作品操作失败');
        return j;
    }

    function notify(appInstance, message, type = 'success') {
        const target = appInstance || activeApp();
        if (target?.showNotification) target.showNotification(message, type);
        else if (type === 'error') window.alert(message);
    }

    function makeButton(label, cls, iconKey, fn) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'wawa-site-button' + (cls ? ' ' + cls : '');
        if (iconKey && ICONS[iconKey]) {
            const ic = document.createElement('span');
            ic.innerHTML = ICONS[iconKey];
            ic.style.display = 'inline-flex';
            b.append(ic);
        }
        const sp = document.createElement('span');
        sp.textContent = label;
        b.append(sp);
        b.onclick = async () => {
            b.disabled = true;
            try { await fn(b, sp); }
            catch (e) { notify(null, e.message, 'error'); }
            finally { b.disabled = false; }
        };
        return b;
    }

    async function copyText(text, inputEl) {
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch {}
        }
        if (inputEl) {
            inputEl.focus();
            inputEl.select();
            inputEl.setSelectionRange(0, text.length);
            try {
                if (document.execCommand('copy')) return true;
            } catch {}
        }
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.append(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch {}
        ta.remove();
        return ok;
    }

    function modal(title, opts = {}) {
        style();
        const d = document.createElement('dialog');
        d.className = 'wawa-works-dialog' + (opts.compact ? ' is-compact' : '');
        const h = document.createElement('header');
        const t = document.createElement('strong');
        t.textContent = title;
        const tools = document.createElement('div');
        tools.className = 'wawa-dialog-tools';
        if (Array.isArray(opts.tools)) tools.append(...opts.tools);
        tools.append(makeButton('关闭', 'is-ghost', '', () => d.close()));
        h.append(t, tools);
        const body = document.createElement('div');
        body.className = 'wawa-works-body' + (opts.bodyClass ? ' ' + opts.bodyClass : '');
        d.append(h, body);
        document.body.append(d);
        d.addEventListener('close', () => d.remove());
        d.addEventListener('click', e => { if (e.target === d) d.close(); });
        if (d.showModal) d.showModal();
        else d.setAttribute('open', '');
        return { d, body, tools };
    }

    function sendToBuilder(work) {
        if (!window.YunyiCloud) { notify(activeApp(), '编辑工具正在加载，请稍后重试'); return; }
        window.YunyiCloud.website(work);
    }
    function preview(work) {
        const previewUrl = '/website.php?id=' + work.id + '&preview=1&revision=' + work.revision + '&embed=1';
        const openUrl = '/website.php?id=' + work.id + '&preview=1&revision=' + work.revision;

        const switcher = document.createElement('div');
        switcher.className = 'wawa-viewport-switch';
        const deskBtn = document.createElement('button');
        deskBtn.type = 'button';
        deskBtn.className = 'is-active';
        deskBtn.textContent = '电脑端';
        const mobBtn = document.createElement('button');
        mobBtn.type = 'button';
        mobBtn.textContent = '手机端';
        switcher.append(deskBtn, mobBtn);

        const openLink = document.createElement('a');
        openLink.className = 'wawa-site-button is-ghost';
        openLink.href = openUrl;
        openLink.target = '_blank';
        openLink.rel = 'noopener noreferrer';
        openLink.textContent = '新窗口打开';

        const dlLink = document.createElement('a');
        dlLink.className = 'wawa-site-button is-ghost';
        dlLink.href = '/api/webchat-websites.php?op=download&id=' + work.id + '&revision=' + work.revision;
        dlLink.download = 'website.html';
        dlLink.textContent = '下载 HTML';

        const { body } = modal(work.title, {
            bodyClass: 'is-preview-stage',
            tools: [switcher, openLink, dlLink, makeButton('在建站器编辑', 'is-ghost', 'edit', () => sendToBuilder(work))],
        });

        const f = document.createElement('iframe');
        f.title = work.title;
        f.className = 'wawa-works-preview';
        f.allow = 'fullscreen';
        f.allowFullscreen = true;
        f.src = previewUrl;
        body.append(f);

        deskBtn.onclick = () => {
            deskBtn.classList.add('is-active');
            mobBtn.classList.remove('is-active');
            body.classList.remove('is-mobile-sim');
        };
        mobBtn.onclick = () => {
            mobBtn.classList.add('is-active');
            deskBtn.classList.remove('is-active');
            body.classList.add('is-mobile-sim');
        };
    }

    function formatBytes(b) {
        const n = Number(b) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
        return (n / 1048576).toFixed(2) + ' MB';
    }

    async function openBackendModal(work, appInstance) {
        const { body } = modal('站点后端与密码设置 · ' + work.title, { compact: true });
        body.textContent = '正在读取站点微后端状态…';
        try {
            const j = await request(null, '?op=backend_info&id=' + encodeURIComponent(work.id));
            const render = (bk) => {
                body.replaceChildren();
                const panel = document.createElement('div');
                panel.className = 'wawa-bk-panel';

                const stats = document.createElement('div');
                stats.className = 'wawa-bk-stats';
                stats.innerHTML =
                    '<div class="wawa-bk-stat"><span>数据记录</span><strong>' + (bk.records_count || 0) + ' / ' + (bk.limits?.max_records || 500) + '</strong></div>' +
                    '<div class="wawa-bk-stat"><span>数据容量</span><strong>' + formatBytes(bk.storage_bytes) + '</strong></div>' +
                    '<div class="wawa-bk-stat"><span>OSS 上传</span><strong>' + (bk.uploads_count || 0) + ' / ' + (bk.limits?.max_uploads || 50) + '</strong></div>';
                panel.append(stats);

                // 微后端开关
                const toggleCard = document.createElement('div');
                toggleCard.className = 'wawa-bk-card';
                const toggleLabel = document.createElement('label');
                toggleLabel.className = 'wawa-bk-toggle';
                const toggleText = document.createElement('span');
                toggleText.textContent = bk.global_backend_enabled ? '启用此网站的 PHP 隔离微后端' : '全局微后端已由管理员暂停';
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = Boolean(bk.backend_enabled);
                chk.disabled = !bk.global_backend_enabled;
                chk.onchange = async () => {
                    chk.disabled = true;
                    try {
                        const r = await request({ op: 'toggle_backend', id: work.id, enabled: chk.checked });
                        notify(appInstance, chk.checked ? '已开启站点微后端' : '已关闭站点微后端');
                        render(r.backend);
                    } catch (e) {
                        notify(appInstance, e.message, 'error');
                        chk.checked = !chk.checked;
                    } finally {
                        chk.disabled = !bk.global_backend_enabled;
                    }
                };
                toggleLabel.append(toggleText, chk);
                const toggleHint = document.createElement('p');
                toggleHint.textContent = '所有数据读写与 OSS 上传均经 PHP 按站点严格隔离，关闭后仅展示静态前端。';
                toggleCard.append(toggleLabel, toggleHint);
                panel.append(toggleCard);

                // 独立管理后台密码设置
                const pwdCard = document.createElement('div');
                pwdCard.className = 'wawa-bk-card';
                const pwdTitle = document.createElement('h4');
                pwdTitle.textContent = bk.has_admin_password ? '重置站点管理后台密码（已设置）' : '设置站点管理后台密码（未初始化）';
                const pwdHint = document.createElement('p');
                pwdHint.textContent = '仅用于此网站内部的「管理后台」登录，与您的娃娃AI账号完全隔离。';
                const row = document.createElement('div');
                row.className = 'wawa-bk-row';
                const userIn = document.createElement('input');
                userIn.type = 'text';
                userIn.className = 'wawa-bk-input';
                userIn.placeholder = '管理员账号（默认 admin）';
                userIn.value = bk.admin_username || 'admin';
                const pwdIn = document.createElement('input');
                pwdIn.type = 'password';
                pwdIn.className = 'wawa-bk-input';
                pwdIn.placeholder = '输入 6–128 位新密码';
                pwdIn.autocomplete = 'new-password';
                const saveBtn = makeButton('保存密码', 'is-primary', '', async () => {
                    const pwd = pwdIn.value;
                    if (!pwd || pwd.length < 6) throw Error('密码长度至少 6 位');
                    const r = await request({ op: 'set_admin_password', id: work.id, username: userIn.value.trim() || 'admin', password: pwd });
                    notify(appInstance, '站点管理后台密码已保存');
                    render(r.backend);
                });
                row.append(userIn, pwdIn, saveBtn);
                pwdCard.append(pwdTitle, pwdHint, row);
                panel.append(pwdCard);

                // 清理数据
                if ((bk.records_count || 0) + (bk.kv_count || 0) + (bk.uploads_count || 0) > 0) {
                    const clearCard = document.createElement('div');
                    clearCard.className = 'wawa-bk-card';
                    const ch = document.createElement('h4');
                    ch.textContent = '清理站点数据与 OSS 文件';
                    const cp = document.createElement('p');
                    cp.textContent = '清空后不可恢复，同时会删除该网站已上传的 OSS 文件。';
                    const brow = document.createElement('div');
                    brow.className = 'wawa-bk-row';
                    brow.append(
                        makeButton('清空全部数据和文件', 'is-ghost is-danger', 'trash', async () => {
                            if (!confirm('确认清空此网站的全部记录、KV 配置和 OSS 上传文件？')) return;
                            const r = await request({ op: 'purge_data', id: work.id, scope: 'all' });
                            notify(appInstance, '站点数据已清空');
                            render(r.backend);
                        })
                    );
                    clearCard.append(ch, cp, brow);
                    panel.append(clearCard);
                }

                body.append(panel);
            };
            render(j.backend);
        } catch (e) {
            body.textContent = e.message;
        }
    }

    function card(work, appInstance) {
        const kind = ['website', 'ebook', 'game'].includes(work.kind) ? work.kind : 'website';
        const c = document.createElement('section');
        c.className = 'wawa-work-card';
        c.dataset.kind = kind;
        let current = { ...work };

        // 顶部头部区域
        const head = document.createElement('div');
        head.className = 'wawa-work-head';
        const badge = document.createElement('div');
        badge.className = 'wawa-work-badge';
        badge.innerHTML = ICONS[kind] || ICONS.website;
        const headMain = document.createElement('div');
        headMain.className = 'wawa-work-head-main';
        const badges = document.createElement('div');
        badges.className = 'wawa-work-badges';
        const kindTag = document.createElement('span');
        kindTag.className = 'wawa-work-kind';
        kindTag.textContent = ({ website: '网页应用', ebook: '电子书', game: '互动游戏' })[kind] || '网页';
        const statusPill = document.createElement('span');
        statusPill.className = 'wawa-work-pill';
        const viewsPill = document.createElement('span');
        viewsPill.className = 'wawa-work-pill is-views';
        viewsPill.hidden = true;
        badges.append(kindTag, statusPill, viewsPill);

        const title = document.createElement('h3');
        title.textContent = work.title;
        const meta = document.createElement('p');
        meta.className = 'wawa-work-meta';
        headMain.append(badges, title, meta);
        head.append(badge, headMain);

        // 审核提示框
        const noticeBox = document.createElement('div');
        noticeBox.className = 'wawa-work-notice';
        noticeBox.hidden = true;

        // 精致的分享链接复制栏（已公开且审核通过时显示）
        const shareBox = document.createElement('div');
        shareBox.className = 'wawa-share-box';
        shareBox.hidden = true;
        const shareIcon = document.createElement('span');
        shareIcon.className = 'wawa-share-icon';
        shareIcon.innerHTML = ICONS.link;
        const shareInput = document.createElement('input');
        shareInput.type = 'text';
        shareInput.readOnly = true;
        shareInput.className = 'wawa-share-input';
        shareInput.setAttribute('aria-label', '公开分享链接');
        shareInput.addEventListener('click', () => shareInput.select());

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'wawa-share-btn';
        const copyIconSpan = document.createElement('span');
        copyIconSpan.style.display = 'inline-flex';
        copyIconSpan.innerHTML = ICONS.copy;
        const copyTextSpan = document.createElement('span');
        copyTextSpan.textContent = '复制链接';
        copyBtn.append(copyIconSpan, copyTextSpan);

        let copyResetTimer = null;
        const triggerCopy = async (url) => {
            const ok = await copyText(url, shareInput);
            if (ok) {
                copyBtn.classList.add('is-copied');
                copyIconSpan.innerHTML = ICONS.check;
                copyTextSpan.textContent = '已复制';
                notify(appInstance, '分享链接已复制到剪贴板');
                clearTimeout(copyResetTimer);
                copyResetTimer = setTimeout(() => {
                    copyBtn.classList.remove('is-copied');
                    copyIconSpan.innerHTML = ICONS.copy;
                    copyTextSpan.textContent = '复制链接';
                }, 2000);
            } else {
                shareInput.focus();
                shareInput.select();
                notify(appInstance, '已选中链接，请按 Ctrl+C / 长按复制', 'warning');
            }
        };
        copyBtn.onclick = () => { if (current.share_url) triggerCopy(current.share_url); };

        const openBtn = document.createElement('a');
        openBtn.className = 'wawa-share-btn is-open';
        openBtn.target = '_blank';
        openBtn.rel = 'noopener noreferrer';
        openBtn.innerHTML = '<span style="display:inline-flex">' + ICONS.external + '</span><span>打开</span>';

        shareBox.append(shareIcon, shareInput, copyBtn, openBtn);

        // 主操作行
        const actions = document.createElement('div');
        actions.className = 'wawa-work-actions';
        const previewBtn = makeButton('预览', 'is-primary', 'eye', () => preview(current));
        const shareBtn = makeButton('公开分享', 'is-accent', 'share', async () => {
            const j = await request({ op: 'publish', id: current.id, revision: current.revision });
            current = { ...current, ...j.website };
            refresh();
            if (current.share_url) {
                await triggerCopy(current.share_url);
            } else if (current.moderation_status === 'pending') {
                notify(appInstance, '已提交管理员审核，通过后公开链接立即生效');
            }
        });
        const editBtn = makeButton('继续修改', '', 'edit', () => {
            const input = document.getElementById('messageInput');
            if (!input) return;
            input.value = '请读取作品「' + current.title + '」（作品ID：' + current.id + '），在原作品上继续修改：';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.focus();
            c.closest('dialog')?.close();
        });
        const backendBtn = makeButton('后端与密码', '', 'server', () => openBackendModal(current, appInstance));
        actions.append(previewBtn, shareBtn, editBtn, backendBtn);

        // 次级工具行
        const subActions = document.createElement('div');
        subActions.className = 'wawa-work-subactions';
        const download = document.createElement('a');
        download.className = 'wawa-site-button is-ghost';
        download.innerHTML = '<span style="display:inline-flex">' + ICONS.download + '</span><span>下载 HTML</span>';
        download.href = '/api/webchat-websites.php?op=download&id=' + work.id + '&revision=' + work.revision;
        download.download = 'website.html';

        const unpublishBtn = makeButton('取消公开', 'is-ghost', '', async () => {
            current = { ...current, ...(await request({ op: 'unpublish', id: current.id })).website };
            refresh();
            notify(appInstance, '已取消公开分享');
        });
        const deleteBtn = makeButton('删除', 'is-ghost is-danger', 'trash', async () => {
            if (!confirm('删除此作品并同步清理关联的后台数据与 OSS 文件？')) return;
            await request({ op: 'delete', id: current.id });
            const del = document.createElement('div');
            del.className = 'wawa-work-deleted';
            del.textContent = '作品「' + current.title + '」已删除';
            c.replaceChildren(del);
        });
        subActions.append(makeButton('在建站器编辑', 'is-ghost', 'edit', () => sendToBuilder(current)), download, unpublishBtn, deleteBtn);

        function refresh() {
            const mod = current.moderation_status || 'approved';
            const isPublished = current.published_revision !== null && current.published_revision !== undefined;
            const latestPublished = isPublished && Number(current.published_revision) === Number(current.revision);
            const shareBtnLabel = shareBtn.querySelector('span:last-child');

            statusPill.className = 'wawa-work-pill';
            noticeBox.hidden = true;
            noticeBox.className = 'wawa-work-notice';

            if (mod === 'suspended' || mod === 'rejected') {
                statusPill.classList.add('is-blocked');
                statusPill.textContent = mod === 'suspended' ? '已下架' : '审核未通过';
                noticeBox.hidden = false;
                noticeBox.classList.add('is-danger');
                noticeBox.textContent = (mod === 'suspended' ? '该作品已被管理员暂停公开展示' : '公开审核未通过，修改后可重新提交') +
                    (current.moderation_note ? '：' + current.moderation_note : '');
            } else if (isPublished && mod === 'pending') {
                statusPill.classList.add('is-pending');
                statusPill.textContent = '审核中 · v' + current.published_revision;
                noticeBox.hidden = false;
                noticeBox.textContent = '已提交公开分享审核，管理员审核通过后公开访问链接将立即生效。';
            } else if (isPublished) {
                statusPill.classList.add('is-public');
                statusPill.textContent = latestPublished
                    ? ('已公开 · v' + current.revision)
                    : ('草稿 v' + current.revision + ' · 公开 v' + current.published_revision);
            } else {
                statusPill.classList.add('is-draft');
                statusPill.textContent = '草稿 · v' + current.revision;
            }

            const totalViews = Number(current.total_views || 0);
            const views7d = Number(current.views_7d || 0);
            if (totalViews > 0 || views7d > 0) {
                viewsPill.hidden = false;
                viewsPill.textContent = views7d > 0
                    ? ('近7天 ' + views7d + ' · 累计 ' + totalViews + ' 访问')
                    : ('累计 ' + totalViews + ' 访问');
            } else {
                viewsPill.hidden = true;
            }

            const metaParts = ['ID ' + String(current.id || '').slice(0, 8)];
            if (current.records_count > 0) metaParts.push(current.records_count + ' 条数据');
            if (current.uploads_count > 0) metaParts.push(current.uploads_count + ' 个 OSS 文件');
            if (current.updated_at) metaParts.push('更新于 ' + String(current.updated_at).replace('T', ' ').slice(0, 16));
            meta.textContent = metaParts.join(' · ');

            if (current.share_url && isPublished && mod === 'approved') {
                shareBox.hidden = false;
                shareInput.value = current.share_url;
                openBtn.href = current.share_url;
            } else {
                shareBox.hidden = true;
            }

            if (shareBtnLabel) {
                if (isPublished && !latestPublished) shareBtnLabel.textContent = '更新公开版';
                else if (isPublished && mod === 'approved') shareBtnLabel.textContent = '重新复制分享';
                else if (isPublished && mod === 'pending') shareBtnLabel.textContent = '重新提交审核';
                else shareBtnLabel.textContent = current.require_review ? '提交公开审核' : '公开分享';
            }
            unpublishBtn.hidden = !isPublished;
        }

        c.append(head, noticeBox, shareBox, actions, subActions);
        refresh();
        return c;
    }

    window.WawaWebsites = {
        mountChat(message, appInstance) {
            const w = message?.website || (message?.attachments || []).find(a => a?.type === 'website');
            if (message?.role === 'user' || !w || !/^[a-f0-9]{32}$/.test(w.id || '')) return false;
            style();
            const root = document.getElementById('chatMessages');
            if (!root) return false;
            root.querySelector('.welcome-message')?.remove();
            const row = document.createElement('div');
            row.className = 'message ai';
            row.dataset.websiteId = w.id;
            row.innerHTML =
                '<div class="message-avatar avatar-ai">' +
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg></div>';
            const bubble = document.createElement('div');
            bubble.className = 'message-bubble bubble-ai';
            bubble.append(card(w, appInstance));
            row.append(bubble);
            root.append(row);
            return true;
        },
    };

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('websiteWorks')?.addEventListener('click', async () => {
            const { body } = modal('我的网页作品');
            body.textContent = '正在加载作品列表…';
            try {
                const j = await request();
                body.replaceChildren();
                if (!j.works.length) {
                    body.textContent = '还没有作品。在对话中告诉 AI：帮我创建一个网站、带管理后台的应用、电子书或互动小游戏。';
                    return;
                }
                for (const w of j.works) body.append(card(w, activeApp()));
            } catch (e) {
                body.textContent = e.message;
            }
        });
    });
})();
