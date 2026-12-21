/**
 * WaWa AI 聊天应用前端逻辑
 */

class WAWAAIApp {
    constructor() {
        this.currentUser = null;
        this.modelPolicy = null;
        this.currentSession = null;
        this.attachments = [];
        this.isLoading = false;
        this.searchAutoEnabled = false;  // 标记搜索是否由路由自动启用（true=自动，false=手动）

        // 批量选择模式状态
        this.batchSelectMode = false;
        this.selectedSessions = new Set();
        this.longPressTimer = null;

        // 会话列表分页状态
        this.sessionsOffset = 0;
        this.sessionsLimit = 20;
        this.sessionsHasMore = true;
        this.sessionsLoading = false;
        this.allSessions = [];

        // 聊天记录分页状态
        this.messagesOffset = 0;
        this.messagesLimit = 10;
        this.messagesHasMore = true;
        this.messagesLoading = false;
        this.allMessages = [];

        // 侧边栏（桌面端）行为状态
        this.sidebarPinned = false;

        // 用户设置 - 社交绑定状态
        this.socialBindings = null;
        this.socialBindPollingTimer = null;
        this.socialBindPollingDeadline = 0;
        this.googleBindClientId = '';

        // 消息引用状态
        this.currentQuotedMessage = null;
        this.messageContextMenuEl = null;
        this._messageContextPayload = null;
        this.messageLongPressTimer = null;
        this.messageLongPressStartPoint = null;

        // 初始化访问控制
        this.accessControl = new AccessControl();
        this._loginEpoch = 0;

        this.init();
    }

    async init() {
        // 检查是否在管理页面
        if (window.IS_ADMIN_PAGE) {
            // 管理页面只初始化必要的功能
            this.initNotification(); // 初始化通知系统
            return;
        }

        // 首先检查访问权限
        await this.accessControl.checkAccess();

        this.bindEvents();
        this.checkAuth();
        this.autoResizeTextarea();
        this.initMobileFeatures();
        this.initPasteAndDrop(); // 初始化粘贴和拖拽功能
        this.initNotification(); // 初始化通知系统
        this.initLoginStatusCheck(); // 初始化登录状态定期检查
        this.initSearchButton(); // 初始化搜索按钮状态
        this.initImagePreview(); // 初始化图片放大预览功能
        this.initScrollPagination(); // 初始化滚动分页
        this.initSidebarBehavior(); // 初始化桌面端侧边栏自动收起/展开/固定
        this.ensureQuotePreviewContainer(); // 初始化引用预览容器
        this.initMessageContextMenu(); // 初始化消息右键菜单（复制/引用）

        // 紧急关闭侧边栏的快捷键（临时解决方案）
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const sidebar = document.querySelector('.sidebar');
                if (sidebar && sidebar.classList.contains('mobile-open')) {
                    this.forceCloseSidebar();
                }
            }
        });

        // 清理任何存在的紧急按钮
        const existingBtn = document.getElementById('emergencyCloseBtn');
        if (existingBtn) {
            existingBtn.remove();
        }
    }

    // 初始化通知系统
    initNotification() {
        const notificationClose = document.getElementById('notificationClose');
        if (notificationClose) {
            notificationClose.addEventListener('click', () => this.hideNotification());
        }
    }

    // 初始化登录状态定期检查
    initLoginStatusCheck() {
        window.addEventListener('wawa-login-required', () => this.handleLoginExpired());
        // 每5分钟检查一次登录状态
        setInterval(async () => {
            // 只有在用户已登录且不在登录页面时才检查
            // 如果是公开域名的匿名用户，不进行检查
            const loginPage = document.getElementById('loginPage');
            const isLoginPageActive = !!(loginPage && loginPage.classList.contains('active'));

            if (this.currentUser && !isLoginPageActive && !this.loginUnlockPending) {
                const checkEpoch = this._loginEpoch || 0;
                try {
                    const response = await this.apiCall('/auth/user', { _loginEpoch: checkEpoch });
                    if (checkEpoch !== (this._loginEpoch || 0)) return;
                    if (!response.success) {
                        // 登录已过期
                        this.handleLoginExpired();
                    }
                } catch (error) {
                    // 如果请求失败，可能是网络问题，不处理登录过期
                }
            }
        }, 5 * 60 * 1000); // 5分钟
    }

    // 切换移动端侧边栏
    toggleMobileSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const overlay = document.getElementById('sidebarOverlay');

        if (!sidebar) return;

        // 创建遮罩层（如果不存在）
        if (!overlay) {
            const newOverlay = document.createElement('div');
            newOverlay.id = 'sidebarOverlay';
            newOverlay.className = 'sidebar-overlay';
            newOverlay.addEventListener('click', () => this.closeMobileSidebar());
            document.body.appendChild(newOverlay);
        }

        // 切换侧边栏状态
        if (sidebar.classList.contains('mobile-open')) {
            this.closeMobileSidebar();
        } else {
            sidebar.classList.add('mobile-open');
            document.getElementById('sidebarOverlay').classList.add('active');
            document.body.style.overflow = 'hidden'; // 防止背景滚动
        }
    }

    // 关闭移动端侧边栏
    closeMobileSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const overlay = document.getElementById('sidebarOverlay');

        if (sidebar) {
            sidebar.classList.remove('mobile-open');
        }
        if (overlay) {
            overlay.classList.remove('active');
        }
        document.body.style.overflow = ''; // 恢复滚动
    }

    // 绑定事件
    bindEvents() {
        // 登录相关 - 仅当登录表单存在时绑定（login.php 页面）
        const loginForm = document.getElementById('loginForm');
        const registerForm = document.getElementById('registerForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => this.handleRegister(e));
        }
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchAuthTab(e));
        });

        // 聊天相关
        document.getElementById('newChatBtn').addEventListener('click', () => this.createNewSession());
        document.getElementById('sendBtn').addEventListener('click', () => this.sendMessage());
        const stopBtn = document.getElementById('stopBtn');
        if (stopBtn) {
            stopBtn.addEventListener('click', () => this.stopActiveGeneration());
        }
        this.bindComposerEvents();

        // 移动端输入法自适应
        this.initMobileInputAdaptation();

        // 登录页面输入法自适应
        this.initLoginInputAdaptation();

        // 编辑标题按钮
        document.getElementById('editTitleBtn').addEventListener('click', () => this.editSessionTitle());

        // 文件上传
        this.applyUploadPolicyUi();
        document.getElementById('attachBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });
        document.getElementById('fileInput').addEventListener('change', (e) => this.handleFileUpload(e));

        // 联网搜索功能切换
        document.getElementById('searchToggle').addEventListener('change', (e) => {
            this.handleSearchToggle(e);
        });

        // 模型选择器 - 检查匿名用户权限
        const modelSelectControl = document.getElementById('modelSelect');
        if (modelSelectControl) {
            modelSelectControl.addEventListener('change', (e) => {
                this.handleModelChange(e);
            });
        }

        // 管理员按钮 - 跳转到独立的管理页面
        const settingsBtn = document.getElementById('settingsBtn');
        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => {
                this.openSettingsPanel();
            });
        }

        // 会话管理模态框事件
        const closeSessionModal = document.getElementById('closeSessionModal');
        const closeSessionModalBtn = document.getElementById('closeSessionModalBtn');
        if (closeSessionModal) {
            closeSessionModal.addEventListener('click', () => {
                document.getElementById('sessionDetailModal').style.display = 'none';
            });
        }
        if (closeSessionModalBtn) {
            closeSessionModalBtn.addEventListener('click', () => {
                document.getElementById('sessionDetailModal').style.display = 'none';
            });
        }

        // 会话管理分页事件


        // 其他 - 带空值检查
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.searchSessions(e.target.value));
        }

        // 模型选择器变化事件 - 更新显示
        const modelSelect = document.getElementById('modelSelect');
        if (modelSelect) {
            modelSelect.addEventListener('change', (e) => this.updateModelDisplay(e));
        }

        // 语音通话按钮 - 由 live-call-ui.js 处理
        // const voiceCallBtn = document.getElementById('voiceCallBtn');

        // 视频通话按钮 - 由 live-call-ui.js 处理
        // const videoCallBtn = document.getElementById('videoCallBtn');

        // 更多选项按钮 - 移动端显示侧边栏
        const moreOptionsBtn = document.getElementById('moreOptionsBtn');
        if (moreOptionsBtn) {
            moreOptionsBtn.addEventListener('click', () => this.toggleMobileSidebar());
        }

        // 移动端关闭按钮（如果存在）
        const mobileCloseBtn = document.getElementById('mobileCloseBtn');
        if (mobileCloseBtn) {
            mobileCloseBtn.addEventListener('click', () => this.forceCloseSidebar());
        }

        // 模态框
        const modalCloseBtn = document.getElementById('modalCloseBtn')
            || document.querySelector('#modal .close, #modal .modal-close');
        if (modalCloseBtn) {
            modalCloseBtn.addEventListener('click', () => this.closeModal());
        }
        const notificationCloseBtn = document.getElementById('notificationClose');
        if (notificationCloseBtn) {
            notificationCloseBtn.addEventListener('click', () => this.hideNotification());
        }

        // 点击模态框外部关闭
        window.addEventListener('click', (e) => {
            const modal = document.getElementById('modal');
            if (e.target === modal) {
                this.closeModal();
            }
        });
    }

    // 初始化移动端功能
    initMobileFeatures() {
        // 检测移动设备
        this.isMobile = window.innerWidth <= 768;

        // 设置输入框 placeholder（根据设备类型）
        const messageInput = document.getElementById('messageInput');
        if (messageInput) {
            messageInput.placeholder = this.isMobile ? '输入您的消息...' : '输入您的消息... (支持 Ctrl+V 粘贴图片)';
        }

        // 监听窗口大小变化
        window.addEventListener('resize', () => {
            const wasMobile = this.isMobile;
            this.isMobile = window.innerWidth <= 768;

            if (wasMobile !== this.isMobile) {
                this.handleMobileToggle();
                // 更新 placeholder
                const messageInput = document.getElementById('messageInput');
                if (messageInput && !messageInput.disabled) {
                    messageInput.placeholder = this.isMobile ? '输入您的消息...' : '输入您的消息... (支持 Ctrl+V 粘贴图片)';
                }
            }
        });

        // 触摸事件优化
        this.setupTouchOptimizations();

        // 初始化移动端 + 按钮
        this.initInputActionsToggle();

        // 初始化自定义下拉选单
        this.initCustomDropdown();

        // 初始化动态粒子背景
        this.initParticles();

        // 延迟加载 KaTeX 和 heic2any
        this.lazyLoadLibraries();
    }

    // 初始化移动端 + 按钮切换操作按钮显示
    initInputActionsToggle() {
        const inputActionsToggle = document.getElementById('inputActionsToggle');
        const inputActions = document.getElementById('inputActions');

        if (!inputActionsToggle || !inputActions) return;

        inputActionsToggle.addEventListener('click', () => {
            inputActionsToggle.classList.toggle('active');
            inputActions.classList.toggle('mobile-open');
        });

        // 点击其他地方关闭
        document.addEventListener('click', (e) => {
            if (window.innerWidth > 768) return;
            if (!inputActionsToggle.contains(e.target) && !inputActions.contains(e.target)) {
                inputActionsToggle.classList.remove('active');
                inputActions.classList.remove('mobile-open');
            }
        });
    }

    // 初始化自定义下拉选单
    initCustomDropdown() {
        const dropdownSelected = document.getElementById('dropdownSelected');
        const dropdownOptions = document.getElementById('dropdownOptions');
        const modelSelect = document.getElementById('modelSelect');
        const currentModelDisplay = document.getElementById('currentModelDisplay');

        if (!dropdownSelected || !dropdownOptions) return;

        // 点击打开/关闭下拉
        dropdownSelected.addEventListener('click', (e) => {
            e.stopPropagation();
            dropdownSelected.classList.toggle('open');
            dropdownOptions.classList.toggle('open');
        });

        // 选择选项（使用事件委托，支持动态模型列表）
        dropdownOptions.addEventListener('click', (e) => {
            const option = e.target.closest('.dropdown-option');
            if (!option || !dropdownOptions.contains(option)) {
                return;
            }

            e.stopPropagation();
            const value = option.dataset.value;
            const text = option.textContent.split(' (')[0];

            // 更新显示
            dropdownSelected.querySelector('span').textContent = text;
            if (currentModelDisplay) {
                currentModelDisplay.textContent = text;
            }

            // 更新选中状态
            dropdownOptions.querySelectorAll('.dropdown-option').forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');

            // 更新隐藏的 select
            if (modelSelect) {
                modelSelect.value = value;
                // 触发 change 事件让其他代码知道模型已更改
                modelSelect.dispatchEvent(new Event('change'));
            }

            // 关闭下拉
            dropdownSelected.classList.remove('open');
            dropdownOptions.classList.remove('open');
        });

        // 点击外部关闭下拉（但不关闭侧边栏）
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.custom-dropdown')) {
                dropdownSelected.classList.remove('open');
                dropdownOptions.classList.remove('open');
            }
        });
    }

    // 初始化动态粒子背景
    initParticles() {
        const container = document.getElementById('particlesBg');
        if (!container) return;

        const colors = ['#FF6B9D', '#FECA57', '#48DBFB', '#FF9FF3', '#00FF88'];

        for (let i = 0; i < 12; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.left = Math.random() * 100 + '%';
            particle.style.top = Math.random() * 100 + '%';
            particle.style.width = (Math.random() * 16 + 6) + 'px';
            particle.style.height = particle.style.width;
            particle.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            particle.style.animationDelay = Math.random() * 5 + 's';
            particle.style.animationDuration = (Math.random() * 10 + 10) + 's';
            container.appendChild(particle);
        }
    }

    // 延迟加载 KaTeX 和 heic2any
    lazyLoadLibraries() {
        const useChinaCDN = window.IS_CHINA_CDN;

        // KaTeX CSS
        const katexCSS = document.createElement('link');
        katexCSS.rel = 'stylesheet';
        katexCSS.href = useChinaCDN
            ? 'https://cdn.staticfile.net/KaTeX/0.16.8/katex.min.css'
            : 'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css';
        document.head.appendChild(katexCSS);

        // 延迟加载 JS
        setTimeout(() => {
            // KaTeX JS
            const katexJS = document.createElement('script');
            katexJS.src = useChinaCDN
                ? 'https://cdn.staticfile.net/KaTeX/0.16.8/katex.min.js'
                : 'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js';
            katexJS.onload = () => {
                // 加载 auto-render
                const autoRenderJS = document.createElement('script');
                autoRenderJS.src = useChinaCDN
                    ? 'https://cdn.staticfile.net/KaTeX/0.16.8/contrib/auto-render.min.js'
                    : 'https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js';
                document.head.appendChild(autoRenderJS);
            };
            document.head.appendChild(katexJS);

            // heic2any
            const heicJS = document.createElement('script');
            heicJS.src = useChinaCDN
                ? 'https://cdn.staticfile.net/heic2any/0.0.4/heic2any.min.js'
                : 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
            document.head.appendChild(heicJS);
        }, 1000); // 1秒后加载
    }

    // 切换移动端侧边栏
    toggleMobileSidebar() {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            if (sidebar.classList.contains('mobile-open')) {
                sidebar.classList.remove('mobile-open');
            } else {
                sidebar.classList.add('mobile-open');
            }
        }
    }

    // 打开移动端侧边栏
    openMobileSidebar() {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.classList.add('mobile-open');
        }
    }

    // 关闭移动端侧边栏
    closeMobileSidebar() {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.classList.remove('mobile-open');
        }
    }

    // 强制关闭侧边栏方法
    forceCloseSidebar() {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.classList.remove('mobile-open');
            sidebar.className = 'sidebar';
            sidebar.style.transform = '';
            sidebar.style.opacity = '';
            sidebar.style.visibility = '';
        }
    }

    // 初始化桌面端侧边栏行为：
    // 1) 发送消息后自动收起
    // 2) 鼠标移入自动展开，移出自动收起
    // 3) 点击按钮切换“固定侧边栏”状态
    initSidebarBehavior() {
        const sidebar = document.getElementById('sidebar');
        const collapseBtn = document.getElementById('sidebarCollapseBtn');
        if (!sidebar || !collapseBtn) {
            return;
        }

        // 读取固定状态（向下兼容：无值时默认非固定）
        this.sidebarPinned = localStorage.getItem('sidebar_pinned') === '1';

        if (this.isDesktopSidebarMode()) {
            if (this.sidebarPinned) {
                sidebar.classList.remove('collapsed');
            }
            this.updateSidebarCollapseButton();
        }

        if (!collapseBtn.dataset.boundPinned) {
            collapseBtn.dataset.boundPinned = '1';
            collapseBtn.addEventListener('click', (e) => {
                if (!this.isDesktopSidebarMode()) {
                    return;
                }

                e.preventDefault();
                e.stopPropagation();

                this.sidebarPinned = !this.sidebarPinned;
                localStorage.setItem('sidebar_pinned', this.sidebarPinned ? '1' : '0');

                if (this.sidebarPinned) {
                    this.setSidebarCollapsed(false);
                } else {
                    this.setSidebarCollapsed(true);
                }
                this.updateSidebarCollapseButton();
            });
        }

        if (!sidebar.dataset.boundAutoExpand) {
            sidebar.dataset.boundAutoExpand = '1';

            sidebar.addEventListener('mouseenter', () => {
                if (!this.isDesktopSidebarMode() || this.sidebarPinned) {
                    return;
                }
                this.setSidebarCollapsed(false);
            });

            sidebar.addEventListener('mouseleave', () => {
                if (!this.isDesktopSidebarMode() || this.sidebarPinned) {
                    return;
                }
                this.setSidebarCollapsed(true);
            });
        }
    }

    isDesktopSidebarMode() {
        return window.innerWidth > 768;
    }

    setSidebarCollapsed(collapsed) {
        const sidebar = document.getElementById('sidebar');
        if (!sidebar || !this.isDesktopSidebarMode()) {
            return;
        }

        if (collapsed) {
            sidebar.classList.add('collapsed');
        } else {
            sidebar.classList.remove('collapsed');
        }

        this.updateSidebarCollapseButton();
    }

    updateSidebarCollapseButton() {
        const sidebar = document.getElementById('sidebar');
        const collapseBtn = document.getElementById('sidebarCollapseBtn');
        if (!sidebar || !collapseBtn) {
            return;
        }

        const icon = collapseBtn.querySelector('i');
        if (!icon) {
            return;
        }

        icon.classList.remove('fa-chevron-left', 'fa-chevron-right', 'fa-thumbtack');
        collapseBtn.classList.remove('is-pinned');

        if (this.sidebarPinned) {
            icon.classList.add('fa-thumbtack');
            collapseBtn.classList.add('is-pinned');
            collapseBtn.title = '侧边栏已固定（点击取消固定）';
            return;
        }

        if (sidebar.classList.contains('collapsed')) {
            icon.classList.add('fa-chevron-right');
            collapseBtn.title = '移动到侧边栏可自动展开（点击固定）';
        } else {
            icon.classList.add('fa-chevron-left');
            collapseBtn.title = '点击固定侧边栏';
        }
    }

    // 用户发送消息时自动收起侧边栏（仅桌面端，且未固定）
    collapseSidebarOnSend() {
        if (!this.isDesktopSidebarMode() || this.sidebarPinned) {
            return;
        }
        this.setSidebarCollapsed(true);
    }

    // 添加紧急关闭按钮到侧边栏
    addEmergencyCloseButton() {
        // 移除旧的紧急关闭按钮
        const oldEmergencyBtn = document.getElementById('emergencyCloseBtn');
        if (oldEmergencyBtn) {
            oldEmergencyBtn.remove();
        }

        // 创建紧急关闭按钮
        const emergencyBtn = document.createElement('button');
        emergencyBtn.id = 'emergencyCloseBtn';
        emergencyBtn.innerHTML = '✕ 关闭侧边栏';
        emergencyBtn.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            z-index: 9999;
            background: #ff4444;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 5px;
            cursor: pointer;
            font-size: 14px;
            font-weight: bold;
            box-shadow: 0 2px 10px rgba(0,0,0,0.3);
            display: none;
        `;

        emergencyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.forceCloseSidebar();
        });

        document.body.appendChild(emergencyBtn);

        // 当侧边栏打开时显示紧急按钮
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            const observer = new MutationObserver(() => {
                if (sidebar.classList.contains('mobile-open')) {
                    emergencyBtn.style.display = 'block';
                } else {
                    emergencyBtn.style.display = 'none';
                }
            });
            observer.observe(sidebar, { attributes: true });
        }
    }

    // 处理移动端切换
    handleMobileToggle() {
        const sidebar = document.querySelector('.sidebar');
        if (!this.isMobile && sidebar) {
            sidebar.classList.remove('mobile-open');
            if (this.sidebarPinned) {
                sidebar.classList.remove('collapsed');
            }
            this.updateSidebarCollapseButton();
        } else if (sidebar) {
            // 移动端不使用桌面收起态
            sidebar.classList.remove('collapsed');
            this.updateSidebarCollapseButton();
        }
    }

    // 触摸事件优化
    setupTouchOptimizations() {
        // 防止双击缩放
        let lastTouchEnd = 0;
        document.addEventListener('touchend', (e) => {
            const now = (new Date()).getTime();
            if (now - lastTouchEnd <= 300) {
                e.preventDefault();
            }
            lastTouchEnd = now;
        }, false);

        // 侧边栏滑动手势
        if (this.isMobile) {
            let startX = 0;
            let startY = 0;
            let currentX = 0;
            let currentY = 0;

            document.addEventListener('touchstart', (e) => {
                startX = e.touches[0].clientX;
                startY = e.touches[0].clientY;
            });

            document.addEventListener('touchmove', (e) => {
                if (!startX || !startY) return;

                currentX = e.touches[0].clientX;
                currentY = e.touches[0].clientY;

                const diffX = startX - currentX;
                const diffY = startY - currentY;

                // 水平滑动大于垂直滑动时处理
                if (Math.abs(diffX) > Math.abs(diffY)) {
                    const sidebar = document.querySelector('.sidebar');

                    // 从右向左滑动且距离足够时打开侧边栏
                    if (diffX < -50 && startX < 50) {
                        this.openMobileSidebar();
                    }
                    // 从左向右滑动且侧边栏开启时关闭
                    else if (diffX > 50 && sidebar && sidebar.classList.contains('mobile-open')) {
                        this.closeMobileSidebar();
                    }
                }
            });

            document.addEventListener('touchend', () => {
                startX = 0;
                startY = 0;
                currentX = 0;
                currentY = 0;
            });
        }
    }

    // 检查认证状态
    async checkAuth() {
        // check-access 已经提供经过服务器确认的登录身份，无需再重复请求 auth/user。
        if (this.accessControl?.isLoggedIn && this.accessControl.user) {
            this.currentUser = this.accessControl.user;
            this.modelPolicy = this.accessControl.modelPolicy || null;
            await this.handlePendingSocialBindCallback();
            this.showChatPage();
            await this.loadSessions();
            return;
        }
        // 优化：如果accessControl已经确认未登录且是公开域名，直接进入匿名模式，避免401错误
        if (this.accessControl && !this.accessControl.isLoggedIn &&
            this.accessControl.isPublicDomain && !this.accessControl.isApiDomain) {
            this.currentUser = null;
            this.modelPolicy = this.accessControl.modelPolicy || null;
            if (!this.modelPolicy) {
                this.modelPolicy = await this.fetchModelPolicyFallback();
            }
            this.showChatPage();
            await this.loadSessions();
            return;
        }

        try {
            const response = await this.apiCall('/auth/user');
            if (response.success) {
                this.currentUser = response.user;
                this.modelPolicy = response.model_policy || null;
                if (!this.modelPolicy && this.accessControl) {
                    this.modelPolicy = this.accessControl.modelPolicy || null;
                }
                await this.handlePendingSocialBindCallback();
                this.showChatPage();
                this.loadSessions();
            } else {
                // 用户未登录，检查是否是公开域名
                if (this.accessControl && this.accessControl.isPublicDomain && !this.accessControl.isApiDomain) {
                    // 公开域名允许匿名访问，显示聊天页面
                    this.currentUser = null;
                    this.modelPolicy = this.accessControl.modelPolicy || null;
                    if (!this.modelPolicy) {
                        this.modelPolicy = await this.fetchModelPolicyFallback();
                    }
                    this.showChatPage();
                    await this.loadSessions();
                } else {
                    // API域名或非公开域名，需要登录
                    this.showLoginPage();
                }
            }
        } catch (error) {
            // 请求失败，检查是否是公开域名
            if (this.accessControl && this.accessControl.isPublicDomain && !this.accessControl.isApiDomain) {
                // 公开域名允许匿名访问，显示聊天页面
                this.currentUser = null;
                this.modelPolicy = this.accessControl.modelPolicy || null;
                if (!this.modelPolicy) {
                    this.modelPolicy = await this.fetchModelPolicyFallback();
                }
                this.showChatPage();
                await this.loadSessions();
            } else {
                // API域名或非公开域名，需要登录
                this.showLoginPage();
            }
        }
    }

    // 兜底获取模型策略（兼容旧版 access-control.js 未透传 model_policy 的场景）
    async fetchModelPolicyFallback() {
        const endpoints = ['api/auth/check-access', 'api/models'];

        for (const endpoint of endpoints) {
            try {
                const response = await fetch(endpoint, {
                    method: 'GET',
                    headers: {
                        'Cache-Control': 'no-cache, no-store, must-revalidate',
                        'Pragma': 'no-cache',
                        'Expires': '0'
                    },
                    credentials: 'same-origin'
                });

                if (!response.ok) {
                    continue;
                }

                const contentType = response.headers.get('content-type') || '';
                if (!contentType.includes('application/json')) {
                    continue;
                }

                const data = await response.json();
                if (data
                    && data.model_policy
                    && Array.isArray(data.model_policy.allowed_model_ids)
                ) {
                    return data.model_policy;
                }
            } catch (error) {
                // 兜底静默失败，不影响主流程
            }
        }

        return null;
    }

    // API调用
    async apiCall(endpoint, options = {}, attempt = 0) {
        const url = `api${endpoint}`;

        // 根据不同的请求类型设置不同的超时时间
        const isChatMessage = endpoint === '/chat/messages' && options.method === 'POST';
        const isAnonymousChat = isChatMessage && !this.currentUser;
        const isImageGen = ['/generate-image', '/banana'].includes(endpoint);
        // Each model round has its own server-side first-token limit. A complete
        // multi-tool answer must not be cancelled by one browser-wide timer.
        const timeout = isChatMessage ? 0 : (isImageGen ? 180000 : 15000);

        const requestLoginEpoch = Number.isInteger(options._loginEpoch) ? options._loginEpoch : (this._loginEpoch || 0);
        const config = {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0'
                ,...(this.currentUser ? {'X-WebChat-Login-Expected':'1'} : {})
            },
            credentials: 'same-origin', // 确保发送session cookie
            ...options
        };
        delete config._loginEpoch;

        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }

        // 创建超时控制器
        const controller = new AbortController();
        const timeoutId = timeout > 0 ? setTimeout(() => controller.abort(), timeout) : null;
        const callerAbort = () => controller.abort();
        options.signal?.addEventListener('abort', callerAbort, {once:true});
        if(options.signal?.aborted)controller.abort();
        config.signal = controller.signal;

        try {
            const response = await fetch(url, config);
            clearTimeout(timeoutId);

            // 只重试登录状态读取；不自动重放聊天、上传或生成请求。
            if (endpoint === '/auth/user' && config.method === 'GET' && [502, 503, 504].includes(response.status) && attempt === 0) {
                await new Promise(resolve => setTimeout(resolve, 300));
                return await this.apiCall(endpoint, options, 1);
            }

            // 检查是否是401未授权响应（登录过期）
            if (response.status === 401) {
                // 对于上传相关的请求，如果是公开域名的匿名用户，不触发登录过期处理
                const isUploadRequest = ['/s4/presign', '/s4/complete', '/upload'].includes(endpoint);
                // 对于删除请求，如果是公开域名的匿名用户，也不触发登录过期处理
                const isDeleteRequest = endpoint === '/s4/delete';
                const isAnonymousPublicDomain = this.accessControl &&
                    this.accessControl.isPublicDomain &&
                    !this.accessControl.isApiDomain &&
                    !this.currentUser;

                if ((isUploadRequest || isDeleteRequest) && isAnonymousPublicDomain) {
                    // 不处理登录过期，让错误继续传播以便被调用方处理
                } else if (requestLoginEpoch === (this._loginEpoch || 0)) {
                    this.handleLoginExpired();
                }
                throw Object.assign(new Error('登录状态已过期，请重新登录'), {status:401,authExpired:true});
            }

            // 检查是否是503服务不可用
            if (response.status === 502) {
                throw Object.assign(new Error('登录或网络网关暂不可用，请稍后重试'), {status: 502});
            }
            if (response.status === 503) {
                throw new Error('服务器繁忙，请稍后重试');
            }

            // 检查是否是504网关超时
            if (response.status === 504) {
                throw new Error('请求超时，服务器响应过慢，请稍后重试');
            }

            // 检查响应内容类型
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
                const text = await response.text();

                // 如果响应是空的或被截断，尝试重新加载消息
                if (isChatMessage && text.trim() === '') {
                    if (isAnonymousChat) {
                        throw new Error('没有收到有效回复，请重试；已显示的内容会保留。');
                    }
                    throw new Error('响应为空，请刷新页面查看消息');
                }

                throw new Error('服务器返回了非JSON格式的响应');
            }

            let data;
            try {
                data = await response.json();
            } catch (error) {

                // 对于聊天消息，提示用户刷新
                if (isChatMessage) {
                    if (isAnonymousChat) {
                        throw new Error('回复传输不完整，请重试；已显示的内容会保留。');
                    }
                    throw new Error('响应解析失败，消息可能已保存，请刷新页面查看');
                }

                throw new Error('响应不是有效的JSON格式');
            }

            if (!data || typeof data !== 'object' || Array.isArray(data)) {
                throw new Error(isAnonymousChat
                    ? '没有收到有效回复，请重试；已显示的内容会保留。'
                    : '响应不是有效的JSON格式');
            }

            if (!this.currentUser && this.accessControl && data.anonymous_usage) {
                this.syncAnonymousUsage(data.anonymous_usage);
            }
            if (!response.ok) {
                throw new Error(data.error || data.message || '请求失败');
            }

            return data;
        } catch (error) {
            clearTimeout(timeoutId);

            // 处理超时错误
            if (error.name === 'AbortError') {
                if (options.signal?.aborted) throw error;
                throw new Error(`请求超时（${timeout / 1000}秒），服务器响应过慢，请稍后重试`);
            }

            // 处理网络错误
            if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
                throw new Error('网络连接失败，请检查网络后重试');
            }

            throw error;
        } finally {
            clearTimeout(timeoutId);
            options.signal?.removeEventListener('abort', callerAbort);
        }
    }

    // 处理登录过期
    handleLoginExpired() {
        // 如果是公开域名的匿名用户，不处理登录过期
        if (this.accessControl && this.accessControl.isPublicDomain && !this.accessControl.isApiDomain && !this.currentUser) {
            return;
        }
        if (this.loginUnlockPending) return;
        if (this.currentUser && typeof window.loadWawaPasskeys === 'function') {
            const previousUser = this.currentUser;
            const lockedAtEpoch = this._loginEpoch || 0;
            this.loginUnlockPending = true;
            window.dispatchEvent(new Event('wawa-account-locked'));
            window.loadWawaPasskeys().then(keys => keys.unlock(this, previousUser)).then(user => {
                this.loginUnlockPending = false;
                if (!user) return;
                if (user._modelPolicy) {
                    this.modelPolicy = user._modelPolicy;
                    delete user._modelPolicy;
                }
                this._loginEpoch = Math.max(lockedAtEpoch + 1, (this._loginEpoch || 0) + 1);
                this.currentUser = user;
                if (this.accessControl) {
                    this.accessControl.isLoggedIn = true;
                    this.accessControl.user = user;
                    if (this.modelPolicy) this.accessControl.modelPolicy = this.modelPolicy;
                }
                this.updateModelSelector?.();
                window.dispatchEvent(new CustomEvent('wawa-session-unlocked', { detail: { user } }));
                this.showNotification('已解锁，请继续对话', 'success');
            }).catch(() => {
                // Keep the draft when the small unlock module fails to load.
                this.loginUnlockPending = false;
                this.showNotification('登录已过期，设备解锁暂不可用，请重新登录', 'warning');
                this.showModal('<h2>登录已过期</h2><p>请重新登录后继续。</p><a href="login.php" class="settings-bind-btn">重新登录</a>');
            });
            return;
        }

        // 清空用户数据
        this.currentUser = null;
        this.modelPolicy = null;
        this.currentSession = null;
        this.attachments = [];
        this.isLoading = false;

        // 清空所有UI状态
        this.clearUserData();
        this.resetAllUIElements();

        // 显示登录过期通知
        this.showNotification('登录状态已过期，请重新登录', 'warning');

        // 延迟跳转到登录页面，让用户看到通知
        setTimeout(() => {
            this.showLoginPage();
        }, 1500);
    }

    // 显示通知
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        const text = document.getElementById('notificationText');

        // 防止元素不存在导致错误
        if (!notification || !text) {
            return;
        }

        text.textContent = message;
        notification.className = `notification ${type}`;

        // 强制重绘以触发动画
        notification.offsetHeight;

        // 显示通知
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);

        // 自动隐藏通知
        clearTimeout(this.notificationTimeout);
        this.notificationTimeout = setTimeout(() => {
            this.hideNotification();
        }, 4000);
    }

    hideNotification() {
        const notification = document.getElementById('notification');
        if (notification) {
            notification.classList.remove('show');
        }
    }

    // 显示/隐藏页面
    showPage(pageId) {
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(pageId).classList.add('active');
    }

    showLoginPage() {
        // 登录页面现在是独立的 login.php
        window.location.href = 'login.php';
    }

    showChatPage() {
        this.showPage('chatPage');

        const settingsBtn = document.getElementById('settingsBtn');

        if (this.currentUser) {
            document.getElementById('currentUsername').textContent = this.currentUser.username;

            // 登录用户都显示设置按钮（管理员在设置里额外显示后台入口）
            if (settingsBtn) {
                settingsBtn.style.display = 'flex';
            }

            // 检查Pro权限，控制模型选择器
            this.updateModelSelector();

            // 重置聊天界面状态，确保新用户看到干净的界面
            this.resetChatInterface();
        } else {
            // 匿名用户
            document.getElementById('currentUsername').textContent = '游客';

            // 隐藏设置按钮
            if (settingsBtn) {
                settingsBtn.style.display = 'none';
            }

            // 匿名用户按后端模型策略显示可用模型
            this.updateModelSelector();
        }
        window.WawaResearch?.openHash(this);
        window.WawaResearch?.restore(this);
    }

    // 重置聊天界面状态
    resetChatInterface() {
        // 重置当前会话
        this.currentSession = null;

        // 重置聊天标题
        const currentSessionTitle = document.getElementById('currentSessionTitle');
        if (currentSessionTitle) {
            currentSessionTitle.textContent = 'AI智能助手';
        }

        // 隐藏编辑按钮
        const editTitleBtn = document.getElementById('editTitleBtn');
        if (editTitleBtn) {
            editTitleBtn.style.display = 'none';
        }

        // 显示欢迎消息
        this.showWelcomeMessage();

        // 清空输入框
        const messageInput = document.getElementById('messageInput');
        if (messageInput) {
            messageInput.value = '';
            messageInput.disabled = false;
            // 手机端不显示 Ctrl+V 提示
            messageInput.placeholder = this.isMobile ? '输入您的消息...' : '输入您的消息... (支持 Ctrl+V 粘贴图片)';
            messageInput.style.pointerEvents = 'auto';
        }

        // 重置发送按钮与暂停按钮
        const sendBtn = document.getElementById('sendBtn');
        if (sendBtn) {
            sendBtn.style.display = 'inline-flex';
            sendBtn.disabled = true;
            sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
        }
        const stopBtn = document.getElementById('stopBtn');
        if (stopBtn) {
            stopBtn.style.display = 'none';
            stopBtn.disabled = false;
        }

        // 重置附件按钮
        const attachBtn = document.getElementById('attachBtn');
        if (attachBtn) {
            attachBtn.disabled = false;
        }

        // 清空附件
        this.attachments = [];
        this.updateAttachmentPreview();

        // 重置加载状态
        this.isLoading = false;

        // 移除所有思考状态消息
        this.removeThinkingMessage();
    }

    updateModelSelector() {
        const modelSelect = document.getElementById('modelSelect');
        const dropdownOptions = document.getElementById('dropdownOptions');
        const searchToggle = document.getElementById('searchToggle');

        if (!modelSelect) {
            return;
        }

        const policy = this.getResolvedModelPolicy();
        const allowedModelSet = policy && Array.isArray(policy.allowed_model_ids)
            ? new Set(policy.allowed_model_ids.map((id) => String(id)))
            : null;
        const visibleModelSet = policy && Array.isArray(policy.visible_model_ids)
            ? new Set(policy.visible_model_ids.map((id) => String(id)))
            : allowedModelSet;
        const policyDefaultModel = (policy && typeof policy.default_model_id === 'string' && policy.default_model_id.trim() !== '')
            ? policy.default_model_id.trim()
            : 'wawa-ai-auto';
        const canUseProFeatures = this.canUseAdvancedModels();
        const policyModelMap = new Map();
        const policyModelNotes = new Map();

        if (policy && Array.isArray(policy.available_models)) {
            policy.available_models.forEach((item) => {
                if (!item || typeof item !== 'object') {
                    return;
                }
                const modelId = String(item.id || '').trim();
                if (!modelId) {
                    return;
                }
                const modelLabel = String(item.label || modelId).trim() || modelId;
                policyModelMap.set(modelId, modelLabel);
                policyModelNotes.set(modelId, String(item.note || ''));
            });
        }

        // 允许通过配置新增/替换可见模型，不依赖前端模板硬编码
        if (policyModelMap.size > 0) {
            policyModelMap.forEach((modelLabel, modelId) => {
                const selectOption = Array.from(modelSelect.options).find((opt) => opt.value === modelId);
                if (selectOption) {
                    selectOption.textContent = modelLabel;
                    selectOption.title = policyModelNotes.get(modelId) || '';
                } else {
                    const optionEl = document.createElement('option');
                    optionEl.value = modelId;
                    optionEl.textContent = modelLabel;
                    optionEl.title = policyModelNotes.get(modelId) || '';
                    modelSelect.appendChild(optionEl);
                }

                if (dropdownOptions) {
                    const dropdownOption = Array.from(dropdownOptions.querySelectorAll('.dropdown-option'))
                        .find((opt) => (opt.dataset.value || '') === modelId);
                    if (dropdownOption) {
                        dropdownOption.textContent = modelLabel;
                        dropdownOption.title = policyModelNotes.get(modelId) || '';
                    } else {
                        const optionDiv = document.createElement('div');
                        optionDiv.className = 'dropdown-option';
                        optionDiv.dataset.value = modelId;
                        optionDiv.textContent = modelLabel;
                        optionDiv.title = policyModelNotes.get(modelId) || '';
                        dropdownOptions.appendChild(optionDiv);
                    }
                }
            });
        }

        Array.from(modelSelect.options).forEach((option) => {
            if (policyModelMap.has(option.value)) {
                option.textContent = policyModelMap.get(option.value);
            }
            const isAutoModel = option.value === 'wawa-ai-auto';
            const isAllowed = visibleModelSet
                ? visibleModelSet.has(option.value)
                : (canUseProFeatures || isAutoModel);
            option.disabled = !isAllowed;
            option.hidden = !isAllowed;
        });

        if (dropdownOptions) {
            dropdownOptions.querySelectorAll('.dropdown-option').forEach((option) => {
                const modelValue = option.dataset.value || '';
                if (policyModelMap.has(modelValue)) {
                    option.textContent = policyModelMap.get(modelValue);
                }
                const isAutoModel = modelValue === 'wawa-ai-auto';
                const isAllowed = visibleModelSet
                    ? visibleModelSet.has(modelValue)
                    : (canUseProFeatures || isAutoModel);
                option.style.display = isAllowed ? '' : 'none';
            });
        }

        if (searchToggle) {
            const searchToggleLabel = searchToggle.closest('.search-toggle');
            if (!canUseProFeatures && !window.WAWA_INTERNAL_DUAL_SEARCH && searchToggle.checked) {
                searchToggle.checked = false;
                this.searchAutoEnabled = false;
            }
            searchToggle.disabled = !canUseProFeatures && !window.WAWA_INTERNAL_DUAL_SEARCH;
            searchToggle.title = (canUseProFeatures || window.WAWA_INTERNAL_DUAL_SEARCH) ? '启用联网搜索' : '仅 Pro 用户可使用联网搜索';
            if (searchToggleLabel) {
                searchToggleLabel.title = (canUseProFeatures || window.WAWA_INTERNAL_DUAL_SEARCH) ? '启用联网搜索' : '仅 Pro 用户可使用联网搜索';
                searchToggleLabel.style.opacity = (canUseProFeatures || window.WAWA_INTERNAL_DUAL_SEARCH) ? '' : '0.55';
                searchToggleLabel.style.cursor = (canUseProFeatures || window.WAWA_INTERNAL_DUAL_SEARCH) ? '' : 'not-allowed';
            }
        }

        const currentModel = modelSelect.value || policyDefaultModel;
        let fallbackModel = this.isModelSelectableByCurrentUser(currentModel) ? currentModel : policyDefaultModel;
        if (!this.isModelSelectableByCurrentUser(fallbackModel)) {
            const firstAllowed = Array.from(modelSelect.options).find(
                (option) => !option.disabled && !option.hidden
            );
            fallbackModel = firstAllowed ? firstAllowed.value : 'wawa-ai-auto';
        }

        if (modelSelect.value !== fallbackModel) {
            modelSelect.value = fallbackModel;
        }

        this.syncModelDropdownSelection(fallbackModel);
        this.updateModelDisplay({ target: { value: fallbackModel } });
    }

    canUseAdvancedModels() {
        const policy = this.getResolvedModelPolicy();
        if (policy && typeof policy.is_pro !== 'undefined') {
            return !!policy.is_pro;
        }
        return !!(this.currentUser && Number(this.currentUser.can_use_pro) > 0);
    }

    isModelSelectableByCurrentUser(modelValue) {
        const value = typeof modelValue === 'string' ? modelValue.trim() : '';
        if (value === '') {
            return false;
        }
        const policy = this.getResolvedModelPolicy();
        if (policy && Array.isArray(policy.allowed_model_ids)) {
            return (Array.isArray(policy.visible_model_ids) ? policy.visible_model_ids : policy.allowed_model_ids).includes(value);
        }
        if (value === 'wawa-ai-auto') {
            return true;
        }
        return this.canUseAdvancedModels();
    }

    getResolvedModelPolicy() {
        if (this.modelPolicy && Array.isArray(this.modelPolicy.allowed_model_ids)) {
            return this.modelPolicy;
        }
        if (this.accessControl && this.accessControl.modelPolicy && Array.isArray(this.accessControl.modelPolicy.allowed_model_ids)) {
            return this.accessControl.modelPolicy;
        }
        return null;
    }

    getDefaultSelectableModel() {
        const policy = this.getResolvedModelPolicy();
        const policyDefault = (policy && typeof policy.default_model_id === 'string' && policy.default_model_id.trim() !== '')
            ? policy.default_model_id.trim()
            : 'wawa-ai-auto';
        if (this.isModelSelectableByCurrentUser(policyDefault)) {
            return policyDefault;
        }
        if (policy && Array.isArray(policy.allowed_model_ids) && policy.allowed_model_ids.length > 0) {
            return String(policy.allowed_model_ids[0]).trim();
        }
        return 'wawa-ai-auto';
    }

    syncModelDropdownSelection(modelValue) {
        const dropdownSelected = document.getElementById('dropdownSelected');
        const dropdownOptions = document.getElementById('dropdownOptions');
        const currentModelDisplay = document.getElementById('currentModelDisplay');

        if (!dropdownOptions) {
            return;
        }

        let matchedOption = null;
        dropdownOptions.querySelectorAll('.dropdown-option').forEach((option) => {
            const isMatched = option.dataset.value === modelValue;
            option.classList.toggle('selected', isMatched);
            if (isMatched) {
                matchedOption = option;
            }
        });

        if (!matchedOption) {
            matchedOption = dropdownOptions.querySelector('.dropdown-option[data-value="wawa-ai-auto"]');
        }

        const modelText = matchedOption
            ? matchedOption.textContent.split(' (')[0].trim()
            : 'Wawa AI Auto';

        if (dropdownSelected) {
            const selectedTextEl = dropdownSelected.querySelector('span');
            if (selectedTextEl) {
                selectedTextEl.textContent = modelText;
            }
        }

        if (currentModelDisplay) {
            currentModelDisplay.textContent = modelText;
        }
    }

    // 认证相关
    switchAuthTab(e) {
        const tab = e.target.dataset.tab;

        // 切换标签按钮状态
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        e.target.classList.add('active');

        // 切换表单
        document.querySelectorAll('.auth-form').forEach(form => {
            form.classList.remove('active');
        });
        document.getElementById(`${tab}Form`).classList.add('active');
    }

    async handleLogin(e) {
        e.preventDefault();

        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;

        if (!username || !password) {
            this.showNotification('请填写用户名和密码', 'error');
            return;
        }

        try {
            const response = await this.apiCall('/auth/login', {
                method: 'POST',
                body: { username, password }
            });

            if (response.success) {
                this.currentUser = response.user;
                this.modelPolicy = response.model_policy || null;
                await this.handlePendingSocialBindCallback();

                // 先清空所有旧数据，防止用户间数据混乱
                this.clearUserData();

                // 显示登录成功消息
                this.showNotification('登录成功', 'success');

                // 如果有上次登录时间，延迟显示
                if (response.last_login_time) {
                    setTimeout(() => {
                        const lastLoginTime = this.formatLastLoginTime(response.last_login_time);
                        this.showNotification(`上次登录时间：${lastLoginTime}`, 'info', 5000);
                    }, 1500);
                }

                this.showChatPage();

                // 延迟一点时间加载会话，确保界面已经清空
                setTimeout(() => {
                    this.loadSessions();
                }, 100);
            } else {
                this.showNotification(response.message, 'error');
            }
        } catch (error) {
            this.showNotification(error.message, 'error');
        }
    }

    // 清空用户数据（提取为独立方法以便复用）
    clearUserData() {
        window.dispatchEvent(new Event('wawa-account-cleared'));
        // 清空会话相关数据
        this.currentSession = null;
        this.attachments = [];
        this.isLoading = false;

        // 强制清空会话列表
        const sessionList = document.getElementById('sessionList');
        if (sessionList) {
            sessionList.innerHTML = '';
        }

        // 清空聊天消息区域
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            chatMessages.innerHTML = '';
        }

        // 移除所有临时会话项
        document.querySelectorAll('[data-is-temp="true"]').forEach(item => {
            item.remove();
        });

        // 移除所有思考状态消息
        this.removeThinkingMessage();

    }

    async handleRegister(e) {
        e.preventDefault();

        const username = document.getElementById('registerUsername').value;
        const email = document.getElementById('registerEmail').value;
        const password = document.getElementById('registerPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (!username || !password) {
            this.showNotification('请填写用户名和密码', 'error');
            return;
        }

        if (password !== confirmPassword) {
            this.showNotification('两次输入的密码不一致', 'error');
            return;
        }

        try {
            const response = await this.apiCall('/auth/register', {
                method: 'POST',
                body: { username, email, password }
            });

            if (response.success) {
                this.showNotification('注册成功，请登录', 'success');
                // 切换到登录标签
                document.querySelector('.tab-btn[data-tab="login"]').click();
                // 清空注册表单
                document.getElementById('registerForm').reset();
            } else {
                this.showNotification(response.message, 'error');
            }
        } catch (error) {
            this.showNotification(error.message, 'error');
        }
    }

    async logout() {
        try {
            await this.apiCall('/auth/logout');

            // 使用统一的清空方法
            this.clearUserData();

            // 清空用户信息
            this.currentUser = null;
            this.modelPolicy = null;

            // 重置所有UI元素状态
            this.resetAllUIElements();

            this.showNotification('已退出登录', 'success');
            this.showLoginPage();
        } catch (error) {
            this.showNotification(error.message, 'error');
        }
    }

    // 重置所有UI元素状态
    resetAllUIElements() {
        // 重置模型选择器
        const modelSelect = document.getElementById('modelSelect');
        const defaultModel = this.getDefaultSelectableModel();
        if (modelSelect) {
            modelSelect.value = defaultModel;
        }
        this.syncModelDropdownSelection(defaultModel);
        this.updateModelDisplay({ target: { value: defaultModel } });

        // 清空附件预览
        this.updateAttachmentPreview();

        // 关闭移动端侧边栏（如果开启的话）
        this.closeMobileSidebar();

    }

    async openSettingsPanel() {
        if (!this.currentUser) {
            this.showNotification('请先登录', 'warning');
            return;
        }

        try {
            const socialResponse = await this.apiCall('/auth/social/status');
            if (!socialResponse.success) {
                throw new Error(socialResponse.error || socialResponse.message || '加载绑定状态失败');
            }

            this.socialBindings = socialResponse.bindings || {};
            this.googleBindClientId = socialResponse.google_client_id || '';

            const providerItem = (providerKey, label) => {
                const item = this.socialBindings[providerKey] || {};
                const bound = !!item.bound;
                const actionId = providerKey === 'line'
                    ? 'settingsBindLineBtn'
                    : (providerKey === 'wechat' ? 'settingsBindWechatBtn' : 'settingsBindGoogleBtn');
                const iconClass = providerKey === 'line'
                    ? 'fab fa-line'
                    : (providerKey === 'wechat' ? 'fab fa-weixin' : 'fab fa-google');
                const statusText = bound ? '已绑定' : '未绑定';
                const buttonText = bound ? '已绑定' : `绑定 ${label}`;
                const disabled = bound ? 'disabled' : '';
                const maskedId = bound && item.masked_id
                    ? `<div class="settings-provider-id">ID: ${this.escapeHtml(item.masked_id)}</div>`
                    : '';
                return `
                    <div class="settings-provider-card settings-provider-${providerKey}${bound ? ' is-bound' : ''}">
                        <div class="settings-provider-main">
                            <div class="settings-provider-icon" aria-hidden="true">
                                <i class="${iconClass}"></i>
                            </div>
                            <div class="settings-provider-meta">
                                <div class="settings-provider-name">${providerKey === 'google' && !bound ? buttonText : label}</div>
                                <div class="settings-provider-status ${bound ? 'is-bound' : 'is-unbound'}">${statusText}</div>
                                ${maskedId}
                            </div>
                        </div>
                        <button id="${actionId}" ${disabled} class="settings-bind-btn${bound ? ' is-disabled' : ''}">${buttonText}</button>
                    </div>
                `;
            };

            const adminEntry = this.currentUser.is_admin ? `
                <div class="settings-admin-entry">
                    <button id="settingsOpenAdminBtn" class="settings-admin-btn">
                        <i class="fas fa-shield-alt" aria-hidden="true"></i>
                        <span>管理后台</span>
                    </button>
                </div>
            ` : '';

            const content = `
                <div class="settings-panel">
                    <div class="settings-panel-header">
                        <h2 class="settings-panel-title">账户设置</h2>
                        <p class="settings-panel-subtitle">绑定常用社交账号，提升登录体验。</p>
                    </div>
                    <div class="settings-provider-list">
                        ${providerItem('line', 'LINE')}
                        ${providerItem('wechat', '微信')}
                        ${providerItem('google', 'Google')}
                    </div>
                    <div id="settingsPasskeys"><p class="settings-panel-subtitle">正在加载设备通行密钥…</p></div>
                    <div class="settings-provider-card settings-provider-app">
                        <div class="settings-provider-main">
                            <div class="settings-provider-icon" aria-hidden="true"><i class="fas fa-link"></i></div>
                            <div class="settings-provider-meta">
                                <div class="settings-provider-name">关联 App</div>
                                <div class="settings-provider-id">管理可使用此 AI 账户的应用</div>
                            </div>
                        </div>
                        <a class="settings-bind-btn settings-manage-link" href="/appsec-link.php" target="_blank" rel="noopener" aria-label="管理关联 App，在新页面打开">管理</a>
                    </div>
                    ${adminEntry}
                </div>
            `;

            this.showModal(content);
            this.bindSettingsModalEvents();
            const passkeyContainer = document.getElementById('settingsPasskeys');
            window.loadWawaPasskeys?.().then(keys => keys.mountSettings(passkeyContainer, this)).catch(() => {
                if (passkeyContainer?.isConnected) passkeyContainer.textContent = '设备通行密钥未加载，请重新打开设置';
            });
        } catch (error) {
            this.showNotification(error.message || '加载设置失败', 'error');
        }
    }

    bindSettingsModalEvents() {
        const lineBtn = document.getElementById('settingsBindLineBtn');
        const wechatBtn = document.getElementById('settingsBindWechatBtn');
        const googleBtn = document.getElementById('settingsBindGoogleBtn');
        const adminBtn = document.getElementById('settingsOpenAdminBtn');

        if (lineBtn && !lineBtn.disabled) {
            lineBtn.addEventListener('click', () => this.startLineBindFlow());
        }
        if (wechatBtn && !wechatBtn.disabled) {
            wechatBtn.addEventListener('click', () => this.startWeChatBindFlow());
        }
        if (googleBtn && !googleBtn.disabled) {
            this.prepareGoogleBind(googleBtn);
        }
        if (adminBtn) {
            adminBtn.addEventListener('click', () => {
                window.location.href = 'wawaadmin.php';
            });
        }
    }

    stopSocialBindPolling() {
        if (this.socialBindPollingTimer) {
            clearInterval(this.socialBindPollingTimer);
            this.socialBindPollingTimer = null;
        }
        this.socialBindPollingDeadline = 0;
    }

    async startLineBindFlow() {
        try {
            const response = await this.apiCall('/auth/social/line/generate-code', {
                method: 'POST',
                body: { bind_mode: true }
            });

            if (!response.success) {
                throw new Error(response.error || response.message || 'LINE 验证码生成失败');
            }

            const code = response.data?.verification_code || '';
            if (!code) {
                throw new Error('未获取到验证码，请重试');
            }

            this.openLineBindPollingModal(code);
        } catch (error) {
            this.showNotification(error.message || 'LINE 绑定失败', 'error');
        }
    }

    openLineBindPollingModal(code) {
        this.stopSocialBindPolling();
        const escapedCode = this.escapeHtml(code);
        // 与登录页相同的 LINE 机器人二维码：用户需要先加机器人好友，再把验证码发给它。
        const lineBotQr = 'https://image.wawacm.com/2025/11/16/038876.png';

        const content = `
            <div class="line-bind-modal">
                <h2 style="margin:0 0 12px 0;font-family:'Bangers',cursive;font-size:32px;">LINE 绑定</h2>
                <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:stretch;">
                    <div style="flex:1 1 180px;text-align:center;border:3px solid #000;background:#fff;padding:12px;box-shadow:3px 3px 0 #000;">
                        <div style="font-size:12px;font-weight:900;margin-bottom:8px;"><span style="display:inline-block;min-width:20px;background:#06c755;color:#fff;border:2px solid #000;border-radius:50%;margin-right:6px;">1</span>扫码加 LINE 机器人好友</div>
                        <img src="${lineBotQr}" alt="LINE 机器人二维码" loading="lazy" referrerpolicy="no-referrer"
                             style="width:100%;max-width:200px;aspect-ratio:1/1;object-fit:cover;border:3px solid #000;background:#fff;display:block;margin:0 auto;">
                        <div style="margin-top:8px;font-size:11px;font-weight:700;color:#475569;line-height:1.45;">手机上可长按图片识别，或用 LINE「加入好友 → 行动条码」扫描</div>
                    </div>
                    <div style="flex:1 1 180px;display:flex;flex-direction:column;gap:10px;">
                        <div style="border:3px solid #000;background:#feca57;padding:14px;text-align:center;box-shadow:3px 3px 0 #000;">
                            <div style="font-size:12px;font-weight:900;margin-bottom:6px;"><span style="display:inline-block;min-width:20px;background:#000;color:#feca57;border-radius:50%;margin-right:6px;">2</span>在机器人对话中发送验证码</div>
                            <div style="font-family:'Bangers',cursive;font-size:42px;letter-spacing:4px;line-height:1;">${escapedCode}</div>
                            <button id="lineBindCopyBtn" type="button" style="margin-top:10px;padding:6px 12px;background:#fff;border:2px solid #000;font-weight:800;cursor:pointer;">复制验证码</button>
                        </div>
                        <div style="font-size:12px;font-weight:700;color:#334155;line-height:1.55;">
                            <span style="display:inline-block;min-width:20px;text-align:center;background:#fff;border:2px solid #000;border-radius:50%;margin-right:6px;">3</span>发送后本页会自动完成绑定（2 分钟内有效）。
                        </div>
                        <div id="lineBindStatusText" style="font-size:13px;font-weight:800;color:#334155;">等待验证中...</div>
                    </div>
                </div>
                <div style="margin-top:12px;text-align:right;">
                    <button id="lineBindCancelBtn" style="padding:8px 12px;background:#fff;border:2px solid #000;font-weight:700;">取消</button>
                </div>
            </div>
        `;
        this.showModal(content);
        this._accountModalCleanup = () => this.stopSocialBindPolling();

        const copyBtn = document.getElementById('lineBindCopyBtn');
        if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(String(code));
                    copyBtn.textContent = '已复制';
                } catch (error) {
                    if (typeof this.fallbackCopyText === 'function') this.fallbackCopyText(String(code));
                    copyBtn.textContent = '已复制';
                }
                setTimeout(() => { copyBtn.textContent = '复制验证码'; }, 1600);
            });
        }

        const statusEl = document.getElementById('lineBindStatusText');
        const cancelBtn = document.getElementById('lineBindCancelBtn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                this.stopSocialBindPolling();
                this.openSettingsPanel();
            });
        }

        const pollOnce = async () => {
            if (Date.now() > this.socialBindPollingDeadline) {
                this.stopSocialBindPolling();
                if (statusEl) statusEl.textContent = '等待超时，请重试。';
                return;
            }

            try {
                const res = await this.apiCall('/auth/social/line/bind', {
                    method: 'POST',
                    body: { code }
                });

                if (res.success && res.verified) {
                    this.stopSocialBindPolling();
                    if (statusEl) statusEl.textContent = '绑定成功，正在刷新...';
                    const moved = res.transferred_from && typeof res.transferred_from === 'object' ? res.transferred_from : null;
                    this.showNotification(moved
                        ? `LINE 绑定成功。这个 LINE 之前自动创建的账号「${String(moved.username || '').slice(0, 40)}」已不再关联此 LINE`
                        : 'LINE 绑定成功', 'success');
                    setTimeout(() => this.openSettingsPanel(), 300);
                    return;
                }

                if (res.success && res.verified === false) {
                    if (statusEl) statusEl.textContent = res.message || '等待验证中...';
                    return;
                }

                throw new Error(res.error || res.message || 'LINE 绑定失败');
            } catch (error) {
                this.stopSocialBindPolling();
                if (statusEl) statusEl.textContent = error.message || '绑定失败';
            }
        };

        this.socialBindPollingDeadline = Date.now() + 120000;
        pollOnce();
        this.socialBindPollingTimer = setInterval(pollOnce, 1800);
    }

    async startWeChatBindFlow() {
        try {
            const response = await this.apiCall('/auth/social/wechat/login-url', {
                method: 'POST',
                body: { bind_mode: true }
            });
            if (!response.success || !response.login_url) {
                throw new Error(response.error || response.message || '微信登录地址获取失败');
            }
            window.location.href = response.login_url;
        } catch (error) {
            this.showNotification(error.message || '微信绑定失败', 'error');
        }
    }

    async prepareGoogleBind(button) {
        if (!this.googleBindClientId) {
            button.disabled = true;
            return;
        }
        const user = this.currentUser;
        button.onclick = () => { button.textContent = '连接中…'; };
        const panel = button.closest('.settings-panel');
        const isActive = () => this.currentUser === user && !this.socialBindings?.google?.bound &&
            document.getElementById('modal')?.classList.contains('active') && panel?.isConnected;
        try {
            const asset = window.WAWA_GOOGLE_ASSET || { url: '/assets/js/google-signin.js' };
            const google = await import(asset.url).catch(() => import(asset.local || asset.url));
            if (!isActive()) return;
            google.prepareGoogleButton(button, {
                clientId: this.googleBindClientId,
                mode: 'bind',
                isActive,
                notify: (message, type) => this.showNotification(message, type),
                submit: async token => {
                    const response = await this.apiCall('/auth/social/google/bind', {
                        method: 'POST', body: { id_token: token }
                    });
                    if (!response.success) {
                        throw new Error(response.error || response.message || 'Google 绑定失败');
                    }
                    if (!isActive()) return;
                    this.showNotification('Google 绑定成功', 'success');
                    await this.openSettingsPanel();
                }
            });
        } catch {
            button.onclick = () => this.prepareGoogleBind(button);
            button.textContent = '重试绑定 Google';
        }
    }

    cleanSocialCallbackParams() {
        const url = new URL(window.location.href);
        ['wx_login', 'wx_token', 'wx_from', 'wx_ts', 'social_action', 'bind_state'].forEach((k) => url.searchParams.delete(k));
        const query = url.searchParams.toString();
        const next = `${url.pathname}${query ? `?${query}` : ''}${url.hash || ''}`;
        window.history.replaceState({}, '', next);
    }

    async handlePendingSocialBindCallback() {
        if (!this.currentUser) return;

        const params = new URLSearchParams(window.location.search);
        const action = params.get('social_action') || '';
        const wxLogin = params.get('wx_login');
        const wxToken = params.get('wx_token');
        const bindState = params.get('bind_state') || '';

        if (action === 'bind_wechat' && wxLogin === 'success' && wxToken) {
            this.cleanSocialCallbackParams();
            if (!bindState) {
                this.showNotification('微信绑定请求缺少校验状态，请从账号设置中重新发起绑定', 'error');
                return;
            }
            try {
                const response = await this.apiCall('/auth/social/wechat/bind', {
                    method: 'POST',
                    body: { token: wxToken, bind_state: bindState }
                });
                if (!response.success) {
                    throw new Error(response.error || response.message || '微信绑定失败');
                }
                this.showNotification('微信绑定成功', 'success');
            } catch (error) {
                this.showNotification(error.message || '微信绑定失败', 'error');
            }
        }
    }

    // 显示开发中提示
    showDevelopmentNotice(featureName) {
        this.showNotification(`🚧 ${featureName}功能正在开发中，敬请期待！`, 'info');
    }

    // 更新模型显示
    updateModelDisplay(e) {
        const modelValue = e.target.value;
        const modelDisplayElement = document.getElementById('currentModelDisplay');
        const modelSelect = document.getElementById('modelSelect');

        if (modelDisplayElement) {
            // 根据选择的模型更新显示文本
            const modelNames = {
                'wawa-ai-auto': 'Wawa AI Auto'
            };

            let fallbackName = 'Wawa AI Auto';
            if (modelSelect) {
                const selectedOption = modelSelect.options[modelSelect.selectedIndex];
                if (selectedOption && selectedOption.textContent) {
                    fallbackName = selectedOption.textContent.split(' (')[0].trim();
                }
            }

            modelDisplayElement.textContent = modelNames[modelValue] || fallbackName;
        }
    }

    // 只更新会话列表，不重新选择当前会话（带请求序号防旧响应覆盖新列表）
    async updateSessionListOnly() {
        const seq = this._sessionsListSeq = (this._sessionsListSeq || 0) + 1;
        try {
            const timestamp = Date.now();
            const response = await this.apiCall(`/chat/sessions?_t=${timestamp}`);
            if (seq !== this._sessionsListSeq) return;
            if (response.success) {
                this.renderSessions(response.sessions || []);
            }
        } catch (error) {
        }
    }

    // 只高亮当前会话，不重新加载消息（用于大屏手机）
    highlightCurrentSession(sessionId) {
        // 高亮当前会话
        document.querySelectorAll('.session-item').forEach(item => {
            item.classList.remove('active');
        });
        const currentItem = document.querySelector(`[data-session-id="${sessionId}"]`);
        if (currentItem) {
            currentItem.classList.add('active');
        }

        // 移动端自动关闭侧边栏
        this.closeMobileSidebar();
        if (this.isMobile) {
            this.closeMobileSidebar();
        }
    }

    // 会话管理
    async loadSessions(reset = true) {
        // 重置分页状态
        if (reset) {
            this.sessionsOffset = 0;
            this.sessionsHasMore = true;
            this.allSessions = [];
        }

        // 匿名用户从LocalStorage加载
        if (!this.currentUser && typeof anonymousStorage !== 'undefined') {
            const sessions = anonymousStorage.getSessions();
            this.allSessions = sessions;
            this.sessionsHasMore = false; // LocalStorage 不分页
            this.renderSessions(sessions);
            return;
        }

        // 已登录用户从API加载
        const seq = reset ? (this._sessionsListSeq = (this._sessionsListSeq || 0) + 1) : (this._sessionsListSeq || 0);
        try {
            this.sessionsLoading = true;
            // 添加时间戳参数防止缓存
            const timestamp = Date.now();
            const response = await this.apiCall(`/chat/sessions?limit=${this.sessionsLimit}&offset=${this.sessionsOffset}&_t=${timestamp}`);
            if (reset && seq !== this._sessionsListSeq) return;
            if (response.success) {
                const newSessions = response.sessions || [];

                // 检查是否还有更多
                this.sessionsHasMore = newSessions.length >= this.sessionsLimit;

                if (reset) {
                    this.allSessions = newSessions;
                } else {
                    this.allSessions = [...this.allSessions, ...newSessions];
                }

                this.sessionsOffset += newSessions.length;
                this.renderSessions(this.allSessions);
            } else {
                // 匿名用户不显示错误
                if (this.currentUser) {
                    this.showNotification('加载会话失败', 'error');
                }
            }
        } catch (error) {
            // 匿名用户不显示错误
            if (this.currentUser) {
                this.showNotification('加载会话失败', 'error');
            }
        } finally {
            this.sessionsLoading = false;
        }
    }

    // 加载更多会话
    async loadMoreSessions() {
        if (this.sessionsLoading || !this.sessionsHasMore) return;

        // 显示加载指示器
        const sessionList = document.getElementById('sessionList');
        const loadingIndicator = document.createElement('div');
        loadingIndicator.className = 'sessions-loading-more';
        loadingIndicator.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 加载中...';
        sessionList.appendChild(loadingIndicator);

        await this.loadSessions(false);

        // 移除加载指示器
        loadingIndicator.remove();
    }

    renderSessions(sessions) {
        const sessionList = document.getElementById('sessionList');

        // 强制清空列表
        sessionList.innerHTML = '';

        // 移除旧的批量删除栏（如果有）
        const oldBatchBar = document.querySelector('.batch-delete-bar');
        if (oldBatchBar) oldBatchBar.remove();

        if (!sessions || sessions.length === 0) {
            return;
        }

        // 图标配置：根据 icon_type 决定图标和颜色
        const iconConfig = {
            'chat': { icon: '💬', color: 'session-icon-purple' },   // 普通对话
            'image': { icon: '🎨', color: 'session-icon-cyan' },    // 画图
            'search': { icon: '🌐', color: 'session-icon-yellow' }, // 联网搜索
            'smart': { icon: '💡', color: 'session-icon-pink' }     // 智能模型(5分以上)
        };

        sessions.forEach((session, index) => {
            const sessionItem = document.createElement('div');
            sessionItem.className = 'session-item';
            if (this.batchSelectMode) {
                sessionItem.classList.add('batch-mode');
            }
            sessionItem.dataset.sessionId = session.id;

            // 【重要】如果是当前会话，优先使用本地状态（可能已被更新）
            const isCurrentSession = this.currentSession && this.currentSession.id == session.id;
            const displayTitle = isCurrentSession && this.currentSession.title
                ? this.currentSession.title
                : session.title;
            const displayIconType = isCurrentSession && this.currentSession.icon_type
                ? this.currentSession.icon_type
                : (session.icon_type || 'chat');

            sessionItem.title = this.sanitizePreviewText(session.last_message || displayTitle);

            // 检查是否是当前选中的会话
            if (isCurrentSession) {
                sessionItem.classList.add('active');
            }

            // 检查是否已被选中（批量模式）
            if (this.selectedSessions.has(session.id)) {
                sessionItem.classList.add('batch-selected');
            }

            // 根据 icon_type 选择图标和颜色
            const config = iconConfig[displayIconType] || iconConfig['chat'];
            const icon = config.icon;
            const iconColor = config.color;
            const previewText = this.sanitizePreviewText(session.last_message || '暂无消息');

            // 格式化时间
            const timeDisplay = this.formatSessionTime(session.updated_at || session.created_at);

            // 勾选框的选中状态
            const isChecked = this.selectedSessions.has(session.id);

            sessionItem.innerHTML = `
                <div class="session-checkbox" data-session-id="${session.id}">
                    <i class="fas ${isChecked ? 'fa-check-circle' : 'fa-circle'}"></i>
                </div>
                <div class="session-icon ${iconColor}">${icon}</div>
                <div class="session-info">
                    <span class="session-title">${this.escapeHtml(displayTitle)}</span>
                    <span class="session-time">${this.escapeHtml(timeDisplay)}</span>
                </div>
                <button class="session-menu-btn" data-session-id="${session.id}">
                    <i class="fas fa-ellipsis-h"></i>
                </button>
                <!-- 会话菜单下拉框 -->
                <div class="session-dropdown" id="sessionDropdown${session.id}">
                    <div class="session-dropdown-item" data-action="rename" data-session-id="${session.id}">
                        <i class="fas fa-edit"></i>
                        <span>更名</span>
                    </div>
                    <div class="session-dropdown-item session-dropdown-danger" data-action="delete" data-session-id="${session.id}">
                        <i class="fas fa-trash"></i>
                        <span>删除</span>
                    </div>
                </div>
                <!-- 会话预览提示 -->
                <div class="session-preview">
                    <div class="session-preview-content">${this.escapeHtml(previewText)}</div>
                </div>
            `;

            // 添加长按事件（进入批量选择模式）
            this.addLongPressEvent(sessionItem, session);

            // 添加点击事件
            sessionItem.addEventListener('click', (e) => {
                // 如果点击的是勾选框
                if (e.target.closest('.session-checkbox')) {
                    this.toggleSessionSelection(session.id);
                    return;
                }

                // 批量选择模式下，点击整个项目也是切换选择
                if (this.batchSelectMode) {
                    this.toggleSessionSelection(session.id);
                    return;
                }

                // 普通模式下，点击非菜单区域时选择会话
                if (!e.target.closest('.session-menu-btn') && !e.target.closest('.session-dropdown')) {
                    this.selectSession(session);
                }
            });

            sessionList.appendChild(sessionItem);
        });

        // 绑定会话菜单事件
        this.bindSessionMenuEvents();

        // 如果是批量选择模式，显示批量删除栏
        if (this.batchSelectMode) {
            this.showBatchDeleteBar();
        }
    }

    // 添加长按事件
    addLongPressEvent(element, session) {
        let longPressTimer = null;
        const longPressDuration = 500; // 500毫秒触发长按

        const startPress = (e) => {
            // 如果点击的是菜单按钮，不触发长按
            if (e.target.closest('.session-menu-btn') || e.target.closest('.session-dropdown')) {
                return;
            }

            longPressTimer = setTimeout(() => {
                // 进入批量选择模式
                this.enterBatchSelectMode();
                // 自动选中当前项
                this.toggleSessionSelection(session.id);
                // 触觉反馈（如果支持）
                if (navigator.vibrate) {
                    navigator.vibrate(50);
                }
            }, longPressDuration);
        };

        const cancelPress = () => {
            if (longPressTimer) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }
        };

        // 鼠标事件
        element.addEventListener('mousedown', startPress);
        element.addEventListener('mouseup', cancelPress);
        element.addEventListener('mouseleave', cancelPress);

        // 触摸事件
        element.addEventListener('touchstart', startPress, { passive: true });
        element.addEventListener('touchend', cancelPress);
        element.addEventListener('touchcancel', cancelPress);
        element.addEventListener('touchmove', cancelPress);
    }

    // 进入批量选择模式
    enterBatchSelectMode() {
        if (this.batchSelectMode) return;

        this.batchSelectMode = true;
        this.selectedSessions.clear();

        // 更新所有会话项的样式
        document.querySelectorAll('.session-item').forEach(item => {
            item.classList.add('batch-mode');
        });

        // 显示批量删除栏
        this.showBatchDeleteBar();
    }

    // 退出批量选择模式
    exitBatchSelectMode() {
        this.batchSelectMode = false;
        this.selectedSessions.clear();

        // 更新所有会话项的样式
        document.querySelectorAll('.session-item').forEach(item => {
            item.classList.remove('batch-mode', 'batch-selected');
            const checkbox = item.querySelector('.session-checkbox');
            if (checkbox) {
                checkbox.innerHTML = '<i class="fas fa-circle"></i>';
            }
        });

        // 隐藏批量删除栏
        this.hideBatchDeleteBar();
    }

    // 切换会话选择状态
    toggleSessionSelection(sessionId) {
        const sessionItem = document.querySelector(`.session-item[data-session-id="${sessionId}"]`);
        const checkbox = sessionItem?.querySelector('.session-checkbox');

        if (this.selectedSessions.has(sessionId)) {
            this.selectedSessions.delete(sessionId);
            sessionItem?.classList.remove('batch-selected');
            if (checkbox) {
                checkbox.innerHTML = '<i class="fas fa-circle"></i>';
            }
        } else {
            this.selectedSessions.add(sessionId);
            sessionItem?.classList.add('batch-selected');
            if (checkbox) {
                checkbox.innerHTML = '<i class="fas fa-check-circle"></i>';
            }
        }

        // 更新批量删除栏的计数
        this.updateBatchDeleteBar();
    }

    // 显示批量删除栏
    showBatchDeleteBar() {
        // 如果已存在，先移除
        let bar = document.querySelector('.batch-delete-bar');
        if (bar) bar.remove();

        bar = document.createElement('div');
        bar.className = 'batch-delete-bar';
        bar.innerHTML = `
            <button class="batch-cancel-btn" title="取消">
                <i class="fas fa-times"></i>
                <span>取消</span>
            </button>
            <span class="batch-count">已选择 0 个会话</span>
            <button class="batch-delete-btn" title="删除所选" disabled>
                <i class="fas fa-trash"></i>
                <span>删除</span>
            </button>
        `;

        // 添加到侧边栏底部
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.appendChild(bar);
        }

        // 绑定事件
        bar.querySelector('.batch-cancel-btn').addEventListener('click', () => {
            this.exitBatchSelectMode();
        });

        bar.querySelector('.batch-delete-btn').addEventListener('click', () => {
            this.batchDeleteSessions();
        });
    }

    // 隐藏批量删除栏
    hideBatchDeleteBar() {
        const bar = document.querySelector('.batch-delete-bar');
        if (bar) {
            bar.classList.add('hiding');
            setTimeout(() => bar.remove(), 300);
        }
    }

    // 更新批量删除栏
    updateBatchDeleteBar() {
        const bar = document.querySelector('.batch-delete-bar');
        if (!bar) return;

        const count = this.selectedSessions.size;
        bar.querySelector('.batch-count').textContent = `已选择 ${count} 个会话`;

        const deleteBtn = bar.querySelector('.batch-delete-btn');
        deleteBtn.disabled = count === 0;
    }

    // 批量删除会话
    async batchDeleteSessions() {
        const count = this.selectedSessions.size;
        if (count === 0) return;

        // 确认删除
        if (!confirm(`确定要删除选中的 ${count} 个会话吗？此操作不可恢复。`)) {
            return;
        }

        const sessionIds = Array.from(this.selectedSessions);
        let successCount = 0;
        let failCount = 0;

        // 显示加载状态
        const deleteBtn = document.querySelector('.batch-delete-btn');
        if (deleteBtn) {
            deleteBtn.disabled = true;
            deleteBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>删除中...</span>';
        }

        // 逐个删除（可以改为批量API如果后端支持）
        for (const sessionId of sessionIds) {
            try {
                const response = await this.apiCall('/chat/sessions', {
                    method: 'DELETE',
                    body: { session_id: sessionId }
                });

                if (response.success) {
                    successCount++;
                    // 从列表中移除
                    const sessionItem = document.querySelector(`.session-item[data-session-id="${sessionId}"]`);
                    if (sessionItem) {
                        sessionItem.remove();
                    }
                    // 如果删除的是当前会话
                    if (this.currentSession && this.currentSession.id == sessionId) {
                        this.currentSession = null;
                        document.getElementById('currentSessionTitle').textContent = '选择或创建新对话';
                        document.getElementById('editTitleBtn').style.display = 'none';
                        this.showWelcomeMessage();
                    }
                } else {
                    failCount++;
                }
            } catch (error) {
                failCount++;
            }
        }

        // 退出批量选择模式
        this.exitBatchSelectMode();

        // 显示结果
        if (failCount === 0) {
            this.showNotification(`成功删除 ${successCount} 个会话`, 'success');
        } else {
            this.showNotification(`删除完成：成功 ${successCount} 个，失败 ${failCount} 个`, 'warning');
        }
    }

    // 格式化会话时间显示
    formatSessionTime(dateStr) {
        if (!dateStr) return '';

        const parseDate = (value) => {
            if (value instanceof Date) {
                return value;
            }

            let parsed = new Date(value);
            if (!Number.isNaN(parsed.getTime())) {
                return parsed;
            }

            if (typeof value === 'string') {
                const normalized = value.replace(' ', 'T');
                parsed = new Date(normalized);
                if (!Number.isNaN(parsed.getTime())) {
                    return parsed;
                }

                const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
                if (match) {
                    return new Date(
                        Number(match[1]),
                        Number(match[2]) - 1,
                        Number(match[3]),
                        Number(match[4]),
                        Number(match[5]),
                        Number(match[6] || 0)
                    );
                }
            }

            return null;
        };

        const date = parseDate(dateStr);
        if (!date || Number.isNaN(date.getTime())) {
            return '';
        }

        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const oneDayMs = 1000 * 60 * 60 * 24;

        // 兼容时区偏差：未来时间不显示“负几天前”
        if (diffMs < 0) {
            // 轻微未来偏差（常见于时区/服务器时间差），显示为今天时间
            if (Math.abs(diffMs) <= oneDayMs) {
                return `今天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
            }
            // 异常未来时间，兜底显示具体日期
            return `${date.getMonth() + 1}/${date.getDate()}`;
        }

        const diffDays = Math.floor(diffMs / oneDayMs);

        if (diffDays === 0) {
            // 今天，显示时间
            return `今天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
        } else if (diffDays === 1) {
            return '昨天';
        } else if (diffDays < 7) {
            return `${diffDays}天前`;
        } else {
            return `${date.getMonth() + 1}/${date.getDate()}`;
        }
    }

    // 生成渐进渲染参数（长度越长，步进越大）
    getProgressiveRenderConfig(textLength) {
        if (textLength > 2200) return { step: 20, delay: 1 };
        if (textLength > 1400) return { step: 14, delay: 2 };
        if (textLength > 800) return { step: 10, delay: 3 };
        if (textLength > 400) return { step: 6, delay: 4 };
        if (textLength > 200) return { step: 4, delay: 5 };
        return { step: 2, delay: 8 };
    }

    // 非流式场景下，前端做渐进输出，避免“整段瞬间弹出”
    async addAssistantMessageProgressively(message) {
        const chatMessages = document.getElementById('chatMessages');
        if (!chatMessages) {
            this.addMessageToUI(message);
            return;
        }

        const welcomeMessage = chatMessages.querySelector('.welcome-message');
        if (welcomeMessage) {
            welcomeMessage.remove();
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai';

        let thinkingHtml = '';
        if (message.thinking_content && message.has_thinking) {
            const thinkingId = `thinking-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            thinkingHtml = `
                <div class="thinking-section" id="${thinkingId}">
                    <div class="thinking-header" onclick="app.toggleThinkingContent('${thinkingId}')">
                        <i class="fas fa-brain thinking-icon"></i>
                        <span class="thinking-label">AI 思考过程</span>
                        <i class="fas fa-chevron-down thinking-toggle"></i>
                    </div>
                    <div class="thinking-body" style="display: none;">
                        <div class="thinking-text">${this.escapeHtml(message.thinking_content)}</div>
                    </div>
                </div>
            `;
        }

        messageDiv.innerHTML = `
            <div class="message-avatar avatar-ai">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 8V4H8"></path>
                    <rect width="16" height="12" x="4" y="8" rx="2"></rect>
                    <path d="M2 14h2"></path>
                    <path d="M20 14h2"></path>
                    <path d="M15 13v2"></path>
                    <path d="M9 13v2"></path>
                </svg>
            </div>
            <div class="message-bubble bubble-ai">
                ${thinkingHtml}
                <div class="streaming-text"></div>
                ${message.user_stopped ? '<div class="response-interrupted" role="status">已暂停生成，已保留当前回复。</div>' : (message.partial_response ? '<div class="response-interrupted" role="status">连接中断，已保留收到的回复。</div>' : '')}
            </div>
        `;

        chatMessages.appendChild(messageDiv);
        const streamEl = messageDiv.querySelector('.streaming-text');
        const finalContent = String(message.content || '');

        // HTML内容（如图片块）不做逐字动画，直接渲染
        const contentWithoutCodeBlocks = finalContent.replace(/```[\s\S]*?```/g, '');
        const isHtmlContent = contentWithoutCodeBlocks.includes('<div class="generated-image">') ||
            contentWithoutCodeBlocks.includes('<img src="data:') ||
            contentWithoutCodeBlocks.includes('<div class="') ||
            contentWithoutCodeBlocks.includes('<img ') ||
            contentWithoutCodeBlocks.includes('<p class="') ||
            contentWithoutCodeBlocks.includes('<span class="');

        if (isHtmlContent || !streamEl || this.hasRichMarkup(finalContent)) {
            if (streamEl) {
                streamEl.innerHTML = isHtmlContent && !this.hasRichMarkup(finalContent) ? this.sanitizeAssistantHtml(finalContent) : this.formatMessageText(finalContent);
            }
            this.scrollToBottom();
            setTimeout(() => this.renderMathFormulas(), 10);
            return;
        }

        const { step, delay } = this.getProgressiveRenderConfig(finalContent.length);
        for (let i = 0; i < finalContent.length; i += step) {
            streamEl.textContent = finalContent.slice(0, i + step);
            if (i % (step * 4) === 0) {
                this.scrollToBottom();
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }

        streamEl.innerHTML = this.formatMessageText(finalContent);
        this.scrollToBottom();
        setTimeout(() => this.renderMathFormulas(), 10);
    }

    // 流式完成后，向后端校准最新 assistant 消息，避免前端解析异常导致的截断
    async reconcileStreamResponseWithServer(sessionId, response, snapshot = null) {
        if (!this.currentUser || !response || !response.success || !/^[1-9]\d*$/.test(String(sessionId))) {
            return response;
        }

        try {
            const latestResp = await this.apiCall(`/chat/messages?session_id=${sessionId}&limit=12&offset=0`);
            if (!latestResp.success || !Array.isArray(latestResp.messages) || latestResp.messages.length === 0) {
                return response;
            }

            const localContent = typeof response.content === 'string' ? response.content : '';
            const latestAssistant = [...latestResp.messages].reverse().find(msg =>
                msg &&
                msg.role === 'assistant' &&
                typeof msg.content === 'string' &&
                msg.content.length > 0 &&
                this.isAssistantMessageNewerThanSnapshot(msg, snapshot) &&
                // A completed stream may arrive before its DB save. Only a
                // matching continuation can repair that request's answer.
                localContent !== '' && msg.content.startsWith(localContent)
            );

            if (!latestAssistant) {
                return response;
            }

            if (latestAssistant.content.length > localContent.length) {
                response.content = latestAssistant.content;
            }

            if (!response.thinking_content && typeof latestAssistant.thinking_content === 'string' && latestAssistant.thinking_content.length > 0) {
                response.thinking_content = latestAssistant.thinking_content;
                response.has_thinking = true;
            }
        } catch (e) {
            // 校准失败不影响主流程
        }

        return response;
    }

    captureAssistantRecoverySnapshot() {
        const assistantMessages = Array.isArray(this.allMessages)
            ? this.allMessages.filter(msg => msg && msg.role === 'assistant')
            : [];
        const lastAssistant = assistantMessages.length > 0
            ? assistantMessages[assistantMessages.length - 1]
            : null;

        return {
            requestedAtMs: Date.now(),
            lastAssistantIdRaw: lastAssistant && lastAssistant.id != null ? String(lastAssistant.id) : '',
            lastAssistantCreatedAt: lastAssistant && lastAssistant.created_at ? String(lastAssistant.created_at) : '',
            lastAssistantContent: lastAssistant && typeof lastAssistant.content === 'string'
                ? lastAssistant.content
                : ''
        };
    }

    isAssistantMessageNewerThanSnapshot(message, snapshot) {
        if (!message || message.role !== 'assistant') {
            return false;
        }

        if (!snapshot) {
            return true;
        }

        const messageIdRaw = message.id != null ? String(message.id) : '';
        if (messageIdRaw && snapshot.lastAssistantIdRaw) {
            const messageIdNum = Number(messageIdRaw);
            const snapshotIdNum = Number(snapshot.lastAssistantIdRaw);

            if (Number.isFinite(messageIdNum) && Number.isFinite(snapshotIdNum)) {
                return messageIdNum > snapshotIdNum;
            } else if (messageIdRaw !== snapshot.lastAssistantIdRaw) {
                return true;
            } else {
                return false;
            }
        }

        const messageCreatedAtMs = message.created_at ? Date.parse(message.created_at) : NaN;
        const snapshotCreatedAtMs = snapshot.lastAssistantCreatedAt ? Date.parse(snapshot.lastAssistantCreatedAt) : NaN;

        if (Number.isFinite(messageCreatedAtMs) && Number.isFinite(snapshotCreatedAtMs)) {
            if (messageCreatedAtMs > snapshotCreatedAtMs) {
                return true;
            }
            if (messageCreatedAtMs < snapshotCreatedAtMs) {
                return false;
            }
        } else if (
            Number.isFinite(messageCreatedAtMs) &&
            Number.isFinite(snapshot.requestedAtMs) &&
            messageCreatedAtMs >= snapshot.requestedAtMs - 5000
        ) {
            return true;
        }

        const content = typeof message.content === 'string' ? message.content : '';
        if (snapshot.lastAssistantContent && content) {
            return content !== snapshot.lastAssistantContent;
        }

        return !snapshot.lastAssistantIdRaw && !snapshot.lastAssistantCreatedAt && !snapshot.lastAssistantContent;
    }

    buildAssistantResponseFromHistoryMessage(message, extra = {}) {
        const thinkingContent = typeof message?.thinking_content === 'string' && message.thinking_content.trim() !== ''
            ? message.thinking_content
            : null;

        return {
            success: true,
            content: String(message?.content || ''),
            webchat_ui: this.webChatUi(message),
            media_job: window.WawaMedia?.getMeta(message) || null,
            thinking_content: thinkingContent,
            has_thinking: !!(thinkingContent || message?.has_thinking),
            had_live_stream: false,
            live_chunk_count: 0,
            is_proxy: !!message?.is_proxy,
            ...extra
        };
    }

    async recoverAssistantMessageFromServer(sessionId, snapshot, options = {}) {
        if (!this.currentUser || !/^[1-9]\d*$/.test(String(sessionId))) {
            return null;
        }

        const attempts = Number.isInteger(options.attempts) ? options.attempts : 4;
        const delayMs = Number.isInteger(options.delayMs) ? options.delayMs : 450;
        const limit = Number.isInteger(options.limit) ? options.limit : 20;

        for (let attempt = 0; attempt < attempts; attempt++) {
            try {
                const latestResp = await this.apiCall(`/chat/messages?session_id=${sessionId}&limit=${limit}&offset=0`);
                if (latestResp.success && Array.isArray(latestResp.messages) && latestResp.messages.length > 0) {
                    const recoveredMessage = [...latestResp.messages]
                        .reverse()
                        .find(msg =>
                            msg &&
                            typeof msg.content === 'string' &&
                            msg.content.trim() !== '' &&
                            this.isAssistantMessageNewerThanSnapshot(msg, snapshot)
                        );

                    if (recoveredMessage) {
                        return this.buildAssistantResponseFromHistoryMessage(recoveredMessage, {
                            recovered_from_history: true
                        });
                    }
                }
            } catch (e) {
                // 恢复失败时静默重试，不影响主流程
            }

            if (attempt < attempts - 1) {
                await new Promise(resolve => setTimeout(resolve, delayMs));
            }
        }

        return null;
    }

    async recoverFailedSendWithoutReload(sessionId, snapshot, sendRevision, requestUser) {
        // A delayed recovery must never replace a different session, account,
        // newer request, or a reply already delivered to the current page.
        const canRecover = () => requestUser && this.currentUser === requestUser &&
            this.currentSession && String(this.currentSession.id) === String(sessionId) &&
            this._messageSendRevision === sendRevision && !this.isLoading &&
            !(Array.isArray(this.allMessages) && this.allMessages.some(message =>
                message && typeof message.content === 'string' && message.content.trim() !== '' &&
                this.isAssistantMessageNewerThanSnapshot(message, snapshot)));
        if (!canRecover()) return false;

        try {
            const recovered = await this.recoverAssistantMessageFromServer(sessionId, snapshot, { attempts: 1 });
            if (!canRecover() || !recovered || !recovered.success ||
                typeof recovered.content !== 'string' || recovered.content.trim() === '') {
                return false;
            }
            const assistantMessage = {
                role: 'assistant',
                content: recovered.content,
                webchat_ui: recovered.webchat_ui || null,
                media_job: recovered.media_job || null,
                thinking_content: recovered.thinking_content || null,
                has_thinking: !!recovered.has_thinking,
                is_proxy: !!recovered.is_proxy,
                created_at: new Date().toISOString()
            };
            this.addMessageToUI(assistantMessage);
            this.allMessages.push(assistantMessage);
            this.scrollToBottom();
            this.showNotification('已恢复收到的回复', 'success', 2000);
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * 更新会话元信息（标题和图标）
     * 仅在第一条消息时执行
     */
    async updateSessionMetaIfNeeded(message, model, response, searchChecked, expectedSessionId = null) {
        // 异步请求期间用户可能切换或删除会话。固定本次操作的会话，
        // 避免 currentSession 被置空后继续读取 .id。
        const session = this.currentSession;
        if (!session || session.id == null) {
            return;
        }
        const sessionId = session.id;
        if (expectedSessionId != null && String(sessionId) !== String(expectedSessionId)) {
            return;
        }

        // 检查是否需要更新（只有标题是"新对话"或空时才更新）
        const currentTitle = session.title;

        if (currentTitle && currentTitle !== '新对话' && currentTitle !== 'New Chat') {
            return;
        }

        // 确定图标类型
        let iconType = 'chat'; // 默认对话图标

        // 1. 检查是否是图片生成（检查实际使用的模型或路由目标）
        const actualModel = response.routed_model || response.model || model;
        if (actualModel && (actualModel.includes('wawa-image') || actualModel.includes('flux'))) {
            iconType = 'image';
        }
        // 2. 检查是否开启了联网搜索
        else if (searchChecked) {
            iconType = 'search';
        }
        // 3. 检查是否是智能路由到高分模型（5分及以上）
        else if (response.is_auto_routed && response.route_info && response.route_info.score >= 5) {
            iconType = 'smart';
        }

        // 生成标题（从用户消息提取前50个字符）
        let newTitle = message.trim();
        if (newTitle.length > 50) {
            newTitle = newTitle.substring(0, 50) + '...';
        }
        // 移除换行符
        newTitle = newTitle.replace(/[\r\n]+/g, ' ');

        // 更新本地状态
        session.title = newTitle;
        session.icon_type = iconType;

        // 更新UI中的会话标题显示
        const titleEl = document.getElementById('currentSessionTitle');
        if (titleEl) {
            titleEl.textContent = newTitle;
        }

        // 更新会话列表中的对应项
        const sessionItem = document.querySelector(`.session-item[data-session-id="${sessionId}"]`);
        if (sessionItem) {
            const titleEl = sessionItem.querySelector('.session-title');
            if (titleEl) titleEl.textContent = newTitle;

            // 更新图标
            const iconEl = sessionItem.querySelector('.session-icon');
            if (iconEl) {
                const iconConfig = {
                    'chat': { icon: '💬', color: 'session-icon-purple' },
                    'image': { icon: '🎨', color: 'session-icon-cyan' },
                    'search': { icon: '🌐', color: 'session-icon-yellow' },
                    'smart': { icon: '💡', color: 'session-icon-pink' }
                };
                const config = iconConfig[iconType] || iconConfig['chat'];
                iconEl.textContent = config.icon;
                iconEl.className = 'session-icon ' + config.color;
            }
        }

        // 异步调用API更新服务器端（不阻塞UI）
        if (this.currentUser) {
            // 登录用户更新服务器
            try {
                await this.apiCall('/chat/session/meta', {
                    method: 'POST',
                    body: {
                        session_id: sessionId,
                        title: newTitle,
                        icon_type: iconType
                    }
                });
            } catch (e) {
                console.warn('更新会话元信息失败:', e);
            }
        } else if (typeof anonymousStorage !== 'undefined') {
            // 匿名用户更新LocalStorage
            anonymousStorage.updateSessionMeta(sessionId, newTitle, iconType);
        }
    }

    // 绑定会话菜单事件
    bindSessionMenuEvents() {
        // 菜单按钮点击
        document.querySelectorAll('.session-menu-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const sessionId = btn.dataset.sessionId;
                const dropdown = document.getElementById('sessionDropdown' + sessionId);
                const sessionItem = btn.closest('.session-item');

                // 关闭其他所有下拉
                document.querySelectorAll('.session-dropdown.open').forEach(d => {
                    if (d !== dropdown) {
                        d.classList.remove('open');
                        d.closest('.session-item').classList.remove('dropdown-open');
                    }
                });

                // 切换当前下拉
                const isOpen = dropdown.classList.toggle('open');
                if (isOpen) {
                    sessionItem.classList.add('dropdown-open');
                } else {
                    sessionItem.classList.remove('dropdown-open');
                }
            });
        });

        // 下拉菜单项点击
        document.querySelectorAll('.session-dropdown-item').forEach(item => {
            item.addEventListener('click', async (e) => {
                e.stopPropagation();
                const action = item.dataset.action;
                const sessionId = item.dataset.sessionId;
                const sessionItem = item.closest('.session-item');
                const sessionTitle = sessionItem.querySelector('.session-title').textContent;

                // 关闭下拉
                item.closest('.session-dropdown').classList.remove('open');
                sessionItem.classList.remove('dropdown-open');

                switch (action) {
                    case 'rename':
                        const newName = prompt('输入新名称:', sessionTitle);
                        if (newName && newName.trim() !== '') {
                            await this.renameSession(sessionId, newName.trim());
                        }
                        break;
                    case 'delete':
                        if (confirm('确定删除会话 "' + sessionTitle + '"?')) {
                            await this.deleteSession(sessionId);
                        }
                        break;
                }
            });
        });

        // 点击外部关闭下拉
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.session-menu-btn') && !e.target.closest('.session-dropdown')) {
                document.querySelectorAll('.session-dropdown.open').forEach(d => {
                    d.classList.remove('open');
                    const sessionItem = d.closest('.session-item');
                    if (sessionItem) sessionItem.classList.remove('dropdown-open');
                });
            }
        });
    }

    // 重命名会话
    async renameSession(sessionId, newTitle) {
        try {
            const response = await this.apiCall(`/chat/sessions/${sessionId}`, {
                method: 'PUT',
                body: { title: newTitle }
            });

            if (response.success) {
                // 更新会话列表中的标题
                const sessionItem = document.querySelector(`[data-session-id="${sessionId}"]`);
                if (sessionItem) {
                    sessionItem.querySelector('.session-title').textContent = newTitle;
                }
                // 如果是当前会话，也更新标题显示
                if (this.currentSession && this.currentSession.id == sessionId) {
                    this.currentSession.title = newTitle;
                    document.getElementById('currentSessionTitle').textContent = newTitle;
                }
                this.showNotification('会话已重命名', 'success');
            } else {
                this.showNotification('重命名失败: ' + (response.message || ''), 'error');
            }
        } catch (error) {
            this.showNotification('重命名失败', 'error');
        }
    }

    async createNewSession() {
        // 匿名用户使用LocalStorage
        if (!this.currentUser && typeof anonymousStorage !== 'undefined') {
            const session = anonymousStorage.createSession('新对话');
            if (session) {
                this.currentSession = session;
                this.currentSession.messages = [];
                this.allMessages = [];
                this.messagesOffset = 0;
                this.messagesHasMore = false;
                this.messagesLoading = false;
                this._sessionLoadSeq = (this._sessionLoadSeq || 0) + 1;

                // 更新UI
                document.getElementById('currentSessionTitle').textContent = session.title;
                // 清空聊天消息区域
                const chatMessages = document.getElementById('chatMessages');
                if (chatMessages) {
                    chatMessages.innerHTML = '';
                }
                this.showWelcomeMessage();
                this.loadSessions(); // 刷新会话列表

                return;
            } else {
                this.showNotification('创建会话失败', 'error');
                return;
            }
        }

        // 已登录用户使用API
        // 立即创建临时会话对象并更新UI
        const tempSession = {
            id: 'temp-' + Date.now(), // 临时ID
            title: '新对话',
            messages: [],
            isTemp: true // 标记为临时会话
        };

        // 立即清空旧会话消息与分页状态，避免残留的深度研究任务或 messagesHasMore=true 污染新会话
        this.allMessages = [];
        this.messagesOffset = 0;
        this.messagesHasMore = false;
        this.messagesLoading = false;
        this._sessionLoadSeq = (this._sessionLoadSeq || 0) + 1;
        // 立即更新UI
        this.selectSession(tempSession);
        this.addTempSessionToList(tempSession);

        // 【修复】手动清空聊天区域并显示欢迎消息（因为isTemp会跳过加载消息）
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            chatMessages.innerHTML = '';
        }
        this.showWelcomeMessage();

        const createTask = (async () => {
            try {
                const response = await this.apiCall('/chat/sessions', {
                    method: 'POST',
                    body: { title: '新对话' }
                });

                if (response.success) {
                    const realSession = {
                        id: response.session_id,
                        title: response.title,
                        messages: []
                    };

                    // 移除临时会话项
                    this.removeTempSessionFromList(tempSession.id);

                    // 只有用户仍停留在该临时会话时才升级为真实会话，防止中途切换会话后被强制拽回
                    if (this.currentSession && this.currentSession.id === tempSession.id) {
                        this.currentSession = realSession;
                        document.getElementById('currentSessionTitle').textContent = realSession.title;
                    }

                    // 后台刷新会话列表，不阻塞首条消息立刻发送上屏
                    Promise.resolve(this.updateSessionListOnly()).then(() => {
                        if (this.currentSession && this.currentSession.id === realSession.id) {
                            this.highlightCurrentSession(realSession.id);
                        }
                    }).catch(() => {});
                    return realSession;
                } else {
                    this.removeTempSessionFromList(tempSession.id);
                    if (this.currentSession && this.currentSession.id === tempSession.id) {
                        this.currentSession = null;
                    }
                    this.showNotification('创建会话失败: ' + (response.message || ''), 'error');
                    return null;
                }
            } catch (error) {
                this.removeTempSessionFromList(tempSession.id);
                if (this.currentSession && this.currentSession.id === tempSession.id) {
                    this.currentSession = null;
                }
                this.showNotification('创建会话失败', 'error');
                return null;
            }
        })();
        this._pendingCreateSessionPromise = createTask;
        try {
            await createTask;
        } finally {
            if (this._pendingCreateSessionPromise === createTask) {
                this._pendingCreateSessionPromise = null;
            }
        }
    }

    // 添加临时会话到列表
    addTempSessionToList(session) {
        const sessionList = document.getElementById('sessionList');
        const sessionItem = document.createElement('div');
        sessionItem.className = 'session-item active';
        sessionItem.dataset.sessionId = session.id;
        sessionItem.dataset.isTemp = 'true';
        sessionItem.title = session.title;

        sessionItem.innerHTML = `
            <div class="session-icon session-icon-purple">✨</div>
            <div class="session-info">
                <span class="session-title">${this.escapeHtml(session.title || '')}</span>
                <span class="session-time">刚刚</span>
            </div>
            <div class="session-loading">
                <i class="fas fa-spinner fa-spin"></i>
            </div>
            <!-- 会话预览提示 -->
            <div class="session-preview">
                <div class="session-preview-content">正在创建...</div>
            </div>
        `;

        // 添加到列表顶部
        sessionList.insertBefore(sessionItem, sessionList.firstChild);

        // 移除其他会话的active状态
        document.querySelectorAll('.session-item').forEach(item => {
            if (item !== sessionItem) {
                item.classList.remove('active');
            }
        });
    }

    // 移除临时会话
    removeTempSessionFromList(sessionId) {
        const sessionItem = document.querySelector(`[data-session-id="${sessionId}"]`);
        if (sessionItem && sessionItem.dataset.isTemp === 'true') {
            sessionItem.remove();
        }
    }

    async selectSession(session) {
        window.WawaResearch?.sessionChanged(session);
        if (!session || session.id == null) {
            return;
        }

        // ⚠️ 重要：在更新 currentSession 之前先保存旧的 session id
        const previousSessionId = this.currentSession ? this.currentSession.id : null;

        // 在移动端，如果点击的是同一个会话且已有消息，直接返回
        if (this.isMobile && previousSessionId === session.id) {
            const chatMessages = document.getElementById('chatMessages');
            const hasMessages = chatMessages.querySelectorAll('.message:not(.welcome-message)').length > 0;

            if (hasMessages) {
                // 关闭侧边栏即可
                this.closeMobileSidebar();
                return;
            }
        }

        // 更新当前会话并递增加载序号，使任何早先未返回的 loadMessages 立即失效，杜绝串会话
        this.currentSession = session;
        this.currentSessionCompaction = null;
        this._sessionLoadSeq = (this._sessionLoadSeq || 0) + 1;

        // 更新UI
        document.getElementById('currentSessionTitle').textContent = session.title;
        document.getElementById('editTitleBtn').style.display = 'flex';

        // 高亮当前会话
        document.querySelectorAll('.session-item').forEach(item => {
            item.classList.remove('active');
        });
        const currentItem = document.querySelector(`[data-session-id="${session.id}"]`);
        if (currentItem) {
            currentItem.classList.add('active');
        }

        // 移动端自动关闭侧边栏
        this.closeMobileSidebar();

        // 检查是否是临时会话，临时会话没有历史消息，直接关闭分页加载标志
        if (session.isTemp) {
            this.messagesOffset = 0;
            this.messagesHasMore = false;
            this.messagesLoading = false;
            this.allMessages = [];
            return;
        }

        // 显示加载中提示
        this.showLoadingMessages();

        // 加载消息
        await this.loadMessages(session.id);
    }

    // 编辑会话标题
    async editSessionTitle() {
        const session = this.currentSession;
        if (!session || session.id == null) {
            this.showNotification('请先选择一个会话', 'error');
            return;
        }

        const sessionId = session.id;
        const currentTitle = session.title;
        const newTitle = prompt('请输入新的会话标题:', currentTitle);

        if (newTitle && newTitle.trim() !== '' && newTitle !== currentTitle) {
            try {
                const response = await this.apiCall(`/chat/session`, {
                    method: 'PUT',
                    body: {
                        session_id: sessionId,
                        title: newTitle.trim()
                    }
                });

                if (response.success) {
                    // 仅更新发起请求时的会话，避免切换会话后误改标题。
                    session.title = newTitle.trim();
                    if (this.currentSession && String(this.currentSession.id) === String(sessionId)) {
                        document.getElementById('currentSessionTitle').textContent = newTitle.trim();
                    }

                    // 重新加载会话列表以显示更新
                    this.loadSessions();

                    this.showNotification('会话标题已更新', 'success');
                } else {
                    this.showNotification(response.message || '更新标题失败', 'error');
                }
            } catch (error) {
                this.showNotification('更新标题失败: ' + error.message, 'error');
            }
        }
    }

    async loadMessages(sessionId, reset = true) {
        // 重置分页状态
        if (reset) {
            this.messagesOffset = 0;
            this.messagesHasMore = true;
            this.allMessages = [];
        }

        // 匿名用户从LocalStorage加载
        if ((!this.currentUser || String(sessionId).startsWith('anon_')) && typeof anonymousStorage !== 'undefined') {
            const messages = anonymousStorage.getMessages(sessionId);
            this.allMessages = messages;
            this.messagesHasMore = false; // LocalStorage 不分页
            if (messages.length > 0) {
                this.renderMessages(messages);
            } else {
                this.showWelcomeMessage();
            }
            const lastUserIndex = messages.map(m => m.role).lastIndexOf('user');
            const pendingUser = messages[lastUserIndex];
            if (pendingUser?.request_id && !messages.slice(lastUserIndex + 1).some(m => m.role === 'assistant')) {
                const recovered = await window.WawaMedia?.recover(pendingUser.request_id);
                if (recovered?.media_job && !this.currentUser && String(this.currentSession?.id) === String(sessionId)) {
                    const reply = {role: 'assistant', content: recovered.content, media_job: recovered.media_job, request_id: pendingUser.request_id, created_at: new Date().toISOString()};
                    if (!this.allMessages.some(m => m.role === 'assistant' && m.request_id === pendingUser.request_id)) {
                        anonymousStorage.addMessage(sessionId, reply); this.allMessages.push(reply); this.addMessageToUI(reply);
                    }
                }
            }
            return;
        }

        if (!/^[1-9]\d*$/.test(String(sessionId))) return;
        const requestUser = this.currentUser;
        const loadSeq = reset ? (this._sessionLoadSeq = (this._sessionLoadSeq || 0) + 1) : (this._sessionLoadSeq || 0);
        // 已登录用户从API加载
        try {
            this.messagesLoading = true;
            const response = await this.apiCall(`/chat/messages?session_id=${sessionId}&limit=${this.messagesLimit}&offset=${this.messagesOffset}`);
            if (loadSeq !== this._sessionLoadSeq || this.currentUser !== requestUser || String(this.currentSession?.id) !== String(sessionId)) return;
            if (response.success) {
                if (reset) {
                    this.currentSessionCompaction = response.compaction || null;
                }
                const newMessages = response.messages || [];

                // 保险去重：同时按数据库 id 与 (role + 内容前缀) 匹配，防止本地新发消息(无id)与后端重拉消息重复显示
                const dedupeKey = (msg) => {
                    if (msg && (msg.id !== undefined && msg.id !== null)) {
                        return `id:${msg.id}`;
                    }
                    const role = msg && msg.role ? msg.role : 'unknown';
                    const content = msg && typeof msg.content === 'string' ? msg.content.trim().slice(0, 160) : '';
                    return `content:${role}:${content}`;
                };
                const contentKey = (msg) => {
                    const role = msg && msg.role ? msg.role : 'unknown';
                    const content = msg && typeof msg.content === 'string' ? msg.content.trim().slice(0, 160) : '';
                    return `content:${role}:${content}`;
                };

                const existingKeys = new Set();
                const existingLocalContentKeys = new Set();
                this.allMessages.forEach(msg => {
                    existingKeys.add(dedupeKey(msg));
                    if (msg && (msg.id === undefined || msg.id === null)) {
                        existingLocalContentKeys.add(contentKey(msg));
                    }
                });
                const uniqueNewMessages = reset
                    ? newMessages
                    : newMessages.filter(msg => !existingKeys.has(dedupeKey(msg)) && !existingLocalContentKeys.has(contentKey(msg)));

                // 检查是否还有更多历史消息
                this.messagesHasMore = newMessages.length >= this.messagesLimit;

                if (reset) {
                    // 首次加载：消息按时间倒序返回，需要反转显示
                    this.allMessages = uniqueNewMessages;
                } else {
                    // 加载更多：将历史消息添加到前面
                    this.allMessages = [...uniqueNewMessages, ...this.allMessages];
                    // 返回了数据但全是重复，说明已经到头或排序抖动，直接停止继续上拉
                    if (newMessages.length > 0 && uniqueNewMessages.length === 0) {
                        this.messagesHasMore = false;
                    }
                }

                this.messagesOffset += newMessages.length;

                if (this.allMessages.length > 0) {
                    this.renderMessages(this.allMessages, !reset);
                } else {
                    this.showWelcomeMessage();
                    if (reset && this.currentSessionCompaction) {
                        this.renderCompactionBanner(document.getElementById('chatMessages'), this.currentSessionCompaction);
                    }
                }
            } else {
                // 如果加载失败，显示欢迎消息
                if (reset) {
                    this.showWelcomeMessage();
                }
            }
        } catch (error) {
            // 匿名用户不显示错误
            if (this.currentUser) {
                this.showNotification('加载消息失败', 'error');
            }
            // 加载失败时也显示欢迎消息
            if (reset) {
                this.showWelcomeMessage();
            }
        } finally {
            this.messagesLoading = false;
        }
    }

    // 加载更多历史消息
    async loadMoreMessages() {
        if (this.messagesLoading || !this.messagesHasMore || !this.currentSession) return;
        const sessionId = this.currentSession.id;
        if (sessionId == null) return;

        const chatMessages = document.getElementById('chatMessages');
        const previousScrollHeight = chatMessages.scrollHeight;

        // 显示加载指示器
        const loadingIndicator = document.createElement('div');
        loadingIndicator.className = 'messages-loading-more';
        loadingIndicator.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 加载历史消息...';
        chatMessages.insertBefore(loadingIndicator, chatMessages.firstChild);

        await this.loadMessages(sessionId, false);

        // 移除加载指示器
        if (loadingIndicator.parentNode) {
            loadingIndicator.remove();
        }

        // 保持滚动位置（让用户看到之前看的消息）
        const newScrollHeight = chatMessages.scrollHeight;
        chatMessages.scrollTop = newScrollHeight - previousScrollHeight;

        // 没有更多时移除提示，避免“还能继续上滑”的误导感
        if (!this.messagesHasMore) {
            const hint = chatMessages.querySelector('.load-more-hint');
            if (hint) {
                hint.remove();
            }
        }
    }

    renderMessages(messages, isPrepend = false) {
        const chatMessages = document.getElementById('chatMessages');
        // 向上加载更多历史消息时，保留当前会话中存活的交互式深度研究计划卡片，绝不清空销毁
        const preservedPlanCards = isPrepend
            ? Array.from(chatMessages.querySelectorAll('.research-plan-message'))
            : [];
        preservedPlanCards.forEach(node => node.remove());

        if (!isPrepend) {
            chatMessages.innerHTML = '';
        }

        // 如果没有消息，显示欢迎消息
        if (!messages || messages.length === 0) {
            if (preservedPlanCards.length > 0) {
                preservedPlanCards.forEach(node => chatMessages.appendChild(node));
                return;
            }
            this.showWelcomeMessage();
            return;
        }

        // 如果还有更多历史消息，显示提示
        if (this.messagesHasMore && !isPrepend) {
            const loadMoreHint = document.createElement('div');
            loadMoreHint.className = 'load-more-hint';
            loadMoreHint.innerHTML = '<i class="fas fa-arrow-up"></i> 向上滚动加载更多历史消息';
            chatMessages.appendChild(loadMoreHint);
        }

        if (isPrepend) {
            // 加载更多历史消息时，需要重新渲染所有消息
            chatMessages.innerHTML = '';

            // 如果还有更多历史消息，显示提示
            if (this.messagesHasMore) {
                const loadMoreHint = document.createElement('div');
                loadMoreHint.className = 'load-more-hint';
                loadMoreHint.innerHTML = '<i class="fas fa-arrow-up"></i> 向上滚动加载更多历史消息';
                chatMessages.appendChild(loadMoreHint);
            }
        }

        if (this.currentSessionCompaction) {
            this.renderCompactionBanner(chatMessages, this.currentSessionCompaction);
        }

        messages.forEach(message => {
            this.addMessageToUI(message);
        });
        preservedPlanCards.forEach(node => chatMessages.appendChild(node));

        if (!isPrepend) {
            this.scrollToBottom(true);
        }

        // 渲染数学公式
        setTimeout(() => {
            this.renderMathFormulas();
        }, 10);
    }

    ensureCompactionStyles() {
        if (document.getElementById('wawa-compaction-styles')) return;
        const style = document.createElement('style');
        style.id = 'wawa-compaction-styles';
        style.textContent = `
            .wawa-compaction-banner {
                margin: 8px auto 14px;
                max-width: 820px;
                width: calc(100% - 16px);
                border-radius: 14px;
                border: 1px solid rgba(0, 0, 0, 0.08);
                background: rgba(248, 250, 252, 0.92);
                backdrop-filter: blur(10px);
                padding: 12px 14px;
                font-size: 13px;
                line-height: 1.5;
                color: #1f2937;
                box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
            }
            .wawa-compaction-banner.is-archived {
                border-color: rgba(245, 158, 11, 0.28);
                background: rgba(255, 251, 235, 0.95);
            }
            .wawa-compaction-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
            }
            .wawa-compaction-title-wrap {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
                flex: 1;
            }
            .wawa-compaction-icon {
                width: 28px;
                height: 28px;
                border-radius: 8px;
                background: rgba(37, 99, 235, 0.1);
                color: #2563eb;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .wawa-compaction-banner.is-archived .wawa-compaction-icon {
                background: rgba(217, 119, 6, 0.12);
                color: #b45309;
            }
            .wawa-compaction-title {
                font-weight: 600;
                color: #111827;
                font-size: 13.5px;
            }
            .wawa-compaction-sub {
                font-size: 12px;
                color: #6b7280;
                margin-top: 1px;
            }
            .wawa-compaction-pill {
                display: inline-flex;
                align-items: center;
                padding: 2px 8px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 500;
                background: rgba(37, 99, 235, 0.08);
                color: #1d4ed8;
                margin-left: 6px;
            }
            .wawa-compaction-actions {
                display: flex;
                align-items: center;
                gap: 6px;
                flex-shrink: 0;
            }
            .wawa-compaction-btn {
                border: 1px solid rgba(0, 0, 0, 0.12);
                background: #ffffff;
                color: #1f2937;
                border-radius: 8px;
                padding: 5px 10px;
                font-size: 12px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.15s ease, border-color 0.15s ease;
            }
            .wawa-compaction-btn:hover {
                background: #f3f4f6;
                border-color: rgba(0, 0, 0, 0.2);
            }
            .wawa-compaction-btn.primary {
                background: #111827;
                border-color: #111827;
                color: #ffffff;
            }
            .wawa-compaction-btn.primary:hover {
                background: #1f2937;
            }
            .wawa-compaction-body {
                display: none;
                margin-top: 10px;
                padding-top: 10px;
                border-top: 1px dashed rgba(0, 0, 0, 0.1);
                font-size: 12.5px;
                color: #374151;
                white-space: pre-wrap;
                word-break: break-word;
                max-height: 320px;
                overflow-y: auto;
            }
            .wawa-compaction-body.open {
                display: block;
            }
            .wawa-compaction-kws {
                display: flex;
                flex-wrap: wrap;
                gap: 5px;
                margin-top: 8px;
            }
            .wawa-compaction-kw {
                font-size: 11px;
                padding: 2px 7px;
                border-radius: 6px;
                background: rgba(15, 23, 42, 0.06);
                color: #4b5563;
            }
            [data-theme="dark"] .wawa-compaction-banner,
            body.dark-mode .wawa-compaction-banner {
                background: rgba(30, 41, 59, 0.88);
                border-color: rgba(255, 255, 255, 0.1);
                color: #e2e8f0;
            }
            [data-theme="dark"] .wawa-compaction-banner.is-archived,
            body.dark-mode .wawa-compaction-banner.is-archived {
                background: rgba(69, 26, 3, 0.45);
                border-color: rgba(251, 191, 36, 0.3);
            }
            [data-theme="dark"] .wawa-compaction-title,
            body.dark-mode .wawa-compaction-title { color: #f8fafc; }
            [data-theme="dark"] .wawa-compaction-sub,
            body.dark-mode .wawa-compaction-sub { color: #94a3b8; }
            [data-theme="dark"] .wawa-compaction-body,
            body.dark-mode .wawa-compaction-body { color: #cbd5e1; border-top-color: rgba(255, 255, 255, 0.1); }
            [data-theme="dark"] .wawa-compaction-btn,
            body.dark-mode .wawa-compaction-btn { background: rgba(15, 23, 42, 0.7); color: #e2e8f0; border-color: rgba(255, 255, 255, 0.15); }
            [data-theme="dark"] .wawa-compaction-btn.primary,
            body.dark-mode .wawa-compaction-btn.primary { background: #3b82f6; border-color: #3b82f6; color: #ffffff; }
        `;
        document.head.appendChild(style);
    }

    formatCompactTokens(n) {
        const v = Number(n) || 0;
        return v >= 1000 ? `${(v / 1000).toFixed(1)}K` : `${v}`;
    }

    renderCompactionBanner(container, meta) {
        if (!container || !meta || typeof meta !== 'object') return;
        const from = meta.compacted_from;
        const to = meta.compacted_to;
        if (!from && !(to && to.latest_session_id)) return;

        this.ensureCompactionStyles();
        container.querySelectorAll('.wawa-compaction-banner').forEach(el => el.remove());

        const insertAnchor = container.querySelector('.load-more-hint');
        const insertNode = (node) => {
            if (insertAnchor && insertAnchor.nextSibling) {
                container.insertBefore(node, insertAnchor.nextSibling);
            } else if (insertAnchor) {
                container.appendChild(node);
            } else {
                container.insertBefore(node, container.firstChild);
            }
        };

        if (to && to.latest_session_id) {
            const banner = document.createElement('div');
            banner.className = 'wawa-compaction-banner is-archived';
            const head = document.createElement('div');
            head.className = 'wawa-compaction-head';
            head.innerHTML = `
                <div class="wawa-compaction-title-wrap">
                    <span class="wawa-compaction-icon" aria-hidden="true">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                    </span>
                    <div>
                        <div class="wawa-compaction-title">此会话已超过 120K 并自动压缩延续至最新会话</div>
                        <div class="wawa-compaction-sub">原对话完整记录已归档，继续发送消息将自动转入最新会话</div>
                    </div>
                </div>
            `;
            const actions = document.createElement('div');
            actions.className = 'wawa-compaction-actions';
            const goBtn = document.createElement('button');
            goBtn.type = 'button';
            goBtn.className = 'wawa-compaction-btn primary';
            goBtn.textContent = '前往最新会话';
            goBtn.addEventListener('click', () => {
                this.jumpToSessionById(to.latest_session_id, to.latest_title || '延续对话');
            });
            actions.appendChild(goBtn);
            head.appendChild(actions);
            banner.appendChild(head);
            insertNode(banner);
            return;
        }

        if (from && from.source_session_id) {
            const banner = document.createElement('div');
            banner.className = 'wawa-compaction-banner';
            const beforeTxt = this.formatCompactTokens(from.before_tokens);
            const afterTxt = this.formatCompactTokens(from.after_tokens);
            const ancestorCount = Array.isArray(from.ancestor_sessions) ? from.ancestor_sessions.length : 1;

            const head = document.createElement('div');
            head.className = 'wawa-compaction-head';
            head.innerHTML = `
                <div class="wawa-compaction-title-wrap">
                    <span class="wawa-compaction-icon" aria-hidden="true">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="m14 10 7-7"/><path d="m3 21 7-7"/></svg>
                    </span>
                    <div>
                        <div class="wawa-compaction-title">已自动压缩上一段长对话<span class="wawa-compaction-pill">${beforeTxt} → ${afterTxt} tokens</span></div>
                        <div class="wawa-compaction-sub">原对话共 ${from.source_message_count || 0} 条记录已保留（历史链 ${ancestorCount} 段），AI 可随时调工具搜索回顾</div>
                    </div>
                </div>
            `;

            const actions = document.createElement('div');
            actions.className = 'wawa-compaction-actions';

            const body = document.createElement('div');
            body.className = 'wawa-compaction-body';
            body.textContent = from.summary || '（无摘要文本）';
            if (Array.isArray(from.recall_keywords) && from.recall_keywords.length > 0) {
                const kwWrap = document.createElement('div');
                kwWrap.className = 'wawa-compaction-kws';
                from.recall_keywords.forEach(kw => {
                    const chip = document.createElement('span');
                    chip.className = 'wawa-compaction-kw';
                    chip.textContent = `# ${kw}`;
                    kwWrap.appendChild(chip);
                });
                body.appendChild(kwWrap);
            }

            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'wawa-compaction-btn';
            toggleBtn.textContent = '查看压缩摘要';
            toggleBtn.addEventListener('click', () => {
                const open = body.classList.toggle('open');
                toggleBtn.textContent = open ? '收起压缩摘要' : '查看压缩摘要';
            });

            const srcBtn = document.createElement('button');
            srcBtn.type = 'button';
            srcBtn.className = 'wawa-compaction-btn';
            srcBtn.textContent = '查看原会话';
            srcBtn.addEventListener('click', () => {
                this.jumpToSessionById(from.source_session_id, from.source_title || `历史会话 #${from.source_session_id}`);
            });

            actions.append(toggleBtn, srcBtn);
            head.appendChild(actions);
            banner.append(head, body);
            insertNode(banner);
        }
    }

    async jumpToSessionById(sessionId, fallbackTitle = '延续对话') {
        const sid = Number(sessionId);
        if (!sid) return;
        let target = (this.allSessions || []).find(s => Number(s.id) === sid);
        if (!target) {
            await this.loadSessions(true);
            target = (this.allSessions || []).find(s => Number(s.id) === sid) || { id: sid, title: fallbackTitle, icon_type: 'chat' };
        }
        await this.selectSession(target);
    }

    applyLiveSessionSwitch(meta, notify = true) {
        if (!meta || !meta.target_session_id) return;
        const targetId = Number(meta.target_session_id);
        if (!targetId) return;
        const targetSession = (meta.target_session && typeof meta.target_session === 'object')
            ? { ...meta.target_session, id: targetId }
            : { id: targetId, title: meta.target_title || '延续对话', icon_type: this.currentSession?.icon_type || 'chat' };

        const alreadySame = this.currentSession && Number(this.currentSession.id) === targetId;
        this.currentSession = targetSession;
        if (this._activeChatTurn) {
            this._activeChatTurn.sessionId = targetId;
        }
        const titleEl = document.getElementById('currentSessionTitle');
        if (titleEl && targetSession.title) {
            titleEl.textContent = targetSession.title;
        }
        document.querySelectorAll('.session-item').forEach(item => item.classList.remove('active'));
        const existingItem = document.querySelector(`[data-session-id="${targetId}"]`);
        if (existingItem) existingItem.classList.add('active');

        if (!alreadySame) {
            Promise.resolve(this.loadSessions(true)).catch(() => {});
            if (notify) {
                const beforeTxt = meta.before_tokens ? this.formatCompactTokens(meta.before_tokens) : '120K+';
                const afterTxt = meta.after_tokens ? this.formatCompactTokens(meta.after_tokens) : '';
                const msg = meta.reason === 'pre_send_120k'
                    ? `上下文已自动压缩（${beforeTxt}${afterTxt ? ' → ' + afterTxt : ''}）并切换至最新会话`
                    : '原会话已自动压缩，已自动切换至最新会话继续对话';
                this.showNotification(msg, 'info', 5000);
            }
        }
    }

    async switchToCompactedSession(targetSession, sourceSessionId, meta = {}) {
        if (!targetSession || !targetSession.id) return;
        const targetId = Number(targetSession.id);
        const stillOnSource = this.currentSession && Number(this.currentSession.id) === Number(sourceSessionId);

        try {
            await this.loadSessions(true);
        } catch (e) {}

        const beforeTxt = meta.before_tokens ? this.formatCompactTokens(meta.before_tokens) : '120K+';
        const afterTxt = meta.after_tokens ? this.formatCompactTokens(meta.after_tokens) : '';
        const ratio = afterTxt ? `（${beforeTxt} → ${afterTxt}）` : '';

        if (stillOnSource && !this.isLoading) {
            const freshSession = (this.allSessions || []).find(s => Number(s.id) === targetId) || targetSession;
            await this.selectSession(freshSession);
            this.showNotification(`上下文已自动压缩${ratio}并切换至最新会话，AI 可随时检索原会话记录`, 'success', 6000);
        } else {
            this.showNotification(`原超长会话已完成压缩${ratio}并生成最新会话「${targetSession.title || '延续对话'}」`, 'info', 5000);
        }
    }

    async handlePostTurnContextCompaction(meta, sourceSessionId) {
        if (!meta || typeof meta !== 'object' || !this.currentUser) return;
        const srcId = Number(meta.source_session_id || sourceSessionId || 0);
        if (!srcId) return;

        if (meta.status === 'completed' && meta.target_session_id) {
            const targetSession = meta.target_session || { id: meta.target_session_id, title: '延续对话', icon_type: 'chat' };
            await this.switchToCompactedSession(targetSession, srcId, meta);
            return;
        }
        if (meta.status !== 'needed') return;

        if (!this._compactingSessions) this._compactingSessions = new Set();
        if (this._compactingSessions.has(srcId)) return;
        this._compactingSessions.add(srcId);

        const estTxt = this.formatCompactTokens(meta.estimated_tokens || 120000);
        this.showNotification(`当前上下文已达 ${estTxt}（超过 120K），正在后台自动压缩并切换至最新会话…`, 'info', 5000);

        try {
            const resp = await fetch('api/context-compact.php', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ session_id: srcId })
            });
            const data = await resp.json().catch(() => null);
            if (resp.ok && data && data.success && data.compacted && data.target_session_id) {
                const targetSession = data.target_session || { id: data.target_session_id, title: '延续对话', icon_type: 'chat' };
                await this.switchToCompactedSession(targetSession, srcId, data);
            }
        } catch (err) {
            console.warn('后台上下文自动压缩请求异常（后台 Worker 将自动兜底完成）:', err);
        } finally {
            this._compactingSessions.delete(srcId);
        }
    }

    // 显示欢迎消息
    showWelcomeMessage() {
        const chatMessages = document.getElementById('chatMessages');
        chatMessages.innerHTML = `
            <div class="welcome-message" id="welcomeMessage">
                <div class="welcome-avatar">
                    <img src="https://image-1.wawacm.com/1769759354449-j2301gsk.png" alt="AI Avatar"
                        onerror="this.style.display='none'; this.parentElement.innerHTML='';">
                </div>
                <h3 class="welcome-title">娃娃AI_wawacm</h3>
                <p class="welcome-subtitle">
                    嘿！我是你的智能AI助手，融合了全球顶尖大模型！<br>
                    问我任何问题，我会用最炫的方式帮你解答！💥
                </p>

                <!-- 功能卡片 -->
                <div class="feature-grid">
                    <div class="feature-card feature-pink">
                        <i class="fas fa-image"></i>
                        <span>图片分析</span>
                    </div>
                    <div class="feature-card feature-cyan">
                        <i class="fas fa-search"></i>
                        <span>网络搜索</span>
                    </div>
                    <div class="feature-card feature-yellow">
                        <i class="fas fa-brain"></i>
                        <span>智能推理</span>
                    </div>
                    <div class="feature-card feature-purple">
                        <i class="fas fa-file-alt"></i>
                        <span>文档处理</span>
                    </div>
                </div>
            </div>
        `;
    }
    /**
                    <div style="margin-top: 20px; padding: 15px; background: rgba(99, 102, 241, 0.1); border-radius: 8px; border-left: 3px solid #6366f1;">
                    <p style="margin: 0; font-size: 14px; color: #6366f1;">
                        <i class="fas fa-lightbulb"></i> <strong>AI绘图功能：</strong>使用命令 
                        <code style="background: rgba(99, 102, 241, 0.2); padding: 2px 6px; border-radius: 4px;">/image 描述</code> 
                        或 
                        <code style="background: rgba(99, 102, 241, 0.2); padding: 2px 6px; border-radius: 4px;">/图片 描述</code>
                        <br>
                        <span style="font-size: 12px; opacity: 0.8;">例如：/image a cute cat 或 /图片 一只可爱的猫</span>
                    </p>
                </div>
    **/

    // 显示加载中消息
    showLoadingMessages() {
        const chatMessages = document.getElementById('chatMessages');
        chatMessages.innerHTML = `
            <div class="welcome-message" id="welcomeMessage">
                <div class="welcome-avatar">
                    <i class="fas fa-spinner fa-spin" style="font-size: 48px; color: var(--neon-pink, #ff6b9d);"></i>
                </div>
                <h3 class="welcome-title">加载消息中...</h3>
                <p class="welcome-subtitle">正在获取历史对话内容 ✨</p>
            </div>
        `;
    }

    // 确保“引用消息预览条”存在
    ensureQuotePreviewContainer() {
        const chatInputContainer = document.querySelector('.chat-input-container');
        const attachmentPreview = document.getElementById('attachmentPreview');
        if (!chatInputContainer || !attachmentPreview) {
            return;
        }

        let quoteBar = document.getElementById('quotePreviewBar');
        if (!quoteBar) {
            quoteBar = document.createElement('div');
            quoteBar.id = 'quotePreviewBar';
            quoteBar.className = 'quote-preview-bar';
            quoteBar.style.display = 'none';
            quoteBar.innerHTML = `
                <div class="quote-preview-main">
                    <span class="quote-preview-label">引用</span>
                    <span class="quote-preview-role" id="quotePreviewRole"></span>
                    <span class="quote-preview-text" id="quotePreviewText"></span>
                </div>
                <button class="quote-preview-close" id="quotePreviewClose" title="取消引用">
                    <i class="fas fa-times"></i>
                </button>
            `;
            chatInputContainer.insertBefore(quoteBar, attachmentPreview);
        }

        const closeBtn = document.getElementById('quotePreviewClose');
        if (closeBtn && !closeBtn.dataset.boundQuoteClose) {
            closeBtn.dataset.boundQuoteClose = '1';
            closeBtn.addEventListener('click', () => this.clearQuotedMessage());
        }
    }

    setQuotedMessage(quotedMessage) {
        if (!quotedMessage || !quotedMessage.content) {
            this.clearQuotedMessage();
            return;
        }

        this.currentQuotedMessage = {
            role: quotedMessage.role === 'assistant' ? 'assistant' : 'user',
            content: String(quotedMessage.content || '').trim()
        };

        this.ensureQuotePreviewContainer();

        const quoteBar = document.getElementById('quotePreviewBar');
        const quoteRole = document.getElementById('quotePreviewRole');
        const quoteText = document.getElementById('quotePreviewText');
        if (!quoteBar || !quoteRole || !quoteText) {
            return;
        }

        quoteRole.textContent = this.currentQuotedMessage.role === 'assistant' ? 'AI' : '用户';
        const previewText = this.currentQuotedMessage.content.replace(/\s+/g, ' ').trim();
        quoteText.textContent = previewText.length > 160 ? previewText.slice(0, 160) + '...' : previewText;
        quoteBar.style.display = 'flex';
        this.updateSendButton();
    }

    clearQuotedMessage() {
        this.currentQuotedMessage = null;
        const quoteBar = document.getElementById('quotePreviewBar');
        if (quoteBar) {
            quoteBar.style.display = 'none';
        }
        this.updateSendButton();
    }

    buildInlineQuotedMessageHtml(quotedMessage) {
        if (!quotedMessage || !quotedMessage.content) {
            return '';
        }

        const roleLabel = quotedMessage.role === 'assistant' ? 'AI' : '用户';
        const text = String(quotedMessage.content || '').replace(/\s+/g, ' ').trim();
        const preview = text.length > 200 ? text.slice(0, 200) + '...' : text;

        return `
            <div class="message-quote-inline">
                <div class="message-quote-role">引用${roleLabel}</div>
                <div class="message-quote-text">${this.escapeHtml(preview)}</div>
            </div>
        `;
    }

    initMessageContextMenu() {
        const chatMessages = document.getElementById('chatMessages');
        if (!chatMessages) {
            return;
        }

        if (!this.messageContextMenuEl) {
            const menu = document.createElement('div');
            menu.id = 'messageContextMenu';
            menu.className = 'message-context-menu';
            menu.style.display = 'none';
            menu.innerHTML = `
                <button type="button" class="message-context-item" data-action="copy">
                    <i class="fas fa-copy"></i>
                    <span>复制</span>
                </button>
                <button type="button" class="message-context-item" data-action="quote">
                    <i class="fas fa-reply"></i>
                    <span>引用</span>
                </button>
            `;
            document.body.appendChild(menu);
            this.messageContextMenuEl = menu;

            menu.addEventListener('click', async (e) => {
                const item = e.target.closest('.message-context-item');
                if (!item || !this._messageContextPayload) {
                    return;
                }

                const action = item.dataset.action;
                const payload = this._messageContextPayload;
                this.hideMessageContextMenu();

                if (action === 'copy') {
                    await this.copyMessageText(payload.text);
                    return;
                }

                if (action === 'quote') {
                    this.setQuotedMessage({
                        role: payload.role,
                        content: payload.text
                    });
                    const messageInput = document.getElementById('messageInput');
                    if (messageInput && !messageInput.disabled) {
                        messageInput.focus();
                    }
                    this.showNotification('已引用这条消息', 'success');
                }
            });
        }

        if (!chatMessages.dataset.boundMessageContextMenu) {
            chatMessages.dataset.boundMessageContextMenu = '1';

            chatMessages.addEventListener('contextmenu', (e) => {
                const messageEl = e.target.closest('.message');
                if (!messageEl) {
                    return;
                }
                e.preventDefault();
                const payload = this.getMessageContextPayload(messageEl);
                if (!payload || !payload.text) {
                    return;
                }
                this.showMessageContextMenu(payload, e.clientX, e.clientY);
            });

            // 移动端长按菜单
            chatMessages.addEventListener('touchstart', (e) => {
                const messageEl = e.target.closest('.message');
                if (!messageEl) {
                    this.clearMessageLongPressTimer();
                    return;
                }

                const touch = e.touches && e.touches[0];
                if (!touch) {
                    return;
                }

                this.messageLongPressStartPoint = { x: touch.clientX, y: touch.clientY, messageEl };
                this.clearMessageLongPressTimer();
                this.messageLongPressTimer = setTimeout(() => {
                    const payload = this.getMessageContextPayload(messageEl);
                    if (!payload || !payload.text) {
                        return;
                    }
                    this.showMessageContextMenu(payload, touch.clientX, touch.clientY);
                    if (navigator.vibrate) {
                        navigator.vibrate(20);
                    }
                }, 520);
            }, { passive: true });

            chatMessages.addEventListener('touchmove', (e) => {
                if (!this.messageLongPressStartPoint) {
                    return;
                }
                const touch = e.touches && e.touches[0];
                if (!touch) {
                    return;
                }
                const dx = Math.abs(touch.clientX - this.messageLongPressStartPoint.x);
                const dy = Math.abs(touch.clientY - this.messageLongPressStartPoint.y);
                if (dx > 12 || dy > 12) {
                    this.clearMessageLongPressTimer();
                }
            }, { passive: true });

            chatMessages.addEventListener('touchend', () => this.clearMessageLongPressTimer(), { passive: true });
            chatMessages.addEventListener('touchcancel', () => this.clearMessageLongPressTimer(), { passive: true });
        }

        if (!document.body.dataset.boundMessageContextHide) {
            document.body.dataset.boundMessageContextHide = '1';
            document.addEventListener('click', (e) => {
                if (this.messageContextMenuEl && this.messageContextMenuEl.style.display === 'block') {
                    if (!this.messageContextMenuEl.contains(e.target)) {
                        this.hideMessageContextMenu();
                    }
                }
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    this.hideMessageContextMenu();
                }
            });
            window.addEventListener('resize', () => this.hideMessageContextMenu());
            document.addEventListener('scroll', () => this.hideMessageContextMenu(), true);
        }
    }

    clearMessageLongPressTimer() {
        if (this.messageLongPressTimer) {
            clearTimeout(this.messageLongPressTimer);
            this.messageLongPressTimer = null;
        }
        this.messageLongPressStartPoint = null;
    }

    hideMessageContextMenu() {
        if (this.messageContextMenuEl) {
            this.messageContextMenuEl.style.display = 'none';
        }
        this._messageContextPayload = null;
    }

    /** 当前页面缩放比例（desktop-density.css 的 CSS zoom），未缩放时为 1。 */
    uiZoom() {
        try {
            const value = parseFloat(getComputedStyle(document.documentElement).zoom);
            return Number.isFinite(value) && value > 0.3 && value <= 2 ? value : 1;
        } catch (error) { return 1; }
    }

    showMessageContextMenu(payload, x, y) {
        if (!this.messageContextMenuEl) {
            return;
        }

        this._messageContextPayload = payload;
        this.messageContextMenuEl.style.display = 'block';

        const menuRect = this.messageContextMenuEl.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const left = Math.max(8, Math.min(x, vw - menuRect.width - 8));
        const top = Math.max(8, Math.min(y, vh - menuRect.height - 8));
        // 电脑端界面缩放（desktop-density.css）下，鼠标坐标是屏幕像素，样式坐标要换算回页面像素。
        const zoom = this.uiZoom();

        this.messageContextMenuEl.style.left = `${left / zoom}px`;
        this.messageContextMenuEl.style.top = `${top / zoom}px`;
    }

    getMessageContextPayload(messageEl) {
        if (!messageEl) {
            return null;
        }

        const isUser = messageEl.classList.contains('user');
        const role = isUser ? 'user' : 'assistant';
        const bubble = messageEl.querySelector('.message-bubble');
        if (!bubble) {
            return null;
        }

        const clone = bubble.cloneNode(true);
        clone.querySelectorAll(
            '.message-attachments, .thinking-section, .webchat-tool-details, .message-quote-inline, .proxy-badge, .code-actions, button, img'
        ).forEach(el => el.remove());

        let text = (clone.innerText || clone.textContent || '').trim();
        text = text.replace(/\n{3,}/g, '\n\n').trim();
        if (!text) {
            return null;
        }

        return { role, text };
    }

    async copyMessageText(text) {
        const safeText = String(text || '');
        if (!safeText) {
            return;
        }

        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(safeText);
            } else {
                this.fallbackCopyText(safeText);
            }
            this.showNotification('消息已复制', 'success');
        } catch (e) {
            this.fallbackCopyText(safeText);
            this.showNotification('消息已复制', 'success');
        }
    }

    webChatUi(message) {
        const ui = message?.webchat_ui || (message?.attachments || []).find(a => a?.type === 'webchat_ui');
        return ui && ui.version === 1 && typeof ui === 'object'
            ? {version:1,parts:Array.isArray(ui.parts)?ui.parts.slice(0,24):[],steps:Array.isArray(ui.steps)?ui.steps.slice(0,8):[]} : null;
    }

    /** 正文开头内嵌的 <think>/<thinking> 思考链拆出（与服务端 ModelThinkFilter 一致）；正文中间与代码块不处理。 */
    splitInlineThinking(text) {
        let content = String(text ?? '');
        let thinking = '';
        for (let i = 0; i < 8; i++) {
            const open = /^\s*<(think|thinking)>/i.exec(content);
            if (!open) break;
            const rest = content.slice(open[0].length);
            const closeTag = '</' + open[1].toLowerCase() + '>';
            const at = rest.toLowerCase().indexOf(closeTag);
            if (at < 0) { thinking += rest; content = ''; break; }
            thinking += rest.slice(0, at);
            content = rest.slice(at + closeTag.length);
        }
        if (!thinking) {
            const close = /<\/(think|thinking)>/i.exec(content);
            if (close && close.index <= 32768) {
                const before = content.slice(0, close.index);
                if (!before.includes('```') && !new RegExp('<' + close[1] + '>', 'i').test(before)) {
                    thinking = before;
                    content = content.slice(close.index + close[0].length);
                }
            }
        }
        if (thinking) content = content.replace(/^\s+/, '');
        else if (/^\s*<(?:t|th|thi|thin|think|thinki|thinkin|thinking)$/i.test(content)) content = '';
        return { content, thinking: thinking.trim() };
    }

    renderToolSteps(steps, live = false, startedAt = 0) {
        const labels = {history_list:'查看会话',history_search:'搜索历史',history_read:'读取片段',search:'联网搜索',web_fetch:'读取网页',sandbox:'执行任务',sandbox_exec:'沙盒计算',cloud_browser:'云浏览器',image:'生成图片',
            website:'制作网页作品',website_read:'读取作品源码',website_prepare:'编写网站准备中',model_continue:'生成下一步',
            memo_list:'备忘录标题',memo_read:'读取备忘录',memo_create:'新建备忘录',line_status:'LINE 额度',line_reminder_list:'LINE 提醒',line_push:'推送到 LINE',line_reminder_add:'添加 LINE 提醒',read_skill:'阅读技能说明',sec_feedback:'提交安全反馈'};
        const rawSafe = Array.isArray(steps) ? steps.slice(0,12).filter(step => step && typeof step.summary === 'string') : [];
        const safe = live ? rawSafe.slice(0,8) : rawSafe.filter(s => !s.ephemeral && !s.streaming).slice(0,8);
        if (!safe.length) return '';
        const formatSize = bytes => {
            const n = Number(bytes || 0);
            if (!Number.isFinite(n) || n <= 0) return '';
            return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
        };
        const redactOssUrls = text => String(text || '').replace(/https?:\/\/(?:s3\.bitiful\.net|imageai\.wawacm\.com)[^\s'"`<>)\]]*/gi, '[上传文件地址]');
        const fileSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
        const dlSvg = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
        const allDeliverables = [];
        const seenFileUrls = new Set();
        const toDirectDownloadUrl = (rawUrl, fname) => {
            const u = String(rawUrl || '').trim();
            const m = u.match(/\/((?:am\/)?sandbox-outputs\/\d{8}\/[a-f0-9]{32}\.[a-z0-9]{1,12})(?:[?#].*)?$/i);
            if (m) {
                return '/api/sandbox-download.php?key=' + encodeURIComponent(m[1]) + '&name=' + encodeURIComponent(fname || 'download');
            }
            return u;
        };
        const items = safe.map(step => {
            const status = ['running','completed','failed'].includes(step.status) ? step.status : 'completed';
            const detail = typeof step.result_summary === 'string' ? step.result_summary.slice(0,120) : '';
            const codePreview = typeof step.code_preview === 'string' ? redactOssUrls(step.code_preview.trim()) : '';
            const codeLang = typeof step.code_lang === 'string' && step.code_lang ? step.code_lang.slice(0, 16) : 'python';
            let codeHtml = '';
            if (codePreview) {
                if (live) {
                    codeHtml = `<div class="webchat-live-code"><div class="webchat-live-code-bar"><span>${this.escapeHtml(codeLang)}</span></div><pre><code>${this.escapeHtml(codePreview)}</code></pre></div>`;
                } else {
                    codeHtml = `<details class="webchat-step-code"><summary>查看执行代码 (${this.escapeHtml(codeLang)})</summary><pre><code>${this.escapeHtml(codePreview)}</code></pre></details>`;
                }
            }
            let filesHtml = '';
            if (Array.isArray(step.files) && step.files.length) {
                const validFiles = step.files.slice(0, 6).filter(f => f && typeof f.url === 'string' && /^https?:\/\//i.test(f.url));
                validFiles.forEach(f => {
                    if (!seenFileUrls.has(f.url) && allDeliverables.length < 8) {
                        seenFileUrls.add(f.url);
                        allDeliverables.push(f);
                    }
                });
                const links = validFiles.map(f => {
                    const sz = formatSize(f.size);
                    const fname = String(f.name || '下载文件').slice(0, 80);
                    const dlHref = toDirectDownloadUrl(f.url, fname);
                    return `<a class="webchat-step-file-link" href="${this.escapeHtml(dlHref)}" download="${this.escapeHtml(fname)}" data-dl-name="${this.escapeHtml(fname)}">${fileSvg}<span>${this.escapeHtml(fname)}</span>${sz ? ` <small>(${this.escapeHtml(sz)})</small>` : ''}</a>`;
                }).join('');
                if (links) filesHtml = `<div class="webchat-step-files">${links}</div>`;
            }
            return `<li class="webchat-tool-step is-${status}"><span class="webchat-step-mark" aria-hidden="true"></span><div><strong>${this.escapeHtml(step.summary.slice(0,80))}</strong><span>${this.escapeHtml(detail || labels[step.tool] || '工具处理')}</span>${codeHtml}${filesHtml}</div></li>`;
        }).join('');
        const downloadStrip = allDeliverables.length
            ? `<div class="webchat-sandbox-downloads" role="region" aria-label="生成的文件下载"><div class="webchat-dl-head">${fileSvg}<span>已生成可下载文件 · ${allDeliverables.length} 个</span></div><div class="webchat-dl-list">${allDeliverables.map(f => {
                const fname = String(f.name || '下载文件').slice(0, 96);
                const sz = formatSize(f.size);
                const dlHref = toDirectDownloadUrl(f.url, fname);
                return `<a class="webchat-dl-card" href="${this.escapeHtml(dlHref)}" download="${this.escapeHtml(fname)}" data-dl-name="${this.escapeHtml(fname)}"><span class="webchat-dl-meta"><span class="webchat-dl-icon" aria-hidden="true">${fileSvg}</span><span class="webchat-dl-text"><span class="webchat-dl-name">${this.escapeHtml(fname)}</span>${sz ? `<span class="webchat-dl-size">${this.escapeHtml(sz)}</span>` : ''}</span></span><span class="webchat-dl-btn">${dlSvg}<span>下载文件</span></span></a>`;
            }).join('')}</div></div>`
            : '';
        if (live) {
            let active = null;
            for (let idx = safe.length - 1; idx >= 0; idx--) {
                if (safe[idx].status === 'running') { active = safe[idx]; break; }
            }
            const last = safe[safe.length - 1];
            const headTitle = active ? active.summary.slice(0, 80) : (last?.tool === 'read_skill' ? '技能说明已加载，AI 正在编写内容…' : 'AI 正在继续整理与生成…');
            const headSub = active ? (active.result_summary || labels[active.tool] || '处理中，请稍候…') : '请稍候，模型正在输出下一步';
            const isWebsiteWork = safe.some(s => ['website','website_read','website_prepare'].includes(s.tool) || (s.tool === 'read_skill' && /网页|网站/.test(s.summary + (s.result_summary || ''))));
            const bytes = Number(active?.progress_bytes || 0);
            const kbBadge = bytes >= 300 ? `<span class="webchat-live-pill">${(bytes / 1024).toFixed(1)} KB</span>` : '';
            const secs = startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0;
            const clock = `<span class="webchat-live-clock" data-elapsed-clock>${secs}s</span>`;
            return `<div class="webchat-tool-progress${isWebsiteWork ? ' is-website-work' : ''}" role="status" aria-live="polite">`
                + `<div class="webchat-tool-live-head"><span class="webchat-live-spinner" aria-hidden="true"></span><div class="webchat-live-title-wrap"><strong class="webchat-live-title">${this.escapeHtml(headTitle)}</strong><span class="webchat-live-sub">${this.escapeHtml(String(headSub).slice(0, 120))}</span></div><div class="webchat-live-meta">${kbBadge}${clock}</div></div>`
                + `<div class="webchat-live-bar" aria-hidden="true"></div><ol>${items}</ol>${downloadStrip}</div>`;
        }
        const failed = safe.some(step => step.status === 'failed');
        // 备忘录授权、保存结果、LINE 推送/提醒卡片（webchat-connectors.js）；模块未加载时不显示卡片。
        let cards = '';
        try { cards = window.WawaConnectors && typeof window.WawaConnectors.cards === 'function' ? String(window.WawaConnectors.cards(safe) || '') : ''; } catch (error) { cards = ''; }
        return downloadStrip + cards + `<details class="webchat-tool-details"><summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2.6 6.4M3 5v6h6M12 7v5l3 2"/></svg><span>${failed ? '工具处理记录' : '本轮工具记录'} · ${safe.length} 步</span><span class="webchat-details-chevron" aria-hidden="true">⌄</span></summary><ol>${items}</ol></details>`;
    }

    formatWebChatResponse(ui, content, options = {}) {
        if (!ui || ui.version !== 1) return this.formatMessageText(content, options);
        const render=text=>window.WawaRichContent ? window.WawaRichContent.format(text,this,options) : this.deferredRichMessage(String(text||''),options);
        const parts = Array.isArray(ui.parts) ? ui.parts.slice(0,24).filter(p => p && typeof p.content === 'string') : [];
        const body = parts.length ? parts.map(p => {
            const note = p.type === 'note';
            const title = note && typeof p.title === 'string' ? `<h3>${this.escapeHtml(p.title.slice(0,120))}</h3>` : '';
            return `<section class="webchat-response-part${note ? ' webchat-response-note' : ''}">${title}${render(p.content)}</section>`;
        }).join('') : render(content);
        return this.renderToolSteps(ui.steps) + '<div class="webchat-response-parts">' + body + '</div>';
    }

    updateWebChatToolProgress(chunk, thinking, ui, ensureThinking = null) {
        const defaultSummaries = {search:'正在联网检索资料',web_fetch:'正在读取网页',sandbox:'正在执行任务',sandbox_exec:'正在沙盒中执行代码',cloud_browser:'正在启动云浏览器',deep_research:'正在启动深度研究',image:'正在生成图片',
            website:'正在编写并保存网页作品',website_read:'正在读取作品源代码',website_prepare:'技能说明已就绪，正在编写网站…',model_continue:'AI 正在继续生成…',
            read_skill:'正在阅读技能说明',sec_feedback:'正在提交安全与意见反馈',memo_list:'正在查询备忘录标题',memo_read:'正在读取备忘录',memo_create:'正在保存备忘录',
            line_status:'正在查询 LINE 状态',line_reminder_list:'正在查看 LINE 提醒',line_push:'正在推送到 LINE',line_reminder_add:'正在添加 LINE 提醒'};
        const source = chunk.step && typeof chunk.step === 'object' ? chunk.step : {};
        const step = {id: String(source.id || chunk.tool || 'tool').slice(0,64),tool:chunk.tool,
            summary:String(source.summary || chunk.reason || defaultSummaries[chunk.tool] || '正在处理工具请求').slice(0,80),
            status:source.status || (['completed','failed'].includes(chunk.phase) ? chunk.phase : 'running'),
            result_summary:typeof source.result_summary === 'string' ? source.result_summary.slice(0,120) : '',
            progress_bytes: Number.isFinite(Number(source.progress_bytes)) ? Number(source.progress_bytes) : 0,
            streaming: Boolean(source.streaming),
            ephemeral: Boolean(source.ephemeral)};
        if (typeof source.code_preview === 'string' && source.code_preview) step.code_preview = source.code_preview.slice(0, 600);
        if (typeof source.code_lang === 'string' && source.code_lang) step.code_lang = source.code_lang.slice(0, 20);
        if (Array.isArray(source.files) && source.files.length) step.files = source.files.slice(0, 6);
        if (source.card && typeof source.card === 'object' && !Array.isArray(source.card)) step.card = source.card;

        // 清理已被真实步骤或流式工具替代的临时过渡步骤，避免步骤列表重复杂乱
        if (!step.ephemeral) {
            ui.steps = ui.steps.filter(item => !item.ephemeral);
        }
        if (!step.streaming && !step.ephemeral) {
            ui.steps = ui.steps.filter(item => !(item.streaming && item.tool === step.tool));
        }

        const previous = ui.steps.findIndex(item => item.id === step.id);
        if (previous >= 0) ui.steps[previous] = step; else if (ui.steps.length < 10) ui.steps.push(step);

        if (!thinking && typeof ensureThinking === 'function') {
            thinking = ensureThinking();
        }
        if (!thinking) return;
        thinking.classList.add('has-webchat-tool-progress');
        (thinking.thinkingTimers || []).forEach(clearTimeout);thinking.thinkingTimers=[];
        if (!thinking._toolStartedAt) thinking._toolStartedAt = Date.now();
        if (!thinking._elapsedTimer) {
            thinking._elapsedTimer = setInterval(() => {
                if (!thinking.isConnected) { clearInterval(thinking._elapsedTimer); thinking._elapsedTimer = null; return; }
                const clockEl = thinking.querySelector('[data-elapsed-clock]');
                if (clockEl) clockEl.textContent = Math.max(0, Math.floor((Date.now() - thinking._toolStartedAt) / 1000)) + 's';
            }, 1000);
        }
        const text = thinking.querySelector('.thinking-text, .thinking-status, .thinking-title');
        if (text) text.textContent = step.status === 'running' ? step.summary : '正在整理回复';
        let progress = thinking.querySelector('[data-webchat-tool-progress]');
        if (!progress) {progress=document.createElement('div');progress.dataset.webchatToolProgress='1';(thinking.querySelector('.message-bubble') || thinking).append(progress);}
        progress.innerHTML=this.renderToolSteps(ui.steps,true,thinking._toolStartedAt);
        this.scrollToBottom();
    }

    addMessageToUI(message) {
        if (message && message.role === 'assistant' && typeof message.content === 'string' && /<\/?think(?:ing)?>/i.test(message.content)) {
            const split = this.splitInlineThinking(message.content);
            if (split.thinking) {
                message.content = split.content;
                const prior = String(message.thinking_content || '').trim();
                if (!prior.includes(split.thinking)) message.thinking_content = (prior ? prior + '\n\n' : '') + split.thinking;
                message.has_thinking = true;
            }
        }
        if (window.WawaWebsites?.mountChat(message, this)) return;
        if (window.WawaSandbox?.mountChat(message, this)) return;
        if (window.WawaResearch?.mountChat(message, this)) return;
        if (window.WawaInternalTools?.mountBrowser(message, this)) return;
        if (window.WawaMedia?.mountChat(message, this)) return;
        const chatMessages = document.getElementById('chatMessages');

        // 如果存在欢迎消息，先移除它
        const welcomeMessage = chatMessages.querySelector('.welcome-message');
        if (welcomeMessage) {
            welcomeMessage.remove();
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.role === 'user' ? 'user' : 'ai'}`;

        // 根据角色选择头像HTML
        const avatarHtml = message.role === 'user' ?
            `<div class="message-avatar avatar-user">
                <i class="fas fa-user"></i>
            </div>` :
            `<div class="message-avatar avatar-ai">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 8V4H8"></path>
                    <rect width="16" height="12" x="4" y="8" rx="2"></rect>
                    <path d="M2 14h2"></path>
                    <path d="M20 14h2"></path>
                    <path d="M15 13v2"></path>
                    <path d="M9 13v2"></path>
                </svg>
            </div>`;

        // 构建附件显示
        let attachmentHtml = '';
        const visibleAttachments=(message.attachments || []).filter(a=>a?.type!=='webchat_ui');
        if (visibleAttachments.length > 0) {
            attachmentHtml = '<div class="message-attachments">';
            visibleAttachments.forEach((attachment, index) => {
                attachment = this.normalizeUploadedAttachment(attachment);
                const icon = this.getFileIcon(attachment.category);
                const isImage = attachment.category === 'images';
                const attachmentId = `attachment-${Date.now()}-${index}`;

                // 如果是图片，添加缩略图预览和点击预览功能
                if (isImage) {
                    attachmentHtml += `
                        <div class="image-attachment-container">
                            <div class="attachment-item image-attachment" data-image-url="${this.escapeHtml(attachment.url || '')}" data-image-name="${this.escapeHtml(String(attachment.name || '附件'))}">
                                <i class="${icon}"></i>
                                <span class="attachment-name">${this.escapeHtml(String(attachment.name || '附件'))}</span>
                                <i class="fas fa-search-plus preview-icon"></i>
                            </div>
                            <img class="image-thumbnail" src="${this.escapeHtml(attachment.url || '')}" alt="${this.escapeHtml(String(attachment.name || '附件'))}" data-image-url="${this.escapeHtml(attachment.url || '')}" data-image-name="${this.escapeHtml(String(attachment.name || '附件'))}" onerror="this.style.display='none'">
                        </div>
                    `;
                } else {
                    attachmentHtml += `
                        <div class="attachment-item">
                            <i class="${icon}"></i>
                            <span>${this.escapeHtml(String(attachment.name || '附件'))}</span>
                        </div>
                    `;
                }
            });
            attachmentHtml += '</div>';
        }

        // 构建引用内容显示（如果有）
        let quoteHtml = '';
        if (message.quoted_message && message.quoted_message.content) {
            quoteHtml = this.buildInlineQuotedMessageHtml(message.quoted_message);
        }

        // 构建思考内容显示（如果有）
        let thinkingHtml = '';
        if (message.role === 'assistant' && message.thinking_content && message.has_thinking) {
            const thinkingId = `thinking-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            // 显示折叠的思考内容
            thinkingHtml = `
                <div class="thinking-section" id="${thinkingId}">
                    <div class="thinking-header" onclick="app.toggleThinkingContent('${thinkingId}')">
                        <i class="fas fa-brain thinking-icon"></i>
                        <span class="thinking-label">AI 思考过程</span>
                        <i class="fas fa-chevron-down thinking-toggle"></i>
                    </div>
                    <div class="thinking-body" style="display: none;">
                        <div class="thinking-text">${this.escapeHtml(message.thinking_content)}</div>
                    </div>
                </div>
            `;
        }

        // 检查消息内容是否包含HTML标签（如图片生成）
        // 先移除代码块内容，避免代码块中的HTML被误检测
        const rawContent = String(message.content ?? '');
        const contentWithoutCodeBlocks = rawContent.replace(/```[\s\S]*?```/g, '');
        const isHtmlContent = contentWithoutCodeBlocks.includes('<div class="generated-image">') ||
            contentWithoutCodeBlocks.includes('<img src="data:') ||
            contentWithoutCodeBlocks.includes('<div class="') ||
            contentWithoutCodeBlocks.includes('<img ') ||
            contentWithoutCodeBlocks.includes('<p class="') ||
            contentWithoutCodeBlocks.includes('<span class="');

        // User input stays literal, including code fences, HTML and indentation.
        // Only assistant output receives Markdown/code controls.
        const messageContent = message.role === 'user'
            ? '<div class="user-message-text">' + this.escapeHtml(rawContent) + '</div>'
            : (this.webChatUi(message) ? this.formatWebChatResponse(this.webChatUi(message),rawContent) : (isHtmlContent && !this.hasRichMarkup(rawContent) ? this.sanitizeAssistantHtml(rawContent) : this.formatMessageText(rawContent)));

        // 添加代理标记（如果使用了代理）
        let proxyBadge = '';
        if (message.role === 'assistant' && message.is_proxy) {
            proxyBadge = '<span class="proxy-badge" title="通过代理服务器响应"><i class="fas fa-server"></i></span>';
        }

        // 根据角色选择气泡样式
        const bubbleClass = message.role === 'user' ? 'bubble-user' : 'bubble-ai';

        messageDiv.innerHTML = `
            ${avatarHtml}
            <div class="message-bubble ${bubbleClass}">
                ${attachmentHtml}
                ${quoteHtml}
                ${thinkingHtml}
                ${messageContent}
                ${message.user_stopped ? '<div class="response-interrupted" role="status">已暂停生成，已保留当前回复。</div>' : (message.partial_response ? '<div class="response-interrupted" role="status">连接中断，已保留收到的回复。</div>' : '')}
            </div>
        `;

        messageDiv.querySelectorAll('[data-image-url]').forEach(element => {
            element.addEventListener('click', () => this.showImagePreview(element.dataset.imageUrl, element.dataset.imageName));
        });
        for (let a of message.attachments || []) {
            a = this.normalizeUploadedAttachment(a);
            if (a.category !== 'audios' || !/^https:\/\//i.test(a.url || '')) continue;
            const audio = document.createElement('audio'); audio.controls = true; audio.preload = 'metadata'; audio.src = a.url;
            messageDiv.querySelector('.message-bubble')?.append(audio);
        }
        chatMessages.appendChild(messageDiv);

        // 渲染数学公式
        setTimeout(() => {
            this.renderMathFormulas();
        }, 10);
    }

    hasRichMarkup(text) {
        return /(?:^|\n)\s{0,3}(?:`{3,}|~{3,})|(?:^|\n)#{1,6}\s|(?:^|\n)\s*(?:[-+*]|\d+[.)]|>)\s|\|[^\n]*\n\s*\|?\s*:?-{3,}/i.test(String(text || ''));
    }

    ensureRichRenderer() {
        if (window.WawaRichContent) return Promise.resolve();
        if (this._richLoader) return this._richLoader;
        const configured = window.WAWA_RICH_ASSETS || {};
        const load = (kind, asset, fallback) => new Promise((resolve, reject) => {
            const urls = [...new Set([asset && asset.url, asset && asset.local, fallback].filter(Boolean))];
            const attempt = index => {
                if (index >= urls.length) { (kind === 'script' ? reject : resolve)(new Error('Rich content asset unavailable')); return; }
                const node = document.createElement(kind === 'script' ? 'script' : 'link');
                let done = false;
                const finish = success => {
                    if (done) return; done = true; clearTimeout(timer);
                    node.onload = node.onerror = null;
                    if (success) resolve(); else { node.remove(); attempt(index + 1); }
                };
                const timer = setTimeout(() => finish(false), 7000);
                node.onload = () => finish(true); node.onerror = () => finish(false);
                if (kind === 'script') { node.async = true; node.src = urls[index]; }
                else { node.rel = 'stylesheet'; node.href = urls[index]; }
                node.setAttribute('fetchpriority', 'low'); document.head.appendChild(node);
            };
            attempt(0);
        });
        this._richLoader = Promise.all([
            load('style', configured.style, '/assets/css/webchat-rich.css'),
            load('script', configured.script, '/assets/js/webchat-rich.js')
        ]).then(() => {
            if (!window.WawaRichContent) throw new Error('Rich renderer unavailable');
        });
        return this._richLoader;
    }

    deferredRichMessage(text, options) {
        if (!this._richQueue) this._richQueue = new Map();
        const id = 'wawa-rich-pending-' + (this._richSequence = (this._richSequence || 0) + 1);
        this._richQueue.set(id, { text, options });
        if (this._richQueue.size > 128) this._richQueue.delete(this._richQueue.keys().next().value);
        if (!this._richFlushScheduled) {
            this._richFlushScheduled = true;
            this.ensureRichRenderer().then(() => {
                for (const [key, item] of this._richQueue) {
                    const target = document.getElementById(key);
                    if (target) { target.innerHTML = window.WawaRichContent.format(item.text, this, item.options); target.removeAttribute('id'); }
                }
                this.renderMathFormulas();
            }).catch(() => {
                for (const [key, item] of this._richQueue) {
                    const target = document.getElementById(key);
                    if (target) { target.textContent = item.text; target.style.whiteSpace = 'pre-wrap'; }
                }
                this._richLoader = null;
            }).finally(() => { this._richQueue.clear(); this._richFlushScheduled = false; });
        }
        const preview = text.replace(/(?:```|~~~)wawa-ui[^\n]*\n[\s\S]*?(?:\n(?:```|~~~)|$)/gi, '［正在绘制图表…］');
        return '<div id="' + id + '" style="white-space:pre-wrap">' + this.escapeHtml(preview) + '</div>';
    }

    updateRichStream(target, content) {
        if (!this.hasRichMarkup(content)) { target.textContent = content; return; }
        target._richLatestContent = content;
        if (target._richPaintPending) return;
        target._richPaintPending = true;
        setTimeout(() => {
            target._richPaintPending = false;
            if (target.isConnected) target.innerHTML = this.formatMessageText(target._richLatestContent, { streaming: true });
        }, 80);
    }

    // Preserve legacy generated-image HTML without accepting scripts, events or active embeds.
    sanitizeAssistantHtml(html) {
        const input = document.createElement('template');
        input.innerHTML = String(html ?? '');
        const output = document.createElement('div');
        const tags = new Set(['DIV','SPAN','P','BR','STRONG','B','EM','I','U','S','UL','OL','LI','PRE','CODE','BLOCKQUOTE','H1','H2','H3','H4','TABLE','THEAD','TBODY','TR','TD','TH','IMG','A']);
        const drop = new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','TEMPLATE','LINK','META','BASE']);
        const safeUrl = (url, image) => {
            const value = String(url || '').trim();
            if (/^https?:\/\/[^\s<>]+$/i.test(value) || /^\/(?!\/)[^\s<>\\]*$/.test(value)) return value;
            if (image && /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value)) return value;
            if (!image && /^mailto:[^\s<>]+$/i.test(value)) return value;
            return '';
        };
        const copy = (node, parent, depth = 0) => {
            if (depth > 80) return;
            if (node.nodeType === 3) { parent.appendChild(document.createTextNode(node.textContent)); return; }
            if (node.nodeType !== 1 || drop.has(node.tagName)) return;
            if (!tags.has(node.tagName)) { for (const child of node.childNodes) copy(child, parent, depth + 1); return; }
            const el = document.createElement(node.tagName.toLowerCase());
            const classes = String(node.getAttribute('class') || '').split(/\s+/).filter(c => ['generated-image','image-prompt','rich-inline-image'].includes(c));
            if (classes.length) el.className = classes.join(' ');
            if (node.tagName === 'IMG') {
                const src = safeUrl(node.getAttribute('src'), true);
                if (!src) return;
                el.setAttribute('src', src); el.setAttribute('alt', node.getAttribute('alt') || '');
                el.setAttribute('loading', 'lazy'); el.setAttribute('referrerpolicy', 'no-referrer');
            }
            if (node.tagName === 'A') {
                const href = safeUrl(node.getAttribute('href'), false);
                if (href) el.setAttribute('href', href);
                el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer');
            }
            for (const child of node.childNodes) copy(child, el, depth + 1);
            parent.appendChild(el);
        };
        for (const node of input.content.childNodes) copy(node, output);
        return output.innerHTML;
    }

    formatMessageText(text, options = {}) {
        text = String(text || '');
        if (window.WawaRichContent) return window.WawaRichContent.format(text, this, options);
        if (this.hasRichMarkup(text) || /[<>&`*$\\]|!\[|\]\(/.test(text)) return this.deferredRichMessage(text, options);
        // 首先处理代码块（```）
        text = this.processCodeBlocks(text);

        // 处理数学公式
        text = this.processMathFormulas(text);

        // 处理 Markdown 图片语法 ![alt](src) - 在处理其他语法前处理
        // 对于超长的base64数据，简单的正则可能有问题，使用循环处理
        let imgCount = 0;
        let lastText = ''; // 用于检测死循环

        while (text.includes('![') && text.includes('](')) {
            // 防止死循环：如果文本没有变化，说明无法解析剩余的标记，强制退出
            if (text === lastText) break;
            lastText = text;

            const imgStartIdx = text.indexOf('![');
            const altEndIdx = text.indexOf('](', imgStartIdx);
            if (altEndIdx === -1) break;

            // 找到匹配的右括号（考虑到src中可能没有括号）
            let parenCount = 1;
            let srcEndIdx = altEndIdx + 2;
            let foundClosingParen = false;

            // 设置一个最大搜索长度，防止性能问题
            const maxSearchLen = Math.min(text.length, srcEndIdx + 500000); // 允许很长的Base64

            while (srcEndIdx < maxSearchLen) {
                if (text[srcEndIdx] === '(') parenCount++;
                else if (text[srcEndIdx] === ')') parenCount--;

                srcEndIdx++;

                if (parenCount === 0) {
                    foundClosingParen = true;
                    break;
                }
            }

            if (!foundClosingParen) {
                // 如果没有找到匹配的右括号，可能是因为文本被截断或者格式错误
                // 为了避免死循环，我们需要破坏这个标记，让它不再被匹配
                // 将 ![ 替换为 &#33;[
                text = text.substring(0, imgStartIdx) + '&#33;[' + text.substring(imgStartIdx + 2);
                continue;
            }

            const alt = text.substring(imgStartIdx + 2, altEndIdx);
            const src = text.substring(altEndIdx + 2, srcEndIdx - 1);

            imgCount++;

            const displaySrc = this.normalizeUploadedAttachment({url: src}).url || '';
            const imageHtml = `<div class="generated-image"><img src="${this.escapeHtml(displaySrc)}" alt="${this.escapeHtml(alt || 'Generated Image')}" /><p class="image-prompt">AI生成图片</p></div>`;

            text = text.substring(0, imgStartIdx) + imageHtml + text.substring(srcEndIdx);
        }

        // 然后处理其他Markdown语法
        text = text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');

        return text;
    }

    // 处理数学公式
    processMathFormulas(text) {
        // 先处理 LaTeX 标准格式 \[...\] （块级公式）
        text = text.replace(/\\\[([\s\S]*?)\\\]/g, (match, formula) => {
            const mathId = 'math-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
            return '<div class="math-formula display" id="' + mathId + '" data-formula="' + this.escapeHtml(formula.trim()) + '">$$' + this.escapeHtml(formula.trim()) + '$$</div>';
        });

        // 处理 LaTeX 标准格式 \(...\) （行内公式）
        text = text.replace(/\\\(([\s\S]*?)\\\)/g, (match, formula) => {
            const mathId = 'math-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
            return '<span class="math-formula inline" id="' + mathId + '" data-formula="' + this.escapeHtml(formula) + '">$' + this.escapeHtml(formula) + '$</span>';
        });

        // 处理行内数学公式 $...$ （但不包括 $$...$$）
        text = text.replace(/(?<!\$)\$(?!\$)([^$\n]+?)\$(?!\$)/g, (match, formula) => {
            const mathId = 'math-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
            return '<span class="math-formula inline" id="' + mathId + '" data-formula="' + this.escapeHtml(formula) + '">$' + this.escapeHtml(formula) + '$</span>';
        });

        // 处理块级数学公式 $$...$$
        text = text.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
            const mathId = 'math-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
            return '<div class="math-formula display" id="' + mathId + '" data-formula="' + this.escapeHtml(formula.trim()) + '">$$' + this.escapeHtml(formula.trim()) + '$$</div>';
        });

        return text;
    }

    // 渲染数学公式
    renderMathFormulas() {
        // 找到所有待渲染的数学公式
        const mathElements = document.querySelectorAll('.math-formula[data-formula]');

        mathElements.forEach(element => {
            // 获取并反转义公式
            let formula = element.getAttribute('data-formula');
            formula = this.unescapeHtml(formula);
            const isDisplay = element.classList.contains('display');

            try {
                // 使用 KaTeX 渲染公式
                if (window.katex) {
                    katex.render(formula, element, {
                        displayMode: isDisplay,
                        throwOnError: false,
                        strict: false,
                        trust: false
                    });

                    // 清除 data-formula 属性，防止重复渲染
                    element.removeAttribute('data-formula');
                }
            } catch (error) {
                // 如果渲染失败，保持原始文本
            }
        });
    }

    // HTML反转义函数
    unescapeHtml(text) {
        const map = {
            '&amp;': '&',
            '&lt;': '<',
            '&gt;': '>',
            '&quot;': '"',
            '&#039;': "'"
        };
        return text.replace(/&amp;|&lt;|&gt;|&quot;|&#039;/g, function (m) { return map[m]; });
    }

    // 处理代码块
    processCodeBlocks(text) {
        // 匹配 ```语言\n代码\n``` 格式的代码块
        const codeBlockRegex = /```([a-zA-Z]*)(\r?\n)?([\s\S]*?)```/g;

        return text.replace(codeBlockRegex, (match, language, newline, code) => {
            // 去除首尾空白行
            code = code.trim();

            // HTML转义防止XSS攻击
            const escapedCode = this.escapeHtml(code);

            // 生成唯一ID
            const blockId = 'code-block-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);

            // 返回安全的代码块HTML
            return '<div class="code-block-container" data-language="' + (language || 'text') + '">' +
                '<div class="code-block-header">' +
                '<span class="code-language">' + (language || 'Text') + '</span>' +
                '<div class="code-actions">' +
                '<button class="code-action-btn" onclick="app.copyCodeBlock(\'' + blockId + '\')" title="复制代码">' +
                '<i class="fas fa-copy"></i>' +
                '</button>' +
                '<button class="code-action-btn" onclick="app.editCodeBlock(\'' + blockId + '\', \'' + (language || 'text') + '\')" title="编辑代码">' +
                '<i class="fas fa-edit"></i>' +
                '</button>' +
                '<button class="code-action-btn" onclick="app.fullscreenCodeBlock(\'' + blockId + '\')" title="全屏查看">' +
                '<i class="fas fa-expand"></i>' +
                '</button>' +
                '</div>' +
                '</div>' +
                '<pre class="code-block" id="' + blockId + '"><code>' + escapedCode + '</code></pre>' +
                '</div>';
        });
    }

    // HTML转义函数
    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, function (m) { return map[m]; });
    }

    // 净化预览文本 - 移除代码块和HTML标签，只保留纯文本
    sanitizePreviewText(text) {
        if (!text || typeof text !== 'string') {
            return '暂无消息';
        }

        // 移除代码块 ```language\n代码\n```
        text = text.replace(/```[\s\S]*?```/g, '[代码块]');

        // 移除行内代码 `代码`
        text = text.replace(/`[^`]*`/g, '[代码]');

        // 移除HTML标签
        text = text.replace(/<[^>]*>/g, '');

        // 移除多余的换行和空白
        text = text.replace(/\s+/g, ' ').trim();

        // 限制长度
        if (text.length > 50) {
            text = text.substring(0, 50) + '...';
        }

        return text || '暂无消息';
    }

    // 复制代码块
    copyCodeBlock(blockId) {
        const codeBlock = document.getElementById(blockId);
        if (codeBlock) {
            const code = codeBlock.textContent;

            // 优先使用 Clipboard API（需要 HTTPS）
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(code).then(() => {
                    this.showNotification('代码已复制到剪贴板', 'success');
                }).catch(() => {
                    this.fallbackCopyText(code);
                });
            } else {
                // 备用复制方法（HTTP 环境）
                this.fallbackCopyText(code);
            }
        }
    }

    // 备用复制方法
    fallbackCopyText(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        textArea.style.top = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            this.showNotification('代码已复制到剪贴板', 'success');
        } catch (err) {
            this.showNotification('复制失败，请手动复制', 'error');
        }
        document.body.removeChild(textArea);
    }

    // 编辑代码块
    editCodeBlock(blockId, language) {
        const codeBlock = document.getElementById(blockId);
        if (codeBlock) {
            const code = codeBlock.textContent;
            this.showCodeEditor(code, language, blockId);
        }
    }

    // 全屏查看代码块
    fullscreenCodeBlock(blockId) {
        const codeBlock = document.getElementById(blockId);
        if (codeBlock) {
            const code = codeBlock.textContent;
            const language = codeBlock.closest('.code-block-container').dataset.language;
            this.showFullscreenCode(code, language);
        }
    }

    // 显示代码编辑器
    showCodeEditor(code, language, blockId) {
        // 创建模态框
        const modal = document.createElement('div');
        modal.className = 'code-editor-modal';
        modal.innerHTML =
            '<div class="code-editor-overlay" data-code-close></div>' +
            '<div class="code-editor-container" role="dialog" aria-modal="true" aria-label="编辑代码">' +
            '<div class="code-editor-header">' +
            '<h3>编辑代码 · ' + this.escapeHtml(String(language || 'text').toUpperCase()) + '</h3>' +
            '<button class="code-dialog-close" type="button" data-code-close aria-label="关闭">' +
            '×' +
            '</button>' +
            '</div>' +
            '<div class="code-editor-body">' +
            '<textarea class="code-editor-textarea" aria-label="代码内容" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off">' + this.escapeHtml(code) + '</textarea>' +
            '</div>' +
            '<div class="code-editor-actions">' +
            '<button class="code-dialog-button" type="button" data-code-close>取消</button>' +
            '<button class="code-dialog-button" type="button" onclick="app.copyFromEditor(this)">复制</button>' +
            '<button class="code-dialog-button code-dialog-primary" type="button" onclick="app.saveCodeEdit(\'' + blockId + '\', this)">保存</button>' +
            '</div>' +
            '</div>';

        this.mountCodeModal(modal, '.code-editor-textarea');
    }

    // 显示全屏代码
    showFullscreenCode(code, language) {
        const modal = document.createElement('div');
        modal.className = 'code-fullscreen-modal';
        modal.innerHTML =
            '<div class="code-fullscreen-overlay" data-code-close></div>' +
            '<div class="code-fullscreen-container" role="dialog" aria-modal="true" aria-label="查看代码">' +
            '<div class="code-fullscreen-header">' +
            '<h3>' + this.escapeHtml(String(language || 'text').toUpperCase()) + ' 代码</h3>' +
            '<div class="code-fullscreen-actions">' +
            '<button class="code-dialog-button" type="button" onclick="app.copyFromFullscreen(this)" title="复制代码">' +
            '复制' +
            '</button>' +
            '<button class="code-dialog-close" type="button" data-code-close aria-label="关闭">' +
            '×' +
            '</button>' +
            '</div>' +
            '</div>' +
            '<div class="code-fullscreen-body">' +
            '<pre class="code-fullscreen-block" tabindex="0"><code>' + this.escapeHtml(code) + '</code></pre>' +
            '</div>' +
            '</div>';

        this.mountCodeModal(modal, '.code-dialog-close');
    }

    mountCodeModal(modal, focusSelector) {
        document.querySelectorAll('.code-editor-modal, .code-fullscreen-modal').forEach(existing => this.closeCodeModal(existing));
        modal._returnFocus = document.activeElement;
        modal.addEventListener('click', event => {
            if (event.target.closest('[data-code-close]')) this.closeCodeModal(modal);
        });
        modal.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                event.preventDefault(); event.stopPropagation(); this.closeCodeModal(modal);
            } else if (event.key === 'Tab') {
                const controls = [...modal.querySelectorAll('button, textarea, [tabindex="0"]')];
                const first = controls[0], last = controls[controls.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault(); last?.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault(); first?.focus();
                }
            }
        });
        document.body.appendChild(modal);
        modal.querySelector(focusSelector)?.focus({ preventScroll: true });
    }

    closeCodeModal(modal) {
        if (!modal) return;
        const previous = modal._returnFocus;
        modal.remove();
        if (previous?.isConnected) previous.focus({ preventScroll: true });
    }

    // 保存代码编辑
    saveCodeEdit(blockId, button) {
        const modal = button.closest('.code-editor-modal');
        const textarea = modal?.querySelector('.code-editor-textarea');
        if (!textarea) return;
        const newCode = textarea.value;

        // 更新原代码块
        const codeBlock = document.getElementById(blockId);
        if (!codeBlock) {
            this.showNotification('原代码块已刷新，请先复制修改后的代码', 'warning');
            return;
        }
        (codeBlock.querySelector('code') || codeBlock).textContent = newCode;

        this.closeCodeModal(modal);
        this.showNotification('代码已更新', 'success');
    }

    // 从编辑器复制
    copyFromEditor(button) {
        const textarea = button.closest('.code-editor-modal')?.querySelector('.code-editor-textarea');
        if (textarea) this.copyCodeText(textarea.value);
    }

    // 从全屏模式复制
    copyFromFullscreen(button) {
        const codeBlock = button.closest('.code-fullscreen-modal')?.querySelector('.code-fullscreen-block');
        if (codeBlock) this.copyCodeText(codeBlock.textContent);
    }

    async copyCodeText(code) {
        try {
            if (!navigator.clipboard?.writeText) { this.fallbackCopyText(code); return; }
            await navigator.clipboard.writeText(code);
            this.showNotification('代码已复制到剪贴板', 'success');
        } catch (_) { this.fallbackCopyText(code); }
    }

    // 判断当前消息是否应优先走流式接口
    shouldUseStreamMode(model, isManualSearch = false) {
        const normalizedModel = typeof model === 'string' ? model.trim() : '';
        if (!normalizedModel) {
            return false;
        }

        // 匿名 AUTO 也必须走流式，避免路由分析 + 模型调用总耗时超过
        // 反向代理的阻塞 JSON 超时，而后端已成功、浏览器却只拿到空响应。
        if (normalizedModel === 'wawa-ai-auto') {
            return true;
        }

        // 匿名用户不可通过流式端点直接调用具体模型。
        if (!this.currentUser) {
            return false;
        }

        if (isManualSearch) {
            return true;
        }

        // 图片模型走独立生图流程，不走文本流式
        const imageModels = new Set(['wawa-image-2', 'nano-banana']);
        if (imageModels.has(normalizedModel)) {
            return false;
        }

        return true;
    }

    // 将“引用消息”注入用户请求，明确告诉模型本次提问引用了哪条消息
    composeMessageWithQuote(message, quotedMessage) {
        const userMessage = (message || '').trim();
        if (!quotedMessage || !quotedMessage.content) {
            return userMessage;
        }

        const quoteRole = quotedMessage.role === 'assistant' ? 'AI' : '用户';
        const rawQuoteContent = String(quotedMessage.content || '').trim();
        const quoteContent = rawQuoteContent.length > 2000
            ? `${rawQuoteContent.slice(0, 2000)}...(引用内容过长，已截断)`
            : rawQuoteContent;
        const fallbackUserMessage = userMessage || '请基于以上引用内容继续回答。';

        return [
            '[引用消息]',
            `角色: ${quoteRole}`,
            `内容: ${quoteContent}`,
            '[/引用消息]',
            '',
            `用户问题: ${fallbackUserMessage}`
        ].join('\n');
    }

    isLikelyCodeOnlyMessage(message) {
        const text = String(message || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
        if (text === '' || text.includes('```')) {
            return false;
        }

        const lines = text.split('\n').filter(line => line.trim() !== '');
        if (lines.length === 0) {
            return false;
        }

        let codeSignals = 0;
        if (/^\s*(?:<\?php|import\s+|from\s+\S+\s+import|def\s+\w+\(|class\s+\w+|function\s+\w+\(|const\s+\w+|let\s+\w+|var\s+\w+|#include\s+|package\s+\S+|public\s+(?:class|interface|static)|private\s+\w+|SELECT\b|INSERT\b|UPDATE\b|DELETE\b|CREATE\b|ALTER\b|DROP\b)/mi.test(text)) {
            codeSignals += 1;
        }
        if (/[{};=<>()[\]\/\\]/.test(text)) {
            codeSignals += 1;
        }
        if (/\b(?:console\.log|print\(|printf\(|System\.out\.println|return\b|if\s*\(|for\s*\(|while\s*\(|switch\s*\()/mi.test(text)) {
            codeSignals += 1;
        }
        if (/^\s{2,}\S/m.test(text)) {
            codeSignals += 1;
        }

        if (lines.length >= 3 && codeSignals >= 1) {
            return true;
        }
        if (lines.length >= 2 && codeSignals >= 2) {
            return true;
        }
        if (lines.length === 1 && codeSignals >= 2) {
            return true;
        }

        return false;
    }

    wrapCodeMessageForModel(message) {
        const code = String(message || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^\n+|\n+$/g, '');
        if (code === '') {
            return '';
        }

        return [
            '[用户直接粘贴的代码，请按代码块理解]',
            '```text',
            code,
            '```',
            '',
            '请先完整理解上面的代码，再直接回答或指出问题。'
        ].join('\n');
    }

    prepareOutgoingMessage(message, quotedMessage, attachments = []) {
        const normalizedMessage = String(message || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const trimmedMessage = normalizedMessage.trim();

        if (quotedMessage && quotedMessage.content) {
            return this.composeMessageWithQuote(trimmedMessage, quotedMessage);
        }

        if (attachments.length === 0 && this.isLikelyCodeOnlyMessage(normalizedMessage)) {
            return this.wrapCodeMessageForModel(normalizedMessage);
        }

        return trimmedMessage;
    }

    syncAnonymousUsage(usage) {
        if (this.currentUser || !this.accessControl || !usage) return false;
        const count = Number(usage.count);
        const limit = Number(usage.limit);
        if (!Number.isFinite(count) || count < 0 || !Number.isFinite(limit) || limit < 0) return false;
        if (typeof this.accessControl.updateUsage === 'function') {
            this.accessControl.updateUsage({ ...usage, count, limit });
        } else {
            // Existing AccessControl scripts may still be browser-cached.
            this.accessControl.anonymousLimit = Math.floor(limit);
            if (typeof this.accessControl.updateCount === 'function') this.accessControl.updateCount(Math.floor(count));
            else this.accessControl.anonymousCount = Math.floor(count);
        }
        this._anonymousUsageRevision = (this._anonymousUsageRevision || 0) + 1;
        return true;
    }

    buildAnonymousHistory(sessionId) {
        if (this.currentUser) return [];
        const messages = typeof anonymousStorage !== 'undefined'
            ? anonymousStorage.getMessages(sessionId) : (this.allMessages || []);
        const selected = [];
        let remaining = 16000;
        let remainingImages = 4;
        for (const item of messages.slice(-20).reverse()) {
            if (!item || !['user', 'assistant'].includes(item.role)) continue;
            const content = String(item.content || '').slice(0, Math.min(6000, remaining));
            remaining -= content.length;
            const attachments = [];
            if (item.role === 'user' && remainingImages > 0) {
                for (const attachment of (Array.isArray(item.attachments) ? item.attachments : [])) {
                    const mime = String(attachment.type || attachment.mime_type || '');
                    if (!['images','audios'].includes(attachment.category) && !mime.startsWith('image/') && !mime.startsWith('audio/')) continue;
                    const normalized = this.normalizeUploadedAttachment(attachment);
                    if (!normalized.url || !/^https?:\/\//i.test(normalized.url) || normalized.url.length > 2048) continue;
                    // Never copy cached base64/file payloads into routing
                    // history. Replay only small attachment metadata + URL.
                    const historicalAttachment = { url: normalized.url, category: attachment.category === 'audios' ? 'audios' : 'images', type: mime.slice(0, 80) || 'image' };
                    for (const field of ['path', 'name', 'source', 'key', 'bucket', 'mime_type']) {
                        if (typeof normalized[field] === 'string') historicalAttachment[field] = normalized[field].slice(0, field === 'path' ? 1024 : 255);
                    }
                    attachments.push(historicalAttachment);
                    if (--remainingImages === 0) break;
                }
            }
            if (content || attachments.length) {
                selected.unshift({ role: item.role, content, attachments, created_at: item.created_at,
                    media_job: item.role === 'assistant' ? (item.media_job || (item.attachments || []).find(a=>a.media_job)?.media_job || undefined) : undefined });
            }
            // Text exhaustion must not erase a recent referenced image.
            if (remaining <= 0 && remainingImages <= 0) break;
        }
        return selected;
    }

    normalizeUploadedAttachment(attachment) {
        const result = { ...attachment };
        delete result.display_url;
        delete result.origin_url;
        try {
            let rawUrl = typeof result.url === 'string' ? result.url.trim() : '';
            if (!rawUrl && typeof result.path === 'string' && result.path.trim() !== '') {
                rawUrl = 'uploads/' + result.path.replace(/^\/?uploads\//, '').replace(/^\//, '');
            }
            if (!rawUrl) return result;
            if (/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\r\n]+$/i.test(rawUrl)) return result;
            const url = new URL(rawUrl, window.location.href);
            if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
                result.url = '';
                return result;
            }
            if (url.host === window.location.host && window.location.protocol === 'https:') {
                url.protocol = 'https:';
            }
            if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
                const cfg = window.WAWA_STORAGE || {};
                let key = null;
                if (!url.search && !url.hash) {
                    for (const base of [cfg.display_base, cfg.origin_base, cfg.hosted_base]) {
                        if (!base) continue;
                        const known = new URL(base);
                        const prefix = known.pathname.replace(/\/$/, '') + '/';
                        if (url.hostname === known.hostname && url.port === known.port && url.pathname.startsWith(prefix)) {
                            key = url.pathname.slice(prefix.length); break;
                        }
                    }
                    if (key === null && cfg.legacy_base && (cfg.legacy_hosts || []).includes(url.hostname)) {
                        const match = url.pathname.match(/\/uploads\/((?:images|audios|videos|documents|media-inputs)\/[A-Za-z0-9_-]+\.[a-zA-Z0-9]+)$/);
                        if (match) key = cfg.legacy_base + match[1];
                    }
                }
                if (key && !/[\x00-\x20\x7f\\?#]/.test(key) && !/%(?:2e|2f|5c|00)/i.test(key) && key.split('/').every(p => p && p !== '.' && p !== '..')) {
                    result.url = (cfg.display_base || cfg.origin_base) + '/' + key;
                    result.display_url = result.url;
                    result.origin_url = cfg.origin_base + '/' + key;
                } else result.url = url.href;
            }
        } catch (error) {}
        return result;
    }

    bindComposerEvents() {
        const composer = document.getElementById('messageInput');
        composer.addEventListener('compositionstart', () => { this._composerComposing = true; });
        composer.addEventListener('compositionend', () => {
            this._composerComposing = false;
            this._composerCommitAt = performance.now();
            this.updateSendButton();
        });
        composer.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                if (this.isComposerConfirming(e) || e.repeat) return;
                e.preventDefault();
                this.sendMessage();
            }
        });
        document.getElementById('messageInput').addEventListener('input', () => this.updateSendButton());

    }

    isComposerConfirming(event) {
        return !!(event.isComposing || this._composerComposing || event.keyCode === 229
            || (this._composerCommitAt != null && performance.now() - this._composerCommitAt < 100));
    }

    async sendMessage() {
        if (this.loginUnlockPending) { this.showNotification('请先解锁登录状态', 'warning'); return; }
        if (this.isLoading) return this.steerActiveTurn();
        if (this._sendPromise) return;
        const pending = this.sendMessageTurn();
        this._sendPromise = pending;
        try { await pending; } finally { if (this._sendPromise === pending) this._sendPromise = null; }
    }

    async steerActiveTurn() {
        const turn = this._activeChatTurn;
        const input = document.getElementById('messageInput');
        if (!turn || turn.steered || this._steering || !input?.value.trim()) return;
        if (String(this.currentSession?.id) !== String(turn.sessionId) || this.currentUser !== turn.user) {
            this.showNotification('请在当前回答的对话中补充要求', 'info'); return;
        }
        this._steering = true; this.updateSendButton();
        const cancelController = new AbortController();
        const cancelTimer = setTimeout(()=>cancelController.abort(),15000);
        try {
            const response = await fetch('api/chat-turn.php', {
                method: 'POST', credentials: 'same-origin', signal:cancelController.signal,
                headers: {'Content-Type':'application/json','X-WebChat-Action':'steer', ...(turn.user ? {'X-WebChat-Login-Expected':'1'} : {})},
                body: JSON.stringify({session_id:turn.sessionId,request_id:turn.id,message:turn.message,attachments:turn.attachments})
            });
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.error || '补充要求暂未发送，请重试');
            if (result.state !== 'cancelled') {
                this.showNotification(result.state === 'committed' ? '任务已开始，补充内容已留在输入框' : '回答已完成，可继续发送补充要求', 'info');
                return;
            }
            turn.steered = true;
            turn.controller?.abort();
            this.showNotification('已收到补充，正在调整回答', 'info');
            await this._sendPromise;
            if (String(this.currentSession?.id) !== String(turn.sessionId) || this.currentUser !== turn.user) return;
            // The original user turn stays in history; the next call sees both requests.
            this._steering = false;
            this._sendPromise = null;
            return this.sendMessage();
        } catch (error) {
            this.showNotification(error.message || '补充要求发送失败，内容已保留', 'error');
        } finally { clearTimeout(cancelTimer); this._steering = false; this.updateSendButton(); }
    }

    stopActiveGeneration() {
        const turn = this._activeChatTurn;
        if (!turn || turn.steered || turn.userStopped || this._steering) {
            if (window.WawaInternalTools?.hasActiveRunningBrowser?.()) {
                window.WawaInternalTools.pauseActiveBrowser();
                this.showNotification('已停止 AI 操作，云浏览器保持打开，3 分钟无操作自动关闭', 'info');
                this.updateSendButton();
            }
            return;
        }
        turn.userStopped = true;
        this.updateSendButton();
        turn.controller?.abort();
        // 协作通知后端终止当前生成任务并释放会话锁（非阻塞，前端立即响应）
        try {
            const cancelController = new AbortController();
            const cancelTimer = setTimeout(() => cancelController.abort(), 6000);
            fetch('api/chat-turn.php', {
                method: 'POST',
                credentials: 'same-origin',
                keepalive: true,
                signal: cancelController.signal,
                headers: {
                    'Content-Type': 'application/json',
                    'X-WebChat-Action': 'steer',
                    ...(turn.user ? { 'X-WebChat-Login-Expected': '1' } : {})
                },
                body: JSON.stringify({
                    session_id: turn.sessionId,
                    request_id: turn.id,
                    message: turn.message,
                    attachments: turn.attachments
                })
            }).catch(() => {}).finally(() => clearTimeout(cancelTimer));
        } catch (e) {}
    }

    // One owned request at a time. Steering cancels it before starting its successor.
    async sendMessageTurn() {
        if (this.isLoading || this._activeUploads > 0 || this._preparingUploads > 0) return;
        const documentBytes=this.attachments.filter(a=>a.source==='local_text').reduce((n,a)=>n+new TextEncoder().encode(a.text||'').length,0);
        if(documentBytes>8388608){this.showNotification('本轮文档文字超过8MiB，请减少文档或点击附件选取部分文字','warning');return;}

        if(this.attachments.length>3){this.showNotification('每次最多上传3个文件（含图片和文本）','warning');return;}
        if (!this.hasSandboxFiles() && await window.WawaResearch?.beforeSend(this)) return;

        const sendRevision = this._messageSendRevision = (this._messageSendRevision || 0) + 1;
        const requestUser = this.currentUser;

        // 立即设置加载状态并禁用发送按钮，防止重复点击
        this.isLoading = true;
        this.updateSendButton();
        this.disableUserInput(true);

        const messageInput = document.getElementById('messageInput');
    const rawMessage = messageInput.value || (this.attachments.some(a=>a.source==='local_text') ? '请阅读并概括所附文档。' : '');
    const message = rawMessage.trim();
        const quotedMessage = this.currentQuotedMessage ? { ...this.currentQuotedMessage } : null;
        const hasQuotedMessage = !!(quotedMessage && quotedMessage.content);
    let requestMessage = this.composeMessageWithQuote(message, quotedMessage);
        const displayMessage = message || (hasQuotedMessage ? '（引用消息）' : '');
        const titleSeed = message || (hasQuotedMessage ? `引用: ${String(quotedMessage.content).slice(0, 40)}` : requestMessage);

        if (!message && this.attachments.length === 0 && !hasQuotedMessage) {
            this.showNotification('请输入消息内容', 'error');
            this.isLoading = false;
            this.updateSendButton();
            this.disableUserInput(false);
            return;
        }

        // 检查匿名用户的访问限制
        if (!this.currentUser && this.accessControl && this.accessControl.isPublicDomain) {
            // 检查消息数量限制（使用canSendMessage方法）
            const checkResult = this.accessControl.canSendMessage();
            if (!checkResult.allowed) {
                this.showNotification(`⚠️ ${checkResult.message}`, 'warning', 5000);
                this.isLoading = false;
                this.updateSendButton();
                this.disableUserInput(false);

                return;
            }

            // 预先增加计数（发送前锁定配额）
            this.accessControl.incrementCount();
        }





        // 检查图片总大小
        if (this.attachments.length > 0) {
            // 计算所有附件的总大小
            let totalSize = 0;
            const imageAttachments = this.attachments.filter(att =>
                att.category === 'images' || ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(String(att.path || att.url || '').split('?')[0].split('.').pop().toLowerCase())
            );

            for (const attachment of imageAttachments) {
                if (attachment.size) {
                    totalSize += attachment.size;
                }
            }

            const totalSizeMB = totalSize / (1024 * 1024);

            const uploadPolicy = this.getUploadPolicy();
            if (imageAttachments.some(attachment => Number(attachment.size) > uploadPolicy.maxBytes)) {
                this.showNotification(
                    `每张图片最大${uploadPolicy.maxMb}MB，请压缩后再上传。`,
                    'error',
                    8000
                );
                this.isLoading = false;
                this.updateSendButton();
                this.disableUserInput(false);
                return;
            }

            // 如果图片总大小超过5MB，警告用户
            if (totalSizeMB > 5) {
                this.showNotification(
                    `⚠️ 图片较大（${totalSizeMB.toFixed(2)}MB），可能会造成上传缓慢`,
                    'warning',
                    5000
                );
            }
        }

        if (this.currentSession && String(this.currentSession.id).startsWith('temp-') && this._pendingCreateSessionPromise) {
            await this._pendingCreateSessionPromise;
        }

        if (!this.currentSession || (this.currentUser && (String(this.currentSession.id).startsWith('anon_') || String(this.currentSession.id).startsWith('temp-')))) {
            // 登录切换后，本地匿名会话不能作为数据库会话继续提交。
            // 创建新会话
            await this.createNewSession();
            if (!this.currentSession) {
                this.isLoading = false;
                this.updateSendButton();
                this.disableUserInput(false);
                return;
            }
        }

        // 固定本次发送所属的会话。发送过程中包含多个 await，用户可能
        // 同时删除/切换会话，不能在恢复执行后继续读取 currentSession.id。
        const activeSessionId = this.currentSession && this.currentSession.id != null
            ? this.currentSession.id
            : null;
        if (activeSessionId == null || activeSessionId === '') {
            this.showNotification('当前会话已失效，请重新创建会话', 'error');
            this.isLoading = false;
            this.updateSendButton();
            this.disableUserInput(false);
            return;
        }

        let thinkingMessageId = null; // 在try外部定义
        let messageSendSuccess = false; // 标记消息是否发送成功
        const assistantRecoverySnapshot = this.captureAssistantRecoverySnapshot();
        // Take this snapshot before saving the current user turn; a fallback
        // must reuse the same history rather than duplicate the new question.
        const anonymousHistory = this.buildAnonymousHistory(activeSessionId);
        const anonymousUsageRevisionBefore = this._anonymousUsageRevision || 0;
        this._activeMediaRequestId = window.crypto?.randomUUID?.() || `request-${Date.now()}-${Math.random().toString(36).slice(2)}`;

        try {
            const model = document.getElementById('modelSelect').value;

            if (!this.isModelSelectableByCurrentUser(model)) {
                const modelSelect = document.getElementById('modelSelect');
                const defaultModel = this.getDefaultSelectableModel();
                if (modelSelect) {
                    modelSelect.value = defaultModel;
                }
                this.syncModelDropdownSelection(defaultModel);
                this.updateModelDisplay({ target: { value: defaultModel } });
                this.showNotification('当前账号无权使用该模型，已切换到默认模型', 'warning');
                this.isLoading = false;
                this.updateSendButton();
                this.disableUserInput(false);
                return;
            }

            // 独立 Banana 图片模型不进入文本聊天分发。
            if (!this.hasSandboxFiles() && (model === 'wawa-image-2' || model === 'nano-banana')) {
                await this.generateImage(requestMessage || displayMessage);
                this.isLoading = false;
                this.updateSendButton();
                this.disableUserInput(false);
                return;
            }

            // 检查Pro权限
            // 检查Pro权限 (已移除，由后端控制)


            // 立即添加用户消息到UI（这会自动移除欢迎消息）
            const userMessage = {
                role: 'user',
                request_id: this._activeMediaRequestId,
                            memory: window.WawaInternalTools?.memoryAllowed(activeSessionId) ?? true,
                content: displayMessage,
                quoted_message: hasQuotedMessage ? quotedMessage : null,
                attachments: this.attachments.length > 0 ? this.attachments.map(a => a.source === 'local_text' ? {source:a.source,type:a.type,category:a.category,name:a.name,pages:a.pages} : a) : undefined,
                created_at: new Date().toISOString()
            };
            this.addMessageToUI(userMessage);
            // 同步更新allMessages数组
            this.allMessages.push(userMessage);

            // 发送后自动收起侧边栏（桌面端且未固定）
            this.collapseSidebarOnSend();

            // 匿名用户保存到LocalStorage
            if (!this.currentUser && typeof anonymousStorage !== 'undefined') {
                anonymousStorage.addMessage(activeSessionId, userMessage);
            }

            // 立即添加AI思考状态消息
            thinkingMessageId = this.addThinkingMessage();

            // 清空输入
            const userAttachments = [...this.attachments]; // 保存附件引用
            requestMessage = this.prepareOutgoingMessage(rawMessage, quotedMessage, userAttachments);
            const turn = this._activeChatTurn = {id:this._activeMediaRequestId,sessionId:activeSessionId,user:requestUser,
                message:requestMessage,attachments:userAttachments.filter(a=>a.source!=='local_text'),controller:new AbortController(),steered:false,userStopped:false};
            messageInput.value = '';
            this.attachments = [];
            this.updateAttachmentPreview();
            this.clearQuotedMessage(); // 已进入发送流程，清理引用预览
            this.scrollToBottom(true);
            this.disableUserInput(true); // Enable guidance only after the original text was captured and cleared.
            this.updateSendButton();

            // 检查是否启用联网搜索功能
            const searchToggle = document.getElementById('searchToggle');
            const searchChecked = searchToggle && searchToggle.checked;

            // 智能判断是否使用搜索：
            // 1. 如果搜索按钮未勾选，则不使用搜索
            // 2. 如果是用户手动启用的搜索（searchAutoEnabled=false），则使用搜索
            // 3. 如果是路由自动启用的搜索（searchAutoEnabled=true），则走路由判断，让路由决定
            const isManualSearch = searchChecked && !this.searchAutoEnabled;
            const enableSearch = isManualSearch;

            // 判断是否使用流式API
            // 规则：
            // 1. 手动搜索：优先流式（实时展示联网检索结果）
            // 2. 已登录且手选具体模型：优先流式
            // 3. wawa-ai-auto：优先流式；不支持时自动回退 /chat/messages
            const useStream = this.shouldUseStreamMode(model, isManualSearch);

            const isAutoModel = typeof model === 'string' && model.trim() === 'wawa-ai-auto';
            const sendViaRegularApi = async () => {
                // 使用普通API（保留原有智能路由/生图确认逻辑）
                let regularResponse;
                try {
                    regularResponse = await this.apiCall('/chat/messages', {
                        method: 'POST', signal: turn.controller.signal,
                        body: {
                            session_id: activeSessionId,
                            message: requestMessage,
                            model: model,
                            attachments: userAttachments.filter(a => a.source !== 'local_text'),
                            document_context: userAttachments.filter(a => a.source === 'local_text').map(a => ({name:a.name,text:a.text,pages:a.pages})),
                            anonymous_history: anonymousHistory,
                            request_id: this._activeMediaRequestId,
                            webchat_interruptible: true,
                            enable_search: enableSearch // 启用联网搜索时会使用 Pro 模型
                        }
                    });
                } catch (apiError) {
                    if(turn.steered || turn.userStopped) throw apiError;
                    if(apiError.authExpired) throw apiError;
                    const recoveredMedia = await window.WawaMedia?.recover(this._activeMediaRequestId);
                    if (recoveredMedia) return recoveredMedia;
                    const recoveredResponse = await this.recoverAssistantMessageFromServer(
                        activeSessionId,
                        assistantRecoverySnapshot
                    );

                    if (recoveredResponse) {
                        return recoveredResponse;
                    }

                    throw apiError;
                }

                // 如果后端要求切换到流式模式（例如智能路由到了复杂思考模型）
                if (regularResponse.switch_to_stream) {
                    this.showNotification(regularResponse.message || '正在切换到深度思考模式...', 'info');

                    // 如果后端检测到需要自动启用搜索，先自动勾选搜索按钮
                    if (regularResponse.auto_enable_search) {
                        const searchToggle = document.getElementById('searchToggle');
                        const searchLabel = document.getElementById('searchToggleLabel');
                        if (searchToggle && !searchToggle.checked) {
                            searchToggle.checked = true;
                            if (searchLabel) {
                                searchLabel.classList.add('checked');
                            }
                            // 标记为自动启用模式
                            this.searchAutoEnabled = true;
                            // 显示更详细的提示
                            this.showNotification('🌐 智能检测: 已自动启用联网搜索，为您获取最新信息', 'success', 4000);
                        }
                    } else {
                        // 路由没有要求搜索，如果搜索按钮是自动模式开启的，静默关闭它
                        if (this.searchAutoEnabled) {
                            const searchToggle = document.getElementById('searchToggle');
                            const searchLabel = document.getElementById('searchToggleLabel');
                            if (searchToggle && searchToggle.checked) {
                                searchToggle.checked = false;
                                if (searchLabel) {
                                    searchLabel.classList.remove('checked');
                                }
                                // 静默关闭，不显示通知
                            }
                            this.searchAutoEnabled = false;
                        }
                    }

                    // 切换到流式API
                    regularResponse = await this.sendMessageStream(
                        activeSessionId,
                        requestMessage,
                        regularResponse.target_model, // 使用路由后的模型
                        userAttachments,
                        regularResponse.enable_thinking, // 启用思考
                        thinkingMessageId,
                        regularResponse.auto_enable_search || false, // 传递搜索开关给流式API
                        assistantRecoverySnapshot,
                        anonymousHistory
                    );
                } else {
                    // 路由没有要求切换到流式模式，也没有要求搜索
                    // 如果搜索按钮是自动模式开启的，静默关闭它
                    if (this.searchAutoEnabled) {
                        const searchToggle = document.getElementById('searchToggle');
                        const searchLabel = document.getElementById('searchToggleLabel');
                        if (searchToggle && searchToggle.checked) {
                            searchToggle.checked = false;
                            if (searchLabel) {
                                searchLabel.classList.remove('checked');
                            }
                            // 静默关闭，不显示通知
                        }
                        this.searchAutoEnabled = false;
                    }
                }

                return regularResponse;
            };

            let response;

            if (useStream) {
                // 使用流式API（手动搜索、手选模型、或 wawa-ai-auto）
                const streamModel = model;
                const streamEnableThinking = !!isManualSearch;
                response = await this.sendMessageStream(
                    activeSessionId,
                    requestMessage,
                    streamModel,
                    userAttachments,
                    streamEnableThinking,
                    thinkingMessageId,
                    enableSearch,
                    assistantRecoverySnapshot,
                    anonymousHistory
                );

                // wawa-ai-auto 仅在后端显式要求回退时，自动走普通接口
                const shouldFallbackToRegular = isAutoModel &&
                    response &&
                    response.success !== true &&
                    response.should_fallback_to_standard === true;

                if (shouldFallbackToRegular) {
                    this.showNotification('智能路由流式暂不可用，已自动回退兼容模式', 'info', 3000);
                    response = await sendViaRegularApi();
                }
            } else {
                response = await sendViaRegularApi();
            }

            const usage = response && (response.anonymous_usage ||
                (Number.isFinite(Number(response.count)) && Number.isFinite(Number(response.limit))
                    ? { count: response.count, limit: response.limit } : null));
            if (!this.currentUser && usage && this.accessControl) {
                this.syncAnonymousUsage(usage);
            }

            // 移除思考状态消息
            this.removeThinkingMessage(thinkingMessageId);

            if (turn.steered) return;
            // 检查是否路由到图片生成
            if (response.route_to_image && response.is_image_generation) {
                const targetModel = response.target_model;
                this.showNotification(`🎨 智能路由: 检测到图片生成需求，正在生成...`, 'info');

                // 移除之前的思考消息（如果有），完全交给generateImage处理
                if (thinkingMessageId) {
                    this.removeThinkingMessage(thinkingMessageId);
                    thinkingMessageId = null; // 防止finally块再次尝试移除
                }

                // 调用图片生成 (skipUI=true，只跳过用户消息添加，不跳过思考消息)
                // 传递 userAttachments，因为此时 this.attachments 已被清空
                await this.generateImage(requestMessage || displayMessage, targetModel, true, userAttachments);

                this.isLoading = false;
                this.updateSendButton();
                this.disableUserInput(false);
                return;
            }

            if (response.success && (typeof response.content !== 'string' || response.content.trim() === '')) {
                response = { ...response, success: false, error: '模型没有返回有效回复，请重试。' };
            }

            if (turn.steered) return;
            if (response.success) {
                // 标记发送成功
                messageSendSuccess = true;

                // 若服务端在发送前触发了 120K 压缩或自动重定向至最新会话，先同步本地会话 ID，再校准回复与标题
                const preSessionSwitched = response.session_switched || null;
                const postContextCompaction = response.context_compaction || null;
                if (preSessionSwitched && preSessionSwitched.target_session_id) {
                    activeSessionId = preSessionSwitched.target_session_id;
                    this.applyLiveSessionSwitch(preSessionSwitched, false);
                }

                // 流式场景下做一次后端校准，避免前端解析抖动导致的截断
                if (useStream && !response.media_job && !response.sandbox_job && !response.website && !response.user_stopped) {
                    response = await this.reconcileStreamResponseWithServer(activeSessionId, response, assistantRecoverySnapshot);
                    if (preSessionSwitched && !response.session_switched) response.session_switched = preSessionSwitched;
                    if (postContextCompaction && !response.context_compaction) response.context_compaction = postContextCompaction;
                }

                // 如果是智能路由，显示路由信息
                if (response.is_auto_routed && response.route_info) {
                    const routeInfo = response.route_info;
                    const score = routeInfo.score || '?';
                    if (this.currentUser && this.currentUser.is_admin) {
                        const routedModel = response.routed_model || response.model;
                        this.showNotification(`🤖 智能路由: 评分${score}分，使用${routedModel}`, 'info', 3000);
                    }
                }

                // 添加AI回复（包含思考内容）
                const assistantMessage = {
                    role: 'assistant',
                    request_id: this._activeMediaRequestId,
                    content: response.content,
                    webchat_ui: response.webchat_ui || null,
                    created_at: new Date().toISOString(),
                    thinking_content: response.thinking_content || null,  // 添加思考内容
                    has_thinking: response.has_thinking || response.show_thinking || false,  // 标记是否有思考
                    is_proxy: response.is_proxy || false,  // 标记是否使用代理
                    partial_response: response.partial_response === true,
                    user_stopped: response.user_stopped === true,
                    interruption_reason: response.interruption_reason || null,
                    browser_job: response.browser_job || null,
                    research_job: response.research_job || null,
                    website: response.website || null,
                    sandbox_job: response.sandbox_job || null,
                    media_job: response.media_job || null,
                    attachments: response.media_job
                        ? [{type: "media_job", category: "media_jobs", name: "生成任务", media_job: response.media_job}]
                        : (response.research_job ? [{type: "research_job", id: response.research_job.id}] : undefined)
                };
                // 同步更新allMessages数组，并推进分页偏移量，避免上滑加载历史时把刚发的消息重复拉回
                this.allMessages.push(assistantMessage);
                this.messagesOffset = Math.max(this.messagesOffset || 0, 0) + 2;

                // 匿名用户保存到LocalStorage
                if (!this.currentUser && typeof anonymousStorage !== 'undefined') {
                    const persisted = anonymousStorage.addMessage(activeSessionId, assistantMessage);
                    if (persisted === false) {
                        this.showNotification('浏览器无法保存会话，回复已保留在当前页面；请勿刷新。', 'warning', 8000);
                    }
                }

                const shouldProgressiveRender =
                    !response.webchat_ui && !response.media_job && !response.browser_job && !response.research_job && !response.sandbox_job && !response.website && typeof response.content === 'string' &&
                    response.content.length > 0 &&
                    (
                        !useStream ||
                        response.had_live_stream === false ||
                        (useStream && (response.live_chunk_count || 0) <= 1)
                    );

                if (shouldProgressiveRender) {
                    await this.addAssistantMessageProgressively(assistantMessage);
                } else {
                    this.addMessageToUI(assistantMessage);
                }

                if (response.user_stopped) {
                    this.showNotification('已暂停生成，已保留当前输出内容', 'info', 3000);
                } else if (response.partial_response) {
                    this.showNotification('连接中断，已保留收到的回复；可继续追问。', 'warning', 5000);
                }

                // Metadata is optional; failure must never discard a delivered
                // reply or prevent the anonymous LocalStorage write above.
                try {
                    await this.updateSessionMetaIfNeeded(titleSeed, model, response, searchChecked, activeSessionId);
                } catch (metaError) {
                    console.warn('更新会话标题失败:', metaError.message);
                }

                // 检查匿名用户剩余次数并提示
                if (!this.currentUser && this.accessControl && this.accessControl.isPublicDomain) {
                    const remaining = this.accessControl.anonymousLimit - this.accessControl.anonymousCount;

                    if (remaining === 0) {
                        this.showNotification('今日匿名对话额度已用完，回复已保存；明天恢复额度。', 'warning', 6000);
                    } else if (remaining <= 2) {
                        this.showNotification(`⚠️ 今日还剩 ${remaining} 次免费对话机会`, 'info', 5000);
                    }
                }

                this.scrollToBottom();

                // 发送前若已自动切换至最新会话，同步拉取新会话压缩横幅元信息；发送后若超过 120K，触发后台自动压缩并切换最新会话（桌面与大屏手机均生效）
                if (response.session_switched && response.session_switched.target_session_id && this.currentUser) {
                    fetch(`api/context-compact.php?session_id=${encodeURIComponent(response.session_switched.target_session_id)}`, { credentials: 'same-origin' })
                        .then(r => r.ok ? r.json() : null)
                        .then(info => {
                            if (info?.success && info.compaction && this.currentSession && Number(this.currentSession.id) === Number(response.session_switched.target_session_id)) {
                                this.currentSessionCompaction = info.compaction;
                                this.renderCompactionBanner(document.getElementById('chatMessages'), info.compaction);
                            }
                        })
                        .catch(() => {});
                }
                if (response.context_compaction && !response.user_stopped) {
                    this.handlePostTurnContextCompaction(response.context_compaction, activeSessionId);
                }

                // 更新会话列表（延迟执行，避免影响当前消息显示）
                // 根据屏幕尺寸调整延迟时间
                let delay = 100;
                if (this.isMobile) {
                    const screenHeight = window.innerHeight;
                    if (screenHeight >= 900) {
                        // 大屏手机 (如 430*932) - 完全避免更新会话列表，防止消息丢失
                        // 不更新会话列表，保持消息稳定
                        return;
                    } else if (screenHeight >= 800) {
                        // 中等偏大屏幕 (如 393*852) - 完全避免更新会话列表，防止消息丢失
                        // 不更新会话列表，保持消息稳定
                        return;
                    } else if (screenHeight >= 700) {
                        // 中等屏幕 - 延长延迟时间，确保消息已保存
                        delay = 2000;
                    } else {
                        // 小屏手机 - 延长延迟时间，确保消息已保存
                        delay = 1500;
                    }
                }

                setTimeout(() => {
                    // 在移动端，只更新会话列表，不重新选择当前会话
                    if (this.isMobile) {
                        this.updateSessionListOnly();
                    } else {
                        this.loadSessions();
                    }
                }, delay);

                // 检查上下文警告
                if (response.context_warning) {
                    const estimatedTokens = response.estimated_tokens || 0;
                    const formattedTokens = estimatedTokens.toLocaleString();
                    this.showNotification(
                        `⚠️ 上下文较长（约${formattedTokens} tokens），建议开启新对话以获得更好的回复质量。`,
                        'warning'
                    );
                }
            } else if (turn.userStopped || response?.user_stopped) {
                this.showNotification('已暂停生成', 'info', 2500);
            } else {
                // 发送失败，不标记成功（messageSendSuccess保持false）

                // 检查是否是上下文过长错误
                if (response.context_too_long) {
                    const estimatedTokens = response.estimated_tokens || 0;
                    const limit = response.limit || 0;
                    const formattedTokens = estimatedTokens.toLocaleString();
                    const formattedLimit = limit.toLocaleString();

                    this.showNotification(
                        `❌ ${response.error}
当前: ${formattedTokens} tokens
限制: ${formattedLimit} tokens

点击左上角"+"号创建新对话`,
                        'error'
                    );
                } else if (response.is_thinking) {
                    // 后端检测到正在思考，提示用户
                    this.showNotification('⏳ ' + response.error, 'warning');
                } else {
                    this.showNotification(response.error, 'error');
                }
                this.renderInterruptedErrorMessage(response, message, userAttachments);
            }
        } catch (error) {
            if(this._activeChatTurn?.steered) return;
            if(this._activeChatTurn?.userStopped){
                this.showNotification('已暂停生成', 'info', 2500);
                return;
            }
            const errorMessage = String(error && error.message || '请求失败，请重试。');
            this.showNotification(!requestUser && errorMessage.includes('刷新页面查看')
                ? '没有收到有效回复，请重试；已显示的内容会保留。'
                : errorMessage, 'error');

            // Anonymous replies only exist in this page/browser storage. Never
            // reload their messages or claim a server recovery succeeded.
            if (requestUser && errorMessage.includes('刷新页面查看')) {
                setTimeout(async () => {
                    await this.recoverFailedSendWithoutReload(
                        activeSessionId, assistantRecoverySnapshot, sendRevision, requestUser
                    );
                }, 1500);
            }
        } finally {
            // 确保移除思考状态消息（如果存在）
            if (thinkingMessageId) {
                this.removeThinkingMessage(thinkingMessageId);
            }

            // 如果匿名用户发送失败，回滚计数
            if (!messageSendSuccess && !this.currentUser && this.accessControl && this.accessControl.isPublicDomain
                && (this._anonymousUsageRevision || 0) === anonymousUsageRevisionBefore) {
                this.accessControl.decrementCount();
            }

            this.isLoading = false;
            this._activeChatTurn = null;
            this.updateSendButton();
            this.disableUserInput(false);
        }
    }

    /** 异常/超时中断时保留已接收的思考内容并给出可一键重试的错误气泡，绝不静默清空画面。 */
    renderInterruptedErrorMessage(response, retryMessage = '', retryAttachments = []) {
        const chatMessages = document.getElementById('chatMessages');
        if (!chatMessages) return;
        const errText = String(response?.error || '请求未完成，请重试。');
        const thinkingText = String(response?.thinking_content || '').trim();
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai message-interrupted-error';
        const thinkingId = `thinking-err-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const thinkingHtml = thinkingText ? `
            <div class="thinking-section" id="${thinkingId}" style="margin-bottom:10px;">
                <div class="thinking-header" onclick="app.toggleThinkingContent('${thinkingId}')">
                    <i class="fas fa-brain thinking-icon"></i>
                    <span class="thinking-label">已保留的 AI 思考过程（未丢失）</span>
                    <i class="fas fa-chevron-up thinking-toggle"></i>
                </div>
                <div class="thinking-body" style="display: block;">
                    <div class="thinking-text">${this.escapeHtml(thinkingText)}</div>
                </div>
            </div>
        ` : '';
        messageDiv.innerHTML = `
            <div class="message-avatar avatar-ai">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path>
                </svg>
            </div>
            <div class="message-bubble bubble-ai">
                ${thinkingHtml}
                <div class="interrupted-error-box" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:rgba(239,68,68,0.08);border:1.5px solid rgba(239,68,68,0.35);">
                    <span style="color:#b91c1c;font-weight:600;font-size:13.5px;line-height:1.5;">⚠️ ${this.escapeHtml(errText)}</span>
                    ${retryMessage ? '<button type="button" class="interrupted-retry-btn" style="padding:6px 14px;border-radius:999px;border:2px solid #18181b;background:#fef08a;color:#18181b;font-weight:700;font-size:12.5px;cursor:pointer;white-space:nowrap;">重新发送</button>' : ''}
                </div>
            </div>
        `;
        const retryBtn = messageDiv.querySelector('.interrupted-retry-btn');
        if (retryBtn && retryMessage) {
            retryBtn.addEventListener('click', () => {
                messageDiv.remove();
                const input = document.getElementById('messageInput');
                if (input && !input.value.trim()) input.value = retryMessage;
                if (Array.isArray(retryAttachments) && retryAttachments.length && Array.isArray(this.attachments) && this.attachments.length === 0) {
                    retryAttachments.forEach(a => this.attachments.push({ ...a }));
                    this.updateAttachmentPreview?.();
                }
                this.sendMessage?.();
            });
        }
        chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
    }

    /**
     * 流式发送消息（支持边思考边显示）
     */
    async sendMessageStream(sessionId, message, model, attachments, enableThinking, thinkingMessageId, enableSearch = false, recoverySnapshot = null, anonymousHistory = null) {
        const chatMessages = document.getElementById('chatMessages');

        // 创建用于显示流式内容的消息元素
        let streamMessageDiv = null;
        let thinkingContent = '';
        let mainContent = '';
        let isThinkingPhase = true;
        let hadLiveStream = false;
        let contentChunkCount = 0;
        let streamCompleted = false;
        const streamMeta = {
            is_auto_routed: false,
            route_info: null,
            routed_model: null,
            session_switched: null,
            context_compaction: null,
            webchat_ui: {version:1,parts:[],steps:[]}
        };

        const cleanupStreamMessage = () => {
            if (streamMessageDiv && streamMessageDiv.parentNode) {
                streamMessageDiv.remove();
            }
            streamMessageDiv = null;
        };

        const buildBufferedSuccessResponse = (content, thinking = '', extra = {}) => {
            if (String(content || '').trim() === '') {
                const keptThinking = String(thinking || thinkingContent || '').trim();
                return {
                    success: false,
                    error: keptThinking ? '模型仅输出了思考过程，未能完成正文回复（已保留思考内容，可一键重试）' : '模型没有返回有效正文，请重试',
                    thinking_content: keptThinking || null,
                    has_thinking: !!keptThinking,
                    should_fallback_to_standard: model === 'wawa-ai-auto' || streamMeta.is_auto_routed
                };
            }
            return {
            success: true,
            content: content || '',
            webchat_ui: (streamMeta.webchat_ui.parts.length || streamMeta.webchat_ui.steps.length) ? streamMeta.webchat_ui : null,
            thinking_content: thinking || '',
            has_thinking: !!thinking,
            had_live_stream: false,
            live_chunk_count: content ? 1 : 0,
            is_proxy: true,
            browser_job: streamMeta.browser_job || null,
            research_job: streamMeta.research_job || null,
            website: streamMeta.website || null,
                        sandbox_job: streamMeta.sandbox_job || null,
                media_job: streamMeta.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
            route_info: streamMeta.route_info,
            routed_model: streamMeta.routed_model,
            session_switched: streamMeta.session_switched || extra.session_switched || null,
            context_compaction: streamMeta.context_compaction || extra.context_compaction || null,
            ...extra
            };
        };

        const buildPartialResponse = (reason) => {
            // Thinking alone is not an answer. Once answer text is received,
            // do not reroute the turn or erase it because the connection broke.
            if (mainContent.trim() === '') return null;
            cleanupStreamMessage();
            return buildBufferedSuccessResponse(mainContent, thinkingContent, {
                partial_response: true,
                stream_interrupted: true,
                interruption_reason: String(reason || '连接中断').slice(0, 300),
                should_fallback_to_standard: false,
                had_live_stream: hadLiveStream,
                live_chunk_count: contentChunkCount
            });
        };

        const activeTurn = this._activeChatTurn;
        const maxAutoContinues = 6;
        let resumeToken = null;
        let resumeAfterDrop = false;

        const attemptServerRecovery = async () => {
            const recoveredMedia = await window.WawaMedia?.recover(this._activeMediaRequestId);
            if (recoveredMedia) return recoveredMedia;
            const recovered = await this.recoverAssistantMessageFromServer(sessionId, recoverySnapshot);
            if (!recovered) {
                return null;
            }

            return {
                ...recovered,
                media_job: streamMeta.media_job || recovered.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
                route_info: streamMeta.route_info,
                routed_model: streamMeta.routed_model
            };
        };

        const ensureStreamMessage = () => {
            if (streamMessageDiv) {
                return streamMessageDiv;
            }
            streamMessageDiv = document.createElement('div');
            streamMessageDiv.className = 'message ai';
            streamMessageDiv.innerHTML = `
                <div class="message-avatar avatar-ai">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 8V4H8"></path>
                        <rect width="16" height="12" x="4" y="8" rx="2"></rect>
                        <path d="M2 14h2"></path>
                        <path d="M20 14h2"></path>
                        <path d="M15 13v2"></path>
                        <path d="M9 13v2"></path>
                    </svg>
                </div>
                <div class="message-bubble bubble-ai">
                    <div class="streaming-text"></div>
                </div>
            `;
            chatMessages.appendChild(streamMessageDiv);
            return streamMessageDiv;
        };

        const ensureThinkingContainer = () => {
            let el = document.getElementById(thinkingMessageId);
            if (el) return el;
            cleanupStreamMessage();
            isThinkingPhase = true;
            el = document.createElement('div');
            el.className = 'message ai thinking-message';
            el.id = thinkingMessageId;
            el.innerHTML = `
                <div class="message-avatar avatar-ai">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path>
                    </svg>
                </div>
                <div class="message-bubble bubble-ai">
                    <div class="thinking-animation"><span class="thinking-text">正在处理中…</span><span class="thinking-dots"><span class="dot"></span><span class="dot"></span><span class="dot"></span></span></div>
                </div>`;
            chatMessages.appendChild(el);
            this.scrollToBottom();
            return el;
        };

        // 更新思考消息状态：默认保持“正在思考”，仅搜索模式改文案
        const thinkingMsg = document.getElementById(thinkingMessageId);
        if (thinkingMsg) {
            const textEl = thinkingMsg.querySelector('.thinking-text');
            if (textEl && enableSearch) {
                textEl.textContent = '正在搜索资料';
                thinkingMsg.classList.add('search-mode');
                window.WawaInternalTools?.searchStatus('searching', thinkingMsg);
            }
        }

        const requestLoginEpoch = this._loginEpoch || 0;
        const canAutoContinueAfterDrop = (hop) => {
            return hop < maxAutoContinues
                && !!this._activeMediaRequestId
                && !activeTurn?.steered
                && !activeTurn?.userStopped
                && !activeTurn?.controller.signal.aborted
                && mainContent.trim() === '';
        };
        const showAutoContinueProgress = (attempt, maxAttempts, reasonText) => {
            const title = String(reasonText || '模型服务暂时中断，正在自动继续生成…').slice(0, 80);
            this.updateWebChatToolProgress({
                type: 'tool_status',
                tool: 'model_continue',
                phase: 'running',
                reason: title,
                step: {
                    id: 'auto-continue-' + attempt,
                    tool: 'model_continue',
                    summary: title,
                    status: 'running',
                    result_summary: `自动续跑（第 ${attempt}/${maxAttempts} 次），已保留本轮已完成步骤`,
                    ephemeral: true
                }
            }, document.getElementById(thinkingMessageId), streamMeta.webchat_ui, ensureThinkingContainer);
        };

        for (let continueHop = 0; continueHop <= maxAutoContinues; continueHop++) {
        const streamController = new AbortController();
        const cancelStream = () => streamController.abort();
        activeTurn?.controller.signal.addEventListener('abort', cancelStream, {once:true});
        if (activeTurn?.controller.signal.aborted) streamController.abort();
        let streamTimeout = null;
        let streamReader = null;
        const resetStreamTimeout = () => {
            clearTimeout(streamTimeout);
            // Bound a silent provider/connection; keep long active answers
            // alive as long as actual response text or server keepalives arrive.
            streamTimeout = setTimeout(() => streamController.abort(), 90000);
        };
        resetStreamTimeout();

        try {
            const requestBody = {
                session_id: sessionId,
                message: message,
                model: model,
                attachments: attachments.filter(a => a.source !== 'local_text'),
                document_context: attachments.filter(a => a.source === 'local_text').map(a => ({name:a.name,text:a.text,pages:a.pages})),
                anonymous_history: anonymousHistory || this.buildAnonymousHistory(sessionId),
                request_id: this._activeMediaRequestId,
                webchat_interruptible: true,
                supports_auto_continue: true,
                memory: window.WawaInternalTools?.memoryAllowed(sessionId) ?? true,
                enable_thinking: enableThinking,
                enable_search: enableSearch
            };
            if (resumeToken) requestBody.resume_token = resumeToken;
            if (resumeAfterDrop) requestBody.resume_after_drop = true;
            const response = await fetch('/api/chat-stream.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(this.currentUser ? {'X-WebChat-Login-Expected':'1'} : {})
                },
                body: JSON.stringify(requestBody),
                credentials: 'include',
                signal: streamController.signal
            });

            if (!response.ok) {
                if(response.status===401){
                    if (requestLoginEpoch === (this._loginEpoch || 0)) {
                        this.handleLoginExpired();
                    }
                    cleanupStreamMessage();
                    return {success:false,error:'登录状态已过期，请重新登录',auth_expired:true,should_fallback_to_standard:false};
                }
                if ([502, 503, 504, 520, 522, 524].includes(response.status) && canAutoContinueAfterDrop(continueHop)) {
                    const recoveredResponse = await attemptServerRecovery();
                    if (recoveredResponse) return recoveredResponse;
                    resumeToken = null;
                    resumeAfterDrop = true;
                    cleanupStreamMessage();
                    showAutoContinueProgress(continueHop + 1, maxAutoContinues, '服务响应超时，正在保留进度自动续跑…');
                    await new Promise(resolve => setTimeout(resolve, 600));
                    continue;
                }
                let errorMessage = `流式请求失败（HTTP ${response.status}）`;
                let shouldFallbackToStandard = false;
                try {
                    const errorText = await response.text();
                    if (errorText) {
                        try {
                            const errorJson = JSON.parse(errorText);
                            errorMessage = errorJson.error || errorJson.message || errorMessage;
                            shouldFallbackToStandard = !!errorJson.fallback_to_standard;
                            if (!this.currentUser && this.accessControl && errorJson.anonymous_usage) {
                                this.syncAnonymousUsage(errorJson.anonymous_usage);
                            }
                        } catch (e) {
                            errorMessage = `${errorMessage}: ${errorText.slice(0, 200)}`;
                        }
                    }
                } catch (e) {}
                cleanupStreamMessage();
                return {
                    success: false,
                    error: errorMessage,
                    should_fallback_to_standard: shouldFallbackToStandard
                };
            }

            if (!response.body || !response.body.getReader) {
                cleanupStreamMessage();
                const recoveredResponse = await attemptServerRecovery();
                if (recoveredResponse) {
                    return recoveredResponse;
                }
                return { success: false, error: '当前浏览器不支持流式响应' };
            }

            const reader = response.body.getReader();
            streamReader = reader;
            const decoder = new TextDecoder();
            let sseBuffer = '';
            let rawBody = '';

            // 兼容 OpenAI/兼容接口的多种增量字段结构
            const extractChunkText = (value) => {
                if (typeof value === 'string') {
                    return value;
                }
                if (Array.isArray(value)) {
                    return value.map(item => extractChunkText(item)).join('');
                }
                if (value && typeof value === 'object') {
                    if (typeof value.text === 'string') {
                        return value.text;
                    }
                    if (typeof value.content === 'string') {
                        return value.content;
                    }
                    if (typeof value.output_text === 'string') {
                        return value.output_text;
                    }
                    if (Array.isArray(value.parts)) {
                        const partsText = extractChunkText(value.parts);
                        if (partsText) {
                            return partsText;
                        }
                    }
                    if (value.message !== undefined) {
                        const messageText = extractChunkText(value.message);
                        if (messageText) {
                            return messageText;
                        }
                    }
                    if (value.delta !== undefined) {
                        const deltaText = extractChunkText(value.delta);
                        if (deltaText) {
                            return deltaText;
                        }
                    }
                    if (Array.isArray(value.choices)) {
                        const choicesText = extractChunkText(value.choices);
                        if (choicesText) {
                            return choicesText;
                        }
                    }
                    if (Array.isArray(value.candidates)) {
                        const candidatesText = extractChunkText(value.candidates);
                        if (candidatesText) {
                            return candidatesText;
                        }
                    }
                    if (value.content !== undefined) {
                        const nested = extractChunkText(value.content);
                        if (nested) {
                            return nested;
                        }
                    }
                    if (typeof value.reasoning_content === 'string') {
                        return value.reasoning_content;
                    }
                    if (typeof value.reasoning === 'string') {
                        return value.reasoning;
                    }
                    if (typeof value.thinking === 'string') {
                        return value.thinking;
                    }
                }
                return '';
            };

            const pickChunkText = (...candidates) => {
                for (const candidate of candidates) {
                    const text = extractChunkText(candidate);
                    if (text) {
                        return text;
                    }
                }
                return '';
            };

            const mergeRouteMeta = (chunk) => {
                if (chunk?.webchat_ui?.version === 1) streamMeta.webchat_ui=this.webChatUi({webchat_ui:chunk.webchat_ui});
                if (chunk?.media_job) streamMeta.media_job = chunk.media_job;
                if (chunk?.browser_job) streamMeta.browser_job = chunk.browser_job;
                if (chunk?.research_job) streamMeta.research_job = chunk.research_job;
                if (chunk?.sandbox_job) streamMeta.sandbox_job = chunk.sandbox_job;
                if (chunk?.website) streamMeta.website = chunk.website;
                if (chunk?.session_switched && typeof chunk.session_switched === 'object') {
                    streamMeta.session_switched = chunk.session_switched;
                }
                if (chunk?.context_compaction && typeof chunk.context_compaction === 'object') {
                    streamMeta.context_compaction = chunk.context_compaction;
                }
                if (!chunk || typeof chunk !== 'object') {
                    return;
                }

                if (!this.currentUser && this.accessControl && chunk.anonymous_usage) {
                    this.syncAnonymousUsage(chunk.anonymous_usage);
                }
                if (typeof chunk.is_auto_routed === 'boolean') {
                    streamMeta.is_auto_routed = chunk.is_auto_routed;
                } else if (chunk.type === 'route_meta') {
                    streamMeta.is_auto_routed = true;
                }

                if (chunk.route_info && typeof chunk.route_info === 'object') {
                    streamMeta.route_info = chunk.route_info;
                }

                const routedModel = typeof chunk.routed_model === 'string' ? chunk.routed_model.trim() : '';
                if (routedModel) {
                    streamMeta.routed_model = routedModel;
                }
            };

            const processChunk = (chunk) => {
                if (!chunk || typeof chunk !== 'object') {
                    return null;
                }

                if (chunk.type === 'turn_continue' && typeof chunk.resume_token === 'string' && chunk.resume_token) {
                    resetStreamTimeout();
                    return {
                        _turn_continue: true,
                        resume_token: chunk.resume_token,
                        attempt: Number(chunk.attempt) || (continueHop + 1),
                        max_attempts: Number(chunk.max_attempts) || maxAutoContinues,
                        reason: typeof chunk.reason === 'string' ? chunk.reason : '模型服务暂时中断，正在自动继续生成…'
                    };
                }

                if (chunk.type === 'tool_status') {
                    this.updateWebChatToolProgress(chunk, document.getElementById(thinkingMessageId), streamMeta.webchat_ui, ensureThinkingContainer);
                    resetStreamTimeout();return null;
                }
                if (chunk.type === 'session_switched' && chunk.target_session_id) {
                    streamMeta.session_switched = chunk;
                    this.applyLiveSessionSwitch(chunk, true);
                    resetStreamTimeout();return null;
                }
                if (chunk.type === 'context_compaction') {
                    streamMeta.context_compaction = chunk;
                    resetStreamTimeout();return null;
                }
                // 服务器撤回已显示的文字（工具执行前的过渡文字、只有闭合标签的思考链、切换兜底模型），改为显示 content 或恢复 loading 状态。
                if (chunk.type === 'content_reset') {
                    mainContent = typeof chunk.content === 'string' ? chunk.content : '';
                    if (chunk.reset_thinking === true) thinkingContent = '';
                    streamMeta.webchat_ui.parts = [];
                    if (mainContent === '') {
                        contentChunkCount = 0;
                        hadLiveStream = false;
                        isThinkingPhase = true;
                        cleanupStreamMessage();
                        ensureThinkingContainer();
                    } else if (streamMessageDiv) {
                        const textEl = streamMessageDiv.querySelector('.streaming-text');
                        if (textEl) this.updateRichStream(textEl, mainContent);
                    }
                    resetStreamTimeout();return null;
                }
                if (chunk.type === 'response_part' && chunk.part && typeof chunk.part.content === 'string') {
                    const index=Number(chunk.index);
                    if(Number.isInteger(index)&&index>=0&&index<24)streamMeta.webchat_ui.parts[index]=chunk.part;
                    resetStreamTimeout();return null;
                }
                mergeRouteMeta(chunk);

                // 纯元信息事件（路由信息透传），不参与内容渲染
                if (chunk.type === 'route_meta' && !chunk.content && !chunk.thinking && !chunk.done) {
                    return null;
                }

                if (chunk.error) {
                    const partial = buildPartialResponse(chunk.error);
                    if (partial) return partial;
                    const keptThinking = String(chunk.thinking_content || chunk.full_thinking || thinkingContent || '').trim();
                    cleanupStreamMessage();
                    return {
                        success: false,
                        error: chunk.error,
                        thinking_content: keptThinking || null,
                        has_thinking: !!keptThinking,
                        should_fallback_to_standard: !!chunk.fallback_to_standard,
                        fallback_reason: chunk.fallback_reason || null,
                        browser_job: streamMeta.browser_job || null,
                        research_job: streamMeta.research_job || null,
                        website: streamMeta.website || null,
                        sandbox_job: streamMeta.sandbox_job || null,
                media_job: streamMeta.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
                        route_info: streamMeta.route_info,
                        routed_model: streamMeta.routed_model
                    };
                }

                const chunkType = typeof chunk.type === 'string' ? chunk.type : '';
                const firstChoice = Array.isArray(chunk.choices) && chunk.choices.length > 0
                    ? chunk.choices[0]
                    : null;
                const choiceDelta = firstChoice && typeof firstChoice === 'object' && firstChoice.delta
                    ? firstChoice.delta
                    : {};
                const choiceMessage = firstChoice && typeof firstChoice === 'object' && firstChoice.message
                    ? firstChoice.message
                    : {};
                const rootDelta = chunk.delta && typeof chunk.delta === 'object' ? chunk.delta : {};

                const chunkThinking = pickChunkText(
                    chunk.full_thinking,
                    chunk.thinking,
                    chunk.thinking_content,
                    choiceDelta.reasoning_content,
                    choiceDelta.reasoning,
                    choiceDelta.thinking,
                    choiceMessage.reasoning_content,
                    choiceMessage.reasoning,
                    rootDelta.reasoning_content,
                    rootDelta.reasoning,
                    rootDelta.thinking
                );
                const chunkContent = pickChunkText(
                    chunk.full_content,
                    chunk.content,
                    choiceDelta.content,
                    choiceMessage.content,
                    rootDelta.content,
                    chunk.text,
                    chunk.output_text,
                    chunk.candidates
                );

                // 处理思考内容（兼容 type/thinking 双字段）
                const hasThinkingPayload =
                    (chunkType === 'thinking' && chunkThinking !== '') ||
                    (chunkType === '' && chunkThinking !== '');

                if (hasThinkingPayload) {
                    resetStreamTimeout();
                    thinkingContent = typeof chunk.full_thinking === 'string'
                        ? chunk.full_thinking : thinkingContent + chunkThinking;
                    const liveThinkingEl = document.getElementById(thinkingMessageId);
                    if (liveThinkingEl) {
                        const subEl = liveThinkingEl.classList.contains('has-webchat-tool-progress')
                            ? liveThinkingEl.querySelector('.webchat-live-sub')
                            : liveThinkingEl.querySelector('.thinking-text');
                        if (subEl) {
                            const maxLen = liveThinkingEl.classList.contains('has-webchat-tool-progress') ? 80 : 200;
                            const cleanThink = thinkingContent.replace(/\s+/g, ' ').trim();
                            const displayText = cleanThink.length > maxLen
                                ? '…' + cleanThink.slice(-maxLen)
                                : cleanThink;
                            if (displayText) subEl.textContent = displayText;
                            this.scrollToBottom();
                        }
                    }
                }

                // 处理正式内容（兼容 type/content 双字段）
                const hasContentPayload =
                    (chunkType === 'content' && chunkContent !== '') ||
                    (chunkType === '' && chunkContent !== '');

                if (hasContentPayload) {
                    resetStreamTimeout();
                    contentChunkCount++;
                    // Final/full message fields are snapshots, never another delta.
                    const isSnapshot = typeof chunk.full_content === 'string' ||
                        (chunk.done && typeof chunk.content === 'string') ||
                        typeof choiceMessage.content === 'string';
                    mainContent = isSnapshot ? chunkContent : mainContent + chunkContent;

                    // 至少收到 2 个内容 chunk 才按“真流式”渲染；
                    // 单 chunk 视为非实时，交给后续渐进渲染避免“一股脑输出”
                    if (contentChunkCount >= 2) {
                        hadLiveStream = true;
                        if (isThinkingPhase) {
                            isThinkingPhase = false;
                            this.removeThinkingMessage(thinkingMessageId);
                            ensureStreamMessage();
                        }

                        if (streamMessageDiv) {
                            const textEl = streamMessageDiv.querySelector('.streaming-text');
                            if (textEl) {
                                const visibleContent = this.splitInlineThinking(mainContent).content;
                                if(streamMeta.webchat_ui.parts.length)textEl.innerHTML=this.formatWebChatResponse(streamMeta.webchat_ui,visibleContent,{streaming:true});
                                else this.updateRichStream(textEl, visibleContent);
                            }
                        }
                        this.scrollToBottom();
                    }
                }

                if (chunk.done) {
                    streamCompleted = true;
                    cleanupStreamMessage();
                    const finalThinking = chunk.full_thinking || thinkingContent;
                    const finalContent = chunk.full_content || mainContent;
                    if (String(finalContent || '').trim() === '') return buildBufferedSuccessResponse('', finalThinking);
                    return contentChunkCount <= 1
                        ? buildBufferedSuccessResponse(finalContent, finalThinking, {
                            tokens: chunk.tokens,
                            response_time: chunk.response_time,
                            partial_response: chunk.partial_response === true,
                            session_switched: chunk.session_switched || streamMeta.session_switched || null,
                            context_compaction: chunk.context_compaction || streamMeta.context_compaction || null
                        })
                        : {
                            success: true,
                            content: finalContent,
                            webchat_ui: (streamMeta.webchat_ui.parts.length || streamMeta.webchat_ui.steps.length) ? streamMeta.webchat_ui : null,
                            partial_response: chunk.partial_response === true,
                            thinking_content: finalThinking,
                            has_thinking: !!finalThinking,
                            had_live_stream: hadLiveStream,
                            live_chunk_count: contentChunkCount,
                            is_proxy: true,
                            browser_job: streamMeta.browser_job || null,
                            research_job: streamMeta.research_job || null,
                            website: streamMeta.website || null,
                        sandbox_job: streamMeta.sandbox_job || null,
                media_job: streamMeta.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
                            route_info: streamMeta.route_info,
                            routed_model: streamMeta.routed_model,
                            session_switched: chunk.session_switched || streamMeta.session_switched || null,
                            context_compaction: chunk.context_compaction || streamMeta.context_compaction || null,
                            tokens: chunk.tokens,
                            response_time: chunk.response_time
                        };
                }

                return null;
            };

            const normalizeBufferedPayload = (payload) => {
                if (!payload || typeof payload !== 'object') {
                    return null;
                }

                mergeRouteMeta(payload);

                if (payload.error) {
                    const partial = buildPartialResponse(typeof payload.error === 'string'
                        ? payload.error : payload.error.message);
                    if (partial) return partial;
                    const keptThinking = String(payload.thinking_content || payload.full_thinking || thinkingContent || '').trim();
                    return {
                        success: false,
                        error: typeof payload.error === 'string'
                            ? payload.error
                            : payload.error.message || '请求失败',
                        thinking_content: keptThinking || null,
                        has_thinking: !!keptThinking,
                        should_fallback_to_standard: !!payload.fallback_to_standard,
                        fallback_reason: payload.fallback_reason || null,
                        browser_job: streamMeta.browser_job || null,
                        research_job: streamMeta.research_job || null,
                        website: streamMeta.website || null,
                        sandbox_job: streamMeta.sandbox_job || null,
                media_job: streamMeta.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
                        route_info: streamMeta.route_info,
                        routed_model: streamMeta.routed_model
                    };
                }

                if (payload.success === false && typeof payload.message === 'string' && payload.message.trim() !== '') {
                    const partial = buildPartialResponse(payload.message);
                    if (partial) return partial;
                    const keptThinking = String(payload.thinking_content || payload.full_thinking || thinkingContent || '').trim();
                    return {
                        success: false,
                        error: payload.message,
                        thinking_content: keptThinking || null,
                        has_thinking: !!keptThinking,
                        should_fallback_to_standard: !!payload.fallback_to_standard,
                        fallback_reason: payload.fallback_reason || null,
                        browser_job: streamMeta.browser_job || null,
                        research_job: streamMeta.research_job || null,
                        website: streamMeta.website || null,
                        sandbox_job: streamMeta.sandbox_job || null,
                media_job: streamMeta.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
                        route_info: streamMeta.route_info,
                        routed_model: streamMeta.routed_model
                    };
                }

                const bufferedThinking = pickChunkText(
                    payload.full_thinking,
                    payload.thinking_content,
                    payload.reasoning_content,
                    payload.reasoning,
                    payload.thinking,
                    payload.choices,
                    payload.candidates,
                    payload.message,
                    payload.delta
                );
                const bufferedContent = pickChunkText(
                    payload.full_content,
                    payload.content,
                    payload.output_text,
                    payload.text,
                    payload.choices,
                    payload.candidates,
                    payload.message,
                    payload.response,
                    payload.data,
                    payload.delta
                );

                if (bufferedThinking) {
                    thinkingContent = bufferedThinking;
                }
                if (bufferedContent) {
                    mainContent = bufferedContent;
                }

                if (mainContent !== '' || thinkingContent !== '') {
                    return buildBufferedSuccessResponse(mainContent, thinkingContent, {
                        is_proxy: payload.is_proxy !== undefined ? !!payload.is_proxy : true
                    });
                }

                return null;
            };

            const processLooseDataLines = (rawText) => {
                const lines = String(rawText || '')
                    .replace(/\r\n/g, '\n')
                    .replace(/\r/g, '\n')
                    .split('\n');

                for (const line of lines) {
                    const trimmedLine = line.trim();
                    if (!trimmedLine.startsWith('data:')) {
                        continue;
                    }

                    const payload = trimmedLine.replace(/^data:\s?/, '').trim();
                    if (!payload || payload === '[DONE]') {
                        continue;
                    }

                    try {
                        const parsed = JSON.parse(payload);
                        const eventResult = processChunk(parsed);
                        if (eventResult) {
                            return eventResult;
                        }
                    } catch (e) {
                        if (mainContent === '' && thinkingContent === '' && !payload.startsWith('{') && !payload.startsWith('[')) {
                            mainContent = payload;
                        }
                    }
                }

                if (mainContent !== '' || thinkingContent !== '') {
                    return buildBufferedSuccessResponse(mainContent, thinkingContent);
                }

                return null;
            };

            const tryParseBufferedBody = (rawText) => {
                const trimmed = String(rawText || '').trim();
                if (!trimmed) {
                    return null;
                }

                const looseDataResult = processLooseDataLines(trimmed);
                if (looseDataResult) {
                    return looseDataResult;
                }

                const jsonCandidate = trimmed
                    .split('\n')
                    .map(line => line.trim())
                    .filter(line => !line.startsWith(':'))
                    .join('\n')
                    .trim();

                if (jsonCandidate) {
                    try {
                        const parsed = JSON.parse(jsonCandidate);
                        const normalized = normalizeBufferedPayload(parsed);
                        if (normalized) {
                            return normalized;
                        }
                    } catch (e) {
                        // 不是 JSON，继续尝试纯文本兼容
                    }
                }

                if (!/^</.test(trimmed)) {
                    return buildBufferedSuccessResponse(trimmed);
                }

                return null;
            };

            const processSSEEvent = (rawEvent) => {
                if (!rawEvent) {
                    return null;
                }

                const dataLines = rawEvent
                    .split('\n')
                    .map(line => line.trim())
                    .filter(line => line.startsWith('data:'));

                if (!dataLines.length) {
                    if (/^\s*:/m.test(rawEvent)) {
                        resetStreamTimeout();
                    }
                    return null;
                }

                const dataPayload = dataLines
                    .map(line => line.replace(/^data:\s?/, ''))
                    .join('\n')
                    .trim();

                if (!dataPayload) {
                    return null;
                }

                if (dataPayload === '[DONE]') {
                    streamCompleted = true;
                    cleanupStreamMessage();
                    if (mainContent !== '' || thinkingContent !== '') {
                        if (mainContent.trim() === '') return buildBufferedSuccessResponse('', thinkingContent);
                        return contentChunkCount <= 1
                            ? buildBufferedSuccessResponse(mainContent, thinkingContent)
                            : {
                                success: true,
                                content: mainContent,
                                webchat_ui: (streamMeta.webchat_ui.parts.length || streamMeta.webchat_ui.steps.length) ? streamMeta.webchat_ui : null,
                                thinking_content: thinkingContent,
                                has_thinking: !!thinkingContent,
                                had_live_stream: hadLiveStream,
                                live_chunk_count: contentChunkCount,
                                is_proxy: true,
                                browser_job: streamMeta.browser_job || null,
                                research_job: streamMeta.research_job || null,
                                website: streamMeta.website || null,
                        sandbox_job: streamMeta.sandbox_job || null,
                media_job: streamMeta.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
                                route_info: streamMeta.route_info,
                                routed_model: streamMeta.routed_model,
                                session_switched: streamMeta.session_switched || null,
                                context_compaction: streamMeta.context_compaction || null
                            };
                    }
                    return { success: false, error: '流式响应为空' };
                }

                try {
                    const chunk = JSON.parse(dataPayload);
                    return processChunk(chunk);
                } catch (e) {
                    // 忽略单个事件解析失败，继续处理后续事件
                    return null;
                }
            };

            let continueSignal = null;
            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    break;
                }

                const decodedChunk = decoder.decode(value, { stream: true });
                rawBody += decodedChunk;
                sseBuffer += decodedChunk;
                sseBuffer = sseBuffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

                let boundary = sseBuffer.indexOf('\n\n');
                while (boundary !== -1) {
                    const rawEvent = sseBuffer.slice(0, boundary).trim();
                    sseBuffer = sseBuffer.slice(boundary + 2);

                    const eventResult = processSSEEvent(rawEvent);
                    if (eventResult) {
                        if (eventResult._turn_continue) {
                            continueSignal = eventResult;
                            break;
                        }
                        return eventResult;
                    }

                    boundary = sseBuffer.indexOf('\n\n');
                }
                if (continueSignal) {
                    break;
                }
            }

            if (continueSignal) {
                if (activeTurn?.steered || activeTurn?.controller.signal.aborted) {
                    throw new DOMException('调整回答', 'AbortError');
                }
                if (continueHop < maxAutoContinues) {
                    resumeToken = continueSignal.resume_token;
                    resumeAfterDrop = false;
                    mainContent = '';
                    contentChunkCount = 0;
                    hadLiveStream = false;
                    streamCompleted = false;
                    isThinkingPhase = true;
                    cleanupStreamMessage();
                    showAutoContinueProgress(continueSignal.attempt, continueSignal.max_attempts, continueSignal.reason);
                    continue;
                }
                return { success: false, error: '自动续跑达到上限仍未完成，请重试' };
            }

            // 处理解码器缓冲中的尾部数据
            const decoderTail = decoder.decode();
            if (decoderTail) {
                rawBody += decoderTail;
                sseBuffer += decoderTail;
            }
            sseBuffer = sseBuffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();

            if (sseBuffer) {
                const finalEventResult = processSSEEvent(sseBuffer);
                if (finalEventResult) {
                    if (finalEventResult._turn_continue) {
                        if (activeTurn?.steered || activeTurn?.controller.signal.aborted) {
                            throw new DOMException('调整回答', 'AbortError');
                        }
                        if (continueHop < maxAutoContinues) {
                            resumeToken = finalEventResult.resume_token;
                            resumeAfterDrop = false;
                            mainContent = '';
                            contentChunkCount = 0;
                            hadLiveStream = false;
                            streamCompleted = false;
                            isThinkingPhase = true;
                            cleanupStreamMessage();
                            showAutoContinueProgress(finalEventResult.attempt, finalEventResult.max_attempts, finalEventResult.reason);
                            continue;
                        }
                        return { success: false, error: '自动续跑达到上限仍未完成，请重试' };
                    }
                    return finalEventResult;
                }
            }

            cleanupStreamMessage();
            if(activeTurn?.steered) throw new DOMException('调整回答','AbortError');
            if(activeTurn?.userStopped){
                if (mainContent.trim() !== '') {
                    return buildBufferedSuccessResponse(mainContent, thinkingContent, {
                        user_stopped: true,
                        partial_response: true,
                        should_fallback_to_standard: false,
                        had_live_stream: hadLiveStream,
                        live_chunk_count: contentChunkCount
                    });
                }
                return { success: false, user_stopped: true };
            }
            const interruptedResult = !streamCompleted ? buildPartialResponse('连接在回答完成前关闭') : null;
            if (interruptedResult) return interruptedResult;

            const bufferedResult = tryParseBufferedBody(rawBody);
            if (bufferedResult) {
                if (bufferedResult._turn_continue) {
                    if (activeTurn?.steered || activeTurn?.controller.signal.aborted) {
                        throw new DOMException('调整回答', 'AbortError');
                    }
                    if (continueHop < maxAutoContinues) {
                        resumeToken = bufferedResult.resume_token;
                        resumeAfterDrop = false;
                        mainContent = '';
                        contentChunkCount = 0;
                        hadLiveStream = false;
                        streamCompleted = false;
                        isThinkingPhase = true;
                        cleanupStreamMessage();
                        showAutoContinueProgress(bufferedResult.attempt, bufferedResult.max_attempts, bufferedResult.reason);
                        continue;
                    }
                    return { success: false, error: '自动续跑达到上限仍未完成，请重试' };
                }
                return bufferedResult;
            }

            if (mainContent !== '' || thinkingContent !== '') {
                return contentChunkCount <= 1
                    ? buildBufferedSuccessResponse(mainContent, thinkingContent)
                    : {
                        success: true,
                        content: mainContent,
                        thinking_content: thinkingContent,
                        has_thinking: !!thinkingContent,
                        had_live_stream: hadLiveStream,
                        live_chunk_count: contentChunkCount,
                        is_proxy: true,
                        browser_job: streamMeta.browser_job || null,
                        research_job: streamMeta.research_job || null,
                        website: streamMeta.website || null,
                        sandbox_job: streamMeta.sandbox_job || null,
                media_job: streamMeta.media_job || null,
                            is_auto_routed: streamMeta.is_auto_routed,
                        route_info: streamMeta.route_info,
                        routed_model: streamMeta.routed_model
                    };
            }

            const recoveredResponse = await attemptServerRecovery();
            if (recoveredResponse) {
                return recoveredResponse;
            }

            if (!streamCompleted && canAutoContinueAfterDrop(continueHop)) {
                resumeToken = null;
                resumeAfterDrop = true;
                mainContent = '';
                contentChunkCount = 0;
                hadLiveStream = false;
                isThinkingPhase = true;
                showAutoContinueProgress(continueHop + 1, maxAutoContinues, '连接意外中断，正在保留进度自动续跑…');
                await new Promise(resolve => setTimeout(resolve, 600));
                continue;
            }

            return { success: false, error: '流式响应为空' };
        } catch (error) {
            if(activeTurn?.steered){cleanupStreamMessage();throw error;}
            if(activeTurn?.userStopped){
                cleanupStreamMessage();
                if (mainContent.trim() !== '') {
                    return buildBufferedSuccessResponse(mainContent, thinkingContent, {
                        user_stopped: true,
                        partial_response: true,
                        should_fallback_to_standard: false,
                        had_live_stream: hadLiveStream,
                        live_chunk_count: contentChunkCount
                    });
                }
                return { success: false, user_stopped: true };
            }
            const partial = buildPartialResponse(error?.message);
            if (partial) return partial;
            cleanupStreamMessage();

            const recoveredResponse = await attemptServerRecovery();
            if (recoveredResponse) {
                return recoveredResponse;
            }

            if (canAutoContinueAfterDrop(continueHop)) {
                resumeToken = null;
                resumeAfterDrop = true;
                mainContent = '';
                contentChunkCount = 0;
                hadLiveStream = false;
                streamCompleted = false;
                isThinkingPhase = true;
                showAutoContinueProgress(continueHop + 1, maxAutoContinues, error?.name === 'AbortError' ? '响应等待超时，正在保留进度自动续跑…' : '网络或服务中断，正在保留进度自动续跑…');
                await new Promise(resolve => setTimeout(resolve, 600));
                continue;
            }

            const keptThinking = String(thinkingContent || '').trim();
            return {
                success: false,
                error: error?.name === 'AbortError' ? '响应等待超时，请稍后重试' : (error?.message || '流式请求失败'),
                thinking_content: keptThinking || null,
                has_thinking: !!keptThinking
            };
        } finally {
            activeTurn?.controller.signal.removeEventListener('abort',cancelStream);
            // Buffered/legacy SSE parsing can create a preview after the EOF
            // cleanup above. Every return path must relinquish that preview
            // before sendMessage() renders the one persisted assistant reply.
            cleanupStreamMessage();
            clearTimeout(streamTimeout);
            // Early [DONE]/error events must close the fetch stream too.
            streamController.abort();
            if (streamReader) {
                try { await streamReader.cancel(); } catch (cancelError) {}
            }
        }
        }
        return { success: false, error: '自动续跑未完成，请重试' };
    }

    updateSendButton() {
        const sendBtn = document.getElementById('sendBtn');
        const stopBtn = document.getElementById('stopBtn');
        const messageInput = document.getElementById('messageInput');
        if (!sendBtn || !messageInput) {
            return;
        }

        const hasQuotedMessage = !!(this.currentQuotedMessage && this.currentQuotedMessage.content);
        const hasContent = !!(messageInput.value.trim() || this.attachments.length > 0 || hasQuotedMessage);
        const canStopTurn = !!(stopBtn && this.isLoading && this._activeChatTurn && !this._steering && !this._activeChatTurn.steered && !this._activeChatTurn.userStopped);
        const canStopBrowser = !!(stopBtn && !canStopTurn && !this.isLoading && window.WawaInternalTools?.hasActiveRunningBrowser?.());
        const canStop = canStopTurn || canStopBrowser;
        const isThinkingVisual = (this.isLoading || this._steering || this._preparingUploads > 0) && !hasContent;

        if (stopBtn) {
            stopBtn.style.display = canStop ? 'inline-flex' : 'none';
            stopBtn.disabled = !canStop;
            const stopTip = canStopBrowser ? 'AI 正在操作云浏览器，点击停止 AI 操作' : '停止生成';
            stopBtn.title = stopTip;
            stopBtn.setAttribute('aria-label', stopTip);
            sendBtn.style.display = (canStop && !hasContent) ? 'none' : 'inline-flex';
        }

        sendBtn.disabled = this._steering || !!this._activeChatTurn?.userStopped || (this.isLoading && !this._activeChatTurn) || this._activeUploads > 0 || this._preparingUploads > 0 || !hasContent;
        sendBtn.title = isThinkingVisual ? 'AI 正在思考中…' : (this.isLoading ? '补充要求并调整回答' : '发送消息');
        sendBtn.setAttribute('aria-label', sendBtn.title);
        sendBtn.classList.toggle('is-thinking', isThinkingVisual);

        if (isThinkingVisual) {
            if (!sendBtn.querySelector('.ai-thinking-svg')) {
                sendBtn.innerHTML = '<svg class="ai-thinking-svg" viewBox="0 0 36 36" width="24" height="24" fill="none" aria-hidden="true"><defs><linearGradient id="wawaThinkGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#48DBFB"/><stop offset="50%" stop-color="#FECA57"/><stop offset="100%" stop-color="#FF6B9D"/></linearGradient></defs><circle class="ai-think-track" cx="18" cy="18" r="13.5" stroke="rgba(255,255,255,0.18)" stroke-width="2.4"/><circle class="ai-think-arc" cx="18" cy="18" r="13.5" stroke="url(#wawaThinkGrad)" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="30 56"/><path class="ai-think-spark" d="M18 9.4L20 16L26.6 18L20 20L18 26.6L16 20L9.4 18L16 16Z" fill="url(#wawaThinkGrad)"/><circle class="ai-think-dot" cx="27.2" cy="10.4" r="1.7" fill="#FECA57"/></svg>';
            }
        } else if (!sendBtn.classList.contains('uploading')) {
            if (!sendBtn.querySelector('.fa-paper-plane')) {
                sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
            }
        }
    }

    // 禁用/启用用户输入
    // isImageGen: 如果是图片生成模式，显示不同的提示
    disableUserInput(disabled, isImageGen = false) {
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        const attachBtn = document.getElementById('attachBtn');

        if (disabled) {
            messageInput.disabled = !!isImageGen || !this._activeChatTurn;
            messageInput.placeholder = isImageGen ? '图片正在生成中，请稍后回来查看！' : '可以继续输入，发送补充要求以调整回答…';
            sendBtn.disabled = true;
            attachBtn.disabled = true;

            // 阻止Enter键发送
            messageInput.style.pointerEvents = messageInput.disabled ? 'none' : 'auto';
        } else {
            messageInput.disabled = false;
            // 手机端不显示 Ctrl+V 提示
            messageInput.placeholder = this.isMobile ? '输入您的消息...' : '输入您的消息... (支持 Ctrl+V 粘贴图片)';
            attachBtn.disabled = false;

            // 恢复Enter键发送
            messageInput.style.pointerEvents = 'auto';

            // 根据当前输入/附件/引用状态恢复发送按钮
            this.updateSendButton();

            // 重新聚焦输入框
            setTimeout(() => {
                messageInput.focus();
            }, 100);
        }
    }

    // 添加AI思考状态消息（带渐进式超时提示）
    // messageOrImageGen: 可以是布尔值（true表示图片生成）或字符串（自定义消息）
    addThinkingMessage(messageOrImageGen = false) {
        const chatMessages = document.getElementById('chatMessages');
        const messageDiv = document.createElement('div');

        // 支持自定义消息或布尔值
        let initialText;
        let isImageGen = false;
        let modeClass = '';

        if (typeof messageOrImageGen === 'string') {
            initialText = messageOrImageGen;
            isImageGen = messageOrImageGen.includes('图片');
            if (messageOrImageGen.includes('搜索')) {
                modeClass = 'search-mode';
            } else if (isImageGen) {
                modeClass = 'image-gen';
            }
        } else {
            isImageGen = messageOrImageGen;
            initialText = isImageGen ? '🎨 图片正在生成中' : '💭 正在思考';
            modeClass = isImageGen ? 'image-gen' : '';
        }

        messageDiv.className = `message ai thinking-message ${modeClass}`;
        const thinkingId = 'thinking-' + Date.now();
        messageDiv.id = thinkingId;

        messageDiv.innerHTML = `
        <div class="message-avatar avatar-ai">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 8V4H8"></path>
                <rect width="16" height="12" x="4" y="8" rx="2"></rect>
                <path d="M2 14h2"></path>
                <path d="M20 14h2"></path>
                <path d="M15 13v2"></path>
                <path d="M9 13v2"></path>
            </svg>
        </div>
        <div class="message-bubble bubble-ai">
            <div class="thinking-animation">
                <span class="search-feedback-icon" hidden aria-hidden="true">
                    <svg width="29" height="29" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path class="search-feedback-lines" d="M5 8h10M5 13h7M5 18h6" />
                        <g class="search-feedback-lens"><circle cx="19" cy="17" r="7" /><path d="m24 22 4 5" /></g>
                    </svg>
                </span>
                <span class="thinking-text">${initialText}</span>
                <span class="thinking-dots">
                    <span class="dot"></span>
                    <span class="dot"></span>
                    <span class="dot"></span>
                </span>
            </div>
        </div>
    `;

        chatMessages.appendChild(messageDiv);
        this.scrollToBottom();

        // 渐进式超时提示
        const thinkingTextElement = messageDiv.querySelector('.thinking-text');

        // 根据模式设置不同的超时提示
        let timer1, timer2, timer3;

        if (isImageGen) {
            // 图片生成模式的提示
            timer1 = setTimeout(() => {
                if (document.getElementById(thinkingId)) {
                    thinkingTextElement.textContent = '图片生成需要一些时间，请稍后回来查看...';
                    this.scrollToBottom();
                }
            }, 15000);

            timer2 = setTimeout(() => {
                if (document.getElementById(thinkingId)) {
                    thinkingTextElement.textContent = '图片仍在生成中，请耐心等待...';
                    this.scrollToBottom();
                }
            }, 30000);

            timer3 = setTimeout(() => {
                if (document.getElementById(thinkingId)) {
                    thinkingTextElement.textContent = '图片生成时间较长，您可以稍后刷新查看结果';
                    thinkingTextElement.style.color = '#f59e0b';
                    this.scrollToBottom();
                }
            }, 60000);
        } else {
            // 普通思考模式的提示
            timer1 = setTimeout(() => {
                if (document.getElementById(thinkingId)) {
                    thinkingTextElement.textContent = '我还在思考中，请稍等...';
                    this.scrollToBottom();
                }
            }, 20000);

            timer2 = setTimeout(() => {
                if (document.getElementById(thinkingId)) {
                    thinkingTextElement.textContent = '当前问题有点复杂，请稍等...';
                    this.scrollToBottom();
                }
            }, 30000);

            timer3 = setTimeout(() => {
                if (document.getElementById(thinkingId)) {
                    thinkingTextElement.textContent = '由于网络问题，我卡了，请刷新并且尝试重新提问，抱歉!';
                    thinkingTextElement.style.color = '#ef4444';
                    this.scrollToBottom();
                }
            }, 60000);
        }

        // 将定时器保存到消息元素上，方便后续清除
        messageDiv.thinkingTimers = [timer1, timer2, timer3];

        return thinkingId;
    }

    // 移除AI思考状态消息
    removeThinkingMessage(thinkingId = null) {
        const dispose = (el) => {
            if (!el) return;
            if (el.thinkingTimers) el.thinkingTimers.forEach(timer => clearTimeout(timer));
            if (el._elapsedTimer) { clearInterval(el._elapsedTimer); el._elapsedTimer = null; }
            el.remove();
        };
        if (thinkingId) {
            dispose(document.getElementById(thinkingId));
        } else {
            document.querySelectorAll('.thinking-message').forEach(dispose);
        }
    }

    // 初始化搜索按钮状态
    initSearchButton() {
        const checkbox = document.getElementById('searchToggle');
        const label = document.getElementById('searchToggleLabel') || checkbox?.closest('.search-toggle, .search-toggle-label');

        if (checkbox && label) {
            // 默认状态：未选中（关闭搜索功能）
            checkbox.checked = false;
            label.classList.remove('checked');
        }
    }

    // 处理联网搜索功能切换（用户手动点击）
    handleSearchToggle(e) {
        const checkbox = e?.target;
        if (!checkbox || typeof checkbox.checked !== 'boolean') return;
        const label = document.getElementById('searchToggleLabel') || checkbox.closest('.search-toggle, .search-toggle-label');

        // 用户手动点击，标记为非自动模式
        this.searchAutoEnabled = false;

        if (checkbox.checked) {
            label?.classList.add('checked');
            this.showNotification('🌐 已启用联网搜索，将查询资料后回答', 'success', 3000);
        } else {
            label?.classList.remove('checked');
            this.showNotification('⚡ 已关闭联网搜索，使用常规模式', 'info', 2000);
        }
    }

    // 展开/折叠AI思考内容
    toggleThinkingContent(thinkingId) {
        const thinkingSection = document.getElementById(thinkingId);
        if (!thinkingSection) return;

        const thinkingBody = thinkingSection.querySelector('.thinking-body');
        const thinkingToggle = thinkingSection.querySelector('.thinking-toggle');

        if (thinkingBody.style.display === 'none') {
            // 展开
            thinkingBody.style.display = 'block';
            thinkingToggle.classList.remove('fa-chevron-down');
            thinkingToggle.classList.add('fa-chevron-up');
            thinkingSection.classList.add('expanded');
        } else {
            // 折叠
            thinkingBody.style.display = 'none';
            thinkingToggle.classList.remove('fa-chevron-up');
            thinkingToggle.classList.add('fa-chevron-down');
            thinkingSection.classList.remove('expanded');
        }
    }

    // 处理模型切换
    handleModelChange(e) {
        const modelSelect = document.getElementById('modelSelect');
        if (!modelSelect) {
            return;
        }

        const selectedModel = (e && e.target && e.target.value) ? e.target.value : modelSelect.value;
        if (!this.isModelSelectableByCurrentUser(selectedModel)) {
            const defaultModel = this.getDefaultSelectableModel();
            modelSelect.value = defaultModel;
            this.syncModelDropdownSelection(defaultModel);
            this.showNotification('当前账号无权选择该模型，已切换到默认模型', 'warning');
            return;
        }

        this.syncModelDropdownSelection(selectedModel);
    }

    // 文件上传
    async compressImageIfNeeded(file) {
        this._preparingUploads = (this._preparingUploads || 0) + 1;
        this.updateSendButton();
        try { return await this.compressImageFile(file); }
        finally { this._preparingUploads = Math.max(0, this._preparingUploads - 1); this.updateSendButton(); }
    }

    async compressImageFile(file) {
        const TWO_MB = 2 * 1024 * 1024;
        try {
            const name = file.name || 'image';
            const ext = name.split('.').pop().toLowerCase();
            const isImage = (file.type && file.type.startsWith('image/')) || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif'].includes(ext);
            const isHeic = (file.type && (file.type.includes('heic') || file.type.includes('heif'))) || ['heic', 'heif'].includes(ext);
            if (!isImage || (file.size <= TWO_MB && !isHeic)) {
                return file;
            }

            // HEIC/HEIF 转换
            if ((file.type && (file.type.includes('heic') || file.type.includes('heif'))) || ext === 'heic' || ext === 'heif') {
                if (window.heic2any) {
                    try {
                        const converted = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.7 });
                        const jpegBlob = Array.isArray(converted) ? converted[0] : converted;
                        return new File([jpegBlob], name.replace(/\.[^\.]+$/, '.jpg'), { type: 'image/jpeg' });
                    } catch (e) {
                    }
                } else {
                }
            }

            // 使用 Canvas 压缩为 JPEG 质量70%
            const dataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });

            const img = await new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => resolve(image);
                image.onerror = reject;
                image.src = dataUrl;
            });

            const canvas = document.createElement('canvas');
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');

            // PNG 可能有透明，先铺白底避免黑底
            const isPng = (file.type === 'image/png') || ext === 'png';
            if (isPng) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
            }

            ctx.drawImage(img, 0, 0, w, h);

            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.7));
            if (!blob) {
                return file;
            }

            const newName = name.replace(/\.[^\.]+$/, '.jpg');
            const newFile = new File([blob], newName, { type: 'image/jpeg' });
            return newFile;
        } catch (err) {
            return file;
        }
    }

    // 更新发送按钮为进度状态
    setUploadProgress(percent) {
        const sendBtn = document.getElementById('sendBtn');
        if (!sendBtn) return;
        if (percent === null || percent === undefined) {
            sendBtn.classList.remove('uploading');
            sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
            return;
        }
        sendBtn.classList.add('uploading');
        const pct = Math.max(0, Math.min(100, Math.round(percent)));
        sendBtn.innerHTML = `<span class="progress-text">${pct}%</span>`;
    }

    // Compatibility name: same-origin relay still saves into OSS, never uploads/.
    async uploadImageSameOrigin(file, uploadToken = null) {
        const formData = new FormData();
        formData.append('storage_target', 's4');
        if (uploadToken) formData.append('upload_token', uploadToken);
        formData.append('file', file);
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', 'api/upload', true);
            xhr.timeout = 120000;
            xhr.ontimeout = () => reject(new Error('OSS 转存确认超时，请重试'));
            xhr.onabort = () => reject(new Error('上传已取消'));
            xhr.onerror = () => reject(new Error('OSS 转存网络错误，请重试'));
            xhr.onload = () => {
                try {
                    const data = JSON.parse(xhr.responseText);
                    if (xhr.status >= 200 && xhr.status < 300 && data.success && data.file?.source === 's4') {
                        resolve(this.normalizeUploadedAttachment(data.file));
                    } else reject(new Error(data.error || data.message || 'OSS 转存失败，文件未保存到本地'));
                } catch (error) { reject(new Error('OSS 转存返回无效响应')); }
            };
            xhr.upload.onprogress = event => {
                if (event.lengthComputable) this.setUploadProgress(event.loaded / event.total * 100);
            };
            xhr.send(formData);
        });
    }

    getUploadPolicy() {
        const raw = window.WAWA_STORAGE?.upload_policy || {};
        const maxMb = Math.max(1, Math.min(100, Number(raw.max_file_size_mb) || 100));
        const maxBytes = Number(raw.max_file_size_bytes) > 0
            ? Math.min(100 * 1024 * 1024, Number(raw.max_file_size_bytes))
            : maxMb * 1024 * 1024;
        const maxFiles = Math.max(1, Math.min(10, Number(raw.max_files_per_message) || 3));
        const allowedExts = Array.isArray(raw.allowed_extensions)
            ? raw.allowed_extensions.map(e => String(e || '').toLowerCase().replace(/^\./, '')).filter(Boolean)
            : [];
        const allowOtherBinary = raw.allow_other_binary !== false;
        const allowAnonymousFiles = Boolean(raw.allow_anonymous_files);
        return { maxMb, maxBytes, maxFiles, allowedExts, allowOtherBinary, allowAnonymousFiles };
    }

    applyUploadPolicyUi() {
        const policy = this.getUploadPolicy();
        const btn = document.getElementById('attachBtn');
        if (btn) {
            const label = policy.allowAnonymousFiles
                ? `添加附件：最多${policy.maxFiles}个，单个最大${policy.maxMb}MB；文件通过 OSS 交给沙盒处理`
                : `添加附件：最多${policy.maxFiles}个，单个最大${policy.maxMb}MB；代码和文本直接读取，其他文件需登录后由沙盒处理`;
            btn.title = label;
            btn.setAttribute('aria-label', label);
        }
        const input = document.getElementById('fileInput');
        if (input && !policy.allowOtherBinary && policy.allowedExts.length) {
            input.setAttribute('accept', policy.allowedExts.map(e => '.' + e).join(','));
        }
    }

    // All file entry points share the same direct-upload and same-object recovery path.
    async uploadToS4(file, category = 'images', reserved = false) {
        const policy = this.getUploadPolicy();
        this._ossUploads = this._ossUploads || new WeakMap();
        if (this._ossUploads.has(file)) return this._ossUploads.get(file);
        if(!reserved&&(this.attachments||[]).length+this.pendingUploadSlots()>=policy.maxFiles)throw new Error(`每次最多上传${policy.maxFiles}个文件（含图片和文本）`);
        if(category!=='images'&&!this.currentUser){
            if(!policy.allowAnonymousFiles)throw new Error('请登录后上传文件');
            if(file && file.size > 25 * 1024 * 1024)throw new Error('匿名模式单文件最大 25MB，请登录后上传更大文件');
        }
        this._activeUploads = (this._activeUploads || 0) + 1;
        if(reserved)this._reservedActiveUploads=(this._reservedActiveUploads||0)+1;
        this.updateSendButton();
        const work = this.performOssUpload(file, category);
        this._ossUploads.set(file, work);
        try { return await work; }
        finally {
            this._ossUploads.delete(file);
            this._activeUploads = Math.max(0, this._activeUploads - 1);
            if(reserved)this._reservedActiveUploads=Math.max(0,this._reservedActiveUploads-1);
            if (!this._activeUploads) this.setUploadProgress(null);
            this.updateSendButton();
        }
    }

    async performOssUpload(file, category) {
        const policy = this.getUploadPolicy();
        if (!file || !file.size || file.size > policy.maxBytes) throw new Error(`文件为空或超过 ${policy.maxMb}MB`);
        let sha256 = '';
        // Skip full-file in-memory SHA-256 above 50MB to avoid mobile browser OOM; signed size/MIME still checked.
        if (file.size <= 50 * 1024 * 1024 && window.crypto?.subtle && typeof file.arrayBuffer === 'function') {
            try {
                const digest = await window.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
                sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
            } catch (error) { /* Older browsers may omit checksum; signed object/size still checked. */ }
        }
        const presign = await this.apiCall('/s4/presign', { method: 'POST', body: {
            filename: file.name || 'upload.jpg', content_type: file.type || 'application/octet-stream',
            category, size: file.size, sha256
        }});
        if (!presign?.success || !presign.upload_token || !presign.fields || !/^https:\/\//i.test(presign.url || '')) {
            throw new Error(presign?.error || 'OSS 预签名失败');
        }
        let directError = null;
        try {
            if (window.WawaOssUploadProxy && typeof window.WawaOssUploadProxy.uploadWithFailover === 'function') {
                await window.WawaOssUploadProxy.uploadWithFailover({
                    directUrl: presign.url,
                    method: 'POST',
                    fields: presign.fields,
                    file,
                    proxyConfig: presign.upload_proxy || window.WAWA_STORAGE?.upload_proxy || null,
                    onProgress: percent => this.setUploadProgress(percent),
                    attemptTimeoutMs: 35000,
                    lastAttemptTimeoutMs: 60000
                });
            } else {
                const formData = new FormData();
                Object.entries(presign.fields).forEach(([key, value]) => formData.append(key, value));
                // S3 requires the file field last. Never set the multipart boundary by hand.
                formData.append('file', file);
                await new Promise((resolve, reject) => {
                    const xhr = new XMLHttpRequest();
                    xhr.open('POST', presign.url, true);
                    xhr.withCredentials = false;
                    xhr.timeout = Math.max(60000, Math.min(300000, Math.ceil(file.size / (150 * 1024)) * 1000));
                    xhr.ontimeout = () => reject(new Error('OSS 直传确认超时'));
                    xhr.onabort = () => reject(new Error('上传已取消'));
                    xhr.onerror = () => reject(new Error('OSS 直传网络或跨域错误'));
                    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('OSS 直传失败（' + xhr.status + '）'));
                    xhr.upload.onprogress = event => {
                        if (event.lengthComputable) this.setUploadProgress(event.loaded / event.total * 100);
                    };
                    xhr.send(formData);
                });
            }
        } catch (error) { directError = error; }
        // A browser CORS/network error may hide an already successful POST.
        try {
            const done = await this.apiCall('/s4/complete', { method: 'POST', body: { upload_token: presign.upload_token } });
            if (done?.success && done.file?.source === 's4') return this.normalizeUploadedAttachment(done.file);
        } catch (error) {
            if (!directError) directError = error;
        }
        // Relay keeps the same signed key and checks OSS before writing. No local fallback.
        return this.uploadImageSameOrigin(file, presign.upload_token);
    }

    addUploadedAttachment(attachment) {
        const policy = this.getUploadPolicy();
        if (attachment?.source === 's4' && attachment.key && this.attachments.some(a => a.source === 's4' && a.key === attachment.key && a.bucket === attachment.bucket)) return false;
        if(this.attachments.length>=policy.maxFiles)throw new Error(`每次最多上传${policy.maxFiles}个文件（含图片和文本）`);
        this.attachments.push(attachment);
        return true;
    }

    async handleFileUpload(e) {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        for (const file of files) await this.uploadDroppedFile(file);
    }

    updateAttachmentPreview() {
        const preview = document.getElementById('attachmentPreview');

        if (this.attachments.length === 0) {
            preview.style.display = 'none';
            preview.innerHTML = '';
            return;
        }

        preview.style.display = 'flex';
        preview.innerHTML = '';

        this.attachments.forEach((attachment, index) => {
            const item = document.createElement('div');
            const isImage = attachment.category === 'images';
            item.className = isImage ? 'attachment-item image-attachment-preview' : 'attachment-item';
            const icon = document.createElement('i'); icon.className = this.getFileIcon(attachment.category);
            const name = document.createElement('span'); name.className = 'attachment-name'; name.textContent = attachment.name || '附件';
            if (isImage) {
                name.style.cursor = 'pointer';
                name.addEventListener('click', () => this.showImagePreview(attachment.display_url || attachment.url, attachment.name));
            } else if(attachment.source==='local_text') {
                name.style.cursor='pointer';name.title='预览已提取文字';
                name.addEventListener('click',()=>window.WawaResearch.ui().then(ui=>ui.previewDocument(attachment,this)).catch(e=>this.showNotification(e.message,'error')));
            }
            const remove = document.createElement('button'); remove.className = 'attachment-remove'; remove.type = 'button'; remove.textContent = '×';
            remove.addEventListener('click', () => this.removeAttachment(index));
            item.append(icon, name, remove); preview.appendChild(item);
        });

        this.updateSendButton();
    }

    async removeAttachment(index) {
        const attachment = this.attachments[index];

        // 检查是否是匿名用户（与 handleLoginExpired 保持一致）
        const isAnonymousUser = this.accessControl &&
            this.accessControl.isPublicDomain &&
            !this.accessControl.isApiDomain &&
            !this.currentUser;


        // 匿名用户不允许删除S4文件
        if (isAnonymousUser && attachment && attachment.source === 's4' && attachment.key) {
            this.showNotification('⚠️ 匿名用户不支持删除图片，请登录后操作', 'warning');
            // 从前端列表移除
            this.attachments.splice(index, 1);
            this.updateAttachmentPreview();
            this.updateSendButton();
            return;
        }

        // 如果是S4来源，优先删除OSS对象
        if (attachment && attachment.source === 's4' && attachment.key) {

            try {
                const resp = await this.apiCall('/s4/delete', {
                    method: 'POST',
                    body: { key: attachment.key }
                });
                if (resp && resp.success) {
                    this.showNotification('✅ 已删除该文件', 'success');
                } else {
                    // 检查是否是匿名用户的友好错误提示
                    const errorMsg = resp.error || resp.message || '未知错误';
                    // 如果错误信息包含"登录已过期"或"匿名用户"，或者是匿名用户，显示友好提示
                    if (errorMsg.includes('登录已过期') || errorMsg.includes('匿名用户') || !this.currentUser) {
                        this.showNotification('⚠️ 删除失败：登录已过期，请重新登录。', 'warning');
                    } else {
                        this.showNotification(`⚠️ 删除失败：${errorMsg}`, 'warning');
                    }
                }
            } catch (err) {
                // 处理401错误，显示友好提示
                // 如果是匿名用户或错误信息包含"登录已过期"，显示友好提示
                if ((err.message && err.message.includes('登录已过期')) || !this.currentUser) {
                    this.showNotification('⚠️ 删除失败：登录已过期，请重新登录。', 'warning');
                } else {
                    this.showNotification(`❌ 删除失败：${err.message}`, 'error');
                }
            }
            // 从前端列表移除（S4删除成功或失败后都移除）
            this.attachments.splice(index, 1);
            this.updateAttachmentPreview();
            this.updateSendButton();
        } else {
            // 非S4来源或没有key，直接从前端列表移除
            this.attachments.splice(index, 1);
            this.updateAttachmentPreview();
            this.updateSendButton();
        }
    }

    getFileIcon(category) {
        const icons = {
            'images': 'fas fa-image',
            'videos': 'fas fa-video',
            'documents': 'fas fa-file-alt'
        };
        return icons[category] || 'fas fa-file';
    }

    // 搜索会话
    async searchSessions(keyword) {
        if (!keyword.trim()) {
            this.loadSessions();
            return;
        }

        try {
            const response = await this.apiCall(`/chat/search?keyword=${encodeURIComponent(keyword)}`);
            if (response.success) {
                // 根据搜索结果过滤会话
                const sessions = response.messages.reduce((acc, message) => {
                    const existingSession = acc.find(s => s.id === message.session_id);
                    if (!existingSession) {
                        acc.push({
                            id: message.session_id,
                            title: message.session_title,
                            last_message: message.content,
                            updated_at: message.created_at
                        });
                    }
                    return acc;
                }, []);

                this.renderSessions(sessions);
            }
        } catch (error) {
            this.showNotification('搜索失败', 'error');
        }
    }



    // 格式化上次登录时间
    formatLastLoginTime(lastLoginTime) {
        if (!lastLoginTime) return '首次登录';

        try {
            const lastLogin = new Date(lastLoginTime);
            const now = new Date();
            const diff = now - lastLogin;

            // 如果是未来时间或无效时间
            if (isNaN(lastLogin.getTime()) || diff < 0) {
                return '首次登录';
            }

            // 计算时间差
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor(diff / (1000 * 60 * 60));
            const minutes = Math.floor(diff / (1000 * 60));

            if (days > 0) {
                return `${days}天前 (${lastLogin.toLocaleString('zh-CN')})`;
            } else if (hours > 0) {
                return `${hours}小时前 (${lastLogin.toLocaleString('zh-CN')})`;
            } else if (minutes > 0) {
                return `${minutes}分钟前 (${lastLogin.toLocaleString('zh-CN')})`;
            } else {
                return '刚刚 (本次登录)';
            }
        } catch (error) {
            return '首次登录';
        }
    }

    // 工具函数
    formatTime(timestamp) {
        // 处理时间戳的兼容性，支持字符串和数字类型
        let date;

        if (typeof timestamp === 'string') {
            // 如果是字符串，先尝试直接解析
            date = new Date(timestamp);
            // 如果解析失败，尝试将其作为数字解析
            if (isNaN(date.getTime())) {
                const numTimestamp = parseInt(timestamp);
                if (!isNaN(numTimestamp)) {
                    // 判断是秒还是毫秒
                    date = new Date(numTimestamp < 10000000000 ? numTimestamp * 1000 : numTimestamp);
                } else {
                    return '时间无效';
                }
            }
        } else if (typeof timestamp === 'number') {
            // 判断是秒还是毫秒级时间戳
            date = new Date(timestamp < 10000000000 ? timestamp * 1000 : timestamp);
        } else {
            return '时间无效';
        }

        // 检查日期是否有效
        if (isNaN(date.getTime())) {
            return '时间无效';
        }

        const now = new Date();
        const diff = now - date;

        // 针对时区问题，如果时间差为负数（未来时间），则可能是时区偏差
        if (diff < 0) {
            // 如果是未来时间，可能是时区问题，尝试重新计算
            // 如果时间差在1小时内，可能是时区偏差，按正常时间处理
            if (Math.abs(diff) < 3600000) { // 1小时内
                const absDiff = Math.abs(diff);
                if (absDiff < 60000) { // 1分钟内
                    return '刚刚';
                } else if (absDiff < 3600000) { // 1小时内
                    return `${Math.floor(absDiff / 60000)}分钟前`;
                }
            }
            // 如果时间差太大，可能是数据错误，显示具体时间
            return date.toLocaleString('zh-CN');
        }

        if (diff < 60000) { // 1分钟内
            return '刚刚';
        } else if (diff < 3600000) { // 1小时内
            return `${Math.floor(diff / 60000)}分钟前`;
        } else if (diff < 86400000) { // 24小时内
            return `${Math.floor(diff / 3600000)}小时前`;
        } else {
            return date.toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }
    }

    scrollToBottom(force = false) {
        const chatMessages = document.getElementById('chatMessages');
        if (!chatMessages) return;
        if (force) {
            this._autoScrollEnabled = true;
        } else if (this._autoScrollEnabled === false) {
            return;
        }
        this._ignoreLoadMoreUntil = Date.now() + 600;
        this._programmaticScrollUntil = Date.now() + 90;
        chatMessages.scrollTop = chatMessages.scrollHeight;
        this._lastProgrammaticScrollTop = chatMessages.scrollTop;
    }

    // 自动调整文本框高度
    autoResizeTextarea() {
        const textarea = document.getElementById('messageInput');
        textarea.addEventListener('input', function () {
            this.style.height = 'auto';
            this.style.height = Math.min(this.scrollHeight, 120) + 'px';
        });
    }

    // 初始化图片放大预览功能
    initImagePreview() {
        // 使用事件委托，监听所有.generated-image内的img点击
        document.addEventListener('click', (e) => {
            const img = e.target;
            // 检查是否是生成图片中的img
            if (img.tagName === 'IMG' && img.closest('.generated-image')) {
                e.preventDefault();
                this.showImagePreview(img.src, img.alt || 'AI生成图片');
            }
        });
    }

    // 初始化滚动分页
    initScrollPagination() {
        // 会话列表滚动加载更多
        const sessionList = document.getElementById('sessionList');
        if (sessionList) {
            sessionList.addEventListener('scroll', () => {
                // 检查是否滚动到底部附近（距离底部50px以内）
                const isNearBottom = sessionList.scrollHeight - sessionList.scrollTop - sessionList.clientHeight < 50;
                if (isNearBottom && this.sessionsHasMore && !this.sessionsLoading) {
                    this.loadMoreSessions();
                }
            });
        }

        // 聊天记录滚动分页与智能跟随（用户上滑浏览历史时暂停自动滚底，滑回底部时恢复）
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            this._autoScrollEnabled = true;
            this._lastProgrammaticScrollTop = 0;
            let touchStartY = null;

            chatMessages.addEventListener('wheel', (e) => {
                if (e.deltaY < 0) {
                    this._autoScrollEnabled = false;
                }
            }, { passive: true });

            chatMessages.addEventListener('touchstart', (e) => {
                touchStartY = e.touches && e.touches.length ? e.touches[0].clientY : null;
            }, { passive: true });

            chatMessages.addEventListener('touchmove', (e) => {
                if (touchStartY !== null && e.touches && e.touches.length) {
                    if (e.touches[0].clientY - touchStartY > 6) {
                        this._autoScrollEnabled = false;
                    }
                }
            }, { passive: true });

            chatMessages.addEventListener('scroll', () => {
                const distFromBottom = chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight;
                if (chatMessages.scrollTop < (this._lastProgrammaticScrollTop || 0) - 8) {
                    this._autoScrollEnabled = false;
                } else if (Date.now() >= (this._programmaticScrollUntil || 0)) {
                    if (distFromBottom > 64) {
                        this._autoScrollEnabled = false;
                    } else if (distFromBottom <= 36) {
                        this._autoScrollEnabled = true;
                    }
                }
                // 仅当存在历史分页、实际产生滚动溢出且非程序自动滚底时，才触发上滑加载更多
                if (Date.now() < (this._ignoreLoadMoreUntil || 0)) return;
                if (chatMessages.scrollHeight <= chatMessages.clientHeight + 20) return;
                if ((this.messagesOffset || 0) <= 0) return;
                if (chatMessages.scrollTop < 50 && this.messagesHasMore && !this.messagesLoading && this.currentSession) {
                    this.loadMoreMessages();
                }
            }, { passive: true });
        }
    }

    // 显示图片预览模态框
    showImagePreview(imageSrc, imageAlt) {
        // 创建模态框
        const modal = document.createElement('div');
        modal.className = 'image-preview-modal';
        modal.innerHTML = `
            <div class="image-preview-overlay"></div>
            <div class="image-preview-container">
                <button class="image-preview-close" title="关闭">
                    <i class="fas fa-times"></i>
                </button>
                <img src="${imageSrc}" alt="${imageAlt}" />
                <div class="image-preview-actions">
                    <button onclick="window.open('${imageSrc}', '_blank')" title="在新标签页打开">
                        <i class="fas fa-external-link-alt"></i> 新窗口打开
                    </button>
                    <button onclick="app.downloadImage('${imageSrc}', '${imageAlt}')" title="下载图片">
                        <i class="fas fa-download"></i> 下载图片
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // 点击遮罩层关闭
        modal.querySelector('.image-preview-overlay').addEventListener('click', () => {
            modal.remove();
        });

        // 点击关闭按钮关闭
        modal.querySelector('.image-preview-close').addEventListener('click', () => {
            modal.remove();
        });

        // ESC键关闭
        const escHandler = (e) => {
            if (e.key === 'Escape') {
                modal.remove();
                document.removeEventListener('keydown', escHandler);
            }
        };
        document.addEventListener('keydown', escHandler);
    }

    // 下载图片
    downloadImage(imageSrc, fileName) {
        // 创建临时链接下载
        const link = document.createElement('a');
        link.href = imageSrc;
        link.download = fileName || 'ai-generated-image.png';
        link.target = '_blank';

        // 如果是跨域图片，使用fetch下载
        if (imageSrc.startsWith('http') && !imageSrc.includes(window.location.hostname)) {
            fetch(imageSrc)
                .then(response => response.blob())
                .then(blob => {
                    const url = URL.createObjectURL(blob);
                    link.href = url;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(url);
                    this.showNotification('图片下载已开始', 'success');
                })
                .catch(err => {
                    // 如果fetch失败，尝试直接打开
                    window.open(imageSrc, '_blank');
                    this.showNotification('请在新窗口中右键保存图片', 'info');
                });
        } else {
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            this.showNotification('图片下载已开始', 'success');
        }
    }

    // 初始化粘贴和拖拽功能
    initPasteAndDrop() {
        const chatMessages = document.getElementById('chatMessages');
        const messageInput = document.getElementById('messageInput');
        const inputWrapper = document.querySelector('.input-wrapper');
        const chatInputContainer = document.querySelector('.chat-input-container');

        // 粘贴事件监听（在输入框中粘贴图片）
        messageInput.addEventListener('paste', (e) => this.handlePaste(e));

        // 也可以在聊天区域粘贴
        chatMessages.addEventListener('paste', (e) => this.handlePaste(e));

        // 沙盒生成文件强制触发原生附件下载（含下载卡片与正文 Markdown 链接，保留中文文件名，绝不跳转预览页）
        if (!window._wawaSandboxDlBound) {
            window._wawaSandboxDlBound = true;
            document.addEventListener('click', (e) => {
                const link = e.target && e.target.closest ? e.target.closest('a.webchat-dl-card, a.webchat-step-file-link, #chatMessages a[href*="/sandbox-outputs/"]') : null;
                if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                const rawHref = link.getAttribute('href') || '';
                const m = rawHref.match(/\/((?:am\/)?sandbox-outputs\/\d{8}\/[a-f0-9]{32}\.[a-z0-9]{1,12})(?:[?#].*)?$/i);
                const isDirectProxy = rawHref.startsWith('/api/sandbox-download.php?');
                if (!m && !isDirectProxy) return;
                e.preventDefault();
                const fname = (link.getAttribute('data-dl-name') || link.getAttribute('download') || link.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 140) || 'download';
                const dlUrl = isDirectProxy
                    ? rawHref
                    : ('/api/sandbox-download.php?key=' + encodeURIComponent(m[1]) + '&name=' + encodeURIComponent(fname));
                const tmp = document.createElement('a');
                tmp.href = dlUrl;
                tmp.download = fname;
                tmp.style.display = 'none';
                document.body.appendChild(tmp);
                tmp.click();
                setTimeout(() => tmp.remove(), 1200);
            });
        }

        // 拖拽事件监听
        const dropZones = [chatMessages, chatInputContainer, inputWrapper];

        dropZones.forEach(zone => {
            // 阻止默认拖拽行为
            ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
                zone.addEventListener(eventName, (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                }, false);
            });

            // 使用计数器来正确跟踪进入/离开状态
            let dragCounter = 0;

            // 拖拽进入时的视觉反馈
            zone.addEventListener('dragenter', (e) => {
                dragCounter++;
                zone.classList.add('drag-over');
            });

            zone.addEventListener('dragover', (e) => {
                zone.classList.add('drag-over');
            });

            // 拖拽离开时移除视觉反馈
            zone.addEventListener('dragleave', (e) => {
                dragCounter--;
                // 只有当计数器归零时才移除样式
                if (dragCounter <= 0) {
                    dragCounter = 0;
                    zone.classList.remove('drag-over');
                }
            });

            // 放置文件
            zone.addEventListener('drop', (e) => {
                dragCounter = 0; // 重置计数器
                zone.classList.remove('drag-over');
                // 移除所有区域的 drag-over 类（以防万一）
                document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
                this.handleDrop(e);
            });
        });

        // 全局阻止拖拽到浏览器窗口打开文件
        window.addEventListener('dragover', (e) => {
            e.preventDefault();
        }, false);

        window.addEventListener('drop', (e) => {
            e.preventDefault();
        }, false);
    }

    // 处理粘贴事件
    handlePaste(e) {
        const items = e.clipboardData?.items;
        if (!items) return;

        let hasImage = false;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];

            // 检查是否是图片
            if (item.type.indexOf('image') !== -1) {
                hasImage = true;
                e.preventDefault();

                const blob = item.getAsFile();
                if (blob) {
                    this.uploadPastedImage(blob);
                }
                break;
            }
        }

        if (hasImage) {
            this.showNotification('📋 正在上传粘贴的图片...', 'info');
        }
    }

    // 处理拖拽放置事件
    handleDrop(e) {
        const files = e.dataTransfer?.files;
        if (!files || files.length === 0) return;

        this.showNotification(`📤 正在上传 ${files.length} 个文件...`, 'info');

        // 处理多个文件
        (async () => { for (const file of Array.from(files)) await this.uploadDroppedFile(file); })();
    }

    // 上传粘贴的图片
    async uploadPastedImage(blob) {
        const ext = ({'image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'})[blob.type] || 'png';
        return this.uploadDroppedFile(new File([blob], `pasted-image-${Date.now()}.${ext}`, {type:blob.type}));
    }

    classifyUploadFile(file) {
        const ext = String(file?.name || '').split('.').pop().toLowerCase();
        if (['jpg','jpeg','png','gif','webp','heic','heif','avif'].includes(ext)) return {kind:'image',category:'images'};
        if (['txt','md','markdown','csv','tsv','xml','html','htm','svg','json','jsonl','yaml','yml','toml','log','ini','cfg','conf','py','pyw','ipynb','js','jsx','mjs','cjs','ts','tsx','css','scss','less','sql','sh','bash','zsh','ps1','bat','cmd','php','java','kt','kts','scala','c','h','cc','cpp','hpp','cs','go','rs','rb','swift','m','mm','lua','r','dart','vue','svelte','tex','diff','patch','properties','gradle','cmake','gitignore','dockerignore','editorconfig'].includes(ext)||['dockerfile','makefile','license','readme'].includes(String(file?.name||'').toLowerCase())) return {kind:'text',category:'documents'};
        if (['mp3','wav','m4a','aac','ogg','flac'].includes(ext)) return {kind:'binary',category:'audios'};
        if (['mp4','avi','mov','wmv','flv','webm','mkv'].includes(ext)) return {kind:'binary',category:'videos'};
        return {kind:'binary',category:'documents'};
    }

    hasSandboxFiles() {
        return (this.attachments || []).some(a=>a.source!=='local_text' && (['documents','archives','audios','videos','files'].includes(a.category) || /^(application|audio|video)\//.test(a.type || '')));
    }
    pendingUploadSlots() {
        return (this._pendingFiles||0)+Math.max(0,(this._activeUploads||0)-(this._reservedActiveUploads||0));
    }

    // One upload pipeline covers the picker, drag/drop and clipboard, with reserved slots.
    async uploadDroppedFile(file) {
        const policy = this.getUploadPolicy();
        if (!file || file.size < 1 || file.size > policy.maxBytes) {
            this.showNotification(`文件“${file?.name || ''}”为空或超过${policy.maxMb}MB`, 'error'); return;
        }
        if ((this.attachments||[]).length+this.pendingUploadSlots()>=policy.maxFiles) {
            this.showNotification(`每次最多上传${policy.maxFiles}个文件（含图片和文本）`,'warning'); return;
        }
        const kind=this.classifyUploadFile(file);
        const ext = String(file?.name || '').includes('.') ? String(file.name).split('.').pop().toLowerCase() : '';
        if (kind.kind !== 'text' && !policy.allowOtherBinary && policy.allowedExts.length && (!ext || !policy.allowedExts.includes(ext))) {
            this.showNotification(`不支持上传 .${ext || 'unknown'} 类型文件（当前仅允许：${policy.allowedExts.slice(0, 15).join(', ')}${policy.allowedExts.length > 15 ? '…' : ''}）`, 'error');
            return;
        }
        if (kind.kind==='binary'&&!this.currentUser&&!policy.allowAnonymousFiles) {this.showNotification('请登录后上传文件并使用沙盒处理','warning');return;}
        this._pendingFiles=(this._pendingFiles||0)+1;
        this._preparingUploads=(this._preparingUploads||0)+1;this.updateSendButton();
        try {
            if (kind.kind==='text') {
                if(!window.WawaResearch?.importFile)throw new Error('文本解析组件尚未就绪，请刷新重试');
                try{await window.WawaResearch.importFile(file,this);}
                catch(error){
                    if(!this.currentUser&&!policy.allowAnonymousFiles)throw new Error((error.message||'文本无法解析')+'，请登录后上传原文件到沙盒处理。');
                    const attachment=await this.uploadToS4(file,'documents',true);
                    this.addUploadedAttachment(attachment);this.updateAttachmentPreview();
                    this.showNotification('文本未能完整解析，已上传原文件，发送后由沙盒处理','success');
                }
            } else {
                const uploadFile=kind.kind==='image'?await this.compressImageIfNeeded(file):file;
                const attachment=await this.uploadToS4(uploadFile,kind.category,true);
                this.addUploadedAttachment(attachment);this.updateAttachmentPreview();
                this.showNotification(kind.kind==='image'?'图片已上传到 OSS':'文件已上传到 OSS，发送后将按任务自动读取处理','success');
            }
        } catch (e) {this.showNotification(e.message || '文件上传失败','error');}
        finally {
            this._pendingFiles=Math.max(0,this._pendingFiles-1);
            this._preparingUploads=Math.max(0,this._preparingUploads-1);this.updateSendButton();
        }
    }

    // 模态框
    showModal(content) {
        const modal = document.getElementById('modal');
        const modalBody = document.getElementById('modalBody');
        if (!modal || !modalBody) return;

        this._accountModalCleanup?.();
        this._accountModalCleanup = null;
        if (this._accountModalKeydown) modal.removeEventListener('keydown', this._accountModalKeydown);
        this._accountModalKeydown = null;
        const returnFocus = modal.contains(document.activeElement)
            ? (this._accountModalReturnFocus || document.getElementById('settingsBtn')) : document.activeElement;
        modalBody.innerHTML = content;
        const account = !!modalBody.querySelector('.account-ui, .settings-panel');
        const accountTitle = modalBody.querySelector('#accountDialogTitle, .settings-panel-title');
        modal.classList.toggle('account-modal', account);
        const dialog = modal.querySelector('.modal-content');
        if (account) {
            if (!this._accountModalReturnFocus) this._accountModalReturnFocus = returnFocus;
            if (accountTitle) { accountTitle.id = 'accountDialogTitle'; accountTitle.tabIndex = -1; }
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            dialog.setAttribute('aria-labelledby', 'accountDialogTitle');
            this._accountModalKeydown = event => {
                if (event.key === 'Escape') { event.preventDefault(); this.closeModal(); return; }
                if (event.key !== 'Tab') return;
                const items = [...dialog.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]')].filter(el => el.getClientRects().length);
                const first = items[0], last = items[items.length - 1];
                if (event.shiftKey && (document.activeElement === first || !items.includes(document.activeElement))) { event.preventDefault(); last?.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
            };
            modal.addEventListener('keydown', this._accountModalKeydown);
        } else {
            dialog.removeAttribute('role'); dialog.removeAttribute('aria-modal'); dialog.removeAttribute('aria-labelledby');
        }
        modal.classList.add('active');
        modal.style.display = 'flex';
        document.body.classList.add('modal-open');
        if (account) accountTitle?.focus({preventScroll: true});
    }

    closeModal() {
        const modal = document.getElementById('modal');
        if (!modal) return;

        this._accountModalCleanup?.();
        this._accountModalCleanup = null;
        if (this._accountModalKeydown) modal.removeEventListener('keydown', this._accountModalKeydown);
        this._accountModalKeydown = null;
        modal.classList.remove('active');
        modal.style.display = 'none';
        document.body.classList.remove('modal-open');
        if (this._accountModalReturnFocus?.isConnected) this._accountModalReturnFocus.focus({preventScroll: true});
        this._accountModalReturnFocus = null;
    }


    // 显示图片预览
    showImagePreview(imageUrl, imageName) {
        if (window.WawaMedia?.openPreview) {
            window.WawaMedia.openPreview({url: imageUrl}, 'image', imageName || '图片预览');
            return;
        }
        // 创建或获取预览模态框
        let previewModal = document.getElementById('imagePreviewModal');

        if (!previewModal) {
            // 如果不存在，创建模态框
            previewModal = document.createElement('div');
            previewModal.id = 'imagePreviewModal';
            previewModal.className = 'image-preview-modal';
            previewModal.innerHTML = `
                <div class="image-preview-overlay" onclick="app.closeImagePreview()"></div>
                <div class="image-preview-container">
                    <button class="image-preview-close" onclick="app.closeImagePreview()">
                        <i class="fas fa-times"></i>
                    </button>
                    <div class="image-preview-content">
                        <img id="previewImage" src="" alt="">
                        <div class="image-preview-info">
                            <i class="fas fa-image"></i>
                            <span id="previewImageName"></span>
                        </div>
                    </div>
                    <div class="image-preview-actions">
                        <a id="downloadImageBtn" href="" download="" class="btn-icon" title="下载图片">
                            <i class="fas fa-download"></i>
                        </a>
                    </div>
                </div>
            `;
            document.body.appendChild(previewModal);

            // 添加 ESC 键关闭
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && previewModal.classList.contains('active')) {
                    this.closeImagePreview();
                }
            });
        }

        // 更新图片信息
        const previewImage = document.getElementById('previewImage');
        const previewImageName = document.getElementById('previewImageName');
        const downloadBtn = document.getElementById('downloadImageBtn');

        previewImage.src = imageUrl;
        previewImage.alt = imageName;
        previewImageName.textContent = imageName;
        downloadBtn.href = imageUrl;
        downloadBtn.download = imageName;

        // 显示模态框
        previewModal.classList.add('active');
        document.body.style.overflow = 'hidden'; // 防止背景滚动

        // 添加淡入动画
        setTimeout(() => {
            previewModal.classList.add('loaded');
        }, 10);
    }

    // 关闭图片预览
    closeImagePreview() {
        window.WawaMedia?.closePreview?.();
        const previewModal = document.getElementById('imagePreviewModal');
        if (previewModal) {
            previewModal.classList.remove('loaded');
            setTimeout(() => {
                previewModal.classList.remove('active');
                document.body.style.overflow = ''; // 恢复滚动
            }, 300);
        }
    }

    // 删除聊天会话
    async deleteSession(sessionId) {
        // 立即从列表中移除会话项
        const sessionItem = document.querySelector(`[data-session-id="${sessionId}"]`);
        if (sessionItem) {
            sessionItem.style.opacity = '0.5';
            sessionItem.style.pointerEvents = 'none';

            // 添加加载状态到菜单按钮
            const menuBtn = sessionItem.querySelector('.session-menu-btn');
            if (menuBtn) {
                menuBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            }
        }

        // 如果删除的是当前选中的会话，立即清空聊天区域
        if (this.currentSession && this.currentSession.id == sessionId) {
            this.currentSession = null;
            document.getElementById('currentSessionTitle').textContent = '选择或创建新对话';
            document.getElementById('editTitleBtn').style.display = 'none';
            this.showWelcomeMessage();
        }

        try {
            const response = await this.apiCall('/chat/sessions', {
                method: 'DELETE',
                body: { session_id: sessionId }
            });

            if (response.success) {
                this.showNotification('对话删除成功', 'success');

                // 从列表中移除会话项
                if (sessionItem) {
                    sessionItem.style.transform = 'translateX(-100%)';
                    setTimeout(() => {
                        sessionItem.remove();
                    }, 300);
                }
            } else {
                // 删除失败，恢复项目状态
                if (sessionItem) {
                    sessionItem.style.opacity = '1';
                    sessionItem.style.pointerEvents = 'auto';
                    const menuBtn = sessionItem.querySelector('.session-menu-btn');
                    if (menuBtn) {
                        menuBtn.innerHTML = '<i class="fas fa-ellipsis-h"></i>';
                    }
                }
                this.showNotification(response.message || '删除失败', 'error');
            }
        } catch (error) {
            // 删除失败，恢复项目状态
            if (sessionItem) {
                sessionItem.style.opacity = '1';
                sessionItem.style.pointerEvents = 'auto';
                const menuBtn = sessionItem.querySelector('.session-menu-btn');
                if (menuBtn) {
                    menuBtn.innerHTML = '<i class="fas fa-ellipsis-h"></i>';
                }
            }
            this.showNotification('删除对话失败', 'error');
        }
    }


    // 移动端输入法自适应
    initMobileInputAdaptation() {
        const messageInput = document.getElementById('messageInput');
        const chatInputContainer = document.querySelector('.chat-input-container');
        const chatMessages = document.getElementById('chatMessages');

        if (!messageInput || !chatInputContainer || !chatMessages) return;

        // 检测是否为移动设备
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
            window.innerWidth <= 768;

        if (!isMobile) return;

        let isKeyboardOpen = false;
        let originalViewportHeight = window.innerHeight;
        let adaptTimeout = null;
        let blurTimeout = null;
        let isSendingMessage = false;

        // 根据屏幕尺寸调整阈值和延迟
        const getAdaptationConfig = () => {
            const screenHeight = window.innerHeight;
            if (screenHeight >= 900) {
                // 大屏手机 (如 430*932)
                return {
                    heightThreshold: 200,
                    adaptDelay: 150,
                    blurDelay: 500,
                    focusDelay: 400
                };
            } else if (screenHeight >= 700) {
                // 中等屏幕
                return {
                    heightThreshold: 150,
                    adaptDelay: 100,
                    blurDelay: 300,
                    focusDelay: 300
                };
            } else {
                // 小屏手机
                return {
                    heightThreshold: 100,
                    adaptDelay: 50,
                    blurDelay: 200,
                    focusDelay: 200
                };
            }
        };

        // 监听视口高度变化（输入法弹出/收起）
        const handleViewportChange = () => {
            // 清除之前的定时器
            if (adaptTimeout) {
                clearTimeout(adaptTimeout);
            }

            const config = getAdaptationConfig();

            // 延迟执行，避免频繁调用
            adaptTimeout = setTimeout(() => {
                const currentHeight = window.innerHeight;
                const heightDifference = originalViewportHeight - currentHeight;

                // 如果高度减少超过阈值，认为输入法已弹出
                if (heightDifference > config.heightThreshold) {
                    if (!isKeyboardOpen) {
                        isKeyboardOpen = true;
                        this.adaptToKeyboard(true);
                    }
                } else {
                    if (isKeyboardOpen) {
                        isKeyboardOpen = false;
                        this.adaptToKeyboard(false);
                    }
                }
            }, config.adaptDelay);
        };

        // 监听输入框焦点事件
        messageInput.addEventListener('focus', () => {
            const config = getAdaptationConfig();
            // 延迟执行，等待输入法完全弹出
            setTimeout(() => {
                handleViewportChange();
            }, config.focusDelay);
        });

        messageInput.addEventListener('blur', () => {
            // 清除之前的blur定时器
            if (blurTimeout) {
                clearTimeout(blurTimeout);
            }

            const config = getAdaptationConfig();

            // 延迟执行，避免在发送消息时立即触发
            blurTimeout = setTimeout(() => {
                // 如果正在发送消息，延迟更长时间
                if (isSendingMessage) {
                    setTimeout(() => {
                        isKeyboardOpen = false;
                        this.adaptToKeyboard(false);
                    }, 1000);
                } else {
                    isKeyboardOpen = false;
                    this.adaptToKeyboard(false);
                }
            }, config.blurDelay);
        });

        // 监听发送按钮点击，标记正在发送消息
        const sendBtn = document.getElementById('sendBtn');
        if (sendBtn) {
            sendBtn.addEventListener('click', () => {
                isSendingMessage = true;
                // 2秒后重置状态
                setTimeout(() => {
                    isSendingMessage = false;
                }, 2000);
            });
        }

        // 监听Enter键，标记正在发送消息
        messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !this.isComposerConfirming(e) && !e.repeat) {
                isSendingMessage = true;
                // 2秒后重置状态
                setTimeout(() => {
                    isSendingMessage = false;
                }, 2000);
            }
        });

        // 监听窗口大小变化
        window.addEventListener('resize', handleViewportChange);

        // 监听视口变化（更精确的检测）
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', handleViewportChange);
        }
    }

    // 适配输入法弹出/收起
    adaptToKeyboard(isOpen) {
        const chatInputContainer = document.querySelector('.chat-input-container');
        const chatMessages = document.getElementById('chatMessages');
        const mainChat = document.querySelector('.main-chat');
        const chatHeader = document.querySelector('.chat-header-new');

        if (!chatInputContainer || !chatMessages || !mainChat) return;

        // 根据屏幕尺寸调整适配参数
        const screenHeight = window.innerHeight;
        const isLargeScreen = screenHeight >= 900;

        if (isOpen) {
            // 输入法弹出时的适配
            chatInputContainer.style.position = 'fixed';
            chatInputContainer.style.bottom = '0';
            chatInputContainer.style.left = '0';
            chatInputContainer.style.right = '0';
            chatInputContainer.style.zIndex = '1000';

            // 调整聊天消息区域的底部间距（根据屏幕尺寸调整）
            const inputHeight = chatInputContainer.offsetHeight;
            const extraSpace = isLargeScreen ? 60 : 40; // 大屏手机需要更多空间
            chatMessages.style.paddingBottom = `calc(${inputHeight + extraSpace}px + env(safe-area-inset-bottom))`;

            // 确保主聊天区域高度固定，防止页面变大
            mainChat.style.height = '100vh';
            mainChat.style.maxHeight = '100vh';
            mainChat.style.overflow = 'hidden';

            // 确保头部可见
            if (chatHeader) {
                chatHeader.style.position = 'sticky';
                chatHeader.style.top = '0';
                chatHeader.style.zIndex = '10';
                chatHeader.style.flexShrink = '0';
            }

            // 滚动到底部，确保最新消息可见（大屏手机延迟更长）
            const scrollDelay = isLargeScreen ? 200 : 100;
            setTimeout(() => {
                this.scrollToBottom();
            }, scrollDelay);

        } else {
            // 输入法收起时的恢复 - 使用更温和的方式
            // 先保存当前滚动位置
            const currentScrollTop = chatMessages.scrollTop;

            // 逐步恢复样式，避免突然变化
            chatInputContainer.style.position = '';
            chatInputContainer.style.bottom = '';
            chatInputContainer.style.left = '';
            chatInputContainer.style.right = '';
            chatInputContainer.style.zIndex = '';

            // 恢复聊天消息区域的底部间距
            chatMessages.style.paddingBottom = '';

            // 确保消息区域保持稳定，避免重新渲染
            chatMessages.style.minHeight = 'auto';

            // 在大屏手机上，添加额外的稳定性措施
            if (isLargeScreen) {
                chatMessages.style.transition = 'none';
                // 强制重排，确保样式生效
                chatMessages.offsetHeight;
                chatMessages.style.transition = '';
            }

            // 恢复主聊天区域
            mainChat.style.height = '';
            mainChat.style.maxHeight = '';
            mainChat.style.overflow = '';

            // 恢复头部样式
            if (chatHeader) {
                chatHeader.style.position = '';
                chatHeader.style.top = '';
                chatHeader.style.zIndex = '';
                chatHeader.style.flexShrink = '';
            }

            // 恢复滚动位置，避免消息跳动
            setTimeout(() => {
                chatMessages.scrollTop = currentScrollTop;
            }, 50);

            // 防止页面缩放
            this.preventPageZoom();
        }
    }

    // 防止页面缩放
    preventPageZoom() {
        // 重置视口缩放
        const viewport = document.querySelector('meta[name="viewport"]');
        if (viewport) {
            viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
        }

        // 强制重置页面大小
        setTimeout(() => {
            document.body.style.zoom = '1';
            document.documentElement.style.zoom = '1';
        }, 100);
    }

    // 登录页面输入法自适应
    initLoginInputAdaptation() {
        const loginInputs = document.querySelectorAll('#loginUsername, #loginPassword, #registerUsername, #registerEmail, #registerPassword, #registerConfirmPassword');
        const loginContainer = document.querySelector('.login-container');
        const loginBox = document.querySelector('.login-box');

        if (!loginInputs.length || !loginContainer || !loginBox) return;

        // 检测是否为移动设备
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
            window.innerWidth <= 768;

        if (!isMobile) return;

        let isKeyboardOpen = false;
        let originalViewportHeight = window.innerHeight;

        // 监听视口高度变化（输入法弹出/收起）
        const handleViewportChange = () => {
            const currentHeight = window.innerHeight;
            const heightDifference = originalViewportHeight - currentHeight;

            // 如果高度减少超过150px，认为输入法已弹出
            if (heightDifference > 150) {
                if (!isKeyboardOpen) {
                    isKeyboardOpen = true;
                    this.adaptLoginToKeyboard(true, loginContainer, loginBox);
                }
            } else {
                if (isKeyboardOpen) {
                    isKeyboardOpen = false;
                    this.adaptLoginToKeyboard(false, loginContainer, loginBox);
                }
            }
        };

        // 为所有登录输入框添加事件监听
        loginInputs.forEach(input => {
            input.addEventListener('focus', () => {
                // 延迟执行，等待输入法完全弹出
                setTimeout(() => {
                    handleViewportChange();
                }, 300);
            });

            input.addEventListener('blur', () => {
                isKeyboardOpen = false;
                this.adaptLoginToKeyboard(false, loginContainer, loginBox);
            });
        });

        // 监听窗口大小变化
        window.addEventListener('resize', handleViewportChange);

        // 监听视口变化（更精确的检测）
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', handleViewportChange);
        }
    }

    // 适配登录页面输入法弹出/收起
    adaptLoginToKeyboard(isOpen, loginContainer, loginBox) {
        if (!loginContainer || !loginBox) return;

        if (isOpen) {
            // 输入法弹出时的适配
            loginContainer.style.position = 'fixed';
            loginContainer.style.top = '0';
            loginContainer.style.left = '0';
            loginContainer.style.right = '0';
            loginContainer.style.bottom = '0';
            loginContainer.style.height = '100vh';
            loginContainer.style.maxHeight = '100vh';
            loginContainer.style.overflow = 'hidden';

            // 调整登录框
            loginBox.style.maxHeight = 'calc(100vh - 40px)';
            loginBox.style.overflowY = 'auto';
            loginBox.style.webkitOverflowScrolling = 'touch';

            // 滚动到当前输入框
            setTimeout(() => {
                const activeElement = document.activeElement;
                if (activeElement && activeElement.tagName === 'INPUT') {
                    activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }, 100);

        } else {
            // 输入法收起时的恢复
            loginContainer.style.position = '';
            loginContainer.style.top = '';
            loginContainer.style.left = '';
            loginContainer.style.right = '';
            loginContainer.style.bottom = '';
            loginContainer.style.height = '';
            loginContainer.style.maxHeight = '';
            loginContainer.style.overflow = '';

            // 恢复登录框
            loginBox.style.maxHeight = '';
            loginBox.style.overflowY = '';
            loginBox.style.webkitOverflowScrolling = '';

            // 防止页面缩放
            this.preventPageZoom();
        }
    }

    // 生成图片
    // targetModel: 可选参数，由智能路由指定的模型
    // skipUI: 是否跳过UI更新（用于智能路由跳转，避免重复添加消息）
    // passedAttachments: 可选参数，由智能路由传递的附件（因为调用时 this.attachments 可能已被清空）
    async generateImage(prompt, targetModel = null, skipUI = false, passedAttachments = null) {
        let thinking=null;
        try {
            if(!this.currentSession)await this.createNewSession();
            const sessionId=this.currentSession?.id;
            if(!sessionId)throw new Error('请先创建会话');
            const attachments=passedAttachments || [...this.attachments];
            if(!skipUI){
                const userMessage={role:'user',content:prompt,attachments,created_at:new Date().toISOString()};
                this.addMessageToUI(userMessage);
                if(!this.currentUser && typeof anonymousStorage!=='undefined')anonymousStorage.addMessage(sessionId,userMessage);
            }
            thinking=this.addThinkingMessage(true);
            const result=await this.apiCall('/chat/messages',{method:'POST',body:{
                message:prompt,model:targetModel || 'wawa-image-2',session_id:sessionId,
                attachments,anonymous_history:this.buildAnonymousHistory(sessionId),
                request_id:this._activeMediaRequestId || window.crypto?.randomUUID?.() || `image-${Date.now()}`
            }});
            if(!result.success)throw new Error(result.error || result.message || '生成请求失败');
            const message={role:'assistant',content:result.content,media_job:result.media_job,
                attachments:result.media_job ? [{type:'media_job',category:'media_jobs',media_job:result.media_job}] : [],created_at:new Date().toISOString()};
            this.allMessages.push(message);
            if(!this.currentUser && typeof anonymousStorage!=='undefined')anonymousStorage.addMessage(sessionId,message);
            if(result.anonymous_usage)this.syncAnonymousUsage(result.anonymous_usage);
            this.addMessageToUI(message);this.attachments=[];this.updateAttachmentPreview();
        }catch(e){this.showNotification(e.message,'error');}
        finally{if(thinking)this.removeThinkingMessage(thinking);this.isLoading=false;this.updateSendButton();this.disableUserInput(false);}
    }

}

// 初始化应用
const app = window.WAWA_MEDIA_VIEW_ONLY ? null : new WAWAAIApp();
