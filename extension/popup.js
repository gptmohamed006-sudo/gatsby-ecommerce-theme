const recordButton = document.getElementById("recordButton");
const stopButton = document.getElementById("stopButton");
const playButton = document.getElementById("playButton");
const clearButton = document.getElementById("clearButton");
const statusText = document.getElementById("statusText");
const templateNameInput = document.getElementById("templateName");
const saveTemplateButton = document.getElementById("saveTemplateButton");
const suggestNameButton = document.getElementById("suggestNameButton");
const templateSelect = document.getElementById("templateSelect");
const loadTemplateButton = document.getElementById("loadTemplateButton");
const templateStatus = document.getElementById("templateStatus");
const geminiKeyInput = document.getElementById("geminiKeyInput");
const saveGeminiKeyButton = document.getElementById("saveGeminiKeyButton");
const geminiStatus = document.getElementById("geminiStatus");

const updateStatus = (state) => {
  recordButton.disabled = state.isRecording;
  stopButton.disabled = !state.isRecording;
  statusText.textContent = state.isRecording
    ? "Recording steps..."
    : "Idle";
};

const send = (type, payload = {}) =>
  chrome.runtime.sendMessage({ type, ...payload });

const setTemplateStatus = (message) => {
  templateStatus.textContent = message;
};

const setGeminiStatus = (message) => {
  geminiStatus.textContent = message;
};

const renderTemplates = (names) => {
  templateSelect.innerHTML = "";
  if (!names.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No templates";
    templateSelect.append(option);
    templateSelect.disabled = true;
    loadTemplateButton.disabled = true;
    setTemplateStatus("No templates saved yet.");
    return;
  }

  templateSelect.disabled = false;
  loadTemplateButton.disabled = false;
  names.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    templateSelect.append(option);
  });
  setTemplateStatus(`Loaded ${names.length} template(s).`);
};

const sync = async () => {
  const state = await chrome.runtime.sendMessage({ type: "GET_STATE" });
  updateStatus(state);
  const { names } = await chrome.runtime.sendMessage({
    type: "LIST_TEMPLATES",
  });
  renderTemplates(names || []);
  const gemini = await chrome.runtime.sendMessage({ type: "GET_GEMINI_KEY" });
  setGeminiStatus(
    gemini?.hasKey ? "Gemini API key saved." : "No API key saved yet."
  );
};

recordButton.addEventListener("click", async () => {
  await send("SET_RECORDING", { isRecording: true });
  await sync();
});

stopButton.addEventListener("click", async () => {
  await send("SET_RECORDING", { isRecording: false });
  await sync();
});

playButton.addEventListener("click", async () => {
  await send("PLAY_STEPS");
});

clearButton.addEventListener("click", async () => {
  await send("CLEAR_STEPS");
});

saveTemplateButton.addEventListener("click", async () => {
  const name = templateNameInput.value.trim();
  if (!name) {
    setTemplateStatus("Please enter a template name before saving.");
    return;
  }
  const { steps } = await chrome.runtime.sendMessage({ type: "GET_STATE" });
  if (!steps?.length) {
    setTemplateStatus("No recorded steps to save yet.");
    return;
  }
  await send("SAVE_TEMPLATE", { name, steps });
  templateNameInput.value = "";
  await sync();
  setTemplateStatus(`Saved template “${name}”.`);
});

suggestNameButton.addEventListener("click", async () => {
  const { steps } = await chrome.runtime.sendMessage({ type: "GET_STATE" });
  if (!steps?.length) {
    setTemplateStatus("No recorded steps to name yet.");
    return;
  }
  setTemplateStatus("Requesting suggestion from Gemini...");
  const response = await chrome.runtime.sendMessage({
    type: "SUGGEST_TEMPLATE_NAME",
    steps,
  });
  if (response?.suggestion) {
    templateNameInput.value = response.suggestion;
    setTemplateStatus("Suggestion added to the name field.");
  } else {
    setTemplateStatus(response?.error || "No suggestion returned.");
  }
});

loadTemplateButton.addEventListener("click", async () => {
  const name = templateSelect.value;
  if (!name) return;
  const response = await chrome.runtime.sendMessage({
    type: "LOAD_TEMPLATE",
    name,
  });
  if (response?.template?.steps) {
    setTemplateStatus(`Loaded template “${name}” (${response.template.steps.length} steps).`);
  } else {
    setTemplateStatus("Could not load that template.");
  }
});

saveGeminiKeyButton.addEventListener("click", async () => {
  const apiKey = geminiKeyInput.value.trim();
  if (!apiKey) {
    setGeminiStatus("Please paste your Gemini API key first.");
    return;
  }
  await chrome.runtime.sendMessage({ type: "SET_GEMINI_KEY", apiKey });
  geminiKeyInput.value = "";
  await sync();
  setGeminiStatus("Gemini API key saved.");
});

sync();
