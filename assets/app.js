/* ==========================================================================
   All Season Roofing Contractor - Navigation, Florida Calculators, Gallery & Forms
   Pompano Beach, FL | Zero-dependency Vanilla JS
   ========================================================================== */

(() => {
  "use strict";

  // Conditional Popover polyfill fallback only when native Popover is missing
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    const s = document.createElement("script");
    s.src = "https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js";
    s.defer = true;
    document.head.appendChild(s);
  }

  // --------------------------------------------------------------------------
  // 1. Responsive Navbar (Measure-before-collapse + accessible popover)
  // --------------------------------------------------------------------------
  const header = document.querySelector(".site-header");
  const inner = header ? header.querySelector(".header-inner") : null;
  const menu = document.getElementById("site-menu");
  const dropdownItems = menu ? Array.from(menu.querySelectorAll(".nav-dropdown")) : [];
  let lastCollapsedWidth = 0;

  function syncNavLayout() {
    if (!header || !inner || !menu) return;
    const currentWidth = header.clientWidth;
    if (!header.classList.contains("is-wide") && lastCollapsedWidth && currentWidth <= lastCollapsedWidth) {
      return;
    }

    const wasOpen = menu.matches(":popover-open, .\\:popover-open");
    header.classList.add("is-measuring");
    header.classList.add("is-wide");
    menu.removeAttribute("popover");

    dropdownItems.forEach((li) => {
      const sub = li.querySelector(".dropdown-list");
      const trig = li.querySelector(".dropdown-trigger");
      if (sub) {
        sub.setAttribute("popover", "auto");
        sub.hidden = false;
      }
      if (trig) trig.setAttribute("aria-expanded", "false");
    });

    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;

    if (!fitsInline) {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      lastCollapsedWidth = currentWidth;
      dropdownItems.forEach((li) => {
        const sub = li.querySelector(".dropdown-list");
        const trig = li.querySelector(".dropdown-trigger");
        if (sub) {
          sub.removeAttribute("popover");
          sub.hidden = true;
        }
        if (trig) trig.setAttribute("aria-expanded", "false");
      });
      if (wasOpen && typeof menu.showPopover === "function") {
        try {
          menu.showPopover();
        } catch (_) {
          // Ignore if polyfill still loading
        }
      }
    } else {
      lastCollapsedWidth = 0;
    }

    requestAnimationFrame(() => header.classList.remove("is-measuring"));
  }

  if (header && inner && menu) {
    dropdownItems.forEach((li) => {
      const trig = li.querySelector(".dropdown-trigger");
      const sub = li.querySelector(".dropdown-list");
      if (!trig || !sub) return;

      trig.addEventListener("click", () => {
        if (header.classList.contains("is-wide")) return;
        const expanded = trig.getAttribute("aria-expanded") === "true";
        trig.setAttribute("aria-expanded", String(!expanded));
        sub.hidden = expanded;
      });

      sub.addEventListener("toggle", (ev) => {
        if (!header.classList.contains("is-wide")) return;
        const open = ev.newState === "open";
        trig.setAttribute("aria-expanded", String(open));

        if (open && !CSS.supports("position-area", "block-end")) {
          const tRect = trig.getBoundingClientRect();
          const sRect = sub.getBoundingClientRect();
          let top = tRect.bottom + 8;
          if (top + sRect.height > window.innerHeight) {
            top = Math.max(8, tRect.top - sRect.height - 8);
          }
          const left = Math.max(8, Math.min(tRect.left, window.innerWidth - sRect.width - 8));
          sub.style.top = `${top}px`;
          sub.style.left = `${left}px`;
        }
      });

      let hoverPreview = false;
      li.addEventListener("pointerenter", (ev) => {
        if (!header.classList.contains("is-wide")) return;
        if (!window.matchMedia("(hover: hover)").matches || ev.pointerType === "touch") return;
        if (!sub.matches(":popover-open, .\\:popover-open") && typeof sub.showPopover === "function") {
          try {
            sub.showPopover({ source: trig });
            hoverPreview = true;
          } catch (_) {
            // Ignore
          }
        }
      });

      li.addEventListener("pointerleave", () => {
        if (hoverPreview && typeof sub.hidePopover === "function") {
          try {
            sub.hidePopover();
          } catch (_) {
            // Ignore
          }
          hoverPreview = false;
        }
      });

      trig.addEventListener("click", (ev) => {
        if (header.classList.contains("is-wide") && hoverPreview) {
          hoverPreview = false;
          ev.preventDefault();
        }
      });

      li.addEventListener("focusout", (ev) => {
        if (!header.classList.contains("is-wide")) return;
        if (ev.relatedTarget && !li.contains(ev.relatedTarget) && typeof sub.hidePopover === "function") {
          try {
            sub.hidePopover();
          } catch (_) {
            // Ignore
          }
        }
      });
    });

    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(syncNavLayout);
      ro.observe(header);
      ro.observe(menu);
    }
    window.addEventListener("load", syncNavLayout);
    syncNavLayout();
  }

  // --------------------------------------------------------------------------
  // 2. Formatting Helpers
  // --------------------------------------------------------------------------
  const fmtUSD = (val) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(Math.round(val));

  const fmtNum = (val, decimals = 1) =>
    new Intl.NumberFormat("en-US", {
      maximumFractionDigits: decimals,
    }).format(val);

  // --------------------------------------------------------------------------
  // 3. Gallery Category Filter
  // --------------------------------------------------------------------------
  const filterBtns = document.querySelectorAll(".filter-btn[data-filter]");
  const galleryItems = document.querySelectorAll(".gallery-card[data-category]");
  if (filterBtns.length && galleryItems.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filter = btn.getAttribute("data-filter") || "all";
        filterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        galleryItems.forEach((item) => {
          const cat = item.getAttribute("data-category") || "";
          item.hidden = filter !== "all" && !cat.split(" ").includes(filter);
        });
      });
    });
  }

  // --------------------------------------------------------------------------
  // 4. Calculator 1: South Florida Roof Replacement & Repair Cost Estimator
  // --------------------------------------------------------------------------
  const roofCalc = document.getElementById("roof-cost-calculator");
  if (roofCalc) {
    const updateRoofCost = () => {
      const propType = roofCalc.querySelector("#rc-property").value;
      const service = roofCalc.querySelector("#rc-service").value;
      const sqft = Math.max(400, Number(roofCalc.querySelector("#rc-sqft").value) || 2000);
      const pitchMult = Number(roofCalc.querySelector("#rc-pitch").value) || 1.12;
      const storiesMult = Number(roofCalc.querySelector("#rc-stories").value) || 1.0;
      const tearoffLayers = Number(roofCalc.querySelector("#rc-tearoff").value) || 1;
      const areaMult = Number(roofCalc.querySelector("#rc-region").value) || 1.0;

      // Illustrative South Florida / Broward County installed ranges per roofing square (100 sq ft)
      const baseRates = {
        shingle: [520, 740],
        tile: [1150, 1750],
        metal: [1100, 1650],
        stone_metal: [1200, 1800],
        tpo: [780, 1180],
        flat: [650, 1020],
        repair: [180, 340],
      };

      const [rateLow, rateHigh] = baseRates[service] || baseRates.shingle;
      const roofArea = sqft * pitchMult * 1.1; // 10% waste/hip-valley allowance
      const squares = roofArea / 100;
      const tearoffPerSq = service === "repair" ? 0 : tearoffLayers * (service === "tile" ? 135 : 85);
      const commercialAdj = propType === "commercial" ? 1.08 : 1.0;

      const matLow = squares * rateLow * 0.48 * areaMult * commercialAdj;
      const matHigh = squares * rateHigh * 0.48 * areaMult * commercialAdj;
      const laborLow = squares * rateLow * 0.52 * storiesMult * areaMult * commercialAdj + squares * tearoffPerSq;
      const laborHigh = squares * rateHigh * 0.52 * storiesMult * areaMult * commercialAdj + squares * tearoffPerSq;
      const permitAdmin = service === "repair" ? 250 : 950; // Broward County permitting & engineering allowance

      const totalLow = matLow + laborLow + permitAdmin;
      const totalHigh = matHigh + laborHigh + permitAdmin;

      document.getElementById("rc-out-total").textContent = `${fmtUSD(totalLow)} – ${fmtUSD(totalHigh)}`;
      document.getElementById("rc-out-squares").textContent = `${fmtNum(squares, 1)} sq (${fmtNum(roofArea, 0)} sq ft)`;
      document.getElementById("rc-out-persq").textContent = `${fmtUSD(totalLow / squares)} – ${fmtUSD(totalHigh / squares)}`;
      document.getElementById("rc-row-mat").textContent = `${fmtUSD(matLow)} – ${fmtUSD(matHigh)}`;
      document.getElementById("rc-row-lab").textContent = `${fmtUSD(laborLow)} – ${fmtUSD(laborHigh)}`;
      document.getElementById("rc-row-permit").textContent = fmtUSD(permitAdmin);
      document.getElementById("rc-row-total").textContent = `${fmtUSD(totalLow)} – ${fmtUSD(totalHigh)}`;
    };

    roofCalc.addEventListener("input", updateRoofCost);
    roofCalc.addEventListener("change", updateRoofCost);
    updateRoofCost();
  }

  // --------------------------------------------------------------------------
  // 5. Calculator 2: Roof Squares, Material & South Florida Gutter Sizing
  // --------------------------------------------------------------------------
  const matCalc = document.getElementById("material-gutter-calculator");
  if (matCalc) {
    const updateMatGutter = () => {
      const length = Math.max(15, Number(matCalc.querySelector("#mg-length").value) || 55);
      const width = Math.max(15, Number(matCalc.querySelector("#mg-width").value) || 38);
      const pitchMult = Number(matCalc.querySelector("#mg-pitch").value) || 1.12;
      const overhang = Math.max(0, Number(matCalc.querySelector("#mg-overhang").value) || 1.5);
      const downspouts = Math.max(2, Number(matCalc.querySelector("#mg-drops").value) || 4);

      const effLen = length + overhang * 2;
      const effWid = width + overhang * 2;
      const footprint = effLen * effWid;
      const roofSqFt = footprint * pitchMult * 1.1;
      const squares = roofSqFt / 100;
      const bundles = Math.ceil(squares * 3);
      const tileCount = Math.ceil(squares * 95); // approx concrete roof tiles per square
      const fasciaLf = 2 * (effLen + effWid);

      // South Florida intense rain benchmark (~4.5 in/hr -> ~0.0467 GPM per sq ft catchment)
      const peakGpm = footprint * pitchMult * 0.0467;
      const gpmPerDrop = peakGpm / downspouts;
      const recGutter =
        gpmPerDrop > 50 || footprint > 2000
          ? '6" Seamless K-Style + 3"×4" Downspouts'
          : '5" Seamless K-Style + 2"×3" Downspouts';

      document.getElementById("mg-out-squares").textContent = `${fmtNum(squares, 1)} Squares`;
      document.getElementById("mg-out-tiles").textContent = `${fmtNum(tileCount, 0)} Tiles / ${bundles} Bundles`;
      document.getElementById("mg-out-gutter").textContent = `${fmtNum(fasciaLf, 0)} LF`;
      document.getElementById("mg-row-roofarea").textContent = `${fmtNum(roofSqFt, 0)} sq ft (incl. 10% waste)`;
      document.getElementById("mg-row-fascia").textContent = `${fmtNum(fasciaLf, 0)} linear feet (approx.)`;
      document.getElementById("mg-row-gpm").textContent = `${fmtNum(peakGpm, 0)} GPM total (${fmtNum(gpmPerDrop, 1)} GPM/drop)`;
      document.getElementById("mg-row-spec").textContent = recGutter;
    };

    matCalc.addEventListener("input", updateMatGutter);
    matCalc.addEventListener("change", updateMatGutter);
    updateMatGutter();
  }

  // --------------------------------------------------------------------------
  // 6. Calculator 3: Florida Hurricane / Storm Insurance Claim & ROI Estimator
  // --------------------------------------------------------------------------
  const stormCalc = document.getElementById("storm-roi-calculator");
  if (stormCalc) {
    const updateStormRoi = () => {
      const rcv = Math.max(3000, Number(stormCalc.querySelector("#sr-rcv").value) || 24000);
      const deductible = Math.max(500, Number(stormCalc.querySelector("#sr-deductible").value) || 4000);
      const roofAge = Math.max(1, Math.min(35, Number(stormCalc.querySelector("#sr-age").value) || 12));
      const policyType = stormCalc.querySelector("#sr-policy").value;
      const windMit = stormCalc.querySelector("#sr-upgrade").value;

      const depRate = Math.min(0.75, roofAge * 0.035);
      const depreciation = rcv * depRate;
      const acvCheck = Math.max(0, rcv - depreciation - deductible);
      const recoverable = policyType === "rcv" ? depreciation : 0;
      const netOutOfPocket = policyType === "rcv" ? deductible : deductible + depreciation;

      const annualEnergySave = windMit === "metal_tile" ? 380 : 180;
      const annualInsCredit = windMit === "metal_tile" ? 650 : 320;
      const tenYearReturn = (annualEnergySave + annualInsCredit) * 10;

      document.getElementById("sr-out-acv").textContent = fmtUSD(acvCheck);
      document.getElementById("sr-out-rec").textContent = fmtUSD(recoverable);
      document.getElementById("sr-out-oop").textContent = fmtUSD(netOutOfPocket);
      document.getElementById("sr-row-rcv").textContent = fmtUSD(rcv);
      document.getElementById("sr-row-dep").textContent = `${fmtUSD(depreciation)} (${Math.round(depRate * 100)}%)`;
      document.getElementById("sr-row-ded").textContent = fmtUSD(deductible);
      document.getElementById("sr-row-payout").textContent = fmtUSD(acvCheck + recoverable);
      document.getElementById("sr-row-roi").textContent = `${fmtUSD(tenYearReturn)} over 10 yrs`;
    };

    stormCalc.addEventListener("input", updateStormRoi);
    stormCalc.addEventListener("change", updateStormRoi);
    updateStormRoi();
  }

  // --------------------------------------------------------------------------
  // 7. Accessible Lead & Free Inspection Forms (Cloudflare /api/lead + mailto fallback)
  // --------------------------------------------------------------------------
  const attachInvalidFallback = (form) => {
    if (CSS.supports("selector(:user-invalid)")) return;
    const dirty = new WeakMap();
    const syncFallback = (el) => {
      const ok = el.validity.valid;
      el.classList.toggle("user-invalid-fallback", !ok);
      el.classList.toggle("user-valid-fallback", ok);
      el.setAttribute("aria-invalid", ok ? "false" : "true");
    };
    form.addEventListener(
      "blur",
      (e) => {
        if (!e.target.checkValidity) return;
        const st = dirty.get(e.target) || { interacted: false, blurred: false };
        st.blurred = true;
        dirty.set(e.target, st);
        if (st.interacted) syncFallback(e.target);
      },
      true
    );
    form.addEventListener("input", (e) => {
      if (!e.target.checkValidity) return;
      const st = dirty.get(e.target) || { interacted: false, blurred: false };
      st.interacted = true;
      dirty.set(e.target, st);
      if (st.blurred) syncFallback(e.target);
    });
  };

  const leadEndpoint = "/api/lead";

  const escapeHtml = (str) =>
    String(str || "").replace(/[<>&"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[ch]));

  const submitLeadPayload = async (form, statusBox, payload, mailtoHref, resetOnSuccess) => {
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.textContent : "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending...";
    }

    try {
      const res = await fetch(leadEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      let data = null;
      try {
        data = await res.json();
      } catch (_) {
        data = null;
      }

      if (res.ok && data && data.ok === true) {
        if (statusBox) {
          statusBox.classList.remove("error");
          statusBox.classList.add("success");
          statusBox.hidden = false;
          statusBox.innerHTML =
            `<strong>Request Received!</strong><br>` +
            `Thank you, ${escapeHtml(payload.name)}. Our Pompano Beach team at All Season Roofing Contractor will follow up during business hours (Mon–Fri 8 AM–6 PM, Sat 9 AM–3 PM). ` +
            `Need urgent assistance? Call <a href="tel:+19545158702">+1 954-515-8702</a>.`;
          statusBox.focus();
        }
        if (resetOnSuccess) {
          form.reset();
        }
        return;
      }

      const serverMsg = data && data.error ? escapeHtml(data.error) : "The mail server returned an unexpected response.";
      if (statusBox) {
        statusBox.classList.remove("success");
        statusBox.classList.add("error");
        statusBox.hidden = false;
        statusBox.innerHTML =
          `<strong>Unable to Send Automatically</strong><br>` +
          `${serverMsg} Please <a href="${mailtoHref}">send your request via email</a> or call <a href="tel:+19545158702">+1 954-515-8702</a>.`;
        statusBox.focus();
      }
    } catch (_) {
      if (statusBox) {
        statusBox.classList.remove("success");
        statusBox.classList.add("error");
        statusBox.hidden = false;
        statusBox.innerHTML =
          `<strong>Connection Notice</strong><br>` +
          `We could not reach the form server right now. Please <a href="${mailtoHref}">send your details via email</a> or call <a href="tel:+19545158702">+1 954-515-8702</a> (Mon–Fri 8 AM–6 PM, Sat 9 AM–3 PM).`;
        statusBox.focus();
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }
  };

  document.querySelectorAll(".estimate-form").forEach((estimateForm) => {
    attachInvalidFallback(estimateForm);
    estimateForm.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!estimateForm.checkValidity()) {
        estimateForm.reportValidity();
        return;
      }

      const fd = new FormData(estimateForm);
      const name = String(fd.get("name") || "").trim();
      const phone = String(fd.get("phone") || "").trim();
      const email = String(fd.get("email") || "").trim();
      const area = String(fd.get("area") || "").trim();
      const service = String(fd.get("service") || "").trim();
      const preferred_date = String(fd.get("preferred_date") || "").trim();
      const notes = String(fd.get("notes") || "").trim();
      const website = String(fd.get("website") || "").trim();
      const scope = estimateForm.dataset.scope || "Free Roof Inspection Request";

      const subject = encodeURIComponent(`${scope}: ${service || "Roofing"} (${area || "Broward County"})`);
      const body = encodeURIComponent(
        `Name: ${name}\nPhone: ${phone}\nEmail: ${email}\nArea: ${area}\nService: ${service}\nPreferred Time: ${preferred_date}\nDetails: ${notes}`
      );
      const mailtoHref = `mailto:info@allseasonroofingflorida.com?subject=${subject}&body=${body}`;
      const statusBox = estimateForm.closest("section, .card, .quick-lead-card")?.querySelector(".form-status") || document.getElementById("estimate-confirmation");

      await submitLeadPayload(
        estimateForm,
        statusBox,
        {
          name,
          phone,
          email,
          area,
          service,
          preferred_date,
          notes,
          website,
          scope,
          page_url: window.location.href,
        },
        mailtoHref,
        true
      );
    });
  });

  document.querySelectorAll(".quick-lead-form").forEach((quickForm) => {
    attachInvalidFallback(quickForm);
    quickForm.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!quickForm.checkValidity()) {
        quickForm.reportValidity();
        return;
      }
      const fd = new FormData(quickForm);
      const name = String(fd.get("name") || "").trim();
      const email = String(fd.get("email") || "").trim();
      const phone = String(fd.get("phone") || "").trim();
      const website = String(fd.get("website") || "").trim();
      const scope = quickForm.dataset.scope || "Free Estimate Request";

      const subject = encodeURIComponent(`${scope} - ${name}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nPhone: ${phone}\nRequest: ${scope}`);
      const mailtoHref = `mailto:info@allseasonroofingflorida.com?subject=${subject}&body=${body}`;
      const statusBox = quickForm.closest(".quick-lead-card")?.querySelector(".form-status") || null;

      await submitLeadPayload(
        quickForm,
        statusBox,
        {
          name,
          email,
          phone,
          website,
          scope,
          page_url: window.location.href,
        },
        mailtoHref,
        true
      );
    });
  });

  // --------------------------------------------------------------------------
  // WebMCP: tools for in-browser agents
  // --------------------------------------------------------------------------
  const modelContext = document.modelContext || navigator.modelContext;
  if (modelContext && typeof modelContext.registerTool === "function") {
    const reply = (text, isError = false) => ({ content: [{ type: "text", text }], isError });
    const str = (description) => ({ type: "string", description });

    const tools = [
      {
        name: "get_business_info",
        description:
          "Get the phone number, email, address, opening hours and service areas of All Season Roofing Contractor.",
        inputSchema: { type: "object", properties: {} },
        annotations: { readOnlyHint: true },
        execute: async () =>
          reply(
            "All Season Roofing Contractor. Phone +1-954-515-8702. Email info@allseasonroofingflorida.com. " +
              "Address: 3300 N Palm Aire Dr, Apt 403, Pompano Beach, FL 33069. " +
              "Hours (Eastern): Mon-Fri 8 AM-6 PM, Sat 9 AM-3 PM. " +
              "Serves Pompano Beach, Fort Lauderdale, Deerfield Beach, Boca Raton, Lighthouse Point, " +
              "Coconut Creek, Coral Springs, Tamarac and Broward County."
          ),
      },
      {
        name: "request_roof_inspection",
        description:
          "Send a free roof inspection request to All Season Roofing Contractor. This emails the business the " +
          "person's contact details, so use only details they gave you and only after they ask you to send it.",
        inputSchema: {
          type: "object",
          properties: {
            name: str("Full name"),
            phone: str("Phone number"),
            email: str("Email address"),
            area: str("City or neighborhood of the property"),
            service: str("Service needed, for example roof repair or tile roof replacement"),
            preferred_date: str("Preferred inspection window"),
            notes: str("Project details"),
          },
          required: ["name", "phone", "email", "area", "service"],
        },
        execute: async (input) => {
          try {
            const res = await fetch(leadEndpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({ ...input, scope: "WebMCP Agent Request", page_url: location.href }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data && data.ok === true) {
              return reply("Request sent. The team follows up during business hours.");
            }
            return reply(
              `Not sent. ${(data && data.error) || "Please call +1 954-515-8702."}`,
              true
            );
          } catch (_) {
            return reply("Not sent: the server could not be reached. Please call +1 954-515-8702.", true);
          }
        },
      },
    ];

    tools.forEach((tool) => {
      try {
        Promise.resolve(modelContext.registerTool(tool)).catch(() => {});
      } catch (_) {
        // A browser with a different WebMCP draft must not break the page.
      }
    });
  }
})();
