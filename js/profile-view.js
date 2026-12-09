/* MXH-20261209 — Trang ca nhan dang MXH cho trang-cua-toi.html
   (lenh Owner 01:29 09/12/2026: trang ca nhan hien giong form sua ho so).
   - Tab: "Trang cá nhân" (xem) / "Sửa hồ sơ" (form cu) / "Tin đăng của tôi".
     KHONG doi/mang khoi HTML cu: chi an/hien cac khoi san co bang class
     .mxh-tab-hidden (display:none !important) — code inline cu set
     style.display='block' khi dang nhap nen class phai co !important.
   - Tieu de ho so doc tu fetchMyProfile (ten, linh vuc, noi lam, kinh
     nghiem) + session; avatar = anh dau album neu co, khong thi chu cai
     dau ten. KHONG hien SDT/email — ten hien thi khong bao gio lay tu
     email (luat v297).
   - "Da thich" / "Da luu": doc localStorage (v2s_likes_v1, v2s_stars_v1)
     cua chinh trinh duyet nay, doi chieu tieu de qua window.V20_DATA.
     Chi hien muc con giai duoc tieu de; muc khong giai duoc thi dem so
     luong chu khong hien dong rac. Khong co backend "theo doi" — khong
     tu tao danh sach theo doi gia.
   - Xu: doc qua Ver2Reward neu co (defensive, nhieu ten ham), loi thi
     hien "—", khong bao so gia. */
