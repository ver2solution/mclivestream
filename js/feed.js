/* MXH-20261209 — Dong tin tron tren trang chu (lenh Owner 01:29 09/12/2026).
   Tron bai viet + tin tuyen + ho so moi theo thoi gian, doc du lieu THAT:
   - Bai viet: window.V20_DATA.articles (co truong date 'YYYY-MM-DD').
   - Tin tuyen: McLivestreamAPI.fetchApprovedJobPosts() (view cong khai
     public_shop_job_posts, sap theo created_at); loi/mang cham thi bo
     qua tin tuyen, dong tin van hien bai + ho so (khong vo trang).
   - Ho so moi: V20_DATA.models / shops — KHONG co truong ngay dang, nen
     lay N muc CUOI mang (stage chen them vao cuoi mang theo luat insert
     theo dong) va ghi ro la "ho so moi them", khong gan ngay gia.
   Khong SDT/email trong dong tin; lien he van qua Contact Gate o trang
   chi tiet. Khong tu tao muc gia khi thieu du lieu. */
(function () {
  'use strict';

  var FEED_LIMIT = 12;
  var DATED_LIMIT = 8;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // 'YYYY-MM-DD' hoac 'DD/MM/YYYY' -> ms; khong parse duoc -> null.
  function parseDateMs(d) {
    if (!d) return null;
    var s = String(d).trim();
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) { var t = Date.parse(m[1] + '-' + m[2] + '-' + m[3]); return isFinite(t) ? t : null; }
    var m2 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m2) { var t2 = Date.parse(m2[3] + '-' + ('0' + m2[2]).slice(-2) + '-' + ('0' + m2[1]).slice(-2)); return isFinite(t2) ? t2 : null; }
    var t3 = Date.parse(s);
    return isFinite(t3) ? t3 : null;
  }

  function fmtDate(ms) {
    if (!ms) return '';
    try {
      var d = new Date(ms);
      return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
    } catch (e) { return ''; }
  }

  // Nhan chuoi 'bai-viet/x.html' hoac object bai {page} — tra ten file.
  function articleFile(a) {
    var p = (typeof a === 'string') ? a : String((a && a.page) || '');
    var parts = p.split('/');
    return parts[parts.length - 1] || p;
  }

  // Tron + sap: muc co ngay sap giam dan truoc; ho so (khong ngay) xep
  // sau, giu thu tu moi-nhat-truoc (cuoi mang truoc). Cat theo limit.
  function mixFeed(articles, jobs, models, shops, limit) {
    var dated = [];
    (articles || []).forEach(function (a) {
      if (!a || !a.title) return;
      var ms = parseDateMs(a.date);
      if (ms == null) return;
      dated.push({ kind: 'article', kindLabel: 'Bài viết', ms: ms, title: a.title, url: 'bai-viet/' + articleFile(a), meta: a.cat || '' });
    });
    (jobs || []).forEach(function (j) {
      if (!j) return;
      var ms = parseDateMs(j.created_at);
      if (ms == null) ms = 0;
      dated.push({ kind: 'job', kindLabel: 'Tin tuyển', ms: ms, title: (j.field || 'Tuyển mẫu live') + ' — ' + (j.shop_name || 'Shop'), url: 'danh-sach-mau.html#dang-tin', meta: [j.province || '', j.salary || ''].filter(Boolean).join(' · ') });
    });
    dated.sort(function (x, y) { return y.ms - x.ms; });
    var out = dated.slice(0, DATED_LIMIT);
    var profiles = [];
    (models || []).slice(-2).reverse().forEach(function (m) {
      if (m && m.id) profiles.push({ kind: 'model', kindLabel: 'Hồ sơ mẫu mới', ms: null, title: m.name || m.id, url: 'ho-so.html?id=' + m.id, meta: [m.province || '', m.desired_field || m.cat || ''].filter(Boolean).join(' · ') });
    });
    (shops || []).slice(-2).reverse().forEach(function (s) {
      if (s && s.id) profiles.push({ kind: 'shop', kindLabel: 'Shop mới tuyển', ms: null, title: s.name || s.id, url: 'chi-tiet-shop.html?id=' + s.id, meta: [s.province || '', s.product || ''].filter(Boolean).join(' · ') });
    });
    out = out.concat(profiles);
    return out.slice(0, limit || FEED_LIMIT);
  }

  function feedItemHTML(it) {
    var date = it.ms ? fmtDate(it.ms) : 'Mới thêm';
    return '<article class="mxh-feed-item mxh-feed-item--' + esc(it.kind) + '">'
      + '<span class="mxh-feed-kind">' + esc(it.kindLabel) + '</span>'
      + '<h3><a href="' + esc(it.url) + '">' + esc(it.title) + '</a></h3>'
      + (it.meta ? '<p class="mxh-feed-meta">' + esc(it.meta) + '</p>' : '')
      + '<p class="mxh-feed-date">' + esc(date) + '</p></article>';
  }

  function renderFeed(container, data) {
    var el = typeof container === 'string' ? document.getElementById(container) : container;
    if (!el) return false;
    var items = mixFeed(data.articles, data.jobs, data.models, data.shops, FEED_LIMIT);
    if (!items.length) { el.innerHTML = '<p class="chat-empty">Chưa có tin mới.</p>'; return true; }
    el.innerHTML = items.map(feedItemHTML).join('');
    return true;
  }

  function getData() {
    return (typeof window !== 'undefined' && window.V20_DATA) ? window.V20_DATA : null;
  }

  async function fetchJobs() {
    try {
      var A = (typeof window !== 'undefined') ? window.McLivestreamAPI : null;
      if (A && typeof A.fetchApprovedJobPosts === 'function') {
        var jobs = await A.fetchApprovedJobPosts();
        return Array.isArray(jobs) ? jobs : [];
      }
    } catch (e) { /* bo qua — dong tin van hien bai + ho so */ }
    return [];
  }

  function tryRender(el) {
    var D = getData();
    if (!D) return false;
    fetchJobs().then(function (jobs) {
      renderFeed(el, { articles: D.articles || [], jobs: jobs, models: D.models || [], shops: D.shops || [] });
    });
    return true;
  }

  function initFeed() {
    if (typeof document === 'undefined') return;
    var el = document.getElementById('homeFeedList');
    if (!el) return;
    if (tryRender(el)) return;
    // data.js nap defer nen co the chua co luc DOMContentLoaded — thu lai
    // khi trang tai xong + poll toi da ~5 giay, roi dung (khong treo).
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (tryRender(el) || tries >= 10) clearInterval(timer);
    }, 500);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('load', function () { tryRender(el); });
    }
  }

  var API = { mixFeed: mixFeed, renderFeed: renderFeed, parseDateMs: parseDateMs, articleFile: articleFile, initFeed: initFeed };
  if (typeof window !== 'undefined') window.V2SFeed = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initFeed);
    else initFeed();
  }
})();
