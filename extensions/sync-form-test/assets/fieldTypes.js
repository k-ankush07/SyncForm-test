import {
  ISO,
  DIAL,
  countryName,
  el,
  button,
  icon,
  addAsset,
  getOptions,
  safeHTML,
  rich,
  dropdown,
} from "./formHelpers.js";

export function renderFieldType(type, api) {
  const {
    field, ctx, settings, setting, id, domId, label, required, placeholder,
    initial, iconName, wrap, star, title, desc, add, answer, set, shell, textBox,
    lengthLimits, textCheck, passwordCheck, textInput, withEye, selectButton,
    choiceGroup, toggles,
  } = api;

  switch (type) {
    case "email": {
      const main = textInput("email", { autocomplete: "email" });
      answer(String(initial), textCheck);
      add(shell(textBox(main)));
      if (field.confirmEmail) {
        const confirm = el("input", {
          class: "preview-text-input",
          type: "email",
          placeholder: field.confirmEmailPlaceholder || "Confirm your email",
        });
        const base = ctx.checks[id];
        ctx.checks[id] = () =>
          base() ||
          (confirm.value !== main.value ? "Email addresses do not match." : "");
        add(
          shell(textBox(confirm), {
            text: field.confirmEmailLabel || "Confirm email",
            description: field.confirmEmailDescription,
          }),
        );
      }
      break;
    }
    case "password": {
      const main = textInput("password", { autocomplete: "new-password" });
      answer(String(initial), (v) => textCheck(v) || passwordCheck(v));
      add(shell(withEye(main)));
      if (field.confirmPassword) {
        const confirm = el("input", {
          class: "preview-text-input",
          type: "password",
          placeholder:
            field.confirmPasswordPlaceholder || "Confirm your password",
        });
        const base = ctx.checks[id];
        ctx.checks[id] = () =>
          base() ||
          (confirm.value !== main.value ? "Passwords do not match." : "");
        add(
          shell(withEye(confirm), {
            text: field.confirmPasswordLabel || "Confirm Password",
            description: field.confirmPasswordDescription,
          }),
        );
      }
      break;
    }

    case "phone": {
      addAsset("link", {
        rel: "stylesheet",
        href: "https://cdn.jsdelivr.net/npm/flag-icons@7/css/flag-icons.min.css",
      });

      const show =
        field.showCountryCode !== false && field.showPhoneCountry !== false;

      let code = String(field.defaultCountry || "in").toLowerCase();

      const input = el("input", {
        id: domId,
        class: "preview-text-input",
        type: "tel",
        placeholder,
        autocomplete: "tel",
      });

      const report = () => {
        const number = input.value.trim();

        set(number && show ? `+${DIAL[code] || ""} ${number}` : number);
      };

      input.addEventListener("input", () => {
        input.value = input.value.replace(/[^0-9\s()-]/g, "");
        report();
      });

      answer("");

      let lead;

      if (show) {
        const flag = el("span", {
          class: `fi fi-${code}`,
        });

        const dial = el("span", {
          text: `+${DIAL[code] || ""}`,
        });

        const trigger = button(
          {
            class: "sf-trigger",
            style: [
              "width:auto",
              "height:100%",
              "min-width:80px",
              "padding:0 10px",
              "gap:6px",
              "display:flex",
              "align-items:center",
              "justify-content:center",
              "border-right:1px solid color-mix(in srgb, var(--scheme-text) 20%, transparent)",
            ].join(";"),
            "aria-label": "Country code",
          },
          flag,
          dial,
          el("span", { text: "▾" }),
        );

        const panel = dropdown({
          trigger,

          items: Object.keys(DIAL).map((c) => ({
            value: c,
            flag: c,
            flagClass: c,
            label: `${countryName(c)} +${DIAL[c]}`,
          })),

          selected: () => code,

          onPick: (item) => {
            code = item.value;

            flag.className = `fi fi-${code}`;
            dial.textContent = `+${DIAL[code]}`;

            report();
          },
        });

        lead = el(
          "div",
          {
            class: "preview-input-shell__leading",
            css: "position:relative;height:100%;display:flex;align-items:stretch;flex-shrink:0",
          },
          trigger,
          panel,
        );
      }

      add(
        shell(textBox(input), {
          lead,
          css: "min-height:40px;overflow:visible",
        }),
      );

      break;
    }

    case "country": {
      if (field.showFlags)
        addAsset("link", {
          rel: "stylesheet",
          href: "https://cdn.jsdelivr.net/npm/flag-icons@7/css/flag-icons.min.css",
        });
      const items = ISO.map((c) => ({
        value: c,
        label: countryName(c),
        flag: field.showFlags ? c : "",
        flagClass: field.showFlags ? c : "",
      })).sort((a, b) => a.label.localeCompare(b.label));
      const found = items.find(
        (i) => i.value === String(initial).toLowerCase() || i.label === initial,
      );
      answer(found?.value || "");
      const text =
        found?.label ||
        (placeholder && placeholder.toLowerCase() !== label.toLowerCase()
          ? placeholder
          : "Select country");
      add(
        shell(
          selectButton(
            text,
            items,
            {
              country: true,
              search: field.enableSearch && "Search countries...",
            },
            found,
          ),
          {
            cls: "preview-country-dropdown-shell",
            filled: Boolean(found),
            css: "overflow:visible",
          },
        ),
      );
      break;
    }
    case "dropdown":
    case "select":
    case "image_dropdown": {
      const images = type === "image_dropdown";
      const items = getOptions(field.options).filter((o) => !images || o.image);
      const found = items.find((o) => o.value === initial);
      answer(found?.value || "");
      add(
        shell(
          selectButton(
            found?.label ||
              (!images && placeholder) ||
              (images ? "Select an option" : "Please select"),
            items,
            {
              images,
              showLabel: !images || field.showOptionLabel !== false,
              search: !images && field.selectWithSearch && "Search options...",
            },
            found,
          ),
          {
            cls: `preview-${images ? "image" : "standard"}-dropdown-shell`,
            filled: Boolean(found),
            css: "overflow:visible",
          },
        ),
      );
      break;
    }
    case "checkbox":
    case "checkboxes":
    case "checkbox_group":
      choiceGroup(true);
      break;
    case "radio":
    case "radio_button":
    case "radio_group":
      choiceGroup(false);
      break;
    case "consent": {
      const box = el("input", {
        type: "checkbox",
        id: domId,
        class: "preview-consent__input",
      });
      const mark = el("span", { class: "preview-consent__checkbox" });
      box.checked = Boolean(initial);
      const paint = () => {
        mark.textContent = box.checked ? "✓" : "";
      };
      box.addEventListener("change", () => {
        set(box.checked);
        paint();
      });
      paint();
      answer(box.checked);
      add(
        el(
          "div",
          { class: "preview-consent-wrapper" },
          el(
            "label",
            { class: "preview-consent" },
            box,
            mark,
            el(
              "span",
              { class: "preview-consent__label rich-text-preview" },
              safeHTML(
                field.content || "<p>I agree to terms and conditions.</p>",
              ),
            ),
          ),
          desc(),
        ),
      );
      break;
    }
    case "button": {
      const enabled = (key) =>
        Boolean(
          field[key] === true ||
          settings[key] === true ||
          field[key] ||
          settings[key],
        );
      const otherOption = enabled("otherOption");
      const multiple =
        enabled("multipleOptions") || enabled("allowMultiple");
      const limitSelections =
        multiple && enabled("limitSelections");
      const minSelections = limitSelections
        ? Math.max(
            0,
            Number(settings.minSelections ?? field.minSelections) || 0,
          )
        : 0;
      const maxSelections = limitSelections
        ? Math.max(
            0,
            Number(
              settings.maxSelections ??
              field.maxSelections ??
              10,
            ) || 0,
          )
        : 0;
      const items = getOptions(field.options).map((o) => ({
        value: o.value,
        content: o.label,
      }));
      if (otherOption)
        items.push({
          value: "__other__",
          content:
            settings.otherLabel ??
            field.otherLabel ??
            "Other",
        });
      answer(multiple ? [] : "", (value) => {
        const selected = [].concat(value || []);
        if (limitSelections && selected.length < minSelections)
          return `Please select at least ${minSelections} options.`;
        if (
          limitSelections &&
          maxSelections > 0 &&
          selected.length > maxSelections
        )
          return `Please select no more than ${maxSelections} options.`;
        if (
          otherOption &&
          selected.includes("__other__") &&
          required &&
          !String(ctx.otherText[id] || "").trim()
        )
          return "Please specify your Other answer.";
        return "";
      });
      const group = toggles(items, "preview-special-button", {
        multiple,
        container: "preview-special-button-options",
        maxSelections,
      });
      const other = el("input", {
        type: "text",
        class: "preview-special-button-other-input",
        placeholder:
          settings.otherPlaceholder ??
          field.otherPlaceholder ??
          "Please specify",
        hidden: true,
      });
      group.addEventListener("click", (event) => {
        const node = event.target.closest("button");
        if (!node) return;
        if (!otherOption) {
          other.hidden = true;
          other.style.display = "none";
          return;
        }
        const otherButton = group.lastElementChild;
        const isOtherSelected =
          node === otherButton &&
          node.classList.contains("is-selected");
        other.hidden = !isOtherSelected;
        other.style.display = isOtherSelected ? "" : "none";
      });
      other.addEventListener("input", () => {
        ctx.otherText[id] = other.value;
      });
      add(
        el(
          "div",
          { class: "preview-special-button-wrapper" },
          group,
          other,
          desc(),
        ),
      );
      break;
    }
    case "date": {
      const format = field.format || field.dateFormatType || "date_time";
      const dateFormat = field.dateFormat || "Y-m-d";
      const h12 = field.timeFormat === "12h";
      const time = h12 ? "h:i K" : "H:i";
      const start = field.defaultDate ?? initial;
      const input = el("input", {
        id: domId,
        class: "preview-date-input",
        type: "text",
        readonly: true,
        placeholder: placeholder ||
          (format === "time" ? "Select time" : format === "date_time" ? "Select date and time" : "Select date"),
      });

      const local = (s) => (s ? new Date(s + "T00:00") : undefined);
      const bound = (kind, specific, offset) => {
        if (kind === "specificDate") return local(specific);
        if (kind !== "today" && kind !== "relativeDate") return undefined;
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        if (kind === "relativeDate") d.setDate(d.getDate() + (Number(offset) || 0));
        return d;
      };

      const names = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
      const list = String(field.specificDates || "").split(",").map((s) => s.trim());
      const [from, to = from] = String(field.rangeDates || "").trim().split(/\s+to\s+/i);
      const weekdays = [].concat(field.targetDaysOfWeek || []).map((d) => String(d).toLowerCase());
      const matches = (date) => {
        const key = date.toLocaleDateString("en-CA");
        return Boolean(
          (field.enableSpecificDates && list.includes(key)) ||
          (field.enableRangeDates && from && key >= from && key <= to) ||
          (field.enableDaysOfWeek && weekdays.includes(names[date.getDay()])),
        );
      };

      const options = {
        disableMobile: true,
        enableTime: format !== "date",
        noCalendar: format === "time",
        time_24hr: !h12,
        minuteIncrement: Math.max(1, Math.min(60, Number(field.timeStep) || 15)),
        dateFormat: format === "time" ? time : format === "date_time" ? dateFormat + " " + time : dateFormat,
        defaultDate: start || undefined,
        onChange: (_, text) => set(text),
        // Keeps the calendar above the popup layout
        onReady: (_, __, picker) => (picker.calendarContainer.style.zIndex = "1000000"),
      };
      if (format !== "time") {
        options.minDate = bound(field.startDateType, field.specificStartDate, field.relativeStartDate);
        options.maxDate = bound(field.endDateType, field.specificDate, field.relativeEndDate);
      } else {
        if (field.enableStartTime) options.minTime = field.startTime;
        if (field.enableEndTime) options.maxTime = field.endTime;
      }
      if (format === "date" && field.limitDatePicker &&
          (field.enableSpecificDates || field.enableRangeDates || field.enableDaysOfWeek))
        options[field.limitDateType === "enable" ? "enable" : "disable"] = [matches];

      answer(String(start));
      add(shell(input, { cls: "preview-date-picker-shell" }));

      const base = "https://cdn.jsdelivr.net/npm/flatpickr@4/dist/";
      addAsset("link", { rel: "stylesheet", href: base + "flatpickr.min.css" });
      const script = addAsset("script", { src: base + "flatpickr.min.js" });
      const init = () => !input._flatpickr && window.flatpickr(input, options);
      if (window.flatpickr) init();
      else script.addEventListener("load", init);
      break;
    }
    case "textarea": {
      const max = lengthLimits().max;
      const count = field.limitCharacters && el("p", { class: "sf-desc" });
      const area = el("textarea", {
        id: domId,
        class: "preview-native-textarea",
        placeholder,
        rows: 4,
        maxlength: max || null,
      });
      const update = () => {
        if (count)
          count.textContent = max
            ? `${area.value.length} / ${max}`
            : `${area.value.length} characters`;
      };
      area.addEventListener("input", () => {
        set(area.value);
        update();
      });
      area.value = initial;
      answer(String(initial), textCheck);
      update();
      add(shell(area, { cls: "preview-textarea-shell" }), count);
      break;
    }
    case "quantity": {
      const min = Number(field.min ?? 0);
      const max = Number(field.max ?? 999);
      const clamp = (v) => Math.min(max, Math.max(min, Number(v) || 0));
      const input = el("input", {
        id: domId,
        type: "number",
        class: "preview-quantity-value",
        min,
        max,
      });
      const down = button({
        text: "−",
        "aria-label": "Decrease quantity",
        onclick: () => update(Number(input.value) - 1),
      });
      const up = button({
        text: "+",
        "aria-label": "Increase quantity",
        onclick: () => update(Number(input.value) + 1),
      });
      const update = (v) => {
        input.value = clamp(v);
        set(Number(input.value));
        down.disabled = Number(input.value) <= min;
        up.disabled = Number(input.value) >= max;
      };
      input.addEventListener("change", () => update(input.value));
      answer(clamp(initial));
      update(ctx.values[id]);
      add(
        el(
          "div",
          { class: "preview-input-shell-wrapper preview-quantity-wrapper" },
          !field.hideLabel &&
            el("div", { class: "preview-input-shell__label" }, label, star()),
          el(
            "div",
            { class: "preview-input-shell preview-quantity-shell" },
            down,
            input,
            up,
          ),
          desc(),
        ),
      );
      break;
    }
    case "repeater": {
      const min = Number(field.minItems) || 1;
      const max = Number(field.maxItems) || 5;
      const items = Array(min).fill("");
      const rows = el("div", { class: "sf-stack" });
      const count = el("p", { class: "sf-desc" });
      const more = button({
        class: "preview-special-button",
        css: "align-self:flex-start",
        text: field.addButtonText || "Add more",
        onclick: () => {
          items.push("");
          draw();
        },
      });
      function draw() {
        rows.replaceChildren(
          ...items.map((item, i) => {
            const input = el("input", {
              type: "text",
              class: "preview-special-button-other-input",
              css: "flex:1;margin:0",
              placeholder: `${placeholder || "Enter value"} ${i + 1}`,
            });
            input.value = item;
            input.addEventListener("input", () => {
              items[i] = input.value;
              set(items.filter(Boolean));
            });
            return el(
              "div",
              { class: "sf-row-wrap" },
              input,
              items.length > min &&
                button(
                  {
                    class: "preview-file-upload-remove",
                    "aria-label": "Remove item",
                    onclick: () => {
                      items.splice(i, 1);
                      draw();
                    },
                  },
                  icon("DeleteIcon"),
                ),
            );
          }),
        );
        more.hidden = items.length >= max;
        count.textContent = `${items.length} / ${max} items`;
        set(items.filter(Boolean));
      }
      answer([]);
      draw();
      add(title(), rows, more, count, desc());
      break;
    }
    case "rating_level": {
      const max = Number(field.maxLevel) || 5;
      const list = Array.from({ length: max }, (_, i) => i + 1);
      answer(Number(initial) || "");
      add(
        title(),
        toggles(
          list.map((n) => ({ value: n, content: String(n) })),
          "sf-level",
        ),
        el(
          "div",
          { class: "sf-between" },
          el("span", { text: field.lowLabel || "" }),
          el("span", { text: field.highLabel || "" }),
        ),
        desc(),
      );
      // Levels up to the chosen one are highlighted.
      const nodes = [...wrap.querySelectorAll(".sf-level")];
      const paint = () =>
        nodes.forEach((n, i) =>
          n.classList.toggle("is-on", i < ctx.values[id]),
        );
      nodes.forEach((n) => n.addEventListener("click", paint));
      paint();
      break;
    }
    case "rating_star": {
      const max = Math.max(
        1,
        Math.min(Number(setting("maxLevel", 5)) || 5, 10),
      );
      const color = setting("ratingColor", "#2E4E49");
      const useCustom = Boolean(setting("useCustomRatingIcon", false));
      const customName =
        setting("ratingIcon", setting("customRatingIcon", "")) || "";
      const custom = useCustom ? icon(customName) : null;
      const items = Array.from({ length: max }, (_, i) => ({
        value: i + 1,
        aria: `${i + 1} stars`,
        content: (useCustom && icon(customName)) || "★",
      }));
      answer(Number(initial) || "");
      const stars = toggles(items, "rating-star-button", {
        container: "sf-stars",
        cell: (item) =>
          setting("showNumberUnderIcon", false) &&
          el("span", { text: item.value }),
      });
      stars.style.cssText =
        "display:flex;width:100%;gap:6px;align-items:center";
      stars.querySelectorAll(".sf-cell").forEach((c) => {
        c.style.cssText =
          "flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:8px";
      });
      add(title(), stars, desc());
      const nodes = [...wrap.querySelectorAll(".rating-star-button")];
      nodes.forEach((n) => {
        n.style.cssText =
          "width:100%;aspect-ratio:1/1;border:0;background:transparent;padding:2px;display:flex;align-items:center;justify-content:center;line-height:1;overflow:hidden;cursor:pointer";
      });
      const paint = () =>
        nodes.forEach((n, i) => {
          n.style.color = i < ctx.values[id] ? color : "#C9CCCF";
        });
      nodes.forEach((n) => n.addEventListener("click", paint));
      paint();
      break;
    }
    case "feedback": {
      const feedbackStyles = {
        experience: ["😡", "🙁", "😐", "🙂", "😍"],
        satisfaction: ["😞", "😕", "😐", "😊", "🤩"],
        agreement: ["👎", "🙅", "🤷", "👍", "💯"],
        effort: ["😫", "😓", "😐", "😌", "💪"],
        likelihood: ["🚫", "🙁", "🤔", "🙂", "🚀"],
      };
      const feedbackStyle = setting("feedbackStyle", "experience");
      const emojis =
        setting("feedbackEmojis", null) ||
        setting("emojis", null) ||
        feedbackStyles[feedbackStyle] ||
        feedbackStyles.experience;
      const multiple = Boolean(setting("allowMultiple", false));
      const maxSelections =
        Number(setting("maxSelections", 0)) || 0;
      answer(multiple ? [] : "");
      const faces = toggles(
        emojis.map((e) => ({ value: e, content: e })),
        "feedback-emoji-button",
        {
          multiple,
          container: "sf-stars",
          cell: () => null,
          maxSelections,
        },
      );
      faces.style.cssText = "display:flex;width:100%;gap:9px";
      faces.querySelectorAll(".sf-cell").forEach((c) => {
        c.style.cssText =
          "flex:1 1 0;min-width:0;display:flex;justify-content:center";
      });
      const paintFaces = () =>
        faces.querySelectorAll("button").forEach((n) => {
          const on = n.classList.contains("is-on");
          n.style.cssText = `width:100%;max-width:90px;aspect-ratio:1/1;padding:2px;border-radius:8px;line-height:1;overflow:hidden;cursor:pointer;background:${on ? "#EAF1EF" : "transparent"};border:${on ? "2px solid #2E4E49" : "1px solid transparent"}`;
        });
      faces.addEventListener("click", paintFaces);
      paintFaces();
      add(
        title(),
        setting("content", "") &&
          el("p", { text: setting("content", "") }),
        faces,
        desc(),
      );
      break;
    }
    case "color_swatch": {
      const colors = Array.isArray(field.colors)
        ? field.colors
        : ["#E53935", "#1E88E5", "#43A047", "#FDD835"];
      answer(String(initial));
      add(
        title(),
        toggles(
          colors.map((c) => ({ value: c, aria: `Select ${c}`, content: "" })),
          "sf-swatch",
        ),
        desc(),
      );
      wrap.querySelectorAll(".sf-swatch").forEach((n, i) => {
        n.style.background = colors[i];
      });
      break;
    }
    case "color_picker": {
      const start = /^#[0-9a-f]{6}$/i.test(initial) ? initial : "#000000";
      const text = el("span", { text: start });
      const input = el("input", {
        id: domId,
        type: "color",
        css: "width:36px;height:30px;border:0;padding:0;background:none",
      });
      input.value = start;
      input.addEventListener("input", () => {
        set(input.value);
        text.textContent = input.value;
      });
      answer(start);
      add(
        shell(
          el(
            "div",
            { class: "sf-row-wrap", css: "height:100%;padding:0 12px" },
            input,
            text,
          ),
          {
            cls: "preview-color-picker-shell",
            contentCls: "preview-color-picker-content",
          },
        ),
      );
      break;
    }
    case "range_slider": {
      const min = Number(field.min ?? 0);
      const max = Number(field.max ?? 100);
      const input = el("input", {
        id: domId,
        class: "preview-range-slider",
        type: "range",
        min,
        max,
        step: field.step ?? 1,
      });
      input.value = initial !== "" ? initial : min;
      const text =
        field.showRangeValue &&
        el("p", { class: "sf-desc", text: input.value });
      const paint = () => {
        const percent =
          max > min ? ((Number(input.value) - min) / (max - min)) * 100 : 0;
        input.style.setProperty("--range-progress", `${percent}%`);
      };
      paint();
      input.addEventListener("input", () => {
        paint();
        set(Number(input.value));
        if (text) text.textContent = input.value;
      });
      answer(Number(input.value));
      add(title(), input, text, desc());
      break;
    }
    case "switch": {
      const on = field.onText || "On";
      const off = field.offText || "Off";
      answer(Boolean(initial));
      const text = el("span", { text: initial ? on : off });
      const toggle = button(
        {
          id: domId,
          class: `preview-switch ${initial ? "is-on" : "is-off"}`,
          role: "switch",
          "aria-checked": String(Boolean(initial)),
        },
        el("span", { class: "preview-switch__thumb" }),
      );
      toggle.addEventListener("click", () => {
        const isOn = toggle.classList.toggle("is-on");
        toggle.classList.toggle("is-off", !isOn);
        toggle.setAttribute("aria-checked", String(isOn));
        text.textContent = isOn ? on : off;
        set(isOn);
      });
      add(title(), el("div", { class: "sf-row-wrap" }, toggle, text), desc());
      break;
    }
    case "matrix": {
      const questions = getOptions(field.questions || field.matrixQuestions);
      const answers = getOptions(field.answers || field.matrixAnswers);
      const multiple = Boolean(field.allowMultiple);
      const result = {};
      answer(result, () =>
        required && Object.keys(result).length < questions.length
          ? "Answer every question."
          : "",
      );
      const body = questions.map((q, qi) =>
        el(
          "tr",
          {},
          el("th", { text: q.label }),
          answers.map((a) => {
            const input = el("input", {
              type: multiple ? "checkbox" : "radio",
              name: `${domId}-${qi}`,
              "aria-label": `${q.label}: ${a.label}`,
            });
            input.addEventListener("change", () => {
              if (!multiple) result[q.value] = a.value;
              else {
                const list = (result[q.value] || []).filter(
                  (v) => v !== a.value,
                );
                if (input.checked) list.push(a.value);
                if (list.length) result[q.value] = list;
                else delete result[q.value];
              }
              set(result);
            });
            return el("td", {}, input);
          }),
        ),
      );
      add(
        title(),
        el(
          "div",
          { class: "sf-table" },
          el(
            "table",
            {
              class: "sf-matrix",
              css: `min-width:${Math.max(420, 150 + answers.length * 90)}px`,
            },
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("th", { text: "Questions" }),
                answers.map((a) => el("th", { text: a.label })),
              ),
            ),
            el("tbody", {}, body),
          ),
        ),
        desc(),
      );
      break;
    }
    case "image_options": {
      const max = Number(field.maxImages) || 5;
      let files = [];
      const body = el("div", { css: "width:100%" });
      const count = el("p", { class: "preview-image-options-counter" });
      const input = el("input", {
        type: "file",
        accept: "image/*",
        multiple: true,
        hidden: true,
      });
      const browseText = el("span");
      const browseIcon = el("span", { "aria-hidden": "true" });
      browseIcon.innerHTML =
        '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M20 16.5v2a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-2"/></svg>';
      const browse = el(
        "label",
        { class: "preview-image-options-browse" },
        browseIcon,
        browseText,
        input,
      );
      function draw() {
        body.replaceChildren(
          files.length
            ? el(
                "div",
                { class: "preview-image-options-grid" },
                files.map((f, i) =>
                  el(
                    "div",
                    { class: "preview-image-options-card" },
                    el("img", { src: f.url, alt: `Selected image ${i + 1}` }),
                    button({
                      class: "preview-image-options-remove",
                      text: "×",
                      "aria-label": `Remove image ${i + 1}`,
                      onclick: () => {
                        URL.revokeObjectURL(f.url);
                        files.splice(i, 1);
                        draw();
                      },
                    }),
                  ),
                ),
              )
            : el(
                "div",
                { class: "preview-image-options-empty" },
                (() => {
                  const circle = el("div", { class: "preview-image-options-icon" });
                  circle.innerHTML =
                    '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';
                  return circle;
                })(),
                el("p", {
                  class: "preview-image-options-title",
                  text: placeholder || "Add your images",
                }),
                el("p", {
                  class: "preview-image-options-hint",
                  text: `Choose up to ${max} images to display as options.`,
                }),
              ),
        );
        browseText.textContent = files.length
          ? "Add more images"
          : "Browse images";
        browse.hidden = files.length >= max;
        count.textContent = `${files.length} / ${max} images selected`;
        set(files.map((f) => f.name));
      }
      input.addEventListener("change", () => {
        [...input.files]
          .filter((f) => f.type.startsWith("image/"))
          .slice(0, max - files.length)
          .forEach((f) =>
            files.push({ name: f.name, url: URL.createObjectURL(f) }),
          );
        input.value = "";
        draw();
      });
      answer([]);
      draw();
      add(
        el(
          "div",
          { class: "preview-image-options-wrapper" },
          !field.hideLabel &&
            el(
              "label",
              { class: "preview-image-options-label" },
              label,
              star(),
            ),
          el(
            "div",
            { class: "preview-image-options-box" },
            body,
            browse,
            count,
          ),
          desc(),
        ),
      );
      break;
    }
    case "file":
    case "image":
    case "file_upload": {
      const multiple = Boolean(
        setting("allowMultiple", false) || setting("multiple", false),
      );
      const types = [].concat(setting("acceptedFileTypes", []))
        .map((type) =>
          String(type).trim().toLowerCase().replace(/^\./, ""),
        )
        .filter(Boolean);
      const fileSizeLimit = Math.max(
        0,
        Number(setting("fileSizeLimit", 0)) || 0,
      );
      const maxFileSize = fileSizeLimit * 1024 * 1024;
      const numberOfFilesLimit = Math.max(
        0,
        Number(setting("numberOfFilesLimit", 0)) || 0,
      );
      const maxFiles = multiple ? numberOfFilesLimit : 1;
      let files = [];
      let error = "";
      const input = el("input", {
        id: domId,
        type: "file",
        class: "preview-file-upload-input",
        multiple,
        accept:
          types.map((t) => (/[./]/.test(t) ? t : `.${t}`)).join(",") || null,
      });
      const body = el("div", { css: "width:100%" });
      const errorNode = el("p", {
        class: "preview-file-upload-error",
        role: "alert",
        hidden: true,
      });
      function draw() {
        body.replaceChildren(
          files.length
            ? el(
                "div",
                { class: "preview-file-upload-list" },
                files.map((f, i) =>
                  el(
                    "div",
                    { class: "preview-file-upload-card" },
                    f.type === "image" && f.url
                      ? el(
                          "div",
                          { class: "preview-file-upload-image" },
                          el("img", { src: f.url, alt: f.name }),
                        )
                      : f.type === "pdf" && f.url
                        ? el("iframe", {
                            src: f.url,
                            title: f.name,
                            class: "preview-file-upload-pdf",
                          })
                      : el("div", {
                          class: "preview-file-upload-file-icon",
                          text: "FILE",
                        }),
                    el(
                      "div",
                      { class: "preview-file-upload-file-details" },
                      el("span", {
                        class: "preview-file-upload-filename",
                        text: f.name,
                      }),
                      button({
                        class: "preview-file-upload-remove",
                        text: "×",
                        "aria-label": `Remove ${f.name}`,
                        onclick: () => {
                          if (f.url) URL.revokeObjectURL(f.url);
                          files.splice(i, 1);
                          draw();
                        },
                      }),
                    ),
                    el("p", {
                      class: "preview-file-upload-size",
                      text:
                        f.size >= 1048576
                          ? `${(f.size / 1048576).toFixed(2)} MB`
                          : `${(f.size / 1024).toFixed(1)} KB`,
                    }),
                  ),
                ),
              )
            : el(
                "div",
                { class: "preview-file-upload-empty" },
                el("p", {
                  class: "preview-file-upload-placeholder",
                  text:
                    setting("placeholder", "Choose file or drag here"),
                }),
                el("p", {
                  class: "preview-file-upload-hint",
                  text: types.length
                    ? `Supported formats: ${types.join(", ").toUpperCase()}`
                    : setting("hint", "PNG, GIF, SVG."),
                }),
              ),
        );
        errorNode.textContent = error;
        errorNode.hidden = !error;
        set(files.map((f) => f.name));
      }
      const pick = (list) => {
        const errors = [];
        const next = [...list].filter((file) => {
          const extension = file.name.includes(".")
            ? file.name.split(".").pop().toLowerCase()
            : "";
          if (
            types.length > 0 &&
            !types.includes(extension)
          ) {
            errors.push(`.${extension || "unknown"} files are not allowed.`);
            return false;
          }
          if (maxFileSize > 0 && file.size > maxFileSize) {
            errors.push(
              `${file.name} exceeds the ${fileSizeLimit} MB size limit.`,
            );
            return false;
          }
          return true;
        }).map((file) => ({
          name: file.name,
          size: file.size,
          type: file.type.startsWith("image/")
            ? "image"
            : file.type === "application/pdf"
              ? "pdf"
              : "file",
          url:
            file.type.startsWith("image/") ||
            file.type === "application/pdf"
              ? URL.createObjectURL(file)
              : "",
        }));
        const combined = multiple ? files.concat(next) : next.slice(0, 1);
        const finalFiles =
          maxFiles > 0 ? combined.slice(0, maxFiles) : combined;
        if (maxFiles > 0 && combined.length > maxFiles) {
          errors.push(`You can select a maximum of ${maxFiles} files.`);
        }
        error = [...new Set(errors)].join(" ");
        files = finalFiles;
        input.value = "";
        draw();
      };
      input.addEventListener("change", () => pick(input.files));
      answer([]);
      draw();
      add(
        el(
          "div",
          { class: "preview-file-upload-wrapper" },
          !field.hideLabel &&
            el(
              "label",
              { class: "preview-file-upload-label" },
              field.label ? label : "Attachments",
              star(),
            ),
          el(
            "div",
            {
              class: "preview-file-upload-box",
              ondragenter: (e) => {
                if (
                  Array.from(e.dataTransfer?.types || []).includes("Files")
                ) {
                  e.preventDefault();
                  e.currentTarget.classList.add(
                    "preview-file-upload-box--over",
                  );
                }
              },
              ondragover: (e) => {
                if (
                  Array.from(e.dataTransfer?.types || []).includes("Files")
                ) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                }
              },
              ondragleave: (e) =>
                e.currentTarget.classList.remove(
                  "preview-file-upload-box--over",
                ),
              ondrop: (e) => {
                e.preventDefault();
                e.currentTarget.classList.remove(
                  "preview-file-upload-box--over",
                );
                pick(e.dataTransfer.files);
              },
            },
            input,
            body,
            button({
              class: "preview-file-upload-browse",
              text: setting("buttonText", "Browse file"),
              onclick: () => input.click(),
            }),
            errorNode,
          ),
          desc(),
        ),
      );
      break;
    }
    case "signature": {
      const canvas = el("canvas", {
        class: "sf-sign",
        width: 600,
        height: 150,
        "aria-label": "Signature pad",
      });
      const pen = canvas.getContext("2d");
      let drawing = false;
      const point = (e) => {
        const box = canvas.getBoundingClientRect();
        return [
          (e.clientX - box.left) * (canvas.width / box.width),
          (e.clientY - box.top) * (canvas.height / box.height),
        ];
      };
      canvas.addEventListener("pointerdown", (e) => {
        drawing = true;
        canvas.setPointerCapture(e.pointerId);
        pen.lineWidth = 2;
        pen.beginPath();
        pen.moveTo(...point(e));
      });
      canvas.addEventListener("pointermove", (e) => {
        if (drawing) {
          pen.lineTo(...point(e));
          pen.stroke();
        }
      });
      canvas.addEventListener("pointerup", () => {
        drawing = false;
        set(canvas.toDataURL());
      });
      answer("");
      add(
        title(),
        canvas,
        button({
          class: "preview-special-button",
          text: "Clear",
          onclick: () => {
            pen.clearRect(0, 0, 600, 150);
            set("");
          },
        }),
        desc(),
      );
      break;
    }
    case "product": {
      const products = (field.products || field.selectedProducts || [])
        .filter((p) => p && p.title);
      const multiple = Boolean(field.allowMultiple);
      answer(multiple ? [] : "");

      if (!products.length) {
        add(title(), el("p", { class: "sf-desc", text: "No products available." }), desc());
        break;
      }

      const items = products.map((p) => {
        const src =
          typeof p.image === "string"
            ? p.image
            : p.image?.url || p.imageUrl || p.featuredImage?.url;
        const words = String(p.description || "").trim().split(/\s+/).filter(Boolean);
        const short = words.slice(0, 10).join(" ") + (words.length > 10 ? "..." : "");

        return {
          value: p.id,
          content: el(
            "span",
            {},
            field.showProductImage !== false && src && el("img", { src, alt: p.title }),
            el(
              "div",
              { css: "padding:8px 10px;min-width:0" },
              el("div", { text: p.title }),
              short && el("div", { class: "sf-desc", text: short }),
              field.showProductPrice !== false && p.price && el("strong", { text: p.price }),
            ),
          ),
        };
      });

      const list = toggles(items, "sf-product", {
        multiple,
        container: "sf-products " + (field.productLayout === "list" ? "is-list" : ""),
      });

      const search =
        field.showSearch !== false &&
        el("input", {
          type: "search",
          class: "preview-special-button-other-input",
          placeholder: placeholder || "Search products",
          "aria-label": "Search products",
          oninput: (e) => {
            const query = e.target.value.trim().toLowerCase();
            [...list.children].forEach((card, i) => {
              card.hidden = !products[i].title.toLowerCase().includes(query);
            });
          },
        });

      add(title(), search, list, desc());
      break;
    }
    case "heading": {
      const tag = /^h[1-6]$/.test(field.headingTag) ? field.headingTag : "h2";
      add(
        el(tag, {
          class: "preview-heading-content",
          text: field.content || "Heading",
        }),
        field.description &&
          el("p", { class: "preview-heading-caption", text: field.description }),
      );
      break;
    }
    case "paragraph":
      add(rich(field.content || `<p>${label}</p>`), desc());
      break;
    case "html":
      add(title(), rich(field.customCode), desc());
      break;
    case "divider": {
      const line = el("hr", { css: "border:none;width:100%;margin:0" });
      line.style.borderTop = `2px ${field.dividerStyle || "solid"} ${field.dividerColor || "currentColor"}`;
      add(line);
      break;
    }
    case "hidden":
      // Not shown to customers, but its value is still submitted.
      ctx.values[id] = initial;
      wrap.hidden = true;
      break;
    default: {
      const types = {
        number: "text",
        url: "url",
        time: "time",
        date_time: "datetime-local",
      };
      const input = textInput(
        types[type] || "text",
        type === "number" ? { inputmode: "numeric" } : {},
      );
      answer(String(initial), textCheck);
      add(shell(textBox(input)));
    }
  }

}
