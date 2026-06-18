(function () {
  const config = window.VMAKITEC_CONFIG || {};
  const supabaseUrl = config.SUPABASE_URL;
  const anonKey = config.SUPABASE_ANON_KEY;
  const whatsappUrl = config.WHATSAPP_URL || "https://wa.me/919600244885?text=Hello%20VMAKITEC,%20I%20would%20like%20to%20discuss%20a%20project.";

  function canUseBackend() {
    return Boolean(supabaseUrl && anonKey && !supabaseUrl.includes("your-project-ref"));
  }

  function browserName() {
    const ua = navigator.userAgent;
    if (/edg/i.test(ua)) return "Edge";
    if (/chrome|crios/i.test(ua)) return "Chrome";
    if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) return "Safari";
    if (/firefox|fxios/i.test(ua)) return "Firefox";
    return "Unknown";
  }

  function deviceType() {
    const ua = navigator.userAgent;
    if (/tablet|ipad/i.test(ua)) return "tablet";
    if (/mobile|android|iphone|ipod/i.test(ua)) return "mobile";
    return "desktop";
  }

  async function invokeFunction(name, payload) {
    if (!canUseBackend()) {
      console.warn("VMAKITEC Supabase config is not set.");
      return { ok: false, error: "Supabase is not configured." };
    }

    const response = await fetch(`${supabaseUrl}/functions/v1/${name}`, {
      method: "POST",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json().catch(function () {
      return {};
    });

    if (!response.ok) {
      throw new Error(result.error || "Request failed");
    }
    return result;
  }

  function track(eventType, metadata) {
    return invokeFunction("analytics", {
      event_type: eventType,
      page: window.location.pathname || "/",
      device: deviceType(),
      browser: browserName(),
      metadata: metadata || {}
    }).catch(function (error) {
      console.warn("Analytics tracking failed:", error.message);
    });
  }

  function ensureStatus(form) {
    var status = form.querySelector("[data-form-status]");
    if (!status) {
      status = document.createElement("div");
      status.setAttribute("data-form-status", "true");
      status.setAttribute("aria-live", "polite");
      status.className = "text-sm text-gray-300";
      form.appendChild(status);
    }
    return status;
  }

  function attachContactForm() {
    const form = document.querySelector("[data-contact-form]");
    if (!form) return;

    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      const submitButton = form.querySelector("button[type='submit']");
      const status = ensureStatus(form);
      const formData = new FormData(form);

      const payload = {
        name: formData.get("name") || formData.get("company"),
        company: formData.get("company"),
        email: formData.get("email"),
        message: formData.get("message"),
        selected_architecture: formData.get("selected_architecture"),
        automation_depth: formData.get("automation_depth"),
        website: formData.get("website"),
        page: window.location.pathname || "/"
      };

      submitButton.disabled = true;
      submitButton.dataset.originalText = submitButton.textContent;
      submitButton.textContent = "TRANSMITTING...";
      status.textContent = "";
      status.className = "text-sm text-gray-300";

      try {
        const result = await invokeFunction("send-contact-email", payload);
        form.reset();
        status.textContent = result.message || "Thanks. Your inquiry was submitted successfully.";
        status.className = "text-sm text-emerald-300";
        track("contact_submit", { source: "contact_form" });
      } catch (error) {
        status.textContent = error.message || "Unable to submit inquiry. Please try WhatsApp or email.";
        status.className = "text-sm text-red-300";
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = submitButton.dataset.originalText || "SEND PROJECT REQUEST";
      }
    });
  }

  function attachServiceTracking() {
    document.querySelectorAll("[data-service]").forEach(function (node) {
      node.addEventListener("click", function () {
        track("service_click", {
          service: node.getAttribute("data-service")
        });
      });
    });
  }

  function addWhatsAppButton() {
    if (document.querySelector("[data-whatsapp-float]")) return;

    const link = document.createElement("a");
    link.href = whatsappUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("data-whatsapp-float", "true");
    link.setAttribute("aria-label", "Chat with VMAKITEC on WhatsApp");
    link.className = "fixed bottom-6 right-6 z-[900] h-14 w-14 rounded-full bg-emerald-500 text-white shadow-2xl shadow-emerald-500/30 flex items-center justify-center hover:bg-emerald-400 transition";
    link.innerHTML = '<span class="font-sync text-lg">WA</span>';
    link.addEventListener("click", function () {
      track("whatsapp_click", { source: "floating_button" });
    });
    document.body.appendChild(link);
  }

  async function loadAndDisplayPopMessages() {
    if (!canUseBackend()) return;

    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/pop_messages?is_active=eq.true&order=display_order.asc`, {
        headers: {
          apikey: anonKey,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) return;

      const popMessages = await response.json().catch(function () {
        return [];
      });

      if (popMessages.length === 0) return;

      popMessages.forEach(function (msg) {
        displayPopMessage(msg);
      });
    } catch (error) {
      console.warn("Failed to load pop messages:", error.message);
    }
  }

  function displayPopMessage(msg) {
    const dialog = document.createElement("dialog");
    dialog.className = "w-full max-w-2xl rounded-lg border border-blue-500/20 bg-slate-950 p-0 text-slate-100 backdrop:bg-black/70";
    
    let content = "";

    if (msg.content_type === "text" && msg.text_content) {
      content = `
        <div class="p-8">
          <h2 class="text-2xl font-bold text-blue-300">${escapeHtmlInPopup(msg.title)}</h2>
          <p class="mt-4 text-gray-300 leading-relaxed">${escapeHtmlInPopup(msg.text_content).replace(/\n/g, "<br>")}</p>
        </div>
      `;
    } else if (msg.content_type === "image" && msg.images && msg.images.length > 0) {
      const imgUrl = escapeHtmlInPopup(msg.images[0].url);
      content = `
        <div class="p-8">
          <h2 class="text-2xl font-bold text-blue-300">${escapeHtmlInPopup(msg.title)}</h2>
          <img src="${imgUrl}" alt="Pop message" class="mt-4 w-full rounded-lg">
        </div>
      `;
    } else if (msg.content_type === "carousel" && msg.images && msg.images.length > 0) {
      const slides = msg.images.map((img, idx) => `
        <div class="carousel-slide ${idx === 0 ? "active" : ""}" style="display: ${idx === 0 ? "block" : "none"};">
          <img src="${escapeHtmlInPopup(img.url)}" alt="Slide ${idx + 1}" class="w-full rounded-lg">
        </div>
      `).join("");
      
      const controls = msg.images.length > 1 ? `
        <div class="mt-4 flex items-center justify-between">
          <button class="carousel-prev rounded-md border border-white/10 px-4 py-2 hover:bg-white/5">← Prev</button>
          <span class="text-sm text-slate-400">Slide <span class="carousel-current">1</span> / ${msg.images.length}</span>
          <button class="carousel-next rounded-md border border-white/10 px-4 py-2 hover:bg-white/5">Next →</button>
        </div>
      ` : "";

      content = `
        <div class="p-8">
          <h2 class="text-2xl font-bold text-blue-300">${escapeHtmlInPopup(msg.title)}</h2>
          <div class="carousel-container mt-4">
            ${slides}
          </div>
          ${controls}
        </div>
      `;
    }

    dialog.innerHTML = `
      ${content}
      <div class="border-t border-white/10 p-5 text-right">
        <button class="close-pop-dialog rounded-md bg-white px-4 py-2 font-bold text-slate-950 hover:bg-slate-200">Close</button>
      </div>
    `;

    document.body.appendChild(dialog);
    dialog.showModal();

    // Handle carousel
    if (msg.content_type === "carousel" && msg.images.length > 1) {
      let currentSlide = 0;
      const slides = dialog.querySelectorAll(".carousel-slide");
      const updateSlide = function () {
        slides.forEach(function (s) {
          s.style.display = "none";
        });
        slides[currentSlide].style.display = "block";
        dialog.querySelector(".carousel-current").textContent = currentSlide + 1;
      };

      dialog.querySelector(".carousel-prev").addEventListener("click", function () {
        currentSlide = (currentSlide - 1 + slides.length) % slides.length;
        updateSlide();
      });

      dialog.querySelector(".carousel-next").addEventListener("click", function () {
        currentSlide = (currentSlide + 1) % slides.length;
        updateSlide();
      });
    }

    // Close button
    dialog.querySelector(".close-pop-dialog").addEventListener("click", function () {
      dialog.close();
      dialog.remove();
    });
  }

  function escapeHtmlInPopup(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char];
    });
  }

  function addWhatsAppButton() {

  document.addEventListener("DOMContentLoaded", function () {
    attachContactForm();
    attachServiceTracking();
    addWhatsAppButton();
    track("page_view", { title: document.title });
    loadAndDisplayPopMessages();
  });
})();
