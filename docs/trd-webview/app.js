import {
  REPO_BASE, KPIS, TOPOLOGY_NODES, TOPOLOGY_EDGES,
  SCHEMA_TABLES, SCHEMA_EDGES, REQUEST_FLOWS,
  ARCH_MODULES, ARCH_RULES, API_ENDPOINTS, KAFKA_EVENTS,
  ADRS, RUNBOOKS, REVIEW_PROGRESSION, PHASE2_BACKLOG
} from "./data.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// 1. Theme & Mobile Sidebar
function initThemeAndNav() {
  const toggle = $("#themeToggle");
  const saved = localStorage.getItem("tabitravel-trd-theme");
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initial = saved || (prefersDark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", initial);
  toggle.textContent = initial === "dark" ? "Light Mode" : "Dark Mode";

  toggle.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("tabitravel-trd-theme", next);
    toggle.textContent = next === "dark" ? "Light Mode" : "Dark Mode";
  });

  const menuToggle = $("#menuToggle");
  const sidebar = $("#sidebar");
  const backdrop = $("#sidebarBackdrop");

  function setDrawer(open) {
    sidebar.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    if (backdrop) backdrop.hidden = !open;
  }

  menuToggle.addEventListener("click", () => {
    setDrawer(!sidebar.classList.contains("open"));
  });

  if (backdrop) {
    backdrop.addEventListener("click", () => setDrawer(false));
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && sidebar.classList.contains("open")) {
      setDrawer(false);
    }
  });

  $$(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      $$(".nav-link").forEach((l) => l.classList.remove("active"));
      link.classList.add("active");
      setDrawer(false);
    });
  });
}

// Diagram Zoom & Fullscreen Modal Controller
const diagramModalState = {
  activeSvg: null,
  originStage: null,
  modalZoom: 1,
  onSyncZoom: null
};

function applySvgZoom(svg, zoom, resetBtn) {
  const pct = Math.round(zoom * 100);
  svg.style.width = pct === 100 ? "100%" : `${pct}%`;
  if (resetBtn) resetBtn.textContent = `${pct}%`;
}

function initDiagramModal() {
  const modal = $("#diagramModal");
  const body = $("#diagramModalBody");
  const titleEl = $("#diagramModalTitle");
  const zoomOutBtn = $("#modalZoomOut");
  const zoomResetBtn = $("#modalZoomReset");
  const zoomInBtn = $("#modalZoomIn");
  const closeBtn = $("#modalCloseBtn");

  function closeModal() {
    if (modal.hidden) return;
    if (diagramModalState.activeSvg && diagramModalState.originStage) {
      diagramModalState.originStage.appendChild(diagramModalState.activeSvg);
      if (diagramModalState.onSyncZoom) diagramModalState.onSyncZoom();
    }
    diagramModalState.activeSvg = null;
    diagramModalState.originStage = null;
    diagramModalState.onSyncZoom = null;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  function setModalZoom(next) {
    diagramModalState.modalZoom = Math.min(2, Math.max(0.75, Number(next.toFixed(2))));
    if (diagramModalState.activeSvg) {
      applySvgZoom(diagramModalState.activeSvg, diagramModalState.modalZoom, zoomResetBtn);
    }
  }

  zoomOutBtn.addEventListener("click", () => setModalZoom(diagramModalState.modalZoom - 0.25));
  zoomInBtn.addEventListener("click", () => setModalZoom(diagramModalState.modalZoom + 0.25));
  zoomResetBtn.addEventListener("click", () => setModalZoom(1));
  closeBtn.addEventListener("click", closeModal);
  $$("[data-modal-close]", modal).forEach((el) => el.addEventListener("click", closeModal));
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !modal.hidden) closeModal();
  });

  return function openDiagramModal({ svg, stage, title, onRestore }) {
    if (!modal.hidden) closeModal();
    diagramModalState.activeSvg = svg;
    diagramModalState.originStage = stage;
    diagramModalState.onSyncZoom = onRestore;
    diagramModalState.modalZoom = 1;
    titleEl.textContent = title;
    body.innerHTML = "";
    body.appendChild(svg);
    applySvgZoom(svg, 1, zoomResetBtn);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeBtn.focus();
  };
}

