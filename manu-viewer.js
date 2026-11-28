/* <manu-viewer>: shareable manu.is iframe wrapper for TEI Publisher. */
(function () {
    "use strict";

    var TAG = "manu-viewer";
    if (window.customElements && customElements.get(TAG)) {
        return;
    }

    var DEFAULT_BASE_URL = "https://manu.is/view";
    var DEFAULT_SANDBOX = "allow-scripts allow-same-origin allow-popups allow-forms";
    var DEFAULT_EVENT = "manu-annotation";
    var DEFAULT_NAVIGATION_EVENT = "pb-navigate";
    var DEFAULT_CHANNEL = "transcription";
    var DEFAULT_KEYS = ["annotationId", "annotationID", "annotation", "id", "ref", "targetId"];
    var FORWARD_ACTIONS = ["forward", "next", "next-page", "page-next", "go-forward", "go-next", "manu-next-page", "viewer-next-page"];
    var BACKWARD_ACTIONS = ["backward", "back", "previous", "prev", "previous-page", "prev-page", "page-previous", "page-prev", "go-backward", "go-back", "go-previous", "go-prev", "manu-previous-page", "manu-prev-page", "viewer-previous-page", "viewer-prev-page"];
    var MANU_BOOLEAN_PARAMS = [
        { name: "hideOpenInManu", attributes: ["hide-open-in-manu", "hideopeninmanu", "hideOpenInManu"] },
        { name: "hideLicense", attributes: ["hide-license", "hidelicense", "hideLicense"] },
        { name: "hideUserLogin", attributes: ["hide-user-login", "hideuserlogin", "hideUserLogin"] },
        { name: "hideManuTitle", attributes: ["hide-manu-title", "hidemanutitle", "hideManuTitle"] },
        { name: "hideIndex", attributes: ["hide-index", "hideindex", "hideIndex"] },
        { name: "hideLayers", attributes: ["hide-layers", "hidelayers", "hideLayers"] },
        { name: "hidePagination", attributes: ["hide-pagination", "hidepagination", "hidePagination"] }
    ];

    var STYLE = [
        ":host {",
        "  display: block;",
        "  width: 100%;",
        "  --manu-viewer-height: 600px;",
        "  --manu-viewer-border: none;",
        "  --manu-viewer-background: #fff;",
        "}",
        ":host([hidden]) { display: none; }",
        ":host([unresolved]) { display: none; }",
        ".frame {",
        "  position: relative;",
        "  width: 100%;",
        "  height: var(--manu-viewer-height);",
        "  background: var(--manu-viewer-background);",
        "  overflow: hidden;",
        "}",
        "iframe {",
        "  display: block;",
        "  width: 100%;",
        "  height: 100%;",
        "  border: var(--manu-viewer-border);",
        "}",
        ".pagination {",
        "  position: absolute;",
        "  left: 50%;",
        "  bottom: var(--manu-viewer-pagination-bottom, 14px);",
        "  z-index: 2;",
        "  display: inline-flex;",
        "  transform: translateX(-50%);",
        "  overflow: hidden;",
        "  background: var(--manu-viewer-pagination-background, rgba(255, 255, 255, 0.96));",
        "  border: var(--manu-viewer-pagination-border, 1px solid rgba(20, 20, 20, 0.16));",
        "  border-radius: var(--manu-viewer-pagination-radius, 4px);",
        "  box-shadow: var(--manu-viewer-pagination-shadow, 0 2px 8px rgba(0, 0, 0, 0.16));",
        "  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;",
        "}",
        ".pagination[hidden] { display: none; }",
        ".pagination button {",
        "  width: var(--manu-viewer-pagination-button-size, 38px);",
        "  height: var(--manu-viewer-pagination-button-size, 38px);",
        "  margin: 0;",
        "  padding: 0;",
        "  border: 0;",
        "  background: transparent;",
        "  color: var(--manu-viewer-pagination-color, #222);",
        "  font-size: 24px;",
        "  font-weight: 300;",
        "  line-height: 1;",
        "  cursor: pointer;",
        "}",
        ".pagination button + button {",
        "  border-left: var(--manu-viewer-pagination-divider, 1px solid rgba(20, 20, 20, 0.14));",
        "}",
        ".pagination button:hover {",
        "  background: var(--manu-viewer-pagination-hover-background, rgba(0, 0, 0, 0.06));",
        "}",
        ".pagination button:active {",
        "  background: var(--manu-viewer-pagination-active-background, rgba(0, 0, 0, 0.1));",
        "}",
        ".pagination button:focus-visible {",
        "  outline: 2px solid var(--manu-viewer-pagination-focus-color, #1a73e8);",
        "  outline-offset: -2px;",
        "}"
    ].join("\n");

    function cssLength(value, fallback) {
        if (!value) return fallback;
        var trimmed = String(value).trim();
        if (/^\d+(?:\.\d+)?$/.test(trimmed)) return trimmed + "px";
        return trimmed;
    }

    function cleanAnnotationId(value) {
        if (value === null || value === undefined) return "";
        return String(value).trim().replace(/^#/, "");
    }

    function splitKeys(value) {
        if (!value) return DEFAULT_KEYS;
        return String(value).split(/[\s,]+/).filter(Boolean);
    }

    function enabledAttribute(element, name, fallback) {
        var value = element.getAttribute(name);
        if (value === null || value === undefined) return fallback;
        if (value === "") return true;
        value = String(value).trim().toLowerCase();
        return !(value === "false" || value === "0" || value === "no" || value === "off");
    }

    function normalizeAction(value) {
        return String(value || "")
            .replace(/([a-z])([A-Z])/g, "$1-$2")
            .toLowerCase()
            .replace(/[\s_:.]+/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");
    }

    function directionFromValue(value) {
        var action = normalizeAction(value);
        if (FORWARD_ACTIONS.indexOf(action) !== -1) return "forward";
        if (BACKWARD_ACTIONS.indexOf(action) !== -1) return "backward";
        return "";
    }

    function parseMessageData(data) {
        if (typeof data !== "string") return data;
        var trimmed = data.trim();
        if (!trimmed) return data;
        try {
            return JSON.parse(trimmed);
        } catch (e) {
            return data;
        }
    }

    function directionFromMessage(payload, depth) {
        if (depth > 4) return "";
        payload = parseMessageData(payload);
        if (typeof payload === "string" || typeof payload === "number") {
            return directionFromValue(payload);
        }
        if (!payload || typeof payload !== "object") return "";

        var directionKeys = ["direction", "navDirection", "navigationDirection", "pageDirection"];
        for (var i = 0; i < directionKeys.length; i++) {
            var direction = directionFromValue(payload[directionKeys[i]]);
            if (direction) return direction;
        }

        var actionKeys = ["type", "event", "action", "command", "name"];
        for (var j = 0; j < actionKeys.length; j++) {
            var actionDirection = directionFromValue(payload[actionKeys[j]]);
            if (actionDirection) return actionDirection;
        }

        var nestedKeys = ["detail", "data", "payload", "properties"];
        for (var k = 0; k < nestedKeys.length; k++) {
            var nestedDirection = directionFromMessage(payload[nestedKeys[k]], (depth || 0) + 1);
            if (nestedDirection) return nestedDirection;
        }
        return "";
    }

    function manuNavigationPayload(payload) {
        payload = parseMessageData(payload);
        if (!payload || typeof payload !== "object") return null;
        if (payload.type === "manu:navigation") return payload;
        return null;
    }

    function numberOrNull(value) {
        if (value === null || value === undefined || value === "") return null;
        var number = Number(value);
        return isFinite(number) ? number : null;
    }

    function directionFromManuNavigation(current, previous) {
        if (!current || !previous) return "";
        var currentPage = numberOrNull(current.pageNumber);
        var previousPage = numberOrNull(previous.pageNumber);
        if (currentPage === null || previousPage === null || currentPage === previousPage) return "";
        return currentPage > previousPage ? "forward" : "backward";
    }

    function stripTrailingSlash(value) {
        return String(value || "").replace(/\/+$/, "");
    }

    function framePageToken(url) {
        var page = url.searchParams.get("page");
        if (page) return manuPageSlug(page);

        var parts = url.pathname.split("/").filter(Boolean);
        if (parts[0] === "view" && parts[2]) return manuPageSlug(decodeURIComponent(parts[2]));
        return "";
    }

    function frameFolderToken(url) {
        var manifest = url.searchParams.get("manifest");
        if (manifest) return manifest;

        var parts = url.pathname.split("/").filter(Boolean);
        if (parts[0] === "view" && parts[1]) return decodeURIComponent(parts[1]);
        return "";
    }

    function frameUsesManifest(url) {
        return url.searchParams.has("manifest");
    }

    function sameFrameLocation(left, right) {
        if (!left || !right) return false;
        try {
            var leftUrl = new URL(left, window.location.href);
            var rightUrl = new URL(right, window.location.href);
            if (leftUrl.origin !== rightUrl.origin) return false;

            var leftPageToken = framePageToken(leftUrl);
            var rightPageToken = framePageToken(rightUrl);
            if (leftPageToken || rightPageToken) {
                var leftFolderToken = frameFolderToken(leftUrl);
                var rightFolderToken = frameFolderToken(rightUrl);
                if (leftPageToken !== rightPageToken) return false;
                if (leftFolderToken && rightFolderToken && leftFolderToken !== rightFolderToken &&
                        !frameUsesManifest(leftUrl) && !frameUsesManifest(rightUrl)) {
                    return false;
                }
                return true;
            }

            if (stripTrailingSlash(leftUrl.pathname) !== stripTrailingSlash(rightUrl.pathname)) return false;

            var leftManifest = leftUrl.searchParams.get("manifest");
            var rightManifest = rightUrl.searchParams.get("manifest");
            var leftPage = leftUrl.searchParams.get("page");
            var rightPage = rightUrl.searchParams.get("page");
            if (leftManifest || rightManifest || leftPage || rightPage) {
                return leftManifest === rightManifest && leftPage === rightPage;
            }
            return true;
        } catch (e) {
            return String(left).replace(/#.*$/, "") === String(right).replace(/#.*$/, "");
        }
    }

    function encodePath(path) {
        return String(path).split("/").filter(Boolean).map(encodeURIComponent).join("/");
    }

    /**
     * Only http(s) pages may be framed. A javascript: URL in an iframe runs in the embedding page's origin,
     * so a TEI <ref target>, a marker attribute or a payload could otherwise run script on the site.
     * Relative URLs are resolved against the page first, so they still work.
     */
    function safeFrameSrc(src) {
        if (!src) return "";
        try {
            var protocol = new URL(src, window.location.href).protocol;
            if (protocol === "http:" || protocol === "https:") return src;
        } catch (e) {
            // not a URL at all
        }
        if (window.console && console.warn) console.warn("manu-viewer: refused to load " + String(src).slice(0, 80));
        return "";
    }

    function joinUrl(base, path) {
        if (!path) return base;
        return String(base || "").replace(/\/+$/, "") + "/" + encodePath(path);
    }

    function isManuViewUrl(url) {
        return /(^|\.)manu\.is$/i.test(url.hostname) && url.pathname.indexOf("/view/") === 0;
    }

    function withManuPage(src, page) {
        var slug = manuPageSlug(page);
        if (!src || !slug) return src || "";
        try {
            var url = new URL(src, window.location.href);
            if (url.searchParams.has("manifest")) {
                url.searchParams.set("page", slug);
                return url.toString();
            }
            if (isManuViewUrl(url)) {
                var parts = url.pathname.split("/").filter(Boolean);
                if (parts[0] === "view" && parts[1]) {
                    url.pathname = "/" + ["view", parts[1], slug].map(encodeURIComponent).join("/");
                    return url.toString();
                }
            }
        } catch (e) {
            return String(src).replace(/\/+$/, "") + "/" + encodeURIComponent(slug);
        }
        return src;
    }

    function booleanAttributeValue(element, names) {
        for (var i = 0; i < names.length; i++) {
            if (!element.hasAttribute(names[i])) continue;
            var value = element.getAttribute(names[i]);
            if (value === "" || value === null) return "true";
            value = String(value).trim().toLowerCase();
            if (value === "true" || value === "1") return "true";
            if (value === "false" || value === "0") return "false";
        }
        return null;
    }

    function observedBooleanAttributes() {
        var attributes = [];
        MANU_BOOLEAN_PARAMS.forEach(function (param) {
            param.attributes.forEach(function (attribute) {
                if (attributes.indexOf(attribute) === -1) attributes.push(attribute);
            });
        });
        return attributes;
    }

    function manuPageSlug(value) {
        return normalizeLabel(value)
            .toLowerCase()
            .replace(/\s*-\s*/g, "-")
            .replace(/\s+/g, "-")
            .replace(/_+/g, "-")
            .replace(/[^a-z0-9-]+/g, "")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");
    }

    function absoluteUrl(value) {
        if (!value) return "";
        try {
            return new URL(value, window.location.href).toString();
        } catch (e) {
            return String(value);
        }
    }

    function withHash(src, annotationId) {
        if (!src || !annotationId) return src || "";
        try {
            var url = new URL(src, window.location.href);
            url.hash = annotationId;
            return url.toString();
        } catch (e) {
            return String(src).replace(/#.*$/, "") + "#" + encodeURIComponent(annotationId);
        }
    }

    function valueFromObject(obj, keys) {
        if (!obj || typeof obj !== "object") return null;
        for (var i = 0; i < keys.length; i++) {
            if (Object.prototype.hasOwnProperty.call(obj, keys[i])) {
                return obj[keys[i]];
            }
        }
        return null;
    }

    function valueFromElement(el, keys) {
        if (!el || el.nodeType !== Node.ELEMENT_NODE) return null;
        for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            if (el.dataset && Object.prototype.hasOwnProperty.call(el.dataset, key)) {
                return el.dataset[key];
            }
            if (el.hasAttribute(key)) return el.getAttribute(key);
            var dataName = "data-" + key.replace(/[A-Z]/g, function (letter) {
                return "-" + letter.toLowerCase();
            });
            if (el.hasAttribute(dataName)) return el.getAttribute(dataName);
        }
        if (el.id) return el.id;
        return null;
    }

    function detailPayload(ev) {
        if (!ev) return {};
        return ev.detail || ev;
    }

    function encodeDocumentPath(path) {
        return String(path || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
    }

    function normalizeLabel(value) {
        return String(value || "")
            .replace(/[\u2010-\u2015]/g, "-")
            .replace(/\s+/g, " ")
            .trim();
    }

    function xmlId(element) {
        return element && (
            element.getAttribute("xml:id") ||
            element.getAttributeNS("http://www.w3.org/XML/1998/namespace", "id")
        );
    }

    class ManuViewer extends HTMLElement {
        static get observedAttributes() {
            return [
                "source", "source-view", "selector", "document", "document-path", "api-base",
                "src", "base-url", "manifest", "path", "manuscript", "page", "folio",
                "canvas-label", "canvasLabel", "manu-id", "manuid", "manifest-id", "manifestid", "route-id", "routeid",
                "annotation-id", "annotationid", "annotation-key", "height", "title", "sandbox",
                "referrerpolicy", "referrer-policy", "loading", "allow", "event", "channel",
                "emit-navigation", "navigation-event", "navigation-channel",
                "listen-manu-events", "listen-manu-navigation", "listen-navigation",
                "controls", "navigation-controls", "pagination-controls", "show-pagination"
            ].concat(observedBooleanAttributes());
        }

        constructor() {
            super();
            this.attachShadow({ mode: "open" });
            this._iframe = null;
            this._pagination = null;
            this._currentSrc = "";
            this._domHandler = null;
            this._domEventName = null;
            this._pbSubscriptions = {};
            this._activePbKey = null;
            this._retry = null;
            this._sourceObserver = null;
            this._sourceEl = null;
            this._sourceRetry = null;
            this._sourceRetryCount = 0;
            this._fallbackPending = false;
            this._fallbackKey = "";
            this._messageHandler = null;
            this._lastManuNavigation = null;
            this._frameReportedSrc = "";
            this._suspendFrameSync = false;
        }

        get sourceSelector() { return this.getAttribute("source") || this.getAttribute("source-view"); }
        get markerSelector() { return this.getAttribute("selector") || "[data-manu-viewer]"; }
        get eventName() { return this.getAttribute("event") || DEFAULT_EVENT; }
        get channel() { return this.getAttribute("channel") || DEFAULT_CHANNEL; }
        get emitNavigation() { return enabledAttribute(this, "emit-navigation", true); }
        get navigationEventName() { return this.getAttribute("navigation-event") || DEFAULT_NAVIGATION_EVENT; }
        get navigationChannel() { return this.getAttribute("navigation-channel") || this.channel; }
        get listenManuEvents() {
            return enabledAttribute(this, "listen-manu-events",
                enabledAttribute(this, "listen-manu-navigation",
                    enabledAttribute(this, "listen-navigation", true)));
        }
        get showNavigationControls() {
            return enabledAttribute(this, "controls",
                enabledAttribute(this, "navigation-controls",
                    enabledAttribute(this, "pagination-controls",
                        enabledAttribute(this, "show-pagination", false))));
        }
        get annotationId() {
            return cleanAnnotationId(this.getAttribute("annotation-id") || this.getAttribute("annotationid"));
        }
        get annotationKeys() { return splitKeys(this.getAttribute("annotation-key")); }

        connectedCallback() {
            this._render();
            this._wireEvents();
            this._syncFrameMessages();
            this._wireSourceView();
        }

        disconnectedCallback() {
            this._activePbKey = null;
            if (this._domHandler && this._domEventName) {
                document.removeEventListener(this._domEventName, this._domHandler);
            }
            if (this._retry) {
                window.clearTimeout(this._retry);
                this._retry = null;
            }
            if (this._sourceRetry) {
                window.clearTimeout(this._sourceRetry);
                this._sourceRetry = null;
            }
            if (this._messageHandler) {
                window.removeEventListener("message", this._messageHandler);
                this._messageHandler = null;
            }
            this._disconnectSourceObserver();
        }

        attributeChangedCallback(name, oldValue, newValue) {
            if (oldValue === newValue || !this.shadowRoot) return;
            if (name === "event" || name === "channel") {
                this._wireEvents();
            }
            if (name === "source" || name === "source-view" || name === "selector" ||
                    name === "document" || name === "document-path" || name === "api-base") {
                this._wireSourceView();
            }
            if (name === "controls" || name === "navigation-controls" ||
                    name === "pagination-controls" || name === "show-pagination") {
                this._syncControls();
            }
            if (name === "listen-manu-events" || name === "listen-manu-navigation" ||
                    name === "listen-navigation") {
                this._syncFrameMessages();
            }
            if (this._suspendFrameSync) return;
            this._syncFrame();
        }

        setAnnotation(annotationId) {
            var next = cleanAnnotationId(annotationId);
            if (next) {
                this.setAttribute("annotation-id", next);
            } else {
                this.removeAttribute("annotation-id");
            }
            this.dispatchEvent(new CustomEvent("manu-annotation-change", {
                bubbles: true,
                composed: true,
                detail: { annotationId: next, src: this._currentSrc }
            }));
        }

        setView(options) {
            if (!options) return;
            this._applyViewPayload(options);
            if (Object.prototype.hasOwnProperty.call(options, "annotationId")) {
                this.setAnnotation(options.annotationId);
            }
        }

        navigate(direction) {
            this._emitTeiPublisherNavigation(directionFromValue(direction));
        }

        _render() {
            if (this._iframe) {
                this._syncFrame();
                this._syncControls();
                return;
            }
            this.shadowRoot.innerHTML = [
                "<style>", STYLE, "</style>",
                '<div class="frame">',
                '  <iframe part="iframe"></iframe>',
                '  <nav class="pagination" part="pagination" hidden aria-label="Manuscript pagination">',
                '    <button type="button" part="pagination-button previous" data-direction="backward" aria-label="Previous page" title="Previous page">&lsaquo;</button>',
                '    <button type="button" part="pagination-button next" data-direction="forward" aria-label="Next page" title="Next page">&rsaquo;</button>',
                '  </nav>',
                "</div>"
            ].join("\n");
            this._iframe = this.shadowRoot.querySelector("iframe");
            this._pagination = this.shadowRoot.querySelector(".pagination");
            this._iframe.addEventListener("load", this._handleLoad.bind(this));
            this._pagination.addEventListener("click", this._handlePaginationClick.bind(this));
            this._syncFrame();
            this._syncControls();
        }

        _syncControls() {
            if (this._pagination) this._pagination.hidden = !this.showNavigationControls;
        }

        _handlePaginationClick(ev) {
            var target = ev.target;
            if (!target || !target.closest) return;
            var button = target.closest("button[data-direction]");
            if (!button) return;
            ev.preventDefault();
            this.navigate(button.getAttribute("data-direction"));
        }

        _resolveBaseSrc() {
            var baseUrl = this.getAttribute("base-url") || DEFAULT_BASE_URL;
            var manifest = this.getAttribute("manifest");
            var path = this.getAttribute("path");
            var manuscript = this.getAttribute("manuscript") || this.getAttribute("manu-id") ||
                this.getAttribute("manuid") || this.getAttribute("manifest-id") ||
                this.getAttribute("manifestid") || this.getAttribute("route-id") || this.getAttribute("routeid");
            var page = this.getAttribute("page") || this.getAttribute("canvas-label") || this.getAttribute("canvasLabel");
            var folio = this.getAttribute("folio");
            var directSrc = this.getAttribute("src");
            var src = "";

            if (manuscript || folio) {
                src = joinUrl(baseUrl, [manuscript, folio || manuPageSlug(page)].filter(Boolean).join("/"));
            } else if (directSrc) {
                src = withManuPage(directSrc, page);
            } else if (manifest) {
                var url = new URL(baseUrl, window.location.href);
                url.searchParams.set("manifest", absoluteUrl(manifest));
                if (page) url.searchParams.set("page", manuPageSlug(page));
                src = url.toString();
            } else if (path) {
                src = joinUrl(baseUrl, path);
            }
            return this._appendManuQueryParams(src);
        }

        _appendManuQueryParams(src) {
            if (!src) return "";
            try {
                var url = new URL(src, window.location.href);
                MANU_BOOLEAN_PARAMS.forEach(function (param) {
                    var value = booleanAttributeValue(this, param.attributes);
                    if (value !== null) url.searchParams.set(param.name, value);
                }, this);
                return url.toString();
            } catch (e) {
                var params = [];
                MANU_BOOLEAN_PARAMS.forEach(function (param) {
                    var value = booleanAttributeValue(this, param.attributes);
                    if (value !== null) params.push(encodeURIComponent(param.name) + "=" + encodeURIComponent(value));
                }, this);
                if (!params.length) return String(src);
                return String(src) + (String(src).indexOf("?") === -1 ? "?" : "&") + params.join("&");
            }
        }

        _resolveSrc() {
            return withHash(this._resolveBaseSrc(), this.annotationId);
        }

        _syncFrame() {
            if (!this._iframe) return;
            var src = safeFrameSrc(this._resolveSrc());
            var height = cssLength(this.getAttribute("height"), "600px");
            this.style.setProperty("--manu-viewer-height", height);

            this._iframe.setAttribute("title", this.getAttribute("title") || "Manu manuscript view");
            this._iframe.setAttribute("loading", this.getAttribute("loading") || "lazy");
            this._iframe.setAttribute(
                "referrerpolicy",
                this.getAttribute("referrerpolicy") || this.getAttribute("referrer-policy") || "strict-origin-when-cross-origin"
            );
            this._iframe.setAttribute("allow", this.getAttribute("allow") || "fullscreen");

            var sandbox = this.getAttribute("sandbox");
            if (sandbox === "none") {
                this._iframe.removeAttribute("sandbox");
            } else {
                this._iframe.setAttribute("sandbox", sandbox || DEFAULT_SANDBOX);
            }

            if (src !== this._currentSrc) {
                this._currentSrc = src;
                if (src && this._frameReportedSrc && sameFrameLocation(src, this._frameReportedSrc)) {
                    this._frameReportedSrc = src;
                } else if (src) {
                    this._frameReportedSrc = "";
                    this._iframe.setAttribute("src", src);
                }
                else this._iframe.removeAttribute("src");
                this.dispatchEvent(new CustomEvent("manu-viewer-src-change", {
                    bubbles: true,
                    composed: true,
                    detail: { src: src, annotationId: this.annotationId }
                }));
            }
            if (src) this.removeAttribute("unresolved");
            else this.setAttribute("unresolved", "");
        }

        _wireSourceView() {
            var selector = this.sourceSelector;
            this._disconnectSourceObserver();
            if (!selector) return;

            var sourceEl = this._findSourceElement(selector);
            if (!sourceEl) {
                this._scheduleSourceRetry();
                return;
            }

            this._sourceEl = sourceEl;
            this._readSourceView();
            if (typeof MutationObserver !== "undefined") {
                this._sourceObserver = new MutationObserver(this._readSourceView.bind(this));
                this._sourceObserver.observe(sourceEl, { childList: true, subtree: true, attributes: true });
                if (sourceEl.shadowRoot) {
                    this._sourceObserver.observe(sourceEl.shadowRoot, { childList: true, subtree: true, attributes: true });
                }
            }
        }

        _findSourceElement(selector) {
            if (!selector) return null;
            if (/^[A-Za-z][\w:-]*$/.test(selector)) {
                return document.getElementById(selector);
            }
            try {
                return document.querySelector(selector);
            } catch (e) {
                return null;
            }
        }

        _scheduleSourceRetry() {
            var self = this;
            if (this._sourceRetry) return;
            if (this._sourceRetryCount > 20) return;
            this._sourceRetryCount += 1;
            this._sourceRetry = window.setTimeout(function () {
                self._sourceRetry = null;
                if (self.isConnected) self._wireSourceView();
            }, 250);
        }

        _disconnectSourceObserver() {
            if (this._sourceObserver) {
                this._sourceObserver.disconnect();
                this._sourceObserver = null;
            }
            this._sourceEl = null;
        }

        _sourceRoots() {
            if (!this._sourceEl) return [];
            var roots = [this._sourceEl];
            if (this._sourceEl.shadowRoot) roots.push(this._sourceEl.shadowRoot);
            return roots;
        }

        _readSourceView() {
            var marker = null;
            this._sourceRoots().some(function (root) {
                marker = root.querySelector && root.querySelector(this.markerSelector);
                return Boolean(marker);
            }, this);
            if (!marker) {
                this._scheduleSourceRetry();
                this._readDocumentSourceFallback();
                return;
            }
            this._sourceRetryCount = 0;

            var payload = {};
            ["src", "manifest", "path", "manuscript", "page", "folio"].forEach(function (name) {
                var value = marker.getAttribute("data-" + name) || marker.getAttribute(name);
                if (value) payload[name] = value;
            });
            payload.src = payload.src || marker.getAttribute("data-url") || marker.getAttribute("url") ||
                marker.getAttribute("data-href") || marker.getAttribute("href") ||
                marker.getAttribute("data-manu-url") || marker.getAttribute("manu-url") ||
                marker.getAttribute("data-viewer-url") || marker.getAttribute("viewer-url");
            payload.canvasLabel = marker.getAttribute("data-canvas-label") || marker.getAttribute("canvas-label");
            payload.annotationId = marker.getAttribute("data-annotation-id") || marker.getAttribute("annotation-id");
            this._applyViewPayload(payload);
            if (payload.annotationId) this.setAnnotation(payload.annotationId);
            if (!(payload.src || payload.manifest) || !(payload.page || payload.canvasLabel)) {
                this._readDocumentSourceFallback(payload);
            }
        }

        _documentPath() {
            var explicitPath = this.getAttribute("document-path");
            if (explicitPath) return explicitPath;

            var sourceId = this.getAttribute("document") || (this._sourceEl && this._sourceEl.getAttribute("src"));
            var docEl = sourceId ? document.getElementById(sourceId) : document.querySelector("pb-document");
            if (docEl) {
                return docEl.getAttribute("path") || docEl.path || docEl.getAttribute("source");
            }

            var lastPathPart = window.location.pathname.split("/").filter(Boolean).pop();
            return lastPathPart ? decodeURIComponent(lastPathPart) : "";
        }

        _documentApiUrl(path) {
            var base = this.getAttribute("api-base") || "api/document/";
            return String(base).replace(/\/+$/, "") + "/" + encodeDocumentPath(path);
        }

        _renderedPageHint() {
            var candidates = [];
            this._sourceRoots().forEach(function (root) {
                if (!root.querySelectorAll) return;
                root.querySelectorAll('[class*="tei-pb"], pb-facs-link, [data-facs], [facs]').forEach(function (el) {
                    if (!el.hasAttribute("data-manu-viewer")) candidates.push(el);
                });
            });
            var first = candidates[0];
            if (!first) return null;

            var label = first.getAttribute("label") || first.getAttribute("n") || first.textContent;
            var direction = this._sourceEl && this._sourceEl.lastDirection;
            var preferPrevious = direction === "backward";
            return {
                label: normalizeLabel(label),
                preferPrevious: preferPrevious,
                direction: direction || "",
                nodeId: (this._sourceEl && this._sourceEl.__nodeId) || ""
            };
        }

        async _readDocumentSourceFallback(seed) {
            var path = this._documentPath();
            if (!path || this._fallbackPending) return;

            var hint = this._renderedPageHint();
            if (!hint && this.getAttribute("page") && (!this._sourceEl || this._sourceEl.lastDirection !== "backward")) {
                return;
            }
            var fallbackKey = path + "::" + (hint ? [hint.nodeId, hint.label, hint.preferPrevious, hint.direction].join(":") : "");
            if (fallbackKey === this._fallbackKey) return;

            this._fallbackPending = true;
            try {
                var response = await fetch(this._documentApiUrl(path), {
                    headers: { "Accept": "application/xml,text/xml,*/*" }
                });
                if (!response.ok) return;

                var text = await response.text();
                var xml = new DOMParser().parseFromString(text, "application/xml");
                if (xml.querySelector("parsererror")) return;

                var payload = this._extractSourcePayload(xml, hint);
                if (seed) payload = Object.assign({}, payload, seed);
                if (payload.src || payload.manifest || payload.page || payload.canvasLabel) {
                    this._fallbackKey = fallbackKey;
                    this._applyViewPayload(payload);
                }
            } catch (e) {
                console.error("[manu-viewer] Could not resolve TEI source metadata:", e);
            } finally {
                this._fallbackPending = false;
            }
        }

        _extractSourcePayload(xml, hint) {
            var ns = "http://www.tei-c.org/ns/1.0";
            var facsimile = xml.getElementsByTagNameNS(ns, "facsimile")[0];
            var manifest = facsimile && facsimile.getAttribute("source");
            var src = "";

            function refTargetByType(types) {
                var bibl = Array.from(xml.getElementsByTagNameNS(ns, "bibl")).find(function (item) {
                    return types.indexOf(item.getAttribute("type")) !== -1;
                });
                var ref = bibl && bibl.getElementsByTagNameNS(ns, "ref")[0];
                return ref && ref.getAttribute("target");
            }

            src = refTargetByType(["manu-viewer", "manu-view", "manu-url"]);

            if (!manifest) {
                manifest = refTargetByType(["iiif-manifest"]);
            }

            var surfaces = new Map();
            Array.from(xml.getElementsByTagNameNS(ns, "surface")).forEach(function (surface) {
                var id = xmlId(surface);
                if (id) surfaces.set(id, surface);
            });

            var pages = Array.from(xml.getElementsByTagNameNS(ns, "pb"));
            var page = null;
            if (hint && hint.label) {
                var index = pages.findIndex(function (pb) {
                    return normalizeLabel(pb.getAttribute("n")) === hint.label;
                });
                if (index !== -1) {
                    page = pages[hint.preferPrevious && index > 0 ? index - 1 : index];
                }
            }
            if (!page) {
                page = pages.find(function (pb) { return pb.getAttribute("facs"); }) || pages[0];
            }

            var surface = null;
            var facs = page && page.getAttribute("facs");
            if (facs && facs.charAt(0) === "#") {
                surface = surfaces.get(facs.substring(1));
            }

            if (!manifest && surface && surface.getAttribute("sameAs")) {
                manifest = surface.getAttribute("sameAs").replace(/\/canvas\/.*$/, "");
            }

            return {
                src: src || "",
                manifest: manifest || "",
                page: (surface && surface.getAttribute("n")) || (page && page.getAttribute("n")) || ""
            };
        }

        _wireEvents() {
            var eventName = this.eventName;
            var channel = this.channel || null;
            var pbKey = eventName + "::" + (channel || "");
            var self = this;

            if (this._domHandler && this._domEventName !== eventName) {
                document.removeEventListener(this._domEventName, this._domHandler);
                this._domHandler = null;
            }
            if (!this._domHandler) {
                this._domHandler = function (ev) { self._handleAnnotationEvent(ev); };
                document.addEventListener(eventName, this._domHandler);
                this._domEventName = eventName;
            }

            this._activePbKey = pbKey;
            if (!window.pbEvents || typeof window.pbEvents.subscribe !== "function") {
                if (!this._retry) {
                    this._retry = window.setTimeout(function () {
                        self._retry = null;
                        if (self.isConnected) self._wireEvents();
                    }, 250);
                }
                return;
            }

            if (this._pbSubscriptions[pbKey]) return;
            this._pbSubscriptions[pbKey] = function (ev) {
                if (self._activePbKey === pbKey && self.isConnected) {
                    self._handleAnnotationEvent(ev);
                }
            };
            window.pbEvents.subscribe(eventName, channel, this._pbSubscriptions[pbKey]);
        }

        _syncFrameMessages() {
            if (!this.listenManuEvents) {
                if (this._messageHandler) {
                    window.removeEventListener("message", this._messageHandler);
                    this._messageHandler = null;
                }
                return;
            }
            if (!this._messageHandler) {
                this._messageHandler = this._handleFrameMessage.bind(this);
                window.addEventListener("message", this._messageHandler);
            }
        }

        _isCurrentFrameMessage(ev) {
            if (!this._iframe || !this._iframe.contentWindow || ev.source !== this._iframe.contentWindow) return false;
            if (!this._currentSrc) return false;
            try {
                var sourceOrigin = new URL(this._currentSrc, window.location.href).origin;
                return sourceOrigin === "null" || ev.origin === sourceOrigin;
            } catch (e) {
                return false;
            }
        }

        _handleFrameMessage(ev) {
            if (!this._isCurrentFrameMessage(ev)) return;
            var payload = parseMessageData(ev.data);
            var manuNavigation = manuNavigationPayload(payload);
            if (manuNavigation) {
                this._handleManuNavigation(manuNavigation);
                return;
            }
            var direction = directionFromMessage(payload);
            if (direction) this._emitTeiPublisherNavigation(direction);
        }

        _handleManuNavigation(message) {
            var previous = this._lastManuNavigation;
            this._lastManuNavigation = message;
            this._frameReportedSrc = message.href || this._frameReportedSrc;
            this.dispatchEvent(new CustomEvent("manu-viewer-navigation", {
                bubbles: true,
                composed: true,
                detail: { message: message }
            }));
            if (sameFrameLocation(this._currentSrc, message.href)) return;

            var direction = directionFromManuNavigation(message, previous);
            if (direction) this._emitTeiPublisherNavigation(direction, message);
        }

        _emitTeiPublisherNavigation(direction, manuNavigation) {
            if (!this.emitNavigation || !direction) return;
            var detail = { direction: direction, unit: "page", source: this };
            if (manuNavigation) detail.manu = manuNavigation;
            this.dispatchEvent(new CustomEvent("manu-viewer-navigate", {
                bubbles: true,
                composed: true,
                detail: detail
            }));
            if (window.pbEvents && typeof window.pbEvents.emit === "function") {
                window.pbEvents.emit(this.navigationEventName, this.navigationChannel || null, detail);
                return;
            }
            detail.key = this.navigationChannel || "__default__";
            document.dispatchEvent(new CustomEvent(this.navigationEventName, { detail: detail }));
        }

        _handleAnnotationEvent(ev) {
            var payload = detailPayload(ev);
            if (typeof payload === "string" || typeof payload === "number") {
                this.setAnnotation(payload);
                return;
            }
            if (!payload || typeof payload !== "object") return;

            this._applyViewPayload(payload);
            var annotationId = this._extractAnnotationId(payload, ev);
            if (annotationId !== null && annotationId !== undefined) {
                this.setAnnotation(annotationId);
            }
        }

        _applyViewPayload(payload) {
            this._suspendFrameSync = true;
            try {
                var src = payload.src || payload.url || payload.href;
                if (src) this.setAttribute("src", src);
                ["manifest", "path", "manuscript", "page", "folio", "canvas-label"].forEach(function (name) {
                    if (Object.prototype.hasOwnProperty.call(payload, name)) {
                        if (payload[name]) this.setAttribute(name, payload[name]);
                        else this.removeAttribute(name);
                    }
                }, this);
                if (Object.prototype.hasOwnProperty.call(payload, "canvasLabel")) {
                    if (payload.canvasLabel) this.setAttribute("canvas-label", payload.canvasLabel);
                    else this.removeAttribute("canvas-label");
                }
            } finally {
                this._suspendFrameSync = false;
            }
            this._syncFrame();
        }

        _extractAnnotationId(payload, ev) {
            var keys = this.annotationKeys;
            var candidates = [payload, payload.properties, payload.data, payload.detail];
            for (var i = 0; i < candidates.length; i++) {
                var value = valueFromObject(candidates[i], keys);
                if (value !== null && value !== undefined) return value;
            }
            return valueFromElement(payload.target || payload.span || payload.element || (ev && ev.target), keys);
        }

        _handleLoad() {
            this.dispatchEvent(new CustomEvent("manu-viewer-load", {
                bubbles: true,
                composed: true,
                detail: { src: this._currentSrc, annotationId: this.annotationId }
            }));
        }
    }

    customElements.define(TAG, ManuViewer);
}());