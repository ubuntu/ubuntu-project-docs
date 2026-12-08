// Tiny Node-based test for docs/_static/js/rustc_substitution.js.
//
// Mocks just enough of the DOM to exercise the real script end-to-end:
// value derivation, escaped-token substitution in text nodes, skip zones,
// panel creation, localStorage persistence, and the activation rules
// (section path + page denylist).
//
// Run with: node docs/_tests/rustc_substitution.test.js
// (from the docs/ directory, or adjust the relative SCRIPT_PATH below).

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SCRIPT_PATH = path.join(__dirname, "..", "_static", "js", "rustc_substitution.js");

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const SHOW_TEXT = 4; // NodeFilter.SHOW_TEXT bitmask
const FILTER_ACCEPT = 1;
const FILTER_REJECT = 2;

// -- Minimal DOM mock -------------------------------------------------------

class ClassList {
  constructor() {
    this._set = new Set();
  }
  add(name) {
    if (name) {
      this._set.add(name);
    }
  }
  contains(name) {
    return this._set.has(name);
  }
}

class Element {
  constructor(tag) {
    this.nodeType = ELEMENT_NODE;
    this.nodeName = tag.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this._classList = new ClassList();
    this.dataset = {};
    this.attributes = {};
    this._text = "";
    this.value = "";
    this.eventListeners = {};
  }
  get classList() {
    return this._classList;
  }
  set className(value) {
    this._classList = new ClassList();
    String(value || "").split(/\s+/).forEach((cls) => this._classList.add(cls));
  }
  get className() {
    return Array.from(this._classList._set).join(" ");
  }
  get firstChild() {
    return this.children[0] || null;
  }
  set textContent(value) {
    this._text = value;
    this.children = [];
    if (value) {
      this.children.push(new TextNode(value, this));
    }
  }
  get textContent() {
    if (this.children.length === 1 && this.children[0].nodeType === TEXT_NODE) {
      return this.children[0].nodeValue;
    }
    return this._text;
  }
  setAttribute(name, value) {
    this.attributes[name] = value;
    if (name === "class") {
      this.className = value;
    }
    if (name === "data-subst-skip") {
      this.dataset.substSkip = value;
    }
  }
  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name);
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  insertBefore(node, ref) {
    node.parentNode = this;
    const index = ref ? this.children.indexOf(ref) : -1;
    if (index >= 0) {
      this.children.splice(index, 0, node);
    } else {
      this.children.push(node);
    }
    return node;
  }
  addEventListener(type, fn) {
    (this.eventListeners[type] = this.eventListeners[type] || []).push(fn);
  }
  dispatchEvent(type) {
    (this.eventListeners[type] || []).forEach((fn) => fn());
  }
  focus() {
    /* no-op */
  }
  matchesSelector(selector) {
    if (selector.startsWith(".")) {
      return this._classList.contains(selector.slice(1));
    }
    if (selector.startsWith("[") && selector.endsWith("]")) {
      const attr = selector.slice(1, -1);
      if (attr === "data-field") {
        return this.dataset.field !== undefined;
      }
      return this.hasAttribute(attr);
    }
    return false;
  }
  querySelectorAll(selector) {
    const results = [];
    const visit = (node) => {
      if (node.nodeType === ELEMENT_NODE) {
        if (node.matchesSelector(selector)) {
          results.push(node);
        }
        node.children.forEach((child) => visit(child));
      }
    };
    visit(this);
    return results;
  }
  querySelector(selector) {
    const results = this.querySelectorAll(selector);
    return results.length ? results[0] : null;
  }
}

class TextNode {
  constructor(value, parent) {
    this.nodeType = TEXT_NODE;
    this.nodeValue = value;
    this.parentNode = parent || null;
  }
}

class TreeWalker {
  constructor(root, whatToShow, filter) {
    this.filter = filter;
    this.currentNode = null;
    this._nodes = [];
    if (whatToShow === SHOW_TEXT) {
      const collect = (node) => {
        node.children.forEach((child) => {
          if (child.nodeType === TEXT_NODE && filter.acceptNode(child) === FILTER_ACCEPT) {
            this._nodes.push(child);
          } else if (child.nodeType === ELEMENT_NODE) {
            collect(child);
          }
        });
      };
      collect(root);
    }
    this._index = -1;
  }
  nextNode() {
    this._index++;
    if (this._index >= this._nodes.length) {
      return null;
    }
    this.currentNode = this._nodes[this._index];
    return this.currentNode;
  }
}

