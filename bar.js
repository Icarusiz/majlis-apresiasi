/* =====================================================================================
   Media stage controller for the drinks showcase.
   Crossfades smoothly between videos (`door.mp4`, `idle.mp4`) and images (drinks, mixers,
   and RSVP slots) driven by guest steps and hover previews.

   CONFIGURE YOUR MEDIA BELOW in VIDEO_CONFIG:
   - Drop `door.mp4` and `idle.mp4` into the `videos/` folder.
   - Drop drink / mixer / RSVP images (.jpg, .jpeg, .png, .webp, .gif, .avif) into the
     `images/` folder using the default filenames, OR replace any path with your own file
     path or hosted URL.

   Each slot accepts:
     1) A string URL / relative path:
          "images/coldbrew.jpg"
     2) An array of fallback sources (tried in order):
          ["images/coldbrew.webp", "images/coldbrew.jpg"]
     3) An object for per-slot options:
          {
            src: "images/coldbrew.jpg",          // string or array of sources
            type: "image",                       // optional: "image" | "video" (auto-detected by extension)
            poster: "videos/idle.jpg",           // optional poster image (videos only)
            firehouse: "images/coldbrew.jpg",    // optional Firehouse-theme override
            classic: "images/coldbrew-alt.jpg",  // optional Off-Duty-theme override
            loop: true,                          // default from settings.loop (videos only)
            fit: "cover",                        // "cover" | "contain"
            position: "center center",           // CSS object-position
            playbackRate: 1                      // playback speed multiplier (videos only)
          }

   Automatic fallback order (leave unused slots as ""):
     - At the door:        door -> idle
     - Step 1 Aturcara:    drinks[spirit] -> idle
     - Step 2 Menu:        data-img (if set in HTML) -> menu[food] -> idle
     - Step 3 Anugerah:    combos["spirit+serve"] -> mixers[serve] -> drinks[spirit] -> idle
     - Step 4 Penghargaan: gratitude (if set) -> idle (`videos/idle.mp4`)
   ===================================================================================== */

export const VIDEO_CONFIG = {
  settings: {
    muted: false,                // keep true for reliable autoplay across browsers
    loop: true,                 // loop videos by default
    fit: "cover",               // "cover" fills the stage; "contain" shows the entire frame
    position: "center center",  // CSS object-position (e.g. "center center", "50% 40%")
    fullscreen: false,          // false = right/top drinks stage; true = full-bleed viewport background
    crossfadeMs: 450,           // fade duration when switching media (ms)
    showSoundToggle: true,      // show mute/unmute button when a video is playing
    showPlaceholderLabel: true, // show subtle slot label when no media is configured/loaded yet
    r2BaseUrl: "",              // optional override; defaults to window.R2_BASE_URL from index.html
    preload: "auto"             // "none" | "metadata" | "auto" (videos only)
  },

  // Shown while the guest is at the station door (falls back to `idle`)
  door: "videos/door.mp4",

  // Default bar video before hovering a drink (also the final fallback)
  idle: "videos/idle.mp4",

  // One image per slot on Step 1 (Aturcara)
  drinks: {
    coldbrew: "images/coldbrew.jpg",
    chai: "images/chai.jpg",
    citrus: "images/citrus.jpg",
    siren: "images/siren.jpg",
    ember: "images/ember.jpg",
    matcha: "images/matcha.jpg",
    mocha: "images/mocha.jpg",
    none: "images/none.jpg"
  },

  // One image per food item on Step 2 (Menu Hidangan)
  // 2 Appetizers, 1 Soup, 6 Hot Items, 1 Dessert
  menu: {
    appetizer1: "images/appetizer-1.jpg",
    soup1: "images/soup-1.jpg",
    hot1: "images/hot-1.jpg",
    hot2: "images/hot-2.jpg",
    hot3: "images/hot-3.jpg",
    hot4: "images/hot-4.jpg",
    hot5: "images/hot-5.jpg",
    drink1: "images/drink-1.jpg",
    dessert1: "images/dessert-1.jpg"
  },

  // Optional: override image when hovering an award on Step 3 (Anugerah)
  // Leave as "" to keep showing the idle video. Example: cola: "images/cola.jpg"
  mixers: {
    cola: "",
    lime: "",
    orange: "",
    mango: "",
    grape: "",
    tonic: "",
    soda: "",
    ginger: "",
    cranberry: ""
  },

  // Optional: exact "slot+award" image overrides (highest priority on Step 3)
  combos: {
    // "coldbrew+cola": "images/coldbrew-cola.jpg"
  },

  // Optional: image/video for Step 4 (Penghargaan / Gratitude). Leave "" to stay on `videos/idle.mp4`.
  gratitude: "",

  // Legacy slot kept for backwards compatibility
  rsvp: {
    yes: "",
    no: ""
  }
};

