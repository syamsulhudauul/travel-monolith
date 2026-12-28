import {
  REPO_BASE, KPIS, TOPOLOGY_NODES, TOPOLOGY_EDGES,
  SCHEMA_TABLES, SCHEMA_EDGES, REQUEST_FLOWS,
  ARCH_MODULES, ARCH_RULES, API_ENDPOINTS, KAFKA_EVENTS,
  ADRS, RUNBOOKS, REVIEW_PROGRESSION, PHASE2_BACKLOG
} from "./data.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// 1. Theme & Mobile Sidebar (Strict Light Mode Default)
function initThemeAndNav() {
  const toggle = $("#themeToggle");
  const saved = localStorage.getItem("tabitravel-trd-theme");
  const initial = saved === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", initial);
  toggle.textContent = initial === "dark" ? "Light Mode" : "Dark Mode";
  toggle.setAttribute("aria-pressed", String(initial === "dark"));

  toggle.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("tabitravel-trd-theme", next);
    toggle.textContent = next === "dark" ? "Light Mode" : "Dark Mode";
    toggle.setAttribute("aria-pressed", String(next === "dark"));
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

const DOMAIN_ACCENTS = {
  catalog: "#0F766E",
  inventory: "#B45309",
  booking: "#BF0000",
  ops: "#4338CA",
  infra: "#334155"
};

function roundedOrthoPath(points, radius = 10) {
  if (!points || points.length < 2) return "";
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }
  const cmds = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);
    if (len1 === 0 || len2 === 0) {
      cmds.push(`L ${curr.x} ${curr.y}`);
      continue;
    }
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const bx = curr.x - (dx1 / len1) * r;
    const by = curr.y - (dy1 / len1) * r;
    const ax = curr.x + (dx2 / len2) * r;
    const ay = curr.y + (dy2 / len2) * r;
    cmds.push(`L ${bx} ${by} Q ${curr.x} ${curr.y} ${ax} ${ay}`);
  }
  const last = points[points.length - 1];
  cmds.push(`L ${last.x} ${last.y}`);
  return cmds.join(" ");
}