let activeArticle = null;

const documentMock = {
  readyState: "complete",
  createTreeWalker: (root, whatToShow, filter) => new TreeWalker(root, whatToShow, filter),
  createElement: (tag) => new Element(tag),
  addEventListener: () => {},
  querySelector: (selector) => (selector === "article" ? activeArticle : null),
  querySelectorAll: (selector) => (selector === "article" && activeArticle ? [activeArticle] : []),
};

const NODES = { ELEMENT_NODE: ELEMENT_NODE, TEXT_NODE: TEXT_NODE };
const NODE_FILTER = { SHOW_TEXT: SHOW_TEXT, FILTER_REJECT: FILTER_REJECT, FILTER_ACCEPT: FILTER_ACCEPT };

function runScript(store, locationMock) {
  const sandbox = {
    console: console,
    document: documentMock,
    Node: NODES,
    NodeFilter: NODE_FILTER,
    localStorage: {
      getItem: (key) => (key in store ? store[key] : null),
      setItem: (key, value) => {
        store[key] = String(value);
      },
      removeItem: (key) => {
        delete store[key];
      },
    },
    location: locationMock,
    URLSearchParams: URLSearchParams,
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(SCRIPT_PATH, "utf8"), sandbox, { filename: "rustc_substitution.js" });
}

// -- Test helpers -----------------------------------------------------------

const results = [];
function check(name, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  results.push({ name: name, pass: pass, actual: actual, expected: expected });
}

function makeArticle() {
  // Mirrors the rendered HTML: Sphinx escapes < and > as &lt; / &gt;.
  const article = new Element("article");

  const p1 = new Element("p");
  p1.appendChild(new TextNode("First, create a branch titled merge-&lt;X.Y&gt; (from merge-&lt;X.Y_old&gt;) for rustc-&lt;X.Y.Z&gt; on &lt;release&gt;."));
  article.appendChild(p1);

  const pre = new Element("pre");
  pre.appendChild(new TextNode("$ dput ppa:&lt;lpname&gt;/rustc-&lt;X.Y&gt;-merge &lt;path_to_source_changes&gt;"));
  article.appendChild(pre);

  const code = new Element("code");
  code.appendChild(new TextNode("$ ppa tests ppa:&lt;lpuser&gt;/staging -p rustc-&lt;X.Y&gt; --release &lt;release&gt; --show-url"));
  article.appendChild(code);

  // Skip zone via the class used by the {div} legend wrappers.
  const legend = new Element("div");
  legend.setAttribute("class", "rustc-subst-skip");
  legend.appendChild(new TextNode("- &lt;X.Y&gt; = 1.82 and &lt;release&gt; = Jammy (legend stays intact)"));
  article.appendChild(legend);

  // Skip zone via the data attribute (used by the panel itself).
  const custom = new Element("div");
  custom.setAttribute("data-subst-skip", "");
  custom.appendChild(new TextNode("Custom zone: &lt;release&gt; must stay literal."));
  article.appendChild(custom);

  // Script content must never be touched.
  const script = new Element("script");
  script.appendChild(new TextNode("var ignored = '&lt;X.Y&gt;';"));
  article.appendChild(script);

  const p2 = new Element("p");
  p2.appendChild(new TextNode("Bug: LP: #&lt;lp_bug_number&gt;, remote: &lt;foundations&gt;, from &lt;source_release&gt; (~&lt;series&gt;)."));
  article.appendChild(p2);

  return article;
}

function articleText(article) {
  return article.children.map(function (child) {
    return child.children[0] ? child.children[0].nodeValue : "";
  });
}

// The panel is inserted as the first child; content checks must skip it.
function contentChildren(article) {
  return article.children.filter((n) => !(n.classList && n.classList.contains("rustc-subst-panel")));
}

// -- Scenario 1: saved values are applied on page load -----------------------

