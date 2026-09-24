/**
 * Ramen: app entry point. Loads the public data, the founder's workspace,
 * and renders the view for the current route.
 */

import { APP_NAME } from "./config.js";
import { demoWorkspace, isEmptyWorkspace } from "./demo.js";
import { el, replace } from "./render.js";
import { parseRoute } from "./router.js";
import { browserStorage, createStore } from "./store.js";
import { today } from "./workspace.js";
import { renderApply } from "./views/apply.js";
import { renderData } from "./views/data.js";
import { renderGrowth } from "./views/growth.js";
import { renderIdeas } from "./views/ideas.js";
import { renderDashboard, renderStage } from "./views/journey.js";
import { renderKit } from "./views/kit.js";
import { renderLibrary } from "./views/library.js";
import { renderLog } from "./views/log.js";
import { renderOpportunities } from "./views/opportunities.js";
import { renderOutreach } from "./views/outreach.js";
import { renderPartner } from "./views/partner.js";
import { renderLead, renderPipeline } from "./views/pipeline.js";
import { renderRadar } from "./views/radar.js";
import { renderToday } from "./views/today.js";
import { renderWeekly } from "./views/weekly.js";

/**
 * @typedef {import("./views/ui.js").App} App
 * @typedef {import("./views/ui.js").AppData} AppData
 */

/** @type {Record<string, {title: string, nav: string, render: (app: App, param: string) => HTMLElement}>} */
const VIEWS = {
  home: { title: "Today", nav: "home", render: (app) => renderToday(app) },
  radar: { title: "Pain radar", nav: "radar", render: (app, param) => renderRadar(app, param) },
  pipeline: { title: "Pipeline", nav: "pipeline", render: (app) => renderPipeline(app) },
  lead: { title: "Person", nav: "pipeline", render: (app, param) => renderLead(app, param) },
  outreach: { title: "Outreach", nav: "outreach", render: (app, param) => renderOutreach(app, param) },
  weekly: { title: "Weekly update", nav: "weekly", render: (app) => renderWeekly(app) },
  partner: { title: "AI partner", nav: "partner", render: (app) => renderPartner(app) },
  journey: { title: "Journey", nav: "journey", render: (app) => renderDashboard(app) },
  stage: { title: "Stage", nav: "journey", render: (app, param) => renderStage(app, param) },
  library: { title: "Library", nav: "library", render: (app) => renderLibrary(app) },
  ideas: { title: "Idea lab", nav: "radar", render: () => renderIdeas() },
  growth: { title: "Growth", nav: "growth", render: (app) => renderGrowth(app) },
  opportunities: { title: "Opportunities", nav: "opportunities", render: (app) => renderOpportunities(app) },
  apply: { title: "Application studio", nav: "apply", render: (app) => renderApply(app) },
  kit: { title: "Agent kit", nav: "kit", render: (app) => renderKit(app) },
  data: { title: "My data", nav: "data", render: (app) => renderData(app) },
  log: { title: "Build log", nav: "", render: (_app, param) => renderLog(param) },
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
  const [journey, resources, questions, opportunities, interview] = await Promise.all([
    fetchData("journey.json"),
    fetchData("resources.index.json"),
    fetchData("yc-questions.json"),
    fetchData("opportunities.index.json"),
    fetchData("yc-interview.json"),
  ]);
  return /** @type {AppData} */ ({ journey, resources, questions, opportunities, interview });
}

/**
 * Mark the active nav link.
 * @param {string} navName
 * @returns {void}
 */
function markNav(navName) {
  for (const anchor of document.querySelectorAll('nav.site-nav a[href^="#"]')) {
    const target = parseRoute(anchor.getAttribute("href") ?? "").name;
    if (target === navName) anchor.setAttribute("aria-current", "page");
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
    if (route.name === "demo") {
      // Load the example founder only into an empty workspace, never over real work.
      if (isEmptyWorkspace(app.ws)) {
        app.ws = demoWorkspace(today());
        app.persist();
      }
      location.replace(route.param === "home" ? "#/" : `#/${route.param}`);
      return;
    }
    const view = VIEWS[route.name] ?? VIEWS.home;
    const scroll = globalThis.scrollY;
    replace(main, view.render(app, route.param));
    document.title = `${view.title} · ${APP_NAME}`;
    markNav(view.nav);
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
