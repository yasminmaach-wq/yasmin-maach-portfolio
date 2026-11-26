document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector(".contact-form");
  if (!form) return;

  const subject = form.querySelector("#contact-subject");
  const projectType = form.querySelector("#contact-project-type");
  const projectPicker = form.querySelector(".project-picker");
  const chips = [...form.querySelectorAll("[data-project-type]")];
  const status = form.querySelector(".form-status");
  const submitButton = form.querySelector('button[type="submit"]');
  const defaultButtonLabel = submitButton.textContent;
  // German or English page (the English contact page uses the same form and service).
  const english = (document.documentElement.lang || "").startsWith("en");
  const t = english
    ? {
        subjectPrefix: "Project enquiry",
        pickType: "Please choose a project type.",
        sending: "Sending …",
        thanksTitle: "Thank you. We’ll get right to the point.",
        thanksDetail: "I’ll be in touch.",
        again: "Write another message",
        thanksPlain: "Thank you, I will get back to you soon.",
        failed: "Sending did not work just now. Please try again or write me an email directly.",
      }
    : {
        subjectPrefix: "Projektanfrage",
        pickType: "Bitte wähle eine Projektart aus.",
        sending: "Wird gesendet …",
        thanksTitle: "Danke. Wir bringen’s auf den Punkt.",
        thanksDetail: "Ich melde mich.",
        again: "Neue Nachricht schreiben",
        thanksPlain: "Danke, ich melde mich bald bei dir.",
        failed: "Das Senden hat gerade nicht geklappt. Bitte versuche es noch einmal oder schreibe mir direkt eine E-Mail.",
      };

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const type = chip.dataset.projectType;
      const isSelected = chip.classList.toggle("is-selected");

      chips.filter((item) => item !== chip).forEach((item) => item.classList.remove("is-selected"));
      chips.forEach((item) => item.setAttribute("aria-pressed", String(item.classList.contains("is-selected"))));
      subject.value = isSelected ? `${t.subjectPrefix}: ${type}` : "";
      projectType.value = isSelected ? type : "";
      projectPicker.classList.remove("is-invalid");
      subject.focus();
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!projectType.value) {
      projectPicker.classList.add("is-invalid");
      status.textContent = t.pickType;
      status.classList.add("is-error");
      status.hidden = false;
      chips[0].focus();
      return;
    }

    if (!form.reportValidity()) return;

    submitButton.disabled = true;
    submitButton.textContent = t.sending;
    status.hidden = true;
    status.classList.remove("is-error");
    // While sending: the tunnel of light points (form-dust.js), until the answer is there.
    const tunnel = window.maachSendTunnel ? window.maachSendTunnel.start() : null;

    try {
      const response = await fetch(form.action, {
        method: form.method,
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        throw new Error("Message delivery failed");
      }

      form.reset();
      chips.forEach((chip) => chip.classList.remove("is-selected"));
      chips.forEach((chip) => chip.setAttribute("aria-pressed", "false"));
      projectPicker.classList.remove("is-invalid");
      if (window.maachThanks) {
        // The tunnel collapses into one point on a black screen; the thank-you stands in the
        // middle of the page (form-dust.js).
        submitButton.disabled = false;
        submitButton.textContent = defaultButtonLabel;
        const thanks = window.maachThanks(form, { title: t.thanksTitle, detail: t.thanksDetail, again: t.again });
        // The thank-you comes in while the dots are still flying into its point – no pause.
        if (tunnel) await tunnel.collapse(thanks.point(), () => thanks.reveal());
        thanks.reveal();
        thanks.settle();
        tunnel?.remove();
      } else {
        if (tunnel) await tunnel.stop();
        status.textContent = t.thanksPlain;
        status.hidden = false;
      }
    } catch (_) {
      if (tunnel) await tunnel.stop();
      status.textContent = t.failed;
      status.classList.add("is-error");
      status.hidden = false;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = defaultButtonLabel;
    }
  });
});
