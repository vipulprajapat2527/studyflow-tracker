/**
 * MeShine Shared In-Tracker Navigation & Overlay Stack (navStack.js)
 *
 * Behavior:
 * - One navigation stack for the CURRENT tracker only: [{ view, subTab?, scrollY? }], capped at 30.
 * - Switching trackers clears the stack and starts fresh on the new tracker's Home/Dash root.
 * - Overlay stack (sidebar, dialogs, bottom sheets, pickers, full-screen sheets like Active Workout,
 *   Create Habit, Alarm editor, Plate calculator, Weekly Summary) closes top-most first on Back.
 * - Active Workout in progress triggers its existing "Discard workout?" dialog on Back and never exits.
 * - Running timers, Sleep Now, and step counter are never stopped by Back.
 * - At tracker root: first Back shows "Press back again to exit" toast for 2s; second Back within 2s exits.
 * - Single Capacitor App "backButton" listener (no bundler: window.Capacitor.Plugins.App.addListener).
 */
(function (global) {
  "use strict";

  if (global.MeShineNav && global.MeShineNav.__initialized) {
    return;
  }

  const MAX_STACK_SIZE = 30;
  const EXIT_TOAST_DURATION_MS = 2000;
  const DEBUG_TOAST_DURATION_MS = 1800;

  const MODULE_ROOTS = {
    study: "dashboard",
    habit: "habits-dashboard",
    goal: "goals-dashboard",
    expense: "expense-dashboard",
    workout: "workout-dashboard",
    sleep: "sleep-dashboard",
    water: "water-dashboard",
    step: "step-dashboard",
  };

  // Sub-tab selectors per view for automatic capture & restore
  const SUB_TAB_CONFIG = {
    study: {
      container: "#view-study",
      activeSelector: ".timer-tab.active",
      attr: "data-timer",
      itemSelector: (val) => `#view-study .timer-tab[data-timer="${val}"]`,
    },
    "workout-routines": {
      container: "#view-workout-routines",
      activeSelector: ".workout-tab-btn.active",
      attr: "data-tab",
      itemSelector: (val) => `#view-workout-routines .workout-tab-btn[data-tab="${val}"]`,
    },
    "workout-analytics": {
      container: "#workoutAnalyticsTabsBar",
      activeSelector: ".workout-tab-btn.active",
      attr: "data-tab",
      itemSelector: (val) => `#workoutAnalyticsTabsBar .workout-tab-btn[data-tab="${val}"]`,
    },
    "sleep-analytics": {
      container: "#sleepPeriodToggle",
      activeSelector: ".sleep-segmented__btn.active, .sleep-segmented__btn[aria-pressed='true']",
      attr: "data-sleep-period",
      itemSelector: (val) => `#sleepPeriodToggle .sleep-segmented__btn[data-sleep-period="${val}"]`,
    },
    "water-logs": {
      container: "#waterHistoryToggle",
      activeSelector: ".wt-segmented__btn.active, .wt-segmented__btn[aria-pressed='true']",
      attr: "data-wt-period",
      itemSelector: (val) => `#waterHistoryToggle .wt-segmented__btn[data-wt-period="${val}"]`,
    },
    "step-calendar": {
      container: "#stepHistPeriodBar",
      activeSelector: "[data-step-period].is-active, [data-step-period][aria-pressed='true']",
      attr: "data-step-period",
      itemSelector: (val) => `#stepHistPeriodBar [data-step-period="${val}"]`,
    },
    "step-analytics": {
      container: "#stepStatsTablist",
      activeSelector: "[data-step-tab][aria-selected='true']",
      attr: "data-step-tab",
      itemSelector: (val) => `#stepStatsTablist [data-step-tab="${val}"]`,
    },
  };

  const STYLE_MODAL_CLOSERS = {
    "hb-modal": () => {
      if (typeof global.hbCloseModal === "function") {
        global.hbCloseModal();
      } else {
        const el = document.getElementById("hb-modal");
        if (el) el.style.display = "none";
      }
    },
    "gl-modal": () => {
      if (typeof global.glCloseModal === "function") {
        global.glCloseModal();
      } else {
        const el = document.getElementById("gl-modal");
        if (el) el.style.display = "none";
      }
    },
    "ex-modal": () => {
      if (typeof global.exCloseModal === "function") {
        global.exCloseModal();
      } else {
        const el = document.getElementById("ex-modal");
        if (el) el.style.display = "none";
      }
    },
  };

  let currentModule = "study";
  let navStack = [];
  let overlayStack = [];

  let viewRenderer = null;
  let moduleSwitcher = null;

  let hasCapacitorBackListener = false;
  let capBackHandle = null;
  let capStateHandle = null;
  let capResumeHandle = null;
  let capUrlHandle = null;

  let exitArmedUntil = 0;
  let exitToastTimer = null;
  let exitToastEl = null;
  let debugToastTimer = null;
  let debugToastEl = null;

  let listenersBound = false;
  let overlayObserver = null;
  let dialogCounter = 0;

  // --- Helpers ---

  function getCapacitorAppPlugin() {
    try {
      const cap = global.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.App) {
        return cap.Plugins.App;
      }
    } catch (_) {}
    return null;
  }

  function getRootViewForModule(moduleKey) {
    return MODULE_ROOTS[moduleKey] || "dashboard";
  }

  function inferModuleFromView(viewName) {
    if (!viewName) return currentModule;
    if (viewName === "settings") return currentModule;
    const el = document.getElementById("view-" + viewName);
    const mod = el && el.getAttribute("data-module");
    if (mod && mod !== "all" && MODULE_ROOTS[mod]) {
      return mod;
    }
    for (const key of Object.keys(MODULE_ROOTS)) {
      if (MODULE_ROOTS[key] === viewName) return key;
    }
    return currentModule;
  }

  function getScrollY() {
    try {
      const el = document.scrollingElement || document.documentElement;
      return Math.max(0, Math.round((el && el.scrollTop) || global.scrollY || 0));
    } catch (_) {
      return 0;
    }
  }

  function restoreScrollY(y) {
    const targetY = typeof y === "number" && Number.isFinite(y) ? Math.max(0, y) : 0;
    const apply = () => {
      try {
        if (typeof global.scrollTo === "function") {
          global.scrollTo(0, targetY);
        }
        const el = document.scrollingElement || document.documentElement;
        if (el) el.scrollTop = targetY;
      } catch (_) {}
    };
    if (typeof global.requestAnimationFrame === "function") {
      global.requestAnimationFrame(apply);
    } else {
      setTimeout(apply, 0);
    }
  }

  function getActiveSubTab(viewName) {
    const cfg = SUB_TAB_CONFIG[viewName];
    if (!cfg) return null;
    try {
      const root = document.querySelector(cfg.container);
      if (!root) return null;
      const activeBtn = root.querySelector(cfg.activeSelector);
      return activeBtn ? activeBtn.getAttribute(cfg.attr) || null : null;
    } catch (_) {
      return null;
    }
  }

  function applySubTab(viewName, subTab) {
    if (!subTab) return;
    const cfg = SUB_TAB_CONFIG[viewName];
    if (!cfg) return;
    try {
      const current = getActiveSubTab(viewName);
      if (current === subTab) return;
      const btn = document.querySelector(cfg.itemSelector(subTab));
      if (btn && typeof btn.click === "function") {
        btn.click();
      }
    } catch (_) {}
  }

  // --- Exit Toast ("Press back again to exit") & Temporary Back Debug Toast ---

  function ensureDebugBackToast() {
    if (debugToastEl && document.body.contains(debugToastEl)) {
      return debugToastEl;
    }
    const el = document.createElement("div");
    el.id = "meshiBackDebugToast";
    el.style.cssText = [
      "position:fixed",
      "left:50%",
      "top:calc(14px + env(safe-area-inset-top, 0px))",
      "transform:translateX(-50%)",
      "background:rgba(15, 23, 42, 0.92)",
      "color:#f8fafc",
      "font-family:monospace",
      "font-size:12px",
      "font-weight:700",
      "padding:6px 12px",
      "border-radius:999px",
      "border:1px solid rgba(255,255,255,0.2)",
      "box-shadow:0 4px 14px rgba(0,0,0,0.35)",
      "z-index:2147483001",
      "pointer-events:none",
      "white-space:nowrap",
      "opacity:0",
      "visibility:hidden",
      "transition:opacity 140ms ease",
    ].join(";");
    document.body.appendChild(el);
    debugToastEl = el;
    return el;
  }

  function showDebugBackToast(stackLen, hasOverlay) {
    if (!document.body) return;
    const el = ensureDebugBackToast();
    el.textContent = `BACK: stack=${stackLen}, overlay=${hasOverlay ? "yes" : "no"}`;
    el.style.visibility = "visible";
    el.style.opacity = "1";
    if (debugToastTimer !== null) {
      clearTimeout(debugToastTimer);
    }
    debugToastTimer = setTimeout(() => {
      debugToastTimer = null;
      if (debugToastEl) {
        debugToastEl.style.opacity = "0";
        debugToastEl.style.visibility = "hidden";
      }
    }, DEBUG_TOAST_DURATION_MS);
  }

  function ensureExitToast() {
    if (exitToastEl && document.body.contains(exitToastEl)) {
      return exitToastEl;
    }
    const el = document.createElement("div");
    el.id = "meshiExitToast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.textContent = "Press back again to exit";
    el.style.cssText = [
      "position:fixed",
      "left:50%",
      "bottom:calc(var(--mobile-nav-height, 70px) + 28px + env(safe-area-inset-bottom, 0px))",
      "transform:translateX(-50%) translateY(8px)",
      "background:rgba(20, 22, 29, 0.94)",
      "color:#ffffff",
      "font-family:var(--font-body, system-ui, -apple-system, sans-serif)",
      "font-size:13px",
      "font-weight:600",
      "line-height:1.2",
      "padding:10px 18px",
      "border-radius:999px",
      "border:1px solid rgba(255,255,255,0.12)",
      "box-shadow:0 8px 24px rgba(0,0,0,0.32)",
      "z-index:2147483000",
      "pointer-events:none",
      "white-space:nowrap",
      "opacity:0",
      "visibility:hidden",
      "transition:opacity 180ms ease, transform 180ms ease, visibility 180ms ease",
    ].join(";");

    try {
      if (
        typeof global.matchMedia === "function" &&
        global.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        el.style.transition = "none";
      }
    } catch (_) {}

    document.body.appendChild(el);
    exitToastEl = el;
    return el;
  }

  function showExitToast() {
    const el = ensureExitToast();
    el.style.visibility = "visible";
    el.style.opacity = "1";
    el.style.transform = "translateX(-50%) translateY(0)";
  }

  function hideExitToast() {
    if (exitToastEl) {
      exitToastEl.style.opacity = "0";
      exitToastEl.style.visibility = "hidden";
      exitToastEl.style.transform = "translateX(-50%) translateY(8px)";
    }
  }

  function cancelExitArmed() {
    exitArmedUntil = 0;
    if (exitToastTimer !== null) {
      clearTimeout(exitToastTimer);
      exitToastTimer = null;
    }
    hideExitToast();
  }

  // --- Overlay Stack Management ---

  function registerOverlay(id, closeFn, options) {
    if (!id || typeof closeFn !== "function") return;
    cancelExitArmed();
    const existingIdx = overlayStack.findIndex((item) => item.id === id);
    if (existingIdx !== -1) {
      overlayStack.splice(existingIdx, 1);
    }
    overlayStack.push({
      id: id,
      closeFn: closeFn,
      isAlive: options && typeof options.isAlive === "function" ? options.isAlive : null,
    });
  }

  function unregisterOverlay(id) {
    if (!id) return;
    const idx = overlayStack.findIndex((item) => item.id === id);
    if (idx !== -1) {
      overlayStack.splice(idx, 1);
    }
  }

  function isElementVisibleOverlay(el) {
    if (!el || !document.body.contains(el)) return false;
    if (el.tagName === "DIALOG") {
      return !!el.open;
    }
    if (el.id === "workoutActiveScreen") {
      const disp = el.style.display;
      return !!disp && disp !== "none";
    }
    if (STYLE_MODAL_CLOSERS[el.id]) {
      const disp = el.style.display;
      return !!disp && disp !== "none";
    }
    if (el.id === "workoutPrCelebrationOverlay") {
      return el.style.display !== "none" && !el.hidden;
    }
    if (
      el.classList &&
      (el.classList.contains("modal-overlay") || el.classList.contains("modal-backdrop")) &&
      !el.classList.contains("workout-smart-modal-overlay")
    ) {
      return !el.hidden && el.style.display !== "none";
    }
    return false;
  }

  function getModalCloseFn(el) {
    if (el.tagName === "DIALOG") {
      return () => {
        try {
          if (el.open && typeof el.close === "function") {
            el.close();
          }
        } catch (_) {}
      };
    }

    if (el.id === "workoutActiveScreen") {
      return () => {
        // Active Workout in progress: Back shows the existing "Discard workout?" dialog, never exits.
        const discardModal = document.getElementById("workoutDiscardModal");
        if (discardModal) {
          discardModal.hidden = false;
          syncOverlayElement(discardModal);
        }
        return { keepOverlay: true };
      };
    }

    if (STYLE_MODAL_CLOSERS[el.id]) {
      return STYLE_MODAL_CLOSERS[el.id];
    }

    if (el.id === "subjectModal") {
      return () => {
        const cancelBtn = document.getElementById("closeModal") || document.getElementById("cancelModal");
        if (cancelBtn && typeof cancelBtn.click === "function") {
          cancelBtn.click();
        } else {
          el.hidden = true;
        }
      };
    }

    if (el.id === "workoutSummaryModal") {
      return () => {
        const doneBtn = document.getElementById("btnSummaryDone");
        if (doneBtn && typeof doneBtn.click === "function") {
          doneBtn.click();
        } else {
          el.hidden = true;
        }
      };
    }

    if (el.id === "workoutPrCelebrationOverlay") {
      return () => {
        if (el.parentNode) {
          el.parentNode.removeChild(el);
        } else {
          el.style.display = "none";
        }
      };
    }

    return () => {
      el.hidden = true;
    };
  }

  function getOverlayKeyForElement(el) {
    if (!el.id) {
      dialogCounter += 1;
      el.dataset.meshiOverlayId = el.dataset.meshiOverlayId || "anon-" + dialogCounter;
    }
    const baseId = el.id || el.dataset.meshiOverlayId;
    if (el.tagName === "DIALOG") return "dialog:" + baseId;
    if (el.id === "workoutActiveScreen") return "screen:workoutActiveScreen";
    return "modal:" + baseId;
  }

  function syncOverlayElement(el) {
    if (!el || el.nodeType !== 1) return;
    const isTrackedType =
      el.tagName === "DIALOG" ||
      el.id === "workoutActiveScreen" ||
      !!STYLE_MODAL_CLOSERS[el.id] ||
      el.id === "workoutPrCelebrationOverlay" ||
      (el.classList &&
        (el.classList.contains("modal-overlay") || el.classList.contains("modal-backdrop")) &&
        !el.classList.contains("workout-smart-modal-overlay"));

    if (!isTrackedType) return;

    const key = getOverlayKeyForElement(el);
    if (isElementVisibleOverlay(el)) {
      if (!overlayStack.some((item) => item.id === key)) {
        registerOverlay(key, getModalCloseFn(el), {
          isAlive: () => isElementVisibleOverlay(el),
        });
      }
    } else {
      unregisterOverlay(key);
    }
  }

  function syncAllDomOverlays() {
    // Prune dead DOM-backed overlays first
    overlayStack = overlayStack.filter((item) => {
      if (typeof item.isAlive === "function") {
        try {
          return !!item.isAlive();
        } catch (_) {
          return false;
        }
      }
      return true;
    });

    // Catch any synchronously opened overlays before MutationObserver fires
    const activeScreen = document.getElementById("workoutActiveScreen");
    if (activeScreen) syncOverlayElement(activeScreen);

    Object.keys(STYLE_MODAL_CLOSERS).forEach((id) => {
      const el = document.getElementById(id);
      if (el) syncOverlayElement(el);
    });

    document.querySelectorAll("dialog[open]").forEach((dlg) => {
      syncOverlayElement(dlg);
    });

    document
      .querySelectorAll(".modal-overlay:not(.workout-smart-modal-overlay):not([hidden]), .modal-backdrop:not([hidden])")
      .forEach((modal) => {
        syncOverlayElement(modal);
      });

    const prOverlay = document.getElementById("workoutPrCelebrationOverlay");
    if (prOverlay) syncOverlayElement(prOverlay);

    // Also sync sidebar if open (via appDrawer or directly via .open/.active class)
    const sidebar = document.getElementById("sidebar");
    const sidebarIsOpen = !!(
      sidebar &&
      (sidebar.classList.contains("open") ||
        sidebar.classList.contains("active") ||
        (global.appDrawer && typeof global.appDrawer.isOpen === "function" && global.appDrawer.isOpen()))
    );
    if (sidebarIsOpen) {
      if (!overlayStack.some((item) => item.id === "sidebar")) {
        registerOverlay(
          "sidebar",
          () => {
            if (global.appDrawer && typeof global.appDrawer.close === "function") {
              global.appDrawer.close();
            } else {
              sidebar.classList.remove("open", "active");
              document.getElementById("appScrim")?.classList.remove("active");
              document.getElementById("sidebarOverlay")?.classList.remove("active");
              document.body.classList.remove("sidebar-open");
              document.documentElement.classList.remove("sidebar-open");
            }
          },
          {
            isAlive: () =>
              sidebar.classList.contains("open") ||
              sidebar.classList.contains("active") ||
              !!(global.appDrawer && typeof global.appDrawer.isOpen === "function" && global.appDrawer.isOpen()),
          }
        );
      }
    }
  }

  function initOverlayObservers() {
    if (overlayObserver || !document.body) return;

    // Native <dialog> close event does not bubble; capture it at document level
    document.addEventListener(
      "close",
      (e) => {
        if (e.target && e.target.tagName === "DIALOG") {
          unregisterOverlay(getOverlayKeyForElement(e.target));
        }
      },
      true
    );

    if (typeof global.MutationObserver === "function") {
      overlayObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === "attributes" && m.target) {
            syncOverlayElement(m.target);
          } else if (m.type === "childList") {
            m.addedNodes.forEach((node) => {
              if (node && node.nodeType === 1) {
                syncOverlayElement(node);
              }
            });
            m.removedNodes.forEach((node) => {
              if (node && node.nodeType === 1 && node.id) {
                unregisterOverlay(getOverlayKeyForElement(node));
              }
            });
          }
        }
      });

      overlayObserver.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["open", "hidden", "style", "class"],
      });
    }
  }

  // --- Navigation Stack API ---

  function resetForTracker(moduleKey, rootViewOverride, subTabOverride) {
    const resolvedModule = MODULE_ROOTS[moduleKey] ? moduleKey : currentModule || "study";
    const rootView = rootViewOverride || getRootViewForModule(resolvedModule);
    currentModule = resolvedModule;
    navStack = [
      {
        view: rootView,
        subTab: subTabOverride !== undefined ? subTabOverride : getActiveSubTab(rootView),
        scrollY: 0,
      },
    ];
    cancelExitArmed();
  }

  function push(viewName, opts) {
    if (!viewName) return;
    cancelExitArmed();

    const options = opts || {};
    const subTab =
      options.subTab !== undefined ? options.subTab : getActiveSubTab(viewName);

    if (navStack.length === 0) {
      const inferredMod = inferModuleFromView(viewName);
      currentModule = inferredMod;
      navStack.push({ view: viewName, subTab: subTab, scrollY: 0 });
      return;
    }

    const top = navStack[navStack.length - 1];
    if (top.view === viewName) {
      // No duplicates when the same page is tapped again; keep latest subTab
      if (subTab !== null && subTab !== undefined) {
        top.subTab = subTab;
      }
      return;
    }

    // Save current page's latest sub-tab & scroll position before pushing next page
    top.subTab = getActiveSubTab(top.view) || top.subTab || null;
    top.scrollY = getScrollY();

    navStack.push({
      view: viewName,
      subTab: subTab,
      scrollY: 0,
    });

    // Cap at MAX_STACK_SIZE (30), preserving root entry at index 0
    while (navStack.length > MAX_STACK_SIZE) {
      navStack.splice(1, 1);
    }
  }

  function updateSubTab(subTab) {
    if (navStack.length === 0) return;
    const top = navStack[navStack.length - 1];
    top.subTab = subTab || getActiveSubTab(top.view);
  }

  function setRoot(moduleKey, viewName, subTab) {
    const resolvedModule = MODULE_ROOTS[moduleKey]
      ? moduleKey
      : inferModuleFromView(viewName);
    const rootView = viewName || getRootViewForModule(resolvedModule);

    if (typeof moduleSwitcher === "function" && resolvedModule !== currentModule) {
      moduleSwitcher(resolvedModule, rootView);
    } else {
      resetForTracker(resolvedModule, rootView, subTab);
      if (typeof viewRenderer === "function") {
        viewRenderer(rootView);
      }
    }

    if (subTab) {
      applySubTab(rootView, subTab);
      updateSubTab(subTab);
    }
  }

  function parseLaunchTarget(urlString) {
    try {
      const url = new URL(urlString || global.location.href, global.location.origin);
      const trackerParam =
        url.searchParams.get("tracker") || url.searchParams.get("module");
      const viewParam =
        url.searchParams.get("view") || url.searchParams.get("page");
      const subTabParam =
        url.searchParams.get("subTab") || url.searchParams.get("tab");
      const hashView = url.hash ? url.hash.replace(/^#/, "").replace(/^view-/, "") : "";

      let targetView = viewParam || "";
      if (!targetView && hashView && document.getElementById("view-" + hashView)) {
        targetView = hashView;
      }

      let targetModule =
        trackerParam && MODULE_ROOTS[trackerParam] ? trackerParam : null;
      if (!targetModule && targetView) {
        const viewEl = document.getElementById("view-" + targetView);
        const mod = viewEl && viewEl.getAttribute("data-module");
        if (mod && MODULE_ROOTS[mod]) {
          targetModule = mod;
        }
      }

      if (targetModule || targetView) {
        return {
          module: targetModule || inferModuleFromView(targetView),
          view: targetView || getRootViewForModule(targetModule),
          subTab: subTabParam || null,
        };
      }
    } catch (_) {}
    return null;
  }

  // --- Single Back Handler (Rules 1 -> 2 -> 3) ---

  function handleBack() {
    const now = Date.now();
    syncAllDomOverlays();

    const hasOverlay = overlayStack.length > 0;
    showDebugBackToast(navStack.length, hasOverlay); // TEMP DEBUG: delete this line to remove debug toast

    // 1. If a sidebar/sheet/dialog is open, close ONLY the top one
    if (hasOverlay) {
      cancelExitArmed();
      const topOverlay = overlayStack[overlayStack.length - 1];
      let res = null;
      try {
        res = topOverlay.closeFn();
      } catch (_) {}
      if (!(res && res.keepOverlay)) {
        unregisterOverlay(topOverlay.id);
      }
      return { handled: true, action: "overlay", id: topOverlay.id };
    }

    // 2. Else if current tracker's page stack has a previous page, pop it and show it
    if (navStack.length > 1) {
      cancelExitArmed();
      navStack.pop();
      const prev = navStack[navStack.length - 1];

      if (typeof viewRenderer === "function") {
        viewRenderer(prev.view);
      }
      if (prev.subTab) {
        applySubTab(prev.view, prev.subTab);
      }
      restoreScrollY(prev.scrollY);
      return { handled: true, action: "pop", view: prev.view, subTab: prev.subTab || null };
    }

    // 3. Else at tracker Home: first Back shows exit toast; second Back within 2s exits
    if (exitArmedUntil > now) {
      cancelExitArmed();
      const appPlugin = getCapacitorAppPlugin();
      if (appPlugin && typeof appPlugin.exitApp === "function") {
        appPlugin.exitApp();
      }
      return { handled: true, action: "exit" };
    }

    exitArmedUntil = now + EXIT_TOAST_DURATION_MS;
    showExitToast();

    if (exitToastTimer !== null) {
      clearTimeout(exitToastTimer);
    }
    exitToastTimer = setTimeout(() => {
      exitToastTimer = null;
      exitArmedUntil = 0;
      hideExitToast();
    }, EXIT_TOAST_DURATION_MS);

    return { handled: true, action: "exit-toast" };
  }

  // --- Single Global Listener Setup ---

  function bindGlobalListeners() {
    if (listenersBound) return;
    listenersBound = true;

    // 1. Sub-tab click tracking (updates current stack entry's subTab without pushing duplicates)
    document.addEventListener("click", (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== "function") return;
      if (navStack.length === 0) return;

      const top = navStack[navStack.length - 1];
      const cfg = SUB_TAB_CONFIG[top.view];
      if (!cfg) return;
      const container = document.querySelector(cfg.container);
      if (!container || !container.contains(target)) return;

      const btn = target.closest(`[${cfg.attr}]`);
      if (btn) {
        const val = btn.getAttribute(cfg.attr);
        if (val) {
          top.subTab = val;
        }
      }
    });

    // 2. Exactly ONE backButton listener via Capacitor App plugin (no bundler)
    const appPlugin = getCapacitorAppPlugin();
    if (appPlugin && typeof appPlugin.addListener === "function") {
      try {
        const maybeBack = appPlugin.addListener("backButton", handleBack);
        hasCapacitorBackListener = true;
        if (maybeBack && typeof maybeBack.then === "function") {
          maybeBack
            .then((h) => {
              capBackHandle = h;
            })
            .catch(() => {
              hasCapacitorBackListener = false;
            });
        } else {
          capBackHandle = maybeBack;
        }
      } catch (_) {
        hasCapacitorBackListener = false;
      }

      try {
        capStateHandle = appPlugin.addListener("appStateChange", (state) => {
          if (state && state.isActive) {
            onAppResume();
          }
        });
      } catch (_) {}

      try {
        capResumeHandle = appPlugin.addListener("resume", () => {
          onAppResume();
        });
      } catch (_) {}

      try {
        capUrlHandle = appPlugin.addListener("appUrlOpen", (evt) => {
          if (evt && evt.url) {
            const target = parseLaunchTarget(evt.url);
            if (target) {
              setRoot(target.module, target.view, target.subTab);
            }
          }
        });
      } catch (_) {}
    }

    // 3. App background -> resume preservation
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        onAppResume();
      }
    });
    global.addEventListener("pageshow", () => {
      onAppResume();
    });
  }

  function onAppResume() {
    // Keep current tracker's navStack completely intact across background/resume.
    if (exitArmedUntil && Date.now() >= exitArmedUntil) {
      cancelExitArmed();
    }
    syncAllDomOverlays();
  }

  function init() {
    bindGlobalListeners();
    initOverlayObservers();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  global.MeShineNav = {
    __initialized: true,
    MAX_STACK_SIZE: MAX_STACK_SIZE,
    MODULE_ROOTS: MODULE_ROOTS,
    setViewRenderer: function (fn) {
      viewRenderer = typeof fn === "function" ? fn : null;
    },
    setModuleSwitcher: function (fn) {
      moduleSwitcher = typeof fn === "function" ? fn : null;
    },
    resetForTracker: resetForTracker,
    push: push,
    updateSubTab: updateSubTab,
    setRoot: setRoot,
    parseLaunchTarget: parseLaunchTarget,
    registerOverlay: registerOverlay,
    unregisterOverlay: unregisterOverlay,
    hasOpenOverlays: function () {
      syncAllDomOverlays();
      return overlayStack.length > 0;
    },
    getStack: function () {
      return navStack.map((entry) => Object.assign({}, entry));
    },
    getOverlayStack: function () {
      syncAllDomOverlays();
      return overlayStack.map((o) => o.id);
    },
    getCurrentModule: function () {
      return currentModule;
    },
    handleBack: handleBack,
    _syncOverlays: syncAllDomOverlays,
    _getDebugState: function () {
      syncAllDomOverlays();
      return {
        currentModule: currentModule,
        stack: navStack.map((e) => Object.assign({}, e)),
        overlays: overlayStack.map((o) => o.id),
        exitArmed: exitArmedUntil > Date.now(),
        hasCapacitorBackListener: hasCapacitorBackListener,
      };
    },
  };
})(window);