function getTopologyRoute(edge, nodeMap) {
  const a = nodeMap[edge.from];
  const b = nodeMap[edge.to];
  const key = `${edge.from}->${edge.to}`;
  switch (key) {
    case "web->monolith":
      return {
        points: [{ x: a.x + a.w, y: a.y + a.h / 2 }, { x: b.x, y: b.y + b.h / 2 }],
        chip: { x: (a.x + a.w + b.x) / 2, y: a.y + a.h / 2 }
      };
    case "monolith->redis":
      return {
        points: [
          { x: a.x + a.w, y: a.y + 20 },
          { x: 582, y: a.y + 20 },
          { x: 582, y: b.y + b.h / 2 },
          { x: b.x, y: b.y + b.h / 2 }
        ],
        chip: { x: 582, y: 98 }
      };
    case "monolith->postgres":
      return {
        points: [{ x: a.x + a.w, y: a.y + a.h / 2 }, { x: b.x, y: b.y + b.h / 2 }],
        chip: { x: (a.x + a.w + b.x) / 2, y: a.y + a.h / 2 }
      };
    case "postgres->outbox":
      return {
        points: [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: b.x + b.w / 2, y: b.y }],
        chip: { x: a.x + a.w / 2, y: (a.y + a.h + b.y) / 2 }
      };
    case "outbox->kafka":
      return {
        points: [
          { x: a.x + a.w, y: a.y + a.h / 2 },
          { x: 914, y: a.y + a.h / 2 },
          { x: 914, y: b.y + b.h / 2 },
          { x: b.x, y: b.y + b.h / 2 }
        ],
        chip: { x: 914, y: 248 }
      };
    case "kafka->worker":
      return {
        points: [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: b.x + b.w / 2, y: b.y }],
        chip: { x: a.x + a.w / 2, y: (a.y + a.h + b.y) / 2 }
      };
    case "worker->postgres":
      return {
        points: [
          { x: a.x, y: a.y + 20 },
          { x: 882, y: a.y + 20 },
          { x: 882, y: b.y + 56 },
          { x: b.x + b.w, y: b.y + 56 }
        ],
        chip: { x: 882, y: 204 }
      };
    case "worker->providers":
      return {
        points: [
          { x: a.x + a.w, y: a.y + a.h / 2 },
          { x: 1212, y: a.y + a.h / 2 },
          { x: 1212, y: b.y + b.h / 2 },
          { x: b.x, y: b.y + b.h / 2 }
        ],
        chip: { x: 1212, y: 249 }
      };
    case "monolith->observability":
      return {
        points: [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: b.x + b.w / 2, y: b.y }],
        chip: { x: a.x + a.w / 2, y: (a.y + a.h + b.y) / 2 }
      };
    case "worker->observability":
      return {
        points: [
          { x: a.x + a.w / 2, y: a.y + a.h },
          { x: a.x + a.w / 2, y: 356 },
          { x: b.x + b.w / 2, y: 356 },
          { x: b.x + b.w / 2, y: b.y + b.h }
        ],
        chip: { x: (a.x + a.w / 2 + b.x + b.w / 2) / 2, y: 356 }
      };
    default:
      return {
        points: [{ x: a.x + a.w, y: a.y + a.h / 2 }, { x: b.x, y: b.y + b.h / 2 }],
        chip: { x: (a.x + a.w + b.x) / 2, y: (a.y + a.h / 2 + b.y + b.h / 2) / 2 }
      };
  }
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
  let hoveredId = null;

  const nodeMap = Object.fromEntries(TOPOLOGY_NODES.map((n) => [n.id, n]));

  function applyTopoHighlight() {
    const focusId = hoveredId || selectedId;
    const edgeEls = $$("[data-edge]", svg);
    edgeEls.forEach((el) => {
      const from = el.getAttribute("data-from");
      const to = el.getAttribute("data-to");
      const layerMatch = el.getAttribute("data-layer-match") === "true";
      const connected = focusId && (from === focusId || to === focusId);
      const isHighlighted = layerMatch && connected;
      const isDimmed = !layerMatch || (focusId && !connected);

      el.classList.toggle("is-highlighted", Boolean(isHighlighted));
      el.classList.toggle("dimmed", Boolean(isDimmed));
      const pathEl = $("path.edge-path", el);
      if (pathEl) {
        pathEl.setAttribute("marker-end", isHighlighted ? "url(#topo-arrow-active)" : "url(#topo-arrow)");
      }
      if (isHighlighted && el.parentNode) {
        el.parentNode.appendChild(el);
      }
    });
  }

  function renderSvg() {
    const cardClipDefs = TOPOLOGY_NODES.map((n) => `
      <clipPath id="clip-topo-card-${n.id}">
        <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="10"></rect>
      </clipPath>
      <clipPath id="clip-topo-${n.id}">
        <rect x="${n.x + 10}" y="${n.y + 4}" width="${n.w - 16}" height="${n.h - 8}" rx="6"></rect>
      </clipPath>
    `).join("");

    const defs = `
      <defs>
        <filter id="topo-card-shadow" x="-8%" y="-10%" width="116%" height="128%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0F172A" flood-opacity="0.09" />
        </filter>
        <marker id="topo-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="var(--edge-stroke)" />
        </marker>
        <marker id="topo-arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="var(--edge-active)" />
        </marker>
        ${cardClipDefs}
      </defs>
    `;

    const edgesHtml = TOPOLOGY_EDGES.map((e) => {
      const route = getTopologyRoute(e, nodeMap);
      const d = roundedOrthoPath(route.points, 12);
      const match = activeLayer === "all" || e.layers.includes(activeLayer);
      const isAsync = e.kind === "async";
      const chipW = Math.max(66, e.label.length * 6.2 + 16);
      const chipH = 18;
      return `
        <g class="svg-edge ${isAsync ? "is-async" : "is-sync"} ${match ? "" : "dimmed"}"
           data-edge="${esc(e.from)}->${esc(e.to)}"
           data-from="${esc(e.from)}"
           data-to="${esc(e.to)}"
           data-layer-match="${match}">
          <path class="edge-path" d="${d}" marker-end="url(#topo-arrow)" />
          <g class="edge-chip" transform="translate(${route.chip.x}, ${route.chip.y})">
            <rect x="${-chipW / 2}" y="${-chipH / 2}" width="${chipW}" height="${chipH}" rx="9"></rect>
            <text x="0" y="3.5" text-anchor="middle">${esc(e.label)}</text>
          </g>
        </g>
      `;
    }).join("");

    const nodesHtml = TOPOLOGY_NODES.map((n) => {
      const match = activeLayer === "all" || n.layers.includes(activeLayer);
      const isSel = n.id === selectedId;
      const accent = DOMAIN_ACCENTS[n.domain] || DOMAIN_ACCENTS.infra;
      return `
        <g class="svg-node ${isSel ? "selected" : ""} ${match ? "" : "dimmed"}" data-node="${n.id}" tabindex="0" role="button" aria-label="${esc(n.title)}">
          <title>${esc(n.title)} — ${esc(n.subtitle)}</title>
          <rect class="node-halo" x="${n.x - 3}" y="${n.y - 3}" width="${n.w + 6}" height="${n.h + 6}" rx="12"></rect>
          <rect class="node-box" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="10" filter="url(#topo-card-shadow)"></rect>
          <g clip-path="url(#clip-topo-card-${n.id})">
            <rect x="${n.x}" y="${n.y}" width="5" height="${n.h}" fill="${accent}"></rect>
          </g>
          <g clip-path="url(#clip-topo-${n.id})">
            <text class="node-title" x="${n.x + 16}" y="${n.y + 30}" font-size="12.5" font-weight="700">${esc(n.title)}</text>
            <text class="node-meta" x="${n.x + 16}" y="${n.y + 51}" font-size="10.5">${esc(n.subtitle)}</text>
          </g>
        </g>
      `;
    }).join("");

    svg.innerHTML = `${defs}<g class="edges">${edgesHtml}</g><g class="nodes">${nodesHtml}</g>`;
    applyTopoHighlight();

    $$("[data-node]", svg).forEach((el) => {
      const id = el.getAttribute("data-node");
      const select = () => {
        selectedId = id;
        renderSvg();
        renderInspector();
      };
      el.addEventListener("click", select);
      el.addEventListener("mouseenter", () => {
        hoveredId = id;
        applyTopoHighlight();
      });
      el.addEventListener("mouseleave", () => {
        hoveredId = null;
        applyTopoHighlight();
      });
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

function getSchemaRoute(edge, tableMap) {
  const a = tableMap[edge.from];
  const b = tableMap[edge.to];
  const key = `${edge.from}->${edge.to}`;
  switch (key) {
    case "hotels->room_types":
      return [{ x: a.x + a.w, y: a.y + a.h / 2 }, { x: b.x, y: b.y + b.h / 2 }];
    case "room_types->rate_plans":
      return [{ x: a.x + a.w, y: a.y + a.h / 2 }, { x: b.x, y: b.y + b.h / 2 }];
    case "hotels->hotel_amenities":
      return [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: b.x + b.w / 2, y: b.y }];
    case "hotels->reviews":
      return [
        { x: a.x, y: a.y + a.h / 2 },
        { x: 8, y: a.y + a.h / 2 },
        { x: 8, y: b.y + b.h / 2 },
        { x: b.x, y: b.y + b.h / 2 }
      ];
    case "room_types->room_inventory":
      return [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: b.x + b.w / 2, y: b.y }];
    case "room_types->bookings":
      return [
        { x: a.x + a.w, y: a.y + 38 },
        { x: 558, y: a.y + 38 },
        { x: 558, y: b.y + 18 },
        { x: b.x, y: b.y + 18 }
      ];
    case "rate_plans->bookings":
      return [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: b.x + b.w / 2, y: b.y }];
    case "bookings->booking_nights":
      return [
        { x: a.x, y: a.y + 38 },
        { x: 566, y: a.y + 38 },
        { x: 566, y: b.y + b.h / 2 },
        { x: b.x + b.w, y: b.y + b.h / 2 }
      ];
    case "bookings->payment_attempts":
      return [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: b.x + b.w / 2, y: b.y }];
    default:
      return [{ x: a.x + a.w, y: a.y + a.h / 2 }, { x: b.x, y: b.y + b.h / 2 }];
  }
}

