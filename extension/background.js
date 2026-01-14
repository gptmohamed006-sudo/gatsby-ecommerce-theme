const DEFAULT_STATE = {
  isRecording: false,
  steps: [],
  templates: {},
  geminiApiKey: "",
};

const getState = async () => {
  const stored = await chrome.storage.local.get(DEFAULT_STATE);
  return {
    isRecording: stored.isRecording ?? false,
    steps: stored.steps ?? [],
    templates: stored.templates ?? {},
    geminiApiKey: stored.geminiApiKey ?? "",
  };
};

const setState = async (updates) => {
  await chrome.storage.local.set(updates);
};

const sendToActiveTab = async (message) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, message);
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set(DEFAULT_STATE);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handle = async () => {
    switch (message.type) {
      case "SET_RECORDING": {
        await setState({ isRecording: message.isRecording });
        await sendToActiveTab({
          type: "RECORDING_UPDATED",
          isRecording: message.isRecording,
        });
        break;
      }
      case "ADD_STEP": {
        const state = await getState();
        await setState({ steps: [...state.steps, message.step] });
        break;
      }
      case "CLEAR_STEPS": {
        await setState({ steps: [] });
        break;
      }
      case "SAVE_TEMPLATE": {
        const state = await getState();
        const name = message.name?.trim();
        if (!name) break;
        await setState({
          templates: {
            ...state.templates,
            [name]: {
              steps: message.steps,
              savedAt: Date.now(),
            },
          },
        });
        break;
      }
      case "LOAD_TEMPLATE": {
        const state = await getState();
        const template = state.templates?.[message.name] ?? null;
        if (template?.steps) {
          await setState({ steps: template.steps });
        }
        sendResponse({ template });
        break;
      }
      case "LIST_TEMPLATES": {
        const state = await getState();
        const names = Object.keys(state.templates || {}).sort();
        sendResponse({ names });
        break;
      }
      case "SET_GEMINI_KEY": {
        const key = message.apiKey?.trim() ?? "";
        await setState({ geminiApiKey: key });
        sendResponse({ ok: true });
        break;
      }
      case "GET_GEMINI_KEY": {
        const state = await getState();
        sendResponse({ hasKey: Boolean(state.geminiApiKey) });
        break;
      }
      case "SUGGEST_TEMPLATE_NAME": {
        const state = await getState();
        if (!state.geminiApiKey) {
          sendResponse({ error: "Missing Gemini API key." });
          break;
        }
        const steps = message.steps ?? state.steps ?? [];
        const safeSteps = steps.map((step) => ({
          action: step.action,
          selector: step.selector,
        }));
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${state.geminiApiKey}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                contents: [
                  {
                    role: "user",
                    parts: [
                      {
                        text: `Provide a short, friendly template name (max 6 words) for this flow. Steps: ${JSON.stringify(
                          safeSteps
                        )}`,
                      },
                    ],
                  },
                ],
              }),
            }
          );
          const data = await response.json();
          const suggestion =
            data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
          sendResponse({ suggestion });
        } catch (error) {
          sendResponse({ error: "Gemini request failed." });
        }
        break;
      }
      case "PLAY_STEPS": {
        const state = await getState();
        await sendToActiveTab({ type: "PLAY_STEPS", steps: state.steps });
        break;
      }
      case "GET_STATE": {
        const state = await getState();
        sendResponse(state);
        break;
      }
      default:
        break;
    }
  };

  handle();
  return true;
});
