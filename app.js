const { opportunities: sampleOpportunities, candidates } = window.TradeConnectData;

const isStoredOpportunity = (item) => item && typeof item === "object" && !Array.isArray(item) &&
  ["id", "title", "business", "type", "trade", "location", "duration", "description"]
    .every((key) => typeof item[key] === "string" && item[key].trim() !== "");

function readStoredArray(key, isValidItem) {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch (error) {
    console.warn(`Unable to read TradeConnect data from browser storage (${key}).`, error);
    return [];
  }
  if (raw === null) return [];

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    console.warn(`Ignoring malformed TradeConnect browser data (${key}).`, error);
    return [];
  }
  if (!Array.isArray(parsed)) {
    console.warn(`Ignoring TradeConnect browser data with an unexpected structure (${key}).`);
    return [];
  }

  const validItems = parsed.filter(isValidItem);
  if (validItems.length !== parsed.length) {
    console.warn(`Ignoring invalid entries in TradeConnect browser data (${key}).`);
  }
  return validItems;
}

const customOpportunities = readStoredArray("tradeconnect-opportunities", isStoredOpportunity)
  .map((item) => ({ ...item, image: "assets/construction.svg" }));
const opportunities = [...customOpportunities, ...sampleOpportunities];
const saved = new Set(readStoredArray("tradeconnect-saved", (item) => typeof item === "string" && item.length > 0));
const applied = new Set(readStoredArray("tradeconnect-applied", (item) => typeof item === "string" && item.length > 0));
let showSavedOnly = false;
let currentApplicationId = null;
let selectedOpportunityId = null;
let toastTimeout;

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

function persist() {
  try {
    localStorage.setItem("tradeconnect-saved", JSON.stringify([...saved]));
    localStorage.setItem("tradeconnect-applied", JSON.stringify([...applied]));
    localStorage.setItem("tradeconnect-opportunities", JSON.stringify(customOpportunities));
    return true;
  } catch (error) {
    console.error("Unable to save TradeConnect changes to browser storage.", error);
    return false;
  }
}
const opportunityCard = (item) => `
  <article class="opportunity-card">
    <div class="opportunity-image" style="background-image:linear-gradient(180deg,transparent 45%,#0B263D99),url('${escapeHTML(item.image || "assets/construction.svg")}')">
      <span class="type-tag">${escapeHTML(item.type)}</span>
      <button class="save-button ${saved.has(item.id) ? "saved" : ""}" data-save="${escapeHTML(item.id)}" aria-label="${saved.has(item.id) ? "Remove saved opportunity" : "Save opportunity"}" aria-pressed="${saved.has(item.id)}">${saved.has(item.id) ? "♥" : "♡"}</button>
      <span class="card-image-caption">${escapeHTML(item.trade.toUpperCase())} · ${escapeHTML(item.location.toUpperCase())}</span>
    </div>
    <div class="opportunity-info">
      <div class="company-line"><span class="company-mark">${escapeHTML(item.business.charAt(0))}</span>${escapeHTML(item.business)}</div>
      <h3>${escapeHTML(item.title)}</h3>
      <div class="opportunity-meta"><span>⌖ ${escapeHTML(item.location)}</span><span>◷ ${escapeHTML(item.duration)}</span></div>
      <div class="opportunity-footer"><span>${escapeHTML(item.trade)} · ${escapeHTML(item.type)}</span><button class="apply-button" data-apply="${escapeHTML(item.id)}">${applied.has(item.id) ? "Applied ✓" : "Learn more →"}</button></div>
    </div>
  </article>`;

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("visible"), 3000);
}

function renderOpportunities() {
  const query = document.querySelector("#search-input").value.trim().toLowerCase();
  const type = document.querySelector("#type-filter").value;
  const location = document.querySelector("#location-filter").value;
  const matches = opportunities.filter((item) => {
    const text = `${item.title} ${item.business} ${item.trade} ${item.location} ${item.type} ${item.description}`.toLowerCase();
    return (!query || text.includes(query)) && (type === "all" || item.type === type) &&
      (location === "all" || item.location === location) && (!showSavedOnly || saved.has(item.id));
  });
  document.querySelector("#market-list").innerHTML = matches.map(opportunityCard).join("");
  document.querySelector("#results-count").textContent = `${matches.length} ${matches.length === 1 ? "opportunity" : "opportunities"}`;
  document.querySelector("#empty-state").classList.toggle("hidden", matches.length !== 0);
  document.querySelector("#market-list").classList.toggle("hidden", matches.length === 0);
  updateDashboard();
}