function bindDiagramControls({ svg, stageId, zoomOutId, zoomResetId, zoomInId, expandId, modalTitle, openModal }) {
  let zoom = 1;
  const stage = $(stageId);
  const resetBtn = $(zoomResetId);

  function sync() {
    applySvgZoom(svg, zoom, resetBtn);
  }

  $(zoomOutId).addEventListener("click", () => {
    zoom = Math.min(2, Math.max(0.75, Number((zoom - 0.25).toFixed(2))));
    sync();
  });
  $(zoomInId).addEventListener("click", () => {
    zoom = Math.min(2, Math.max(0.75, Number((zoom + 0.25).toFixed(2))));
    sync();
  });
  resetBtn.addEventListener("click", () => {
    zoom = 1;
    sync();
  });
  $(expandId).addEventListener("click", () => {
    openModal({ svg, stage, title: modalTitle, onRestore: sync });
  });

  sync();
}

// 2. Section 1: KPIs & Interactive Topology SVG
function initTopology(openModal) {
  $("#kpiGrid").innerHTML = KPIS.map((k) => `
    <div class="kpi-item">
      <div class="kpi-value">${esc(k.value)}</div>
      <div class="kpi-label">${esc(k.label)}</div>
    </div>
  `).join("");

  const svg = $("#topologySvg");
  let activeLayer = "all";
  let selectedId = "monolith";

  const nodeMap = Object.fromEntries(TOPOLOGY_NODES.map((n) => [n.id, n]));

  function renderSvg() {
    const clipDefs = TOPOLOGY_NODES.map((n) => `
      <clipPath id="clip-topo-${n.id}">
        <rect x="${n.x + 6}" y="${n.y + 4}" width="${n.w - 12}" height="${n.h - 8}" rx="6"></rect>
      </clipPath>
    `).join("");

    const defs = `
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" opacity="0.7" />
        </marker>
        ${clipDefs}
      </defs>
    `;

    const edgesHtml = TOPOLOGY_EDGES.map((e) => {
      const a = nodeMap[e.from];
      const b = nodeMap[e.to];
      const x1 = a.x + a.w / 2;
      const y1 = a.y + a.h / 2;
      const x2 = b.x + b.w / 2;
      const y2 = b.y + b.h / 2;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2 - 12;
      const match = activeLayer === "all" || e.layers.includes(activeLayer);
      return `
        <g class="svg-edge ${match ? "animated" : "dimmed"}">
          <path d="M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}" marker-end="url(#arrow)" />
          <text x="${mx}" y="${my - 4}" text-anchor="middle" font-size="10" fill="var(--text-subtle)" stroke="none">${esc(e.label)}</text>
        </g>
      `;
    }).join("");

    const nodesHtml = TOPOLOGY_NODES.map((n) => {
      const match = activeLayer === "all" || n.layers.includes(activeLayer);
      const isSel = n.id === selectedId;
      return `
        <g class="svg-node ${isSel ? "selected" : ""} ${match ? "" : "dimmed"}" data-node="${n.id}" tabindex="0" role="button" aria-label="${esc(n.title)}">
          <title>${esc(n.title)} — ${esc(n.subtitle)}</title>
          <rect class="node-box" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="10"></rect>
          <g clip-path="url(#clip-topo-${n.id})">
            <text x="${n.x + 14}" y="${n.y + 28}" font-size="12.5" font-weight="700" fill="var(--text)">${esc(n.title)}</text>
            <text x="${n.x + 14}" y="${n.y + 49}" font-size="10.5" fill="var(--text-muted)">${esc(n.subtitle)}</text>
          </g>
        </g>
      `;
    }).join("");

    svg.innerHTML = defs + edgesHtml + nodesHtml;
    $$("[data-node]", svg).forEach((el) => {
      const select = () => {
        selectedId = el.getAttribute("data-node");
        renderSvg();
        renderInspector();
      };
      el.addEventListener("click", select);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(); }
      });
    });
  }

  function renderInspector() {
    const n = nodeMap[selectedId];
    $("#topoInspector").innerHTML = `
      <div class="badge badge-red">${esc(n.subtitle)}</div>
      <h3 style="margin-top:8px;">${esc(n.title)}</h3>
      <p class="inspector-meta">${esc(n.role)}</p>
      <div class="kv-list">
        <div>
          <div class="kv-label">Latency &amp; Scale Budget</div>
          <div>${esc(n.budget)}</div>
        </div>
        <div>
          <div class="kv-label">Key Invariants</div>
          <ul style="margin:4px 0 0; padding-left:18px;">
            ${n.invariants.map((i) => `<li>${esc(i)}</li>`).join("")}
          </ul>
        </div>
        <div>
          <div class="kv-label">Failure Modes</div>
          <ul style="margin:4px 0 0; padding-left:18px;">
            ${n.failures.map((f) => `<li>${esc(f)}</li>`).join("")}
          </ul>
        </div>
        <div>
          <div class="kv-label">Metrics &amp; Verification</div>
          <div>${n.metrics.map((m) => `<code>${esc(m)}</code>`).join(" ")}</div>
        </div>
        <div>
          <div class="kv-label">Source Files</div>
          <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:4px;">
            ${n.files.map((f) => `<a class="btn btn-sm" href="${REPO_BASE}/${f.path}" target="_blank" rel="noopener noreferrer">${esc(f.label)} ↗</a>`).join("")}
          </div>
        </div>
      </div>
    `;
  }

  $$("#topoFilters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      $$("#topoFilters .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeLayer = pill.getAttribute("data-layer");
      renderSvg();
    });
  });

  renderSvg();
  renderInspector();
  bindDiagramControls({
    svg,
    stageId: "#topoStage",
    zoomOutId: "#topoZoomOut",
    zoomResetId: "#topoZoomReset",
    zoomInId: "#topoZoomIn",
    expandId: "#topoExpand",
    modalTitle: "TabiTravel System Topology",
    openModal
  });
}