/* ---------- allow optional window.BAR_VIDEOS override ---------- */
function mergeConfig(base, override) {
  if (!override || typeof override !== "object") return base;
  return {
    settings: Object.assign({}, base.settings, override.settings),
    door: override.door !== undefined ? override.door : base.door,
    idle: override.idle !== undefined ? override.idle : base.idle,
    drinks: Object.assign({}, base.drinks, override.drinks),
    menu: Object.assign({}, base.menu, override.menu),
    mixers: Object.assign({}, base.mixers, override.mixers),
    combos: Object.assign({}, base.combos, override.combos),
    gratitude: override.gratitude !== undefined ? override.gratitude : base.gratitude,
    rsvp: Object.assign({}, base.rsvp, override.rsvp)
  };
}

const CONFIG = mergeConfig(VIDEO_CONFIG, window.BAR_VIDEOS);
const BAR = window.BAR;
const root = document.documentElement;
const stage = document.getElementById("scene");
const videos = Array.from(stage ? stage.querySelectorAll("video.stage-video") : []);
const images = Array.from(stage ? stage.querySelectorAll("img.stage-image") : []);
const allMediaEls = videos.concat(images);
const fallbackEl = document.getElementById("stageFallback");
const kickerEl = document.getElementById("stageKicker");
const titleEl = document.getElementById("stageTitle");
const hintEl = document.getElementById("stageHint");
const soundBtn = document.getElementById("soundToggle");

const reduceMotion = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

const LABELS = {
  door: "Pintu Utama Majlis",
  idle: "Majlis Apresiasi ABPMWS 2026",
  coldbrew: "19:30 · Ketibaan Pegawai & Kakitangan",
  chai: "19:45 · Ketibaan Komandan ABPMWS",
  citrus: "19:50 · Tayangan Montaj",
  siren: "20:00 · Jamuan Makan",
  ember: "20:20 · Ucapan Pengerusi Kelab Rekreasi",
  matcha: "20:20 · Ucapan Komandan ABPMWS",
  mocha: "20:30 · Penyampaian Anugerah 2026",
  none: "23:00 · Majlis Bersurai",
  cola: "Zon EKSA Terbaik 2026",
  lime: "Tangan Emas",
  orange: "Video Jubli Emas JBPM",
  mango: "Pencapaian SLDT Tahun 2026",
  grape: "CEO Terbaik Lelaki & Wanita",
  tonic: "Cenderahati Hari Kelahiran 2026",
  soda: "Cenderahati Semua Pegawai ABPMWS",
  ginger: "Outstanding Performance 2026",
  cranberry: "Sesi Bergambar",
  appetizer1: "Pembuka Selera 1 (Appetizer 1)",
  appetizer2: "Pembuka Selera 2 (Appetizer 2)",
  soup1: "Hidangan Sup (Soup)",
  hot1: "Hidangan Utama 1 (Hot Item 1)",
  hot2: "Hidangan Utama 2 (Hot Item 2)",
  hot3: "Hidangan Utama 3 (Hot Item 3)",
  hot4: "Hidangan Utama 4 (Hot Item 4)",
  hot5: "Hidangan Utama 5 (Hot Item 5)",
  hot6: "Hidangan Utama 6 (Hot Item 6)",
  drink1: "Minuman",
  dessert1: "Pencuci Mulut (Dessert)",
  gratitude: "Setulus Penghargaan · ABPMWS",
  yes: "Disahkan Hadir",
  no: "Tidak Dapat Hadir"
};

