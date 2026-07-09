/* ==========================================================
   FUTURISTIC DISHUB MALANG ROAD CLOSURE SYSTEM
   File: script.js
   ========================================================== */

// Setelah deploy Code.gs sebagai Web App, ganti URL di bawah ini.
const API_URL = "https://script.google.com/macros/s/AKfycbylFCqgExwoJ7TTcclSUfyZB764rAmVq3kuc7M41mU7MkSoQ4nNvvUmblBM5zbHViVZ/exec";

const MALANG_CENTER = [-7.96662, 112.632632];

const el = (id) => document.getElementById(id);

const form = el("formPengajuan");
const submitBtn = el("submitBtn");
const formMessage = el("formMessage");
const navToggle = el("navToggle");
const navMenu = el("navMenu");

const nikInput = el("nik");
const jamMulaiInput = el("jamMulai");
const jamSelesaiInput = el("jamSelesai");

const koordinatRuasInput = el("koordinatRuas");
const panjangRuasMeterInput = el("panjangRuasMeter");
const panjangRuasKmInput = el("panjangRuasKm");
const titikAwalInput = el("titikAwal");
const titikAkhirInput = el("titikAkhir");

const drawingStatusTitle = el("drawingStatusTitle");
const drawingStatus = el("drawingStatus");
const mapRoadInfo = el("mapRoadInfo");

el("year").textContent = new Date().getFullYear();

navToggle.addEventListener("click", () => navMenu.classList.toggle("show"));
navMenu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => navMenu.classList.remove("show"));
});

nikInput.addEventListener("input", (event) => {
  event.target.value = onlyDigits(event.target.value).slice(0, 16);
});

[jamMulaiInput, jamSelesaiInput].forEach((input) => {
  input.addEventListener("input", (event) => {
    let value = event.target.value.replace(/\D/g, "").slice(0, 4);
    if (value.length >= 3) value = value.slice(0, 2) + "." + value.slice(2);
    event.target.value = value;
  });
});

/* =====================
   MAP
   ===================== */

const map = L.map("map", {
  zoomControl: true,
  scrollWheelZoom: true
}).setView(MALANG_CENTER, 13);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 20,
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const drawnItems = new L.FeatureGroup();
map.addLayer(drawnItems);

const drawControl = new L.Control.Draw({
  position: "topleft",
  draw: {
    polyline: {
      shapeOptions: {
        color: "#ff3347",
        weight: 8,
        opacity: 0.96,
        lineCap: "round",
        lineJoin: "round"
      },
      metric: true,
      feet: false
    },
    polygon: false,
    rectangle: false,
    circle: false,
    circlemarker: false,
    marker: false
  },
  edit: {
    featureGroup: drawnItems,
    edit: true,
    remove: true
  }
});

map.addControl(drawControl);

L.circleMarker(MALANG_CENTER, {
  radius: 7,
  color: "#ffffff",
  weight: 3,
  fillColor: "#00d5ff",
  fillOpacity: 1
})
  .addTo(map)
  .bindTooltip("Pusat Kota Malang");

map.on(L.Draw.Event.CREATED, (event) => {
  drawnItems.clearLayers();

  const layer = event.layer;
  layer.setStyle({
    color: "#ff3347",
    weight: 8,
    opacity: 0.96,
    lineCap: "round",
    lineJoin: "round"
  });

  drawnItems.addLayer(layer);
  updateRoadDrawingData();
});

map.on(L.Draw.Event.EDITED, updateRoadDrawingData);
map.on(L.Draw.Event.DELETED, updateRoadDrawingData);

el("btnClearRoad").addEventListener("click", () => {
  drawnItems.clearLayers();
  updateRoadDrawingData();
});

el("btnFocusMalang").addEventListener("click", () => {
  map.setView(MALANG_CENTER, 13);
});

function getDrawnRoadLayer() {
  let selectedLayer = null;
  drawnItems.eachLayer((layer) => {
    selectedLayer = layer;
  });
  return selectedLayer;
}

