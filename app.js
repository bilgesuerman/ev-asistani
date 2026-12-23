(() => {
  const $ = id => document.getElementById(id);
  const MAX = 4;
  let mode = "otomatik";
  let images = []; // {blob, url}
  let sample = null;
  let busy = false;
  let lastResult = null;

  // ---------- Dil / Language ----------
  const I18N = {
    tr: {
      appName: "Ev Asistanı", sub: "Fotoğrafı at, ne yapacağını söyleyeyim",
      ask: "Ne soruyorsun?", mAuto: "✨ Otomatik", mLaundry: "🧺 Çamaşır", mMicro: "🍲 Mikrodalga", mStore: "🧊 Nereye koyayım?",
      photos: "Fotoğraf (en fazla 4)", cam: "📷 Çek", gal: "🖼️ Galeri",
      note: "İstersen not ekle: ör. mikrodalgam 800W, makinem en fazla 1200 devir…",
      hint: "İpucu: Çamaşırda etiket görünürse daha isabetli söylerim.",
      go: "🔍 Analiz et", hist: "Son sorduklarım",
      foot: "Öneriler yapay zekâ tahminidir. Giysi etiketindeki talimat ve<br>ürün ambalajındaki pişirme bilgisi her zaman önceliklidir.",
      steps: ["Fotoğrafa bakıyorum…", "Neler var, tanımlıyorum…", "Önerileri hazırlıyorum…"],
      todo: "Ne yapacaksın", warn: "⚠️ Dikkat",
      gHigh: "Emin", gMid: "Büyük ihtimalle", gLow: "Emin değilim",
      eMax: "En fazla 4 fotoğraf ekleyebilirsin.", eImg: "Bu fotoğraf açılamadı", eProc: "Fotoğraf işlenemedi",
      eNoAI: "Yapay zekâ bağlantısı yok. Aşağıya Anthropic API anahtarını gir ya da sayfayı claude.ai / Claude uygulamasından aç.",
      eKey: "API anahtarı geçersiz görünüyor, kontrol edip tekrar kaydet.",
      keyTitle: "🔑 API anahtarı", keyHint: "Claude dışında (ör. GitHub Pages) kullanmak için Anthropic API anahtarını gir. Anahtar sadece bu cihazda saklanır; kimseyle paylaşma, koda yazma.",
      keySave: "Kaydet", keyClear: "Sil", keySaved: "✅ Anahtar bu cihazda kayıtlı",
      eGrant: "İzin verilmedi. Sayfanın yapay zekâyı kullanmasına izin verirsen çalışır.",
      eRate: "Biraz fazla istek oldu, 1 dakika bekleyip tekrar dene.",
      eParse: "Cevap okunamadı, bir daha dener misin?", eGen: "Bir şeyler ters gitti, tekrar dene.",
      remove: "Kaldır", locale: "tr-TR"
    },
    en: {
      appName: "Home Assistant", sub: "Snap a photo, I'll tell you what to do",
      ask: "What do you need?", mAuto: "✨ Auto", mLaundry: "🧺 Laundry", mMicro: "🍲 Microwave", mStore: "🧊 Where to store?",
      photos: "Photos (up to 4)", cam: "📷 Camera", gal: "🖼️ Gallery",
      note: "Optional note: e.g. my microwave is 800W, my washer goes up to 1200 rpm…",
      hint: "Tip: For laundry, a visible care label gives a more accurate answer.",
      go: "🔍 Analyze", hist: "Recent questions",
      foot: "Suggestions are AI estimates. The garment's care label and the<br>cooking instructions on the package always come first.",
      steps: ["Looking at the photo…", "Identifying what's there…", "Preparing suggestions…"],
      todo: "What to do", warn: "⚠️ Watch out",
      gHigh: "Confident", gMid: "Most likely", gLow: "Not sure",
      eMax: "You can add up to 4 photos.", eImg: "This photo couldn't be opened", eProc: "Couldn't process the photo",
      eNoAI: "No AI connection. Enter your Anthropic API key below, or open this page on claude.ai / in the Claude app.",
      eKey: "The API key looks invalid — check it and save again.",
      keyTitle: "🔑 API key", keyHint: "To use it outside Claude (e.g. GitHub Pages), enter your Anthropic API key. It's stored only on this device — never share it or put it in code.",
      keySave: "Save", keyClear: "Delete", keySaved: "✅ Key saved on this device",
      eGrant: "Permission wasn't granted. Allow the page to use AI and it will work.",
      eRate: "Too many requests — wait a minute and try again.",
      eParse: "Couldn't read the answer, could you try again?", eGen: "Something went wrong, please try again.",
      remove: "Remove", locale: "en-GB"
    }
  };
  const LKEY = "evasistani_dil";
  let lang = (() => {
    try { const s = localStorage.getItem(LKEY); if (s === "tr" || s === "en") return s; } catch (_) {}
    return (navigator.language || "tr").toLowerCase().startsWith("tr") ? "tr" : "en";
  })();
  const t = k => I18N[lang][k];

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(el => { el.innerHTML = t(el.dataset.i18n); });
    $("note").placeholder = t("note");
    document.title = t("appName");
    document.querySelectorAll("#lang button").forEach(b => b.classList.toggle("on", b.dataset.l === lang));
    renderThumbs(); showHist();
    if (lastResult) render(lastResult, false);
  }
  $("lang").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || b.dataset.l === lang) return;
    lang = b.dataset.l;
    try { localStorage.setItem(LKEY, lang); } catch (_) {}
    applyLang();
  });

  // ---------- Claude bağlantısı ----------
  if (window.claude && typeof window.claude.use === "function") {
    window.claude.use("sample")
      .then(s => { sample = s; showKeyCard(!s); refresh(); })
      .catch(() => showKeyCard(true));
  } else {
    // claude.ai dışında (ör. GitHub Pages): API anahtarı alanını göster
    setTimeout(() => showKeyCard(true), 0);
  }

  // ---------- Mod seçimi ----------
  $("modes").addEventListener("click", e => {
    const c = e.target.closest(".chip"); if (!c) return;
    document.querySelectorAll(".chip").forEach(x => x.classList.remove("on"));
    c.classList.add("on"); mode = c.dataset.m;
  });

  // ---------- Fotoğraf küçültme ----------
  function shrink(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const M = 1280; let { width: w, height: h } = img;
        if (w > M || h > M) { const r = Math.min(M / w, M / h); w = Math.round(w * r); h = Math.round(h * r); }
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error(t("eProc"))), "image/jpeg", 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(t("eImg"))); };
      img.src = url;
    });
  }

  async function addFiles(list) {
    hideErr();
    for (const f of list) {
      if (images.length >= MAX) { showErr(t("eMax")); break; }
      if (!f.type.startsWith("image/")) continue;
      try { const b = await shrink(f); images.push({ blob: b, url: URL.createObjectURL(b) }); }
      catch (e) { showErr(e.message); }
    }
    renderThumbs(); refresh();
  }
  $("cam").addEventListener("change", e => { addFiles([...e.target.files]); e.target.value = ""; });
  $("gal").addEventListener("change", e => { addFiles([...e.target.files]); e.target.value = ""; });

  function renderThumbs() {
    $("thumbs").innerHTML = "";
    images.forEach((im, i) => {
      const d = document.createElement("div"); d.className = "thumb";
      d.innerHTML = `<img src="${im.url}" alt=""><button aria-label="${t("remove")}">✕</button>`;
      d.querySelector("button").onclick = () => { URL.revokeObjectURL(im.url); images.splice(i, 1); renderThumbs(); refresh(); };
      $("thumbs").appendChild(d);
    });
  }

  function refresh() { $("go").disabled = busy || images.length === 0; }

  // ---------- Talimat (prompt) ----------
  const MODE_TXT = {
    otomatik: "Fotoğrafta ne olduğuna sen karar ver (çamaşır, mikrodalgada ısıtılacak yiyecek, ya da nereye saklanacağı sorulan yiyecek/içecek).",
    camasir: "Kullanıcı çamaşırların nasıl yıkanacağını soruyor.",
    mikrodalga: "Kullanıcı bu yiyeceği mikrodalgada nasıl ısıtacağını/pişireceğini soruyor.",
    saklama: "Kullanıcı bu ürünü nereye koyacağını soruyor (dondurucu, buzdolabı rafı, kapak rafı, sebzelik, dolap/oda sıcaklığı)."
  };

  function buildPrompt(note) {
    return `Sen pratik bir ev asistanısın. Kullanıcı ${images.length} fotoğraf gönderdi. ${MODE_TXT[mode]}
${note ? "Kullanıcının notu: " + note : ""}

Kurallar:
- ÇAMAŞIR: Giysileri renk/kumaş gruplarına ayır. Beyazla koyu/canlı renk aynı fotoğraftaysa "beraber yıkanmaz, ayır" diye açıkça uyar. Her grup için sıcaklık (°C), devir (rpm), program (Pamuklu, Sentetik, Hassas, Yün vb.) öner. Etiket görünüyorsa etiketi esas al ve sembolleri açıkla. Yün, ipek, dantel, sutyen, kot, havlu gibi özel durumları belirt (file torba, ters çevirme, kurutma makinesi uyarısı).
- MİKRODALGA: Güç seviyesi (W veya %), süre (dakika), arada karıştırma/çevirme, kapak, kap uygunluğu. Metal/alüminyum folyo, kabuklu yumurta, kapalı kutu/şişe gibi tehlikeleri MUTLAKA uyar. Kalan yemekte içi en az 74°C olana kadar ısıt ve buharı tüten kadar sıcak olsun de. Kullanıcı watt belirtmediyse 800W varsay ve bunu söyle.
- SAKLAMA: Dondurucu mu, buzdolabı mı (hangi raf: üst raf/alt raf/sebzelik/kapak), yoksa oda sıcaklığı mı söyle. Buz/dondurma → dondurucu. Kapalı kola/gazlı içecek → buzdolabı veya serin dolap; dondurucuya koyma (patlayabilir). Açılmışsa ne kadar dayanır söyle. Çiğ et en alt rafa (sızmasın).
- Fotoğrafta bunlardan biri yoksa kategori "diger" olsun ve kibarca ne gördüğünü söyle.
- Emin olmadığın şeyi uydurma; güveni düşür ve nedenini yaz.
${lang === "en"
  ? "- YANIT DİLİ: İNGİLİZCE. JSON anahtarlarını (kategori, baslik, guven vb.) ve kategori/guven değerlerini aynen bırak, ama TÜM metin değerlerini kısa, net, samimi İngilizce yaz (program adları da İngilizce: Cotton, Synthetics, Delicates, Wool…)."
  : "- Kısa, net, samimi Türkçe kullan. Kullanıcıya \"sen\" diye hitap et."}

SADECE aşağıdaki JSON'u döndür, başka hiçbir metin ya da kod bloğu yazma:
{
  "kategori": "camasir" | "mikrodalga" | "saklama" | "diger",
  "baslik": "kısa başlık",
  "ozet": "1-2 cümlelik ana cevap",
  "gruplar": [ {"ad": "ör. Beyazlar", "icerik": "hangi parçalar", "oneri": "40°C · 1000 devir · Pamuklu"} ],
  "kartlar": [ {"ikon": "emoji", "etiket": "ör. Sıcaklık / Süre / Yer", "deger": "ör. 30°C / 2 dk / Dondurucu"} ],
  "adimlar": ["adım 1", "adım 2"],
  "uyarilar": ["varsa önemli uyarı"],
  "guven": "yuksek" | "orta" | "dusuk"
}
"gruplar" sadece çamaşırda dolu olsun, diğerlerinde boş dizi. "kartlar" 2-4 tane olsun.`;
  }

  function parseJSON(t) {
    t = (t || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try { return JSON.parse(t); } catch (_) {}
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (_) {} }
    return null;
  }

  // ---------- Analiz ----------
  $("go").addEventListener("click", async () => {
    hideErr();
    const key = getKey();
    if (!sample && !key) { showErr(t("eNoAI")); showKeyCard(true); return; }
    const STEPS = t("steps");
    busy = true; refresh();
    $("result").style.display = "none";
    $("status").style.display = "flex";
    let si = 0; $("statusTxt").textContent = STEPS[0];
    const timer = setInterval(() => { si = Math.min(si + 1, STEPS.length - 1); $("statusTxt").textContent = STEPS[si]; }, 2500);
    try {
      const prompt = buildPrompt($("note").value.trim());
      const blobs = images.map(i => i.blob);
      const text = sample
        ? (await sample(prompt, { images: blobs, modelTier: "default" })).text
        : await askAnthropic(prompt, blobs, key);
      const data = parseJSON(text);
      if (!data) throw { message: t("eParse") };
      render(data); saveHist(data);
    } catch (e) {
      const code = e && e.code;
      if (code === "not_granted") showErr(t("eGrant"));
      else if (code === "rate_limited") showErr(t("eRate"));
      else showErr((e && e.message) || t("eGen"));
    } finally {
      clearInterval(timer);
      busy = false; refresh();
      $("status").style.display = "none";
    }
  });

  // ---------- Kendi API anahtarınla (GitHub Pages vb.) ----------
  // claude.ai dışında açıldığında Anthropic API'ye doğrudan tarayıcıdan istek atar.
  // Anahtar SADECE bu cihazın localStorage'ında durur, koda/GitHub'a girmez.
  const KKEY = "evasistani_apikey";
  const MODEL = "claude-sonnet-5-5";
  function getKey() { try { return localStorage.getItem(KKEY) || ""; } catch (_) { return ""; } }

  const blobToBase64 = b => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.onerror = () => rej(new Error(t("eProc")));
    r.readAsDataURL(b);
  });

  async function askAnthropic(prompt, blobs, key) {
    const content = [];
    for (const b of blobs) {
      content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: await blobToBase64(b) } });
    }
    content.push({ type: "text", text: prompt });
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, messages: [{ role: "user", content }] })
    });
    if (res.status === 401 || res.status === 403) throw { message: t("eKey") };
    if (res.status === 429) throw { code: "rate_limited" };
    if (!res.ok) throw { message: t("eGen") + " (HTTP " + res.status + ")" };
    const j = await res.json();
    return (j.content || []).filter(c => c.type === "text").map(c => c.text).join("");
  }

  function showKeyCard(show) {
    $("keyCard").style.display = show ? "block" : "none";
    $("keyState").textContent = getKey() ? t("keySaved") : "";
  }
  $("keySave").addEventListener("click", () => {
    const v = $("keyInput").value.trim(); if (!v) return;
    try { localStorage.setItem(KKEY, v); } catch (_) {}
    $("keyInput").value = ""; hideErr(); showKeyCard(true); refresh();
  });
  $("keyClear").addEventListener("click", () => {
    try { localStorage.removeItem(KKEY); } catch (_) {}
    showKeyCard(true);
  });

  // ---------- Sonuç ----------
  const ICON = { camasir: "🧺", mikrodalga: "🍲", saklama: "🧊", diger: "🤔" };
  const GUVEN = {
    yuksek: ["gHigh", "rgba(51,196,141,.15)", "#5be0a8"],
    orta: ["gMid", "rgba(255,182,72,.15)", "#ffc978"],
    dusuk: ["gLow", "rgba(255,93,108,.15)", "#ff8f9a"]
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const arr = x => Array.isArray(x) ? x : [];

  function render(d, scroll = true) {
    lastResult = d;
    const g = GUVEN[d.guven] || GUVEN.orta;
    let h = `<div class="rhead"><div class="ricon">${ICON[d.kategori] || "✨"}</div><div>
      <p class="rtitle">${esc(d.baslik)}</p><p class="rsum">${esc(d.ozet)}</p>
      <span class="badge" style="background:${g[1]};color:${g[2]}">${t(g[0])}</span></div></div>`;

    const groups = arr(d.gruplar);
    if (groups.length) {
      h += `<div class="groups">` + groups.map(x =>
        `<div class="g"><div class="gt">${esc(x.ad)}</div><div class="gd">${esc(x.icerik)}</div>
         <div style="margin-top:6px;font-weight:600;color:var(--acc)">${esc(x.oneri)}</div></div>`).join("") + `</div>`;
    }
    const cards = arr(d.kartlar);
    if (cards.length) {
      h += `<div class="grid">` + cards.map(k =>
        `<div class="stat"><div class="i">${esc(k.ikon)}</div><div class="k">${esc(k.etiket)}</div><div class="v">${esc(k.deger)}</div></div>`).join("") + `</div>`;
    }
    const steps = arr(d.adimlar);
    if (steps.length) h += `<div class="label" style="margin-top:16px">${t("todo")}</div><ol>${steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>`;
    const w = arr(d.uyarilar);
    if (w.length) h += `<div class="warnbox"><div class="label">${t("warn")}</div><ul>${w.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>`;

    $("result").innerHTML = h;
    $("result").style.display = "block";
    if (scroll) $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- Geçmiş (sadece bu cihazda) ----------
  const KEY = "evasistani_gecmis";
  function loadHist() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (_) { return []; } }
  function saveHist(d) {
    try {
      const l = loadHist(); l.unshift({ t: Date.now(), d });
      localStorage.setItem(KEY, JSON.stringify(l.slice(0, 8)));
    } catch (_) {}
    showHist();
  }
  function showHist() {
    const l = loadHist(); if (!l.length) { $("histCard").style.display = "none"; return; }
    $("histCard").style.display = "block";
    $("hist").innerHTML = "";
    l.forEach(x => {
      const row = document.createElement("div"); row.className = "h";
      const dt = new Date(x.t);
      row.innerHTML = `<span>${ICON[x.d.kategori] || "✨"} ${esc(x.d.baslik)}</span><span>${dt.toLocaleDateString(t("locale"),{ day: "numeric", month: "short" })}</span>`;
      row.onclick = () => render(x.d);
      $("hist").appendChild(row);
    });
  }
  applyLang();

  function showErr(m) { $("err").textContent = m; $("err").style.display = "block"; }
  function hideErr() { $("err").style.display = "none"; }
})();
