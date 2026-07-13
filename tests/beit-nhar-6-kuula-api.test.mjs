import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const appJs = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");

class FakeClassList {
  constructor(el) {
    this.el = el;
    this.values = new Set();
  }

  add(value) {
    this.values.add(value);
    this.sync();
  }

  remove(value) {
    this.values.delete(value);
    this.sync();
  }

  toggle(value, force) {
    const on = force === undefined ? !this.values.has(value) : !!force;
    if (on) this.values.add(value);
    else this.values.delete(value);
    this.sync();
    return on;
  }

  contains(value) {
    return this.values.has(value);
  }

  sync() {
    this.el.attrs.class = Array.from(this.values).join(" ");
  }
}

class FakeElement {
  constructor(tagName, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.nodeName = this.tagName;
    this.attrs = {};
    this.children = [];
    this.parentNode = null;
    this.listeners = new Map();
    this.classList = new FakeClassList(this);
    this.style = { cssText: "" };
    this.textContent = "";
    this.disabled = false;
    Object.entries(attrs).forEach(([name, value]) => this.setAttribute(name, value));
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === "id") this.id = String(value);
    if (name === "src") this.src = String(value);
    if (name === "class") {
      this.classList.values = new Set(String(value).split(/\s+/).filter(Boolean));
    }
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name);
  }

  removeAttribute(name) {
    delete this.attrs[name];
    if (name === "id") delete this.id;
    if (name === "src") delete this.src;
  }

  addEventListener(type, callback) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(callback);
  }

  removeEventListener(type, callback) {
    const callbacks = this.listeners.get(type) || [];
    const i = callbacks.indexOf(callback);
    if (i !== -1) callbacks.splice(i, 1);
  }

  dispatchEvent(event) {
    event.target = this;
    const callbacks = this.listeners.get(event.type) || [];
    callbacks.slice().forEach((callback) => callback.call(this, event));
    return !event.defaultPrevented;
  }

  click() {
    const event = {
      type: "click",
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    this.dispatchEvent(event);
    return event;
  }

  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child, ref) {
    child.parentNode = this;
    const index = this.children.indexOf(ref);
    if (index === -1) this.children.push(child);
    else this.children.splice(index, 0, child);
    return child;
  }

  scrollIntoView(options) {
    this.lastScrollIntoView = options;
  }
}

class FakeDocument {
  constructor() {
    this.elements = [];
    this.body = this.createElement("body");
  }

  createElement(tagName) {
    const el = new FakeElement(tagName);
    this.elements.push(el);
    return el;
  }

  el(tagName, attrs = {}) {
    const el = new FakeElement(tagName, attrs);
    this.elements.push(el);
    return el;
  }

  getElementById(id) {
    return this.elements.find((el) => el.id === id || el.getAttribute("id") === id) || null;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  querySelectorAll(selector) {
    return this.elements.filter((el) => matchesSelector(el, selector));
  }
}

function matchesSelector(el, selector) {
  if (selector[0] === "#") return el.getAttribute("id") === selector.slice(1);
  if (selector === "[data-kuula-switch]") return el.hasAttribute("data-kuula-switch");
  if (selector === "[data-kuula-tab]") return el.hasAttribute("data-kuula-tab");
  if (selector === '[data-kuula-api="true"]') return el.getAttribute("data-kuula-api") === "true";
  if (selector === "[data-kuula-status]") return el.hasAttribute("data-kuula-status");
  if (selector === 'script[src*="static.kuula.io"]') {
    return el.tagName === "SCRIPT" && (el.getAttribute("src") || "").includes("static.kuula.io");
  }
  return false;
}

function createApiMock() {
  const listeners = new Map();
  const api = {
    loadCalls: [],
    loadReturnValue: undefined,
    loadError: null,
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    },
    removeEventListener(type, callback) {
      const callbacks = listeners.get(type) || [];
      const i = callbacks.indexOf(callback);
      if (i !== -1) callbacks.splice(i, 1);
    },
    load(...args) {
      this.loadCalls.push(args);
      if (this.loadError) throw this.loadError;
      return this.loadReturnValue;
    },
    emit(type, payload) {
      const callbacks = listeners.get(type) || [];
      callbacks.slice().forEach((callback) => callback(payload));
    },
  };
  return api;
}