function splitTableName(name) {
  if (name.length <= 22) return [name];
  const mid = Math.floor(name.length / 2);
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 1; i < name.length - 1; i++) {
    if (name[i] === "_") {
      const dist = Math.abs(i - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
  }
  if (bestIdx === -1) return [name.slice(0, mid), name.slice(mid)];
  return [name.slice(0, bestIdx + 1), name.slice(bestIdx + 1)];
}

// 3. Section 2: Interactive ER Diagram & Schema Explorer
function initSchema(openModal) {
  const svg = $("#schemaSvg");
  let activeDomain = "all";
  let selectedTable = "room_inventory";
  const tableMap = Object.fromEntries(SCHEMA_TABLES.map((t) => [t.name, t]));

  function selectTable(name) {
    selectedTable = name;
    renderSvg();
    renderQuickPicker();
    renderInspector();
  }

  function renderQuickPicker() {
    $("#schemaQuickPicker").innerHTML = SCHEMA_TABLES.map((t) => {
      const match = activeDomain === "all" || t.domain === activeDomain;
      const isSel = t.name === selectedTable;
      return `<button class="quick-chip ${isSel ? "active" : ""} ${match ? "" : "dimmed"}" data-pick-table="${esc(t.name)}" type="button">${esc(t.name)}</button>`;
    }).join("");

    $$("[data-pick-table]", $("#schemaQuickPicker")).forEach((btn) => {
      btn.addEventListener("click", () => {
        selectTable(btn.getAttribute("data-pick-table"));
      });
    });
  }

  function renderSvg() {
    const clipDefs = SCHEMA_TABLES.map((t) => `
      <clipPath id="clip-tbl-${t.name}">
        <rect x="${t.x + 8}" y="${t.y + 4}" width="${t.w - 16}" height="${t.h - 8}" rx="4"></rect>
      </clipPath>
    `).join("");

    const defs = `<defs>${clipDefs}</defs>`;

    const edges = SCHEMA_EDGES.map((e) => {
      const a = tableMap[e.from];
      const b = tableMap[e.to];
      const x1 = a.x + a.w / 2;
      const y1 = a.y + a.h / 2;
      const x2 = b.x + b.w / 2;
      const y2 = b.y + b.h / 2;
      const match = activeDomain === "all" || a.domain === activeDomain || b.domain === activeDomain;
      return `<line class="svg-edge ${match ? "" : "dimmed"}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`;
    }).join("");

    const nodes = SCHEMA_TABLES.map((t) => {
      const match = activeDomain === "all" || t.domain === activeDomain;
      const isSel = t.name === selectedTable;
      const lines = splitTableName(t.name);
      const titleSvg = lines.length === 2
        ? `<text x="${t.x + 14}" y="${t.y + 19}" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">
             <tspan x="${t.x + 14}" dy="0">${esc(lines[0])}</tspan>
             <tspan x="${t.x + 14}" dy="14">${esc(lines[1])}</tspan>
           </text>`
        : `<text x="${t.x + 14}" y="${t.y + 21}" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">${esc(lines[0])}</text>`;
      const subY = lines.length === 2 ? t.y + 52 : t.y + 39;

      return `
        <g class="svg-node ${isSel ? "selected" : ""} ${match ? "" : "dimmed"}" data-table="${t.name}" tabindex="0" role="button" aria-label="Table ${esc(t.name)}">
          <title>${esc(t.name)} (${esc(t.migration)} · ${t.columns.length} cols)</title>
          <rect class="node-box" x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="8"></rect>
          <g clip-path="url(#clip-tbl-${t.name})">
            ${titleSvg}
            <text x="${t.x + 14}" y="${subY}" font-size="10.5" fill="var(--text-muted)">${esc(t.migration)} · ${t.columns.length} cols</text>
          </g>
        </g>
      `;
    }).join("");

    svg.innerHTML = defs + edges + nodes;
    $$("[data-table]", svg).forEach((el) => {
      const select = () => selectTable(el.getAttribute("data-table"));
      el.addEventListener("click", select);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(); }
      });
    });
  }

  function renderInspector() {
    const t = tableMap[selectedTable];
    $("#schemaInspector").innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="badge badge-indigo">${esc(t.domain.toUpperCase())}</span>
        <span class="badge badge-neutral">${esc(t.migration)}</span>
      </div>
      <h3 style="margin-top:8px; font-family:var(--font-mono);">${esc(t.name)}</h3>
      <div class="kv-list">
        <div>
          <div class="kv-label">Indexes &amp; Constraints</div>
          <div>${t.indexes.map((ix) => `<code style="display:inline-block; margin:2px 4px 2px 0;">${esc(ix)}</code>`).join("")}</div>
        </div>
        <div>
          <div class="kv-label">PostgreSQL 16 Partitioning Strategy</div>
          <div>${esc(t.partitioning)}</div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Column</th><th>Type</th><th>Constraint</th></tr></thead>
            <tbody>
              ${t.columns.map(([c, ty, con]) => `<tr><td><code>${esc(c)}</code></td><td>${esc(ty)}</td><td>${esc(con)}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  $$("#schemaFilters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      $$("#schemaFilters .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      activeDomain = pill.getAttribute("data-domain");
      renderSvg();
      renderQuickPicker();
    });
  });

  renderSvg();
  renderQuickPicker();
  renderInspector();
  bindDiagramControls({
    svg,
    stageId: "#schemaStage",
    zoomOutId: "#schemaZoomOut",
    zoomResetId: "#schemaZoomReset",
    zoomInId: "#schemaZoomIn",
    expandId: "#schemaExpand",
    modalTitle: "TabiTravel ER Diagram (18 Tables)",
    openModal
  });
}

// 4. Section 3: Interactive Step-by-Step Request Flows
function initFlows() {
  let flowIdx = 0;
  let stepIdx = 0;
  let timer = null;

  const tabsEl = $("#flowTabs");
  tabsEl.innerHTML = REQUEST_FLOWS.map((f, i) => `
    <button class="pill ${i === 0 ? "active" : ""}" data-flow="${i}" type="button">${esc(f.title.split(".")[0])}. ${esc(f.id)}</button>
  `).join("");

  function stopPlay() {
    if (timer) {
      clearInterval(timer);
      timer = null;
      $("#flowPlay").textContent = "▶ Play";
    }
  }

  function render() {
    const flow = REQUEST_FLOWS[flowIdx];
    const step = flow.steps[stepIdx];
    $("#flowTitle").textContent = flow.title;
    $("#flowSummary").textContent = flow.summary;

    $("#flowNodes").innerHTML = flow.steps.map((s, i) => `
      <button class="timeline-node ${i === stepIdx ? "active" : ""}" data-step="${i}" type="button">
        <div style="font-family:var(--font-mono); font-size:10.5px;">STEP ${i + 1}/${flow.steps.length}</div>
        <div>${esc(s.title)}</div>
      </button>
    `).join("");

    $$("#flowNodes .timeline-node").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopPlay();
        stepIdx = Number(btn.getAttribute("data-step"));
        render();
      });
    });

    $("#flowStepDetail").innerHTML = `
      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:8px;">
        <span class="badge ${esc(step.txBadge)}">${esc(step.tx)}</span>
        <strong>${esc(step.caller)}</strong>
        <span>→</span>
        <strong>${esc(step.callee)}</strong>
      </div>
      <pre>${esc(step.payload)}</pre>
      <div style="margin-top:10px; padding:10px 12px; border-radius:var(--radius-sm); background:var(--surface-alt); font-size:13px;">
        <strong>Crash-Window &amp; Recovery Guarantee:</strong> ${esc(step.recovery)}
      </div>
    `;
  }

  $$("#flowTabs .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      stopPlay();
      $$("#flowTabs .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      flowIdx = Number(pill.getAttribute("data-flow"));
      stepIdx = 0;
      render();
    });
  });

  $("#flowPrev").addEventListener("click", () => {
    stopPlay();
    const len = REQUEST_FLOWS[flowIdx].steps.length;
    stepIdx = (stepIdx - 1 + len) % len;
    render();
  });

  $("#flowNext").addEventListener("click", () => {
    stopPlay();
    const len = REQUEST_FLOWS[flowIdx].steps.length;
    stepIdx = (stepIdx + 1) % len;
    render();
  });

  $("#flowPlay").addEventListener("click", () => {
    if (timer) {
      stopPlay();
      return;
    }
    $("#flowPlay").textContent = "⏸ Pause";
    timer = setInterval(() => {
      const len = REQUEST_FLOWS[flowIdx].steps.length;
      stepIdx = (stepIdx + 1) % len;
      render();
    }, 2400);
  });

  render();
}

// 5. Section 4: Engineering Simulators & Little's Law
function initSimulators() {
  // Simulator A: Last-Room Race
  function runRace() {
    const count = Number($("#raceThreads").value);
    const strategy = $("#raceStrategy").value;
    const stay = $("#raceStay").value;
    const winnerIdx = stay === "3nights_soldout" ? -1 : Math.floor(Math.random() * count);

    const outcomes = Array.from({ length: count }, (_, i) => {
      const won = i === winnerIdx;
      return {
        thread: i + 1,
        won,
        status: won ? "CONFIRMED_HOLD" : "409 SOLD_OUT",
        ms: (3 + Math.random() * 14).toFixed(1)
      };
    });

    const succeeded = outcomes.filter((o) => o.won).length;
    const soldOut = count - succeeded;
    const sqlTrace = strategy === "CONDITIONAL"
      ? "UPDATE room_inventory SET available_rooms = available_rooms - 1, held_rooms = held_rooms + 1, version = version + 1 WHERE room_type_id = :id AND stay_date = :d AND available_rooms >= 1"
      : "SELECT * FROM room_inventory WHERE room_type_id = :id AND stay_date IN (:dates) ORDER BY stay_date ASC FOR UPDATE";

    $("#raceResultSummary").innerHTML = `
      <div style="display:flex; flex-wrap:wrap; gap:8px;">
        <span class="badge badge-emerald">Winners: ${succeeded}</span>
        <span class="badge badge-red">Sold Out: ${soldOut}</span>
        <span class="badge badge-indigo">Oversold: 0</span>
      </div>
      <pre style="font-size:11.5px;">${esc(sqlTrace)}</pre>
    `;

    $("#raceThreadsGrid").innerHTML = outcomes.map((o) => `
      <div class="thread-pill ${o.won ? "winner" : "soldout"}">
        Thread #${o.thread}<br />${esc(o.status)} (${o.ms}ms)
      </div>
    `).join("");
  }

  $("#runRaceBtn").addEventListener("click", runRace);
  runRace();

  // Simulator B: Kafka Contiguous Partition Watermark
  const completed = new Set();
  function renderWatermark() {
    const commitFail = $("#simCommitFail").checked;
    let contiguous = 9;
    while (completed.has(contiguous + 1)) contiguous++;
    const tabitravelCommitted = commitFail ? 9 : contiguous;
    const naiveCommitted = completed.size ? Math.max(...completed) : 9;
    const dropped = naiveCommitted > contiguous && !completed.has(10);

    $("#watermarkReadout").innerHTML = `
      <div class="kv-list">
        <div>Completed offsets: <code>${completed.size ? [...completed].sort().join(", ") : "none"}</code></div>
        <div>
          <span class="badge ${dropped ? "badge-red" : "badge-neutral"}">Naive Commit: offset ${naiveCommitted}</span>
          ${dropped ? " — <strong>DATA LOSS!</strong> Offset 10 skipped!" : ""}
        </div>
        <div>
          <span class="badge badge-emerald">TabiTravel Watermark: offset ${tabitravelCommitted}</span>
          ${commitFail ? " (Commit failed -> watermark held at 9)" : contiguous === 9 ? " (Waiting for offset 10)" : " (Commit confirmed)"}
        </div>
      </div>
    `;
  }

  $$(".offset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const off = Number(btn.getAttribute("data-offset"));
      completed.add(off);
      btn.disabled = true;
      renderWatermark();
    });
  });

  $("#simCommitFail").addEventListener("change", renderWatermark);
  $("#resetWatermarkBtn").addEventListener("click", () => {
    completed.clear();
    $$(".offset-btn").forEach((b) => { b.disabled = false; });
    renderWatermark();
  });
  renderWatermark();

  // Simulator C: Little's Law Calculator
  function updateLittles() {
    const rps = Number($("#rpsSlider").value);
    const latMs = Number($("#latSlider").value);
    $("#rpsVal").textContent = `${rps} RPS`;
    $("#latVal").textContent = `${latMs} ms`;
    const concurrency = rps * (latMs / 1000);
    const poolPerPod = Math.max(10, Math.min(30, Math.ceil(concurrency / 4)));
    const replicas = Math.max(1, Math.ceil(concurrency / (poolPerPod * 0.75)));

    $("#littlesOutput").innerHTML = `
      <div>In-Flight Concurrency (<code>L = λ × W</code>): <strong>${concurrency.toFixed(1)}</strong> active requests</div>
      <div>Recommended HikariCP Pool / Pod: <strong>${poolPerPod}</strong> connections</div>
      <div>Recommended Backend Replicas (75% target util): <strong>${replicas}</strong> pods</div>
      <div style="font-size:12px; color:var(--text-muted);">
        Because payment calls execute outside <code>@Transactional</code>, DB transactions stay ~3–8ms and keep pool utilization low.
      </div>
    `;
  }

  $("#rpsSlider").addEventListener("input", updateLittles);
  $("#latSlider").addEventListener("input", updateLittles);
  updateLittles();
}

// 6. Section 5: ArchUnit & Matrix
function initArch() {
  const allowedPorts = new Set([
    "search->catalog", "search->pricing", "search->review",
    "booking->common/port", "booking->inventory", "booking->payment", "booking->outbox",
    "payment->outbox", "batch->inventory", "batch->booking", "ops->outbox", "ops->inventory"
  ]);

  const header = `<tr><th>From \\ To</th>${ARCH_MODULES.map((m) => `<th>${esc(m)}</th>`).join("")}</tr>`;
  const rows = ARCH_MODULES.map((from) => {
    const cells = ARCH_MODULES.map((to) => {
      if (from === to) return `<td class="matrix-cell matrix-self">—</td>`;
      if (to === "common/port" && from !== "common/port") return `<td class="matrix-cell matrix-ok">PORT</td>`;
      if (allowedPorts.has(`${from}->${to}`)) return `<td class="matrix-cell matrix-ok">OK</td>`;
      if (from === "booking" && ["catalog", "search", "pricing"].includes(to)) return `<td class="matrix-cell matrix-no">BAN</td>`;
      return `<td class="matrix-cell">—</td>`;
    }).join("");
    return `<tr><th>${esc(from)}</th>${cells}</tr>`;
  }).join("");

  $("#archMatrixWrap").innerHTML = `<table><thead>${header}</thead><tbody>${rows}</tbody></table>`;
  $("#archRulesList").innerHTML = ARCH_RULES.map((r) => `
    <div style="padding:10px 12px; border:1px solid var(--border); border-radius:var(--radius-sm); background:var(--surface-alt);">
      <div style="font-family:var(--font-mono); font-size:12px; font-weight:700; color:var(--emerald);">✓ ${esc(r.name)}</div>
      <div style="font-size:12.5px; color:var(--text-muted); margin-top:4px;">${esc(r.why)}</div>
    </div>
  `).join("");
}

// 7. Section 6: API & Kafka Contract Explorer
function initContracts() {
  let methodFilter = "ALL";

  function renderApiTable(searchTerm = "") {
    const q = searchTerm.trim().toLowerCase();
    const filtered = API_ENDPOINTS.filter((ep) => {
      if (methodFilter !== "ALL" && ep.method !== methodFilter) return false;
      if (!q) return true;
      return ep.path.toLowerCase().includes(q) || ep.summary.toLowerCase().includes(q);
    });

    $("#apiTableBody").innerHTML = filtered.map((ep, idx) => {
      const mBadge = ep.method === "GET" ? "badge-emerald" : "badge-indigo";
      const curl = ep.sampleBody
        ? `curl -X ${ep.method} http://localhost:8080${ep.path} -H "Content-Type: application/json" -d '${ep.sampleBody}'`
        : `curl -X ${ep.method} "http://localhost:8080${ep.path}"`;
      return `
        <tr>
          <td><span class="badge ${mBadge}">${esc(ep.method)}</span></td>
          <td><code>${esc(ep.path)}</code><div style="font-size:12px; color:var(--text-muted); margin-top:2px;">${esc(ep.summary)}</div></td>
          <td><span class="badge badge-neutral">${esc(ep.auth)}</span></td>
          <td>${esc(ep.idem)}</td>
          <td><code>${esc(ep.statuses)}</code></td>
          <td><button class="btn btn-sm copy-curl" data-curl="${esc(curl)}" type="button">Copy curl</button></td>
        </tr>
      `;
    }).join("");

    $$(".copy-curl").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const text = btn.getAttribute("data-curl");
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = "Copied!";
          setTimeout(() => { btn.textContent = "Copy curl"; }, 1200);
        } catch {
          btn.textContent = "Copy failed";
        }
      });
    });
  }

  $$("#apiMethodFilter .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      $$("#apiMethodFilter .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      methodFilter = pill.getAttribute("data-method");
      renderApiTable($("#globalSearch").value);
    });
  });

  // Kafka tabs
  const kTabs = $("#kafkaEventTabs");
  kTabs.innerHTML = KAFKA_EVENTS.map((ev, i) => `
    <button class="pill ${i === 0 ? "active" : ""}" data-kidx="${i}" type="button">${esc(ev.eventType)}</button>
  `).join("");

  function renderKafka(idx) {
    $("#kafkaEventJson").textContent = JSON.stringify(KAFKA_EVENTS[idx], null, 2);
  }

  $$("#kafkaEventTabs .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      $$("#kafkaEventTabs .pill").forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      renderKafka(Number(pill.getAttribute("data-kidx")));
    });
  });

  renderApiTable();
  renderKafka(0);
  return { renderApiTable };
}