function updateDashboard() {
  const savedItems = opportunities.filter((item) => saved.has(item.id));
  const appliedItems = opportunities.filter((item) => applied.has(item.id));
  document.querySelector("#saved-count").textContent = savedItems.length;
  document.querySelector("#applied-count").textContent = appliedItems.length;
  document.querySelector("#available-count").textContent = opportunities.length;
  document.querySelector("#student-saved-list").innerHTML = savedItems.length ? savedItems.map((item) => `
    <div class="saved-row"><img class="saved-thumb" src="${escapeHTML(item.image || "assets/construction.svg")}" alt=""><div><b>${escapeHTML(item.title)}</b><small>${escapeHTML(item.business)} · ${escapeHTML(item.location)}</small></div><button class="apply-button" data-apply="${escapeHTML(item.id)}">${applied.has(item.id) ? "Applied ✓" : "View →"}</button></div>`).join("") :
    '<div class="saved-empty">Your saved opportunities will show up here.<br>Save something that catches your eye.</div>';
  document.querySelector("#student-application-list").innerHTML = appliedItems.length ? appliedItems.map((item) => `
    <div class="saved-row"><img class="saved-thumb" src="${escapeHTML(item.image || "assets/construction.svg")}" alt=""><div><b>${escapeHTML(item.title)}</b><small>${escapeHTML(item.business)} · Practice application recorded</small></div><button class="apply-button" data-review="${escapeHTML(item.id)}">Review →</button></div>`).join("") :
    '<div class="saved-empty">You haven’t sent a practice application yet.<br>Choose an opportunity to get started. Nothing is sent to a real business.<br><button class="button button-outline" data-view="opportunities">Browse opportunities →</button></div>';
}

function showView(viewId, { scroll = true } = {}) {
  const target = document.getElementById(viewId);
  if (!target) return;
  document.querySelectorAll(".page-view").forEach((view) => view.classList.toggle("active", view === target));
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === viewId));
  document.querySelector("#main-nav").classList.remove("open");
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  document.querySelector("#menu-toggle").setAttribute("aria-label", "Open navigation");
  if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
  if (viewId === "opportunities") renderOpportunities();
}

function handleJourneyAction(action) {
  if (action === "opportunities") {
    showView("opportunities");
    return;
  }
  if (action === "send-note") {
    if (currentApplicationId && opportunities.some((item) => item.id === currentApplicationId)) {
      openApplication(currentApplicationId);
      return;
    }
    currentApplicationId = null;
    showView("opportunities");
    showToast("Choose an opportunity from the marketplace first, then return here to send a practice note.");
    return;
  }
  if (action === "applications") {
    showView("student", { scroll: false });
    const applicationPanel = document.querySelector("#practice-applications");
    applicationPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    applicationPanel.focus({ preventScroll: true });
  }
}

function toggleSaved(id) {
  if (saved.has(id)) {
    saved.delete(id);
    showToast("Removed from your saved opportunities.");
  } else {
    saved.add(id);
    showToast("Saved for later. Find it in your student hub.");
  }
  if (!persist()) showToast("This change is available for this session but could not be saved in browser storage.");
  renderOpportunities();
  document.querySelector("#featured-list").innerHTML = opportunities.slice(0, 3).map(opportunityCard).join("");
}

function openApplication(id, { review = false } = {}) {
  const item = opportunities.find((opportunity) => opportunity.id === id);
  if (!item) return;
  currentApplicationId = id;
  selectedOpportunityId = id;
  document.querySelector("#apply-title").textContent = item.title;
  document.querySelector("#apply-description").textContent = review
    ? `${item.business} · ${item.location}. Your practice application is recorded for this fictional opportunity.`
    : `${item.business} · ${item.location}. ${item.description}`;
  const submitButton = document.querySelector("#send-application");
  submitButton.disabled = review;
  submitButton.innerHTML = review
    ? "Practice application recorded ✓"
    : 'Simulate practice application <span>→</span>';
  document.querySelector("#apply-dialog").showModal();
}

function updateSimulator() {
  const students = Number(document.querySelector("#student-slider").value);
  const employers = Number(document.querySelector("#employer-slider").value);
  const connections = students * employers;
  const formatted = new Intl.NumberFormat("en-US").format(connections);
  document.querySelector("#student-value").textContent = students;
  document.querySelector("#employer-value").textContent = employers;
  document.querySelector("#student-result").textContent = students;
  document.querySelector("#employer-result").textContent = employers;
  document.querySelector("#connections-result").textContent = formatted;
  document.querySelector("#potential-value").textContent = formatted;
  const count = Math.min(24, Math.max(5, Math.round(Math.sqrt(connections) / 5)));
  document.querySelector("#connection-visual").innerHTML = Array.from({ length: count }, () => "<span></span>").join("");
}