function createHarness({ loadError = null, locationSearch = "" } = {}) {
  const document = new FakeDocument();
  const api = createApiMock();
  api.loadError = loadError;
  const timers = [];
  let timerId = 0;

  const setTimeoutFake = (callback, ms) => {
    const timer = { id: ++timerId, callback, ms, cleared: false };
    timers.push(timer);
    return timer.id;
  };
  const clearTimeoutFake = (id) => {
    const timer = timers.find((item) => item.id === id);
    if (timer) timer.cleared = true;
  };

  const window = {
    KuulaPlayerAPI: api,
    location: { search: locationSearch },
    addEventListener() {},
    removeEventListener() {},
  };

  document.body.appendChild(document.el("script", { src: "https://static.kuula.io/api.js" }));

  const section = document.el("section", { id: "tour-360" });
  document.body.appendChild(section);

  const fullTab = sceneTab(document, "full", "", "الجولة الكاملة", "الجولة الكاملة", "is-active");
  const seaTab = sceneTab(document, "sea", "LXGr7", "الإطلالة والشاطئ", "الإطلالة");
  const roomsTab = sceneTab(document, "rooms", "LXGr6", "الغرف والإقامة", "الغرف");
  const terraceTab = sceneTab(document, "terrace", "LXGrp", "الجلسات والإطلالة", "الجلسات");
  const invalidTab = sceneTab(document, "invalid", "BAD", "مشهد غير صالح", "مشهد غير صالح");
  [fullTab, seaTab, roomsTab, terraceTab, invalidTab].forEach((tab) => section.appendChild(tab));

  const embed = document.el("div", { class: "tour-embed" });
  section.appendChild(embed);
  const frame = document.el("iframe", {
    id: "tour-360-frame",
    "data-kuula-api": "true",
    src: "https://kuula.co/share/collection/7Tk62?logo=0&info=0&fs=1&vr=1&sd=1&initload=0&thumbs=1",
  });
  embed.appendChild(frame);

  const status = document.el("p", {
    "data-kuula-status": "",
    "data-now-tpl": "أنت تشاهد الآن: {name}",
    "data-load-tpl": "جاري تحميل مشهد {name}...",
  });
  status.textContent = "أنت تشاهد الآن: الجولة الكاملة";
  section.appendChild(status);

  const seaCta = sceneCta(document, "sea", "LXGr7", "الإطلالة والشاطئ", "الإطلالة");
  const roomsCta = sceneCta(document, "rooms", "LXGr6", "الغرف والإقامة", "الغرف");
  const invalidCta = sceneCta(document, "invalid", "BAD", "مشهد غير صالح", "مشهد غير صالح");
  [seaCta, roomsCta, invalidCta].forEach((cta) => section.appendChild(cta));

  vm.runInNewContext(appJs, {
    window,
    document,
    console: { log() {}, warn() {}, error() {} },
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    JSON,
    Array,
    Object,
    String,
    RegExp,
    decodeURIComponent,
  });

  api.emit("frameloaded", {
    frame: "70899745",
    element: frame,
    data: {
      posts: [
        { id: "LXGr7", title: "", description: "" },
        { id: "LXGr6", title: "Room", description: "" },
        { id: "LXGrp", title: "Terrace", description: "" },
      ],
    },
  });

  return {
    api,
    document,
    embed,
    status,
    frame,
    tabs: { full: fullTab, sea: seaTab, rooms: roomsTab, terrace: terraceTab, invalid: invalidTab },
    ctas: { sea: seaCta, rooms: roomsCta, invalid: invalidCta },
    debugPanel: () => document.getElementById("kuula-debug"),
    runTimers() {
      timers.filter((timer) => !timer.cleared).forEach((timer) => {
        timer.cleared = true;
        timer.callback();
      });
    },
  };
}

function sceneTab(document, scene, postId, now, loading, className = "") {
  const attrs = {
    "data-kuula-tab": "",
    "data-kuula-scene": scene,
    "data-kuula-now": now,
    "data-kuula-loading": loading,
    "aria-pressed": className ? "true" : "false",
  };
  if (postId) attrs["data-kuula-post-id"] = postId;
  if (className) attrs.class = className;
  return document.el("button", attrs);
}

function sceneCta(document, scene, postId, now, loading) {
  return document.el("a", {
    href: `https://kuula.co/share/${postId || "collection"}/collection/7Tk62`,
    "data-kuula-switch": "",
    "data-kuula-target": "#tour-360-frame",
    "data-kuula-scene": scene,
    "data-kuula-now": now,
    "data-kuula-loading": loading,
    "data-kuula-post-id": postId,
  });
}

test("valid scene switch uses Kuula load and clears on matching postloaded", () => {
  const h = createHarness();

  h.tabs.rooms.click();

  assert.deepEqual(h.api.loadCalls, [["70899745", "LXGr6"]]);
  assert.equal(h.embed.classList.contains("is-loading"), true);
  assert.equal(h.tabs.rooms.disabled, true);

  h.api.emit("postloaded", { frame: "70899745", data: { id: "LXGr6", description: "" } });

  assert.equal(h.embed.classList.contains("is-loading"), false);
  assert.equal(h.tabs.rooms.disabled, false);
  assert.equal(h.status.textContent, "أنت تشاهد الآن: الغرف والإقامة");
  assert.equal(h.tabs.rooms.classList.contains("is-active"), true);
  assert.match(h.debugPanel().textContent, /loaded post matches requested: yes/);
});

