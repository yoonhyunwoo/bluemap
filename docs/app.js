/* bluemap — 미쉐린 서울 지도 */
(function () {
  "use strict";

  var DIST = {
    "3-star":      { label: "3스타",     glyph: "★★★", cls: "star3", color: "#B98A2F", size: 34, z: 500 },
    "2-star":      { label: "2스타",     glyph: "★★",  cls: "star2", color: "#C41E25", size: 30, z: 400 },
    "1-star":      { label: "1스타",     glyph: "★",   cls: "star1", color: "#C41E25", size: 26, z: 300 },
    "bib-gourmand":{ label: "빕 구르망", glyph: "Bib", cls: "bib",   color: "#D2622A", size: 24, z: 200 },
    "selected":    { label: "선정",      glyph: "",    cls: "sel",   color: "#8A8273", size: 18, z: 100 }
  };
  var ORDER = ["3-star", "2-star", "1-star", "bib-gourmand", "selected"];

  var state = { active: {}, query: "", markers: [], data: [], selected: null };
  ORDER.forEach(function (k) { state.active[k] = true; });

  /* ── 지도 ── */
  var map = L.map("map", { zoomControl: true, attributionControl: true })
    .setView([37.5455, 126.99], 12);

  L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19
  }).addTo(map);

  /* ── UI 요소 ── */
  var $ = function (id) { return document.getElementById(id); };
  var sheet = $("sheet"), about = $("about"), status = $("status");

  function closeSheets() {
    sheet.classList.remove("open");
    about.classList.remove("open");
    sheet.setAttribute("aria-hidden", "true");
    about.setAttribute("aria-hidden", "true");
    if (state.selected) { state.selected.classList.remove("active"); state.selected = null; }
  }

  map.on("click", closeSheets);
  $("btn-about").addEventListener("click", function (e) {
    e.stopPropagation();
    var open = about.classList.contains("open");
    closeSheets();
    if (!open) { about.classList.add("open"); about.setAttribute("aria-hidden", "false"); }
  });

  [sheet, about].forEach(function (el) {
    var startY = null;
    el.addEventListener("touchstart", function (e) { startY = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchmove", function (e) {
      if (startY !== null && e.touches[0].clientY - startY > 60) { closeSheets(); startY = null; }
    }, { passive: true });
  });

  /* ── 필터 칩 ── */
  var chipsEl = $("chips");
  ORDER.forEach(function (key, i) {
    var d = DIST[key];
    var b = document.createElement("button");
    b.className = "chip on";
    b.style.setProperty("--i", i);
    b.style.setProperty("--c", d.color);
    b.innerHTML = '<span class="dot"></span>' + d.label;
    b.addEventListener("click", function () {
      state.active[key] = !state.active[key];
      b.classList.toggle("on", state.active[key]);
      render();
    });
    chipsEl.appendChild(b);
  });

  $("search").addEventListener("input", function (e) {
    state.query = e.target.value.trim().toLowerCase();
    render();
  });

  /* ── 내 주변 ── */
  var meMarker = null;
  $("btn-locate").addEventListener("click", function () {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function (pos) {
      var ll = [pos.coords.latitude, pos.coords.longitude];
      if (meMarker) meMarker.remove();
      meMarker = L.circleMarker(ll, {
        radius: 7, color: "#FAF6EF", weight: 2, fillColor: "#2A6FBA", fillOpacity: 1
      }).addTo(map);
      map.setView(ll, 14);
    });
  });

  /* ── 마커 렌더 ── */
  function makeIcon(r) {
    var d = DIST[r.distinction];
    return L.divIcon({
      className: "",
      html: '<div class="medal ' + d.cls + '" style="--mc:' + d.color + '">' + d.glyph + "</div>",
      iconSize: [d.size, d.size],
      iconAnchor: [d.size / 2, d.size / 2]
    });
  }

  function matches(r) {
    if (!state.active[r.distinction]) return false;
    if (!state.query) return true;
    return (r.name + " " + (r.cuisine || "")).toLowerCase().indexOf(state.query) !== -1;
  }

  function openSheet(r, el) {
    about.classList.remove("open");
    if (state.selected) state.selected.classList.remove("active");
    state.selected = el;
    el.classList.add("active");
    var d = DIST[r.distinction];
    var sd = $("sheet-distinction");
    sd.textContent = d.label + (r.distinction.indexOf("star") !== -1 ? " · MICHELIN" : " · MICHELIN GUIDE");
    sd.style.setProperty("--dc", d.color);
    $("sheet-name").textContent = r.name;
    $("sheet-meta").textContent = [r.cuisine, r.price].filter(Boolean).join(" · ");
    $("link-michelin").href = r.url;
    $("link-kakao").href = "https://map.kakao.com/link/to/" +
      encodeURIComponent(r.name) + "," + r.lat + "," + r.lng;
    $("link-naver").href = "https://map.naver.com/p/search/" + encodeURIComponent(r.name);
    sheet.classList.add("open");
    sheet.setAttribute("aria-hidden", "false");
  }

  function render() {
    state.markers.forEach(function (m) { m.remove(); });
    state.markers = [];
    var shown = 0;
    state.data.forEach(function (r) {
      if (!matches(r)) return;
      shown++;
      var d = DIST[r.distinction];
      var m = L.marker([r.lat, r.lng], { icon: makeIcon(r), zIndexOffset: d.z });
      m.on("click", function (e) {
        L.DomEvent.stopPropagation(e);
        openSheet(r, e.target.getElement().firstChild);
      });
      m.addTo(map);
      state.markers.push(m);
    });
    status.textContent = shown + "곳 표시 중 · 전체 " + state.data.length + "곳";
  }

  /* ── 데이터 로드 ── */
  fetch("./data/restaurants.json")
    .then(function (res) { return res.json(); })
    .then(function (json) {
      state.data = json.restaurants;
      $("about-updated").textContent = json.updatedAt;
      render();
    })
    .catch(function () {
      status.textContent = "데이터를 불러오지 못했습니다";
    });

  /* ── 서비스 워커 ── */
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js");
  }
})();
