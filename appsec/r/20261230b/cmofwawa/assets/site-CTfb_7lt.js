var r=Object.defineProperty,e=Object.defineProperties,i=Object.getOwnPropertyDescriptors,s=Object.getOwnPropertySymbols,t=Object.prototype.hasOwnProperty,o=Object.prototype.propertyIsEnumerable,n=(e,i,s)=>i in e?r(e,i,{enumerable:!0,configurable:!0,writable:!0,value:s}):e[i]=s;
import{d as p,a,y as l,f as m,z as c,h as u,e as d,k as j,p as v,u as b,l as f,i as g,m as x,M as y,N as k,e0 as _,e1 as w,e2 as h,e3 as O,e4 as S,e5 as P,e6 as z,e7 as C}from"./index-Cp5DRi9i.js";
import G from"./ConfigPage-BdlUiKBp.js";
import{E as I}from"./index-Df8XdvCN.js";
import{_ as A}from"./vendor-plugin-vue_export-helper-BCo6x5W8.js";
import"./message-box-BLjczYKo.js";
import"./index-BR2Rph-a.js";
import"./index-BOJXbIsD.js";
import"./event-BwRzfsZt.js";
import"./index-CS9BFNdA.js";
import"./index-DZFKysSP.js";
import"./index-DzwQ-HuI.js";
import"./use-form-common-props-Bd8CZNR6.js";
import"./aria-Dle50h-X.js";
import"./error-D_Dr4eZ1.js";
import"./index-iV-otnH3.js";
import"./vnode-Bxz7FjB0.js";
import"./scroll-BE-KjuuA.js";
import"./focus-trap-C53NpEXB.js";
import"./validator--8xtZPV2.js";
import"./index-Ft6gXkHx.js";
import"./gzh-7dilsYUk.js";
import"./ConfigFieldGroup-XECnP4h8.js";
import"./color-picker-panel-CkzvMUds.js";
import"./index-CbVClGxa.js";
import"./index-CC_UJ7bQ.js";
import"./index-BHoRf6GF.js";
import"./index-BkxbDY0E.js";
import"./debounce-BCGr9vnu.js";
import"./toNumber-DyLhlZJA.js";
import"./index-Ch_OIYCl.js";
import"./index-DOVisBe-.js";
import"./index-Df6HLhwR.js";