test("active opening scene click is treated as success without load", () => {
  const h = createHarness();

  h.tabs.sea.click();

  assert.deepEqual(h.api.loadCalls, []);
  assert.equal(h.embed.classList.contains("is-loading"), false);
  assert.equal(h.status.textContent, "أنت تشاهد الآن: الإطلالة والشاطئ");
  assert.equal(h.tabs.sea.classList.contains("is-active"), true);
  assert.match(h.debugPanel().textContent, /scene already active/);
});

test("invalid post ID does not start spinner or call API", () => {
  const h = createHarness();

  const event = h.ctas.invalid.click();

  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(h.api.loadCalls, []);
  assert.equal(h.embed.classList.contains("is-loading"), false);
  assert.match(h.debugPanel().textContent, /requested postId is not among received posts/);
});

test("API exception clears spinner and unlocks controls", () => {
  const h = createHarness({ loadError: new Error("boom") });

  h.tabs.rooms.click();

  assert.deepEqual(h.api.loadCalls, [["70899745", "LXGr6"]]);
  assert.equal(h.embed.classList.contains("is-loading"), false);
  assert.equal(h.tabs.rooms.disabled, false);
  assert.equal(h.status.textContent, "أنت تشاهد الآن: الجولة الكاملة");
  assert.match(h.debugPanel().textContent, /api\.load threw: boom/);
});

test("missing postloaded clears via timeout", () => {
  const h = createHarness();

  h.tabs.rooms.click();
  h.runTimers();

  assert.equal(h.embed.classList.contains("is-loading"), false);
  assert.equal(h.tabs.rooms.disabled, false);
  assert.equal(h.status.textContent, "أنت تشاهد الآن: الجولة الكاملة");
  assert.match(h.debugPanel().textContent, /timeout: postloaded not received within 8s/);
});

test("mismatched postloaded payload waits for a matching event then times out", () => {
  const h = createHarness();

  h.tabs.rooms.click();
  h.api.emit("postloaded", { frame: "70899745", data: { id: "LXGrp", description: "" } });

  assert.equal(h.embed.classList.contains("is-loading"), true);
  assert.match(h.debugPanel().textContent, /loaded post matches requested: no/);
  assert.match(h.debugPanel().textContent, /postloaded payload did not match requested postId/);

  h.runTimers();

  assert.equal(h.embed.classList.contains("is-loading"), false);
  assert.match(h.debugPanel().textContent, /matching postloaded not received within 8s/);
});

test("repeated clicks during loading are ignored", () => {
  const h = createHarness();

  h.tabs.rooms.click();
  h.tabs.terrace.click();

  assert.deepEqual(h.api.loadCalls, [["70899745", "LXGr6"]]);
  assert.match(h.debugPanel().textContent, /click ignored while waiting for postloaded/);

  h.api.emit("postloaded", { frame: "70899745", data: { id: "LXGr6", description: "" } });

  assert.equal(h.tabs.rooms.disabled, false);
});

test("timeout cleanup restores clicks for a later request", () => {
  const h = createHarness();

  h.ctas.rooms.click();
  h.runTimers();
  h.ctas.rooms.click();

  assert.deepEqual(h.api.loadCalls, [
    ["70899745", "LXGr6"],
    ["70899745", "LXGr6"],
  ]);
  assert.equal(h.ctas.rooms.hasAttribute("aria-disabled"), true);
  h.api.emit("postloaded", { frame: "70899745", data: { id: "LXGr6", description: "" } });
  assert.equal(h.ctas.rooms.hasAttribute("aria-disabled"), false);
});

test("debug panel is hidden unless kuulaDebug query is present", () => {
  const h = createHarness();

  assert.equal(h.debugPanel().hidden, true);
  assert.match(h.debugPanel().style.cssText, /display:none/);
});

test("debug panel is visible with bounded internal scrolling when opted in", () => {
  const h = createHarness({ locationSearch: "?kuulaDebug=1" });

  assert.equal(h.debugPanel().hidden, false);
  assert.match(h.debugPanel().style.cssText, /max-height:280px/);
  assert.match(h.debugPanel().style.cssText, /overflow-y:auto/);
});

test("debug event log keeps only the latest 20 entries", () => {
  const h = createHarness({ locationSearch: "?kuulaDebug=1" });

  for (let i = 0; i < 25; i += 1) {
    h.api.emit("orientation", { frame: "70899745", data: { n: i } });
  }

  assert.match(h.debugPanel().textContent, /Kuula events received: 20/);
  assert.equal(h.debugPanel().textContent.includes('"n":0}}'), false);
  assert.equal(h.debugPanel().textContent.includes('"n":24}}'), true);
});
