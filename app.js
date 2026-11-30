(function () {
  const C = window.MP_CONFIG;
  const $ = (sel) => document.querySelector(sel);
  const isPlaceholder = (v) => typeof v === "string" && /^\[.*\]$/.test(v.trim());
  const get = (path) => path.split(".").reduce((o, k) => (o ? o[k] : undefined), C);

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") node.className = v;
      else node.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children) if (c != null) node.append(c);
    return node;
  }
  function text(node, value) {
    node.textContent = value ?? "";
    node.classList.toggle("placeholder", isPlaceholder(value));
  }

  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  // ── 단순 텍스트 바인딩 ─────────────────────────
  document.querySelectorAll("[data-bind]").forEach((n) => text(n, get(n.dataset.bind)));

  // ── 스트리밍 링크 · 뮤직비디오 ──────────────────
  function linkButton(item, cls = "btn") {
    const ready = item.url && !isPlaceholder(item.url);
    const a = el("a", {
      class: cls,
      href: ready ? item.url : null,
      target: ready ? "_blank" : null,
      rel: ready ? "noopener" : null,
      "aria-disabled": ready ? null : "true"
    }, el("span", {}, item.label), el("span", {}, ready ? "↗" : "준비 중"));
    if (isPlaceholder(item.label)) a.firstChild.classList.add("placeholder");
    return a;
  }
  // 음악 사이트: 로고 타일만 한 줄로
  C.single.streaming.forEach((s) => {
    const ready = s.url && !isPlaceholder(s.url);
    const logo = s.icon
      ? el("img", { src: s.icon, alt: "", class: s.full ? "full" : s.wide ? "wide" : null })
      : el("span", { class: "mark" }, s.mark || s.label);
    const tile = el("a", {
      class: "stream-tile", style: `--tile:${s.color || "#333"}`,
      href: ready ? s.url : null, target: ready ? "_blank" : null, rel: ready ? "noopener" : null,
      "aria-label": ready ? `${s.label}에서 듣기` : `${s.label} (발매 후 열림)`,
      title: s.label, "aria-disabled": ready ? null : "true"
    }, logo);
    $("#stream-list").append(tile);
  });

  const mv = $("#mv");
  const vid = C.single.youtubeId;
  const anyStream = C.single.streaming.some((s) => s.url && !isPlaceholder(s.url));
  const soon = !vid && !anyStream;
  if (soon) {
    // 아직 공개 전: 로고·영상 자리는 비워 두고 안내 문구만
    $("#stream-list").hidden = true;
    mv.hidden = true;
    const cd = el("div", { class: "countdown", role: "timer", "aria-label": "발매까지 남은 시간" });
    $("#listen .wrap").append(el("div", { class: "listen-soon" },
      el("b", {}, "2026. 11. 20 RELEASE"), el("span", {}, "음원 사이트 및 유튜브에서 만나보세요"), cd));
    const target = new Date(C.single.releaseAt).getTime();
    const two = (n) => String(n).padStart(2, "0");
    const cell = (v) => el("div", { class: "cd-cell" }, el("span", { class: "cd-num" }, v));
    const colon = () => el("span", { class: "cd-colon" }, ":");
    const tick = () => {
      const left = target - Date.now();
      if (!(left > 0)) {
        cd.replaceChildren(el("div", { class: "cd-now" }, "지금 공개!"));
        return;
      }
      const h = Math.floor(left / 36e5), m = Math.floor(left / 6e4) % 60, sec = Math.floor(left / 1e3) % 60;
      cd.replaceChildren(
        el("div", { class: "cd-row" }, cell(two(h)), colon(), cell(two(m)), colon(), cell(two(sec))));
      setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    if (!Number.isNaN(target)) tick();
  }
  if (vid) {
    // 누르기 전에는 썸네일만 보여 주고, 눌렀을 때 재생 (게임 소리와 겹치지 않게)
    const id = encodeURIComponent(vid);
    const facade = el("button", {
      type: "button", class: "mv-link mv-facade", "aria-label": "마감펑크 뮤직비디오 재생",
      style: `background-image:url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)`
    }, el("div", { class: "play", "aria-hidden": "true" }));
    facade.addEventListener("click", () => {
      if (window.MP_PREVIEW) { window.open(`https://youtu.be/${id}`, "_blank", "noopener"); return; }
      mv.replaceChildren(el("iframe", {
        src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
        title: "마감펑크 뮤직비디오",
        allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
        allowfullscreen: true
      }));
    });
    mv.append(facade);
  } else {
    mv.append(el("div", { class: "mv-link" },
      el("div", { class: "play", "aria-hidden": "true" }),
      el("strong", {}, "마감펑크 뮤직비디오"),
      el("span", { class: "placeholder" }, "유튜브 공개 후 이 자리에 영상이 들어갑니다")
    ));
  }

  // 뮤직비디오 크레딧
  const mvCred = $("#mv-credits");
  (C.single.mvCredits || []).forEach((r, i) => {
    if (i) mvCred.append(document.createTextNode("  ·  "));
    mvCred.append(el("span", { class: "mvc" }, el("b", {}, r.role), " " + r.names));
  });
  mvCred.hidden = soon || !mvCred.childNodes.length;

  // 앨범 커버 옆 크레딧
  const cred = $("#credits");
  (C.single.credits || []).forEach((g) => {
    const box = el("div", { class: "cred-group" });
    if (g.title) box.append(el("p", { class: "cred-title" }, g.title));
    const dl = el("dl");
    g.rows.forEach(([role, names]) => dl.append(el("div", {}, el("dt", {}, role), el("dd", {}, names))));
    box.append(dl);
    cred.append(box);
  });

  // ── 밴드 소개 (신문 기사 배열) ──────────────────
  const news = $("#news");
  (C.band.article || []).forEach((blk) => {
    if (blk.type === "quotes") {
      const ul = el("ul", { class: "quotes" });
      blk.items.forEach((it) => ul.append(el("li", {}, el("q", {}, it.q), el("span", { class: "by" }, "– " + it.by))));
      news.append(ul);
    } else {
      const n = el("p", { class: blk.type === "ps" ? "ps" : null }); text(n, blk.text); news.append(n);
    }
  });
  C.band.members.forEach((m) => {
    const name = el("strong"); text(name, m.name);
    $("#members").append(el("li", {}, m.icon ? el("img", { class: "chr", src: m.icon, alt: "", width: 16, height: 24 }) : null, el("span", { class: "part" }, m.part), name, el("span", { class: "job" }, m.job || "")));
  });
  if ($("#socials")) C.band.socials.forEach((s) => $("#socials").append(linkButton(s, "btn alt")));

  // ── 밴드 사진 갤러리 ───────────────────────────
  const photos = (C.band.photos || []).filter((p) => p && p.src);
  const gallery = $("#gallery");
  const whoGallery = $("#who-gallery");
  if (!photos.length) {
    for (let i = 0; i < 4; i++) gallery.append(el("div", { class: "photo empty" }, el("span", {}, "사진 자리")));
  } else {
    photos.forEach((p, i) => {
      const b = el("button", { class: "photo", type: "button", "aria-label": `${p.alt || "밴드 사진"} 크게 보기` },
        el("img", { src: p.thumb || p.src, alt: p.alt || "", loading: "lazy", decoding: "async" }));
      b.addEventListener("click", () => openLightbox(i));
      (i < 2 || !whoGallery ? gallery : whoGallery).append(b); // 포스터 2장은 마감펑크 탭, 나머지 사진은 누구?? 탭
    });
  }
  // 누구?? 탭 사진: 필름 스트립 (검은 띠 + 둥근 사진 + 세로 BULGWASAI)
  if (whoGallery) {
    const btns = [...whoGallery.querySelectorAll(".photo")];
    const crops = btns.map((_, i) => Object.assign({ cx: 50, cy: 50, z: 1, w: 150 }, (C.band.crops || [])[i]));
    const heights = (C.band.stripHeights || [310, 310, 268]).slice();
    const strips = [];
    [3, 3, 3].reduce((from, n, si) => {
      // 세로 BULGWASAI는 첫 줄 왼쪽, 셋째 줄 오른쪽에만 (나머지는 같은 폭의 빈 칸으로 정렬 유지)
      const lab = (side, show) => el("span", { class: "strip-label " + side + (show ? "" : " blank"), "aria-hidden": "true" }, "BULGWASAI");
      const strip = el("div", { class: "strip" }, lab("l", si === 0));
      btns.slice(from, from + n).forEach((b) => strip.append(b));
      strip.append(lab("r", si === 2));
      whoGallery.append(strip); strips.push(strip);
      return from + n;
    }, 0);
    // PC·모바일 같은 구성: 화면 폭에 비례해 줄 전체를 같은 비율로 줄이고 늘립니다 (사진 자르는 모양이 항상 같음)
    const REF = 908; // 기준 PC 폭에서 한 줄 사진들의 가로 합(px)
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    function applyCrop(i) {
      const b = btns[i], img = b.querySelector("img"), k = crops[i];
      const bw = b.clientWidth, bh = b.clientHeight, nw = img.naturalWidth, nh = img.naturalHeight;
      if (!bw || !bh || !nw || !nh) return;
      const sc = Math.max(bw / nw, bh / nh) * k.z, iw = nw * sc, ih = nh * sc;
      k.cx = clamp(k.cx, (bw / 2 / iw) * 100, 100 - (bw / 2 / iw) * 100);
      k.cy = clamp(k.cy, (bh / 2 / ih) * 100, 100 - (bh / 2 / ih) * 100);
      img.style.objectFit = "fill"; img.style.width = iw + "px"; img.style.height = ih + "px";
      img.style.left = bw / 2 - (k.cx / 100) * iw + "px"; img.style.top = bh / 2 - (k.cy / 100) * ih + "px";
    }
    function layout() {
      btns.forEach((b, i) => { b.style.flexGrow = crops[i].w; b.style.height = ""; });
      strips.forEach((s, si) => {
        const ph = [...s.querySelectorAll(".photo")], free = ph.reduce((t, b) => t + b.clientWidth, 0);
        if (!free) return; // 탭이 숨겨진 동안은 계산하지 않음 (보이면 아래 ResizeObserver가 다시 계산)
        ph.forEach((b) => (b.style.height = (heights[si] * free) / REF + "px"));
      });
      btns.forEach((_, i) => applyCrop(i));
    }
    btns.forEach((b) => { const im = b.querySelector("img"); im.loading = "eager"; im.addEventListener("load", layout); });
    window.addEventListener("resize", layout);
    if (window.ResizeObserver) new ResizeObserver(layout).observe(whoGallery);
    window.addEventListener("mp:tab", layout);
    layout();
    // ── 미리보기 조정 도구 (시안용) ──
    if (C.band.cropEditor) {
      let sel = 0, on = false;
      const panel = el("div", { class: "crop-panel", hidden: "" });
      const title = el("b", {}, "");
      const mk = (label, min, max, step, get, set) => {
        const inp = el("input", { type: "range", min, max, step }); const out = el("span", {}, "");
        inp.addEventListener("input", () => { set(parseFloat(inp.value)); out.textContent = inp.value; layout(); box.value = JSON.stringify(dump()); });
        const lab = el("label", {}, el("span", {}, label), inp, out); lab._sync = () => { inp.value = get(); out.textContent = Math.round(get() * 10) / 10; };
        return lab;
      };
      const rows = [
        mk("확대", 1, 3.5, 0.05, () => crops[sel].z, (v) => (crops[sel].z = v)),
        mk("가로 폭", 40, 320, 1, () => crops[sel].w, (v) => (crops[sel].w = v)),
        mk("줄 높이", 120, 480, 2, () => heights[Math.floor(sel / 3)], (v) => (heights[Math.floor(sel / 3)] = v)),
      ];
      const box = el("textarea", { readonly: "", "aria-label": "설정 값" });
      const dump = () => ({ crops: crops.map((k) => ({ cx: Math.round(k.cx * 10) / 10, cy: Math.round(k.cy * 10) / 10, z: Math.round(k.z * 100) / 100, w: Math.round(k.w) })), stripHeights: heights.map(Math.round) });
      const sync = () => { title.textContent = `선택: ${sel + 1}번 사진 (드래그해서 위치 이동)`; rows.forEach((r) => r._sync()); btns.forEach((b, i) => b.classList.toggle("sel", i === sel)); box.value = JSON.stringify(dump()); };
      const copy = el("button", { type: "button", class: "go" }, "설정 복사");
      copy.addEventListener("click", () => { box.select(); try { navigator.clipboard.writeText(box.value); copy.textContent = "복사됨!"; setTimeout(() => (copy.textContent = "설정 복사"), 1500); } catch (e) { document.execCommand("copy"); } });
      const close = el("button", { type: "button" }, "닫기");
      panel.append(title, ...rows, el("div", { class: "row" }, copy, close), box);
      const toggle = el("button", { type: "button", class: "crop-toggle" }, "✎ 미리보기 조정");
      const setOn = (v) => { on = v; document.body.classList.toggle("crop-edit", on); panel.hidden = !on; toggle.hidden = on; if (on) sync(); };
      toggle.addEventListener("click", () => setOn(true)); close.addEventListener("click", () => setOn(false));
      document.body.append(toggle, panel);
      btns.forEach((b, i) => {
        let st = null;
        b.addEventListener("pointerdown", (e) => { if (!on) return; sel = i; sync(); st = { x: e.clientX, y: e.clientY, cx: crops[i].cx, cy: crops[i].cy }; b.setPointerCapture(e.pointerId); e.preventDefault(); });
        b.addEventListener("pointermove", (e) => {
          if (!on || !st) return;
          const img = b.querySelector("img"), iw = parseFloat(img.style.width), ih = parseFloat(img.style.height);
          crops[i].cx = st.cx - ((e.clientX - st.x) / iw) * 100; crops[i].cy = st.cy - ((e.clientY - st.y) / ih) * 100;
          applyCrop(i); box.value = JSON.stringify(dump());
        });
        const end = () => { st = null; };
        b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
        b.addEventListener("click", (e) => { if (on) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
      });
    }
  }
  const lb = $("#lightbox");
  let lbIndex = 0, lbReturn = null;
  function showPhoto(i) {
    lbIndex = (i + photos.length) % photos.length;
    const p = photos[lbIndex];
    $("#lb-img").src = p.src; $("#lb-img").alt = p.alt || "";
    $("#lb-cap").textContent = p.caption || "";
    const many = photos.length > 1;
    $("#lb-prev").hidden = !many; $("#lb-next").hidden = !many;
  }
  function openLightbox(i) {
    lbReturn = document.activeElement;
    showPhoto(i); lb.hidden = false; document.body.style.overflow = "hidden"; $("#lb-close").focus();
  }
  function closeLightbox() {
    lb.hidden = true; document.body.style.overflow = ""; if (lbReturn) lbReturn.focus();
  }
  $("#lb-close").addEventListener("click", closeLightbox);
  $("#lb-prev").addEventListener("click", () => showPhoto(lbIndex - 1));
  $("#lb-next").addEventListener("click", () => showPhoto(lbIndex + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLightbox(); });
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowLeft") showPhoto(lbIndex - 1);
    else if (e.key === "ArrowRight") showPhoto(lbIndex + 1);
  });
  // 휴대폰에서 좌우로 밀어 넘기기
  let touchX = null;
  lb.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) > 40 && photos.length > 1) showPhoto(lbIndex + (dx < 0 ? 1 : -1));
  });

  // ── 기사·매거진 소식 ─────────────────────
  (function press() {
    const list = $("#press");
    if (!list) return;
    let src = (C.news && C.news.items) || [];
    // 미리보기에서만: 모양 확인용 샘플 2건 (실제 사이트에는 나오지 않아요)
    if (false) src = [
      { date: "2026-11-25", source: "샘플 매거진", title: "[샘플] 작가들이 만든 펑크 밴드, 불과사이를 만나다", url: "https://example.com/1" },
      { date: "2026-11-21", source: "샘플 뉴스", title: "[샘플] 마감을 피해 달리는 게임, 순위 경쟁 시작", url: "https://example.com/2" }
    ];
    const items = src.filter((n) => n && n.title && n.url && !isPlaceholder(n.url)); // 적은 순서 그대로
    if (!items.length) {
      list.append(el("li", { class: "press-none" }, "기사와 매거진 소식이 올라오면 여기에 링크돼요."));
      return;
    }
    items.forEach((n) => {
      const who = ["vocal", "guitar", "bass", "keys", "drums"].includes(n.character) ? n.character : null;
      list.append(el("li", {}, el("a", { class: "press-item" + (who ? " has-char" : ""), href: n.url, target: "_blank", rel: "noopener" },
        who ? el("span", { class: "press-char crew-sprite", style: `--sheet:url(img/runners/${who}.png)`, "aria-hidden": "true" }) : null,
        el("span", { class: "press-meta" },
          n.kind ? el("em", { class: "press-kind" + (n.kind !== "기사" ? " mem" : "") }, n.kind) : null,
          [n.source, n.date ? String(n.date).replace(/-/g, ".") : ""].filter(Boolean).join(" · ")),
        el("span", { class: "press-name" }, n.title),
        el("span", { class: "press-go", "aria-hidden": "true" }, "↗"))));
    });
  })();

  // ── 연말파티 탭 내용 (until 날짜가 지나면 탭째로 숨김) ──
  (function party() {
    const box = $("#party-wrap");
    const P = C.party;
    if (!box || !P || !P.enabled) return;
    const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    if (P.until && todayStr > P.until) return;
    const days = Math.round((Date.parse(P.date) - Date.parse(todayStr)) / 86400000);
    const ready = P.formUrl && !isPlaceholder(P.formUrl);
    const facts = el("dl", { class: "party-facts" });
    (P.facts || []).forEach(([k, v]) => facts.append(el("div", {}, el("dt", {}, k), el("dd", {}, v))));
    box.append(el("div", { class: "party" },
      el("div", { class: "party-head" },
        el("p", { class: "party-tag" }, el("span", {}, P.kicker || "NOW"), days >= 0 ? el("b", {}, days === 0 ? "TODAY" : `D-${days}`) : null),
        el("h2", { class: "party-title" }, P.title)),
      el("a", { class: "party-poster", href: P.poster, target: "_blank", rel: "noopener", "aria-label": "포스터 크게 보기" },
        el("img", { src: P.poster, alt: P.posterAlt || P.title, width: "800", height: "1130", loading: "lazy" })),
      el("div", { class: "party-body" },
        el("div", { class: "party-lead" }, ...[].concat(P.lead || []).map((t) => el("p", {}, t))),
        facts,
        (P.notes && P.notes.length) ? el("ul", { class: "party-notes" }, ...P.notes.map((t) => el("li", {}, t))) : null,
        el("div", { class: "party-act" },
          el("a", { class: "btn", href: ready ? P.formUrl : null, target: ready ? "_blank" : null, rel: ready ? "noopener" : null, "aria-disabled": ready ? null : "true" },
            el("span", {}, P.formLabel || "참가 신청하기"), el("span", {}, "↗")),
          P.formNote ? el("p", { class: "party-note" }, P.formNote) : null),
        )));
    window.MP_PARTY_ON = true;
  })();


  // ── 페이지 탭: 창 안 아이콘으로 아래 화면 전체를 바꿈 (연말파티 / 마감펑크 / 소식 / 읽을거리 / 후원) ──
  const PANELS = { party: "#party", dp: "#dp-main", who: "#who-page", news: "#news-page", read: "#read-page", support: "#support-page" };
  // 주소의 #해시 → 어느 탭에서 보이는지
  const HASH_TAB = { party: "party", play: "dp", stage: "dp", rank: "dp", listen: "dp", band: "dp", who: "who", schedule: "news", news: "news", press: "read", read: "read", support: "support" };
  function showTab(name, focus) {
    if (name === "party" && !window.MP_PARTY_ON) name = "dp";
    if (!PANELS[name]) name = "dp";
    document.querySelectorAll(".page-tab").forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle("on", on); t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    Object.entries(PANELS).forEach(([k, sel]) => { const p = $(sel); if (p) p.hidden = k !== name; });
    document.body.classList.toggle("on-party", name === "party");
    window.dispatchEvent(new Event("mp:tab"));
    const f = document.querySelector("#stage iframe");
    if (name !== "dp" && f) f.contentWindow.postMessage({ type: "magam:pause" }, "*");
  }
  $("#page-tabs").hidden = false; $("#os-status").hidden = false;
  if (!window.MP_PARTY_ON) { const pb = document.querySelector('.page-tab[data-tab="party"]'); if (pb) pb.hidden = true; }
  document.querySelectorAll(".page-tab").forEach((t) => t.addEventListener("click", () => { showTab(t.dataset.tab); scrollTo(0, 0); }));
  $("#page-tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const tabs = [...document.querySelectorAll(".page-tab:not([hidden])")];
    const i = tabs.findIndex((t) => t.classList.contains("on"));
    showTab(tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length].dataset.tab, true);
  });
  // 처음 열 때: 해시가 없으면 연말파티(켜져 있을 때)나 마감펑크. 해시가 있으면 그 내용이 있는 탭
  const startHash = location.hash.replace("#", "");
  showTab(HASH_TAB[startHash] || (window.MP_PARTY_ON ? "party" : "dp"));
  // 페이지 안 #링크(게임 시작, 순위 보기 …)를 누르면 그 내용이 있는 탭으로
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const tab = HASH_TAB[link.getAttribute("href").slice(1)];
    if (tab) showTab(tab);
  }, true);

  // ── 발매 팝업: 들어오자마자 한 번 ───────────────
  (function releasePopup() {
    if ((C.popup && C.popup.enabled === false) || window.MP_PARTY_ON) return; // 연말파티 탭이 있는 동안은 발매 팝업 생략
    const KEY = "mp-popup-hide";
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    try { if (localStorage.getItem(KEY) === today) return; } catch (e) {}
    const open = C.single.streaming.filter((x) => x.url && !isPlaceholder(x.url));
    if (!open.length && !C.single.youtubeId) return;
    if (!(Date.now() >= new Date(C.single.releaseAt).getTime()) && !window.MP_PREVIEW) return; // 발매 전에는 안 띄움

    const close = () => { wrap.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    const hideToday = el("button", { type: "button", class: "pop-text" }, "오늘 하루 보지 않기");
    hideToday.addEventListener("click", () => { try { localStorage.setItem(KEY, today); } catch (e) {} close(); });
    const x = el("button", { type: "button", class: "pop-x", "aria-label": "닫기" }, "✕");
    x.addEventListener("click", close);
    const wrap = el("div", { class: "pop", role: "dialog", "aria-modal": "true", "aria-label": "마감펑크 발매 안내" },
      el("div", { class: "pop-card" }, x,
        el("p", { class: "pop-stamp" }, "OUT NOW"),
        el("img", { class: "pop-cover", src: "img/cover.jpg", alt: "마감펑크 앨범 커버", width: "160", height: "160" }),
        el("p", { class: "pop-sub" }, "불과사이의 첫 데뷔 싱글"),
        el("p", { class: "pop-search" }, "지금 유튜브에서", el("br"), el("b", {}, "불과사이 마감펑크"), "를", el("br"), "검색하세요"),
        el("div", { class: "pop-foot" }, hideToday)));
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
    document.addEventListener("keydown", onKey);
    document.body.append(wrap);
  })();

  // ── 공연 일정: 픽셀 캘린더 ─────────────────────
  (function schedule() {
    const list = $("#gigs");
    const kst = (t) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }); // YYYY-MM-DD
    const todayStr = kst(Date.now());
    const gigs = ((C.schedule && C.schedule.items) || []).filter((g) => g && g.date).map((g) => ({ ...g, kind: "gig" }));
    const events = [...gigs]
      .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));

    function row(e) {
      const isPast = e.date < todayStr;
      const wd = ["일", "월", "화", "수", "목", "금", "토"][new Date(Date.UTC(+e.date.slice(0, 4), +e.date.slice(5, 7) - 1, +e.date.slice(8, 10))).getUTCDay()];
      const days = Math.round((Date.parse(e.date) - Date.parse(todayStr)) / 86400000);
      const tag = isPast ? "종료" : days === 0 ? "TODAY" : `D-${days}`;
      const meta = [e.time, [e.venue, e.place].filter(Boolean).join(" · ")].filter(Boolean).join(" · ");
      const ready = e.url && !isPlaceholder(e.url) && !isPast;
      return el("li", { class: ["gig", e.kind === "release" ? "rel" : "", isPast ? "past" : ""].join(" ").replace(/\s+/g, " ").trim() },
        el("div", { class: "gig-date" }, el("span", { class: "m" }, `${+e.date.slice(5, 7)}월`), el("span", { class: "d" }, String(+e.date.slice(8, 10))), el("span", { class: "w" }, wd)),
        el("div", { class: "gig-body" },
          el("h3", { class: "gig-title" }, e.title || "공연"),
          meta ? el("p", { class: "gig-meta" }, meta) : null,
          e.note ? el("p", { class: "gig-note" }, e.note) : null),
        el("div", { class: "gig-act" },
          el("span", { class: "gig-tag" }, tag),
          ready ? el("a", { class: "btn", href: e.url, target: "_blank", rel: "noopener" }, el("span", {}, e.linkLabel || "자세히"), el("span", {}, "↗")) : null));
    }
    events.forEach((e) => list.append(row(e)));
  })();

  // ── 공연 아카이브: 지난 공연 기록 링크 ─────────────
  (function archive() {
    const box = $("#archive");
    const items = ((C.archive && C.archive.items) || []).filter((g) => g && g.date && (g.venue || g.title))
      .sort((a, b) => b.date.localeCompare(a.date));
    if (!box || !items.length) return;
    $("#archive-count").textContent = `${items.length}회`;
    const list = $("#archive-list");
    items.forEach((g) => {
      const wd = ["일", "월", "화", "수", "목", "금", "토"][new Date(Date.UTC(+g.date.slice(0, 4), +g.date.slice(5, 7) - 1, +g.date.slice(8, 10))).getUTCDay()];
      const ready = g.url && !isPlaceholder(g.url);
      const body = [
        el("div", { class: "stub-date" }, el("span", { class: "y" }, g.date.slice(0, 4)), el("span", { class: "md" }, `${g.date.slice(5, 7)}.${g.date.slice(8, 10)}`), el("span", { class: "w" }, wd)),
        el("div", { class: "stub-body" },
          el("p", { class: "t" }, g.title || g.venue),
          ready ? el("span", { class: "go" }, "기록", el("i", {}, " 보기"), " ↗") : null,
          g.title && g.venue ? el("p", { class: "v" }, g.venue) : null),
      ];
      const stub = ready
        ? el("a", { class: "stub link", href: g.url, target: "_blank", rel: "noopener" }, ...body)
        : el("div", { class: "stub" }, ...body);
      list.append(el("li", {}, stub));
    });
    box.hidden = false;
  })();

  // ── 후원 ──────────────────────────────────────
  C.support.links.forEach((l) => {
    const title = el("h3"); text(title, l.label);
    const note = el("p"); text(note, l.note);
    $("#support-grid").append(el("div", { class: "support-card" }, title, note, linkButton({ label: "후원하러 가기", url: l.url })));
  });
  const acc = C.support.account;
  if (acc && acc.number) {
    const bank = el("p"); text(bank, `${acc.bank} · 예금주 ${acc.holder}`);
    const num = el("div", { class: "account-number", id: "account-number" }); text(num, acc.number);
    const copy = el("button", { class: "btn", type: "button" }, "계좌번호 복사");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(acc.number);
        toast("계좌번호를 복사했어요.");
      } catch {
        const range = document.createRange();
        range.selectNodeContents(num);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
        toast("계좌번호를 선택했어요. 복사해서 쓰세요.");
      }
    });
    $("#support-grid").append(el("div", { class: "support-card account" }, el("h3", {}, "계좌 후원"), bank, num, copy));
  }

  // ── 리더보드 ──────────────────────────────────
  let store = MPLeaderboard.create(C.leaderboard);
  // 미리보기(MP_PREVIEW)에서만: 브라우저 저장소 대신 메모리에 샘플 기록 35건을 두고 순위표·전광판을 확인합니다. 실제 사이트에는 들어가지 않아요.
  if (window.MP_PREVIEW) {
    const names = ["마감요정", "원고도망자", "새벽세시", "펑크난밤", "커피수혈", "야근러", "탈고직전", "빨간펜", "교정지", "편집장님죄송"];
    const msgs = ["마감은 지켜지지 않는다", "원고는 내일 보내겠습니다", "달려라 마감!", "", "오늘도 펑크", "책을 찢고 춤을 추자!", "커피 한 잔만 더", "", "탈고는 전설이다", "살려주세요"];
    const parts = ["vocal", "guitar", "bass", "keys", "drums"];
    const mem = Array.from({ length: 35 }, (_, i) => ({
      name: names[i % 10] + (i >= 10 ? i : ""), message: msgs[i % 10], score: 14000 - i * 330, distance: 14000 - i * 330,
      character: parts[i % 5], created_at: new Date(Date.now() - i * 6e5).toISOString()
    }));
    const byScore = () => mem.slice().sort((a, b) => b.score - a.score);
    store = {
      kind: "local",
      async top() { return byScore(); },
      async recent(n) { return mem.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, n); },
      async ahead(score) { return mem.filter((r) => r.score > score).length; },
      async submit(row) {
        const saved = { ...row, created_at: new Date().toISOString() };
        mem.push(saved);
        return { rank: byScore().indexOf(saved) + 1 };
      }
    };
  }
  const MY_KEY = "magampunk.mine";
  let mine = null;
  try { mine = JSON.parse(sessionStorage.getItem(MY_KEY)); } catch { /* 없음 */ }

  $("#board-mode").innerHTML = "";
  if (store.kind === "local") $("#board-mode").append(el("span", { class: "mode" }, "데모 모드 · 기록이 이 브라우저에만 저장돼요"));

  const fmt = new Intl.NumberFormat("ko-KR");
  // 기록(score)은 마감에게서 도망친 거리(m). 1000m 부터는 km 로 표기
  const fmtDist = (n) => (n < 1000 ? `${n}m` : `${(Math.floor(n / 10) / 100).toFixed(2)}km`);
  const when = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

  // 로고 아래 전광판: 현재 1위 + 여러 사람의 닉네임·응원 메시지를 돌려가며 송출
  function buildFeed(rows, recent) {
    const seen = new Set(), out = [];
    [rows[0], ...recent, ...rows.slice(1)].filter(Boolean).forEach((r) => {
      const key = `${r.name}|${r.score}|${r.created_at}`;
      if (seen.has(key) || out.length >= 24) return;
      seen.add(key);
      out.push(r.message ? `“${r.message}” — ${r.name}` : `${r.name} 님 ${fmtDist(r.score)} 질주 중`);
    });
    return out;
  }
  function showLeader(top, feed) {
    const box = $("#leader");
    if (!box) return;
    box.hidden = false;
    $("#crowd").hidden = false;
    const head = el("div", { class: "led-head" }, el("span", { class: "led-blink" }, "●"), " NOW 1ST ", el("span", { class: "led-blink" }, "●"));
    const ticker = (lines) => {
      const msg = lines.join("          ★          ") + "          ★          ";
      const span = el("span", {}, msg);
      span.style.animationDuration = Math.max(14, (msg.length * 13 + 520) / 85) + "s";
      return el("div", { class: "led-ticker" }, span);
    };
    if (!top) {
      box.replaceChildren(head, el("div", { class: "led-row" }, el("span", { class: "led-inner" }, el("span", { class: "led-name" }, "1위 자리가 비어 있어요"))),
        ticker(["첫 주인공이 되어 보세요!", "마감에서 가장 멀리 도망쳐 보세요!"]));
      return;
    }
    const part = MPLeaderboard.CHARACTERS[top.character];
    const msg = (top.message || "").trim();
    const nameView = el("span", { class: "led-inner" },
      el("span", { class: "led-name" }, top.name),
      part ? el("span", { class: "led-part" }, `[${part}]`) : null,
      el("span", { class: "led-score" }, fmtDist(top.score)));
    const views = [el("div", { class: "led-view" }, nameView)];
    if (msg) views.push(el("div", { class: "led-view" }, el("span", { class: "led-inner" }, el("span", { class: "led-msg" }, `“${msg}”`))));
    box.replaceChildren(
      head,
      el("div", { class: "led-row" + (msg ? " alt" : "") }, ...views),
      ticker(feed.length ? feed : [`${top.name} 님이 마감에서 가장 멀리 도망쳤어요`])
    );
  }

  let boardPage = 0, jumpToMine = false;
  async function renderBoard() {
    const board = $("#board");
    let rows;
    try {
      rows = await store.top();
    } catch {
      board.replaceChildren(el("div", { class: "board-empty" }, "순위를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요."));
      return;
    }
    let recent = [];
    try { recent = await store.recent(30); } catch { /* 없어도 전광판은 돌아가요 */ }
    showLeader(rows[0], buildFeed(rows, recent));
    if (!rows.length) {
      board.replaceChildren(el("div", { class: "board-empty" }, "아직 기록이 없어요. 첫 번째로 이름을 올려 보세요."));
      return;
    }
    const tbody = el("tbody");
    const PER = 10;
    const pages = Math.ceil(rows.length / PER);
    if (jumpToMine) {
      const at = rows.findIndex((r) => mine && r.name === mine.name && r.score === mine.score && r.created_at === mine.created_at);
      if (at >= 0) boardPage = Math.floor(at / PER);
      jumpToMine = false;
    }
    boardPage = Math.min(boardPage, pages - 1);
    rows.slice(boardPage * PER, boardPage * PER + PER).forEach((r, k) => {
      const i = boardPage * PER + k;
      const isMine = mine && r.name === mine.name && r.score === mine.score && r.created_at === mine.created_at;
      const cls = [i === 0 ? "tier1" : i < 10 ? "tier2" : i < 20 ? "tier3" : i < 30 ? "tier4" : "", isMine ? "mine" : ""].join(" ").trim() || null;
      tbody.append(el("tr", { class: cls },
        el("td", { class: "rank" }, String(i + 1).padStart(2, "0")),
        el("td", { class: "name" }, r.name),
        el("td", { class: "char" }, MPLeaderboard.CHARACTERS[r.character] || "-"),
        el("td", { class: "msg" }, r.message || ""),
        el("td", { class: "num" }, fmtDist(r.score))
      ));
    });
    board.replaceChildren(el("table", {},
      el("thead", {}, el("tr", {},
        el("th", {}, "#"), el("th", {}, "NAME"), el("th", { class: "char" }, "PART"), el("th", {}, "MESSAGE"), el("th", { class: "num" }, "DISTANCE"))),
      tbody));
    if (pages > 1) {
      const go = (n) => { boardPage = n; renderBoard(); };
      const pager = el("nav", { class: "board-pager", "aria-label": "순위 페이지" });
      const step = (label, n, off) => {
        const b = el("button", { type: "button", class: "pg-step", "aria-label": label === "◀" ? "이전 10명" : "다음 10명" }, label);
        if (off) b.disabled = true; else b.addEventListener("click", () => go(n));
        return b;
      };
      pager.append(step("◀", boardPage - 1, boardPage === 0));
      for (let n = 0; n < pages; n++) {
        const b = el("button", { type: "button", class: "pg" + (n === boardPage ? " on" : ""), "aria-current": n === boardPage ? "page" : null },
          String(n + 1));
        b.title = `${n * PER + 1}~${Math.min(rows.length, n * PER + PER)}위`;
        b.addEventListener("click", () => go(n));
        pager.append(b);
      }
      pager.append(step("▶", boardPage + 1, boardPage === pages - 1));
      board.append(pager);
    }
  }
  $("#board-refresh").addEventListener("click", (e) => {
    const b = e.currentTarget;
    b.classList.remove("spin"); void b.offsetWidth; b.classList.add("spin");
    renderBoard();
  });
  renderBoard();

  // 게임(또는 데모 폼)에서 들어온 기록 하나를 저장하고 결과를 돌려줍니다.
  async function handleSubmit(payload) {
    const row = MPLeaderboard.validate(payload);
    if (row.error) return { ok: false, error: row.error };
    try {
      const { rank } = await store.submit(row);
      mine = { name: row.name, score: row.score };
      // 방금 저장한 줄을 찾기 위해 목록을 다시 읽어 created_at 을 맞춥니다.
      const rows = await store.top();
      const hit = rows.find((r) => r.name === row.name && r.score === row.score);
      if (hit) mine.created_at = hit.created_at;
      try { sessionStorage.setItem(MY_KEY, JSON.stringify(mine)); } catch { /* 무시 */ }
      jumpToMine = true;
      await renderBoard();
      toast(rank ? `${rank}위로 기록했어요!` : "기록했어요!");
      return { ok: true, rank };
    } catch (err) {
      return { ok: false, error: (err && err.userMessage) || "기록을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
    }
  }

  // ── 응원하는 관객: 밴드 멤버처럼 외곽선이 있는 도트 캐릭터 (뒷모습) ──
  (function crowd() {
    const cv = $("#crowd");
    if (!cv) return;
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    const PW = 12, PH = 18, OY = 3, OUT = "#0a0505";
    let seed = 23;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const HAIR = ["#1c1a1f", "#3b2a22", "#6b4a2f", "#d9b25a", "#e8e0d0", "#c93f3f", "#2e3d63", "#7a4aa8", "#ff8fc7"];
    const SHIRT = ["#ff5a47", "#ffd23f", "#5cf2a0", "#6fb7ff", "#ff8fc7", "#b79bff", "#f4eedc", "#ff9a3d", "#3fb8af"];
    const PANTS = ["#3b4a7a", "#2b2b33", "#b09a6a", "#5a3a4a", "#4a6a4a"];
    const SKIN = ["#f6c7a0", "#e8b08a", "#c98a62"];
    const STICK = ["#ffd23f", "#ff5a47", "#5cf2a0", "#6fb7ff", "#ff8fc7"];
    const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const tone = (c, k) => `rgb(${rgb(c).map((v, i) => Math.round(v * k + [21, 19, 46][i] * (1 - k)))})`;   // 어둡게
    const lite = (c, k) => `rgb(${rgb(c).map((v) => Math.round(v + (255 - v) * k))})`;                       // 밝게

    // 미니미 스타일: 머리가 크고 몸이 작은 정면 캐릭터가 두 팔을 들고 응원봉을 흔들어요
    function sprite(p, frame, dim) {
      const g = new Array(PW * PH).fill(null);
      const put = (x, y, c) => { y += OY; if (x >= 0 && x < PW && y >= 0 && y < PH) g[y * PW + x] = c; };
      const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };
      const T = (c) => (dim < 1 ? tone(c, dim) : c);
      const shirt = T(p.shirt), shirtD = tone(p.shirt, dim * 0.72), skin = T(p.skin), pants = T(p.pants);
      const hair = T(p.hair), hairD = tone(p.hair, dim * 0.7), hairL = lite(T(p.hair), 0.35);
      // 다리·신발
      rect(4, 12, 2, 2, pants); rect(6, 12, 2, 2, tone(p.pants, dim * 0.8));
      rect(3, 14, 3, 1, T("#f4eedc")); rect(6, 14, 3, 1, T("#f4eedc"));
      // 몸
      rect(4, 7, 4, 1, shirt); rect(3, 8, 6, 4, shirt); rect(8, 8, 1, 4, shirtD);
      if (p.top === "stripe") { rect(3, 9, 6, 1, T(p.shirt2)); rect(3, 11, 6, 1, T(p.shirt2)); }
      // 얼굴
      rect(2, 1, 8, 6, skin); rect(3, 0, 6, 1, skin);
      // 머리카락 / 모자
      const style = p.style;
      if (style === "cap" || style === "beanie") {
        const cap = T(p.cap);
        rect(3, 0, 6, 1, cap); rect(2, 1, 8, 2, cap); rect(9, 1, 1, 2, tone(p.cap, dim * 0.7));
        if (style === "cap") rect(1, 3, 10, 1, lite(cap, 0.18)); else { rect(2, 2, 8, 1, lite(cap, 0.3)); put(5, -1, lite(cap, 0.4)); put(6, -1, lite(cap, 0.4)); }
        rect(2, 3, 1, 1, hair); rect(9, 3, 1, 1, hair);
      } else {
        rect(3, 0, 6, 1, hair); rect(2, 1, 8, 1, hair); rect(2, 2, 2, 1, hair); rect(8, 2, 2, 1, hair);
        put(4, 0, hairL); put(5, 0, hairL); rect(9, 1, 1, 2, hairD);
        if (style === "bangs") { rect(4, 2, 4, 1, hair); put(4, 2, hairL); }
        if (style === "long") { rect(2, 3, 1, 5, hair); rect(9, 3, 1, 5, hairD); }
        if (style === "twin") { rect(1, 2, 1, 4, hair); rect(10, 2, 1, 4, hairD); }
        if (style === "bun") { rect(5, -2, 2, 2, hair); put(5, -2, hairL); }
        if (style === "spike") { put(4, -1, hair); put(6, -1, hair); put(8, -1, hairD); }
      }
      // 얼굴 표정
      if (p.face === "shades") { rect(3, 3, 6, 1, "#0b0707"); put(5, 3, "#6a4a48"); put(8, 3, "#6a4a48"); }
      else { put(4, 3, "#0b0707"); put(7, 3, "#0b0707"); if (p.face === "happy") { put(3, 3, "#0b0707"); put(8, 3, "#0b0707"); put(3, 3, skin); put(8, 3, skin); } }
      put(3, 4, "rgba(255,120,140,0.9)" ); put(8, 4, "rgba(255,120,140,0.9)");
      rect(5, 5, 2, 1, "#8a2433"); if (p.face !== "happy") put(5, 6, skin);
      // 팔
      const sway = frame ? 1 : 0, sticks = [];
      const arm = (side) => {
        const x = side < 0 ? 1 - sway : 10 + sway;
        const hand = 1 + ((side < 0) === !!frame ? 1 : 0);
        rect(x, hand + 1, 1, 7 - hand, shirt);
        for (let bx = Math.min(x, 3); bx <= Math.max(x, 8); bx++) if (bx < 3 || bx > 8) put(bx, 8, shirt);
        put(x, hand, skin);
        sticks.push([x, hand]);
      };
      if (p.arm === "both" || p.arm === "L") arm(-1);
      if (p.arm === "both" || p.arm === "R") arm(1);
      // 외곽선
      const out = g.slice();
      for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
        if (g[y * PW + x]) continue;
        if ((x > 0 && g[y * PW + x - 1]) || (x < PW - 1 && g[y * PW + x + 1]) || (y > 0 && g[(y - 1) * PW + x]) || (y < PH - 1 && g[(y + 1) * PW + x])) out[y * PW + x] = OUT;
      }
      const c = document.createElement("canvas"); c.width = PW; c.height = PH;
      const x2 = c.getContext("2d");
      const sc = frame ? lite(p.stick, 0.45) : p.stick;
      sticks.forEach(([x, hand]) => {
        x2.fillStyle = "rgba(255,240,200,0.22)";
        for (let j = -2; j <= 0; j++) { x2.fillRect(x - 1, hand + j + OY - 1, 1, 1); x2.fillRect(x + 1, hand + j + OY - 1, 1, 1); }
        x2.fillRect(x, hand + OY - 4, 1, 1);
      });
      out.forEach((col, i) => { if (col) { x2.fillStyle = col; x2.fillRect(i % PW, Math.floor(i / PW), 1, 1); } });
      sticks.forEach(([x, hand]) => {
        x2.fillStyle = sc; x2.fillRect(x, hand + OY - 2, 1, 2);
        x2.fillStyle = lite(p.stick, 0.7); x2.fillRect(x, hand + OY - 3, 1, 1);
      });
      return c;
    }

    const people = [];
    const makeRow = (yy, start, step, dim) => {
      for (let x = start; x < W - 6; x += step) {
        const arm = rnd() < 0.7 ? "both" : rnd() < 0.8 ? (rnd() < 0.5 ? "L" : "R") : "none";
        const p = {
          arm, hair: pick(HAIR), shirt: pick(SHIRT), shirt2: pick(SHIRT), skin: pick(SKIN), stick: pick(STICK), cap: pick(SHIRT), pants: pick(PANTS),
          style: pick(["short", "short", "bangs", "long", "twin", "bun", "spike", "cap", "beanie"]), top: pick(["plain", "plain", "stripe"]),
          face: pick(["dot", "dot", "happy", "shades"])
        };
        people.push({ x: Math.round(x + rnd()), y: yy, phase: rnd() < 0.5 ? 0 : 1, frames: [sprite(p, 0, dim), sprite(p, 1, dim)] });
      }
    };
    makeRow(H - PH - 6, 6, 12, 0.5);   // 뒷줄
    makeRow(H - PH, -1, 11, 1);        // 앞줄
    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      people.forEach((q) => { const f = (frame + q.phase) % 2; ctx.drawImage(q.frames[f], q.x, q.y + f); });
    };
    draw();
    setInterval(() => { if (!document.hidden) { frame++; draw(); } }, 420);
  })();

  // ── 게임 임베드 ───────────────────────────────
  let frame = null;
  async function mountGame() {
    const src = C.game && C.game.src;
    if (!src) return;
    try {
      const res = await fetch(src, { method: "HEAD", cache: "no-store" });
      if (!res.ok) return;
    } catch { return; }
    frame = el("iframe", { src, title: "마감펑크 러너 게임", allow: "autoplay; fullscreen; web-share", loading: "eager" });
    // 공유 링크·점수 이미지에 들어갈 주소 (config.site.url, 없으면 지금 페이지 주소)
    frame.addEventListener("load", () => {
      const shareUrl = (C.site && C.site.url) || (window.MP_PREVIEW ? "" : location.href.split("#")[0]);
      if (shareUrl) frame.contentWindow.postMessage({ type: "magam:config", shareUrl }, "*");
    });
    $("#stage-empty").hidden = true;
    $("#stage").append(frame);
    // 게임이 화면 밖으로 거의 사라지면 일시정지
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        if (entry.intersectionRatio < 0.3) frame.contentWindow.postMessage({ type: "magam:pause" }, "*");
      }, { threshold: [0, 0.3] }).observe(frame);
    }
  }
  mountGame();

  window.addEventListener("message", async (e) => {
    if (!frame || e.source !== frame.contentWindow) return;
    const msg = e.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "magam:submit") {
      const result = await handleSubmit(msg);
      frame.contentWindow.postMessage({ type: "magam:submit-result", ...result }, "*");
    } else if (msg.type === "magam:gameover") {
      // 게임오버 직후: 이 기록보다 앞선 사람 수를 알려 줍니다. 실패하면 아무것도 보내지 않아요.
      const score = Number(msg.score);
      if (Number.isFinite(score) && store.ahead) {
        try {
          const ahead = await store.ahead(score);
          frame.contentWindow.postMessage({ type: "magam:rank", score, ahead }, "*");
        } catch { /* 표시 없이 넘어감 */ }
      }
    } else if (msg.type === "magam:share") {
      // 통계용 훅. 분석 도구를 붙이면 여기서 기록하세요. 응답은 필요 없어요.
      document.dispatchEvent(new CustomEvent("magam:share", { detail: { kind: msg.kind, score: msg.score, character: msg.character } }));
    }
  });

  // 게임이 없을 때 순위표 저장을 시험하는 데모 폼
  $("#demo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#demo-name").value;
    const score = 400 + Math.floor(Math.random() * 3600);
    const durationMs = Math.round((score / 40) * 1000);
    const result = await handleSubmit({ name, score, distance: Math.round(score * 0.8), durationMs });
    if (!result.ok) toast(result.error);
  });
})();

// 문의 이메일을 메일 링크로
(function () {
  const span = document.querySelector('[data-bind="band.contact"]');
  const mail = (window.MP_CONFIG.band.contact || "").trim();
  if (span && /^[^\s@\[]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    const a = document.createElement("a");
    a.href = "mailto:" + mail; a.textContent = mail;
    span.replaceChildren(a);
  }
})();