// 8. Section 7: ADRs & Runbooks
function initAdrsAndRunbooks() {
  function renderAdrs(q = "") {
    const term = q.trim().toLowerCase();
    const list = ADRS.filter((a) => !term || a.title.toLowerCase().includes(term) || a.decision.toLowerCase().includes(term) || a.id.includes(term));
    $("#adrAccordion").innerHTML = list.map((a, i) => `
      <div class="accordion-item">
        <button class="accordion-trigger" type="button" aria-expanded="${i === 0}">
          <span><code>ADR ${esc(a.id)}</code> ${esc(a.title)}</span>
          <span>▾</span>
        </button>
        <div class="accordion-body" ${i === 0 ? "" : "hidden"}>
          <p><strong>Context:</strong> ${esc(a.context)}</p>
          <p><strong>Decision:</strong> ${esc(a.decision)}</p>
          <p><strong>Consequences:</strong> ${esc(a.consequences)}</p>
          <a class="btn btn-sm" href="${REPO_BASE}/${a.file}" target="_blank" rel="noopener noreferrer">View Markdown ↗</a>
        </div>
      </div>
    `).join("");

    $$("#adrAccordion .accordion-trigger").forEach((btn) => {
      btn.addEventListener("click", () => {
        const body = btn.nextElementSibling;
        const expanded = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", String(!expanded));
        body.hidden = expanded;
      });
    });
  }

  function renderRunbooks(q = "") {
    const term = q.trim().toLowerCase();
    const list = RUNBOOKS.filter((r) => !term || r.title.toLowerCase().includes(term) || r.triage.toLowerCase().includes(term));
    $("#runbooksGrid").innerHTML = list.map((r) => `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong>${esc(r.title)}</strong>
          <a class="btn btn-sm" href="${REPO_BASE}/${r.file}" target="_blank" rel="noopener noreferrer">Runbook ↗</a>
        </div>
        <div style="font-size:13px; color:var(--text-muted); margin-top:6px;"><strong>Symptom:</strong> ${esc(r.symptom)}</div>
        <div style="font-size:13px; margin-top:4px;"><strong>2-Min Triage:</strong> ${esc(r.triage)}</div>
        <pre style="font-size:11.5px;">${esc(r.command)}</pre>
      </div>
    `).join("");
  }

  renderAdrs();
  renderRunbooks();
  return { renderAdrs, renderRunbooks };
}