const store1 = {
  "rustc-docs-fill-in-values": JSON.stringify({
    version: "1.99.1",
    versionOld: "1.98",
    release: "noble",
    sourceRelease: "questing",
    lpUser: "jane-doe",
    bugNumber: "2100492",
    foundations: "foundations",
  }),
};
const article1 = makeArticle();
activeArticle = article1;
runScript(store1, { pathname: "/project/maintainers/niche-package-maintenance/rustc/update-rust.html", search: "", reload: () => {} });

const c1 = contentChildren(article1);
check("S1: branch name + versions substituted", c1[0].children[0].nodeValue,
  "First, create a branch titled merge-1.99 (from merge-1.98) for rustc-1.99.1 on noble.");
check("S1: dput command substituted, unrelated token kept", c1[1].children[0].nodeValue,
  "$ dput ppa:jane-doe/rustc-1.99-merge &lt;path_to_source_changes&gt;");
check("S1: ppa tests command substituted", c1[2].children[0].nodeValue,
  "$ ppa tests ppa:jane-doe/staging -p rustc-1.99 --release noble --show-url");
check("S1: class skip zone untouched", c1[3].children[0].nodeValue,
  "- &lt;X.Y&gt; = 1.82 and &lt;release&gt; = Jammy (legend stays intact)");
check("S1: data-subst-skip zone untouched", c1[4].children[0].nodeValue,
  "Custom zone: &lt;release&gt; must stay literal.");
check("S1: script text untouched", c1[5].children[0].nodeValue,
  "var ignored = '&lt;X.Y&gt;';");
check("S1: bug number, aliases, release number/series substituted", c1[6].children[0].nodeValue,
  "Bug: LP: #2100492, remote: foundations, from questing (~24.04).");
check("S1: panel injected", article1.children.some((n) => n.classList.contains("rustc-subst-panel")), true);

// -- Scenario 2: first visit, then Apply persists values ----------------------

const store2 = {};
const article2 = makeArticle();
activeArticle = article2;
runScript(store2, { pathname: "/project/maintainers/niche-package-maintenance/rustc/backport-rust.html", search: "", reload: () => {} });

check("S2: nothing substituted before values are entered", contentChildren(article2)[0].children[0].nodeValue,
  "First, create a branch titled merge-&lt;X.Y&gt; (from merge-&lt;X.Y_old&gt;) for rustc-&lt;X.Y.Z&gt; on &lt;release&gt;.");
check("S2: panel injected on first visit", article2.children.some((n) => n.classList.contains("rustc-subst-panel")), true);

const panel = article2.querySelector(".rustc-subst-panel");
check("S2: panel marked as skip zone", panel.classList.contains("rustc-subst-skip"), true);

const fields = {};
panel.querySelectorAll("[data-field]").forEach((el) => {
  fields[el.dataset.field] = el;
});
check("S2: all seven fields present", Object.keys(fields).sort(),
  ["bugNumber", "foundations", "lpUser", "release", "sourceRelease", "version", "versionOld"]);

check("S2: release select offers all codenames", fields.release.children.map((o) => o.textContent),
  ["—", "focal (20.04)", "jammy (22.04)", "noble (24.04)", "plucky (25.04)", "questing (25.10)", "resolute (26.04)", "stonking (26.10)", "tenacious (27.04)"]);

fields.version.value = "1.99.1";
fields.release.value = "noble";
fields.sourceRelease.value = "questing";
fields.lpUser.value = "jane-doe";
fields.bugNumber.value = "2100492";

const actions = panel.querySelector(".rustc-subst-panel-actions");
const applyButton = actions.children.find((el) => el.textContent === "Apply");
const resetButton = actions.children.find((el) => el.textContent === "Reset");
check("S2: Apply and Reset buttons exist", Boolean(applyButton && resetButton), true);

applyButton.dispatchEvent("click");

const saved2 = JSON.parse(store2["rustc-docs-fill-in-values"] || "null");
check("S2: Apply persisted version", saved2 && saved2.version, "1.99.1");
check("S2: Apply derived the previous-version guess", saved2 && saved2.versionOld, "1.98");
check("S2: Apply persisted release fields", saved2 && saved2.release + "/" + saved2.sourceRelease, "noble/questing");
check("S2: Apply persisted Launchpad fields", saved2 && saved2.lpUser + "/" + saved2.bugNumber, "jane-doe/2100492");
check("S2: foundations keeps its default", saved2 && saved2.foundations, "foundations");

