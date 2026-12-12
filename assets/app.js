/* ============================================================
   KAIST Open Innovation 플랫폼 — 애플리케이션 로직
   1) 적합도 스코어링 엔진 (1~100)
   2) 실시간 매칭 분석기 · 공시-연구실 매칭 보드 · 연구실 카탈로그
   3) Open Innovation Members 가입/로그인 (기업 담당자 · KAIST 연구자 역할 선택) + 원클릭 체험
   4) 연결 신청 (Zoom / 직접 협상 / JV / 기술이전) → 접수 확인서 + FormSubmit 자동 메일 전송 + Gmail·mailto·복사 보조 수단
   ============================================================ */

window.__koiErrors = [];
window.addEventListener("error", (e) => window.__koiErrors.push(String(e.message)));
window.addEventListener("unhandledrejection", (e) => window.__koiErrors.push("promise: " + String(e.reason)));

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const STORE = {
  users: "koi.v1.users",
  session: "koi.v1.session",
  requests: "koi.v1.requests",
  customLabs: "koi.v1.customLabs",
  lastAnalysis: "koi.v1.lastAnalysis"
};

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch (e) { return false; }
}

/* ---------------- 상태 ---------------- */
const state = {
  users: load(STORE.users, []),
  session: load(STORE.session, null),
  requests: load(STORE.requests, []),
  customLabs: load(STORE.customLabs, []),
  selectedDisclosureId: null,
  analyzerLabId: null,
  boardMarket: "all",
  boardSector: "all",
  boardQuery: "",
  labSector: "all",
  labQuery: "",
  connectTarget: null,
  lastReceipt: null
};

function allLabs() {
  return state.customLabs.concat(LABS);
}

/* ---------------- 개념 추출 ---------------- */
const norm = (s) => (s || "").toLowerCase().replace(/\s+/g, "");

function conceptsFromText(text) {
  const t = norm(text);
  if (!t) return [];
  const found = [];
  CONCEPTS.forEach(c => {
    if (c.terms.some(term => t.includes(norm(term)))) found.push(c.id);
  });
  return Array.from(new Set(found));
}

function sectorsFromConcepts(conceptIds) {
  const out = [];
  conceptIds.forEach(id => {
    const c = CONCEPT_MAP[id];
    if (c && c.group && !out.includes(c.group)) out.push(c.group);
  });
  return out;
}

function labels(conceptIds) {
  return conceptIds.map(id => (CONCEPT_MAP[id] ? CONCEPT_MAP[id].label : id));
}

/* ---------------- 스코어링 엔진 ---------------- */
function sectorSynergy(disclosureSectors, labSectors) {
  let best = 0;
  disclosureSectors.forEach(ds => {
    labSectors.forEach(ls => {
      let v = 18;
      if (ds === ls) v = 100;
      else if ((SECTOR_ADJ[ds] || []).includes(ls) || (SECTOR_ADJ[ls] || []).includes(ds)) v = 58;
      if (v > best) best = v;
    });
  });
  // 동일 도메인을 2개 이상 공유하면 가산
  const shared = disclosureSectors.filter(s => labSectors.includes(s)).length;
  if (shared > 1) best = Math.min(100, best + 6);
  return best;
}

function bandDistance(trl, band) {
  if (trl < band[0]) return band[0] - trl;
  if (trl > band[1]) return trl - band[1];
  return 0;
}

function labBestTrl(lab) {
  const techTrls = (lab.techs || []).map(t => t.trl);
  return techTrls.length ? Math.max(lab.trl, ...techTrls) : lab.trl;
}

function scoreMatch(input, lab) {
  const dConcepts = input.concepts || [];
  const lConcepts = lab.concepts || [];
  const matched = dConcepts.filter(id => lConcepts.includes(id));

  /* 1) 기술 키워드 유사도 (코사인 유사도) */
  const cos = (dConcepts.length && lConcepts.length)
    ? matched.length / Math.sqrt(dConcepts.length * lConcepts.length)
    : 0;
  let kw = Math.round(cos * 100);
  // 직접 입력 텍스트에서만 잡힌 키워드가 적으면(입력이 매우 짧음) 과대평가 방지
  if (matched.length === 0) kw = 0;
  if (matched.length === 1 && dConcepts.length > 6) kw = Math.min(kw, 40);

  /* 2) 산업 도메인 시너지 */
  const dom = sectorSynergy(input.sectors || [], lab.sectors || []);

  /* 3) 사업화 · TRL 적합도 */
  const band = input.trlBand || [5, 8];
  const trl = labBestTrl(lab);
  const dist = bandDistance(trl, band);
  let trlScore = Math.max(15, 100 - dist * 18);
  if (matched.length >= 2) trlScore = Math.min(100, trlScore + 4);
  trlScore = Math.round(trlScore);

  /* 4) 기술 근거 (특허·과제·이전기술) */
  const pats = (lab.patents || []).length;
  const projs = (lab.projects || []).length;
  const techHits = (lab.techs || []).filter(t => {
    const tc = conceptsFromText(t.name);
    return tc.some(id => matched.includes(id));
  }).length;
  const ev = Math.min(100, Math.round(10 + Math.min(pats, 4) * 12 + Math.min(projs, 2) * 10 + techHits * 9));

  /* 종합 적합도 (1~100) */
  let total = Math.round(0.45 * kw + 0.25 * dom + 0.18 * trlScore + 0.12 * ev);
  if (matched.length === 0) total = Math.min(total, 38);
  if (matched.length >= 4) total = Math.min(100, total + 3);
  total = Math.max(1, Math.min(100, total));

  return {
    lab, total, kw, dom, trl: trlScore, ev,
    trlValue: trl, band,
    matched,
    matchedLabels: labels(matched),
    techHits, pats, projs,
    grade: gradeOf(total)
  };
}

function gradeOf(score) {
  if (score >= 85) return { key: "s", label: "S · 전략적 적합" };
  if (score >= 70) return { key: "a", label: "A · 우선 검토" };
  if (score >= 55) return { key: "b", label: "B · 탐색 후보" };
  if (score >= 40) return { key: "c", label: "C · 참고" };
  return { key: "d", label: "D · 적합도 낮음" };
}

function rankLabs(input, pool) {
  return (pool || allLabs())
    .map(lab => scoreMatch(input, lab))
    .sort((a, b) => b.total - a.total);
}

function reasonFor(result, input) {
  const lab = result.lab;
  const kws = result.matchedLabels.slice(0, 4).join("·");
  const typeLabel = (DISCLOSURE_TYPES[input.type] || {}).label || "공시";
  const topTech = (lab.techs || [])[0];
  if (!result.matched.length) {
    return `${input.company || "입력하신 신사업"} 내용과 겹치는 기술 키워드가 확인되지 않았습니다. 인접 분야(${SECTORS[lab.sectors[0]].label}) 연구실로 참고 수준의 후보입니다.`;
  }
  return `「${kws}」 키워드가 ${lab.name}의 연구 주제와 직접 겹칩니다. ` +
    `${typeLabel} 단계와 연구실 대표 기술 TRL ${result.trlValue}${topTech ? `(${topTech.name})` : ""}이 맞물려 ` +
    `사업화 검토가 가능한 수준이며, 보유 특허 ${result.pats}건·수행 과제 ${result.projs}건으로 1차 기술 검토를 바로 진행할 수 있습니다.`;
}

/* ---------------- 공통 UI ---------------- */
let toastTimer = null;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  el.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("is-on");
    setTimeout(() => { el.hidden = true; }, 220);
  }, 2600);
}

function openModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.hidden = false;
  document.body.classList.add("modal-open");
  const focusable = m.querySelector("input, select, textarea, button");
  if (focusable) setTimeout(() => focusable.focus({ preventScroll: true }), 40);
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.hidden = true;
  if (!$$(".modal:not([hidden])").length) document.body.classList.remove("modal-open");
}
function closeAllModals() {
  $$(".modal").forEach(m => { m.hidden = true; });
  document.body.classList.remove("modal-open");
}

document.addEventListener("click", (e) => {
  const closeBtn = e.target.closest("[data-close]");
  if (closeBtn) {
    const modal = closeBtn.closest(".modal");
    if (modal) closeModal(modal.id);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const open = $$(".modal:not([hidden])");
    if (open.length) closeModal(open[open.length - 1].id);
  }
});

function sectorTag(key) {
  const s = SECTORS[key];
  if (!s) return "";
  return `<span class="tag tag-sector" style="--tag:${s.color}">${s.label}</span>`;
}