function updateRoadDrawingData() {
  const layer = getDrawnRoadLayer();

  if (!layer) {
    koordinatRuasInput.value = "";
    panjangRuasMeterInput.value = "";
    panjangRuasKmInput.value = "";
    titikAwalInput.value = "";
    titikAkhirInput.value = "";
    drawingStatusTitle.textContent = "Belum Ada Garis";
    drawingStatus.textContent = "Silakan gambar ruas jalan pada peta di sebelah kanan.";
    mapRoadInfo.textContent = "Belum ada ruas yang ditandai.";
    return;
  }

  const latLngs = layer.getLatLngs();

  const coordinates = latLngs.map((point) => [
    Number(point.lat.toFixed(6)),
    Number(point.lng.toFixed(6))
  ]);

  const lengthMeters = calculatePolylineLength(latLngs);
  const lengthKm = lengthMeters / 1000;
  const readableLength = formatMeters(lengthMeters);

  const startPoint = coordinates[0];
  const endPoint = coordinates[coordinates.length - 1];

  koordinatRuasInput.value = JSON.stringify(coordinates);
  panjangRuasMeterInput.value = String(Math.round(lengthMeters));
  panjangRuasKmInput.value = lengthKm.toFixed(2);
  titikAwalInput.value = JSON.stringify(startPoint);
  titikAkhirInput.value = JSON.stringify(endPoint);

  drawingStatusTitle.textContent = "Ruas Jalan Sudah Ditandai";
  drawingStatus.textContent = `Jumlah titik: ${coordinates.length}. Perkiraan panjang: ${readableLength}.`;
  mapRoadInfo.textContent = `Ruas merah dibuat dengan ${coordinates.length} titik. Titik awal ${startPoint.join(", ")} dan titik akhir ${endPoint.join(", ")}. Panjang ± ${readableLength}.`;
}

function calculatePolylineLength(latLngs) {
  let total = 0;
  for (let i = 1; i < latLngs.length; i++) {
    total += map.distance(latLngs[i - 1], latLngs[i]);
  }
  return total;
}

function formatMeters(value) {
  if (!value) return "0 meter";
  if (value >= 1000) return `${(value / 1000).toFixed(2)} km`;
  return `${Math.round(value)} meter`;
}

/* =====================
   FORM
   ===================== */

function buildPayload() {
  const durasiPerkiraan = calculateDurationText(
    el("tanggalMulai").value,
    el("jamMulai").value,
    el("tanggalSelesai").value,
    el("jamSelesai").value
  );

  return {
    nama: el("nama").value.trim(),
    nik: el("nik").value.trim(),
    email: el("email").value.trim().toLowerCase(),
    noHp: el("noHp").value.trim(),
    alamat: el("alamat").value.trim(),
    kecamatan: el("kecamatan").value.trim(),
    kelurahan: el("kelurahan").value.trim(),

    namaKegiatan: el("namaKegiatan").value.trim(),
    penyelenggara: el("penyelenggara").value.trim(),
    jenisKegiatan: el("jenisKegiatan").value,
    perkiraanPeserta: el("perkiraanPeserta").value,
    prioritas: el("prioritas").value || "Normal",

    tanggalMulai: el("tanggalMulai").value,
    jamMulai: el("jamMulai").value,
    tanggalSelesai: el("tanggalSelesai").value,
    jamSelesai: el("jamSelesai").value,
    durasiPerkiraan,

    lokasiPatokan: el("lokasiPatokan").value.trim(),
    alasan: el("alasan").value.trim(),
    rencanaPengalihanArus: el("rencanaPengalihanArus").value.trim(),
    linkSurat: el("linkSurat").value.trim(),
    catatanTambahan: el("catatanTambahan").value.trim(),

    metodePenandaan: "Manual",
    koordinatRuas: koordinatRuasInput.value,
    titikAwal: titikAwalInput.value,
    titikAkhir: titikAkhirInput.value,
    panjangRuasMeter: panjangRuasMeterInput.value,
    panjangRuasKm: panjangRuasKmInput.value,

    persetujuanData: el("persetujuan").checked ? "Ya" : "",
    userAgent: navigator.userAgent
  };
}

