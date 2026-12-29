(function initVerification() {
  'use strict';

  const $ = id => document.getElementById(id);

  if (document.body.dataset.decision) {
    let decision = JSON.parse(document.body.dataset.decision);
    const retry = $('receiptRetry');
    const post = async (path, body, signal) => {
      const response = await fetch(path, {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', signal,
        headers: {'Content-Type':'application/json','X-CSRF-Token':document.body.dataset.csrf},
        body: JSON.stringify(body)
      });
      if (response.headers.get('Content-Type')?.includes('text/html') && [200,404,410].includes(response.status)) {
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        if (page.body.dataset.isDemo !== 'false') throw Error('核验页面加载失败，请重试。');
        return page;
      }
      const result = await response.json();
      if (!response.ok || !result.ok) throw Object.assign(Error(result.error?.message || '核验失败，请重试。'), result.error);
      return result.data;
    };
    async function verifyReceipt() {
      retry.disabled = true;
      try {
        const page = await window.ClearRisk.run('receipt', {
          prepare(data, signal) {
            const first = decision;
            decision = null;
            return first || post('/api/v1/risk/prepare', data, signal);
          },
          submit: (risk, signal) => post(location.href, {risk}, signal)
        });
        document.replaceChild(document.importNode(page.documentElement,true),document.documentElement);
        initVerification();
      } catch (error) {
        $('receiptStatus').textContent = error.message;
        retry.disabled = false;
      }
    }
    retry.addEventListener('click', verifyReceipt);
    verifyReceipt();
    return;
  }

  const states = {
    disputed: {
      color: "#a27016",
      rgb: "162, 112, 22",
      en: "DISPUTED · PENDING VERIFICATION",
      title: "已收录争议记录",
      description: "匹配到经 AI 材料审核收录的争议记录，相关事实仍待核实。这不代表诈骗或违法认定。",
      pill: "争议记录 · 不代表诈骗认定",
      pillIcon: "#i-info",
      list: "争议记录",
      conclusion: "存在待核实的争议材料",
      recommendation: "核对原始材料与事件经过",
      explanation: "AI 审核仅用于材料整理，不表示人工核验或诈骗认定。对记录有异议可提交申诉。",
      symbol: "M43 43a12 12 0 0 1 24 0c0 10-12 10-12 21 M55 77v1"
    },
    white: {
      color: "#147a58",
      rgb: "20, 122, 88",
      en: "VERIFIED · WHITE LIST",
      title: "已通过认证",
      description: "该查询对象已匹配白名单记录，当前展示为认证通过状态。请结合实际业务信息确认使用范围。",
      pill: "白名单对象 · 认证通过",
      pillIcon: "#i-shield",
      list: "白名单",
      conclusion: "已匹配有效认证记录",
      recommendation: "按业务规则正常处理",
      explanation: "白名单表示匹配到预设认可记录，不代表对全部行为作出保证。",
      symbol: "m35 57 14 14 28-31"
    },
    unknown: {
      color: "#a27016",
      rgb: "162, 112, 22",
      en: "UNCONFIRMED · UNKNOWN",
      title: "暂未确认身份",
      description: "暂未匹配到可确认身份的有效记录。当前信息不足，建议补充资料后重新进行核验。",
      pill: "未知对象 · 需要进一步核实",
      pillIcon: "#i-info",
      list: "未知",
      conclusion: "暂无可确认的匹配记录",
      recommendation: "补充资料并人工核实",
      explanation: "未知表示现有信息不足，不能直接等同于可信或存在风险。",
      symbol: "M43 43a12 12 0 0 1 24 0c0 10-12 10-12 21 M55 77v1"
    },
    black: {
      color: "#bf3d49",
      rgb: "191, 61, 73",
      en: "RESTRICTED · BLACK LIST",
      title: "已列入黑名单",
      description: "该查询对象已匹配黑名单记录，当前展示为限制状态。建议暂停相关操作，并核实命中原因。",
      pill: "黑名单对象 · 建议暂停操作",
      pillIcon: "#i-flag",
      list: "黑名单",
      conclusion: "已匹配限制名单记录",
      recommendation: "暂停操作并核对原因",
      explanation: "黑名单表示命中预设限制规则，具体原因应以业务方原始记录为准。",
      symbol: "m41 43 28 28 M69 43 41 71"
    }
  };

  let toastTimer;
  function showToast(message) {
    clearTimeout(toastTimer);
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('visible');
    toastTimer = setTimeout(() => {
      toast.classList.remove('visible');
    }, 2600);
  }

  // 绑定复制按钮
  const copyBtn = $('copyButton');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const codeEl = $('recordId');
      const textToCopy = codeEl ? codeEl.textContent.trim() : '';
      if (!textToCopy) return;

      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(textToCopy);
        } else {
          throw new Error('Clipboard API unavailable');
        }
        showToast('查询编号已复制');
      } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(codeEl);
        selection.removeAllRanges();
        selection.addRange(range);
        showToast('已选中编号，请按 Ctrl+C / Cmd+C 复制');
      }
    });
  }

  // 绑定打印按钮
  const printBtn = $('printButton');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      window.print();
    });
  }

  // 演示模式状态切换器
  const isDemoMode = document.body.dataset.isDemo === 'true';
  if (isDemoMode) {
    const applyDemoState = (stKey) => {
      const state = states[stKey] || states.white;
      const root = document.documentElement;

      root.style.setProperty('--accent', state.color);
      root.style.setProperty('--accent-rgb', state.rgb);

      const fieldMap = {
        statusEn: state.en,
        resultTitle: state.title,
        resultDesc: state.description,
        resultPill: state.pill,
        listName: state.list,
        verificationConclusion: state.conclusion,
        recommendation: state.recommendation,
        statusExplanation: state.explanation
      };

      Object.entries(fieldMap).forEach(([id, val]) => {
        const el = $(id);
        if (el) el.textContent = val;
      });

      const sym = $('statusSymbol');
      if (sym) sym.setAttribute('d', state.symbol);

      const pillIco = $('pillIcon');
      if (pillIco) pillIco.setAttribute('href', state.pillIcon);

      // 切换 switcher 激活态
      document.querySelectorAll('.demo-pill-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.status === stKey);
      });

      document.title = `${state.title} · 认证信息查询结果 · 明鉴系统`;
    };

    // 绑定 switcher 按钮事件
    document.querySelectorAll('.demo-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const stKey = btn.dataset.status;
        if (stKey && states[stKey]) {
          applyDemoState(stKey);
          // 更新 URL 参数但不刷新
          const url = new URL(window.location);
          url.searchParams.set('status', stKey);
          window.history.replaceState({}, '', url);
        }
      });
    });

    // 读取初始 URL 参数
    const params = new URLSearchParams(window.location.search);
    const initialStatus = params.get('status');
    if (initialStatus && states[initialStatus]) {
      applyDemoState(initialStatus);
    }
  }
})();