/* ---------------- 스코어 링 ---------------- */
function ringSvg(score, size) {
  const r = 22, c = 2 * Math.PI * r;
  const dash = (score / 100) * c;
  const color = score >= 85 ? "#0F7A4D" : score >= 70 ? "#0A4DA2" : score >= 55 ? "#A2741B" : "#8A94A6";
  return `<span class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="${r}" fill="none" stroke="#E7ECF3" stroke-width="5"></circle>
      <circle cx="26" cy="26" r="${r}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"
        stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 26 26)"></circle>
    </svg>
    <b style="color:${color}">${score}</b>
  </span>`;
}

/* ---------------- 헤더 · 세션 ---------------- */
function renderSession() {
  const chip = $("#sessionChip");
  const guest = $("#guestActions");
  if (state.session) {
    chip.hidden = false;
    guest.hidden = true;
    $("#chipName").textContent = state.session.display;
    $("#chipRole").textContent = state.session.role === "company" ? "기업 담당자" : "KAIST 연구자";
    $("#dashboard").hidden = false;
  } else {
    chip.hidden = true;
    guest.hidden = false;
    $("#dashboard").hidden = true;
  }
}

function logout() {
  state.session = null;
  save(STORE.session, null);
  renderSession();
  toast("로그아웃되었습니다.");
  if (!$("#dashboard").hidden) $("#dashboard").hidden = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------------- 인증 ---------------- */
const DEMO = {
  company: {
    role: "company", email: "demo@company.kr", pw: "1234",
    name: "한빛머티리얼즈", market: "KOSDAQ", ticker: "123456",
    person: "김지훈", dept: "신사업전략팀 / 팀장",
    keywords: "HBM, 첨단패키징, 실리콘 음극재, 전고체"
  },
  researcher: {
    role: "researcher", email: "demo@kaist.ac.kr", pw: "1234",
    labId: "lab-hbm-pkg"
  }
};

function demoCompanyRecord() {
  return {
    id: "u-demo-company", role: "company", email: DEMO.company.email, pw: DEMO.company.pw,
    company: DEMO.company.name, market: DEMO.company.market, ticker: DEMO.company.ticker,
    person: DEMO.company.person, dept: DEMO.company.dept, demo: true,
    keywords: "HBM, 첨단패키징, 실리콘 음극재, 전고체"
  };
}
function demoResearcherRecord() {
  return {
    id: "u-demo-researcher", role: "researcher", email: DEMO.researcher.email, pw: DEMO.researcher.pw,
    labId: DEMO.researcher.labId, demo: true
  };
}

function findUser(email, pw) {
  const emailNorm = (email || "").trim().toLowerCase();
  const pool = state.users.slice();
  if (!pool.some(u => u.email === DEMO.company.email)) pool.push(demoCompanyRecord());
  if (!pool.some(u => u.email === DEMO.researcher.email)) pool.push(demoResearcherRecord());
  return pool.find(u => u.email === emailNorm && u.pw === pw) || null;
}

function startSession(user) {
  const display = user.role === "company"
    ? `${user.company} · ${user.person}`
    : `${labById(user.labId) ? labById(user.labId).name : "KAIST 연구실"} · ${labById(user.labId) ? labById(user.labId).pi : ""}`;
  state.session = { role: user.role, email: user.email, display, userId: user.id, labId: user.labId || null };
  save(STORE.session, state.session);
  renderSession();
}

function labById(id) {
  return allLabs().find(l => l.id === id);
}

/* 인증 모달 상태 */
const authUI = { side: "company", mode: "login" };

function setAuthSide(side) {
  authUI.side = side;
  $$("#authSide .seg").forEach(b => {
    const on = b.dataset.side === side;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  $$("[data-side-panel]").forEach(p => {
    p.hidden = p.dataset.sidePanel !== side;
  });
  $("#demoCred").textContent = side === "company"
    ? "기업 체험 · demo@company.kr / 1234"
    : "연구자 체험 · demo@kaist.ac.kr / 1234";
  $$("#loginError, #signupError").forEach(e => { e.hidden = true; });
}

function setAuthMode(mode) {
  authUI.mode = mode;
  $$(".mode-tab").forEach(b => b.classList.toggle("is-active", b.dataset.mode === mode));
  $("#loginForm").hidden = mode !== "login";
  $("#signupForm").hidden = mode !== "signup";
  $("#authTitle").textContent = mode === "login" ? "Open Innovation Members · 로그인" : "Open Innovation Members · 가입";
}

function openAuth(mode, side) {
  setAuthSide(side || authUI.side);
  setAuthMode(mode || "login");
  openModal("authModal");
}

function showError(el, msg) {
  el.textContent = msg;
  el.hidden = false;
}

/* 로그인 */
$("#loginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = $("#loginEmail").value.trim();
  const pw = $("#loginPw").value;
  const err = $("#loginError");
  err.hidden = true;
  if (!email || !pw) return showError(err, "이메일과 비밀번호를 입력해 주세요.");
  const user = findUser(email, pw);
  if (!user) return showError(err, "일치하는 계정이 없습니다. 데모 계정을 쓰거나 새로 가입해 주세요.");
  startSession(user);
  closeModal("authModal");
  openDashboard();
  toast("로그인되었습니다.");
});

/* 회원가입 */
$("#signupForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const err = $("#signupError");
  err.hidden = true;
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const side = authUI.side;

  if (side === "company") {
    const company = $("#suCoName").value.trim();
    const market = $("#suCoMarket").value;
    const ticker = $("#suCoTicker").value.trim();
    const person = $("#suCoPerson").value.trim();
    const dept = $("#suCoDept").value.trim();
    const email = $("#suCoEmail").value.trim().toLowerCase();
    const keywords = $("#suCoKw").value.trim();
    const pw = $("#suCoPw").value;
    const pw2 = $("#suCoPw2").value;
    if (!company) return showError(err, "회사명을 입력해 주세요.");
    if (!person) return showError(err, "담당자명을 입력해 주세요.");
    if (!emailPattern.test(email)) return showError(err, "회사 이메일을 정확히 입력해 주세요.");
    if (pw.length < 4) return showError(err, "비밀번호는 4자 이상으로 입력해 주세요.");
    if (pw !== pw2) return showError(err, "비밀번호가 일치하지 않습니다.");
    if (market !== "비상장" && !/^\d{6}$/.test(ticker)) return showError(err, "코스피·코스닥은 6자리 종목코드를 입력해 주세요.");
    if (state.users.some(u => u.email === email)) return showError(err, "이미 가입된 이메일입니다. 로그인해 주세요.");

    const user = {
      id: "u-" + Date.now(), role: "company", company, market, ticker, person, dept, email, keywords, pw,
      createdAt: new Date().toISOString()
    };
    state.users.push(user);
    save(STORE.users, state.users);
    startSession(user);
    closeModal("authModal");
    openDashboard();
    toast(`${company} 담당자 계정으로 가입되었습니다.`);
    return;
  }

  /* researcher */
  const labName = $("#suLabName").value.trim();
  const dept = $("#suLabDept").value.trim();
  const pi = $("#suLabPi").value.trim();
  const email = $("#suLabEmail").value.trim().toLowerCase();
  const keywords = $("#suLabKw").value.trim();
  const patRaw = $("#suLabPat").value.trim();
  const trl = Number($("#suLabTrl").value);
  const pw = $("#suLabPw").value;
  if (!labName) return showError(err, "연구실명(Lab)을 입력해 주세요.");
  if (!dept) return showError(err, "학과/전공을 입력해 주세요.");
  if (!pi) return showError(err, "연구책임자명을 입력해 주세요.");
  if (!emailPattern.test(email)) return showError(err, "이메일을 정확히 입력해 주세요.");
  if (pw.length < 4) return showError(err, "비밀번호는 4자 이상으로 입력해 주세요.");
  if (state.users.some(u => u.email === email)) return showError(err, "이미 가입된 이메일입니다. 로그인해 주세요.");
  if (!keywords) return showError(err, "보유 특허·기술이전 가능 분야를 한 개 이상 적어 주세요. 매칭에 사용됩니다.");

  const concepts = conceptsFromText(keywords + " " + labName + " " + patRaw);
  const sectors = sectorsFromConcepts(concepts);
  const patents = patRaw
    ? patRaw.split(/[,;]/).map(s => s.trim()).filter(Boolean).map(s => {
        const m = s.match(/^(10-[\d-]+)\s*(?:\((출원|등록)\))?/);
        return { no: m ? m[1] : s, kind: m && m[2] ? m[2] : "출원", title: m ? "가입 시 등록한 대표 특허" : s };
      })
    : [{ no: "10-2025-00" + String(Math.floor(1000 + Math.random() * 8999)), kind: "출원", title: "가입 시 등록한 대표 특허" }];

  const lab = {
    id: "lab-" + Date.now(),
    name: labName,
    dept,
    pi,
    email,
    sectors: sectors.length ? sectors : ["materials"],
    concepts,
    trl,
    summary: `${dept} ${labName}은(는) ${keywords} 분야의 연구·기술이전을 희망합니다.`,
    patents,
    projects: [],
    techs: [{ name: keywords.split(",")[0].trim(), trl, mode: "기술이전(라이선싱)", note: "가입 시 등록" }],
    custom: true
  };
  state.customLabs.push(lab);
  save(STORE.customLabs, state.customLabs);

  const user = {
    id: "u-" + Date.now(), role: "researcher", labId: lab.id, email, pw, pi, dept,
    createdAt: new Date().toISOString()
  };
  state.users.push(user);
  save(STORE.users, state.users);

  // 매칭 후보 목록 즉시 반영
  rebuildDynamicPanels();
  startSession(user);
  closeModal("authModal");
  openDashboard();
  toast("연구실이 등록되어 매칭 후보에 바로 반영되었습니다.");
});

/* 원클릭 체험 로그인 */
function demoLogin(role) {
  const user = role === "company" ? demoCompanyRecord() : demoResearcherRecord();
  startSession(user);
  closeModal("authModal");
  closeMobileNav();
  openDashboard();
  toast(role === "company" ? "기업 담당자 체험 계정으로 로그인했습니다." : "KAIST 연구자 체험 계정으로 로그인했습니다.");
}

/* ---------------- 대시보드 ---------------- */
function openDashboard() {
  const dash = $("#dashboard");
  dash.hidden = false;
  renderDashboard();
  dash.scrollIntoView({ behavior: "smooth", block: "start" });
}

function requestRows(list) {
  if (!list.length) return `<tr><td colspan="5" class="td-empty">아직 신청한 연결 요청이 없습니다. 매칭 결과에서 ‘연결 신청’을 눌러 보세요.</td></tr>`;
  return list.map(r => {
    const d = new Date(r.createdAt);
    const date = isNaN(d) ? "—" : `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
    return `<tr>
      <td><b>${escapeHtml(r.no)}</b><br><span class="td-sub">${date}</span></td>
      <td>${escapeHtml(r.targetName)}<br><span class="td-sub">${escapeHtml(r.targetMeta || "")}</span></td>
      <td>${r.collabs.map(c => `<span class="tag tag-collab">${escapeHtml(c)}</span>`).join(" ")}</td>
      <td>${escapeHtml(r.wantDate || "일정 조율")}${r.slot ? `<br><span class="td-sub">${escapeHtml(r.slot)}</span>` : ""}</td>
      <td><span class="status-pill">${escapeHtml(r.mailStatus === "sent" ? "접수 · 메일 전송" : r.mailStatus === "activation" ? "접수 · 활성화 대기" : r.mailStatus === "pending" ? "접수 · 전송 확인 지연" : r.mailStatus === "error" ? "접수 · 메일 미전송" : (r.status || "접수 완료"))}</span></td>
    </tr>`;
  }).join("");
}

function renderDashboard() {
  const s = state.session;
  if (!s) return;
  const mine = state.requests.filter(r => r.email === s.email || r.applicantEmail === s.email);
  if (s.role === "company") {
    const user = state.users.find(u => u.id === s.userId) || demoCompanyRecord();
    const kws = (user.keywords || "").split(",").map(k => k.trim()).filter(Boolean);
    const input = {
      company: user.company,
      type: "purpose",
      trlBand: STAGE_BAND.pilot,
      text: kws.join(", "),
      concepts: conceptsFromText(kws.join(", ")),
      sectors: sectorsFromConcepts(conceptsFromText(kws.join(", ")))
    };
    const ranked = rankLabs(input).slice(0, 3);
    $("#dashEyebrow").textContent = "COMPANY DASHBOARD";
    $("#dashTitle").textContent = `${user.company} 담당자 대시보드`;
    $("#dashSub").textContent = `${user.market}${user.ticker ? " · " + user.ticker : ""} · ${user.person}${user.dept ? " (" + user.dept + ")" : ""}`;
    $("#dashContent").innerHTML = `
      <div class="dash-grid">
        <div class="card dash-profile">
          <h3>회사 · 담당자 정보</h3>
          <dl class="kv">
            <div><dt>회사명</dt><dd>${escapeHtml(user.company)}</dd></div>
            <div><dt>시장 구분</dt><dd>${escapeHtml(user.market)}${user.ticker ? " · " + escapeHtml(user.ticker) : ""}</dd></div>
            <div><dt>담당자</dt><dd>${escapeHtml(user.person)}${user.dept ? " · " + escapeHtml(user.dept) : ""}</dd></div>
            <div><dt>이메일</dt><dd>${escapeHtml(user.email)}</dd></div>
            <div><dt>관심 신사업</dt><dd>${kws.length ? kws.map(k => `<span class="tag">${escapeHtml(k)}</span>`).join(" ") : "미등록"}</dd></div>
          </dl>
          <p class="dash-note">관심 키워드를 바탕으로 적합도 상위 연구실을 자동 추천합니다.</p>
        </div>
        <div class="card dash-reco">
          <h3>관심 신사업 기준 추천 연구실</h3>
          ${ranked.map(r => `
            <button class="reco-row" type="button" data-connect-lab="${r.lab.id}" data-score="${r.total}">
              ${ringSvg(r.total, 46)}
              <span class="reco-body">
                <b>${escapeHtml(r.lab.name)}</b>
                <span>${escapeHtml(r.lab.dept)} · TRL ${r.trlValue} · ${r.grade.label}</span>
                <span class="reco-tags">${r.matchedLabels.slice(0, 4).map(t => `<i>${escapeHtml(t)}</i>`).join("")}</span>
              </span>
              <span class="reco-cta">연결 신청</span>
            </button>`).join("") || `<p class="muted">관심 키워드를 등록하면 추천이 표시됩니다.</p>`}
        </div>
      </div>
      <div class="card dash-table">
        <div class="dash-table-head"><h3>내 신청 이력</h3><span class="count-pill">${mine.length}건</span></div>
        <div class="table-scroll">
          <table class="req-table">
            <thead><tr><th>접수번호</th><th>연결 대상</th><th>협력 형태</th><th>희망 일정</th><th>상태</th></tr></thead>
            <tbody>${requestRows(mine)}</tbody>
          </table>
        </div>
      </div>`;
    return;
  }

  /* researcher */
  const lab = labById(s.labId) || allLabs()[0];
  const ranked = DISCLOSURES.map(d => {
    const input = {
      company: d.company, type: d.type, trlBand: (DISCLOSURE_TYPES[d.type] || {}).trlBand,
      text: d.title + " " + d.summary, concepts: d.concepts, sectors: [d.sector]
    };
    const r = scoreMatch(input, lab);
    return { ...r, disclosure: d };
  }).sort((a, b) => b.total - a.total).slice(0, 4);

  $("#dashEyebrow").textContent = "RESEARCHER DASHBOARD";
  $("#dashTitle").textContent = `${lab.name} 대시보드`;
  $("#dashSub").textContent = `${lab.dept} · 연구책임자 ${lab.pi} · ${lab.email}${lab.custom ? " · 가입 시 등록한 연구실(매칭 반영됨)" : ""}`;
  $("#dashContent").innerHTML = `
    <div class="dash-grid">
      <div class="card dash-profile">
        <h3>연구실 · 기술 정보</h3>
        <dl class="kv">
          <div><dt>연구실</dt><dd>${escapeHtml(lab.name)}</dd></div>
          <div><dt>학과</dt><dd>${escapeHtml(lab.dept)}</dd></div>
          <div><dt>연구책임자</dt><dd>${escapeHtml(lab.pi)}</dd></div>
          <div><dt>대표 TRL</dt><dd>TRL ${labBestTrl(lab)}</dd></div>
          <div><dt>보유 특허</dt><dd>${(lab.patents || []).length}건 · 수행 과제 ${(lab.projects || []).length}건</dd></div>
          <div><dt>핵심 기술</dt><dd>${(lab.concepts || []).slice(0, 6).map(c => `<span class="tag">${escapeHtml(CONCEPT_MAP[c] ? CONCEPT_MAP[c].label : c)}</span>`).join(" ")}</dd></div>
        </dl>
        <p class="dash-note">${escapeHtml(lab.summary || "")}</p>
      </div>
      <div class="card dash-reco">
        <h3>우리 연구실과 적합도 높은 최신 공시</h3>
        ${ranked.map(r => `
          <button class="reco-row" type="button" data-open-disclosure="${r.disclosure.id}">
            ${ringSvg(r.total, 46)}
            <span class="reco-body">
              <b>${escapeHtml(r.disclosure.company)}</b>
              <span>${escapeHtml(r.disclosure.title)}</span>
              <span class="reco-tags">${r.matchedLabels.slice(0, 4).map(t => `<i>${escapeHtml(t)}</i>`).join("")}</span>
            </span>
            <span class="reco-cta">공시 보기</span>
          </button>`).join("")}
      </div>
    </div>
    <div class="card dash-table">
      <div class="dash-table-head"><h3>내 연구실 관련 신청 이력</h3><span class="count-pill">${mine.length}건</span></div>
      <div class="table-scroll">
        <table class="req-table">
          <thead><tr><th>접수번호</th><th>연결 대상</th><th>협력 형태</th><th>희망 일정</th><th>상태</th></tr></thead>
          <tbody>${requestRows(mine)}</tbody>
        </table>
      </div>
    </div>`;
}

/* ---------------- 공시 선택 ---------------- */
function buildCompanySelect() {
  const sel = $("#anCompany");
  const groups = {};
  DISCLOSURES.forEach(d => {
    const key = `${d.company} (${d.ticker} · ${d.market})`;
    (groups[key] = groups[key] || []).push(d);
  });
  sel.innerHTML = `<option value="">직접 입력 (아래에 신사업 내용 작성)</option>` +
    Object.keys(groups).map(k => `<optgroup label="${escapeHtml(k)}">` +
      groups[k].map(d => `<option value="${d.id}">${escapeHtml(d.title)}</option>`).join("") +
      `</optgroup>`).join("");
}

function disclosureById(id) { return DISCLOSURES.find(d => d.id === id); }

function fillAnalyzerFromDisclosure(d) {
  $("#anType").value = d.type;
  $("#anText").value = `${d.title}. ${d.summary}`;
  $("#anKeywords").value = d.concepts.map(c => CONCEPT_MAP[c].label).join(", ");
  $("#anCompanyHint").textContent = `${d.company} · ${d.market}(${d.ticker}) · ${d.date} 공시 (예시)`;
}

/* ---------------- 실시간 분석기 ---------------- */
function runAnalysis() {
  const errEl = $("#anError");
  errEl.hidden = true;
  const selectedId = $("#anCompany").value;
  const type = $("#anType").value;
  const stage = $("#anStage").value;
  const text = $("#anText").value.trim();
  const kwRaw = $("#anKeywords").value.trim();

  if (!selectedId && !text) {
    showError(errEl, "기업 공시를 선택하거나 신사업 · 공시 내용을 입력해 주세요.");
    return;
  }

  const d = selectedId ? disclosureById(selectedId) : null;
  const conceptSet = new Set();
  if (d) d.concepts.forEach(c => conceptSet.add(c));
  conceptsFromText(text).forEach(c => conceptSet.add(c));
  conceptsFromText(kwRaw).forEach(c => conceptSet.add(c));
  const concepts = Array.from(conceptSet);

  if (!concepts.length) {
    showError(errEl, "입력한 내용에서 기술 키워드를 찾지 못했습니다. 예) HBM, 전고체 배터리, ADC, 휴머노이드, SMR, PQC 처럼 기술 용어를 포함해 주세요.");
    return;
  }

  const sectors = [];
  if (d) sectors.push(d.sector);
  sectorsFromConcepts(concepts).forEach(s => { if (!sectors.includes(s)) sectors.push(s); });

  const input = {
    company: d ? d.company : "직접 입력 기업",
    type, trlBand: STAGE_BAND[stage], stage,
    text, concepts, sectors,
    disclosureId: d ? d.id : null
  };

  const ranked = rankLabs(input);
  const top = ranked[0];
  state.analyzerLabId = top.lab.id;
  state.lastInput = input;
  hide("resultEmpty");
  show("resultBody");
  renderResult(top, ranked.slice(1, 4), input);
  save(STORE.lastAnalysis, {
    company: input.company, type, stage, concepts: concepts.slice(0, 24),
    top: { lab: top.lab.id, score: top.total }, at: Date.now()
  });
  $("#resultCard").classList.add("is-live");
  if (window.matchMedia("(max-width: 980px)").matches) {
    $("#resultCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function show(id) { const el = document.getElementById(id); if (el) el.hidden = false; }
function hide(id) { const el = document.getElementById(id); if (el) el.hidden = true; }

function renderResult(top, runners, input) {
  const g = $("#gaugeFill");
  const C = 2 * Math.PI * 66;
  g.style.strokeDasharray = `${((top.total / 100) * C).toFixed(1)} ${C.toFixed(1)}`;
  g.style.stroke = top.total >= 85 ? "#0F7A4D" : top.total >= 70 ? "#0A4DA2" : top.total >= 55 ? "#A2741B" : "#8A94A6";
  $("#gaugeScore").textContent = top.total;

  const gradeEl = $("#resultGrade");
  gradeEl.textContent = top.grade.label;
  gradeEl.className = `grade grade-${top.grade.key}`;

  $("#resultLabName").textContent = top.lab.name;
  $("#resultLabMeta").textContent = `${top.lab.dept} · 연구책임자 ${top.lab.pi} · 대표 TRL ${top.trlValue} · ${top.lab.sectors.map(s => SECTORS[s].label).join("/")}`;
  $("#mSim").textContent = top.kw + "%";
  $("#mTrl").textContent = "TRL " + top.trlValue;
  $("#mPat").textContent = top.pats + "건";
  $("#mProj").textContent = top.projs + "건";

  [["sKw", "bKw", top.kw], ["sTrl", "bTrl", top.trl], ["sDom", "bDom", top.dom], ["sEv", "bEv", top.ev]].forEach(([s, b, v]) => {
    $("#" + s).textContent = v;
    $("#" + b).style.width = v + "%";
  });

  $("#tagList").innerHTML = top.matchedLabels.length
    ? top.matchedLabels.map(t => `<span class="tag tag-match">${escapeHtml(t)}</span>`).join("")
    : `<span class="muted">직접 일치하는 키워드가 없습니다 (도메인 인접 후보)</span>`;

  $("#reasonText").textContent = reasonFor(top, input);

  /* 근거: 매칭 키워드가 포함된 특허·기술 */
  const evItems = [];
  (top.lab.patents || []).forEach(p => {
    const pc = conceptsFromText(p.title);
    if (pc.some(c => top.matched.includes(c)) || evItems.length < 1)
      evItems.push(`<li><span class="ev-kind">특허 ${p.kind}</span><b>${escapeHtml(p.no)}</b> ${escapeHtml(p.title)}</li>`);
  });
  (top.lab.techs || []).forEach(t => {
    const tc = conceptsFromText(t.name);
    if (tc.some(c => top.matched.includes(c)))
      evItems.push(`<li><span class="ev-kind">이전기술 TRL ${t.trl}</span><b>${escapeHtml(t.name)}</b> ${escapeHtml(t.mode)}</li>`);
  });
  (top.lab.projects || []).slice(0, 1).forEach(p => {
    evItems.push(`<li><span class="ev-kind">연구과제</span><b>${escapeHtml(p.name)}</b> ${escapeHtml(p.funder)} · ${escapeHtml(p.period)}</li>`);
  });
  $("#evidenceList").innerHTML = evItems.length ? `<p class="block-label">매칭 근거</p><ul class="ev-list">${evItems.slice(0, 4).join("")}</ul>` : "";

  $("#runnerList").innerHTML = runners.map(r => `
    <div class="runner">
      ${ringSvg(r.total, 40)}
      <div class="runner-body">
        <b>${escapeHtml(r.lab.name)}</b>
        <span>${r.grade.label} · ${escapeHtml(r.matchedLabels.slice(0, 3).join(" · ") || "키워드 일치 없음")}</span>
      </div>
      <button class="btn btn-outline btn-xs" type="button" data-connect-lab="${r.lab.id}">연결</button>
    </div>`).join("");
}

$("#anCompany").addEventListener("change", (e) => {
  const d = disclosureById(e.target.value);
  if (d) fillAnalyzerFromDisclosure(d);
  else {
    $("#anCompanyHint").textContent = "코스피·코스닥 상장사 DART 신사업 공시 예시에서 선택하거나, 직접 입력하세요.";
  }
});

$("#analyzerForm").addEventListener("submit", (e) => {
  e.preventDefault();
  runAnalysis();
});

$("#btnAnalyzeReset").addEventListener("click", () => {
  $("#anCompany").value = "";
  $("#anType").value = "purpose";
  $("#anStage").value = "pilot";
  $("#anText").value = "";
  $("#anKeywords").value = "";
  $("#anCompanyHint").textContent = "코스피·코스닥 상장사 DART 신사업 공시 예시에서 선택하거나, 직접 입력하세요.";
  $("#anError").hidden = true;
  hide("resultBody");
  show("resultEmpty");
  $("#resultCard").classList.remove("is-live");
  state.analyzerLabId = null;
});

$("#btnConnectFromResult").addEventListener("click", () => {
  const lab = labById(state.analyzerLabId);
  if (lab) openConnect({ type: "lab", id: lab.id, name: lab.name, meta: `${lab.dept} · 연구책임자 ${lab.pi}`, score: $("#gaugeScore").textContent });
});

$("#btnViewLab").addEventListener("click", () => {
  const lab = labById(state.analyzerLabId);
  if (lab) openLabModal(lab);
});

/* ---------------- 매칭 보드 ---------------- */
function renderBoardFilters() {
  const sectorKeys = Array.from(new Set(DISCLOSURES.map(d => d.sector)));
  $("#sectorFilters").innerHTML = `<button class="chip is-active" type="button" data-sector="all">전 산업</button>` +
    sectorKeys.map(s => `<button class="chip" type="button" data-sector="${s}">${SECTORS[s].label}</button>`).join("");

  $("#labSectorFilters").innerHTML = `<button class="chip is-active" type="button" data-sector="all">전체</button>` +
    sectorKeys.map(s => `<button class="chip" type="button" data-sector="${s}">${SECTORS[s].label}</button>`).join("");
}

function filteredDisclosures() {
  return DISCLOSURES.filter(d => {
    if (state.boardMarket !== "all" && d.market !== state.boardMarket) return false;
    if (state.boardSector !== "all" && d.sector !== state.boardSector) return false;
    if (state.boardQuery) {
      const q = state.boardQuery.toLowerCase();
      const hay = (d.company + " " + d.title + " " + d.summary + " " + d.concepts.map(c => CONCEPT_MAP[c].label).join(" ")).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderBoard() {
  const list = $("#boardList");
  const items = filteredDisclosures();
  if (!items.length) {
    list.innerHTML = `<p class="muted pad">조건에 맞는 공시가 없습니다.</p>`;
    $("#boardDetail").innerHTML = `<p class="muted pad">다른 필터를 선택해 주세요.</p>`;
    return;
  }
  if (!state.selectedDisclosureId || !items.some(d => d.id === state.selectedDisclosureId)) {
    state.selectedDisclosureId = items[0].id;
  }
  list.innerHTML = `
    <p class="board-list-head">공시 ${items.length}건 <span>· 선택하면 적합도 순 연구실이 표시됩니다</span></p>
    <div class="board-items">
    ${items.map(d => `
      <button class="board-item ${d.id === state.selectedDisclosureId ? "is-active" : ""}" type="button" data-open-disclosure="${d.id}">
        <span class="bi-top">
          <span class="bi-company">${escapeHtml(d.company)}</span>
          <span class="bi-market ${d.market === "KOSPI" ? "kospi" : "kosdaq"}">${d.market}</span>
          <span class="bi-ticker">${escapeHtml(d.ticker)}</span>
        </span>
        <span class="bi-title">${escapeHtml(d.title)}</span>
        <span class="bi-bottom">
          ${sectorTag(d.sector)}
          <span class="bi-type">${(DISCLOSURE_TYPES[d.type] || {}).label || ""}</span>
          <span class="bi-date">${escapeHtml(d.date)}</span>
        </span>
      </button>`).join("")}
    </div>`;
  renderBoardDetail(disclosureById(state.selectedDisclosureId));
}

function renderBoardDetail(d) {
  if (!d) return;
  const input = {
    company: d.company, type: d.type, trlBand: (DISCLOSURE_TYPES[d.type] || {}).trlBand,
    text: d.title + " " + d.summary, concepts: d.concepts, sectors: [d.sector]
  };
  const ranked = rankLabs(input).slice(0, 4);
  $("#boardDetail").innerHTML = `
    <div class="bd-head">
      <span class="bd-company">${escapeHtml(d.company)} <i>${escapeHtml(d.ticker)} · ${d.market}</i></span>
      <span class="bd-date">${escapeHtml(d.date)} 공시 (예시)</span>
    </div>
    <h3 class="bd-title">${escapeHtml(d.title)}</h3>
    <p class="bd-summary">${escapeHtml(d.summary)}</p>
    <div class="bd-tags">
      ${d.concepts.map(c => `<span class="tag tag-match">${escapeHtml(CONCEPT_MAP[c].label)}</span>`).join("")}
    </div>
    <div class="bd-meta">
      <span>공시 유형 <b>${(DISCLOSURE_TYPES[d.type] || {}).label || "-"}</b></span>
      <span>산업 <b>${SECTORS[d.sector].label}</b></span>
      <span>요구 TRL <b>${(DISCLOSURE_TYPES[d.type] || { trlBand: [5, 8] }).trlBand.join("~")}</b></span>
    </div>
    <p class="bd-note">적합도 = 기술 키워드 유사도 45% + 산업 도메인 시너지 25% + 사업화·TRL 적합도 18% + 기술 근거 12% (1~100점)</p>
    <div class="bd-labs">
      ${ranked.map((r, i) => `
        <article class="match-card">
          <div class="mc-head">
            ${ringSvg(r.total, 52)}
            <div class="mc-title">
              <span class="mc-rank">${i === 0 ? "최상위 추천" : "후보 " + (i + 1)}</span>
              <b>${escapeHtml(r.lab.name)}</b>
              <span>${escapeHtml(r.lab.dept)} · ${r.lab.pi} · TRL ${r.trlValue}</span>
            </div>
            <span class="grade grade-${r.grade.key}">${r.grade.label.split(" · ")[0]}</span>
          </div>
          <div class="mc-bars">
            <span>키워드 <i><em style="width:${r.kw}%"></em></i><b>${r.kw}</b></span>
            <span>TL 적합 <i><em style="width:${r.trl}%"></em></i><b>${r.trl}</b></span>
            <span>도메인 <i><em style="width:${r.dom}%"></em></i><b>${r.dom}</b></span>
          </div>
          <div class="mc-tags">${r.matchedLabels.slice(0, 5).map(t => `<span>${escapeHtml(t)}</span>`).join("") || `<span class="muted">키워드 일치 없음</span>`}</div>
          <p class="mc-reason">${escapeHtml(reasonFor(r, input))}</p>
          <div class="mc-actions">
            <button class="btn btn-primary btn-sm" type="button" data-connect-lab="${r.lab.id}" data-score="${r.total}">연결 신청</button>
            <button class="btn btn-ghost btn-sm" type="button" data-lab-detail="${r.lab.id}">상세</button>
          </div>
        </article>`).join("")}
    </div>`;
}

$("#boardList").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-open-disclosure]");
  if (!btn) return;
  state.selectedDisclosureId = btn.dataset.openDisclosure;
  $$("#boardList .board-item").forEach(b => b.classList.toggle("is-active", b.dataset.openDisclosure === state.selectedDisclosureId));
  renderBoardDetail(disclosureById(state.selectedDisclosureId));
});

$("#marketFilters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-market]");
  if (!b) return;
  state.boardMarket = b.dataset.market;
  $$("#marketFilters .chip").forEach(c => c.classList.toggle("is-active", c === b));
  renderBoard();
});
$("#sectorFilters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sector]");
  if (!b) return;
  state.boardSector = b.dataset.sector;
  $$("#sectorFilters .chip").forEach(c => c.classList.toggle("is-active", c === b));
  renderBoard();
});
$("#boardSearch").addEventListener("input", (e) => {
  state.boardQuery = e.target.value.trim();
  renderBoard();
});

/* ---------------- 연구실 카탈로그 ---------------- */
function renderLabs() {
  const grid = $("#labGrid");
  const q = state.labQuery.toLowerCase();
  const items = allLabs().filter(lab => {
    if (state.labSector !== "all" && !lab.sectors.includes(state.labSector)) return false;
    if (q) {
      const hay = [lab.name, lab.dept, lab.pi, lab.summary, (lab.techs || []).map(t => t.name).join(" "), (lab.patents || []).map(p => p.title).join(" ")].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  $("#labEmpty").hidden = items.length > 0;
  grid.innerHTML = items.map(lab => `
    <article class="lab-card">
      <div class="lc-top">
        <span class="lc-sectors">${lab.sectors.map(s => sectorTag(s)).join("")}</span>
        <span class="lc-trl">TRL ${labBestTrl(lab)}</span>
      </div>
      <h3>${escapeHtml(lab.name)}${lab.custom ? ` <span class="badge-new">NEW</span>` : ""}</h3>
      <p class="lc-pi">${escapeHtml(lab.dept)} · ${escapeHtml(lab.pi)}</p>
      <p class="lc-summary">${escapeHtml(lab.summary)}</p>
      <div class="lc-tags">${(lab.concepts || []).slice(0, 5).map(c => `<span>${escapeHtml(CONCEPT_MAP[c] ? CONCEPT_MAP[c].label : c)}</span>`).join("")}</div>
      <div class="lc-stats">
        <span><b>${(lab.patents || []).length}</b> 특허</span>
        <span><b>${(lab.projects || []).length}</b> 과제</span>
        <span><b>${(lab.techs || []).length}</b> 이전기술</span>
      </div>
      <div class="lc-actions">
        <button class="btn btn-outline btn-sm" type="button" data-lab-detail="${lab.id}">기술 상세</button>
        <button class="btn btn-primary btn-sm" type="button" data-connect-lab="${lab.id}">연결 신청</button>
      </div>
    </article>`).join("");
}

$("#labSectorFilters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sector]");
  if (!b) return;
  state.labSector = b.dataset.sector;
  $$("#labSectorFilters .chip").forEach(c => c.classList.toggle("is-active", c === b));
  renderLabs();
});
$("#labSearch").addEventListener("input", (e) => {
  state.labQuery = e.target.value.trim();
  renderLabs();
});

/* 연구실 상세 모달 */
function openLabModal(lab) {
  $("#labModalBody").innerHTML = `
    <div class="lab-modal-head">
      <div>
        <span class="lc-sectors">${lab.sectors.map(s => sectorTag(s)).join("")}</span>
        <h2 id="labModalTitle">${escapeHtml(lab.name)}</h2>
        <p>${escapeHtml(lab.dept)} · 연구책임자 ${escapeHtml(lab.pi)} · ${escapeHtml(lab.email)}</p>
      </div>
      <span class="trl-badge">대표 TRL ${labBestTrl(lab)}</span>
    </div>
    <p class="lab-modal-summary">${escapeHtml(lab.summary || "")}</p>

    <div class="lab-modal-grid">
      <section>
        <h4>보유 특허 (${(lab.patents || []).length})</h4>
        <ul class="patent-list">
          ${(lab.patents || []).map(p => `<li><span class="patent-no">${escapeHtml(p.no)}</span><span class="patent-kind">${escapeHtml(p.kind)}</span><p>${escapeHtml(p.title)}</p></li>`).join("") || `<li class="muted">등록된 특허가 없습니다.</li>`}
        </ul>
      </section>
      <section>
        <h4>수행 연구과제 (${(lab.projects || []).length})</h4>
        <ul class="proj-list">
          ${(lab.projects || []).map(p => `<li><b>${escapeHtml(p.name)}</b><span>${escapeHtml(p.funder)} · ${escapeHtml(p.period)} · ${escapeHtml(p.code)}</span></li>`).join("") || `<li class="muted">등록된 과제가 없습니다.</li>`}
        </ul>
      </section>
    </div>

    <section class="tech-section">
      <h4>이전 가능 기술</h4>
      <div class="tech-cards">
        ${(lab.techs || []).map(t => `
          <div class="tech-card">
            <div class="tc-head"><b>${escapeHtml(t.name)}</b><span class="trl-badge sm">TRL ${t.trl}</span></div>
            <p>${escapeHtml(t.mode)} · ${escapeHtml(t.note || "")}</p>
          </div>`).join("") || `<p class="muted">등록된 이전 기술이 없습니다.</p>`}
      </div>
    </section>

    <div class="lab-modal-actions">
      <button class="btn btn-primary" type="button" data-connect-lab="${lab.id}">이 연구실과 연결 신청</button>
      <button class="btn btn-ghost" type="button" data-close>닫기</button>
    </div>`;
  openModal("labModal");
}

/* ---------------- 연결 신청 ---------------- */
function openConnect(target) {
  state.connectTarget = target;
  const t = $("#connectTarget");
  if (target.type === "lab") {
    t.innerHTML = `<div class="ct-row">
      <span class="ct-label">연결 대상 · KAIST 연구실</span>
      <b>${escapeHtml(target.name)}</b>
      <span>${escapeHtml(target.meta || "")}</span>
      ${target.score ? `<span class="ct-score">적합도 ${escapeHtml(String(target.score))}점</span>` : ""}
    </div>`;
  } else {
    t.innerHTML = `<div class="ct-row">
      <span class="ct-label">연결 대상 · 기업</span>
      <b>${escapeHtml(target.name)}</b>
      <span>${escapeHtml(target.meta || "")}</span>
    </div>`;
  }
  // 로그인 정보 프리필
  if (state.session && !$("#cnEmail").value) {
    let user = state.users.find(u => u.id === state.session.userId);
    if (!user && state.session.role === "company") user = demoCompanyRecord();
    $("#cnEmail").value = state.session.email || (user ? user.email : "");
    if (state.session.role === "company" && user) {
      $("#cnName").value = user.person || "";
      $("#cnOrg").value = `${user.company}${user.dept ? " " + user.dept : ""}`;
    } else {
      const lab = labById(state.session.labId);
      if (lab) {
        $("#cnName").value = lab.pi || "";
        $("#cnOrg").value = `KAIST ${lab.dept} · ${lab.name}`;
      }
    }
  }
  $("#connectError").hidden = true;
  openModal("connectModal");
}

function buildRequestMessage(r) {
  const lines = [
    "[KAIST Open Innovation 플랫폼 · 연결 희망 신청]",
    "",
    `■ 접수번호: ${r.no}`,
    `■ 접수일시: ${r.createdAtLabel}`,
    `■ 연결 대상: ${r.targetName}${r.targetMeta ? " (" + r.targetMeta + ")" : ""}`,
    r.score ? `■ 매칭 적합도: ${r.score}점` : null,
    r.sourceDisclosure ? `■ 관련 공시: ${r.sourceDisclosure}` : null,
    "",
    `■ 신청자: ${r.name}`,
    r.org ? `■ 소속/직책: ${r.org}` : null,
    `■ 회신 이메일: ${r.email}`,
    `■ 희망 협력 형태: ${r.collabs.join(", ")}`,
    `■ 희망 일정: ${r.wantDate || "일정 조율"}${r.slot ? " · " + r.slot : ""}`,
    "",
    "■ 요청 내용",
    r.memo || "(작성하지 않음)",
    "",
    "— 담당: KAIST 창업원 최명재 창업교수 (mj1234@kaist.ac.kr)"
  ];
  return lines.filter(Boolean).join("\n");
}

/* ---------------- 메일 전송 (FormSubmit AJAX + 보조 수단) ---------------- */
const FORMSUBMIT_ENDPOINT = "https://formsubmit.co/ajax/cmj6517@gmail.com";

function sideLabelFor(target) {
  if (state.session && state.session.role === "researcher") return "KAIST 연구자";
  if (target && target.type === "company") return "KAIST 연구자";
  return "기업 담당자";
}

/* mailto·Gmail 링크용 간결 본문 (URL 길이 제한 대비) */
function compactRequestMessage(r, memoLimit) {
  const memo = (r.memo || "").trim();
  const shortMemo = memo
    ? (memo.length > memoLimit ? memo.slice(0, memoLimit) + "…" : memo)
    : "(작성하지 않음)";
  return [
    "[KAIST Open Innovation 플랫폼 · 연결 희망 신청]",
    `■ 접수번호: ${r.no}`,
    `■ 신청 구분: ${r.side || "기업 담당자"}`,
    `■ 연결 대상: ${r.targetName}${r.targetMeta ? " (" + r.targetMeta + ")" : ""}`,
    r.score ? `■ 매칭 적합도: ${r.score}점` : null,
    `■ 신청자: ${r.name}${r.org ? " · " + r.org : ""}`,
    `■ 회신 이메일: ${r.email}${r.phone ? " / 연락처: " + r.phone : ""}`,
    `■ 희망 협력 형태: ${r.collabs.join(", ")}`,
    `■ 희망 일정: ${r.wantDate || "일정 조율"}${r.slot ? " · " + r.slot : ""}`,
    "",
    "■ 요청 내용",
    shortMemo,
    "",
    `— 담당: ${CONTACT.label} (${CONTACT.email})`
  ].filter(Boolean).join("\n");
}

/* mailto용 초간결 본문 (본문을 잘라 붙이지 않고 항목 단위로 줄임) */
function buildShortMessage(r) {
  const line = (label, value) => (value ? `${label}: ${value}` : null);
  const memo = (r.memo || "").trim();
  const base = [
    "[KAIST Open Innovation] 연결 희망 신청",
    line("접수번호", r.no),
    line("대상", r.targetName),
    line("신청자", [r.name, r.org].filter(Boolean).join(" · ")),
    line("회신", [r.email, r.phone].filter(Boolean).join(" / ")),
    line("협력", r.collabs.join(", ")),
    line("일정", `${r.wantDate || "일정 조율"}${r.slot ? " " + r.slot : ""}`)
  ].filter(Boolean).join("\n");
  const withMemo = memo ? `${base}\n요청: ${memo.length > 80 ? memo.slice(0, 80) + "…" : memo}` : base;
  const footer = "\n\n(전체 내용은 사이트 접수 확인서의 ‘신청 내용 전체 복사’로 보내 주세요)";
  // encoded 길이 기준으로 메모가 들어가면 포함, 넘으면 메모 없이 전송
  return encodeURIComponent(withMemo).length <= 1600 ? withMemo : base + footer;
}

/* 인코딩 기준 길이를 넘지 않게 줄임 (모바일 mailto·URL 한도 대비) */
function fitEncoded(text, maxEncoded) {
  if (encodeURIComponent(text).length <= maxEncoded) return text;
  const note = "\n\n…(전체 내용은 접수 확인서의 ‘신청 내용 전체 복사’로 보내 주세요)";
  let cut = text;
  while (cut.length > 0 && encodeURIComponent(cut + note).length > maxEncoded) {
    cut = cut.slice(0, Math.max(0, cut.length - 30));
  }
  return cut + note;
}

function buildMailLinks(r) {
  const subject = `[KAIST Open Innovation] 연결 신청 ${r.no}`;
  const mailtoBody = buildShortMessage(r);
  const gmailBody = fitEncoded(compactRequestMessage(r, 400), 3000);
  return {
    subject,
    mailtoHref: `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailtoBody)}`,
    gmailHref: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CONTACT.email)}&su=${encodeURIComponent(`[KAIST Open Innovation] 연결 희망 신청 · ${r.targetName} · ${r.name}`)}&body=${encodeURIComponent(gmailBody)}`
  };
}