function renderLocationOptions() {
  const filter = document.querySelector("#location-filter");
  const currentLocation = filter.value;
  const locations = [...new Set(opportunities.map((item) => item.location))].sort();
  filter.innerHTML = '<option value="all">All locations</option>' +
    locations.map((location) => `<option value="${escapeHTML(location)}">${escapeHTML(location)}</option>`).join("");
  if (locations.includes(currentLocation)) filter.value = currentLocation;
}

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) showView(viewButton.dataset.view);
  const journeyButton = event.target.closest("[data-journey-action]");
  if (journeyButton) handleJourneyAction(journeyButton.dataset.journeyAction);
  const reviewButton = event.target.closest("[data-review]");
  if (reviewButton) openApplication(reviewButton.dataset.review, { review: true });
  const saveButton = event.target.closest("[data-save]");
  if (saveButton) toggleSaved(saveButton.dataset.save);
  const applyButton = event.target.closest("[data-apply]");
  if (applyButton) openApplication(applyButton.dataset.apply);
  const contactButton = event.target.closest("[data-contact]");
  if (contactButton) showToast("This is a fictional student profile in a prototype preview.");
});

document.querySelector("#menu-toggle").addEventListener("click", (event) => {
  const nav = document.querySelector("#main-nav");
  const open = nav.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
  event.currentTarget.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
});
["#search-input", "#type-filter", "#location-filter"].forEach((selector) => {
  document.querySelector(selector).addEventListener(selector === "#search-input" ? "input" : "change", renderOpportunities);
});
document.querySelector("#saved-filter").addEventListener("click", (event) => {
  showSavedOnly = !showSavedOnly;
  event.currentTarget.classList.toggle("is-active", showSavedOnly);
  renderOpportunities();
});
document.querySelector("#clear-filters").addEventListener("click", () => {
  document.querySelector("#search-input").value = "";
  document.querySelector("#type-filter").value = "all";
  document.querySelector("#location-filter").value = "all";
  showSavedOnly = false;
  document.querySelector("#saved-filter").classList.remove("is-active");
  renderOpportunities();
});
document.querySelector("#send-application").addEventListener("click", () => {
  if (!currentApplicationId) return;
  applied.add(currentApplicationId);
  const savedToStorage = persist();
  document.querySelector("#apply-dialog").close();
  renderOpportunities();
  showToast(savedToStorage
    ? "Practice application recorded in this browser. No real application was sent."
    : "Practice application recorded for this session only. No real application was sent.");
});
document.querySelector("#open-post-form").addEventListener("click", () => document.querySelector("#post-dialog").showModal());
document.querySelector("#post-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const type = document.querySelector("#post-type").value;
  const custom = {
    id: `community-${Date.now()}`,
    title: document.querySelector("#post-title").value.trim(),
    business: document.querySelector("#post-business").value.trim(),
    location: document.querySelector("#post-location").value.trim(),
    type,
    trade: "Local trades",
    duration: document.querySelector("#post-duration").value.trim(),
    image: "assets/construction.svg",
    description: document.querySelector("#post-description").value.trim()
  };
  customOpportunities.unshift(custom);
  opportunities.unshift(custom);
  const savedToStorage = persist();
  document.querySelector("#post-form").reset();
  document.querySelector("#post-dialog").close();
  renderLocationOptions();
  document.querySelector("#featured-list").innerHTML = opportunities.slice(0, 3).map(opportunityCard).join("");
  updateDashboard();
  showToast(savedToStorage
    ? "Fictional opportunity preview added and saved in this browser."
    : "Fictional opportunity preview added for this session only.");
});
document.querySelector("#student-slider").addEventListener("input", updateSimulator);
document.querySelector("#employer-slider").addEventListener("input", updateSimulator);

document.querySelector("#featured-list").innerHTML = opportunities.slice(0, 3).map(opportunityCard).join("");
document.querySelector("#candidate-list").innerHTML = candidates.map((candidate) => `
  <article class="candidate-card"><div class="candidate-top"><div class="candidate-avatar">${escapeHTML(candidate.initials)}</div><div><h3>${escapeHTML(candidate.name)}</h3><span>${escapeHTML(candidate.year)}</span></div></div><p>${escapeHTML(candidate.bio)}</p><div class="interest-tags">${candidate.interests.map((interest) => `<span>${escapeHTML(interest)}</span>`).join("")}</div><button class="candidate-contact" data-contact="${escapeHTML(candidate.initials)}">View student preview ↗</button></article>`).join("");
renderLocationOptions();
updateDashboard();
updateSimulator();
