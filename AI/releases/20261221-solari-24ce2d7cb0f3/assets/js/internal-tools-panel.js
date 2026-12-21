(() => {
'use strict';
const panel=document.querySelector('[data-tools-mode]');if(!panel)return;const adminMode=panel.dataset.toolsMode==='admin';const main=document.getElementById('toolsContent'),notice=document.getElementById('toolsNotice');let csrf='',status={},memory=null,target=null,editing=null,timer=null,viewVersion=0;
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn)=>{const b=el('button',text,'btn soft');b.type='button';b.onclick=()=>Promise.resolve().then(fn).catch(error);return b;};
const error=e=>{const msg=e&&(e.name==='AbortError'||e.name==='TimeoutError'||/abort|timed?\s*out/i.test(String(e.message||'')))?'操作请求超时，请稍后刷新查看或重试':(e instanceof TypeError?'网络连接失败，请检查网络后重试':(e?.message||'操作失败，请稍后重试'));notice.textContent=msg;};
async function api(op,data=null,query={}){const q=new URLSearchParams({op,...query});const controller=new AbortController();const timer=setTimeout(()=>controller.abort(new DOMException('请求超时','TimeoutError')),data?45000:12000);try{const r=await fetch('/api/internal-tools.php?'+q,{credentials:'same-origin',cache:'no-store',signal:controller.signal,method:data?'POST':'GET',headers:data?{'Content-Type':'application/json','X-Tool-CSRF':csrf}:{},body:data?JSON.stringify({op,...data}):undefined});const j=await r.json().catch(()=>({}));if(!r.ok||!j.success)throw Error(j.error||'请求失败');return j;}catch(e){if(e&&(e.name==='AbortError'||e.name==='TimeoutError'||/abort/i.test(String(e.message||''))))throw Error('操作请求超时，请稍后刷新查看或重试');if(e instanceof TypeError)throw Error('网络连接失败，请检查网络后重试');throw e;}finally{clearTimeout(timer);}}
function clear(){clearTimeout(timer);const dialog=document.getElementById('toolsMemoryEditor');if(dialog?.open)dialog.close();main.replaceChildren();notice.textContent='';return ++viewVersion;}
async function showMemory(userId=null){const view=clear();target=userId;const j=await api('memory',null,userId?{user_id:userId}:{});if(view!==viewVersion)return;memory=j.memory;
const section=el('section');section.append(button('返回工具设置',()=>{location.hash='internal-tools';}));section.append(el('h2',userId?'用户记忆 #'+userId:'我的记忆'),el('p','只用于登录网页聊天。外部 API 不会读取或保存记忆。'));
const label=el('label'),toggle=el('input');toggle.type='checkbox';toggle.checked=!!Number(memory.enabled);toggle.onchange=()=>editMemory('enabled',{enabled:toggle.checked}).catch(error);label.append(toggle,document.createTextNode('自动记忆'));section.append(label);
section.append(el('small',`版本 ${memory.version} · ${memory.entries.length}/20 条 · 待处理 ${j.pending} 轮`));
for(const entry of memory.entries){const card=el('div',undefined,'card');card.append(el('p',entry.content),el('small',`${entry.category} ${entry.pinned?' · 置顶':''}${entry.locked?' · 已锁定':''}`));const row=el('div',undefined,'row');row.append(button('编辑',()=>openEditor(entry)),button('删除',()=>editMemory('delete',{id:entry.id})));card.append(row);section.append(card);}
const actions=el('div',undefined,'row');actions.append(button('新增记忆',()=>openEditor(null)),button('清空全部',async()=>{if(confirm('清空全部记忆（含已保存的云浏览器 Cookie），并作废尚未完成的提取任务？'))await editMemory('clear',{});}),button('刷新',()=>showMemory(target)));section.append(actions);
const ckBox=el('div',undefined,'card');ckBox.append(el('strong','云浏览器已保存 Cookie（随记忆加密存储）'));
if(j.browser_cookies && (j.browser_cookies.has_cookies || j.browser_cookies.skipped)){
    const meta=j.browser_cookies;
    const kb=meta.size_bytes?((meta.size_bytes/1024).toFixed(1)+' KB'):'0 KB';
    const doms=Array.isArray(meta.domains)&&meta.domains.length?meta.domains.join(', '):'无';
    const desc=meta.skipped==='oversized'?`上次 Cookie 体积过大（${kb}）已自动跳过保存`:`共 ${meta.cookie_count||0} 条 Cookie（${kb}） · 域名：${doms} · 更新：${meta.updated_at||'-'}`;
    ckBox.append(el('p',desc));
    if(meta.has_cookies){ckBox.append(button('清空云浏览器 Cookie',async()=>{if(confirm('清空该用户的云浏览器 Cookie？'))await editMemory('clear_cookies',{});}));}
}else{ckBox.append(el('small','暂无已保存的云浏览器 Cookie'));}
section.append(ckBox);
main.append(section);}
async function editMemory(action,entry){const view=viewVersion,user=target;await api('memory',{action,entry,version:memory.version,...(user?{user_id:user}:{})});if(view!==viewVersion)return;document.getElementById('toolsMemoryEditor').close();await showMemory(user);}
function openEditor(entry){editing=entry;document.getElementById('memoryText').value=entry?.content||'';document.getElementById('pinned').checked=!!entry?.pinned;document.getElementById('locked').checked=!!entry?.locked;document.getElementById('lockLabel').hidden=!status.is_admin;document.getElementById('toolsMemoryEditor').showModal();}
if(document.getElementById('saveMemory'))document.getElementById('saveMemory').onclick=()=>{const entry={id:editing?.id||null,content:document.getElementById('memoryText').value.trim(),pinned:document.getElementById('pinned').checked};if(status.is_admin)entry.locked=document.getElementById('locked').checked;editMemory('upsert',entry).catch(error);};
const states={queued:'排队中',creating:'正在建立会话',running:'正在操作',waiting_user:'等待用户',needs_confirmation:'需要确认',closing:'正在关闭会话',completed:'已完成',failed:'失败',cancelled:'已取消',quota_exhausted:'今日额度耗尽'};
async function showBrowser(id=null){const view=clear();if(!id){const j=await api('status');for(const job of j.browser_jobs){const c=el('section');c.append(el('p',job.prompt),el('small',states[job.status]||job.status),button('打开任务',()=>{location.hash='browser/'+job.id;}));main.append(c);}if(!j.browser_jobs.length)main.append(el('p','暂无云浏览器任务。在聊天中提出操作网站的要求即可创建。'));return;}
const j=await api('browser',null,{id});if(view!==viewVersion)return;const job=j.browser_job;const c=el('section');c.append(el('h2',states[job.status]||job.status),el('p',job.prompt),el('p',job.unlimited_duration?`Solari 云浏览器（不限时长 · 单会话近 1 小时自动迁移续期 · 已迁移 ${job.migration_count||0} 次）`:`今日 Cloudflare 备用云浏览器剩余约 ${job.remaining_seconds} 秒；最多 10 分钟，等待期间也消耗额度。`));
c.append(button('查看最近画面',()=>{const image=el('img');image.alt='云浏览器最近画面';image.src=(job.engine==='solari'?'/api/internal-tools.php?op=browser_frame&id=':'/api/internal-tools.php?op=browser_screenshot&id=')+id+'&t='+Date.now();image.onerror=()=>{image.replaceWith(el('p','暂未保存画面'));};c.append(image);}));
if(job.error)c.append(el('p',job.error));if(job.result?.summary)c.append(el('pre',job.result.summary));
if(!['completed','failed','cancelled','quota_exhausted'].includes(job.status)){const row=el('div',undefined,'row');row.append(button('接管浏览器',async()=>{const blank=window.open('about:blank','_blank');try{const r=await api('browser_live',{id});if(blank){blank.opener=null;blank.location=r.live_url;}else location.href=r.live_url;}catch(e){blank?.close();throw e;}}),button('继续执行',async()=>{const input={id,action:'continue'};if(job.requested_domain){if(!confirm('允许访问 '+job.requested_domain+'？'))return;input.approve_domain=job.requested_domain;}else if(job.status==='needs_confirmation'){const url=prompt('如需指定目标网站，请填写完整 HTTPS 网址；已有会话可留空继续','');if(url)input.url=url;}await api('browser',input);await showBrowser(id);}),button('取消',async()=>{await api('browser',{id,action:'cancel'});await showBrowser(id);}));c.append(row);timer=setTimeout(()=>showBrowser(id).catch(error),2500);}
for(const s of job.actions||[])c.append(el('p',`${s.seq}. ${s.action} · ${s.status} ${s.summary||''}`));main.append(c);}
async function showAdmin(){const view=clear();const j=await api('admin');if(view!==viewVersion)return;const settings=el('section');settings.append(el('h2','内部工具开关'));
const backend=el('select');for(const [v,t]of[['legacy','原 DeepSeek 搜索'],['dual','Exa + AnySearch + Keenable']]){const o=el('option',t);o.value=v;backend.append(o);}backend.value=j.settings.search_backend;settings.append(el('label','搜索后端'),backend);
const toggles={};for(const [key,text]of[['browser_enabled','开放云浏览器'],['memory_enabled','开放长期记忆']]){const l=el('label'),i=el('input');i.type='checkbox';i.checked=!!j.settings[key];toggles[key]=i;l.append(i,document.createTextNode(text));settings.append(l);}
const model=el('input');model.value=j.settings.browser_model;model.placeholder='留空沿用本次路由模型；可填具备足够能力的模型 ID';settings.append(el('label','浏览器控制模型'),model,button('保存开关',async()=>{await api('admin',{action:'settings',settings:{internal_tools_search_backend:backend.value,internal_tools_browser_enabled:toggles.browser_enabled.checked,internal_tools_memory_enabled:toggles.memory_enabled.checked,internal_tools_browser_model:model.value}});notice.textContent='已保存；节点部署开关仍须允许该功能。';}));main.append(settings);
const keys=el('section');keys.append(el('h2','Solari / 搜索 Key 与 Cloudflare 专属账户'));
const batch=el('div',undefined,'tools-key-import'),service=el('select');service.id='toolsCredentialService';
for(const [value,label]of[['solari','Solari 沙盒 & 云浏览器'],['exa','Exa 搜索'],['anysearch','AnySearch 搜索'],['keenable','Keenable 搜索'],['cloudflare','Cloudflare 备用云浏览器']]){const option=el('option',label);option.value=value;service.append(option);}
const serviceLabel=el('label','选择功能');serviceLabel.htmlFor=service.id;
const secrets=el('textarea');secrets.id='toolsCredentialBatch';secrets.rows=4;secrets.autocomplete='off';secrets.spellcheck=false;secrets.setAttribute('aria-label','批量 Key 或账户');
const help=el('small');const saveBatch=button('批量保存 Solari Key',async()=>{
    if(saveBatch.disabled)return;saveBatch.disabled=true;
    try{const result=await api('admin',{action:'credentials_batch',credential:{provider:service.value,secrets:secrets.value}});secrets.value='';await showAdmin();const counts=result.import;notice.textContent=`已新增 ${counts.added} 个，更新 ${counts.updated} 个，跳过已有 ${counts.skipped} 个。`+(result.search_backend_enabled===true?' 联网按钮已使用 Exa / AnySearch / Keenable 搜索。':result.search_backend_enabled===false?' Key 已保存，请在上方重新选择并发搜索并保存。':'');}
    finally{saveBatch.disabled=false;}
});
const updateBatch=()=>{const cf=service.value==='cloudflare',slr=service.value==='solari';secrets.placeholder=slr?'slr_live_xxxx...\nslr_live_yyyy...\n每行一个 Solari API Key（支持备注:Key）':cf?'AccountID:Token, AccountID:Token\n也可以每行一组':'key1, key2, key3\n也可以每行一个 Key';help.textContent=slr?'每行粘贴一个 Solari API Key，自动去重。单 Key 最多运行 1 个沙盒，失败自动记录并冷却至下个月 1 日自动恢复。':cf?'每组填写 Account ID 和 Token，用英文逗号或换行分隔。同一账户更新 Token，额度不会重复计算。':'多个 Key 用英文逗号、分号或换行分隔，自动去重。保存后启用 Exa / AnySearch / Keenable 搜索。';saveBatch.textContent=slr?'批量保存 Solari Key':cf?'批量保存账户':'批量保存并启用并发搜索';};service.onchange=updateBatch;updateBatch();
batch.append(serviceLabel,service,secrets,help,saveBatch);keys.append(batch);
if(j.solari){
    const slrSec=el('section');slrSec.append(el('h2','Solari 沙盒 & 云浏览器运行配置与监控'));
    const ss=j.solari.settings||{};
    const slrToggles={};
    for(const [k,lbl]of[['sandbox_enabled','启用 Solari 沙盒（繁忙自动降级 Gemini 沙盒）'],['browser_enabled','启用 Solari 云浏览器（失败自动降级 Cloudflare）'],['allow_anonymous_sandbox','允许匿名模式使用沙盒与 OSS 文件上传']]){
        const l=el('label'),i=el('input');i.type='checkbox';i.checked=!!ss[k];slrToggles[k]=i;l.append(i,document.createTextNode(lbl));slrSec.append(l);
    }
    const numRow=el('div',undefined,'row');const slrNums={};
    for(const [k,lbl,min,max,def]of[['sandbox_cpu','沙盒 CPU 核数',1,2,1],['browser_concurrency_per_key','单 Key 浏览器并发',1,5,3],['browser_migrate_minutes','会话自动迁移分钟数',15,55,52],['cookie_max_kb','Cookie 记忆上限(KB)',16,512,128]]){
        const wrap=el('label',lbl+' ');const i=el('input');i.type='number';i.min=String(min);i.max=String(max);i.value=String(ss[k]??def);i.style.width='72px';slrNums[k]=i;wrap.append(i);numRow.append(wrap);
    }
    slrSec.append(numRow,button('保存 Solari 配置',async()=>{
        await api('admin',{action:'solari_settings',solari_settings:{
            sandbox_enabled:slrToggles.sandbox_enabled.checked,
            browser_enabled:slrToggles.browser_enabled.checked,
            allow_anonymous_sandbox:slrToggles.allow_anonymous_sandbox.checked,
            sandbox_cpu:Number(slrNums.sandbox_cpu.value||1),
            browser_concurrency_per_key:Number(slrNums.browser_concurrency_per_key.value||3),
            browser_migrate_minutes:Number(slrNums.browser_migrate_minutes.value||52),
            cookie_max_kb:Number(slrNums.cookie_max_kb.value||128),
        }});
        notice.textContent='Solari 配置已保存。';
        await showAdmin();
    }));
    const slrKeys=Array.isArray(j.solari.keys)?j.solari.keys:[];
    const isUsable=k=>Boolean(Number(k.enabled))&&k.state==='ready'&&!k.redis_cooldown&&!k.cooldown_until;
    slrSec.append(el('small',`Solari Key 池：共 ${slrKeys.length} 个（可用 ${slrKeys.filter(isUsable).length} 个 · 下月自动恢复冷却 Key）`));
    for(const sk of slrKeys){
        const c=el('div',undefined,'card');
        const stateText=isUsable(sk)?'可用':(sk.cooldown_until?'已冷却至 '+sk.cooldown_until+' UTC':(Number(sk.enabled)?sk.state:'已停用'));
        const lockText=`沙盒：${sk.sandbox_busy?'运行中 (1/1)':'空闲 (0/1)'} · 浏览器：${sk.browser_slots_used??0}/${sk.browser_slots_max??3}`;
        c.append(el('p',`${sk.label} · ${sk.masked} · ${stateText}`),el('small',`${lockText}${sk.last_error?' · 最近失败：'+sk.last_error:''}`));
        const row=el('div',undefined,'row');
        row.append(button('编辑',()=>credentialForm(sk)),button('测试',async()=>{const r=await api('admin',{action:'test',id:sk.id});notice.textContent=r.test.success?('Solari 测试成功（'+r.test.latency_ms+'ms）· 套餐 '+(r.test.plan||'free')+' · 并发沙盒 '+(r.test.limits?.concurrentSandboxes??1)+' / 浏览器 '+(r.test.limits?.concurrentBrowsers??3)):('测试失败：'+(r.test.error||('HTTP '+r.test.http_status)));}));
        if(sk.cooldown_until||sk.state==='cooldown'||sk.redis_cooldown){
            row.append(button('重置冷却',async()=>{await api('admin',{action:'solari_reset_cooldown',id:sk.id});notice.textContent='已手动解除该 Key 冷却';await showAdmin();}));
        }
        row.append(button('删除',async()=>{if(confirm('确定删除该 Solari Key？')){await api('admin',{action:'solari_delete',id:sk.id});await showAdmin();}}));
        c.append(row);slrSec.append(c);
    }
    const fails=Array.isArray(j.solari.recent_failures)?j.solari.recent_failures:[];
    if(fails.length){
        slrSec.append(el('h3','最近 Solari Key 失败记录（已自动切下个 Key 并冷却至下月）'));
        for(const f of fails.slice(0,15)){
            slrSec.append(el('small',`[${f.ts||''}] ${f.service||''} · ${f.label||''} (${f.masked||''}) · HTTP ${f.http_code||0} ${f.error_code||''} · ${f.message||''}${f.cooldown_until?' → 冷却至 '+f.cooldown_until+' UTC':''}`));
        }
    }
    main.append(slrSec);
}
for(const cred of j.credentials){if(cred.provider==='solari')continue;const c=el('div',undefined,'card');c.append(el('p',`${cred.provider} · ${cred.label} · ${cred.masked} · ${cred.enabled?'启用':'停用'} · ${cred.state}`),el('small',`${cred.account_id||cred.quota_group} ${cred.cooldown_until?'冷却至 '+cred.cooldown_until:''} ${cred.last_error||''}`));c.append(button('编辑',()=>credentialForm(cred)),button('测试',async()=>{const r=await api('admin',{action:'test',id:cred.id});notice.textContent=r.test.success?'测试成功':'未取得可用结果，HTTP '+r.test.http_status;}));keys.append(c);}main.append(keys);
const binding=el('section');binding.append(el('h2','用户浏览器绑定'));for(const b of j.bindings){const r=el('p',`${b.username} (#${b.user_id}) → 凭据 #${b.credential_id}${b.active_run?' · 有活动任务':''} `);r.append(button('解除绑定',async()=>{if(confirm('解除绑定后下次使用重新分配；当日用户额度不会重置。')){await api('admin',{action:'reassign',user_id:b.user_id});await showAdmin();}}));binding.append(r);}main.append(binding);
const memories=el('section');memories.append(el('h2','用户记忆'));const lookup=el('div',undefined,'row'),userId=el('input');userId.type='number';userId.min='1';userId.placeholder='输入用户 ID';userId.setAttribute('aria-label','用户 ID');lookup.append(userId,button('查找用户记忆',()=>{if(!/^[1-9][0-9]*$/.test(userId.value))throw Error('请输入有效用户 ID');location.hash='internal-tools/memory/'+userId.value;}));memories.append(lookup);for(const u of j.memory_users){const r=el('p',`${u.username} (#${u.user_id}) · 版本 ${u.version} `);r.append(button('查看 / 编辑',()=>{location.hash='internal-tools/memory/'+u.user_id;}));memories.append(r);}main.append(memories);
function credentialForm(old){const c=el('div',undefined,'card'),provider=el('select');for(const p of ['solari','exa','anysearch','keenable','cloudflare']){const o=el('option',p);o.value=p;provider.append(o);}provider.value=old?.provider||'solari';provider.disabled=!!old;c.append(provider);const inputs={};for(const [key,label]of[['label','显示名称'],['account_id','Cloudflare Account ID（仅 CF）'],['quota_group','额度组（同账户多个 Key 填相同值）'],['priority','排序（越小越先）'],['secret','Key / Token（空白保留）']]){const i=el('input');i.type=key==='secret'?'password':key==='priority'?'number':'text';i.autocomplete='off';i.value=key==='secret'?'':old?.[key]??(key==='priority'?100:'');inputs[key]=i;c.append(el('label',label),i);}const en=el('input');en.type='checkbox';en.checked=old?!!Number(old.enabled):true;const l=el('label');l.append(en,document.createTextNode('启用'));c.append(l,button('保存',async()=>{const credential={provider:provider.value,enabled:en.checked,...(old?{id:old.id}:{})};for(const[k,i]of Object.entries(inputs))credential[k]=i.value;if(!credential.quota_group)delete credential.quota_group;await api('admin',{action:'credential',credential});await showAdmin();}),button('取消',()=>c.remove()));keys.prepend(c);}}
let initialized=false,loading=null;
async function initialize(){if(initialized)return;if(loading)return loading;loading=api('status').then(j=>{status=j;csrf=j.csrf;if(adminMode&&!j.is_admin)throw Error('需要管理员权限');initialized=true;}).finally(()=>{loading=null;});return loading;}
async function route(){await initialize();if(adminMode){const parts=location.hash.slice(1).split('/');if(parts[0]==='internal-tools'&&parts[1]==='memory'&&/^\d+$/.test(parts[2]||''))await showMemory(Number(parts[2]));else await showAdmin();}else{const m=location.hash.match(/^#browser\/([a-f0-9]{32})$/);if(!m)throw Error('任务链接无效');await showBrowser(m[1]);}}
window.WawaToolsAdmin={open(){route().catch(error);}};
window.addEventListener('hashchange',()=>{if(!adminMode||location.hash.startsWith('#internal-tools'))route().catch(error);});
if(!adminMode)route().catch(error);
})();