/* FormSubmit로 보낼 접수 내역 */
function buildMailPayload(r) {
  const payload = {
    _subject: `[KAIST Open Innovation] 담당: 최명재 창업교수 (${CONTACT.email}) · 연결 신청 ${r.no}`,
    _template: "table",
    _captcha: "false",
    email: r.email,
    "담당": `KAIST 창업원 최명재 창업교수 (${CONTACT.email})`,
    "접수번호": r.no,
    "접수일시": r.createdAtLabel,
    "신청 구분": r.side || "기업 담당자",
    "기관·연구실명": r.targetName,
    "연결 대상 정보": r.targetMeta || "—",
    "매칭 점수": r.score ? `${r.score}점 / 100` : "산출 없음",
    "관련 공시": r.sourceDisclosure || "—",
    "신청자": r.name,
    "소속·직책": r.org || "—",
    "회신 이메일": r.email,
    "연락처": r.phone || "—",
    "희망 협력 형태": r.collabs.join(", "),
    "희망 일정": `${r.wantDate || "일정 조율"}${r.slot ? " · " + r.slot : ""}`,
    "상세 내용": r.memo || "(작성하지 않음)",
    "접수 페이지": "https://kaist-open-innovation.vercel.app",
    "접수 내용": buildRequestMessage(r)
  };
  return payload;
}

