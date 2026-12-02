/* Catálogo de taller para la tarjeta Reparación y mantenimiento.
 * Solo amplía su presentación pública. No altera registros administrados, precios ni POS.
 * Cada opción utiliza el contacto WhatsApp vigente de la tarjeta.
 */
(function () {
  "use strict";

  if (typeof window.__UPDOWN_REPAIR_CATALOG_TEARDOWN__ === "function") {
    window.__UPDOWN_REPAIR_CATALOG_TEARDOWN__();
  }

  const DEFAULT_PHONE = "526243554700";
  const catalog = [
    ["Cambio de grip", "Grip replacement"],
    ["Cambio de grip (compra de grip)", "Grip replacement (grip purchase)"],
    ["Cambio de varilla de fierros", "Iron shaft replacement"],
    ["Cambio de varilla de fierros (compra de varilla)", "Iron shaft replacement (shaft purchase)"],
    ["Cambio de varilla de maderas e híbridos", "Wood and hybrid shaft replacement"],
    ["Cambio de varilla de maderas e híbridos (compra de varilla)", "Wood and hybrid shaft replacement (shaft purchase)"],
    ["Cambio de varilla de putter", "Putter shaft replacement"],
    ["Cambio de varilla de putter (comprada en tienda)", "Putter shaft replacement (shaft purchased in store)"],
    ["Cambio de adaptador en driver, maderas e híbridos", "Driver, wood and hybrid adapter replacement"],
    ["Pulido de bastones (por pieza)", "Golf club polishing (per club)"],
    ["Recortar bastones de acero (no incluye instalación de grip)", "Shortening steel-shaft clubs (grip installation not included)"],
    ["Recortar bastones de grafito (no incluye instalación de grip)", "Shortening graphite-shaft clubs (grip installation not included)"],
    ["Alargar bastones de acero (no incluye instalación de grip)", "Lengthening steel-shaft clubs (grip installation not included)"],
    ["Alargar bastones de grafito (no incluye instalación de grip)", "Lengthening graphite-shaft clubs (grip installation not included)"],
    ["Quitar grip para reutilizarlo", "Removing a grip for reuse"],
    ["Quitar y volver a poner el mismo grip", "Removing and reinstalling the same grip"],
    ["Extracción de varilla de acero", "Steel shaft extraction"],
    ["Extracción de varilla de grafito", "Graphite shaft extraction"],
    ["Extracción de varilla rota en cabeza (hosel) (mínimo)", "Broken shaft extraction from clubhead (hosel; minimum charge)"],
    ["Cambio de férula", "Ferrule replacement"],
    ["Ajuste de férula desprendida", "Fixing a loose ferrule"],
    ["Pegado de cabeza suelta", "Reattaching a loose clubhead"],
    ["Extracción de adaptador de varilla", "Shaft adapter removal"],
    ["Restauración de putter (más envío) (mínimo)", "Putter restoration (plus shipping; minimum charge)"]
  ];

  const locale = () =>
    document.documentElement.lang.toLowerCase().startsWith("en") ? "en" : "es";

  // The managed CTA already resolves the office number and, when enabled,
  // the originating advisor's referral. Reuse that number for each item.
  function getContact(card) {
    const candidates = [
      card.querySelector(".uds-service-actions a[href]"),
      document.querySelector("#updown-store .uds-footer [data-general-whatsapp]")
    ];
    for (const link of candidates) {
      if (!link) continue;
      try {
        const url = new URL(link.href, window.location.origin);
        if (url.protocol !== "https:") continue;
        const host = url.hostname.toLowerCase();
        if (!["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(host)) continue;
        const raw = host === "wa.me" ? url.pathname : (url.searchParams.get("phone") || "");
        let phone = raw.replace(/\D/g, "");
        if (phone.length === 10) phone = "52" + phone;
        if (phone.length < 11 || phone.length > 15) continue;
        const previousMessage = url.searchParams.get("text") || "";
        const referral = previousMessage.split("\n\n").find(part =>
          /referencia de|referral \(/i.test(part)
        ) || "";
        return { phone, referral };
      } catch { /* A missing or malformed managed link falls back to the office. */ }
    }
    return { phone: DEFAULT_PHONE, referral: "" };
  }

  function serviceMessage(name, lang, referral) {
    const greeting = lang === "en"
      ? "Hi! I'd like more information about the " + name.toLowerCase() +
        " service for my golf equipment. Could you please share availability and a quote?"
      : "¡Hola! Me gustaría recibir más información sobre el servicio de " +
        name.toLocaleLowerCase("es-MX") +
        " para mi equipo de golf. ¿Podrían orientarme sobre disponibilidad y cotización?";
    return greeting + (referral ? "\n\n" + referral : "");
  }

  function addTextElement(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = value;
    return node;
  }

  function apply() {
    const root = document.getElementById("updown-store");
    if (!root || !root.isConnected) return;
    const card = root.querySelector('#udsServices [data-service-kind="repair"]') ||
      [...root.querySelectorAll("#udsServices [data-service-card]")].find(node =>
        /reparaci[oó]n y mantenimiento|repair and maintenance/i.test(
          node.querySelector(".uds-service-title h3")?.textContent || ""
        )
      );
    if (!card) return; // Honor the admin's visible/hidden service settings.
    const body = card.querySelector(".uds-service-body");
    if (!body) return;

    const lang = locale();
    const contact = getContact(card);
    const catalogSection = document.createElement("section");
    catalogSection.className = "uds-repair-catalog";
    catalogSection.setAttribute("aria-label", lang === "en" ? "Available repair services" : "Servicios de reparación disponibles");

    catalogSection.appendChild(addTextElement(
      "h4", "uds-repair-catalog-title",
      lang === "en" ? "Choose the service you need" : "Selecciona el servicio que necesitas"
    ));
    catalogSection.appendChild(addTextElement(
      "p", "uds-repair-catalog-intro",
      lang === "en"
        ? "Select any service to ask us about it directly on WhatsApp."
        : "Selecciona cualquier servicio para consultarlo directamente por WhatsApp."
    ));

    const grid = document.createElement("div");
    grid.className = "uds-repair-catalog-grid";
    for (const [es, en] of catalog) {
      const name = lang === "en" ? en : es;
      const anchor = document.createElement("a");
      anchor.className = "uds-repair-service-link";
      anchor.href = "https://wa.me/" + contact.phone + "?text=" +
        encodeURIComponent(serviceMessage(name, lang, contact.referral));
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.setAttribute(
        "aria-label",
        lang === "en" ? "Ask on WhatsApp about " + name : "Consultar por WhatsApp: " + name
      );
      anchor.appendChild(addTextElement("span", "uds-repair-service-name", name));
      anchor.appendChild(addTextElement("span", "uds-repair-service-arrow", "↗"));
      grid.appendChild(anchor);
    }
    catalogSection.appendChild(grid);

    const policies = document.createElement("div");
    policies.className = "uds-repair-catalog-conditions";
    policies.appendChild(addTextElement(
      "h5", "uds-repair-conditions-title",
      lang === "en" ? "Service conditions" : "Condiciones del servicio"
    ));
    const policyList = document.createElement("ul");
    const notes = lang === "en"
      ? ["15% discount on labor for 7 or more clubs.", "Urgent services: 25% surcharge."]
      : ["15% de descuento en mano de obra a partir de 7 bastones.", "Servicios urgentes: 25% adicional."];
    notes.forEach(note => {
      const item = document.createElement("li");
      item.textContent = note;
      policyList.appendChild(item);
    });
    policies.appendChild(policyList);
    catalogSection.appendChild(policies);

    const existing = body.querySelector(".uds-repair-catalog");
    const oldPoints = body.querySelector(".uds-service-points");
    if (oldPoints) oldPoints.replaceWith(catalogSection);
    else if (existing) existing.replaceWith(catalogSection);
    else body.insertBefore(
      catalogSection,
      body.querySelector(".uds-service-actions, .uds-service-note")
    );
  }

  const onReady = () => apply();
  window.addEventListener("updown:services-ready", onReady);
  window.addEventListener("updown:language-change", onReady);

  const dispose = () => {
    window.removeEventListener("updown:services-ready", onReady);
    window.removeEventListener("updown:language-change", onReady);
    window.removeEventListener("updown:preview-services-dispose", dispose);
    if (window.__UPDOWN_REPAIR_CATALOG_TEARDOWN__ === dispose) {
      window.__UPDOWN_REPAIR_CATALOG_TEARDOWN__ = null;
    }
  };
  window.__UPDOWN_REPAIR_CATALOG_TEARDOWN__ = dispose;
  window.addEventListener("updown:preview-services-dispose", dispose);
  apply();
})();
