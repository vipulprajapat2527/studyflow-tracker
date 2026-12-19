/**
 * MeShine Shared Finger-Following Swipe Pager (swipePager.js)
 *
 * Smooth native-feeling horizontal swipe navigation across all 8 trackers'
 * main bottom-bar views and real multi-panel sub-tab groups.
 *
 * - GPU-only translate3d transforms (will-change: transform during drag only)
 * - 10px direction lock (< 30deg horizontal locks & prevents vertical scroll)
 * - 0.3x rubber-band edge resistance on first/last pages
 * - >35% width OR >0.4 px/ms flick velocity completes; otherwise snaps back
 * - 250-300ms ease-out cubic-bezier(0.22, 1, 0.36, 1) scaled by remaining distance
 * - Respects prefers-reduced-motion
 * - Nested sub-tab pagers yield at edges to the outer main-page pager
 * - Preserves sidebar edge zone (<= 24px), horizontal scrollers, inputs, overlays,
 *   long-press/reorder targets, taps, and MeShineNav back stack
 */
(function (global) {
  "use strict";

  if (global.SwipePager && global.SwipePager.__initialized) {
    return;
  }

  // ===== Constants =====
  const EDGE_GUARD_LEFT_PX = 24;
  const LOCK_DISTANCE_PX = 10;
  const MAX_HORIZONTAL_TAN = Math.tan((30 * Math.PI) / 180); // ~0.57735 (30deg)
  const RUBBER_BAND_FACTOR = 0.3;
  const COMPLETE_THRESHOLD_RATIO = 0.35;
  const FLICK_VELOCITY_PX_MS = 0.4;
  const MIN_FLICK_DISTANCE_PX = 14;
  const BASE_ANIM_MS = 280;
  const MIN_ANIM_MS = 120;
  const MAX_ANIM_MS = 300;
  const ANIM_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
  const VELOCITY_WINDOW_MS = 100;
  const GHOST_CLICK_GUARD_MS = 360;

  const INTERACTIVE_BLOCK_SELECTOR = [
    "input",
    "textarea",
    "select",
    "option",
    "[contenteditable='true']",
    "[contenteditable='']",
    "[role='slider']",
    ".color-picker",
    "[data-no-swipe]",
    "[data-swipe-ignore]",
    "[draggable='true']",
    ".drag-handle",
    ".sortable-handle",
    "[data-reorder]",
    "[data-long-press]",
    "#btnWaterQuickDrink",
    ".mobile-nav",
    ".topbar",
    ".sidebar",
    "#appScrim",
    "#sidebarOverlay",
  ].join(", ");

  const instances = [];
  let activeGestureOwner = null;
  let isProgrammaticClick = false;
  let ghostClickTimer = null;
  let ghostClickHandler = null;
  let ghostResetHandler = null;
  let normalClickClearBound = false;

  // ===== Shared Guards & Utilities =====

  function prefersReducedMotion() {
    try {
      return !!(
        typeof global.matchMedia === "function" &&
        global.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    } catch (_) {
      return false;
    }
  }

  function isSidebarOpen() {
    if (
      document.body.classList.contains("sidebar-open") ||
      document.documentElement.classList.contains("sidebar-open")
    ) {
      return true;
    }
    const sidebar = document.getElementById("sidebar") || document.querySelector(".sidebar");
    if (
      sidebar &&
      (sidebar.classList.contains("open") || sidebar.classList.contains("active"))
    ) {
      return true;
    }
    if (
      global.appDrawer &&
      typeof global.appDrawer.isOpen === "function" &&
      global.appDrawer.isOpen()
    ) {
      return true;
    }
    return false;
  }

  function isOverlayOrModalOpen() {
    if (isSidebarOpen()) return true;

    // Study fullscreen focus timer
    if (document.body.classList.contains("fullscreen-timer-active")) {
      return true;
    }

    // Auth gate screen
    const authScreen = document.getElementById("authScreen");
    if (authScreen) {
      const disp = authScreen.style.display || global.getComputedStyle(authScreen).display;
      if (disp && disp !== "none") return true;
    }

    // Native <dialog open> (Sleep / Water / Step sheets, Alarm editor, confirm dialogs)
    if (document.querySelector("dialog[open]")) {
      return true;
    }

    // Full-screen Active Workout screen
    const activeWorkout = document.getElementById("workoutActiveScreen");
    if (activeWorkout && activeWorkout.style.display && activeWorkout.style.display !== "none") {
      return true;
    }

    // Habit / Goal / Expense inline-style modals
    const styleModals = ["hb-modal", "gl-modal", "ex-modal"];
    for (let i = 0; i < styleModals.length; i++) {
      const m = document.getElementById(styleModals[i]);
      if (m && m.style.display && m.style.display !== "none") {
        return true;
      }
    }

    // WorkoutSmart dynamic modal overlays
    if (document.querySelector(".workout-smart-modal-overlay.open")) {
      return true;
    }

    // Standard hidden-attribute modal overlays & backdrops
    const overlays = document.querySelectorAll(
      ".modal-overlay:not(.workout-smart-modal-overlay):not([hidden]), .modal-backdrop:not([hidden])"
    );
    for (let i = 0; i < overlays.length; i++) {
      const el = overlays[i];
      if (el.style.display !== "none") {
        return true;
      }
    }

    return false;
  }

  function isTargetBlocked(target) {
    if (!target || target.nodeType !== 1) return false;
    if (typeof target.closest !== "function") return false;
    if (target.closest(INTERACTIVE_BLOCK_SELECTOR)) return true;
    if (target.closest("dialog, .modal, .modal-overlay, .modal-backdrop")) return true;
    return false;
  }

  /**
   * Checks whether any ancestor between `target` and `stopAt` is horizontally
   * scrollable and can still scroll in the swipe direction.
   * dx < 0 = finger moving left (scrolling content right / towards scrollWidth)
   * dx > 0 = finger moving right (scrolling content left / towards scrollLeft 0)
   */
  function hasHorizontallyScrollableAncestor(target, stopAt, dx) {
    let el = target && target.nodeType === 1 ? target : null;
    while (el && el !== stopAt && el !== document.body && el !== document.documentElement) {
      // Explicit slider / range / horizontal widget inside ancestor chain
      if (el.tagName === "INPUT" && el.type === "range") return true;

      if (el.scrollWidth > el.clientWidth + 2) {
        const style = global.getComputedStyle(el);
        const ox = style && style.overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "overlay") {
          if (dx < 0) {
            if (el.scrollLeft + el.clientWidth < el.scrollWidth - 2) {
              return true;
            }
          } else if (dx > 0) {
            if (el.scrollLeft > 2) {
              return true;
            }
          }
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  function clearGhostClickGuard() {
    if (ghostClickTimer !== null) {
      clearTimeout(ghostClickTimer);
      ghostClickTimer = null;
    }
    if (ghostClickHandler) {
      global.removeEventListener("click", ghostClickHandler, true);
      ghostClickHandler = null;
    }
    if (ghostResetHandler) {
      global.removeEventListener("pointerdown", ghostResetHandler, true);
      global.removeEventListener("touchstart", ghostResetHandler, true);
      ghostResetHandler = null;
    }
  }

  function installGhostClickGuard() {
    clearGhostClickGuard();

    ghostClickHandler = function (ev) {
      if (isProgrammaticClick) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") {
        ev.stopImmediatePropagation();
      }
      clearGhostClickGuard();
    };

    ghostResetHandler = function () {
      clearGhostClickGuard();
    };

    global.addEventListener("click", ghostClickHandler, true);
    global.addEventListener("pointerdown", ghostResetHandler, { capture: true, passive: true });
    global.addEventListener("touchstart", ghostResetHandler, { capture: true, passive: true });
    ghostClickTimer = setTimeout(clearGhostClickGuard, GHOST_CLICK_GUARD_MS);
  }

  function safeProgrammaticClick(btn) {
    if (!btn || typeof btn.click !== "function") return;
    isProgrammaticClick = true;
    try {
      btn.click();
    } finally {
      isProgrammaticClick = false;
    }
  }

  /**
   * Keeps fixed overlays/modals/toasts outside the pager viewport so
   * `contain: layout paint` and layer `transform` never trap `position: fixed`.
   */
  function hoistFixedOverlaysOutOfViewport(viewportEl) {
    if (!viewportEl || !document.body) return;
    let portal = document.getElementById("spFixedPortal");
    if (!portal) {
      portal = document.createElement("div");
      portal.id = "spFixedPortal";
      document.body.appendChild(portal);
    }

    const fixedSelectors = [
      "#hb-modal",
      "#gl-modal",
      "#ex-modal",
      "#workoutActiveScreen",
      "#waterUndoToast",
      ".modal-overlay",
      ".modal-backdrop",
    ].join(", ");

    const nodes = Array.from(viewportEl.querySelectorAll(fixedSelectors));
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      // Skip anything already nested inside another fixed overlay we are hoisting
      if (
        node.parentElement &&
        node.parentElement.closest &&
        node.parentElement.closest(fixedSelectors)
      ) {
        continue;
      }
      portal.appendChild(node);
    }
  }

  function resetPanelScrollTop(panelEl) {
    if (!panelEl) return;
    panelEl.scrollTop = 0;
    if (panelEl.classList.contains("sp-sub-host")) {
      const activeSubPanels = panelEl.querySelectorAll(
        ".sp-sub-viewport--fill > .workout-tab-panel, .sp-sub-viewport--fill > [role='tabpanel']"
      );
      for (let i = 0; i < activeSubPanels.length; i++) {
        activeSubPanels[i].scrollTop = 0;
      }
    }
  }

  // ===== Core SwipePager Factory =====

  /**
   * Creates a finger-following swipe pager instance.
   *
   * config:
   * - container: HTMLElement (element to listen for touch/pointer gestures on)
   * - viewport?: HTMLElement (pager viewport wrapping the layers; defaults to container)
   * - lockHeightDuringDrag?: boolean (lock viewport height during drag for inline sub-pagers)
   * - isEnabled?: () => boolean
   * - isNested?: boolean (if true, yields to outer pager when at edge)
   * - getItems: () => { items: Array<{ key, panelEl, tabEl }>, activeIndex: number }
   * - isTouchInsideArea?: (target, itemsInfo) => boolean
   * - onPreparePanel?: (item) => void (called at most once per drag when neighbor becomes visible)
   * - onActivateItem: (item, prevItem) => void
   * - onDragStart?: (activeTabEl, itemsInfo) => void
   * - onDragProgress?: (progress, activeTabEl, neighborTabEl) => void
   * - onDragEnd?: (activeTabEl, neighborTabEl, completed, durationMs) => void
   */
  function create(config) {
    const cfg = config || {};
    const container = cfg.container;
    const viewport = cfg.viewport || container;
    if (!container || !viewport) return null;

    let destroyed = false;

    // Active gesture state
    let tracking = false;
    let usingPointer = false;
    let pointerId = null;
    let touchId = null;
    let startX = 0;
    let startY = 0;
    let startTarget = null;
    let direction = null; // null | "horizontal" | "vertical" | "yielded"
    let samples = [];

    // Drag & animation visual state
    let dragInfo = null; // { items, activeIndex, currentItem, neighborItem, neighborDir, width, preparedKeys }
    let currentOffset = 0;
    let pendingOffset = null;
    let rafId = null;
    let animating = false;
    let finishAnimFn = null;
    let animTimer = null;

    function resetElementStyles(el) {
      if (!el) return;
      el.classList.remove("sp-layer", "sp-layer--current", "sp-layer--neighbor");
      el.style.transform = "";
      el.style.transition = "";
      el.style.willChange = "";
      el.style.opacity = "";
    }

    function clearDragVisuals(completedItem) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      pendingOffset = null;

      if (dragInfo) {
        if (dragInfo.currentItem && dragInfo.currentItem.panelEl) {
          resetElementStyles(dragInfo.currentItem.panelEl);
        }
        if (dragInfo.neighborItem && dragInfo.neighborItem.panelEl) {
          resetElementStyles(dragInfo.neighborItem.panelEl);
        }
        if (typeof cfg.onDragEnd === "function") {
          cfg.onDragEnd(
            dragInfo.currentItem ? dragInfo.currentItem.tabEl : null,
            dragInfo.neighborItem ? dragInfo.neighborItem.tabEl : null,
            !!completedItem,
            0
          );
        }
      }

      viewport.classList.remove("sp-viewport--dragging", "is-dragging");
      if (cfg.lockHeightDuringDrag) {
        viewport.style.height = "";
      }
      dragInfo = null;
      currentOffset = 0;
    }

    function finalizeAnimationImmediately() {
      if (animating && typeof finishAnimFn === "function") {
        finishAnimFn();
      }
    }

    function hideCurrentNeighbor() {
      if (!dragInfo || !dragInfo.neighborItem) return;
      if (dragInfo.neighborItem.panelEl) {
        resetElementStyles(dragInfo.neighborItem.panelEl);
      }
      dragInfo.neighborItem = null;
      dragInfo.neighborDir = 0;
    }

    function ensureNeighborForDirection(dir) {
      // dir = -1 (swiping left -> next item), dir = +1 (swiping right -> prev item)
      if (!dragInfo) return null;
      if (dragInfo.neighborDir === dir && dragInfo.neighborItem) {
        return dragInfo.neighborItem;
      }

      hideCurrentNeighbor();

      const nextIdx = dragInfo.activeIndex + (dir < 0 ? 1 : -1);
      if (nextIdx < 0 || nextIdx >= dragInfo.items.length) {
        dragInfo.neighborItem = null;
        dragInfo.neighborDir = 0;
        return null;
      }

      const neighbor = dragInfo.items[nextIdx];
      if (!neighbor || !neighbor.panelEl) {
        dragInfo.neighborItem = null;
        dragInfo.neighborDir = 0;
        return null;
      }

      // Pre-render neighbor once at drag start before the first frame moves
      if (
        typeof cfg.onPreparePanel === "function" &&
        !dragInfo.preparedKeys.has(neighbor.key)
      ) {
        dragInfo.preparedKeys.add(neighbor.key);
        try {
          cfg.onPreparePanel(neighbor);
        } catch (_) {}
      }

      const panelEl = neighbor.panelEl;
      panelEl.style.transition = "none";
      panelEl.style.willChange = "transform";
      panelEl.style.opacity = "1";
      panelEl.classList.add("sp-layer", "sp-layer--neighbor");
      resetPanelScrollTop(panelEl);

      dragInfo.neighborItem = neighbor;
      dragInfo.neighborDir = dir;
      return neighbor;
    }

    function renderOffset(dx) {
      if (!dragInfo || !dragInfo.currentItem || !dragInfo.currentItem.panelEl) return;

      const dir = dx < 0 ? -1 : dx > 0 ? 1 : 0;
      let neighbor = null;
      if (dir !== 0) {
        neighbor = ensureNeighborForDirection(dir);
      }

      const width = dragInfo.width;
      let offset = dx;
      if (!neighbor) {
        // Edge resistance (rubber band)
        offset = dx * RUBBER_BAND_FACTOR;
      } else {
        // Clamp to one page width
        if (offset < -width) offset = -width;
        if (offset > width) offset = width;
      }

      currentOffset = offset;

      const curEl = dragInfo.currentItem.panelEl;
      curEl.style.transform = `translate3d(${offset}px, 0, 0)`;

      if (neighbor && neighbor.panelEl) {
        const ratio = width > 0 ? Math.min(1, Math.abs(offset) / width) : 0;
        curEl.style.opacity = (1 - ratio * 0.08).toFixed(3);
        const baseX = dir < 0 ? width : -width;
        neighbor.panelEl.style.transform = `translate3d(${baseX + offset}px, 0, 0)`;
      } else {
        curEl.style.opacity = "1";
      }

      if (typeof cfg.onDragProgress === "function") {
        const progress = width > 0 ? -offset / width : 0;
        cfg.onDragProgress(
          progress,
          dragInfo.currentItem.tabEl,
          neighbor ? neighbor.tabEl : null
        );
      }
    }

    function scheduleRender(dx) {
      pendingOffset = dx;
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (pendingOffset !== null && dragInfo && !animating) {
          const val = pendingOffset;
          pendingOffset = null;
          renderOffset(val);
        }
      });
    }

    function recordSample(x, t) {
      samples.push({ x: x, t: t });
      const cutoff = t - VELOCITY_WINDOW_MS;
      while (samples.length > 2 && samples[0].t < cutoff) {
        samples.shift();
      }
    }

    function computeVelocity(endTimestamp) {
      if (samples.length < 2) return 0;
      const last = samples[samples.length - 1];
      // If user held finger stationary for >100ms before lifting, treat as zero flick velocity
      if (typeof endTimestamp === "number" && endTimestamp - last.t > VELOCITY_WINDOW_MS) {
        return 0;
      }
      let first = samples[0];
      // Prefer a sample ~40-100ms ago if available
      for (let i = samples.length - 2; i >= 0; i--) {
        first = samples[i];
        if (last.t - first.t >= 35) break;
      }
      const dt = last.t - first.t;
      if (dt <= 0 || dt > 260) return 0;
      return (last.x - first.x) / dt; // px/ms
    }

    function startDragSession(initialDx, itemsInfo) {
      const currentItem = itemsInfo.items[itemsInfo.activeIndex];
      if (!currentItem || !currentItem.panelEl) return false;

      const curEl = currentItem.panelEl;
      // Read viewport width once at drag start (never during touchmove)
      const width = viewport.clientWidth || global.innerWidth;
      const savedScrollTop = curEl.scrollTop;

      if (cfg.lockHeightDuringDrag) {
        const lockH = curEl.offsetHeight;
        if (lockH > 0) {
          viewport.style.height = lockH + "px";
        }
      }

      if (typeof cfg.onDragStart === "function") {
        cfg.onDragStart(currentItem.tabEl, itemsInfo);
      }

      viewport.classList.add("sp-viewport--dragging", "is-dragging");

      curEl.style.transition = "none";
      curEl.style.willChange = "transform";
      curEl.style.opacity = "1";
      curEl.classList.add("sp-layer", "sp-layer--current");

      // Preserve current page scroll position with zero jump
      if (curEl.scrollTop !== savedScrollTop) {
        curEl.scrollTop = savedScrollTop;
      }

      dragInfo = {
        items: itemsInfo.items,
        activeIndex: itemsInfo.activeIndex,
        currentItem: currentItem,
        neighborItem: null,
        neighborDir: 0,
        width: width,
        preparedKeys: new Set(),
      };

      // Pre-render and position initial neighbor before first visual move
      renderOffset(initialDx);
      return true;
    }

    function handleStart(clientX, clientY, target, timestamp) {
      if (destroyed) return false;

      // If a previous release animation is still finishing, finish it cleanly right now
      if (animating) {
        finalizeAnimationImmediately();
      }

      if (activeGestureOwner && activeGestureOwner !== api) return false;
      if (typeof cfg.isEnabled === "function" && !cfg.isEnabled()) return false;
      if (clientX <= EDGE_GUARD_LEFT_PX) return false;
      if (isOverlayOrModalOpen()) return false;
      if (isTargetBlocked(target)) return false;

      const itemsInfo = cfg.getItems();
      if (!itemsInfo || !itemsInfo.items || itemsInfo.items.length <= 1) return false;
      if (itemsInfo.activeIndex < 0 || itemsInfo.activeIndex >= itemsInfo.items.length) return false;

      if (
        typeof cfg.isTouchInsideArea === "function" &&
        !cfg.isTouchInsideArea(target, itemsInfo)
      ) {
        return false;
      }

      tracking = true;
      startX = clientX;
      startY = clientY;
      startTarget = target;
      direction = null;
      samples = [{ x: clientX, t: timestamp }];
      return true;
    }

    function handleMove(clientX, clientY, timestamp, rawEvent) {
      if (!tracking || destroyed) return;

      // If another nested/outer pager already claimed this gesture, step aside
      if (activeGestureOwner && activeGestureOwner !== api) {
        tracking = false;
        direction = "yielded";
        return;
      }

      const dx = clientX - startX;
      const dy = clientY - startY;

      if (direction === null) {
        const dist = Math.hypot(dx, dy);
        if (dist < LOCK_DISTANCE_PX) return;

        // Angle check: mostly horizontal (< 30 degrees from horizontal)
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        if (absDx === 0 || absDy > absDx * MAX_HORIZONTAL_TAN) {
          direction = "vertical";
          tracking = false;
          return;
        }

        // Check horizontally scrollable children in this swipe direction
        if (hasHorizontallyScrollableAncestor(startTarget, container, dx)) {
          direction = "vertical";
          tracking = false;
          return;
        }

        // Re-check overlay state (e.g. if a long-press opened a panel before drag)
        if (isOverlayOrModalOpen()) {
          direction = "vertical";
          tracking = false;
          return;
        }

        const itemsInfo = cfg.getItems();
        if (!itemsInfo || !itemsInfo.items || itemsInfo.items.length <= 1) {
          direction = "vertical";
          tracking = false;
          return;
        }

        // Nested sub-tab pager yields at its edges to the outer main-page pager
        if (cfg.isNested) {
          const dir = dx < 0 ? -1 : 1;
          const targetIdx = itemsInfo.activeIndex + (dir < 0 ? 1 : -1);
          if (targetIdx < 0 || targetIdx >= itemsInfo.items.length) {
            direction = "yielded";
            tracking = false;
            return;
          }
        }

        // Claim the gesture!
        if (!startDragSession(dx, itemsInfo)) {
          direction = "vertical";
          tracking = false;
          return;
        }

        direction = "horizontal";
        activeGestureOwner = api;
        recordSample(clientX, timestamp);

        if (rawEvent && rawEvent.cancelable) {
          rawEvent.preventDefault();
        }
        return;
      }

      if (direction === "horizontal") {
        if (rawEvent && rawEvent.cancelable) {
          rawEvent.preventDefault();
        }
        recordSample(clientX, timestamp);
        scheduleRender(dx);
      }
    }

    function handleEnd(clientX, timestamp, cancelled) {
      if (!tracking) return;
      tracking = false;

      if (direction !== "horizontal" || !dragInfo) {
        if (activeGestureOwner === api) {
          activeGestureOwner = null;
        }
        direction = null;
        return;
      }

      // Flush any queued rAF offset so release starts from exact finger position
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (pendingOffset !== null) {
        const finalDx = pendingOffset;
        pendingOffset = null;
        renderOffset(finalDx);
      }

      // Suppress the synthetic click that follows a drag
      installGhostClickGuard();

      if (typeof clientX === "number" && !cancelled) {
        const prevSample = samples.length > 0 ? samples[samples.length - 1] : null;
        if (!prevSample || Math.abs(clientX - prevSample.x) >= 1) {
          recordSample(clientX, timestamp);
        }
      }

      const velocity = cancelled ? 0 : computeVelocity(timestamp); // px/ms
      const info = dragInfo;
      const hasNeighbor = !!(info.neighborItem && info.neighborItem.panelEl);
      const dir = info.neighborDir; // -1 = next, +1 = prev
      const absOffset = Math.abs(currentOffset);

      let shouldComplete = false;
      if (!cancelled && hasNeighbor && dir !== 0) {
        const passedDistance = absOffset > info.width * COMPLETE_THRESHOLD_RATIO;
        const flickMatchesDir =
          (dir < 0 && velocity < -FLICK_VELOCITY_PX_MS) ||
          (dir > 0 && velocity > FLICK_VELOCITY_PX_MS);
        const passedVelocity = flickMatchesDir && absOffset >= MIN_FLICK_DISTANCE_PX;
        shouldComplete = passedDistance || passedVelocity;
      }

      const targetOffsetCurrent = shouldComplete ? dir * info.width : 0;
      const targetOffsetNeighbor = shouldComplete
        ? 0
        : dir < 0
          ? info.width
          : -info.width;

      const remainingPx = shouldComplete
        ? Math.max(0, info.width - absOffset)
        : absOffset;

      const reduced = prefersReducedMotion();
      let durationMs = 0;

      if (!reduced && remainingPx > 0.5) {
        const remainingRatio = Math.min(1, remainingPx / Math.max(1, info.width));
        // Scale between ~170ms and 280ms by remaining distance (250-300ms at full distance)
        let ms = Math.round(170 + remainingRatio * (BASE_ANIM_MS - 170));
        // Fast flicks finish proportionally faster
        const speed = Math.abs(velocity);
        if (shouldComplete && speed > FLICK_VELOCITY_PX_MS) {
          const velMs = Math.round(remainingPx / (speed * 0.85));
          ms = Math.min(ms, Math.max(MIN_ANIM_MS, velMs));
        }
        durationMs = Math.min(MAX_ANIM_MS, Math.max(MIN_ANIM_MS, ms));
      }

      const curEl = info.currentItem.panelEl;
      const neighEl = hasNeighbor ? info.neighborItem.panelEl : null;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        animating = false;
        finishAnimFn = null;

        if (animTimer !== null) {
          clearTimeout(animTimer);
          animTimer = null;
        }
        curEl.removeEventListener("transitionend", onTransitionEnd);

        const nextItem = shouldComplete ? info.neighborItem : null;
        const prevItem = info.currentItem;
        const keepScrollTop = prevItem && prevItem.panelEl ? prevItem.panelEl.scrollTop : 0;

        if (nextItem && nextItem.panelEl) {
          // Suppress viewFadeIn replay when activating the swiped-in view
          nextItem.panelEl.classList.add("sp-swiped-in");
          if (typeof cfg.onActivateItem === "function") {
            cfg.onActivateItem(nextItem, prevItem);
          }
          clearDragVisuals(nextItem);
          resetPanelScrollTop(nextItem.panelEl);
        } else {
          clearDragVisuals(null);
          if (prevItem && prevItem.panelEl && prevItem.panelEl.scrollTop !== keepScrollTop) {
            prevItem.panelEl.scrollTop = keepScrollTop;
          }
        }

        if (activeGestureOwner === api) {
          activeGestureOwner = null;
        }
        direction = null;
      };

      const onTransitionEnd = (ev) => {
        if (ev.target === curEl && ev.propertyName === "transform") {
          finish();
        }
      };

      if (durationMs === 0) {
        finish();
        return;
      }

      animating = true;
      finishAnimFn = finish;

      // Single style flush on release so transition always animates from current finger offset
      void curEl.offsetWidth;

      const curTransitionVal = `transform ${durationMs}ms ${ANIM_EASING}, opacity ${durationMs}ms ${ANIM_EASING}`;
      const neighTransitionVal = `transform ${durationMs}ms ${ANIM_EASING}`;
      curEl.style.transition = curTransitionVal;
      curEl.style.transform = `translate3d(${targetOffsetCurrent}px, 0, 0)`;
      curEl.style.opacity = shouldComplete && hasNeighbor ? "0.92" : "1";

      if (neighEl) {
        neighEl.style.transition = neighTransitionVal;
        neighEl.style.transform = `translate3d(${targetOffsetNeighbor}px, 0, 0)`;
      }

      if (typeof cfg.onDragEnd === "function") {
        cfg.onDragEnd(
          info.currentItem.tabEl,
          info.neighborItem ? info.neighborItem.tabEl : null,
          shouldComplete,
          durationMs
        );
      }

      curEl.addEventListener("transitionend", onTransitionEnd);
      animTimer = setTimeout(finish, durationMs + 70);
    }

    // ===== Touch Event Listeners (Primary for APK WebView & Mobile Browsers) =====

    function onTouchStart(e) {
      if (e.touches.length !== 1) {
        if (tracking && direction === "horizontal") {
          handleEnd(null, Date.now(), true);
        } else {
          tracking = false;
        }
        return;
      }
      const t = e.touches[0];
      usingPointer = false;
      touchId = t.identifier;
      handleStart(t.clientX, t.clientY, e.target, e.timeStamp || Date.now());
    }

    function findTrackedTouch(touchList) {
      for (let i = 0; i < touchList.length; i++) {
        if (touchList[i].identifier === touchId) return touchList[i];
      }
      return null;
    }

    function onTouchMove(e) {
      if (!tracking || usingPointer) return;
      if (e.touches.length > 1) {
        handleEnd(null, e.timeStamp || Date.now(), true);
        return;
      }
      const t = findTrackedTouch(e.touches) || e.touches[0];
      if (!t) return;
      handleMove(t.clientX, t.clientY, e.timeStamp || Date.now(), e);
    }

    function onTouchEnd(e) {
      if (!tracking || usingPointer) return;
      const t = findTrackedTouch(e.changedTouches) || e.changedTouches[0];
      touchId = null;
      handleEnd(t ? t.clientX : null, e.timeStamp || Date.now(), false);
    }

    function onTouchCancel(e) {
      if (!tracking || usingPointer) return;
      touchId = null;
      handleEnd(null, e.timeStamp || Date.now(), true);
    }

    // ===== Pointer Event Fallback (Synthetic touch PointerEvents / Touch-less environments) =====

    function onPointerDown(e) {
      // Only handle touch/pen pointer events when TouchEvent did not already claim this interaction
      if (tracking || e.pointerType === "mouse") return;
      if (e.isPrimary === false) return;
      usingPointer = true;
      pointerId = e.pointerId;
      if (!handleStart(e.clientX, e.clientY, e.target, e.timeStamp || Date.now())) {
        usingPointer = false;
        pointerId = null;
      }
    }

    function onPointerMove(e) {
      if (!tracking || !usingPointer || e.pointerId !== pointerId) return;
      handleMove(e.clientX, e.clientY, e.timeStamp || Date.now(), e);
    }

    function onPointerUp(e) {
      if (!tracking || !usingPointer || e.pointerId !== pointerId) return;
      usingPointer = false;
      pointerId = null;
      handleEnd(e.clientX, e.timeStamp || Date.now(), false);
    }

    function onPointerCancel(e) {
      if (!tracking || !usingPointer || e.pointerId !== pointerId) return;
      usingPointer = false;
      pointerId = null;
      handleEnd(null, e.timeStamp || Date.now(), true);
    }

    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd, { passive: true });
    container.addEventListener("touchcancel", onTouchCancel, { passive: true });

    if (typeof global.PointerEvent === "function") {
      container.addEventListener("pointerdown", onPointerDown, { passive: true });
      container.addEventListener("pointermove", onPointerMove, { passive: true });
      container.addEventListener("pointerup", onPointerUp, { passive: true });
      container.addEventListener("pointercancel", onPointerCancel, { passive: true });
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      finalizeAnimationImmediately();
      clearDragVisuals(null);
      if (activeGestureOwner === api) {
        activeGestureOwner = null;
      }
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
      container.removeEventListener("touchcancel", onTouchCancel);
      if (typeof global.PointerEvent === "function") {
        container.removeEventListener("pointerdown", onPointerDown);
        container.removeEventListener("pointermove", onPointerMove);
        container.removeEventListener("pointerup", onPointerUp);
        container.removeEventListener("pointercancel", onPointerCancel);
      }
      const idx = instances.indexOf(api);
      if (idx !== -1) instances.splice(idx, 1);
    }

    const api = {
      destroy: destroy,
      isDragging: function () {
        return direction === "horizontal" && !!dragInfo;
      },
      isAnimating: function () {
        return animating;
      },
    };

    instances.push(api);
    return api;
  }

  // ===== MeShine Wiring Across All 8 Trackers =====

  function getActiveTrackerMainItems() {
    const activeMod = document.body.getAttribute("data-active-module") || "study";

    // Bottom bar order (with sidebar fallback on desktop)
    let trackerButtons = Array.from(
      document.querySelectorAll(`.mobile-nav .nav-item[data-module="${activeMod}"]`)
    );
    let settingsButton = document.querySelector(
      `.mobile-nav .nav-item[data-module="all"][data-view="settings"]`
    );

    if (trackerButtons.length === 0) {
      trackerButtons = Array.from(
        document.querySelectorAll(`.sidebar .nav-item[data-module="${activeMod}"]`)
      );
      settingsButton = document.querySelector(
        `.sidebar .nav-item[data-module="all"][data-view="settings"]`
      );
    }

    const tabs = [...trackerButtons];
    if (settingsButton && !tabs.includes(settingsButton)) {
      tabs.push(settingsButton);
    }

    const items = [];
    for (let i = 0; i < tabs.length; i++) {
      const btn = tabs[i];
      const viewKey = btn.getAttribute("data-view");
      const panelEl = viewKey ? document.getElementById("view-" + viewKey) : null;
      if (viewKey && panelEl) {
        items.push({ key: viewKey, panelEl: panelEl, tabEl: btn });
      }
    }

    let activeIndex = items.findIndex((it) => it.tabEl.classList.contains("active"));
    if (activeIndex === -1) {
      activeIndex = items.findIndex(
        (it) =>
          it.panelEl.classList.contains("active") ||
          it.panelEl.classList.contains("view--active") ||
          it.panelEl.style.display === "block"
      );
    }
    if (activeIndex === -1) activeIndex = 0;

    return { items: items, activeIndex: activeIndex };
  }

  function isViewActive(viewEl) {
    if (!viewEl) return false;
    return (
      viewEl.classList.contains("active") ||
      viewEl.classList.contains("view--active") ||
      viewEl.style.display === "block"
    );
  }

  function createSubTabPager(opts) {
    const viewEl = document.getElementById(opts.viewId);
    if (!viewEl) return null;
    const viewportEl =
      (opts.viewportId && document.getElementById(opts.viewportId)) ||
      viewEl.querySelector(".sp-sub-viewport") ||
      viewEl;

    return create({
      container: viewportEl,
      viewport: viewportEl,
      lockHeightDuringDrag: !!opts.lockHeightDuringDrag,
      isNested: true,
      isEnabled: function () {
        return isViewActive(viewEl);
      },
      getItems: function () {
        const items = [];
        for (let i = 0; i < opts.tabs.length; i++) {
          const def = opts.tabs[i];
          const tabEl = document.querySelector(def.tabSelector);
          const panelEl = document.getElementById(def.panelId);
          if (tabEl && panelEl) {
            items.push({ key: def.key, tabEl: tabEl, panelEl: panelEl });
          }
        }
        const activeIndex = items.findIndex((it) => opts.isItemActive(it));
        return { items: items, activeIndex: activeIndex === -1 ? 0 : activeIndex };
      },
      isTouchInsideArea: function (target, itemsInfo) {
        // Only handle swipes starting inside one of the sub-tab panels
        for (let i = 0; i < itemsInfo.items.length; i++) {
          if (itemsInfo.items[i].panelEl.contains(target)) {
            return true;
          }
        }
        return false;
      },
      onPreparePanel: opts.onPreparePanel,
      onActivateItem: function (item) {
        safeProgrammaticClick(item.tabEl);
      },
      onDragStart: opts.onDragStart,
      onDragProgress: opts.onDragProgress,
      onDragEnd: opts.onDragEnd,
    });
  }

  function clearSwipedInOnNormalTap(e) {
    if (isProgrammaticClick) return;
    if (!e.target || typeof e.target.closest !== "function") return;
    if (e.target.closest(".nav-item, .mobile-nav__item")) {
      document.querySelectorAll(".view.sp-swiped-in").forEach((v) => {
        v.classList.remove("sp-swiped-in");
      });
    }
  }

  function initMeShine() {
    if (instances.length > 0) return;

    const mainEl =
      document.getElementById("mainPagerViewport") ||
      document.querySelector("main.main") ||
      document.querySelector(".main");
    if (!mainEl) return;

    mainEl.classList.add("sp-viewport");

    // Keep fixed overlays/modals/toasts outside the pager viewport so containment/transform never clips them
    hoistFixedOverlaysOutOfViewport(mainEl);

    // 1. Sub-tab pagers (each bound to its own .sp-sub-viewport; yields at edges to main pager)

    // 1a. Study -> Study Session: Free Timer | Pomodoro
    createSubTabPager({
      viewId: "view-study",
      viewportId: "studyTimerViewport",
      lockHeightDuringDrag: true,
      tabs: [
        { key: "free", tabSelector: '#view-study .timer-tab[data-timer="free"]', panelId: "freeTimerPanel" },
        { key: "pomodoro", tabSelector: '#view-study .timer-tab[data-timer="pomodoro"]', panelId: "pomodoroPanel" },
      ],
      isItemActive: (it) =>
        it.tabEl.classList.contains("active") ||
        it.panelEl.classList.contains("timer-panel--active"),
    });

    // 1b. Workout -> Routines & PRs: Routines | Exercises | PRs
    createSubTabPager({
      viewId: "view-workout-routines",
      viewportId: "workoutRoutinesViewport",
      tabs: [
        { key: "routines", tabSelector: "#tabBtnWorkoutRoutines", panelId: "workoutTabPanelRoutines" },
        { key: "exercises", tabSelector: "#tabBtnWorkoutExercises", panelId: "workoutTabPanelExercises" },
        { key: "prs", tabSelector: "#tabBtnWorkoutPRs", panelId: "workoutTabPanelPRs" },
      ],
      isItemActive: (it) =>
        it.tabEl.classList.contains("active") ||
        it.tabEl.getAttribute("aria-selected") === "true",
    });

    // 1c. Workout -> Analytics: Stats | History | Body (lazy-renders neighbor once on drag start)
    createSubTabPager({
      viewId: "view-workout-analytics",
      viewportId: "workoutAnalyticsViewport",
      tabs: [
        { key: "stats", tabSelector: "#tabBtnAnalyticsStats", panelId: "workoutAnalyticsPanelStats" },
        { key: "history", tabSelector: "#tabBtnAnalyticsHistory", panelId: "workoutAnalyticsPanelHistory" },
        { key: "body", tabSelector: "#tabBtnAnalyticsBody", panelId: "workoutAnalyticsPanelBody" },
      ],
      isItemActive: (it) =>
        it.tabEl.classList.contains("active") ||
        it.tabEl.getAttribute("aria-selected") === "true",
      onPreparePanel: function (item) {
        if (item.key === "stats" && typeof global.renderWorkoutStatsTab === "function") {
          global.renderWorkoutStatsTab();
        } else if (item.key === "history" && typeof global.renderWorkoutHistoryTab === "function") {
          global.renderWorkoutHistoryTab();
        } else if (item.key === "body" && typeof global.renderWorkoutBodyTab === "function") {
          global.renderWorkoutBodyTab();
        }
      },
    });

    // 1d. Step -> Stats: Insights | Awards | Weight (with bonus underline follow; metrics cached at drag start)
    let cachedStepTabWidth = 0;
    let cachedStepTabOffsets = new Map();
    createSubTabPager({
      viewId: "view-step-analytics",
      viewportId: "stepAnalyticsViewport",
      tabs: [
        { key: "insights", tabSelector: "#stepTabInsights", panelId: "stepPanelInsights" },
        { key: "awards", tabSelector: "#stepTabAwards", panelId: "stepPanelAwards" },
        { key: "weight", tabSelector: "#stepTabWeight", panelId: "stepPanelWeight" },
      ],
      isItemActive: (it) =>
        it.tabEl.getAttribute("aria-selected") === "true" || !it.panelEl.hidden,
      onDragStart: function (activeTabEl, itemsInfo) {
        cachedStepTabWidth = activeTabEl ? activeTabEl.offsetWidth || 0 : 0;
        cachedStepTabOffsets.clear();
        if (activeTabEl && itemsInfo && itemsInfo.items) {
          const baseLeft = activeTabEl.offsetLeft;
          for (let i = 0; i < itemsInfo.items.length; i++) {
            const t = itemsInfo.items[i].tabEl;
            if (t) cachedStepTabOffsets.set(t, t.offsetLeft - baseLeft);
          }
        }
      },
      onDragProgress: function (progress, activeTabEl, neighborTabEl) {
        if (!activeTabEl) return;
        const shift = neighborTabEl
          ? progress * cachedStepTabWidth
          : progress * cachedStepTabWidth * 0.35;
        activeTabEl.style.setProperty("--sp-tab-shift", `${shift.toFixed(1)}px`);
        activeTabEl.classList.add("sp-tab-dragging");
      },
      onDragEnd: function (activeTabEl, neighborTabEl, completed, durationMs) {
        if (!activeTabEl) return;
        if (durationMs > 0) {
          const targetShift =
            completed && neighborTabEl && cachedStepTabOffsets.has(neighborTabEl)
              ? cachedStepTabOffsets.get(neighborTabEl)
              : 0;
          activeTabEl.style.setProperty("--sp-tab-transition", `${durationMs}ms`);
          activeTabEl.style.setProperty("--sp-tab-shift", `${targetShift}px`);
        } else {
          cachedStepTabWidth = 0;
          cachedStepTabOffsets.clear();
          activeTabEl.classList.remove("sp-tab-dragging");
          activeTabEl.style.removeProperty("--sp-tab-shift");
          activeTabEl.style.removeProperty("--sp-tab-transition");
        }
      },
    });

    // 2. Main Page Pager across ALL 8 trackers (Study, Habit, Goal, Expense, Workout, Sleep, Water, Step)
    create({
      container: mainEl,
      viewport: mainEl,
      isNested: false,
      getItems: getActiveTrackerMainItems,
      onPreparePanel: function (item) {
        // Lazily render Workout Analytics once at drag start so there is never a blank frame
        if (
          item.key === "workout-analytics" &&
          typeof global.renderWorkoutAnalytics === "function"
        ) {
          global.renderWorkoutAnalytics();
        }
      },
      onActivateItem: function (item) {
        // Remove stale swiped-in class on other views
        document.querySelectorAll(".view.sp-swiped-in").forEach((v) => {
          if (v !== item.panelEl) v.classList.remove("sp-swiped-in");
        });
        // Trigger the exact bottom-bar / sidebar button click so navigateTo + openView + MeShineNav.push run identically
        safeProgrammaticClick(item.tabEl);
      },
    });

    if (!normalClickClearBound) {
      normalClickClearBound = true;
      document.addEventListener("click", clearSwipedInOnNormalTap, true);
    }
  }

  function destroyAll() {
    clearGhostClickGuard();
    while (instances.length > 0) {
      instances[instances.length - 1].destroy();
    }
    if (normalClickClearBound) {
      normalClickClearBound = false;
      document.removeEventListener("click", clearSwipedInOnNormalTap, true);
    }
  }

  global.SwipePager = {
    __initialized: true,
    create: create,
    initMeShine: initMeShine,
    destroyAll: destroyAll,
    getInstances: function () {
      return instances.slice();
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMeShine, { once: true });
  } else {
    initMeShine();
  }

  global.addEventListener("unload", destroyAll);
})(window);
