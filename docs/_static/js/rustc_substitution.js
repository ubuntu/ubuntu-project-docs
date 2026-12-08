// Reader-configurable placeholders ("fill in your values") for the rustc docs.
//
// The rustc how-to guides (update-rust, backport-rust, patch-rust, and the
// snippets they include) are full of generic placeholders such as `<X.Y>`,
// `<X.Y.Z>`, and `<release>`. This script adds a small "Fill in your values"
// panel to those pages. Values entered by the reader are stored in
// localStorage (keyed to the site origin, never sent anywhere) and the
// placeholder tokens in the rendered page are replaced with them. With
// JavaScript disabled — or before anything is filled in — the pages render
// exactly as before: the canonical placeholders remain in the HTML source,
// search results, and llms.txt.
//
// The tokens are listed in the per-section legends:
//   docs/maintainers/niche-package-maintenance/rustc/common/substitution-terms.md
//   docs/maintainers/niche-package-maintenance/rustc/backport-rust.md ("Reference")
// To support a new placeholder, add an entry to TOKENS below (and to the
// legends, which are the human-visible contract for the same list).

(function () {
  "use strict";

  // Only activate on the rustc packaging section. html_js_files is global,
  // so this check makes the script a cheap no-op everywhere else.
  const SECTION_PATH = "/maintainers/niche-package-maintenance/rustc/";

  // Pages where substitution must NOT happen, because the placeholders there
  // *define* the grammar being described (e.g. the version-string article).
  const PAGE_DENYLIST = ["rust-version-strings"];

  // Ubuntu release codename -> series number. Extend as new releases open;
  // devel releases should be added once their codename is announced.
  const RELEASES = {
    focal: "20.04",
    jammy: "22.04",
    noble: "24.04",
    plucky: "25.04",
    questing: "25.10",
    resolute: "26.04",
    stonking: "26.10",
    tenacious: "27.04",
  };

  // Token -> how its value is derived. The order matters: the replacement
  // regex is built with the longest tokens first so that e.g. `<X.Y>` never
  // clobbers the tail of `<X.Y.Z>`, and `user` never matches inside `lpuser`.
  // All substitutions are exact whole-token matches, so unrelated placeholders
  // (`<arch>`, `<ppa_name>`, `<path_to_*>`, build profiles such as
  // `<!pkg.rustc.dlstage0>`, ...) are naturally left untouched.
  //
  //   input      - taken verbatim from the panel
  //   derived    - computed from other values
  //   constant   - fixed default unless overridden by the reader
  const TOKENS = [
    { name: "X.Y.Z", source: "input", field: "version" },
    { name: "X.Y", source: "derived", field: "versionShort" },
    { name: "X.Y.Z_old", source: "input", field: "versionOld" },
    { name: "X.Y_old", source: "derived", field: "versionOldShort" },
    { name: "source_release", source: "input", field: "sourceRelease" },
    { name: "release_number", source: "derived", field: "releaseNumber" },
    { name: "lp_bug_number", source: "input", field: "bugNumber" },
    { name: "foundations", source: "constant", field: "foundations", fallback: "foundations" },
    { name: "lpuser", source: "input", field: "lpUser" },
    { name: "lpname", source: "input", field: "lpUser" },
    { name: "series", source: "derived", field: "releaseNumber" },
    { name: "release", source: "input", field: "release" },
    { name: "user", source: "input", field: "lpUser" },
  ];

  const STORAGE_KEY = "rustc-docs-fill-in-values";

  // -- Activation ------------------------------------------------------------

  function pageFileName() {
    return (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
  }

  function sectionIsActive() {
    if (location.pathname.indexOf(SECTION_PATH) === -1) {
      return false;
    }
    return PAGE_DENYLIST.indexOf(pageFileName()) === -1;
  }

  // -- State -----------------------------------------------------------------

  function emptyState() {
    return {
      version: "",
      versionOld: "",
      release: "",
      sourceRelease: "",
      lpUser: "",
      bugNumber: "",
      foundations: "foundations",
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const state = JSON.parse(raw);
      return Object.assign(emptyState(), state);
    } catch (err) {
      return null;
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      /* Storage may be unavailable (e.g. private mode); substitution still
       * works for the current page view. */
    }
  }

  function clearState() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      /* ignore */
    }
  }

  // Optional URL parameters (?rv=1.99.1&release=jammy&src=noble) let a
  // maintainer share a prefilled link. They are merged over any saved values.
  function applyUrlParams(state) {
    const params = new URLSearchParams(location.search);
    if (params.has("rv")) {
      state.version = params.get("rv");
    }
    if (params.has("release")) {
      state.release = params.get("release");
    }
    if (params.has("src")) {
      state.sourceRelease = params.get("src");
    }
    if (params.has("lpuser")) {
      state.lpUser = params.get("lpuser");
    }
    if (params.has("bug")) {
      state.bugNumber = params.get("bug");
    }
    return state;
  }

  // -- Value derivation ------------------------------------------------------

  // "1.99.1" -> "1.99" (strip the patch component).
  function shortVersion(version) {
    const parts = (version || "").split(".");
    if (parts.length < 2) {
      return "";
    }
    return parts[0] + "." + parts[1];
  }

  // "1.99" -> "1.98" (decrement the minor component). This is only a
  // heuristic default; the panel keeps the field editable and labels the
  // result as a guess.
  function decrementShortVersion(version) {
    const parts = shortVersion(version).split(".");
    if (parts.length !== 2) {
      return "";
    }
    const minor = parseInt(parts[1], 10);
    if (isNaN(minor) || minor <= 0) {
      return "";
    }
    return parts[0] + "." + (minor - 1);
  }

  function buildValues(state) {
    const values = {};
    if (state.release && RELEASES[state.release]) {
      values.release_number = RELEASES[state.release];
      values.series = RELEASES[state.release];
    }
    for (let i = 0; i < TOKENS.length; i++) {
      const token = TOKENS[i];
      let value;
      if (token.source === "derived") {
        value = token.field === "versionShort" ? shortVersion(state.version) : null;
        if (token.field === "versionOldShort") {
          value = shortVersion(state.versionOld) || decrementShortVersion(state.version);
        }
        if (token.field === "releaseNumber") {
          value = values.release_number || null;
        }
      } else {
        value = state[token.field];
        if (token.source === "constant" && !value) {
          value = token.fallback;
        }
      }
      if (value) {
        values[token.name] = value;
      }
    }
    return values;
  }

  // -- Substitution ----------------------------------------------------------

  // Exact whole-token replacement in a text node, case-sensitive. Sphinx
  // escapes `<` and `>` in text content, so a token such as `<X.Y>` reaches
  // the DOM as `&lt;X.Y&gt;`; both the escaped and the raw form are matched.
  // The closing anchor makes the longest applicable token win (e.g.
  // `&lt;X.Y.Z_old&gt;` is matched whole, never as `&lt;X.Y&gt;` + leftovers).
  // Substituted values are plain text (versions, codenames, usernames) and
  // never contain `<`, `>`, or `&`, so inserting them raw is safe.
  const TOKEN_PATTERN = new RegExp(
    "(?:&lt;|<)(" +
      TOKENS.map(function (token) {
        return token.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }).join("|") +
      ")(?:&gt;|>)",
    "g"
  );

  function substituteText(text, values) {
    return text.replace(TOKEN_PATTERN, function (match, tokenName) {
      return Object.prototype.hasOwnProperty.call(values, tokenName) ? values[tokenName] : match;
    });
  }

  function isSkipElement(element) {
    return element.hasAttribute("data-subst-skip") || element.classList.contains("rustc-subst-skip");
  }

  function hasSkipAncestor(node, root) {
    for (let current = node; current && current !== root; current = current.parentNode) {
      if (current.nodeType === Node.ELEMENT_NODE && isSkipElement(current)) {
        return true;
      }
    }
    return false;
  }

  // Replace tokens in every text node below `root`. Only text nodes are
  // touched, so attributes, link targets, and hoverxref data stay intact.
  function substitute(root, values) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        const parent = node.parentNode;
        if (!parent) {
          return NodeFilter.FILTER_REJECT;
        }
        const tag = parent.nodeName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA") {
          return NodeFilter.FILTER_REJECT;
        }
        if (hasSkipAncestor(node, root)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const nodes = [];
    while (walker.nextNode()) {
      nodes.push(walker.currentNode);
    }
    let replacements = 0;
    nodes.forEach(function (node) {
      const updated = substituteText(node.nodeValue, values);
      if (updated !== node.nodeValue) {
        node.nodeValue = updated;
        replacements++;
      }
    });
    return replacements;
  }

  function articleRoot() {
    return document.querySelector("article") || document.querySelector('[role="main"]') || document.body;
  }

  // -- Panel -----------------------------------------------------------------

  function buildPanel(state) {
    const panel = document.createElement("details");
    panel.className = "rustc-subst-panel";
    panel.setAttribute("data-subst-skip", ""); // Never substitute inside the panel itself.

    const summary = document.createElement("summary");
    summary.textContent = "Fill in your values";
    panel.appendChild(summary);

    const body = document.createElement("div");
    body.className = "rustc-subst-panel-body";

    function addText(labelText, placeholder, field) {
      const label = document.createElement("label");
      const span = document.createElement("span");
      span.textContent = labelText;
      label.appendChild(span);
      const input = document.createElement("input");
      input.type = "text";
      input.placeholder = placeholder;
      input.value = state[field];
      input.dataset.field = field;
      label.appendChild(input);
      body.appendChild(label);
      return input;
    }

    function addSelect(labelText, field) {
      const label = document.createElement("label");
      const span = document.createElement("span");
      span.textContent = labelText;
      label.appendChild(span);
      const select = document.createElement("select");
      select.dataset.field = field;
      const blank = document.createElement("option");
      blank.value = "";
      blank.textContent = "—";
      select.appendChild(blank);
      Object.keys(RELEASES).forEach(function (codename) {
        const option = document.createElement("option");
        option.value = codename;
        option.textContent = codename + " (" + RELEASES[codename] + ")";
        if (state[field] === codename) {
          option.selected = true;
        }
        select.appendChild(option);
      });
      if (state[field] && !RELEASES[state[field]]) {
        // A saved value that is no longer a known codename: keep it visible
        // rather than silently dropping it.
        const option = document.createElement("option");
        option.value = state[field];
        option.textContent = state[field] + " (unknown)";
        option.selected = true;
        select.appendChild(option);
      }
      label.appendChild(select);
      body.appendChild(label);
      return select;
    }

    const versionInput = addText("New Rust version (X.Y.Z)", "e.g. 1.92.0", "version");
    const versionOldInput = addText("Previous Rust version (X.Y.Z_old)", "guessed from the version above — edit if wrong", "versionOld");
    const releaseSelect = addSelect("Target release (release)", "release");
    const sourceSelect = addSelect("Source release (source_release)", "sourceRelease");
    const lpUserInput = addText("Launchpad username (lpuser)", "e.g. jane-doe", "lpUser");
    const bugInput = addText("Launchpad bug number (lp_bug_number)", "optional, e.g. 2100492", "bugNumber");
    const foundationsInput = addText("Foundations remote name (foundations)", "foundations", "foundations");

    // Keep the "old version" guess in sync while the reader types a new
    // version, unless the reader has edited the guess.
    versionInput.addEventListener("input", function () {
      if (versionOldInput.dataset.touched !== "true") {
        versionOldInput.value = shortVersion(versionInput.value) === shortVersion(state.version)
          ? state.versionOld
          : decrementShortVersion(versionInput.value);
      }
    });
    versionOldInput.addEventListener("input", function () {
      versionOldInput.dataset.touched = "true";
    });

    const buttons = document.createElement("div");
    buttons.className = "rustc-subst-panel-actions";

    const applyButton = document.createElement("button");
    applyButton.type = "button";
    applyButton.textContent = "Apply";
    applyButton.addEventListener("click", function () {
      if (!versionInput.value.trim()) {
        versionInput.focus();
        return;
      }
      const next = emptyState();
      body.querySelectorAll("[data-field]").forEach(function (element) {
        next[element.dataset.field] = element.value.trim();
      });
      if (!next.versionOld) {
        next.versionOld = decrementShortVersion(next.version);
      }
      saveState(next);
      // Reload so the page re-renders from the canonical placeholders and the
      // saved values are re-applied uniformly (values survive navigation).
      location.reload();
    });

    const resetButton = document.createElement("button");
    resetButton.type = "button";
    resetButton.textContent = "Reset";
    resetButton.addEventListener("click", function () {
      clearState();
      location.reload();
    });

    buttons.appendChild(applyButton);
    buttons.appendChild(resetButton);
    body.appendChild(buttons);

    const note = document.createElement("p");
    note.className = "rustc-subst-panel-note";
    note.textContent =
      "Values are stored in your browser only and are substituted into the commands and examples on this page. " +
      "Reset restores the original placeholders.";
    body.appendChild(note);

    panel.appendChild(body);
    return panel;
  }

  function injectPanel(state) {
    const root = articleRoot();
    const panel = buildPanel(state);
    panel.classList.add("rustc-subst-skip"); // Keep the panel out of substitutions.
    if (root.querySelector(".rustc-subst-panel")) {
      return;
    }
    root.insertBefore(panel, root.firstChild);
  }

  // -- Entry point -----------------------------------------------------------

  if (!sectionIsActive()) {
    return;
  }

  function ready(fn) {
    if (document.readyState !== "loading") {
      fn();
    } else {
      document.addEventListener("DOMContentLoaded", fn);
    }
  }

  ready(function () {
    let state = loadState() || emptyState();
    const fromUrl = new URLSearchParams(location.search);
    if (fromUrl.toString()) {
      state = applyUrlParams(state);
      saveState(state);
    }

    if (state.version || state.release) {
      // Re-apply the saved values after navigation so following links between
      // the update, backport, and patch guides keeps the reader's values.
      substitute(articleRoot(), buildValues(state));
    }

    injectPanel(state);
  });
})();