function validateForm(payload) {
  if (!payload.nama) return "Nama lengkap wajib diisi.";
  if (!/^\d{16}$/.test(payload.nik)) return "NIK harus berisi tepat 16 digit angka.";
  if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return "Format email pemohon tidak valid.";
  if (!payload.noHp) return "Nomor HP wajib diisi.";
  if (!payload.alamat) return "Alamat pemohon wajib diisi.";
  if (!payload.namaKegiatan) return "Nama kegiatan wajib diisi.";
  if (!payload.jenisKegiatan) return "Jenis kegiatan wajib dipilih.";
  if (!payload.tanggalMulai) return "Tanggal mulai wajib diisi.";
  if (!payload.tanggalSelesai) return "Tanggal selesai wajib diisi.";

  if (!isValidJam24(payload.jamMulai)) return "Format jam mulai tidak valid. Gunakan format 24 jam, contoh 19.00";
  if (!isValidJam24(payload.jamSelesai)) return "Format jam selesai tidak valid. Gunakan format 24 jam, contoh 21.30";

  if (!isEndAfterStart(payload.tanggalMulai, payload.jamMulai, payload.tanggalSelesai, payload.jamSelesai)) {
    return "Tanggal/jam selesai harus lebih besar daripada tanggal/jam mulai.";
  }

  if (!payload.lokasiPatokan) return "Lokasi atau patokan ruas jalan wajib diisi.";
  if (!payload.alasan) return "Alasan penutupan wajib diisi.";
  if (!payload.koordinatRuas) return "Silakan tandai ruas jalan pada peta terlebih dahulu.";
  if (!payload.persetujuanData) return "Persetujuan data wajib dicentang.";

  return "";
}

function isValidJam24(value) {
  return /^([01]\d|2[0-3])\.[0-5]\d$/.test(value);
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(".").map(Number);
  return hours * 60 + minutes;
}

function parseDateTime(dateValue, timeValue) {
  const [hours, minutes] = timeValue.split(".").map(Number);
  const date = new Date(`${dateValue}T00:00:00`);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function isEndAfterStart(startDate, startTime, endDate, endTime) {
  return parseDateTime(endDate, endTime).getTime() > parseDateTime(startDate, startTime).getTime();
}

function calculateDurationText(startDate, startTime, endDate, endTime) {
  if (!startDate || !startTime || !endDate || !endTime) return "";
  if (!isValidJam24(startTime) || !isValidJam24(endTime)) return "";

  const start = parseDateTime(startDate, startTime);
  const end = parseDateTime(endDate, endTime);
  const diff = end.getTime() - start.getTime();

  if (diff <= 0) return "";

  const totalMinutes = Math.round(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours && minutes) return `${hours} jam ${minutes} menit`;
  if (hours) return `${hours} jam`;
  return `${minutes} menit`;
}

function onlyDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

function setMessage(type, text) {
  formMessage.className = `form-message show ${type}`;
  formMessage.textContent = text;
}

function clearMessage() {
  formMessage.className = "form-message";
  formMessage.textContent = "";
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  submitBtn.textContent = isLoading ? "Mengirim Pengajuan..." : "Kirim Pengajuan";
}

function resetAfterSuccess() {
  form.reset();
  drawnItems.clearLayers();
  updateRoadDrawingData();
  map.setView(MALANG_CENTER, 13);
}

function submitViaGoogleScriptRun(payload) {
  google.script.run
    .withSuccessHandler((response) => {
      setLoading(false);

      if (response && response.success) {
        setMessage("success", `${response.message} ID Pengajuan: ${response.idPengajuan}`);
        resetAfterSuccess();
      } else {
        setMessage("error", response ? response.message : "Pengajuan gagal dikirim.");
      }
    })
    .withFailureHandler((error) => {
      setLoading(false);
      setMessage("error", "Pengajuan gagal dikirim: " + error.message);
    })
    .submitApplication(payload);
}

function submitViaFetch(payload) {
  if (!API_URL || API_URL === "ISI_URL_WEB_APP_APPS_SCRIPT_KAMU") {
    setLoading(false);
    setMessage("error", "API_URL belum diisi. Ganti API_URL di script.js dengan URL Web App Google Apps Script.");
    return;
  }

  fetch(API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },
    body: JSON.stringify(payload)
  })
    .then(() => {
      setLoading(false);
      setMessage("success", "Pengajuan berhasil dikirim. Silakan cek email pemohon untuk konfirmasi.");
      resetAfterSuccess();
    })
    .catch((error) => {
      setLoading(false);
      setMessage("error", "Pengajuan gagal dikirim: " + error.message);
    });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearMessage();
  updateRoadDrawingData();

  const payload = buildPayload();
  const validationMessage = validateForm(payload);

  if (validationMessage) {
    setMessage("error", validationMessage);
    return;
  }

  setLoading(true);

  const canUseGoogleScriptRun =
    window.google &&
    google.script &&
    google.script.run &&
    typeof google.script.run.submitApplication === "function";

  if (canUseGoogleScriptRun) {
    submitViaGoogleScriptRun(payload);
    return;
  }

  submitViaFetch(payload);
});
