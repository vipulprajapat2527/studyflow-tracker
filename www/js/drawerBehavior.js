/**
 * Reusable Drawer Behavior Helper (MeShine)
 *
 * Handles:
 * - Single full-screen semi-transparent backdrop above page content & below drawer
 * - Tap/click outside on backdrop closes drawer (pointerdown + click, stops pass-through)
 * - Tap inside drawer stays open; menu item navigation closes drawer
 * - Android Back button / gesture closes drawer first (Capacitor App backButton + fallback)
 * - Escape key closes drawer on web
 * - Body scroll lock while open, cleanly restored on close
 * - Preserves existing open / active / sidebar-open class names and swipe behavior
 * - Full listener cleanup on close and destroy
 */
(function (global) {
  "use strict";

  let tokenCounter = 0;

  function getCapacitorAppPlugin() {
    try {
      const cap = global.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.App && typeof cap.Plugins.App.addListener === "function") {
        return cap.Plugins.App;
      }
    } catch (_) {}
    return null;
  }

  function ensureSingleBackdrop(backdropId, backdropClass) {
    const existing = document.getElementById(backdropId);
    const allTagged = Array.from(document.querySelectorAll('[data-drawer-backdrop="true"]'));

    let backdrop = existing;
    if (!backdrop && allTagged.length > 0) {
      backdrop = allTagged[0];
      backdrop.id = backdropId;
    }

    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = backdropId;
      document.body.appendChild(backdrop);
    }

    // Remove any accidental duplicate backdrops
    allTagged.forEach((el) => {
      if (el !== backdrop && el.parentNode) {
        el.parentNode.removeChild(el);
      }
    });

    backdrop.classList.add(backdropClass);
    backdrop.setAttribute("data-drawer-backdrop", "true");
    if (!backdrop.hasAttribute("aria-hidden")) {
      backdrop.setAttribute("aria-hidden", "true");
    }
    return backdrop;
  }

  function attach(options) {
    const opts = options || {};
    const drawer = opts.drawer;
    if (!drawer) return null;

    const toggleButton = opts.toggleButton || null;
    const backdropId = opts.backdropId || "appScrim";
    const backdropClass = opts.backdropClass || "app-scrim";
    const openClasses = Array.isArray(opts.openClasses) && opts.openClasses.length > 0
      ? opts.openClasses
      : ["open", "active"];
    const bodyOpenClass = opts.bodyOpenClass || "sidebar-open";
    const mobileQuery = opts.mobileQuery || "(max-width: 768px)";
    const onOpen = typeof opts.onOpen === "function" ? opts.onOpen : null;
    const onClose = typeof opts.onClose === "function" ? opts.onClose : null;

    const backdrop = ensureSingleBackdrop(backdropId, backdropClass);
    const mql = typeof global.matchMedia === "function" ? global.matchMedia(mobileQuery) : null;

    let isOpenState = false;
    let isMutatingInternally = false;
    let openListenersAttached = false;
    let capBackHandle = null;
    let capBackDisposed = false;
    let historyToken = null;
    let ghostClickTimer = null;
    let ghostClickHandler = null;
    let ghostPointerResetHandler = null;

    function isMobileViewport() {
      return !mql || mql.matches;
    }

    function hasAnyOpenClass() {
      return openClasses.some((cls) => drawer.classList.contains(cls));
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
      if (ghostPointerResetHandler) {
        global.removeEventListener("pointerdown", ghostPointerResetHandler, true);
        ghostPointerResetHandler = null;
      }
    }

    function installGhostClickGuard() {
      clearGhostClickGuard();

      ghostClickHandler = function (ev) {
        // Allow immediate reopen if user taps the menu toggle button
        if (toggleButton && (ev.target === toggleButton || toggleButton.contains(ev.target))) {
          clearGhostClickGuard();
          return;
        }
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") {
          ev.stopImmediatePropagation();
        }
        clearGhostClickGuard();
      };

      // If a genuinely new tap begins before timeout, clear the guard so it is not blocked
      ghostPointerResetHandler = function () {
        clearGhostClickGuard();
      };

      global.addEventListener("click", ghostClickHandler, true);
      global.addEventListener("pointerdown", ghostPointerResetHandler, true);
      ghostClickTimer = setTimeout(clearGhostClickGuard, 380);
    }

    function onBackdropPointerDown(e) {
      if (!isOpenState) return;
      if (drawer.contains(e.target)) return;
      if (typeof e.button === "number" && e.button !== 0) return;

      e.preventDefault();
      e.stopPropagation();
      installGhostClickGuard();
      close();
    }

    function onBackdropTouchStart(e) {
      if (!isOpenState) return;
      if (drawer.contains(e.target)) return;

      e.preventDefault();
      e.stopPropagation();
      installGhostClickGuard();
      close();
    }

    function onBackdropClick(e) {
      if (drawer.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      if (isOpenState) {
        close();
      }
    }

    function onBackdropTouchMove(e) {
      if (!isOpenState) return;
      e.preventDefault();
    }

    function onDocumentKeyDown(e) {
      if (!isOpenState) return;
      if (e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        e.stopPropagation();
        close();
        if (toggleButton && typeof toggleButton.focus === "function" && toggleButton.offsetParent !== null) {
          try {
            toggleButton.focus({ preventScroll: true });
          } catch (_) {
            toggleButton.focus();
          }
        }
      }
    }

    function onDomBackButton(e) {
      if (!isOpenState) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    }

    function onPopState() {
      if (!isOpenState) return;
      historyToken = null;
      close({ fromPopState: true });
    }

    function removeCapacitorBackListener() {
      capBackDisposed = true;
      const handle = capBackHandle;
      capBackHandle = null;
      if (handle && typeof handle.remove === "function") {
        try {
          handle.remove();
        } catch (_) {}
      }
    }

    function attachOpenListeners() {
      if (openListenersAttached) return;
      openListenersAttached = true;

      if (typeof global.PointerEvent === "function") {
        backdrop.addEventListener("pointerdown", onBackdropPointerDown);
      } else {
        backdrop.addEventListener("touchstart", onBackdropTouchStart, { passive: false });
      }
      backdrop.addEventListener("click", onBackdropClick);
      backdrop.addEventListener("touchmove", onBackdropTouchMove, { passive: false });

      document.addEventListener("keydown", onDocumentKeyDown, true);
      document.addEventListener("backbutton", onDomBackButton, false);

      // Android Back button via Capacitor App plugin (when available)
      const appPlugin = getCapacitorAppPlugin();
      if (appPlugin) {
        capBackDisposed = false;
        try {
          const maybeHandle = appPlugin.addListener("backButton", () => {
            if (isOpenState) {
              close();
            }
          });
          if (maybeHandle && typeof maybeHandle.then === "function") {
            maybeHandle
              .then((resolvedHandle) => {
                if (capBackDisposed) {
                  if (resolvedHandle && typeof resolvedHandle.remove === "function") {
                    resolvedHandle.remove();
                  }
                } else {
                  capBackHandle = resolvedHandle;
                }
              })
              .catch(() => {});
          } else if (maybeHandle && typeof maybeHandle.remove === "function") {
            capBackHandle = maybeHandle;
          }
        } catch (_) {}
      } else {
        // Fallback for Android WebView without @capacitor/app and web browsers
        try {
          tokenCounter += 1;
          const token = "drawer-" + tokenCounter;
          const baseState =
            global.history && global.history.state && typeof global.history.state === "object"
              ? global.history.state
              : {};
          global.history.pushState(
            Object.assign({}, baseState, { __meshiDrawerToken: token }),
            ""
          );
          historyToken = token;
          global.addEventListener("popstate", onPopState);
        } catch (_) {
          historyToken = null;
        }
      }
    }

    function detachOpenListeners() {
      if (!openListenersAttached) return;
      openListenersAttached = false;

      if (typeof global.PointerEvent === "function") {
        backdrop.removeEventListener("pointerdown", onBackdropPointerDown);
      } else {
        backdrop.removeEventListener("touchstart", onBackdropTouchStart);
      }
      backdrop.removeEventListener("click", onBackdropClick);
      backdrop.removeEventListener("touchmove", onBackdropTouchMove);

      document.removeEventListener("keydown", onDocumentKeyDown, true);
      document.removeEventListener("backbutton", onDomBackButton, false);
      global.removeEventListener("popstate", onPopState);

      removeCapacitorBackListener();
    }

    function applyOpenDOM() {
      isMutatingInternally = true;
      try {
        openClasses.forEach((cls) => drawer.classList.add(cls));
        backdrop.classList.add("active");
        backdrop.setAttribute("aria-hidden", "false");
        document.body.classList.add(bodyOpenClass);
        document.documentElement.classList.add(bodyOpenClass);
        if (toggleButton) {
          toggleButton.setAttribute("aria-expanded", "true");
        }
      } finally {
        isMutatingInternally = false;
      }
    }

    function applyClosedDOM() {
      isMutatingInternally = true;
      try {
        openClasses.forEach((cls) => drawer.classList.remove(cls));
        backdrop.classList.remove("active");
        backdrop.setAttribute("aria-hidden", "true");
        document.body.classList.remove(bodyOpenClass);
        document.documentElement.classList.remove(bodyOpenClass);
        const legacyOverlay = document.getElementById("sidebarOverlay");
        if (legacyOverlay) legacyOverlay.classList.remove("active");
        if (toggleButton) {
          toggleButton.setAttribute("aria-expanded", "false");
        }
      } finally {
        isMutatingInternally = false;
      }
    }

    function open() {
      if (!isMobileViewport()) {
        // On desktop (> 768px) the sidebar is docked permanently; never lock scroll or show scrim.
        applyClosedDOM();
        return;
      }
      if (isOpenState) {
        applyOpenDOM();
        return;
      }
      isOpenState = true;
      applyOpenDOM();
      attachOpenListeners();
      if (onOpen) onOpen();
    }

    function close(closeOpts) {
      const fromPopState = !!(closeOpts && closeOpts.fromPopState);
      const wasOpen = isOpenState;
      isOpenState = false;

      detachOpenListeners();
      applyClosedDOM();

      // Pop our synthetic history entry only if we created it and user didn't already press Back
      if (historyToken) {
        const tokenToPop = historyToken;
        historyToken = null;
        if (!fromPopState) {
          try {
            if (
              global.history &&
              global.history.state &&
              global.history.state.__meshiDrawerToken === tokenToPop
            ) {
              global.history.back();
            }
          } catch (_) {}
        }
      }

      if (wasOpen && onClose) onClose();
    }

    function toggle() {
      if (isOpenState || hasAnyOpenClass()) {
        close();
      } else {
        open();
      }
    }

    function sync() {
      if (!isMobileViewport()) {
        if (isOpenState || hasAnyOpenClass()) {
          close();
        }
        return;
      }
      const domOpen = hasAnyOpenClass();
      if (domOpen && !isOpenState) {
        open();
      } else if (!domOpen && isOpenState) {
        close();
      }
    }

    function onToggleClick(e) {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }

    function onMediaChange(e) {
      if (!e.matches && (isOpenState || hasAnyOpenClass())) {
        close();
      }
    }

    if (toggleButton) {
      toggleButton.setAttribute("aria-controls", drawer.id || "sidebar");
      toggleButton.setAttribute("aria-expanded", "false");
      toggleButton.addEventListener("click", onToggleClick);
    }

    if (mql) {
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", onMediaChange);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(onMediaChange);
      }
    }

    // Keep state synchronized if any external code toggles .open/.active directly
    let classObserver = null;
    if (typeof global.MutationObserver === "function") {
      classObserver = new MutationObserver(() => {
        if (isMutatingInternally) return;
        sync();
      });
      classObserver.observe(drawer, {
        attributes: true,
        attributeFilter: ["class"],
      });
    }

    function destroy() {
      clearGhostClickGuard();
      close();
      if (toggleButton) {
        toggleButton.removeEventListener("click", onToggleClick);
      }
      if (mql) {
        if (typeof mql.removeEventListener === "function") {
          mql.removeEventListener("change", onMediaChange);
        } else if (typeof mql.removeListener === "function") {
          mql.removeListener(onMediaChange);
        }
      }
      if (classObserver) {
        classObserver.disconnect();
        classObserver = null;
      }
    }

    return {
      open: open,
      close: close,
      toggle: toggle,
      sync: sync,
      isOpen: function () {
        return isOpenState;
      },
      getBackdrop: function () {
        return backdrop;
      },
      destroy: destroy,
    };
  }

  global.DrawerBehavior = {
    attach: attach,
  };
})(window);
