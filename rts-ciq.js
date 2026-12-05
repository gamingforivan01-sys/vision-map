
(async function () {
  "use strict";

  const DATA_URL = "./data/rts-ciq-guide.json";

  const panel = document.querySelector(".panel");
  const destinationInput = document.getElementById("destination");

  if (!panel || !destinationInput) {
    console.error("VISION MAP: Required map elements not found.");
    return;
  }

  const section = document.createElement("section");
  section.id = "rtsCiqModule";
  section.style.cssText = [
    "margin-top:12px",
    "padding-top:10px",
    "border-top:1px solid #ffffff30"
  ].join(";");

  section.innerHTML = `
    <div style="font-size:12px;font-weight:700;color:#e8c36f">
      RTS / CIQ ACCESS GUIDE
    </div>
    <div style="font-size:10px;color:#b9c8d6;margin:5px 0">
      选择车辆类别，查看目的地及通行提示
    </div>
    <select id="rtsVehicle" style="
      width:100%;padding:10px;margin:5px 0;
      border-radius:9px;background:#102237;
      color:white;border:1px solid #8b9aaa66">
    </select>
    <div id="rtsPlaces" style="
      display:grid;grid-template-columns:1fr 1fr;
      gap:6px;margin-top:7px">
    </div>
    <div id="rtsAdvice" style="
      margin-top:9px;padding:9px;
      border-radius:9px;background:#102237;
      color:#dce9f4;font-size:11px;line-height:1.6">
      正在读取 RTS / CIQ 资料…
    </div>
    <div style="font-size:9px;color:#e8c36f;margin-top:7px">
      提示仅供参考。实际通行以官方公告、道路标志及执法人员指示为准。
    </div>
  `;

  const note = panel.querySelector(".note");
  if (note) {
    note.insertAdjacentElement("afterend", section);
  } else {
    panel.appendChild(section);
  }

  const vehicleSelect = section.querySelector("#rtsVehicle");
  const placesBox = section.querySelector("#rtsPlaces");
  const adviceBox = section.querySelector("#rtsAdvice");

  let guide = null;
  let selectedPlace = null;

  function showAdvice(place) {
    if (!place) return;

    selectedPlace = place;

    const vehicle = vehicleSelect.value;
    const vehicleNote =
      place.vehicleNotes?.[vehicle] ||
      "请核实该车辆类别的最新通行安排。";

    adviceBox.textContent =
      place.name + " — " +
      (place.advisory || "") + " " +
      vehicleNote;
  }

  function renderPlaces() {
    placesBox.replaceChildren();

    guide.destinations.forEach(place => {
      const button = document.createElement("button");

      button.type = "button";
      button.textContent = place.name;
      button.style.cssText = `
        padding:9px 5px;
        border-radius:8px;
        border:1px solid #c5a45f88;
        background:#24364a;
        color:#ffe8b2;
        font-size:11px;
      `;

      button.addEventListener("click", () => {
        showAdvice(place);

        destinationInput.value = place.searchQuery;

        if (typeof window.calculateRoute === "function") {
          window.calculateRoute();
        } else {
          adviceBox.textContent +=
            " 地图路线功能暂时无法调用，请检查主地图。";
        }
      });

      placesBox.appendChild(button);
    });
  }

  try {
    const response = await fetch(DATA_URL, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("资料读取失败：" + response.status);
    }

    guide = await response.json();

    guide.vehicleProfiles.forEach(vehicle => {
      const option = document.createElement("option");
      option.value = vehicle.id;
      option.textContent = vehicle.name;
      vehicleSelect.appendChild(option);
    });

    vehicleSelect.addEventListener("change", () => {
      if (selectedPlace) showAdvice(selectedPlace);
    });

    renderPlaces();

    adviceBox.textContent =
      "资料已载入。请选择车辆类别及目的地。";

    console.info("VISION MAP RTS / CIQ module loaded.");

  } catch (error) {
    adviceBox.textContent =
      "RTS / CIQ 资料暂时无法载入：" + error.message;

    console.error(error);
  }
})();
