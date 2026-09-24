/**
 * Ramen: app entry point. Loads the public data, the founder's workspace,
 * and renders the view for the current route.
 */

import { APP_NAME } from "./config.js";
import { el, replace } from "./render.js";
import { parseRoute } from "./router.js";
import { browserStorage, createStore } from "./store.js";
import { renderAccelerators } from "./views/accelerators.js";
import { renderApply } from "./views/apply.js";
import { renderData } from "./views/data.js";
import { renderGrowth } from "./views/growth.js";
import { renderIdeas } from "./views/ideas.js";
import { renderInterviews } from "./views/interviews.js";
import { renderDashboard, renderStage } from "./views/journey.js";
import { renderKit } from "./views/kit.js";
import { renderLibrary } from "./views/library.js";
import { renderOfficeHours } from "./views/officehours.js";
import { renderWeekly } from "./views/weekly.js";

/**
 * @typedef {import("./views/ui.js").App} App
 * @typedef {import("./views/ui.js").AppData} AppData
 */

/** @type {Record<string, {title: string, render: (app: App, param: string) => HTMLElement}>} */
const VIEWS = {
  home: { title: "Journey", render: (app) => renderDashboard(app) },
  stage: { title: "Stage", render: (app, param) => renderStage(app, param) },
  library: { title: "Library", render: (app) => renderLibrary(app) },
  ideas: { title: "Idea lab", render: () => renderIdeas() },
  "office-hours": { title: "Office hours", render: (app) => renderOfficeHours(app) },
  interviews: { title: "Talk to users", render: (app) => renderInterviews(app) },
  growth: { title: "Growth", render: (app) => renderGrowth(app) },
  weekly: { title: "Weekly check-in", render: (app) => renderWeekly(app) },
  apply: { title: "Application studio", render: (app) => renderApply(app) },
  accelerators: { title: "Accelerators", render: (app) => renderAccelerators(app) },
  kit: { title: "Agent kit", render: (app) => renderKit(app) },
  data: { title: "My data", render: (app) => renderData(app) },
};

/**
 * Fetch one JSON data file from docs/data.
 * @param {string} name
 * @returns {Promise<unknown>}
 */
async function fetchData(name) {
  const response = await fetch(`data/${name}`, { cache: "no-cache", credentials: "omit" });
  if (!response.ok) throw new Error(`Could not load ${name} (HTTP ${response.status}).`);
  return response.json();
}

/**
 * @returns {Promise<AppData>}
 */
async function loadData() {
  const [journey, resources, questions, accelerators] = await Promise.all([
    fetchData("journey.json"),
    fetchData("resources.index.json"),
    fetchData("yc-questions.json"),
    fetchData("accelerators.index.json"),
  ]);
  return /** @type {AppData} */ ({ journey, resources, questions, accelerators });
}

/**
 * Mark the active nav link.
 * @param {string} routeName
 * @returns {void}
 */
function markNav(routeName) {
  for (const anchor of document.querySelectorAll('nav.site-nav a[href^="#"]')) {
    const target = parseRoute(anchor.getAttribute("href") ?? "").name;
    const active = target === routeName || (routeName === "stage" && target === "home");
    if (active) anchor.setAttribute("aria-current", "page");
    else anchor.removeAttribute("aria-current");
  }
}

/**
 * @returns {Promise<void>}
 */
async function boot() {
  const main = document.getElementById("view");
  const banner = document.getElementById("banner");
  if (!main || !banner) return;

  /** @type {AppData} */
  let data;
  try {
    data = await loadData();
  } catch (error) {
    replace(main, el("p", { class: "callout dead" }, error instanceof Error ? error.message : "Could not load Ramen's data.", " Reload the page to try again."));
    return;
  }

  const store = createStore(browserStorage("sessionStorage"), browserStorage("localStorage"));

  /**
   * @param {boolean} keepScroll true for re-renders after an edit
   * @returns {void}
   */
  const render = (keepScroll) => {
    const route = parseRoute(location.hash);
    const view = VIEWS[route.name] ?? VIEWS.home;
    const scroll = globalThis.scrollY;
    replace(main, view.render(app, route.param));
    document.title = `${view.title} · ${APP_NAME}`;
    markNav(route.name);
    if (keepScroll) {
      globalThis.scrollTo(0, scroll);
      return;
    }
    globalThis.scrollTo(0, 0);
    main.querySelector("h1")?.focus({ preventScroll: true });
  };

  /** @type {App} */
  const app = {
    ws: store.loadWorkspace(),
    data,
    store,
    persist() {
      const ok = store.saveWorkspace(app.ws);
      banner.hidden = ok;
      return ok;
    },
    commit() {
      app.persist();
      render(true);
    },
    replaceWorkspace(ws) {
      app.ws = ws;
      app.persist();
      render(false);
    },
  };

  globalThis.addEventListener("hashchange", () => render(false));
  render(true);
}

boot();