function setSendStatus(stateName, title, msg, opts) {
  const box = $("#sendStatus");
  if (!box) return;
  box.dataset.state = stateName;
  $("#sendStatusTitle").textContent = title;
  $("#sendStatusMsg").textContent = msg;
  $("#btnResend").hidden = !(opts && opts.retry);
}

let sendingReceipt = null;
async function sendReceiptMail(req) {
  req.mailStatus = "sending";
  save(STORE.requests, state.requests);
  if (!navigator.onLine) {
    req.mailStatus = "error";
    save(STORE.requests, state.requests);
    setSendStatus("warn", "오프라인 상태입니다",
      "인터넷 연결이 끊겨 자동 전송을 건너뛰었습니다. 연결된 뒤 ‘다시 전송’을 누르거나 아래 Gmail 웹 버튼으로 보내 주세요.",
      { retry: true });
    return;
  }
  setSendStatus("sending", "담당자 메일로 전송 중…", "신청 내역을 담당자 수신함으로 보내고 있습니다.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(FORMSUBMIT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(buildMailPayload(req)),
      signal: controller.signal
    });
    clearTimeout(timer);
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    const message = data && data.message ? String(data.message) : "";
    const ok = res.ok && data && (data.success === true || data.success === "true");
    if (!ok) {
      const needsActivation = /activat/i.test(message);
      const err = new Error(message || `HTTP ${res.status}`);
      err.needsActivation = needsActivation;
      throw err;
    }
    req.mailStatus = "sent";
    req.mailSentAt = new Date().toISOString();
    save(STORE.requests, state.requests);
    setSendStatus("ok", "담당자 메일로 전송 요청 완료",
      "FormSubmit을 통한 자동 전송이 접수되었습니다. 첫 전송이라면 담당자 수신함으로 온 FormSubmit 활성화 메일에서 ‘Activate Form’을 한 번 눌러 주세요. 활성화 전이거나 메일을 못 받으셨다면 아래 Gmail 웹 버튼으로도 같은 내용을 보내실 수 있습니다.");
    toast("신청 내역이 담당자 메일로 전송되었습니다.");
  } catch (err) {
    clearTimeout(timer);
    req.mailError = String(err && err.message || err);
    save(STORE.requests, state.requests);
    if (err && err.needsActivation) {
      req.mailStatus = "activation";
      save(STORE.requests, state.requests);
      setSendStatus("warn", "담당자 수신함에서 활성화가 필요합니다",
        "자동 전송 첫 1회라 담당자 수신함으로 FormSubmit 활성화 메일을 보냈습니다. 메일 안의 ‘Activate Form’을 한 번 누르면 이후 신청부터 자동 전송됩니다. 지금 이 신청은 아래 Gmail 웹 버튼으로 보내 주세요.",
        { retry: false });
      return;
    }
    const timedOut = err && (err.name === "AbortError" || /abort|timed out/i.test(String(err.message)));
    if (timedOut) {
      /* 요청은 전달됐을 수 있으므로 실패로 단정하지 않는다 */
      req.mailStatus = "pending";
      save(STORE.requests, state.requests);
      setSendStatus("warn", "전송 요청을 보냈습니다 · 응답 확인 지연",
        "FormSubmit 응답이 늦어 전송 결과를 바로 확인하지 못했습니다. 담당자 수신함에 도착했을 수 있으니 중복 발송을 피하려면 몇 분 기다려 주세요. 그 뒤에도 메일이 없을 때만 아래 Gmail 웹 버튼이나 메일 앱 버튼을 쓰시면 됩니다.",
        { retry: false });
      return;
    }
    req.mailStatus = "error";
    save(STORE.requests, state.requests);
    setSendStatus("error", "자동 전송이 완료되지 않았습니다",
      "신청은 정상 접수되었지만 자동 전송이 네트워크·메일 서비스 문제로 막혔습니다. 아래 Gmail 웹 버튼이나 메일 앱 버튼으로 보내 주세요.",
      { retry: true });
  } finally {
    sendingReceipt = null;
    if (!$("#dashboard").hidden) renderDashboard();
  }
}