// 9. Section 8: Quality Scorecard & Backlog
function initQuality() {
  $("#scoreChart").innerHTML = REVIEW_PROGRESSION.map((row) => `
    <div style="margin-bottom:12px;">
      <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:600; margin-bottom:4px;">
        <span>${esc(row.layer)}</span>
        <span style="font-family:var(--font-mono);">R1: ${row.r1}% → R2: ${row.r2}% → R3: ${row.r3}%</span>
      </div>
      <div style="height:10px; border-radius:999px; background:var(--surface-alt); overflow:hidden; border:1px solid var(--border);">
        <div style="height:100%; width:${row.r3}%; background:linear-gradient(90deg, var(--indigo), var(--emerald));"></div>
      </div>
    </div>
  `).join("");

  $("#backlogBody").innerHTML = PHASE2_BACKLOG.map((b) => `
    <tr>
      <td><span class="badge ${b.id.startsWith("P1") ? "badge-amber" : "badge-neutral"}">${esc(b.id)}</span></td>
      <td><code>${esc(b.layer)}</code></td>
      <td>${esc(b.item)}</td>
    </tr>
  `).join("");
}

// Bootstrap
document.addEventListener("DOMContentLoaded", () => {
  initThemeAndNav();
  const openModal = initDiagramModal();
  initTopology(openModal);
  initSchema(openModal);
  initFlows();
  initSimulators();
  initArch();
  const contracts = initContracts();
  const docs = initAdrsAndRunbooks();
  initQuality();

  $("#globalSearch").addEventListener("input", (e) => {
    const q = e.target.value;
    contracts.renderApiTable(q);
    docs.renderAdrs(q);
    docs.renderRunbooks(q);
  });
});
