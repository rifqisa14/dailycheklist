
(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);

  const prayers = [
    ["Fajr", "Fajr Prayer"],
    ["Dhuhr", "Dhuhr Prayer"],
    ["Asr", "Asr Prayer"],
    ["Maghrib", "Maghrib Prayer"],
    ["Isha", "Isha Prayer"]
  ];

  const groups = [
    ["Morning", [
      { id: "wake", name: "Wake Up", time: "04:15" },
      { id: "fajr", name: "Fajr Prayer", prayer: "Fajr" },
      { id: "charity", name: "Fajr Charity", time: "04:30" },
      { id: "training", name: "Training", time: "05:00" },
      { id: "shower", name: "Shower", time: "07:00" },
      { id: "breakfast", name: "Breakfast", time: "07:45" }
    ]],
    ["Afternoon", [
      { id: "work", name: "Work", time: "08:00" },
      { id: "lunch", name: "Lunch", time: "12:00" },
      { id: "dhuhr", name: "Dhuhr Prayer", prayer: "Dhuhr" },
      { id: "asr", name: "Asr Prayer", prayer: "Asr" }
    ]],
    ["Night", [
      { id: "maghrib", name: "Maghrib Prayer", prayer: "Maghrib" },
      { id: "dinner", name: "Dinner", time: "19:00" },
      { id: "isha", name: "Isha Prayer", prayer: "Isha" },
      { id: "prepare", name: "Prepare for Tomorrow", time: "19:30" },
      { id: "winddown", name: "Wind Down", time: "20:00" },
      { id: "sleep", name: "Sleep", time: "20:30" }
    ]]
  ];

  const tasks = groups.flatMap(g => g[1]);

  let checks = {};
  let timings = {};
  let label = "";

  const dateKey = () => {
    const d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  };

  // Load checklist
  try {
    const saved = JSON.parse(
      localStorage.getItem("daily-routine-v3") || "{}"
    );

    checks = saved.date === dateKey()
      ? saved.checks || {}
      : {};

    const loc = JSON.parse(
      localStorage.getItem("daily-routine-location") || "null"
    );

    if (loc) label = loc.label || "";
  } catch (e) {
    checks = {};
  }

  function save() {
    localStorage.setItem(
      "daily-routine-v3",
      JSON.stringify({ date: dateKey(), checks })
    );
  }

  function update() {
    const done = tasks.filter(t => checks[t.id]).length;
    const pct = Math.round(done / tasks.length * 100);

    $("#pct").textContent = pct + "%";
    $("#bar").style.width = pct + "%";
    $("#count").textContent =
      `${done} dari ${tasks.length} aktivitas selesai`;
  }

  function renderTasks() {
    const root = $("#tasks");
    root.innerHTML = "";

    groups.forEach(([groupName, items]) => {
      const heading = document.createElement("div");
      heading.className = "section";
      heading.textContent = groupName;
      root.append(heading);

      items.forEach(task => {
        const row = document.createElement("label");
        row.className = "task" + (checks[task.id] ? " done" : "");

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = !!checks[task.id];

        checkbox.onchange = () => {
          checks[task.id] = checkbox.checked;
          save();
          row.classList.toggle("done", checkbox.checked);
          update();
        };

        const name = document.createElement("span");
        name.className = "taskname";
        name.textContent = task.name;

        const time = document.createElement("span");
        time.className = "time";
        time.textContent = task.prayer
          ? (timings[task.prayer] || "Memuat...")
          : task.time;

        row.append(checkbox, name, time);
        root.append(row);
      });
    });

    update();
  }

  function renderPrayer() {
    const root = $("#prayer-list");
    root.innerHTML = "";

    prayers.forEach(([key, name]) => {
      const row = document.createElement("div");
      row.className = "prayer";

      const title = document.createElement("span");
      title.textContent = name;

      const time = document.createElement("b");
      time.textContent = timings[key] || "--:--";

      row.append(title, time);
      root.append(row);
    });

    $("#location-status").textContent =
      label || "Lokasi belum diatur";

    renderTasks();
  }

  async function getTimes(lat, lon, locationLabel) {
    $("#location-status").textContent = "Memuat jadwal...";

    try {
      const url =
        `https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=20`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Server jadwal salat tidak merespons");
      }

      const result = await response.json();

      if (result.code !== 200) {
        throw new Error("Data jadwal tidak valid");
      }

      const data = result.data.timings;

      for (const key of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]) {
        timings[key] = String(data[key]).split(" ")[0].slice(0, 5);
      }

      label = locationLabel;

      localStorage.setItem(
        "daily-routine-location",
        JSON.stringify({ lat, lon, label })
      );

      $("#prayer-info").textContent =
        `Koordinat ${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)} · ` +
        "metode Singapore (20). Cocokkan dengan jadwal resmi masjid/Kemenag setempat bila ada selisih.";

      $("#prayer-message").textContent =
        "Jadwal berhasil diperbarui.";

      renderPrayer();

    } catch (error) {
      $("#location-status").textContent = "Gagal memuat";
      $("#prayer-message").textContent =
        error.message + " — periksa koneksi internet.";
    }
  }

  function locate() {
    if (!navigator.geolocation) {
      $("#prayer-message").textContent =
        "Browser tidak mendukung GPS.";
      return;
    }

    $("#location-status").textContent = "Mencari GPS...";

    navigator.geolocation.getCurrentPosition(
      position => {
        getTimes(
          position.coords.latitude,
          position.coords.longitude,
          `GPS · akurasi ±${Math.round(position.coords.accuracy)} m`
        );
      },
      error => {
        $("#location-status").textContent = "Lokasi gagal";

        const messages = {
          1: "Izin lokasi ditolak. Aktifkan izin lokasi Chrome.",
          2: "Lokasi tidak tersedia. Aktifkan GPS dan coba di area terbuka.",
          3: "GPS timeout. Coba lagi."
        };

        $("#prayer-message").textContent =
          messages[error.code] || "Gagal membaca lokasi.";
      },
      {
        enableHighAccuracy: true,
        timeout: 25000,
        maximumAge: 0
      }
    );
  }

  // Automatically create reset button if missing from index.html
  let resetButton = $("#reset");

  if (!resetButton) {
    const sections = document.querySelectorAll(".card");

    for (const section of sections) {
      const heading = section.querySelector("h2");

      if (heading && heading.textContent.trim() === "Reset checklist") {
        resetButton = document.createElement("button");
        resetButton.id = "reset";
        resetButton.textContent = "Reset Checklist";
        section.append(resetButton);
        break;
      }
    }
  }

  $("#locate").onclick = locate;

  if (resetButton) {
    resetButton.onclick = () => {
      if (confirm("Reset semua checklist hari ini?")) {
        checks = {};
        save();
        renderTasks();
      }
    };
  }

  $("#notify").onclick = async () => {
    if (!("Notification" in window)) {
      alert("Browser tidak mendukung notifikasi.");
      return;
    }

    const permission = await Notification.requestPermission();

    $("#prayer-message").textContent =
      permission === "granted"
        ? "Izin notifikasi aktif. Pengingat hanya berjalan saat halaman aktif."
        : "Izin notifikasi belum diberikan.";
  };

  $("#today").textContent = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date());

  renderPrayer();

  // Restore saved location
  try {
    const oldLocation = JSON.parse(
      localStorage.getItem("daily-routine-location") || "null"
    );

    if (oldLocation) {
      getTimes(
        oldLocation.lat,
        oldLocation.lon,
        oldLocation.label || "Lokasi tersimpan"
      );
    } else {
      locate();
    }
  } catch (e) {
    locate();
  }

  // Register PWA service worker
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(console.error);
    });
  }

})();
resetBtn.textContent = "Reset Today's Checklist";
