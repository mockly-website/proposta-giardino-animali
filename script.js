// Prenotazione guidata: quattro passi che scrivono il messaggio WhatsApp.
(() => {
  const PHONE = "393792393754";
  const form = document.getElementById("wizard");
  if (!form) return;
  document.documentElement.classList.remove("no-js");

  const steps = [...form.querySelectorAll("[data-step]")];
  const tabs = [...form.querySelectorAll("[data-go]")];
  const back = document.getElementById("back");
  const next = document.getElementById("next");
  const warn = document.getElementById("warn");
  const bubble = document.getElementById("bubble");
  const send = document.getElementById("send");
  const note = document.getElementById("message");
  let current = 1;

  // Oggi nel formato del campo data, con l'ora locale.
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  form.elements.day.min = today;

  const answers = () => {
    const data = new FormData(form);
    return {
      pet: data.get("pet"),
      size: data.get("size"),
      needs: data.getAll("need"),
      first: data.has("first"),
      advice: data.has("advice"),
      name: (data.get("petname") || "").trim(),
      day: data.get("day") >= today ? data.get("day") : "",
      hour: data.get("hour") || "",
      notes: (data.get("notes") || "").split("\n").map((line) => line.trim()).filter(Boolean).join(", "),
    };
  };

  // Il passo si può raggiungere solo se quelli prima hanno risposta.
  const reachable = (n) => {
    const a = answers();
    return n === 1 || (n === 2 && Boolean(a.pet)) || (n >= 3 && Boolean(a.pet && a.size));
  };

  const joinList = (list) =>
    list.length > 1 ? `${list.slice(0, -1).join(", ")} e ${list[list.length - 1]}` : list[0];

  // "martedì 9 dicembre alle 10:30", anche solo giorno o solo ora.
  const whenText = ({ day, hour }) => {
    const out = [];
    if (day) {
      const [y, m, d] = day.split("-").map(Number);
      out.push(new Date(y, m - 1, d).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }));
    }
    if (hour) out.push(`${hour.startsWith("01") ? "all'" : "alle "}${hour}`);
    return out.join(" ");
  };

  const sentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

  // Pezzi del messaggio: testo fisso e risposte (v = valore, b = spazio vuoto).
  const parts = () => {
    const a = answers();
    const slot = (value, blank) => (value ? { v: value } : { b: blank });
    const out = ["Ciao Daniele, vorrei un appuntamento per il mio ", slot(a.pet, "cane o gatto"),
      " di taglia ", slot(a.size, "piccola, media o grande"), "."];
    if (a.name) out.push(" Si chiama ", { v: a.name }, ".");
    if (a.needs.length) out.push(" Avrebbe bisogno di: ", { v: joinList(a.needs) }, ".");
    else if (!a.advice && !a.first) out.push(" Avrebbe bisogno di ", { b: "cosa gli serve" }, ".");
    if (a.first) out.push(" ", { v: "È la sua prima volta in toelettatura" }, ".");
    if (a.advice) out.push(" ", { v: "Non so bene cosa gli serve: mi consigli tu?" });
    if (a.notes) out.push(" Altre informazioni: ", { v: sentence(a.notes) });
    const when = whenText(a);
    if (when) out.push(" Mi piacerebbe venire ", { v: when }, ". Si può?");
    else out.push(" Quando c'è posto?");
    return out;
  };

  const writeMessage = () => {
    // Prima della prima scelta c'è solo un invito.
    const list = answers().pet ? parts() : ["Ciao! Scegli cane o gatto e il messaggio per Daniele si scrive da solo."];
    bubble.replaceChildren(...list.map((part) => {
      if (typeof part === "string") return document.createTextNode(part);
      const span = document.createElement("span");
      span.className = part.v ? "fill" : "blank";
      span.textContent = part.v || part.b;
      return span;
    }));

    // Nel testo da inviare le frasi con spazi vuoti vengono tolte.
    const a = answers();
    let text = "Ciao Daniele, vorrei un appuntamento";
    if (a.pet) text += ` per il mio ${a.pet}`;
    if (a.size) text += ` di taglia ${a.size}`;
    text += ".";
    if (a.name) text += ` Si chiama ${a.name}.`;
    if (a.needs.length) text += ` Avrebbe bisogno di: ${joinList(a.needs)}.`;
    if (a.first) text += " È la sua prima volta in toelettatura.";
    if (a.advice) text += " Non so bene cosa gli serve: mi consigli tu?";
    if (a.notes) text += ` Altre informazioni: ${sentence(a.notes)}`;
    const when = whenText(a);
    text += when ? ` Mi piacerebbe venire ${when}. Si può?` : " Quando c'è posto?";
    send.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
  };

  // Disegni, esempi di taglia e scelte cambiano fra cane e gatto.
  const adaptToPet = () => {
    const pet = answers().pet === "gatto" ? "gatto" : "cane";
    const key = pet === "gatto" ? "cat" : "dog";
    form.querySelectorAll("[data-face]").forEach((use) => use.setAttribute("href", `#${key}`));
    form.querySelectorAll("small[data-dog]").forEach((el) => { el.textContent = el.dataset[key]; });
    form.querySelectorAll("[data-only]").forEach((el) => {
      el.hidden = el.dataset.only !== pet;
      if (el.hidden) el.querySelector("input").checked = false;
    });
  };

  const paint = () => {
    steps.forEach((step) => { step.hidden = Number(step.dataset.step) !== current; });
    tabs.forEach((tab) => {
      const n = Number(tab.dataset.go);
      tab.disabled = !reachable(n);
      tab.classList.toggle("is-done", n < current);
      if (n === current) tab.setAttribute("aria-current", "step");
      else tab.removeAttribute("aria-current");
    });
    back.hidden = current === 1;
    next.textContent = current === steps.length ? "Vedi il messaggio" : "Avanti";
    // Da computer il messaggio è già di fianco: il tasto finale non serve.
    next.hidden = current === steps.length && window.matchMedia("(min-width: 60rem)").matches;
    warn.textContent = "";
  };

  const go = (n, focus = true) => {
    if (!reachable(n)) return;
    current = n;
    paint();
    if (!focus) return;
    const target = steps[n - 1].querySelector(".step__title") || steps[n - 1].querySelector("input:checked, input");
    target.focus({ preventScroll: true });
    const top = form.getBoundingClientRect().top;
    if (top < 0) form.scrollIntoView({ block: "start" });
  };

  next.addEventListener("click", () => {
    if (current === steps.length) {
      note.scrollIntoView({ block: "start" });
      send.focus({ preventScroll: true });
      return;
    }
    if (!reachable(current + 1)) {
      warn.textContent = current === 1 ? "Scegli prima cane o gatto." : "Scegli prima la taglia.";
      return;
    }
    go(current + 1);
  });

  back.addEventListener("click", () => go(current - 1));
  tabs.forEach((tab) => tab.addEventListener("click", () => go(Number(tab.dataset.go))));

  // Con mouse o dito si passa avanti da soli; da tastiera no (le frecce cambiano la scelta).
  form.querySelectorAll(".choice").forEach((label) => {
    label.addEventListener("click", (event) => {
      if (event.target.tagName === "INPUT" || event.detail === 0) return;
      const n = Number(label.closest("[data-step]").dataset.step);
      setTimeout(() => go(n + 1), 180);
    });
  });

  form.addEventListener("submit", (event) => { event.preventDefault(); next.click(); });

  form.addEventListener("input", (event) => {
    // "Consigliami" esclude le altre richieste, e viceversa.
    if (event.target.name === "advice" && event.target.checked) {
      form.querySelectorAll('input[name="need"]').forEach((box) => { box.checked = false; });
    }
    if (event.target.name === "need" && event.target.checked) {
      form.querySelector('input[name="advice"]').checked = false;
    }
    if (event.target.name === "pet") adaptToPet();
    writeMessage();
    tabs.forEach((tab) => { tab.disabled = !reachable(Number(tab.dataset.go)); });
    warn.textContent = "";
    const day = form.elements.day.value;
    if (event.target.name === "day" && day && day < today) warn.textContent = "Quel giorno è già passato: scegline un altro.";
  });

  adaptToPet();
  writeMessage();
  paint();

  // Barra in basso su telefono, quando la prenotazione non si vede più.
  const dock = document.getElementById("dock");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      dock.hidden = !show;
      document.body.classList.toggle("has-dock", show);
    }).observe(document.getElementById("prenota"));
  }
})();
