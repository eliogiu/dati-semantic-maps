const REGIONS_BASE = [
  { code: "13", name: "Abruzzo" },
  { code: "17", name: "Basilicata" },
  { code: "18", name: "Calabria" },
  { code: "15", name: "Campania" },
  { code: "08", name: "Emilia-Romagna" },
  { code: "06", name: "Friuli Venezia Giulia" },
  { code: "12", name: "Lazio" },
  { code: "07", name: "Liguria" },
  { code: "03", name: "Lombardia" },
  { code: "11", name: "Marche" },
  { code: "14", name: "Molise" },
  { code: "01", name: "Piemonte" },
  { code: "16", name: "Puglia" },
  { code: "20", name: "Sardegna" },
  { code: "19", name: "Sicilia" },
  { code: "09", name: "Toscana" },
  { code: "04", name: "Trentino-Alto Adige" },
  { code: "10", name: "Umbria" },
  { code: "02", name: "Valle d'Aosta" },
  { code: "05", name: "Veneto" }
];

const AUTONOMOUS_PROVINCES = [
  { code: "22", name: "Trento" },
  { code: "21", name: "Bolzano" }
];

document.addEventListener("DOMContentLoaded", async () => {
  const [cfgRes, queryRes] = await Promise.all([
    fetch("config/config.json"),
    fetch("config/query.txt")
  ]);

  const config = await cfgRes.json();
  const baseQuery = await queryRes.text();

  document.getElementById("page-title").textContent = config.title;
  document.getElementById("header-title").textContent = config.title;

  const yearSelect = document.getElementById("select-year");
  (config.years || []).forEach((y) => {
    const opt = document.createElement("option");
    opt.value = y;
    opt.textContent = y;
    yearSelect.appendChild(opt);
  });

  const regionSelect = document.getElementById("select-region");
  const regions = [...REGIONS_BASE];
  if (config.includeAutonomousProvinces) {
    const idx = regions.findIndex((r) => r.code === "04");
    regions.splice(idx + 1, 0, ...AUTONOMOUS_PROVINCES);
  }

  const useRegionName = config.regionValueMode === "name";
  regions.forEach((r) => {
    const opt = document.createElement("option");
    opt.value = useRegionName ? r.name : r.code;
    opt.textContent = r.name;
    regionSelect.appendChild(opt);
  });

  const yasqe = new Yasqe(document.getElementById("yasqe"), {
    requestConfig: { endpoint: (config.endpoint && config.endpoint.startsWith("/") ? window.location.origin + config.endpoint : (config.endpoint || window.location.origin + "/sparql")) },
    copyEndpointOnNewTab: false
  });

  const yasr = new Yasr(document.getElementById("yasr"), {
    pluginOrder: ["Geo"],
    selectPlugin: ["Geo"],
    outputPlugins: ["error", "boolean", "Geo"],
    getUsedPrefixes: yasqe.getPrefixesFromQuery,
    drawOutputSelector: false,
    drawDownloadIcon: false,
    persistency: { prefix: false, results: { key: false } }
  });

  yasr.selectPlugin("geo");

  const overlay = document.getElementById("overlay");
  const yasrEl = document.getElementById("yasr");

  yasqe.on("queryResponse", (_yasqe, response, duration) => {
    yasr.setResponse(response, duration);
    overlay.classList.add("d-none");
    yasrEl.classList.remove("d-none");
  });

  function updateQuery() {
    let q = baseQuery;
    const selectedYear = yearSelect.value;
    const selectedRegion = regionSelect.value;

    if (selectedYear && config.defaultYearToken && config.yearTemplate) {
      q = q.replace(config.defaultYearToken, config.yearTemplate.replace("{{YEAR}}", selectedYear));
    }
    if (selectedRegion && config.defaultRegionToken && config.regionTemplate) {
      q = q.replace(config.defaultRegionToken, config.regionTemplate.replace("{{REGION}}", selectedRegion));
    }
    yasqe.setValue(q);
  }

  yearSelect.addEventListener("change", () => {
    yasrEl.classList.add("d-none");
    updateQuery();
  });

  regionSelect.addEventListener("change", () => {
    yasrEl.classList.add("d-none");
    updateQuery();
  });

  document.getElementById("filter-form").addEventListener("submit", (e) => {
    e.preventDefault();
    updateQuery();
    overlay.classList.remove("d-none");
    yasqe.query();
  });

  updateQuery();
});