// 3. Section 2: Interactive ER Diagram & Schema Explorer
function initSchema(openModal) {
  const svg = $("#schemaSvg");
  let activeDomain = "all";
  let selectedTable = "room_inventory";
  let hoveredTable = null;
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

  function applySchemaHighlight() {
    const focusName = hoveredTable || selectedTable;
    const neighbors = new Set();

    $$("[data-er-edge]", svg).forEach((el) => {
      const from = el.getAttribute("data-from");
      const to = el.getAttribute("data-to");
      const domainMatch = el.getAttribute("data-domain-match") === "true";
      const connected = focusName && (from === focusName || to === focusName);
      if (connected) {
        if (from !== focusName) neighbors.add(from);
        if (to !== focusName) neighbors.add(to);
      }
      const isHighlighted = domainMatch && connected;
      const isDimmed = !domainMatch || (focusName && !connected);

      el.classList.toggle("is-highlighted", Boolean(isHighlighted));
      el.classList.toggle("dimmed", Boolean(isDimmed));
      const pathEl = $("path.edge-path", el);
      if (pathEl) {
        pathEl.setAttribute("marker-start", isHighlighted ? "url(#er-one-active)" : "url(#er-one)");
        pathEl.setAttribute("marker-end", isHighlighted ? "url(#er-many-active)" : "url(#er-many)");
      }
      if (isHighlighted && el.parentNode) {
        el.parentNode.appendChild(el);
      }
    });

    $$("[data-table]", svg).forEach((nodeEl) => {
      const name = nodeEl.getAttribute("data-table");
      const domainMatch = nodeEl.getAttribute("data-domain-match") === "true";
      const isFocus = name === focusName;
      const isNeighbor = neighbors.has(name);
      nodeEl.classList.toggle("neighbor", domainMatch && isNeighbor);
      const shouldDim = !domainMatch || (focusName && !isFocus && !isNeighbor);
      nodeEl.classList.toggle("dimmed", Boolean(shouldDim));
    });
  }

  function renderSvg() {
    const clipDefs = SCHEMA_TABLES.map((t) => `
      <clipPath id="clip-tbl-card-${t.name}">
        <rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="8"></rect>
      </clipPath>
      <clipPath id="clip-tbl-${t.name}">
        <rect x="${t.x + 10}" y="${t.y + 4}" width="${t.w - 18}" height="${t.h - 8}" rx="4"></rect>
      </clipPath>
    `).join("");

    const defs = `
      <defs>
        <filter id="er-card-shadow" x="-8%" y="-10%" width="116%" height="130%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.8" flood-color="#0F172A" flood-opacity="0.09" />
        </filter>
        <marker id="er-one" viewBox="0 0 12 12" refX="2" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
          <path d="M 4.5 1.5 L 4.5 10.5" stroke="var(--edge-stroke)" stroke-width="1.8" fill="none" stroke-linecap="round" />
        </marker>
        <marker id="er-one-active" viewBox="0 0 12 12" refX="2" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
          <path d="M 4.5 1.5 L 4.5 10.5" stroke="var(--edge-active)" stroke-width="2" fill="none" stroke-linecap="round" />
        </marker>
        <marker id="er-many" viewBox="0 0 14 14" refX="12" refY="7" markerWidth="11" markerHeight="11" orient="auto">
          <path d="M 1 7 L 12 2 M 1 7 L 12 7 M 1 7 L 12 12" stroke="var(--edge-stroke)" stroke-width="1.6" fill="none" stroke-linecap="round" />
        </marker>
        <marker id="er-many-active" viewBox="0 0 14 14" refX="12" refY="7" markerWidth="11" markerHeight="11" orient="auto">
          <path d="M 1 7 L 12 2 M 1 7 L 12 7 M 1 7 L 12 12" stroke="var(--edge-active)" stroke-width="1.9" fill="none" stroke-linecap="round" />
        </marker>
        ${clipDefs}
      </defs>
    `;

    const edges = SCHEMA_EDGES.map((e) => {
      const a = tableMap[e.from];
      const b = tableMap[e.to];
      const pts = getSchemaRoute(e, tableMap);
      const d = roundedOrthoPath(pts, 10);
      const match = activeDomain === "all" || a.domain === activeDomain || b.domain === activeDomain;
      return `
        <g class="svg-edge is-er ${match ? "" : "dimmed"}"
           data-er-edge="${esc(e.from)}->${esc(e.to)}"
           data-from="${esc(e.from)}"
           data-to="${esc(e.to)}"
           data-domain-match="${match}">
          <path class="edge-path" d="${d}" marker-start="url(#er-one)" marker-end="url(#er-many)" />
        </g>
      `;
    }).join("");

    const nodes = SCHEMA_TABLES.map((t) => {
      const match = activeDomain === "all" || t.domain === activeDomain;
      const isSel = t.name === selectedTable;
      const accent = DOMAIN_ACCENTS[t.domain] || DOMAIN_ACCENTS.infra;
      const lines = splitTableName(t.name);
      const titleSvg = lines.length === 2
        ? `<text class="node-title" x="${t.x + 16}" y="${t.y + 19}" font-size="11.5" font-weight="700" font-family="var(--font-mono)">
             <tspan x="${t.x + 16}" dy="0">${esc(lines[0])}</tspan>
             <tspan x="${t.x + 16}" dy="14">${esc(lines[1])}</tspan>
           </text>`
        : `<text class="node-title" x="${t.x + 16}" y="${t.y + 21}" font-size="11.5" font-weight="700" font-family="var(--font-mono)">${esc(lines[0])}</text>`;
      const subY = lines.length === 2 ? t.y + 52 : t.y + 39;

      return `
        <g class="svg-node ${isSel ? "selected" : ""} ${match ? "" : "dimmed"}"
           data-table="${t.name}"
           data-domain-match="${match}"
           tabindex="0" role="button" aria-label="Table ${esc(t.name)}">
          <title>${esc(t.name)} (${esc(t.migration)} · ${t.columns.length} cols)</title>
          <rect class="node-halo" x="${t.x - 3}" y="${t.y - 3}" width="${t.w + 6}" height="${t.h + 6}" rx="10"></rect>
          <rect class="node-box" x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" rx="8" filter="url(#er-card-shadow)"></rect>
          <g clip-path="url(#clip-tbl-card-${t.name})">
            <rect x="${t.x}" y="${t.y}" width="5" height="${t.h}" fill="${accent}"></rect>
          </g>
          <g clip-path="url(#clip-tbl-${t.name})">
            ${titleSvg}
            <text class="node-meta" x="${t.x + 16}" y="${subY}" font-size="10.5">${esc(t.migration)} · ${t.columns.length} cols</text>
          </g>
        </g>
      `;
    }).join("");

    svg.innerHTML = `${defs}<g class="edges">${edges}</g><g class="nodes">${nodes}</g>`;
    applySchemaHighlight();

    $$("[data-table]", svg).forEach((el) => {
      const name = el.getAttribute("data-table");
      const select = () => selectTable(name);
      el.addEventListener("click", select);
      el.addEventListener("mouseenter", () => {
        hoveredTable = name;
        applySchemaHighlight();
      });
      el.addEventListener("mouseleave", () => {
        hoveredTable = null;
        applySchemaHighlight();
      });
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