$("#btnResend").addEventListener("click", () => {
  const req = state.lastReceipt;
  if (!req || sendingReceipt) return;
  sendingReceipt = req;
  sendReceiptMail(req);
});

/* 날짜 입력 자동 하이픈 (20261218 → 2026-12-18) */
$("#cnDate").addEventListener("input", (e) => {
  const d = e.target.value.replace(/[^0-9]/g, "").slice(0, 8);
  let out = d;
  if (d.length > 4) out = d.slice(0, 4) + "-" + d.slice(4);
  if (d.length > 6) out = d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6);
  e.target.value = out;
});

$("#connectForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const err = $("#connectError");
  err.hidden = true;
  const collabs = $$('input[name="collab"]:checked').map(i => i.value);
  const name = $("#cnName").value.trim();
  const email = $("#cnEmail").value.trim();
  const org = $("#cnOrg").value.trim();
  const wantDate = $("#cnDate").value;
  const slot = $("#cnSlot").value;
  const memo = $("#cnMemo").value.trim();
  const phone = $("#cnPhone").value.trim();

  if (!collabs.length) return showError(err, "희망 협력 형태를 한 가지 이상 선택해 주세요.");
  if (!name) return showError(err, "신청자명을 입력해 주세요.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(err, "회신 이메일을 정확히 입력해 주세요.");
  if (wantDate && !/^\d{4}-\d{2}-\d{2}$/.test(wantDate)) return showError(err, "희망 일정은 YYYY-MM-DD 형식으로 입력해 주세요. (예: 2026-12-18)");
  if (!state.connectTarget) return showError(err, "연결 대상이 선택되지 않았습니다. 매칭 결과에서 다시 시도해 주세요.");

  const now = new Date();
  const no = `KOI-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  const createdAtLabel = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const req = {
    no, createdAt: now.toISOString(), createdAtLabel,
    targetType: state.connectTarget.type,
    targetId: state.connectTarget.id,
    targetName: state.connectTarget.name,
    targetMeta: state.connectTarget.meta || "",
    score: state.connectTarget.score || null,
    sourceDisclosure: state.connectTarget.disclosure || null,
    name, email, org, collabs, wantDate, slot, memo, phone,
    side: sideLabelFor(state.connectTarget),
    status: "접수 완료", to: CONTACT.email
  };
  state.requests.unshift(req);
  save(STORE.requests, state.requests);
  state.lastReceipt = req;

  renderReceipt(req);
  closeModal("connectModal");
  openModal("receiptModal");
  if (!$("#dashboard").hidden) renderDashboard();
  $("#connectForm").reset();
  sendingReceipt = req;
  sendReceiptMail(req);
});

function renderReceipt(req) {
  const body = buildRequestMessage(req);
  const links = buildMailLinks(req);
  $("#btnMailto").href = links.mailtoHref;
  $("#btnGmail").href = links.gmailHref;
  $("#receiptNo").textContent = req.no;
  setSendStatus("sending", "담당자 메일로 전송 중…", "신청 내역을 담당자 수신함으로 보내고 있습니다.", { retry: false });
  $("#receiptBody").innerHTML = `
    <div class="rb-grid">
      <div><dt>연결 대상</dt><dd>${escapeHtml(req.targetName)}</dd></div>
      <div><dt>접수처</dt><dd>${escapeHtml(CONTACT.label)}</dd></div>
      <div><dt>신청 구분</dt><dd>${escapeHtml(req.side || "기업 담당자")}</dd></div>
      <div><dt>회신 이메일</dt><dd>${escapeHtml(req.email)}</dd></div>
      <div><dt>신청자</dt><dd>${escapeHtml(req.name)}${req.org ? " · " + escapeHtml(req.org) : ""}</dd></div>
      <div><dt>연락처</dt><dd>${escapeHtml(req.phone || "—")}</dd></div>
      <div class="full"><dt>협력 형태</dt><dd>${req.collabs.map(c => `<span class="tag tag-collab">${escapeHtml(c)}</span>`).join(" ") || "—"}</dd></div>
      <div class="full"><dt>희망 일정</dt><dd>${escapeHtml(req.wantDate || "일정 조율")}${req.slot ? " · " + escapeHtml(req.slot) : ""}</dd></div>
      <div class="full"><dt>요청 내용</dt><dd>${escapeHtml(req.memo || "(없음)").replace(/\n/g, "<br>")}</dd></div>
      <div class="full"><dt>발송 본문</dt><dd><pre class="mail-preview">${escapeHtml(body)}</pre></dd></div>
    </div>`;
}

$("#btnCopyReceipt").addEventListener("click", async () => {
  if (!state.lastReceipt) return;
  const text = buildRequestMessage(state.lastReceipt);
  try {
    await navigator.clipboard.writeText(text);
    toast("신청 내용이 복사되었습니다. 메일·메신저에 붙여 넣으세요.");
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast("신청 내용이 복사되었습니다."); }
    catch (err) { toast("복사가 차단되었습니다. 본문을 직접 선택해 복사해 주세요."); }
    document.body.removeChild(ta);
  }
});

/* ---------------- 전역 클릭 위임 ---------------- */
document.addEventListener("click", (e) => {
  const connectBtn = e.target.closest("[data-connect-lab]");
  if (connectBtn) {
    const lab = labById(connectBtn.dataset.connectLab);
    if (!lab) return;
    closeAllModals();
    openConnect({
      type: "lab", id: lab.id, name: lab.name,
      meta: `${lab.dept} · 연구책임자 ${lab.pi} · TRL ${labBestTrl(lab)}`,
      score: connectBtn.dataset.score || null
    });
    return;
  }
  const detailBtn = e.target.closest("[data-lab-detail]");
  if (detailBtn) {
    const lab = labById(detailBtn.dataset.labDetail);
    if (lab) openLabModal(lab);
    return;
  }
  const openDisc = e.target.closest("[data-open-disclosure]");
  if (openDisc && !e.target.closest("#boardList")) {
    const d = disclosureById(openDisc.dataset.openDisclosure);
    if (d) {
      closeAllModals();
      state.selectedDisclosureId = d.id;
      renderBoard();
      if (!$("#dashboard").hidden) {
        $("#board").scrollIntoView({ behavior: "smooth" });
      } else {
        $("#board").scrollIntoView({ behavior: "smooth" });
      }
    }
    return;
  }
  const authBtn = e.target.closest("[data-auth-open]");
  if (authBtn) {
    closeMobileNav();
    openAuth(authBtn.dataset.authOpen, authBtn.dataset.authSide);
    return;
  }
  const demoBtn = e.target.closest("[data-demo-login]");
  if (demoBtn) { demoLogin(demoBtn.dataset.demoLogin); return; }
});

/* 인증 모달 내부 탭 */
$("#authSide").addEventListener("click", (e) => {
  const b = e.target.closest("[data-side]");
  if (b) setAuthSide(b.dataset.side);
});
$$(".mode-tab").forEach(b => b.addEventListener("click", () => setAuthMode(b.dataset.mode)));

/* 헤더 */
$("#btnLogout").addEventListener("click", logout);
$("#chipDashboard").addEventListener("click", openDashboard);
$("#dashClose").addEventListener("click", () => { $("#dashboard").hidden = true; });
$("#dashGoAnalyzer").addEventListener("click", () => $("#analyzer").scrollIntoView({ behavior: "smooth" }));
$("#btnBannerConnect").addEventListener("click", () => {
  const top = allLabs()[0];
  openConnect({ type: "lab", id: top.id, name: "KAIST 연구실 연결 상담 (담당자 지정)", meta: "희망 연구실·기업을 요청 내용에 적어 주세요" });
});

/* 모바일 내비 */
function closeMobileNav() {
  $("#mobileNav").hidden = true;
  $("#btnMenu").setAttribute("aria-expanded", "false");
}
$("#btnMenu").addEventListener("click", () => {
  const nav = $("#mobileNav");
  const next = nav.hidden;
  nav.hidden = !next;
  $("#btnMenu").setAttribute("aria-expanded", String(next));
});
$$("#mobileNav a").forEach(a => a.addEventListener("click", closeMobileNav));

/* ---------------- 유틸 ---------------- */
function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* ---------------- 스탯 카운트 ---------------- */
function animateStats() {
  const patentCount = allLabs().reduce((a, l) => a + (l.patents || []).length, 0);
  const techCount = allLabs().reduce((a, l) => a + (l.techs || []).length, 0);
  const values = [DISCLOSURES.length, allLabs().length, patentCount, techCount];
  $$("#statRow .stat b").forEach((el, i) => {
    const target = values[i] || 0;
    el.dataset.count = target;
    let n = 0;
    const step = Math.max(1, Math.round(target / 24));
    const tick = () => {
      n += step;
      if (n >= target) { el.textContent = target; return; }
      el.textContent = n;
      requestAnimationFrame(tick);
    };
    tick();
    // rAF가 멈추는 환경(백그라운드 탭·미리보기)에서도 최종값 보장
    setTimeout(() => { el.textContent = target; }, 900);
  });
}

/* ---------------- 초기화 ---------------- */
function rebuildDynamicPanels() {
  buildCompanySelect();
  renderBoardFilters();
  renderBoard();
  renderLabs();
}

function init() {
  buildCompanySelect();
  renderBoardFilters();
  renderBoard();
  renderLabs();
  renderSession();
  animateStats();
  if (state.session && !$("#dashboard").hidden) renderDashboard();

  /* 히어로 프리뷰 링 */
  const preview = $("#previewRing");
  if (preview) {
    const score = Number(preview.dataset.score || 94);
    preview.style.background = `conic-gradient(#0F7A4D ${score * 3.6}deg, #E7ECF3 ${score * 3.6}deg)`;
  }

  /* 스크롤 리빌 */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add("in-view"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    $$(".section-head, .process-step, .collab-card, .join-card, .lab-card, .analyzer-grid").forEach(el => io.observe(el));
  } else {
    $$(".section-head, .process-step, .collab-card, .join-card").forEach(el => el.classList.add("in-view"));
  }
}

document.addEventListener("DOMContentLoaded", init);