let isMuted = CONFIG.settings.muted !== false;
let activeEl = null;
let activeKind = "";
let activeKey = "";
let activeSlot = "";
let activeSrcs = [];
let gen = 0;
const clearTimers = new WeakMap();
const failedUrls = new Set();

function applyStageSettings() {
  if (!stage) return;
  const s = CONFIG.settings;
  stage.classList.toggle("is-fullscreen", !!s.fullscreen);
  stage.style.setProperty("--video-fit", s.fit || "cover");
  stage.style.setProperty("--video-pos", s.position || "center center");
  stage.style.setProperty("--video-fade", (reduceMotion ? 0 : Math.max(0, Number(s.crossfadeMs) || 0)) + "ms");
  if (fallbackEl) fallbackEl.classList.toggle("no-label", s.showPlaceholderLabel === false);
}

function currentTheme() {
  return root.dataset.theme === "classic" ? "classic" : "firehouse";
}

function guessMime(url) {
  const clean = String(url || "").split(/[?#]/)[0].toLowerCase();
  if (clean.endsWith(".mp4") || clean.endsWith(".m4v")) return "video/mp4";
  if (clean.endsWith(".webm")) return "video/webm";
  if (clean.endsWith(".ogv") || clean.endsWith(".ogg")) return "video/ogg";
  if (clean.endsWith(".mov")) return "video/quicktime";
  return "";
}

function guessKind(url, explicitType, defaultKind = "video") {
  if (explicitType === "image" || explicitType === "video") return explicitType;
  const raw = String(url || "").trim();
  if (/^data:image\//i.test(raw)) return "image";
  if (/^data:video\//i.test(raw)) return "video";
  const clean = raw.split(/[?#]/)[0].toLowerCase();
  if (/\.(jpe?g|png|webp|gif|avif|svg|bmp|ico)$/.test(clean)) return "image";
  if (/\.(mp4|m4v|webm|ogv|ogg|mov)$/.test(clean)) return "video";
  return defaultKind;
}

function normalizeEntry(entry, slot, defaultKind = "video") {
  if (!entry) return null;
  const theme = currentTheme();
  let rawSrc = null;
  let opts = {};

  if (typeof entry === "string" || Array.isArray(entry)) {
    rawSrc = entry;
  } else if (typeof entry === "object") {
    opts = entry;
    rawSrc = entry[theme] || entry.src || entry.firehouse || entry.classic || null;
  }

  const resolveR2 = (u) => {
    const clean = typeof u === "string" ? u.trim() : "";
    if (!clean) return "";
    if (/^(https?:|data:|blob:)/i.test(clean)) return clean;
    const base = (CONFIG.settings.r2BaseUrl || window.R2_BASE_URL || "").replace(/\/+$/, "");
    if (base) return base + "/" + clean.replace(/^\/+/, "");
    if (typeof window.r2Url === "function") return window.r2Url(clean);
    return clean;
  };

  const srcs = (Array.isArray(rawSrc) ? rawSrc : [rawSrc])
    .map(resolveR2)
    .filter(Boolean);

  if (!srcs.length) return null;

  const s = CONFIG.settings;
  const kind = guessKind(srcs[0], opts.type, defaultKind);
  const loopVal = opts.loop !== undefined ? !!opts.loop : s.loop !== false;
  const fitVal = opts.fit || s.fit || "cover";
  const posVal = opts.position || s.position || "center center";

  return {
    slot,
    kind,
    srcs,
    poster: typeof opts.poster === "string" ? resolveR2(opts.poster) : "",
    loop: loopVal,
    fit: fitVal,
    position: posVal,
    playbackRate: Number(opts.playbackRate) > 0 ? Number(opts.playbackRate) : 1,
    key: [kind, srcs.join("|"), fitVal, posVal, kind === "video" ? loopVal : ""].join("::")
  };
}

function getFoodInlineImage(foodKey) {
  if (!foodKey) return "";
  const el = document.querySelector('#sec-2 [data-food="' + foodKey + '"]');
  const attr = el ? (el.getAttribute("data-img") || "").trim() : "";
  return attr;
}

function describeContext() {
  const st = BAR ? BAR.state : {};
  const hv = BAR && BAR.hover ? BAR.hover : {};
  const spirit = hv.spirit || st.spirit;
  const food = hv.food || st.food;
  const serve = hv.serve || st.serve;
  const entered = !!(BAR && BAR.entered);
  const step = BAR ? BAR.step : 1;

  if (!entered) {
    return { kicker: "Door Video", title: LABELS.door, hint: "videos/door.mp4" };
  }
  if (step === 4) {
    return { kicker: "Penghargaan", title: LABELS.gratitude, hint: "videos/idle.mp4" };
  }
  if (step === 2) {
    if (food) {
      const cfgHint = CONFIG.menu && typeof CONFIG.menu[food] === "string" ? CONFIG.menu[food] : "images/" + food + ".jpg";
      return {
        kicker: "Menu Hidangan",
        title: LABELS[food] || food,
        hint: getFoodInlineImage(food) || cfgHint
      };
    }
    return { kicker: "Menu Hidangan", title: LABELS.idle, hint: "videos/idle.mp4" };
  }
  if (step === 3 && serve) {
    const sLabel = spirit ? (LABELS[spirit] || spirit) : "";
    const vLabel = LABELS[serve] || serve;
    return {
      kicker: "Anugerah",
      title: !spirit || spirit === "none" ? vLabel : sLabel + " · " + vLabel,
      hint: "images/" + serve + ".jpg"
    };
  }
  if (step === 1 && spirit) {
    return {
      kicker: "Aturcara",
      title: LABELS[spirit] || spirit,
      hint: "images/" + spirit + ".jpg"
    };
  }
  return { kicker: "Majlis Apresiasi", title: LABELS.idle, hint: "videos/idle.mp4" };
}

function buildCandidates() {
  const st = BAR ? BAR.state : {};
  const hv = BAR && BAR.hover ? BAR.hover : {};
  const spirit = hv.spirit || st.spirit;
  const food = hv.food || st.food;
  const serve = hv.serve || st.serve;
  const entered = !!(BAR && BAR.entered);
  const step = BAR ? BAR.step : 1;
  const list = [];

  const push = (entry, slot, defaultKind) => {
    const norm = normalizeEntry(entry, slot, defaultKind);
    if (!norm) return;
    if (list.some((item) => item.key === norm.key)) return;
    list.push(norm);
  };

  if (!entered) {
    push(CONFIG.door, "door", "video");
    push(CONFIG.idle, "idle", "video");
    return list;
  }

  if (step === 4) {
    if (CONFIG.gratitude) {
      push(CONFIG.gratitude, "gratitude", "image");
    }
    push(CONFIG.idle, "idle", "video");
    return list;
  }

  if (step === 2) {
    if (food) {
      const inlineImg = getFoodInlineImage(food);
      if (inlineImg) {
        push(inlineImg, "menu." + food + ".inline", "image");
      }
      push(CONFIG.menu && CONFIG.menu[food], "menu." + food, "image");
    }
    push(CONFIG.idle, "idle", "video");
    return list;
  }

  if (step === 3 && serve) {
    if (spirit) {
      const comboKey = spirit + "+" + serve;
      push(CONFIG.combos && CONFIG.combos[comboKey], "combos." + comboKey, "image");
    }
    push(CONFIG.mixers && CONFIG.mixers[serve], "mixers." + serve, "image");
  }

  if (step === 1 && spirit) {
    push(CONFIG.drinks && CONFIG.drinks[spirit], "drinks." + spirit, "image");
  }

  push(CONFIG.idle, "idle", "video");
  return list;
}

function updateSoundButton(hasActiveVideo) {
  if (!soundBtn) return;
  const show = CONFIG.settings.showSoundToggle !== false && !!hasActiveVideo;
  soundBtn.hidden = !show;
  soundBtn.setAttribute("aria-pressed", String(!isMuted));
  const ic = soundBtn.querySelector(".ic");
  const tx = soundBtn.querySelector(".tx");
  if (ic) ic.textContent = isMuted ? "🔇" : "🔊";
  if (tx) tx.textContent = isMuted ? "Muted" : "Sound";
  soundBtn.title = isMuted ? "Unmute video audio" : "Mute video audio";
}

function cancelClear(el) {
  const t = clearTimers.get(el);
  if (t) {
    clearTimeout(t);
    clearTimers.delete(el);
  }
}

function hasLoadedMedia(el) {
  return el.hasAttribute("src") || !!el.firstChild;
}

function clearVideo(v) {
  cancelClear(v);
  try { v.pause(); } catch (e) {}
  v.removeAttribute("src");
  while (v.firstChild) v.removeChild(v.firstChild);
  delete v.dataset.mediaKey;
  try { v.load(); } catch (e) {}
}

function clearImage(img) {
  cancelClear(img);
  img.removeAttribute("src");
  delete img.dataset.mediaKey;
}

function clearMedia(el) {
  if (!el) return;
  if (el.tagName === "VIDEO") clearVideo(el);
  else clearImage(el);
}

function scheduleClear(el, delayMs) {
  cancelClear(el);
  if (!hasLoadedMedia(el)) return;
  const t = setTimeout(() => {
    clearTimers.delete(el);
    if (el !== activeEl && !el.classList.contains("is-active")) {
      clearMedia(el);
    }
  }, delayMs);
  clearTimers.set(el, t);
}

function showFallback(primaryHint) {
  allMediaEls.forEach((el) => {
    el.classList.remove("is-active");
    clearMedia(el);
  });
  activeEl = null;
  activeKind = "";
  activeKey = "";
  activeSlot = "fallback";
  activeSrcs = [];

  const info = describeContext();
  if (kickerEl) kickerEl.textContent = info.kicker;
  if (titleEl) titleEl.textContent = info.title;
  if (hintEl) hintEl.textContent = primaryHint || info.hint;
  if (fallbackEl) fallbackEl.hidden = false;
  if (stage) {
    stage.classList.add("is-ambient");
    stage.dispatchEvent(new CustomEvent("bar:stagechange", { detail: { ambient: true, slot: "fallback" } }));
  }
  updateSoundButton(false);
}

function loadVideoInto(videoEl, candidate) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      videoEl.removeEventListener("loadeddata", onReady);
      videoEl.removeEventListener("canplay", onReady);
      videoEl.removeEventListener("error", onError);
    };
    const onReady = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Video failed to load"));
    };

    clearVideo(videoEl);
    videoEl.muted = isMuted;
    videoEl.defaultMuted = isMuted;
    videoEl.loop = candidate.loop;
    videoEl.playsInline = true;
    videoEl.setAttribute("playsinline", "");
    videoEl.preload = CONFIG.settings.preload || "metadata";
    videoEl.playbackRate = candidate.playbackRate;
    videoEl.style.objectFit = candidate.fit;
    videoEl.style.objectPosition = candidate.position;
    if (candidate.poster) videoEl.poster = candidate.poster;
    else videoEl.removeAttribute("poster");

    videoEl.addEventListener("loadeddata", onReady, { once: true });
    videoEl.addEventListener("canplay", onReady, { once: true });

    if (candidate.srcs.length === 1) {
      videoEl.addEventListener("error", onError, { once: true });
      videoEl.src = candidate.srcs[0];
    } else {
      candidate.srcs.forEach((src, i) => {
        const source = document.createElement("source");
        source.src = src;
        const type = guessMime(src);
        if (type) source.type = type;
        if (i === candidate.srcs.length - 1) {
          source.addEventListener("error", onError, { once: true });
        }
        videoEl.appendChild(source);
      });
      videoEl.addEventListener("error", onError, { once: true });
    }

    try {
      videoEl.load();
    } catch (e) {
      onError();
    }
  });
}

function loadSingleImage(imgEl, url) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      imgEl.removeEventListener("load", onLoad);
      imgEl.removeEventListener("error", onError);
    };
    const onLoad = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (typeof imgEl.decode === "function") {
        imgEl.decode().then(resolve, resolve);
      } else {
        resolve();
      }
    };
    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Image failed to load"));
    };

    imgEl.addEventListener("load", onLoad, { once: true });
    imgEl.addEventListener("error", onError, { once: true });
    imgEl.src = url;
    if (imgEl.complete && imgEl.naturalWidth > 0) {
      onLoad();
    }
  });
}

