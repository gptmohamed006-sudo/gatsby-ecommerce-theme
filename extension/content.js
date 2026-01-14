const RECORDABLE_EVENTS = ["click", "change", "submit"];

const getCssPath = (element) => {
  if (!(element instanceof Element)) return "";

  const parts = [];
  let current = element;

  while (current && parts.length < 4) {
    const tag = current.tagName.toLowerCase();
    if (current.id) {
      parts.unshift(`#${current.id}`);
      break;
    }

    const className = current.className
      ? current.className
          .toString()
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .join(".")
      : "";
    const selector = className ? `${tag}.${className}` : tag;

    parts.unshift(selector);
    current = current.parentElement;
  }

  return parts.join(" > ");
};

const buildStep = (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return null;

  const selector = getCssPath(target);
  if (!selector) return null;

  if (event.type === "change") {
    const input = target;
    const type = input.getAttribute("type") || input.type || "";
    const isSensitive = type.toLowerCase() === "password";
    return {
      action: "input",
      selector,
      value: isSensitive ? "" : input.value,
      timestamp: Date.now(),
      isSensitive,
    };
  }

  if (event.type === "submit") {
    return {
      action: "submit",
      selector,
      timestamp: Date.now(),
    };
  }

  return {
    action: "click",
    selector,
    timestamp: Date.now(),
  };
};

const playStep = async (step) => {
  const element = document.querySelector(step.selector);
  if (!element) return;

  if (step.action === "click") {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return;
  }

  if (step.action === "input") {
    if (step.isSensitive) return;
    element.focus();
    element.value = step.value ?? "";
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }

  if (step.action === "submit") {
    if (element instanceof HTMLFormElement) {
      element.requestSubmit();
    } else {
      element.dispatchEvent(new Event("submit", { bubbles: true }));
    }
  }
};

const playSteps = async (steps) => {
  for (const step of steps) {
    await new Promise((resolve) => setTimeout(resolve, 750));
    await playStep(step);
  }
};

let isRecording = false;

const handler = (event) => {
  if (!isRecording) return;

  const step = buildStep(event);
  if (!step) return;

  chrome.runtime.sendMessage({ type: "ADD_STEP", step });
};

const startRecording = () => {
  if (isRecording) return;
  isRecording = true;
  RECORDABLE_EVENTS.forEach((eventName) =>
    document.addEventListener(eventName, handler, true)
  );
};

const stopRecording = () => {
  if (!isRecording) return;
  isRecording = false;
  RECORDABLE_EVENTS.forEach((eventName) =>
    document.removeEventListener(eventName, handler, true)
  );
};

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "RECORDING_UPDATED") {
    if (message.isRecording) {
      startRecording();
    } else {
      stopRecording();
    }
  }

  if (message.type === "PLAY_STEPS") {
    stopRecording();
    playSteps(message.steps || []);
  }
});

chrome.runtime.sendMessage({ type: "GET_STATE" }, (state) => {
  if (state?.isRecording) {
    startRecording();
  }
});