(function () {
  'use strict';

  var TAB_GROUPS = {
    'ca-nhan': ['mxhProfileView'],
    'ho-so': ['myProfileForm', 'bot-tom-tat', 'mxhTopRules'],
    'tin-dang': ['myListingsSection', 'myJobPostsSection']
  };
  var ALL_GROUPS = ['mxhProfileView', 'myProfileForm', 'bot-tom-tat', 'mxhTopRules', 'myListingsSection', 'myJobPostsSection'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return (typeof document !== 'undefined') ? document.getElementById(id) : null; }

  function setTab(name) {
    if (!TAB_GROUPS[name]) name = 'ca-nhan';
    ALL_GROUPS.forEach(function (id) {
      var el = $(id);
      if (!el || !el.classList) return;
      if (TAB_GROUPS[name].indexOf(id) !== -1) el.classList.remove('mxh-tab-hidden');
      else el.classList.add('mxh-tab-hidden');
    });
    var btns = (typeof document !== 'undefined') ? document.querySelectorAll('[data-mxh-tab]') : [];
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-mxh-tab') === name;
      if (btns[i].classList) btns[i].classList.toggle('sel', on);
      btns[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) window.sessionStorage.setItem('v2s_mxh_tab', name);
    } catch (e) { /* bo qua */ }
    return name;
  }

  function tabFromHash() {
    var h = '';
    try { h = String((typeof location !== 'undefined' && location.hash) || ''); } catch (e) { h = ''; }
    if (h === '#myListingsSection' || h === '#myJobPostsSection' || h === '#mxh-tab-tin-dang') return 'tin-dang';
    if (h === '#bot-tom-tat' || h === '#mxh-tab-ho-so' || h === '#myProfileForm') return 'ho-so';
    if (h === '#mxh-tab-ca-nhan') return 'ca-nhan';
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        var saved = window.sessionStorage.getItem('v2s_mxh_tab');
        if (TAB_GROUPS[saved]) return saved;
      }
    } catch (e) { /* bo qua */ }
    return 'ca-nhan';
  }

  function storeRead(key) {
    try {
      if (typeof localStorage === 'undefined') return {};
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  // Khoa like: [uid:]type:id — lay 2 doan cuoi lam type:id.
  // Khoa sao: [uid:]place:type:id — lay 2 doan cuoi lam type:id.
  function parseStoredKeys(key) {
    var map = storeRead(key);
    var out = [], seen = {};
    Object.keys(map).forEach(function (k) {
      var parts = String(k).split(':');
      if (parts.length < 2) return;
      var type = parts[parts.length - 2], id = parts[parts.length - 1];
      if (!type || !id) return;
      var ck = type + ':' + id;
      if (seen[ck]) return;
      seen[ck] = true;
      out.push({ type: type, id: id });
    });
    return out;
  }

  function articleFileOf(page) {
    var p = String(page || '');
    var parts = p.split('/');
    return parts[parts.length - 1] || p;
  }

  // Giai 1 muc da thich/luu thanh {title, url}; khong giai duoc -> null
  // (chi dem so, khong hien dong rac).
  function resolveItem(type, id, D) {
    if (!D) return null;
    if (type === 'article') {
      var a = (D.articles || []).filter(function (x) { return x && articleFileOf(x.page) === id; })[0];
      if (a) return { title: a.title, url: 'bai-viet/' + articleFileOf(a.page) };
      return null;
    }
    if (type === 'model_profile' || type === 'model') {
      var m = (D.models || []).filter(function (x) { return x && String(x.id) === String(id); })[0];
      if (m) return { title: m.name || m.id, url: 'ho-so.html?id=' + m.id };
      return null;
    }
    if (type === 'shop_profile' || type === 'shop') {
      var s = (D.shops || []).filter(function (x) { return x && String(x.id) === String(id); })[0];
      if (s) return { title: s.name || s.id, url: 'chi-tiet-shop.html?id=' + s.id };
      return null;
    }
    if (type === 'lot') {
      var l = (D.lots || []).filter(function (x) { return x && String(x.id) === String(id); })[0];
      if (l) return { title: l.title || l.id, url: 'danh-sach-lo.html' };
      return null;
    }
    if (type === 'factory') {
      var f = (D.factories || []).filter(function (x) { return x && String(x.id) === String(id); })[0];
      if (f) return { title: f.name || f.id, url: 'danh-sach-xuong.html' };
      return null;
    }
    if (type === 'kiot') {
      var k = (D.kiots || []).filter(function (x) { return x && String(x.id) === String(id); })[0];
      if (k) return { title: k.title || k.id, url: 'thanh-ly-kiot.html' };
      return null;
    }
    return null;
  }

  function renderStoredList(listEl, countEl, storeKey, emptyText) {
    var D = (typeof window !== 'undefined' && window.V20_DATA) ? window.V20_DATA : null;
    var items = parseStoredKeys(storeKey);
    if (countEl) countEl.textContent = String(items.length);
    if (!listEl) return;
    if (!items.length) { listEl.innerHTML = '<p class="mxh-empty">' + esc(emptyText) + '</p>'; return; }
    if (!D) { listEl.innerHTML = '<p class="mxh-empty">Đang tải dữ liệu…</p>'; return; }
    var rows = [];
    items.slice(0, 10).forEach(function (it) {
      var r = resolveItem(it.type, it.id, D);
      if (r) rows.push('<li><a href="' + esc(r.url) + '">' + esc(r.title) + '</a></li>');
    });
    var unresolved = items.length - rows.length;
    if (!rows.length) {
      listEl.innerHTML = '<p class="mxh-empty">Bạn đã thích ' + items.length + ' mục (đang chờ dữ liệu để hiện tên).</p>';
      return;
    }
    listEl.innerHTML = '<ul class="mxh-list">' + rows.join('') + '</ul>'
      + (items.length > 10 ? '<p class="mxh-more">Và ' + (items.length - 10) + ' mục khác trên thiết bị này.</p>' : '')
      + (unresolved > 0 ? '<p class="mxh-more">' + unresolved + ' mục chưa tải được tên.</p>' : '');
  }

  function initialsOf(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    var a = parts[0].charAt(0), b = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (a + b).toUpperCase();
  }

  function fillHeader(user, profile) {
    var nameEl = $('mxhName'), roleEl = $('mxhRole'), bioEl = $('mxhBio'),
      avatarEl = $('mxhAvatar'), statusEl = $('mxhProfileStatus');
    if (!nameEl) return;
    if (!user) {
      nameEl.textContent = 'Chưa đăng nhập';
      if (roleEl) roleEl.textContent = 'Đăng nhập để xem trang cá nhân của bạn.';
      if (bioEl) bioEl.textContent = '';
      if (avatarEl) avatarEl.textContent = '?';
      if (statusEl) statusEl.textContent = '—';
      return;
    }
    var md = user.user_metadata || {};
    var name = (profile && profile.full_name) || md.display_name || md.full_name || md.name || 'Thành viên';
    nameEl.textContent = String(name).trim() || 'Thành viên';
    if (avatarEl) {
      var photo = (profile && Array.isArray(profile.album_images) && profile.album_images[0]) || null;
      if (photo) avatarEl.innerHTML = '<img src="' + esc(photo) + '" alt="">';
      else avatarEl.textContent = initialsOf(name);
    }
    var bits = [];
    if (profile) {
      if (profile.desired_field) bits.push(profile.desired_field);
      if (profile.work_location) bits.push(profile.work_location);
    }
    if (roleEl) roleEl.textContent = bits.length ? bits.join(' · ') : 'Thành viên vieclamlivestream.online';
    if (bioEl) {
      var exp = (profile && profile.experience) ? String(profile.experience).trim() : '';
      bioEl.textContent = exp ? (exp.length > 140 ? exp.slice(0, 140) + '…' : exp) : '';
    }
    if (statusEl) {
      var st = (profile && profile.moderation_status) || '';
      statusEl.textContent = st === 'approved' ? 'Đã duyệt' : (st === 'pending' ? 'Chờ duyệt' : (st || 'Chưa có hồ sơ'));
    }
  }

  function fillPoints() {
    var el = $('mxhPoints');
    if (!el) return;
    try {
      var R = (typeof window !== 'undefined') ? window.Ver2Reward : null;
      if (!R) return;
      var p = null;
      if (typeof R.getMyPointsBalance === 'function') p = R.getMyPointsBalance();
      else if (typeof R.getMyPoints === 'function') p = R.getMyPoints();
      else if (typeof R.getBalance === 'function') p = R.getBalance();
      if (p && typeof p.then === 'function') {
        p.then(function (v) {
          var n = (v && typeof v === 'object') ? (v.balance != null ? v.balance : v.points) : v;
          if (n != null && isFinite(Number(n))) el.textContent = String(Number(n));
        }).catch(function () { /* giu "—" */ });
      } else if (p != null && isFinite(Number(p))) el.textContent = String(Number(p));
    } catch (e) { /* giu "—" */ }
  }

  function renderLists() {
    renderStoredList($('mxhLikedList'), $('mxhLikedCount'), 'v2s_likes_v1', 'Bạn chưa thích mục nào trên thiết bị này. Bấm nút Thích ở bài viết hoặc thẻ hồ sơ để lưu lại đây.');
    renderStoredList($('mxhSavedList'), $('mxhSavedCount'), 'v2s_stars_v1', 'Bạn chưa lưu (gắn sao) mục nào trên thiết bị này.');
  }

  async function loadSession() {
    try {
      var A = (typeof window !== 'undefined') ? window.V2SAuthUI : null;
      if (A && typeof A.getSessionRobust === 'function') {
        var s = await A.getSessionRobust(3000);
        return (s && s.user) ? s.user : null;
      }
      if (A && typeof A.getSession === 'function') {
        var s2 = await A.getSession();
        return (s2 && s2.user) ? s2.user : null;
      }
    } catch (e) { /* roi xuong */ }
    try {
      var M = (typeof window !== 'undefined') ? window.McLivestreamAPI : null;
      if (M && typeof M.getSession === 'function') {
        var s3 = await M.getSession();
        return (s3 && s3.user) ? s3.user : null;
      }
    } catch (e2) { /* bo qua */ }
    return null;
  }

  async function initProfileView() {
    if (typeof document === 'undefined') return;
    if (!$('mxhProfileView')) return;
    setTab(tabFromHash());
    var btns = document.querySelectorAll('[data-mxh-tab]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (ev) {
        var t = ev.currentTarget ? ev.currentTarget.getAttribute('data-mxh-tab') : null;
        if (t) setTab(t);
      });
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('hashchange', function () { setTab(tabFromHash()); });
    }
    renderLists();
    fillPoints();
    // data.js nap defer — render lai khi trang tai xong.
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('load', function () { renderLists(); });
    }
    var user = await loadSession();
    var profile = null;
    if (user) {
      try {
        var M = (typeof window !== 'undefined') ? window.McLivestreamAPI : null;
        if (M && typeof M.fetchMyProfile === 'function') profile = await M.fetchMyProfile();
      } catch (e) { profile = null; }
    }
    fillHeader(user, profile);
    renderLists();
  }

  var API = { setTab: setTab, tabFromHash: tabFromHash, parseStoredKeys: parseStoredKeys, resolveItem: resolveItem, initialsOf: initialsOf, initProfileView: initProfileView };
  if (typeof window !== 'undefined') window.V2SProfileView = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initProfileView(); });
    else initProfileView();
  }
})();
