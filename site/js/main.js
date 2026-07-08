/* ═══════════════════════════════════════════════════════════════
   CREATIVEFYLMS — interaction engine
   The page behaves like a film: leader countdown, letterbox
   transitions, a scrubbing timeline, and a screening room.
   ═══════════════════════════════════════════════════════════════ */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(hover: none), (pointer: coarse)").matches;
  const hasGsap = typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined";
  const hasLenis = typeof Lenis !== "undefined";

  if (hasGsap) gsap.registerPlugin(ScrollTrigger);
  if (!hasGsap) document.body.classList.add("no-gsap");

  const barTop = $(".bar--top");
  const barBot = $(".bar--bot");

  /* ── archive data (contact sheet + screening slates) ───────── */
  const ARCHIVE = [
    { slug: "pizza-avenue", client: "PIZZA AVENUE", title: "Grand Opening", kind: "FOOD & BEVERAGE", year: "2025", cam: "CAM A" },
    { slug: "kospet",       client: "KOSPET",       title: "Tank Watch",    kind: "PRODUCT",         year: "2024", cam: "CAM B" },
    { slug: "gvr",          client: "GVR",          title: "Realtors 2024", kind: "CORPORATE",       year: "2024", cam: "CAM A" },
    { slug: "free",         client: "FREE",         title: "Brand Film",    kind: "LIFESTYLE",       year: "2024", cam: "CAM A" },
    { slug: "burnaby",      client: "BITE OF BURNABY", title: "Festival 2023", kind: "EVENT",        year: "2023", cam: "CAM B" },
    { slug: "ppf",          client: "PPF BAR",      title: "Studio Reel",   kind: "AUTOMOTIVE",      year: "2024", cam: "CAM A" },
    { slug: "opus",         client: "OPUS",         title: "Spot",          kind: "BRAND",           year: "2024", cam: "CAM B" },
    { slug: "apollo",       client: "APOLLO",       title: "Teaser",        kind: "BRAND",           year: "2024", cam: "CAM A" },
    { slug: "vonns",        client: "VONNS",        title: "Test Shoot",    kind: "LIFESTYLE",       year: "2025", cam: "CAM B" },
    { slug: "no-titles",    client: "NO TITLES",    title: "B-Roll Study",  kind: "B-ROLL",          year: "2025", cam: "CAM A" },
    { slug: "cobs-2",       client: "COBS BREAD",   title: "Cut Two",       kind: "FOOD & BEVERAGE", year: "2024", cam: "CAM B" },
    { slug: "treatment",    client: "TREATMENT",    title: "Nº 001",        kind: "DIRECTOR'S CUT",  year: "2025", cam: "CAM A" },
  ];

  /* ── build the contact sheet ────────────────────────────────── */
  const sheet = $("#contactSheet");
  if (sheet) {
    sheet.innerHTML = ARCHIVE.map((a, i) => `
      <li class="sheet__cell">
        <button class="sheet__btn" type="button" data-open
          data-slug="${a.slug}" data-client="${a.client}" data-title="${a.title}"
          data-kind="${a.kind}" data-year="${a.year}"
          aria-label="Open ${a.client} — ${a.title} in the screening room">
          <video src="media/preview/${a.slug}.mp4" poster="media/poster/${a.slug}.jpg"
            muted playsinline loop preload="none" data-lazy></video>
        </button>
        <span class="sheet__tag" aria-hidden="true">${a.cam} · TK ${String(i + 1).padStart(2, "0")} · ${a.client}</span>
      </li>`).join("");
  }

  /* ── smooth scroll (Lenis) ──────────────────────────────────── */
  let lenis = null;
  if (hasLenis && hasGsap && !reduced) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1.0 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const scrollToY = (y) => {
    if (lenis) lenis.scrollTo(y, { duration: 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
  };

  /* ── video power management ─────────────────────────────────── */
  const tryPlay = (v) => { const p = v.play(); if (p) p.catch(() => {}); };
  const autoVids = $$("video[muted]").filter((v) => !v.closest(".chapters") && !v.hasAttribute("data-lazy") && !v.closest(".caps__bg"));
  const vidIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { if (!reduced) tryPlay(v); v.closest(".film")?.classList.add("is-live"); }
      else { v.pause(); v.closest(".film")?.classList.remove("is-live"); }
    });
  }, { threshold: 0.2 });
  autoVids.forEach((v) => vidIO.observe(v));

  const inView = (v) => { const r = v.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) $$("video").forEach((v) => v.pause());
    else if (!reduced) {
      autoVids.forEach((v) => { if (inView(v)) tryPlay(v); });
      const liveMon = $("#capsBg video.is-live");   // the capabilities monitor resumes too
      if (liveMon && inView(liveMon)) tryPlay(liveMon);
    }
  });

  /* contact-sheet tiles: wake on hover / focus, sleep on leave */
  $$(".sheet__btn").forEach((btn) => {
    const v = $("video", btn);
    const wake = () => { if (!reduced) tryPlay(v); btn.classList.add("is-live"); };
    const sleep = () => { v.pause(); btn.classList.remove("is-live"); };
    btn.addEventListener("mouseenter", wake);
    btn.addEventListener("mouseleave", sleep);
    btn.addEventListener("focus", wake);
    btn.addEventListener("blur", sleep);
  });

  /* ── academy leader / preloader ─────────────────────────────── */
  const leader = $("#leader");
  const leaderNum = $("#leaderNum");
  const heroLines = $$(".hero__line i");
  const seen = sessionStorage.getItem("cf-rolled");
  let opened = false;

  const openFilm = () => {
    if (opened) return;
    opened = true;
    sessionStorage.setItem("cf-rolled", "1");
    document.body.dataset.loading = "false";
    $$(".hero__panel video").forEach((v) => { if (!reduced) tryPlay(v); });

    if (hasGsap && !reduced) {
      const tl = gsap.timeline();
      tl.set([barTop, barBot], { scaleY: 1 })
        .to(leader, { opacity: 0, duration: 0.3, ease: "power1.out" }, 0)
        .set(leader, { display: "none" })
        .to([barTop, barBot], { scaleY: 0, duration: 1.05, ease: "power4.inOut" }, 0.15)
        .to(heroLines, { y: 0, duration: 1.1, ease: "power4.out", stagger: 0.09 }, 0.55)
        .to(".hero__tag", { opacity: 1, duration: 0.9, ease: "power2.out" }, 1.15)
        .to([".hero__meta", ".hero__cue"], { opacity: 1, duration: 0.9, ease: "power2.out" }, 1.3);
    } else {
      leader.style.display = "none";
      gsapFallbackHeroReveal();
      barTop.style.transform = "scaleY(0)";
      barBot.style.transform = "scaleY(0)";
    }
  };

  function gsapFallbackHeroReveal() {
    heroLines.forEach((el) => { el.style.transition = "transform .9s cubic-bezier(.22,1,.36,1)"; el.style.transform = "none"; });
    ["hero__tag", "hero__meta", "hero__cue"].forEach((c) => { const el = $("." + c); if (el) { el.style.transition = "opacity .8s"; el.style.opacity = 1; } });
  }

  if (reduced) {
    setTimeout(openFilm, 60);
  } else {
    // Always do full 3→2→1 countdown so load time is absorbed naturally
    let n = 3;
    if (leaderNum) leaderNum.textContent = String(n);
    const tick = setInterval(() => {
      n -= 1;
      if (n < 1) { clearInterval(tick); openFilm(); }
      else if (leaderNum) leaderNum.textContent = String(n);
    }, 550);
    leader.addEventListener("click", () => { clearInterval(tick); openFilm(); }, { once: true });
    setTimeout(() => { clearInterval(tick); openFilm(); }, 2050); // hard cap
  }

  /* ── timecode HUD + timeline nav ────────────────────────────── */
  const tc = $("#tc");
  const tlPct = $("#tlPct");
  const tlProgress = $("#tlProgress");
  const tlScene = $("#tlScene");
  const tlTrack = $("#tlTrack");
  const scenes = $$("[data-scene]");
  const RUNTIME = 6 * 60 + 32; // fictional runtime of "the film"

  const fmtTC = (t) => {
    const f = Math.floor((t % 1) * 24);
    const s = Math.floor(t) % 60;
    const m = Math.floor(t / 60) % 60;
    const h = Math.floor(t / 3600);
    const p = (x) => String(x).padStart(2, "0");
    return `${p(h)}:${p(m)}:${p(s)}:${p(f)}`;
  };

  let marks = [];
  const buildMarks = () => {
    $$(".tl-mark", tlTrack).forEach((m) => m.remove());
    const dh = document.documentElement.scrollHeight - innerHeight;
    marks = scenes.map((sec) => {
      const pct = Math.min(99.2, (sec.offsetTop / dh) * 100);
      const b = document.createElement("button");
      b.className = "tl-mark";
      b.type = "button";
      b.style.left = pct + "%";
      b.setAttribute("aria-label", "Jump to " + sec.dataset.scene);
      b.innerHTML = `<span class="tl-mark__tip">${sec.dataset.scene}</span>`;
      b.addEventListener("click", () => scrollToY(sec.offsetTop + 2));
      tlTrack.appendChild(b);
      return { el: b, sec };
    });
  };

  let scrollPending = false;
  const onScroll = () => {
    if (scrollPending) return;
    scrollPending = true;
    requestAnimationFrame(() => {
      scrollPending = false;
      const dh = document.documentElement.scrollHeight - innerHeight;
      const y = window.scrollY;
      const p = dh > 0 ? Math.min(1, Math.max(0, y / dh)) : 0;
      if (tc) tc.textContent = fmtTC(p * RUNTIME);
      if (tlPct) tlPct.textContent = String(Math.round(p * 100)).padStart(3, "0") + "%";
      if (tlProgress) tlProgress.style.transform = `scaleX(${p})`;
      /* current scene */
      let cur = scenes[0];
      for (const s of scenes) if (s.offsetTop <= y + innerHeight * 0.5) cur = s;
      if (tlScene && tlScene.textContent !== cur.dataset.scene) tlScene.textContent = cur.dataset.scene;
      marks.forEach((m) => m.el.classList.toggle("is-here", m.sec === cur));
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ── hero scrub: parallax wall + letterbox pinch ────────────── */
  if (hasGsap && !reduced) {
    const heroTl = gsap.timeline({
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.5 },
    });
    $$(".hero__panel").forEach((p, i) => {
      heroTl.to($("video", p), { yPercent: i % 2 ? 7 : -7, ease: "none", duration: 1 }, 0);
    });
    heroTl.to(".hero__wall", { scale: 0.965, ease: "none", duration: 1 }, 0)
      .to(".hero__front", { yPercent: -30, opacity: 0.25, ease: "none", duration: 1 }, 0)
      .fromTo([barTop, barBot], { scaleY: 0 }, { scaleY: 0.09, ease: "none", duration: 0.5, immediateRender: false }, 0)
      .to([barTop, barBot], { scaleY: 0, ease: "none", duration: 0.5 }, 0.5);
  }

  /* ── the reel: pinned horizontal filmstrip ──────────────────── */
  const reel = $("#reel");
  const reelTrack = $("#reelTrack");
  const isMobileReel = () => matchMedia("(max-width: 720px)").matches;

  const sizeReel = () => {
    if (!hasGsap || reduced || isMobileReel()) { reel.style.height = ""; return; }
    const extra = reelTrack.scrollWidth - innerWidth;
    reel.style.height = extra + innerHeight + "px";
  };

  if (hasGsap && !reduced && !isMobileReel()) {
    sizeReel();
    gsap.to(reelTrack, {
      x: () => -(reelTrack.scrollWidth - innerWidth),
      ease: "none",
      scrollTrigger: {
        trigger: reel, start: "top top", end: "bottom bottom",
        scrub: 1.3, invalidateOnRefresh: true,
      },
    });
  }

  /* ── capabilities: hover switches the projected film ────────── */
  const capsBgVids = $$("#capsBg video");
  const capRows = $$(".caps__row");
  let liveCap = null;

  const capsLabel = $("#capsLabel");

  const setCap = (name) => {
    if (liveCap === name) return;
    liveCap = name;
    capsBgVids.forEach((v) => {
      const on = v.dataset.cap === name;
      v.classList.toggle("is-live", on);
      if (on && !reduced) tryPlay(v); else v.pause();
    });
    capRows.forEach((r) => {
      const on = r.dataset.cap === name;
      r.classList.toggle("is-live", on);
      if (on && capsLabel) capsLabel.textContent = $(".caps__name", r).textContent;
    });
  };

  capRows.forEach((row) => {
    row.addEventListener("mouseenter", () => setCap(row.dataset.cap));
    row.addEventListener("focus", () => setCap(row.dataset.cap));
    row.addEventListener("click", () => setCap(row.dataset.cap)); // touch
  });
  /* the monitor is never blank: first service rolls as soon as the scene enters */
  const capsIO = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      if (!liveCap) setCap("commercial");
      else if (!reduced) { const v = capsBgVids.find((x) => x.dataset.cap === liveCap); if (v) tryPlay(v); }
    } else {
      capsBgVids.forEach((v) => v.pause()); // sleep offscreen, keep the selection
    }
  }, { threshold: 0.15 });
  if ($("#capabilities")) capsIO.observe($("#capabilities"));

  /* ── the process: scrub through takes, clap between ─────────── */
  const takes = $$(".take");
  const ticks = $$(".process__ticks span");
  const clapTop = $("#clapTop");
  let curTake = 0;

  const setTake = (i) => {
    if (i === curTake) return;
    curTake = i;
    takes.forEach((t, k) => t.classList.toggle("is-active", k === i));
    ticks.forEach((t, k) => t.classList.toggle("is-on", k <= i));
    if (clapTop && !reduced) {
      clapTop.classList.add("is-snap");
      setTimeout(() => clapTop.classList.remove("is-snap"), 240);
    }
  };

  if (hasGsap && !reduced) {
    ScrollTrigger.create({
      trigger: ".process", start: "top top", end: "bottom bottom",
      onUpdate: (self) => setTake(Math.min(3, Math.floor(self.progress * 4.15))),
    });
  }

  /* ── stats count-up ─────────────────────────────────────────── */
  const statIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      statIO.unobserve(e.target);
      const el = e.target;
      const target = +el.dataset.count;
      if (reduced) { el.textContent = target; return; }
      const t0 = performance.now();
      const dur = 1400;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  $$(".stat__n").forEach((el) => statIO.observe(el));

  /* ── reveal-on-scroll ───────────────────────────────────────── */
  const revealTargets = $$(
    ".scene-head > *, .caps__row, .stat, .testimony > *, .quote, .cta-band > *, .allies__head > *, .partner, .director__copy > *, .director__still, .credits__roll p, .credits__cta > *, .dailies__pgm, .sheet__cell, .cast__head > *, .cast__item, .cast__cta, .caps__monitor, .cbrand__top, .cbrand__lockup, .cbrand__h, .cbrand__channels li, .cbrand__copy > *, .cbrand__perk"
  );
  revealTargets.forEach((el, i) => {
    el.classList.add("rv");
    el.style.transitionDelay = (i % 6) * 0.06 + "s";
  });
  const rvIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); rvIO.unobserve(e.target); } });
  }, { threshold: 0.18, rootMargin: "0px 0px -4% 0px" });
  revealTargets.forEach((el) => rvIO.observe(el));

  /* ── chapter index overlay ──────────────────────────────────── */
  const chapters = $("#chapterIndex");
  const indexBtn = $("#indexBtn");
  const ghost = $("#chapterGhost");

  const toggleChapters = (open) => {
    chapters.hidden = false;
    requestAnimationFrame(() => chapters.classList.toggle("is-open", open));
    if (!open) { ghost.pause(); ghost.classList.remove("is-live"); }
    if (open && lenis) lenis.stop(); else if (lenis) lenis.start();
  };
  // "BOOK A CALL" button scrolls to the booking section
  indexBtn.addEventListener("click", () => {
    const booking = $("#booking");
    if (booking) scrollToY(booking.offsetTop);
  });

  $$(".chapters__list a").forEach((a) => {
    const arm = () => {
      if (coarse || reduced) return;
      const src = a.dataset.ghost;
      if (!src) { ghost.pause(); ghost.classList.remove("is-live"); return; }
      if (ghost.getAttribute("src") !== src) { ghost.src = src; }
      ghost.classList.add("is-live");
      tryPlay(ghost);
    };
    a.addEventListener("mouseenter", arm);
    a.addEventListener("focus", arm);
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const target = $(a.getAttribute("href"));
      toggleChapters(false);
      setTimeout(() => scrollToY(target.offsetTop + 2), 150);
    });
  });

  /* ── screening room ─────────────────────────────────────────── */
  const screen = $("#screen");
  const screenVideo = $("#screenVideo");
  const slate = { no: $("#screenNo"), client: $("#screenClient"), title: $("#screenTitle"), kind: $("#screenKind") };
  const playlist = $$("[data-open]");
  let screenIdx = -1;
  let lastFocus = null;
  let wasPlaying = [];

  const loadScreening = (i) => {
    screenIdx = (i + playlist.length) % playlist.length;
    const el = playlist[screenIdx];
    const d = el.closest("[data-slug]")?.dataset.slug ? el.closest("[data-slug]").dataset : el.dataset;
    screenVideo.src = `media/full/${d.slug}.mp4`;
    screenVideo.poster = `media/poster/${d.slug}.jpg`;
    slate.no.textContent = "Nº " + String(screenIdx + 1).padStart(2, "0");
    slate.client.textContent = d.client || "—";
    slate.title.textContent = d.title ? d.title.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : "—";
    slate.kind.textContent = `${d.kind || ""} — ${d.year || ""}`;
    tryPlay(screenVideo);
  };

  const openScreen = (i, trigger) => {
    lastFocus = trigger || document.activeElement;
    wasPlaying = $$("video").filter((v) => !v.paused && v !== screenVideo);
    wasPlaying.forEach((v) => v.pause());
    if (lenis) lenis.stop();

    const reveal = () => {
      screen.hidden = false;
      requestAnimationFrame(() => screen.classList.add("is-open"));
      loadScreening(i);
      $("#screenClose").focus();
    };

    if (hasGsap && !reduced) {
      gsap.timeline()
        .to([barTop, barBot], { scaleY: 1, duration: 0.42, ease: "power3.in" })
        .add(reveal)
        .to([barTop, barBot], { scaleY: 0, duration: 0.65, ease: "power3.out" }, "+=0.15");
    } else reveal();
  };

  const closeScreen = () => {
    screenVideo.pause();
    screenVideo.removeAttribute("src");
    screenVideo.load();
    screen.classList.remove("is-open");
    setTimeout(() => { screen.hidden = true; }, 380);
    if (lenis) lenis.start();
    if (!reduced) wasPlaying.forEach((v) => { const r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) tryPlay(v); });
    if (lastFocus) lastFocus.focus();
  };

  playlist.forEach((el, i) => el.addEventListener("click", () => openScreen(i, el)));
  $("#screenClose").addEventListener("click", closeScreen);
  $("#screenPrev").addEventListener("click", () => loadScreening(screenIdx - 1));
  $("#screenNext").addEventListener("click", () => loadScreening(screenIdx + 1));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!screen.hidden) closeScreen();
      else if (chapters.classList.contains("is-open")) toggleChapters(false);
    }
    if (!screen.hidden) {
      /* arrows switch films — unless focus is on the player, where they seek */
      const onPlayer = document.activeElement === screenVideo;
      if (!onPlayer && e.key === "ArrowRight") loadScreening(screenIdx + 1);
      if (!onPlayer && e.key === "ArrowLeft") loadScreening(screenIdx - 1);
      if (e.key === "Tab") {
        /* soft focus trap */
        const focusables = $$("button, video", screen).filter((n) => !n.disabled);
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
  });

  /* ── custom cursor ──────────────────────────────────────────── */
  if (!coarse && !reduced) {
    document.body.classList.add("has-cursor");
    const cursor = $("#cursor");
    const label = $("#cursorLabel");
    let cx = -100, cy = -100, tx = cx, ty = cy;
    addEventListener("mousemove", (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    const follow = () => {
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      cursor.style.transform = `translate(${cx - cursor.offsetWidth / 2}px, ${cy - cursor.offsetHeight / 2}px)`;
      requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);

    const labelFor = (t) => {
      if (t.closest("[data-open]")) return "PLAY";
      if (t.closest(".caps__row")) return "ROLL";
      if (t.closest("a[href^='mailto']")) return "WRITE";
      if (t.closest(".chapters__list a")) return "JUMP";
      if (t.closest(".tl-mark")) return "SEEK";
      if (t.closest(".cbrand__btn") || t.closest(".partner")) return "VISIT";
      return null;
    };
    document.addEventListener("mouseover", (e) => {
      const l = e.target instanceof Element ? labelFor(e.target) : null;
      cursor.classList.toggle("is-act", !!l);
      if (l) label.textContent = l;
    });
  }

  /* ── boot + resize ──────────────────────────────────────────── */
  const refresh = () => { sizeReel(); buildMarks(); onScroll(); if (hasGsap) ScrollTrigger.refresh(); };
  addEventListener("resize", () => { clearTimeout(refresh._t); refresh._t = setTimeout(refresh, 220); });
  addEventListener("load", () => setTimeout(refresh, 80));
  buildMarks();
  onScroll();
})();