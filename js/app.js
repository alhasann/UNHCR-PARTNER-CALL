(function () {
  "use strict";

  var STORAGE_KEY = "unhcr-partner-call-lang";
  var cfg = window.UNHCR_I18N;
  if (!cfg) return;

  function getStoredLang() {
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored && cfg.langs[stored]) return stored;
    } catch (e) { /* private mode */ }
    return cfg.defaultLang || "ar";
  }

  function persistLang(lang) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) { /* ignore */ }
  }

  function t(lang, key) {
    var pack = cfg.strings[lang] || cfg.strings[cfg.defaultLang] || {};
    if (pack[key] != null) return pack[key];
    var fallback = cfg.strings[cfg.defaultLang] || {};
    return fallback[key] != null ? fallback[key] : key;
  }

  function applyLanguage(lang) {
    if (!cfg.langs[lang]) lang = cfg.defaultLang;
    var meta = cfg.langs[lang];
    var root = document.documentElement;

    root.setAttribute("lang", meta.htmlLang);
    root.setAttribute("dir", meta.dir);
    document.title = t(lang, "meta.title");

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (!key) return;
      el.textContent = t(lang, key);
    });

    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-html");
      if (!key) return;
      el.innerHTML = t(lang, key);
    });

    document.querySelectorAll("[data-i18n-tip]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-tip");
      if (!key) return;
      el.setAttribute("data-tip", t(lang, key));
    });

    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-aria");
      if (!key) return;
      el.setAttribute("aria-label", t(lang, key));
    });

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      var btnLang = btn.getAttribute("data-lang");
      var active = btnLang === lang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    var switcher = document.querySelector("[data-lang-switch]");
    if (switcher) {
      switcher.setAttribute("aria-label", t(lang, "lang.aria"));
    }

    var toggle = document.getElementById("nav-toggle");
    if (toggle) {
      toggle.setAttribute("aria-label", t(lang, "nav.sections"));
    }

    persistLang(lang);
    document.dispatchEvent(new CustomEvent("unhcr:langchange", { detail: { lang: lang } }));
  }

  function closeNav() {
    var nav = document.getElementById("site-nav");
    var toggle = document.getElementById("nav-toggle");
    if (!nav) return;
    nav.classList.remove("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }

  function initNav() {
    var nav = document.getElementById("site-nav");
    var toggle = document.getElementById("nav-toggle");
    var links = Array.prototype.slice.call(document.querySelectorAll(".nav-link"));
    var sections = links
      .map(function (link) {
        var id = (link.getAttribute("href") || "").replace(/^#/, "");
        return id ? document.getElementById(id) : null;
      })
      .filter(Boolean);

    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        var open = !nav.classList.contains("is-open");
        nav.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    links.forEach(function (link) {
      link.addEventListener("click", function () {
        closeNav();
      });
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeNav();
    });

    document.addEventListener("click", function (e) {
      if (!nav || !nav.classList.contains("is-open")) return;
      if (nav.contains(e.target)) return;
      closeNav();
    });

    if (!("IntersectionObserver" in window) || !sections.length) return;

    var observer = new IntersectionObserver(
      function (entries) {
        var visible = entries
          .filter(function (entry) { return entry.isIntersecting; })
          .sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; });

        if (!visible.length) return;
        var id = visible[0].target.id;
        links.forEach(function (link) {
          var active = link.getAttribute("href") === "#" + id;
          link.classList.toggle("active", active);
        });
      },
      {
        rootMargin: "-30% 0px -55% 0px",
        threshold: [0.1, 0.25, 0.5]
      }
    );

    sections.forEach(function (section) { observer.observe(section); });
  }

  function initVideo() {
    var video = document.getElementById("briefing-video");
    var playBtn = document.getElementById("video-play-btn");
    var frame = document.getElementById("video-frame");
    var pip = document.getElementById("video-pip");
    var pipMount = document.getElementById("video-pip-mount");
    var pipClose = document.getElementById("video-pip-close");
    if (!video || !frame || !pip || !pipMount) return;

    var pipActive = false;
    var stageVisible = true;
    var userDismissed = false;
    var ring = frame.querySelector(".video-frame-ring");

    function playFromStart() {
      try {
        video.currentTime = 0;
      } catch (e) { /* ignore */ }
      var p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(function () { /* autoplay blocked — user can use native controls */ });
      }
    }

    function shouldPip() {
      if (userDismissed) return false;
      if (stageVisible) return false;
      if (video.ended) return false;
      // PiP only after the user has started watching
      return !video.paused || video.currentTime > 0.2;
    }

    function enterPip() {
      if (pipActive) return;
      pipActive = true;
      pip.hidden = false;
      pipMount.appendChild(video);
      frame.classList.add("is-empty");
      frame.setAttribute("data-pip-hint", t(getStoredLang(), "video.pipLabel"));
      if (ring) ring.style.display = "none";
      document.body.classList.add("is-video-pip");
    }

    function exitPip() {
      if (!pipActive) return;
      pipActive = false;
      pip.hidden = true;
      if (ring) {
        frame.insertBefore(video, ring);
        ring.style.display = "";
      } else {
        frame.appendChild(video);
      }
      frame.classList.remove("is-empty");
      frame.removeAttribute("data-pip-hint");
      document.body.classList.remove("is-video-pip");
    }

    function syncPip() {
      if (shouldPip()) enterPip();
      else exitPip();
    }

    if (playBtn) {
      playBtn.addEventListener("click", function () {
        userDismissed = false;
        playFromStart();
        video.focus();
      });
    }

    if (pipClose) {
      pipClose.addEventListener("click", function () {
        userDismissed = true;
        exitPip();
        try {
          video.pause();
        } catch (e) { /* ignore */ }
      });
    }

    video.addEventListener("play", function () {
      userDismissed = false;
      if (playBtn) playBtn.setAttribute("aria-pressed", "true");
      syncPip();
    });
    video.addEventListener("pause", function () {
      if (playBtn) playBtn.setAttribute("aria-pressed", "false");
      // keep floating while paused mid-watch if stage is off-screen
      syncPip();
    });
    video.addEventListener("ended", function () {
      exitPip();
    });

    document.addEventListener("unhcr:langchange", function () {
      if (pipActive) {
        frame.setAttribute("data-pip-hint", t(getStoredLang(), "video.pipLabel"));
      }
      if (pipClose) {
        pipClose.setAttribute("aria-label", t(getStoredLang(), "video.pipClose"));
      }
    });

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          var entry = entries[0];
          if (!entry) return;
          stageVisible = entry.isIntersecting && entry.intersectionRatio > 0.18;
          if (stageVisible) userDismissed = false;
          syncPip();
        },
        {
          root: null,
          threshold: [0, 0.18, 0.35, 0.6],
          rootMargin: "-64px 0px 0px 0px"
        }
      );
      observer.observe(frame);
    }
  }

  function initProjectLinks() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a.id[href*='portal.ihh.org.tr/crea/project/project/detail/']");
      if (!a) return;
      e.preventDefault();
      window.open(a.href, "_blank", "noopener,noreferrer");
    });
  }

  function init() {
    var switcher = document.querySelector("[data-lang-switch]");
    if (switcher) {
      switcher.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-lang]");
        if (!btn || !switcher.contains(btn)) return;
        applyLanguage(btn.getAttribute("data-lang"));
      });
    }

    applyLanguage(getStoredLang());
    initNav();
    initVideo();
    initProjectLinks();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.UNHCRLang = {
    set: applyLanguage,
    get: getStoredLang,
    t: function (key) { return t(getStoredLang(), key); }
  };
})();