const Y = p((q = ((r, e) => {
  for (var i in e || (e = {})) t.call(e, i) && n(r, i, e[i]);
  if (s) for (var i of s(e)) o.call(e, i) && n(r, i, e[i]);
  return r;
})({}, { name: "GzhSettingsSite" }), e(q, i({
  __name: "site",
  setup(props) {
    const loading = a(!1);
    const isEditing = a(!1);
    const editTab = a("nav");

    const defaultNav = () => [
      { label: "首页", url: "https://appsec.wawacm.com/" },
      { label: "公告", url: "https://appsec.wawacm.com/notices" },
      { label: "授权查询", url: "https://appsec.wawacm.com/query" },
      { label: "用户中心", url: "https://appsec.wawacm.com/user" },
      { label: "管理后台", url: "https://appsec.wawacm.com/admin/" }
    ];

    const defaultFriends = () => [
      { label: "官方网站", url: "https://www.yava.pw/", note: "" },
      { label: "交流群 325100701", url: "https://qm.qq.com/q/VPUrS5VYs2", note: "一键加群" }
    ];

    function ensureNav(form) {
      if (!Array.isArray(form.footer_nav_links) || form.footer_nav_links.length === 0) {
        form.footer_nav_links = defaultNav();
      }
      return form.footer_nav_links;
    }

    function ensureFriends(form) {
      if (!Array.isArray(form.footer_links) || form.footer_links.length === 0) {
        form.footer_links = defaultFriends();
      }
      return form.footer_links;
    }

    function getNav(form) {
      const list = form.footer_nav_links;
      if (Array.isArray(list) && list.length > 0) {
        return list;
      }
      return defaultNav();
    }

    function getFriends(form) {
      const list = form.footer_links;
      if (Array.isArray(list) && list.length > 0) {
        return list;
      }
      return defaultFriends();
    }

    function getSiteName(form) {
      const val = String(form.site_name ?? "").trim();
      return val !== "" ? val : "娃娃团队APP管理系统";
    }

    function getFooterText(form) {
      const val = String(form.footer_text ?? "").trim();
      return val !== "" ? val : "本平台仅提供软件定制与构建服务，请确保你拥有所定制软件的合法使用权限。";
    }

    function getCopyright(form) {
      const val = String(form.copyright ?? "").trim();
      return val !== "" ? val : "娃娃团队APP管理系统 © 2026";
    }

    function getCopyrightLink(form) {
      return String(form.copyright_link ?? "").trim() || "https://www.yava.pw/";
    }

    function getHours(form) {
      return String(form.contact_hours ?? "").trim() || "每天 10:00 - 22:00";
    }

    function addNavItem(form) {
      ensureNav(form).push({ label: "新导航", url: "https://" });
    }

    function removeNavItem(form, idx) {
      ensureNav(form).splice(idx, 1);
    }

    function addFriendItem(form) {
      ensureFriends(form).push({ label: "新链接", url: "https://", note: "" });
    }

    function removeFriendItem(form, idx) {
      ensureFriends(form).splice(idx, 1);
    }

    function resetAll(form) {
      form.footer_nav_links = defaultNav();
      form.footer_links = defaultFriends();
      form.footer_text = "本平台仅提供软件定制与构建服务，请确保你拥有所定制软件的合法使用权限。";
      form.contact_hours = "每天 10:00 - 22:00";
      form.copyright = "娃娃团队APP管理系统 © 2026";
      form.copyright_link = "https://www.yava.pw/";
    }

    function promoLink(form) {
      return String(form.promo_link ?? "").trim() || P;
    }
    function promoText(form) {
      return String(form.promo_text ?? "").trim() || z;
    }
    function promoSub(form) {
      return String(form.promo_sub ?? "").trim() || C;
    }

    function openPreview() {
      window.open("/?preview=1", "_blank", "noopener");
    }

    return (props, ctx) => (
      m(),
      l(G, {
        kind: "site",
        title: "前台站点内容",
        hint: "这里改的就是前台官网首页与用户端显示的文案，保存后前台刷新即可看到，不需要重新构建前端。",
        "saved-tip": "已保存，刷新前台即可看到新内容"
      }, {
        extra: c(({ form: form }) => [
          u("div", { class: "art-card-sm site-preview" }, [
            u("div", { class: "site-preview-head" }, [
              u("div", null, [
                u("div", { class: "site-preview-title" }, "前台页脚预览与自定义编辑"),
                u("div", { class: "site-preview-desc" }, "实时展示官网页脚效果。可点击右侧按钮直接在预览中改链接、改名字、增删项目，也可在左侧表单中修改。")
              ]),
              u("div", { class: "site-preview-actions" }, [
                v(b(I), {
                  type: isEditing.value ? "warning" : "primary",
                  size: "small",
                  onClick: () => {
                    isEditing.value = !isEditing.value;
                    if (isEditing.value) {
                      ensureNav(form);
                      ensureFriends(form);
                    }
                  }
                }, {
                  default: c(() => [f(isEditing.value ? "收起编辑面板" : "🛠 自定义编辑页脚 (改链接/名字/增删)")])
                }),
                v(b(I), {
                  disabled: b(loading),
                  size: "small",
                  onClick: openPreview
                }, {
                  default: c(() => [f("前台预览")])
                })
              ])
            ]),

            // 快捷编辑面板
            isEditing.value ? u("div", { class: "pv-edit-panel" }, [
              u("div", { class: "pv-tab-bar" }, [
                u("button", {
                  type: "button",
                  class: ["pv-tab-btn", editTab.value === "nav" ? "active" : ""].join(" "),
                  onClick: () => { editTab.value = "nav"; }
                }, "导航链接 (" + getNav(form).length + ")"),
                u("button", {
                  type: "button",
                  class: ["pv-tab-btn", editTab.value === "friend" ? "active" : ""].join(" "),
                  onClick: () => { editTab.value = "friend"; }
                }, "友情链接 (" + getFriends(form).length + ")"),
                u("button", {
                  type: "button",
                  class: ["pv-tab-btn", editTab.value === "text" ? "active" : ""].join(" "),
                  onClick: () => { editTab.value = "text"; }
                }, "文案与版权"),
                u("button", {
                  type: "button",
                  class: "pv-tab-btn pv-tab-reset",
                  onClick: () => resetAll(form)
                }, "↺ 填入预设文案")
              ]),

              editTab.value === "nav" ? u("div", { class: "pv-tab-content" }, [
                u("div", { class: "pv-panel-header" }, [
                  u("span", { class: "pv-panel-desc" }, "自定义导航链接：修改显示文字、链接地址，或点击增加新链接。实时反映到下方预览和保存表单中。"),
                  v(b(I), {
                    type: "primary",
                    size: "small",
                    onClick: () => addNavItem(form)
                  }, {
                    default: c(() => [f("+ 增加导航项")])
                  })
                ]),
                u("div", { class: "pv-row-list" }, [
                  (m(!0), d(y, null, k(ensureNav(form), (item, idx) => (
                    m(), d("div", { key: idx, class: "pv-row-item" }, [
                      u("span", { class: "pv-row-index" }, x(idx + 1)),
                      u("input", {
                        class: "pv-input pv-input-label",
                        placeholder: "显示文字（如：首页）",
                        value: item.label,
                        onInput: e => { item.label = e.target.value; }
                      }),
                      u("input", {
                        class: "pv-input pv-input-url",
                        placeholder: "链接地址（如：https://appsec.wawacm.com/）",
                        value: item.url,
                        onInput: e => { item.url = e.target.value; }
                      }),
                      v(b(I), {
                        type: "danger",
                        size: "small",
                        text: true,
                        onClick: () => removeNavItem(form, idx)
                      }, {
                        default: c(() => [f("删除")])
                      })
                    ])
                  )), 128))
                ])
              ]) : j("", !0),

              editTab.value === "friend" ? u("div", { class: "pv-tab-content" }, [
                u("div", { class: "pv-panel-header" }, [
                  u("span", { class: "pv-panel-desc" }, "自定义友情链接：修改名称、目标网址、角标备注（如一键加群），支持增删改。"),
                  v(b(I), {
                    type: "primary",
                    size: "small",
                    onClick: () => addFriendItem(form)
                  }, {
                    default: c(() => [f("+ 增加友情链接")])
                  })
                ]),
                u("div", { class: "pv-row-list" }, [
                  (m(!0), d(y, null, k(ensureFriends(form), (item, idx) => (
                    m(), d("div", { key: idx, class: "pv-row-item" }, [
                      u("span", { class: "pv-row-index" }, x(idx + 1)),
                      u("input", {
                        class: "pv-input pv-input-label",
                        placeholder: "显示文字（如：官方网站）",
                        value: item.label,
                        onInput: e => { item.label = e.target.value; }
                      }),
                      u("input", {
                        class: "pv-input pv-input-url",
                        placeholder: "链接地址（如：https://www.yava.pw/）",
                        value: item.url,
                        onInput: e => { item.url = e.target.value; }
                      }),
                      u("input", {
                        class: "pv-input pv-input-note",
                        placeholder: "备注（如：一键加群）",
                        value: item.note,
                        onInput: e => { item.note = e.target.value; }
                      }),
                      v(b(I), {
                        type: "danger",
                        size: "small",
                        text: true,
                        onClick: () => removeFriendItem(form, idx)
                      }, {
                        default: c(() => [f("删除")])
                      })
                    ])
                  )), 128))
                ])
              ]) : j("", !0),

              editTab.value === "text" ? u("div", { class: "pv-tab-content pv-text-grid" }, [
                u("div", { class: "pv-form-item span-2" }, [
                  u("label", null, "页脚说明文案："),
                  u("textarea", {
                    class: "pv-input pv-textarea",
                    rows: 2,
                    value: form.footer_text,
                    placeholder: "本平台仅提供软件定制与构建服务，请确保你拥有所定制软件的合法使用权限。",
                    onInput: e => { form.footer_text = e.target.value; }
                  })
                ]),
                u("div", { class: "pv-form-item" }, [
                  u("label", null, "服务时间："),
                  u("input", {
                    class: "pv-input",
                    value: form.contact_hours,
                    placeholder: "每天 10:00 - 22:00",
                    onInput: e => { form.contact_hours = e.target.value; }
                  })
                ]),
                u("div", { class: "pv-form-item" }, [
                  u("label", null, "版权行文案："),
                  u("input", {
                    class: "pv-input",
                    value: form.copyright,
                    placeholder: "娃娃团队APP管理系统 © 2026",
                    onInput: e => { form.copyright = e.target.value; }
                  })
                ]),
                u("div", { class: "pv-form-item span-2" }, [
                  u("label", null, "版权跳转链接："),
                  u("input", {
                    class: "pv-input",
                    value: form.copyright_link,
                    placeholder: "https://www.yava.pw/",
                    onInput: e => { form.copyright_link = e.target.value; }
                  })
                ])
              ]) : j("", !0)
            ]) : j("", !0),

            // 真实页脚所见即所得模拟渲染
            u("div", { class: "pv-mock-wrap" }, [
              u("div", { class: "pv-mock-badge" }, "官网页脚完整渲染效果（所见即所得）"),
              u("div", { class: "pv-foot-card" }, [
                u("div", { class: "pv-foot-columns" }, [
                  // Col 1: 品牌与说明
                  u("div", { class: "pv-foot-col pv-brand-col" }, [
                    u("div", { class: "pv-brand-title" }, [
                      u("span", { class: "pv-brand-badge" }, x(getSiteName(form).charAt(0))),
                      u("b", null, x(getSiteName(form)))
                    ]),
                    u("p", { class: "pv-foot-text" }, x(getFooterText(form)))
                  ]),

                  // Col 2: 导航
                  u("div", { class: "pv-foot-col" }, [
                    u("div", { class: "pv-col-head" }, [
                      u("h4", null, "导航"),
                      u("span", { class: "pv-count-tag" }, x(getNav(form).length) + " 项")
                    ]),
                    u("div", { class: "pv-col-links" }, [
                      (m(!0), d(y, null, k(getNav(form), (item, idx) => (
                        m(), d("a", {
                          key: idx,
                          class: "pv-nav-link",
                          href: item.url,
                          target: "_blank",
                          title: item.url,
                          onClick: e => e.preventDefault()
                        }, [
                          u("span", { class: "pv-link-label" }, x(item.label || item.url)),
                          u("span", { class: "pv-link-url" }, x(item.url))
                        ])
                      )), 128))
                    ])
                  ]),

                  // Col 3: 友情链接
                  u("div", { class: "pv-foot-col" }, [
                    u("div", { class: "pv-col-head" }, [
                      u("h4", null, "友情链接"),
                      u("span", { class: "pv-count-tag" }, x(getFriends(form).length) + " 项")
                    ]),
                    u("div", { class: "pv-col-links" }, [
                      (m(!0), d(y, null, k(getFriends(form), (item, idx) => (
                        m(), d("a", {
                          key: idx,
                          class: "pv-friend-link",
                          href: item.url,
                          target: "_blank",
                          title: item.url,
                          onClick: e => e.preventDefault()
                        }, [
                          u("span", { class: "pv-link-label" }, x(item.label || item.url)),
                          item.note ? u("span", { class: "pv-note-pill" }, x(item.note)) : j("", !0),
                          u("span", { class: "pv-link-url" }, x(item.url))
                        ])
                      )), 128))
                    ])
                  ]),

                  // Col 4: 联系我们
                  u("div", { class: "pv-foot-col" }, [
                    u("div", { class: "pv-col-head" }, [
                      u("h4", null, "联系我们")
                    ]),
                    u("div", { class: "pv-col-contact" }, [
                      u("div", { class: "pv-contact-line" }, [
                        u("span", { class: "pv-contact-lbl" }, "服务时间："),
                        u("b", { class: "pv-contact-val" }, x(getHours(form)))
                      ]),
                      form.contact_wechat ? u("div", { class: "pv-contact-line" }, [
                        u("span", { class: "pv-contact-lbl" }, "微信："),
                        u("b", { class: "pv-contact-val" }, x(form.contact_wechat))
                      ]) : j("", !0),
                      form.contact_qq ? u("div", { class: "pv-contact-line" }, [
                        u("span", { class: "pv-contact-lbl" }, "QQ群："),
                        u("b", { class: "pv-contact-val" }, x(form.contact_qq))
                      ]) : j("", !0),
                      form.contact_telegram ? u("div", { class: "pv-contact-line" }, [
                        u("span", { class: "pv-contact-lbl" }, "Telegram："),
                        u("b", { class: "pv-contact-val" }, x(form.contact_telegram))
                      ]) : j("", !0),
                      form.contact_email ? u("div", { class: "pv-contact-line" }, [
                        u("span", { class: "pv-contact-lbl" }, "邮箱："),
                        u("b", { class: "pv-contact-val" }, x(form.contact_email))
                      ]) : j("", !0)
                    ])
                  ])
                ]),

                // 底部版权条
                u("div", { class: "pv-foot-bar" }, [
                  u("a", {
                    class: "pv-foot-copyright",
                    href: getCopyrightLink(form),
                    target: "_blank",
                    onClick: e => e.preventDefault(),
                    title: "跳转链接: " + getCopyrightLink(form)
                  }, [
                    u("span", null, x(getCopyright(form))),
                    u("span", { class: "pv-copy-target" }, "🔗 " + x(getCopyrightLink(form)))
                  ]),
                  form.icp ? u("span", { class: "pv-foot-icp" }, x(form.icp)) : j("", !0),
                  !1 !== form.promo_enabled && promoLink(form) ? u("div", { class: "pv-foot-promo" }, [
                    u("span", { class: "pv-promo-tag" }, "悬浮按钮: " + x(promoText(form))),
                    promoSub(form) ? u("span", { class: "pv-promo-sub-tag" }, x(promoSub(form))) : j("", !0)
                  ]) : j("", !0)
                ])
              ])
            ])
          ])
        ])
      })
    );
  }
}))));

var q;
const B = A(Y, [["__scopeId", "data-v-8e2b0b3a"]]);
export { B as default };