async function loadImageInto(imgEl, candidate) {
  clearImage(imgEl);
  imgEl.style.objectFit = candidate.fit;
  imgEl.style.objectPosition = candidate.position;
  let lastErr;
  for (const url of candidate.srcs) {
    if (failedUrls.has(url)) continue;
    try {
      await loadSingleImage(imgEl, url);
      return;
    } catch (err) {
      failedUrls.add(url);
      lastErr = err;
    }
  }
  throw lastErr || new Error("Image failed to load");
}

function pickTargetEl(candidate) {
  const pool = candidate.kind === "image" ? images : videos;
  if (!pool.length) return null;
  const cached = pool.find((el) => el !== activeEl && el.dataset.mediaKey === candidate.key);
  if (cached) return cached;
  const idle = pool.find((el) => el !== activeEl && !hasLoadedMedia(el));
  if (idle) return idle;
  return pool.find((el) => el !== activeEl) || pool[0];
}

function safePlay(videoEl) {
  videoEl.muted = isMuted;
  const p = videoEl.play();
  if (p && typeof p.catch === "function") {
    return p.catch(() => {
      if (!isMuted) {
        isMuted = true;
        videoEl.muted = true;
        if (activeEl === videoEl) updateSoundButton(true);
        const p2 = videoEl.play();
        if (p2 && typeof p2.catch === "function") return p2.catch(() => {});
      }
    });
  }
  return Promise.resolve();
}

