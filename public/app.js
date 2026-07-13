/* Reveals the sticky "Book on WhatsApp" bar once the main CTA scrolls out of
   view. Loaded with `defer`, so the DOM is ready when this runs. The page is
   fully functional without it — the bar simply stays hidden. */
(function () {
  var cta = document.getElementById("main-cta");
  var bar = document.getElementById("sticky-bar");
  if (!cta || !bar || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (entries) {
    var e = entries[0];
    var passed = !e.isIntersecting && e.boundingClientRect.top < 0;
    bar.classList.toggle("show", passed);
    bar.setAttribute("aria-hidden", String(!passed));
  }, { threshold: 0 }).observe(cta);
})();

/* In-page Kuula scene switch. Section 360 CTAs carry data-kuula-* attributes;
   with JS active, clicking one swaps the main iframe's src, updates the "now
   viewing" label, marks the active CTA, and scrolls to the tour. Self-guarded:
   if the page has no [data-kuula-switch] elements (every page except
   /beit-nhar-4/), this block does nothing. No inline handlers — CSP-safe. With
   JS off, the CTA's real href opens the scene in a new tab instead. */
(function () {
  var ctas = document.querySelectorAll("[data-kuula-switch]");
  if (!ctas.length) return;
  // If the page has scene tabs (/beit-nhar-5/), the enhanced block below owns the
  // CTAs instead — bail so behavior on that page isn't handled twice. Pages
  // without tabs (/beit-nhar-4/) run this simple flow exactly as before.
  if (document.querySelector("[data-kuula-tab]")) return;
  Array.prototype.forEach.call(ctas, function (cta) {
    cta.addEventListener("click", function (e) {
      var frame = document.querySelector(cta.getAttribute("data-kuula-target") || "#tour-360-frame");
      var src = cta.getAttribute("data-kuula-src");
      // No target or src -> let the link fall back to opening in a new tab.
      if (!frame || !src) return;
      e.preventDefault();
      frame.setAttribute("src", src);
      var label = cta.getAttribute("data-kuula-label");
      var now = document.querySelector("[data-kuula-now]");
      if (now && label) now.textContent = label;
      Array.prototype.forEach.call(ctas, function (c) { c.classList.remove("is-active"); });
      cta.classList.add("is-active");
      var sec = document.getElementById("tour-360");
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
})();

/* Enhanced Kuula scene switching (/beit-nhar-5/): scene tab chips + section CTAs
   drive the same main iframe, with a loading overlay and a status line that reads
   "جاري تحميل مشهد X..." during the swap, then "أنت تشاهد الآن: Y" once the iframe
   fires its load event. Self-guarded: does nothing unless [data-kuula-tab] exists.
   Changing iframe.src reloads the embed (no official Kuula API is used); the
   loading state just makes that reload feel intentional. No inline handlers. With
   JS off, the section CTAs still open their scene via the fallback href. */
(function () {
  var tabs = document.querySelectorAll("[data-kuula-tab]");
  if (!tabs.length) return;
  // If the page uses the Kuula Player API (/beit-nhar-6/), the API block below owns
  // the tabs/CTAs instead — bail so /beit-nhar-5/'s src-swap flow doesn't run there.
  // Pages without the API marker (/beit-nhar-5/) run this flow exactly as before.
  if (document.querySelector('[data-kuula-api="true"]')) return;
  var frame = document.getElementById("tour-360-frame");
  if (!frame) return;
  var ctas = document.querySelectorAll("[data-kuula-switch]");
  var status = document.querySelector("[data-kuula-status]");
  var nowTpl = (status && status.getAttribute("data-now-tpl")) || "أنت تشاهد الآن: {name}";
  var loadTpl = (status && status.getAttribute("data-load-tpl")) || "جاري تحميل مشهد {name}...";
  var pendingLoad = null;

  function markActive(list, scene) {
    Array.prototype.forEach.call(list, function (el) {
      var on = el.getAttribute("data-kuula-scene") === scene;
      el.classList.toggle("is-active", on);
      if (el.hasAttribute("aria-pressed")) el.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function activate(scene, src, nowName, loadName, doScroll) {
    if (!src) return false;
    markActive(tabs, scene);
    markActive(ctas, scene);
    var embed = frame.parentNode;
    if (embed) embed.classList.add("is-loading");
    if (status && loadName) status.textContent = loadTpl.replace("{name}", loadName);
    if (pendingLoad) frame.removeEventListener("load", pendingLoad);
    pendingLoad = function () {
      frame.removeEventListener("load", pendingLoad);
      pendingLoad = null;
      if (embed) embed.classList.remove("is-loading");
      if (status && nowName) status.textContent = nowTpl.replace("{name}", nowName);
    };
    frame.addEventListener("load", pendingLoad);
    frame.setAttribute("src", src);
    if (doScroll) {
      var sec = document.getElementById("tour-360");
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return true;
  }

  Array.prototype.forEach.call(tabs, function (tab) {
    tab.addEventListener("click", function (e) {
      e.preventDefault();
      activate(
        tab.getAttribute("data-kuula-scene"),
        tab.getAttribute("data-kuula-src"),
        tab.getAttribute("data-kuula-now"),
        tab.getAttribute("data-kuula-loading"),
        false
      );
    });
  });

  Array.prototype.forEach.call(ctas, function (cta) {
    cta.addEventListener("click", function (e) {
      var ok = activate(
        cta.getAttribute("data-kuula-scene"),
        cta.getAttribute("data-kuula-src"),
        cta.getAttribute("data-kuula-now"),
        cta.getAttribute("data-kuula-loading"),
        true
      );
      if (ok) e.preventDefault();
    });
  });
})();

/* Official Kuula Player API scene switching (/beit-nhar-6/ only). Self-guarded:
   runs only when the main iframe carries data-kuula-api="true". The verified
   api.js contract is KuulaPlayerAPI.load(frameUuid, postId), which posts
   { cmd:"load", id:postId } into the iframe without replacing iframe.src. */
(function () {
  var frame = document.querySelector('[data-kuula-api="true"]');
  if (!frame) return;
  var tabs = document.querySelectorAll("[data-kuula-tab]");
  var ctas = document.querySelectorAll("[data-kuula-switch]");
  var status = document.querySelector("[data-kuula-status]");
  var nowTpl = (status && status.getAttribute("data-now-tpl")) || "أنت تشاهد الآن: {name}";
  var loadTpl = (status && status.getAttribute("data-load-tpl")) || "جاري تحميل مشهد {name}...";
  var embed = frame.parentNode;

  var api = null;         // set once KuulaPlayerAPI is available
  var apiFrameId = null;  // id the Kuula API assigns to our iframe
  var postIdSet = null;   // valid post ids received via frameloaded
  var currentPostId = null;
  var isLoading = false;  // guards against overlapping scene switches
  var loadTimer = null;   // 8s safety-timeout handle
  var pending = null;     // { scene, postId, nowName, previousStatus } of the in-flight switch
  var LOAD_TIMEOUT_MS = 8000;

  /* ===== TEMP DEBUG PANEL (/beit-nhar-6/ only) — DO NOT COMMIT. Remove this
     whole block and the dbg* calls below to disable. Gated by data-kuula-api,
     so it only ever appears on the API page. Behavior is unchanged; this only
     observes and prints state. ===== */
  var apiScriptEl = document.querySelector('script[src*="static.kuula.io"]');
  const debugEnabled =
    new URLSearchParams(window.location.search).get("kuulaDebug") === "1";
  var DBG = {
    scriptLoaded: !!apiScriptEl, apiReady: false, frameId: null,
    lastScene: null, lastPostId: null, method: null,
    requestedPostId: null, currentPostId: null, currentBeforeSwitch: null,
    postloaded: null, loadedPostId: null, loadedMatches: null,
    loadArgs: null, loadReturnValue: null, loadException: null,
    error: null, timeoutReason: null,
    postsCount: 0, posts: null, events: [],
  };
  var dbgPanel = document.createElement("div");
  dbgPanel.id = "kuula-debug";
  dbgPanel.setAttribute("dir", "ltr");
  dbgPanel.hidden = true;
  dbgPanel.setAttribute("aria-hidden", "true");
  dbgPanel.style.cssText = "display:none";
  if (debugEnabled) {
    dbgPanel.hidden = false;
    dbgPanel.setAttribute("aria-hidden", "false");
    dbgPanel.style.cssText =
      "margin:16px 2px;padding:12px 14px;border:1px solid #d4483b;border-radius:12px;" +
      "background:#fff7f6;color:#26221b;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;" +
      "white-space:pre-wrap;word-break:break-word;max-height:280px;overflow-y:auto;overflow-x:auto";
  }
  (function mountPanel() {
    var sec = document.getElementById("tour-360");
    if (sec && sec.parentNode) sec.parentNode.insertBefore(dbgPanel, sec.nextSibling);
    else if (document.body) document.body.appendChild(dbgPanel);
  })();
  function dbgRender() {
    if (!debugEnabled) return;
    var L = [];
    L.push("KUULA DEBUG — /beit-nhar-6/ (temporary, not for production)");
    L.push("API script loaded: " + (DBG.scriptLoaded ? "yes" : "no"));
    L.push("KuulaPlayerAPI ready: " + (DBG.apiReady ? "yes" : "no"));
    L.push("frameId: " + (DBG.frameId === null ? "(none yet)" : JSON.stringify(DBG.frameId)));
    L.push("current post ID: " + (DBG.currentPostId == null ? "(unknown)" : DBG.currentPostId));
    L.push("current post before switch: " + (DBG.currentBeforeSwitch == null ? "(unknown)" : DBG.currentBeforeSwitch));
    L.push("last clicked scene: " + (DBG.lastScene || "(none)"));
    L.push("last postId attempted: " + (DBG.lastPostId || "(none)"));
    L.push("requested post ID: " + (DBG.requestedPostId || "(none)"));
    L.push("switch method used: " + (DBG.method || "(none yet)"));
    L.push("KuulaPlayerAPI.load args: " + (DBG.loadArgs ? safeStringify(DBG.loadArgs) : "(none)"));
    L.push("KuulaPlayerAPI.load return: " + (DBG.loadReturnValue == null ? "(none)" : DBG.loadReturnValue));
    L.push("KuulaPlayerAPI.load exception: " + (DBG.loadException || "(none)"));
    L.push("postloaded received: " + (DBG.postloaded === null ? "(n/a)" : DBG.postloaded ? "yes" : "no (waiting)"));
    L.push("loaded post ID: " + (DBG.loadedPostId == null ? "(none)" : DBG.loadedPostId));
    L.push("loaded post matches requested: " + (DBG.loadedMatches === null ? "(n/a)" : DBG.loadedMatches ? "yes" : "no"));
    L.push("timeout reason: " + (DBG.timeoutReason || "(none)"));
    L.push("error / timeout: " + (DBG.error || "(none)"));
    L.push("posts received (frameloaded): " + DBG.postsCount);
    if (DBG.posts && DBG.posts.length) {
      L.push("posts  [ index | id | title | description | url ]:");
      Array.prototype.forEach.call(DBG.posts, function (p, i) {
        p = p || {};
        var id = p.id != null ? p.id : p.postId != null ? p.postId : p.hash != null ? p.hash : "";
        var title = p.title != null ? p.title : p.name != null ? p.name : "";
        var desc = p.description != null ? p.description : p.desc != null ? p.desc : "";
        var url = p.url || p.share || p.link || p.permalink || p.href || "";
        L.push("  " + i + " | " + id + " | " + title + " | " + desc + " | " + url);
      });
      try { L.push("raw posts JSON: " + JSON.stringify(DBG.posts)); } catch (e) {}
    }
    L.push("Kuula events received: " + DBG.events.length);
    Array.prototype.forEach.call(DBG.events, function (ev, i) {
      L.push("event[" + i + "] " + ev.name + ": " + ev.payload);
    });
    dbgPanel.textContent = L.join("\n");
  }
  if (apiScriptEl) {
    apiScriptEl.addEventListener("load", function () { DBG.scriptLoaded = true; dbgRender(); });
    apiScriptEl.addEventListener("error", function () { DBG.scriptLoaded = false; dbgRender(); });
  }
  dbgRender();
  /* ===== END TEMP DEBUG PANEL ===== */

  function markActive(list, scene) {
    Array.prototype.forEach.call(list, function (el) {
      var on = el.getAttribute("data-kuula-scene") === scene;
      el.classList.toggle("is-active", on);
      if (el.hasAttribute("aria-pressed")) el.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  function showLoading(loadName) {
    if (embed) embed.classList.add("is-loading");
    if (status && loadName) status.textContent = loadTpl.replace("{name}", loadName);
  }

  function lockControls(locked) {
    Array.prototype.forEach.call(tabs, function (el) {
      el.disabled = !!locked;
      if (locked) el.setAttribute("aria-disabled", "true");
      else el.removeAttribute("aria-disabled");
    });
    Array.prototype.forEach.call(ctas, function (el) {
      if (locked) el.setAttribute("aria-disabled", "true");
      else el.removeAttribute("aria-disabled");
    });
  }
  function setNow(nowName) {
    if (status && nowName) status.textContent = nowTpl.replace("{name}", nowName);
  }
  function clearLoading() {
    isLoading = false;
    lockControls(false);
    if (loadTimer) { clearTimeout(loadTimer); loadTimer = null; }
    if (embed) embed.classList.remove("is-loading");
  }
  function normId(v) {
    return v == null ? null : String(v);
  }
  function firstStableId(obj) {
    if (obj == null) return null;
    if (typeof obj === "string" || typeof obj === "number") return normId(obj);
    if (typeof obj !== "object") return null;
    if (obj.id != null) return firstStableId(obj.id);
    if (obj.postId != null) return firstStableId(obj.postId);
    if (obj.post != null) return firstStableId(obj.post);
    if (obj.hash != null) return firstStableId(obj.hash);
    return null;
  }
  function postStableId(p) {
    var id = firstStableId(p);
    if (!id && p && typeof p === "object" && p.data) id = firstStableId(p.data);
    return id;
  }
  function postExists(postId) {
    return !!(postId && postIdSet && postIdSet.has(String(postId)));
  }
  function idsMatch(a, b) {
    return a != null && b != null && String(a) === String(b);
  }
  function parsePostIdFromUrl(src) {
    if (!src) return null;
    var m = String(src).match(/\/share\/([^/?#]+)(?:[/?#]|$)/);
    if (!m || m[1] === "collection") return null;
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }
  function extractPostId(e) {
    var id = null;
    if (e && typeof e === "object") {
      id = firstStableId(e.data) || firstStableId(e);
      if (!id && e.data && typeof e.data === "object") {
        id = firstStableId(e.data.currentPost) ||
          firstStableId(e.data.current) ||
          firstStableId(e.data.post);
      }
    }
    return id || firstStableId(e);
  }
  function extractCurrentPostId(e, posts) {
    var id = extractPostId(e);
    if (id) return id;
    id = parsePostIdFromUrl(frame.getAttribute("src") || frame.src || "");
    if (id) return id;
    return posts && posts.length ? postStableId(posts[0]) : null;
  }
  function debugValue(v) {
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (typeof v === "string") return v;
    return safeStringify(v);
  }
  function safeStringify(v) {
    var seen = [];
    try {
      return JSON.stringify(v, function (k, value) {
        if (value && typeof value === "object") {
          if (seen.indexOf(value) !== -1) return "[Circular]";
          seen.push(value);
          if (value.tagName || value.nodeName) {
            return {
              tagName: value.tagName || value.nodeName,
              id: value.id || (value.getAttribute && value.getAttribute("id")) || "",
              src: value.src || (value.getAttribute && value.getAttribute("src")) || "",
            };
          }
        }
        if (typeof value === "function") return "[Function]";
        return value;
      });
    } catch (err) {
      return String(v);
    }
  }
  function recordEvent(name, e) {
    DBG.events.push({ name: name, payload: safeStringify(e) });
    if (DBG.events.length > 20) DBG.events.splice(0, DBG.events.length - 20);
  }
  function updateCurrentPost(id) {
    if (!id) return;
    currentPostId = String(id);
    DBG.currentPostId = currentPostId;
  }
  function completeAlreadyActive(scene, postId, nowName) {
    clearLoading();
    markActive(tabs, scene);
    markActive(ctas, scene);
    updateCurrentPost(postId);
    setNow(nowName);
    DBG.method = "none (scene already active)";
    DBG.postloaded = null;
    DBG.loadedPostId = postId;
    DBG.loadedMatches = true;
    DBG.error = "scene already active";
    DBG.timeoutReason = null;
    dbgRender();
  }

  // Switch a scene using ONLY KuulaPlayerAPI.load(frameId, postId). There is no
  // iframe.src fallback for normal switches.
  function apiSwitch(scene, postId, nowName, loadName) {
    if (isLoading) {
      DBG.lastScene = scene;
      DBG.lastPostId = postId || "(none)";
      DBG.method = "ignored (load in progress)";
      DBG.error = "click ignored while waiting for postloaded";
      dbgRender();
      return false;
    }
    DBG.lastScene = scene;
    DBG.lastPostId = postId || "(none)";
    DBG.requestedPostId = postId || null;
    DBG.currentBeforeSwitch = currentPostId;
    DBG.method = "API";
    DBG.postloaded = false;
    DBG.loadedPostId = null;
    DBG.loadedMatches = null;
    DBG.loadArgs = null;
    DBG.loadReturnValue = null;
    DBG.loadException = null;
    DBG.error = null;
    DBG.timeoutReason = null;
    if (!api || apiFrameId === null) {
      DBG.method = "none (API/frameId not ready)";
      DBG.error = "API not ready or no frameId yet";
      dbgRender();
      return false;
    }
    if (!postExists(postId)) {
      DBG.method = "none (postId not in posts)";
      DBG.error = "requested postId is not among received posts";
      dbgRender();
      return false;
    }
    if (idsMatch(currentPostId, postId)) {
      completeAlreadyActive(scene, postId, nowName);
      return true;
    }
    isLoading = true;
    lockControls(true);
    pending = {
      scene: scene,
      postId: postId,
      nowName: nowName,
      previousStatus: status ? status.textContent : "",
    };
    showLoading(loadName); // (4) loading state only after a valid API call
    dbgRender();
    try {
      DBG.loadArgs = [apiFrameId, postId];
      DBG.loadReturnValue = debugValue(api.load(apiFrameId, postId));
      dbgRender();
    } catch (err) {
      clearLoading();
      DBG.loadException = err && err.message ? err.message : String(err);
      DBG.error = "api.load threw: " + DBG.loadException;
      if (status && pending) status.textContent = pending.previousStatus;
      pending = null;
      dbgRender();
      return false;
    }
    // (6) safety timeout: if postloaded never arrives, clear the spinner + record it.
    loadTimer = setTimeout(function () {
      if (!isLoading) return;
      clearLoading();
      DBG.timeoutReason = DBG.postloaded
        ? "matching postloaded not received within 8s"
        : "postloaded not received within 8s";
      DBG.error = "timeout: " + DBG.timeoutReason;
      if (status && pending) status.textContent = pending.previousStatus;
      pending = null;
      dbgRender();
    }, LOAD_TIMEOUT_MS);
    return true;
  }

  // Scene tab chips (buttons, no href): switch via the API only. A tab without a
  // postId (e.g. "الجولة الكاملة", the whole collection) can't be API-loaded, so it
  // is a safe no-op that just notes the reason in the debug panel.
  Array.prototype.forEach.call(tabs, function (tab) {
    tab.addEventListener("click", function (e) {
      e.preventDefault();
      var scene = tab.getAttribute("data-kuula-scene");
      var postId = tab.getAttribute("data-kuula-post-id");
      if (isLoading) {
        apiSwitch(scene, postId, tab.getAttribute("data-kuula-now"), tab.getAttribute("data-kuula-loading"));
        return;
      }
      if (!postId) {
        DBG.lastScene = scene;
        DBG.lastPostId = "(none)";
        DBG.method = "none (scene has no postId)";
        DBG.postloaded = null;
        DBG.loadedPostId = null;
        DBG.error = "no postId for this scene";
        dbgRender();
        return;
      }
      apiSwitch(scene, postId, tab.getAttribute("data-kuula-now"), tab.getAttribute("data-kuula-loading"));
    });
  });

  // Section CTAs keep a real href. Intercept only when the API can switch in place
  // (ready + frame id); otherwise let the href open the scene in a new tab.
  // No iframe.src fallback is used anywhere.
  Array.prototype.forEach.call(ctas, function (cta) {
    cta.addEventListener("click", function (e) {
      var scene = cta.getAttribute("data-kuula-scene");
      var postId = cta.getAttribute("data-kuula-post-id");
      if (isLoading) {
        e.preventDefault();
        apiSwitch(scene, postId, cta.getAttribute("data-kuula-now"), cta.getAttribute("data-kuula-loading"));
        return;
      }
      if (api && apiFrameId !== null) {
        e.preventDefault();
        if (!apiSwitch(scene, postId, cta.getAttribute("data-kuula-now"), cta.getAttribute("data-kuula-loading"))) return;
        var sec = document.getElementById("tour-360");
        if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        DBG.lastScene = scene;
        DBG.lastPostId = postId || "(none)";
        DBG.method = "href fallback (API not ready)";
        DBG.postloaded = null;
        DBG.loadedPostId = null;
        DBG.loadedMatches = null;
        DBG.error = null;
        DBG.timeoutReason = null;
        dbgRender();
        // do not preventDefault -> the href opens the scene in a new tab
      }
    });
  });

  // Wait for KuulaPlayerAPI (api.js may still be loading), then wire events.
  var tries = 0;
  (function waitForApi() {
    if (window.KuulaPlayerAPI && typeof window.KuulaPlayerAPI.load === "function") {
      api = window.KuulaPlayerAPI;
      DBG.apiReady = true; DBG.scriptLoaded = true; dbgRender();
      try {
        api.addEventListener("frameloaded", function (e) {
          recordEvent("frameloaded", e);
          // Capture the frame id defensively (payload may be a number or object).
          var id = null;
          if (typeof e === "number" || typeof e === "string") id = e;
          else if (e && typeof e === "object") {
            id = e.frame != null ? e.frame
              : e.frameId != null ? e.frameId
              : (typeof e.data === "number" || typeof e.data === "string") ? e.data
              : null;
          }
          apiFrameId = id;
          DBG.frameId = id;
          var posts = e && e.data && e.data.posts ? e.data.posts
            : e && e.posts ? e.posts
            : e && e.data && Array.isArray(e.data) ? e.data
            : null;
          if (posts) {
            DBG.posts = posts;
            DBG.postsCount = posts.length;
            postIdSet = new Set();
            Array.prototype.forEach.call(posts, function (p) {
              var pid = postStableId(p);
              if (pid) postIdSet.add(pid);
            });
          }
          updateCurrentPost(extractCurrentPostId(e, posts));
          dbgRender();
        });
        api.addEventListener("postloaded", function (e) {
          recordEvent("postloaded", e);
          var loadedId = extractPostId(e);
          DBG.postloaded = true;
          DBG.loadedPostId = loadedId;
          DBG.loadedMatches = pending ? idsMatch(loadedId, pending.postId) : null;
          if (loadedId) updateCurrentPost(loadedId);
          if (pending && DBG.loadedMatches) {
            clearLoading();
            markActive(tabs, pending.scene);
            markActive(ctas, pending.scene);
            DBG.error = null;
            setNow(pending.nowName);
            pending = null;
          } else if (pending) {
            DBG.error = "postloaded payload did not match requested postId";
          }
          dbgRender();
        });
        Array.prototype.forEach.call(["hotspot", "orientation", "cardclosed"], function (name) {
          api.addEventListener(name, function (e) {
            recordEvent(name, e);
            dbgRender();
          });
        });
      } catch (err) {
        // Wiring events failed -> nothing switches, but the page is not broken.
      }
      return;
    }
    if (tries++ > 40) return; // API never became available -> fallbacks remain
    setTimeout(waitForApi, 250);
  })();
})();