// -- Scenario 3: URL parameters prefill and persist ---------------------------

const store3 = {};
const article3 = makeArticle();
activeArticle = article3;
runScript(store3, {
  pathname: "/project/maintainers/niche-package-maintenance/rustc/patch-rust.html",
  search: "?rv=2.0.0&release=jammy&src=noble&lpuser=contrib&bug=12345",
  reload: () => {},
});

const saved3 = JSON.parse(store3["rustc-docs-fill-in-values"] || "null");
check("S3: rv parameter stored", saved3 && saved3.version, "2.0.0");
check("S3: release/src parameters stored", saved3 && saved3.release + "/" + saved3.sourceRelease, "jammy/noble");
check("S3: lpuser/bug parameters stored", saved3 && saved3.lpUser + "/" + saved3.bugNumber, "contrib/12345");
check("S3: minor 0 cannot be decremented (guess left empty)", saved3 && saved3.versionOld, "");
check("S3: X.Y derived, but X.Y_old stays literal when no guess available", contentChildren(article3)[0].children[0].nodeValue,
  "First, create a branch titled merge-2.0 (from merge-&lt;X.Y_old&gt;) for rustc-2.0.0 on jammy.");

// -- Scenario 4: denylisted page is never modified ----------------------------

const store4 = {};
const article4 = makeArticle();
activeArticle = article4;
runScript(store4, { pathname: "/project/maintainers/niche-package-maintenance/rustc/rust-version-strings.html", search: "", reload: () => {} });

check("S4: denylist page untouched", articleText(article4).join(""),
  "First, create a branch titled merge-&lt;X.Y&gt; (from merge-&lt;X.Y_old&gt;) for rustc-&lt;X.Y.Z&gt; on &lt;release&gt;." +
    "$ dput ppa:&lt;lpname&gt;/rustc-&lt;X.Y&gt;-merge &lt;path_to_source_changes&gt;" +
    "$ ppa tests ppa:&lt;lpuser&gt;/staging -p rustc-&lt;X.Y&gt; --release &lt;release&gt; --show-url" +
    "- &lt;X.Y&gt; = 1.82 and &lt;release&gt; = Jammy (legend stays intact)" +
    "Custom zone: &lt;release&gt; must stay literal." +
    "var ignored = '&lt;X.Y&gt;';" +
    "Bug: LP: #&lt;lp_bug_number&gt;, remote: &lt;foundations&gt;, from &lt;source_release&gt; (~&lt;series&gt;).");
check("S4: denylist page gets no panel", article4.children.some((n) => n.classList.contains("rustc-subst-panel")), false);

// -- Scenario 5: pages outside the rustc section are no-ops -------------------

const store5 = {};
const article5 = makeArticle();
activeArticle = article5;
runScript(store5, { pathname: "/project/some/other/page.html", search: "", reload: () => {} });

check("S5: out-of-section page untouched", article5.children[0].children[0].nodeValue,
  "First, create a branch titled merge-&lt;X.Y&gt; (from merge-&lt;X.Y_old&gt;) for rustc-&lt;X.Y.Z&gt; on &lt;release&gt;.");
check("S5: out-of-section page gets no panel", article5.children.some((n) => n.classList.contains("rustc-subst-panel")), false);
check("S5: out-of-section page writes no state", Object.keys(store5).length, 0);

// -- Report -------------------------------------------------------------------

let failures = 0;
results.forEach((r) => {
  if (r.pass) {
    console.log("PASS  " + r.name);
  } else {
    failures++;
    console.log("FAIL  " + r.name);
    console.log("  expected: " + JSON.stringify(r.expected));
    console.log("  actual:   " + JSON.stringify(r.actual));
  }
});
console.log(failures === 0 ? "ALL TESTS PASSED (" + results.length + ")" : failures + " OF " + results.length + " TESTS FAILED");
process.exit(failures === 0 ? 0 : 1);