async function sync(forceRestart = false) {
  if (!stage || !allMediaEls.length) return;

  const allCandidates = buildCandidates();
  const primaryHint = allCandidates.length ? allCandidates[0].srcs[0] : "";
  const available = allCandidates.filter((c) => !c.srcs.every((u) => failedUrls.has(u)));

  if (!available.length) {
    gen++;
    showFallback(primaryHint);
    return;
  }

  const desired = available[0];
  const shouldRestart = forceRestart && desired.kind === "video" && desired.slot.startsWith("rsvp.");
  if (!shouldRestart && activeEl && desired.key === activeKey && activeEl.classList.contains("is-active")) {
    activeSlot = desired.slot;
    if (activeEl.tagName === "VIDEO" && activeEl.paused && !document.hidden) safePlay(activeEl);
    return;
  }

  const my = ++gen;

  for (let i = 0; i < available.length; i++) {
    const candidate = available[i];
    if (my !== gen) return;

    const restartThis = forceRestart && candidate.kind === "video" && candidate.slot.startsWith("rsvp.");
    if (!restartThis && activeEl && candidate.key === activeKey && activeEl.classList.contains("is-active")) {
      activeSlot = candidate.slot;
      if (activeEl.tagName === "VIDEO" && activeEl.paused && !document.hidden) safePlay(activeEl);
      return;
    }

    const nextEl = pickTargetEl(candidate);
    if (!nextEl) continue;

    cancelClear(nextEl);

    try {
      if (candidate.kind === "video") {
        const alreadyReady = !restartThis && nextEl.dataset.mediaKey === candidate.key && nextEl.readyState >= 2;
        if (alreadyReady) {
          nextEl.muted = isMuted;
          nextEl.loop = candidate.loop;
          nextEl.playbackRate = candidate.playbackRate;
          nextEl.style.objectFit = candidate.fit;
          nextEl.style.objectPosition = candidate.position;
        } else {
          await loadVideoInto(nextEl, candidate);
        }
      } else {
        const alreadyReady = nextEl.dataset.mediaKey === candidate.key && nextEl.complete && nextEl.naturalWidth > 0;
        if (alreadyReady) {
          nextEl.style.objectFit = candidate.fit;
          nextEl.style.objectPosition = candidate.position;
        } else {
          await loadImageInto(nextEl, candidate);
        }
      }

      if (my !== gen) {
        if (nextEl !== activeEl) clearMedia(nextEl);
        return;
      }

      if (candidate.kind === "video" && !document.hidden) {
        await safePlay(nextEl);
        if (my !== gen) return;
      }

      nextEl.dataset.mediaKey = candidate.key;

      if (fallbackEl) fallbackEl.hidden = true;
      if (stage) {
        stage.classList.remove("is-ambient");
        stage.dispatchEvent(new CustomEvent("bar:stagechange", { detail: { ambient: false, slot: candidate.slot } }));
      }
      nextEl.classList.add("is-active");

      const fadeMs = reduceMotion ? 0 : Math.max(0, Number(CONFIG.settings.crossfadeMs) || 0);
      allMediaEls.forEach((el) => {
        if (el !== nextEl) {
          el.classList.remove("is-active");
          scheduleClear(el, fadeMs + 80);
        }
      });

      activeEl = nextEl;
      activeKind = candidate.kind;
      activeKey = candidate.key;
      activeSlot = candidate.slot;
      activeSrcs = candidate.srcs.slice();
      updateSoundButton(candidate.kind === "video");
      if (!root.classList.contains("ready")) root.classList.add("ready");
      return;
    } catch (err) {
      candidate.srcs.forEach((u) => failedUrls.add(u));
    }
  }

  if (my === gen) {
    showFallback(primaryHint);
  }
}

let scheduled = false;
function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    sync(false);
  });
}

if (soundBtn) {
  soundBtn.addEventListener("click", () => {
    isMuted = !isMuted;
    videos.forEach((v) => { v.muted = isMuted; });
    if (activeEl && activeEl.tagName === "VIDEO" && activeEl.classList.contains("is-active") && activeEl.paused && !document.hidden) {
      safePlay(activeEl);
    }
    updateSoundButton(!!activeKey && activeKind === "video");
  });
}

function unlockAudio(e) {
  if (soundBtn && soundBtn.contains(e.target)) return;

  isMuted = false;
  videos.forEach((v) => {
    v.muted = false;
    v.defaultMuted = false;
    v.volume = 1;
  });

  if (activeEl && activeEl.tagName === "VIDEO" && activeEl.classList.contains("is-active")) {
    activeEl.muted = false;
    activeEl.play().then(() => {
      updateSoundButton(true);
      window.removeEventListener("click", unlockAudio, true);
      window.removeEventListener("touchend", unlockAudio, true);
    }).catch(() => {});
  }
}
window.addEventListener("click", unlockAudio, true);
window.addEventListener("touchend", unlockAudio, true);

document.addEventListener("visibilitychange", () => {
  if (!activeEl || activeEl.tagName !== "VIDEO" || !activeEl.classList.contains("is-active")) return;
  if (document.hidden) {
    try { activeEl.pause(); } catch (e) {}
  } else {
    safePlay(activeEl);
  }
});

if ("MutationObserver" in window) {
  new MutationObserver(() => schedule()).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
}

if (stage) stage.classList.add("is-ambient");
applyStageSettings();
updateSoundButton(false);

if (BAR) {
  BAR.onChange = schedule;
  BAR.onEnter = schedule;
  BAR.onRsvp = () => {
    const p = sync(true);
    return Promise.race([
      Promise.resolve(p),
      new Promise((res) => setTimeout(res, 700))
    ]);
  };
  BAR.videos = CONFIG;
  BAR.refreshVideos = () => {
    failedUrls.clear();
    applyStageSettings();
    return sync(true);
  };
  BAR.debug = () => ({
    slot: activeSlot,
    kind: activeKind,
    srcs: activeSrcs,
    muted: isMuted,
    failed: Array.from(failedUrls),
    config: CONFIG
  });
}

schedule();
