# ClickFlow Recorder (Chrome Extension)

This extension records click + input flows on approved sites and replays them for QA.

## Install (Developer Mode)

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `extension` folder.
4. Pin the extension for quick access.

## Usage

1. Navigate to your staging or approved site.
2. Click **Start recording**.
3. Perform the signup + purchase flow.
4. Click **Stop recording**.
5. Click **Play steps** to replay the flow.
6. Save the flow as a template so it can be reused later.
7. (Optional) Add a Gemini API key to get suggested template names.

## Notes

- Password fields are not recorded (their values are ignored).
- For payment providers, use sandbox/test credentials.
- Use this only on sites where you have permission.
- Gemini suggestions only send action + selector metadata (no input values).

## Next steps

- Add step editing (reorder/delete steps).
- Add per-domain flow profiles.
- Add variable support for unique emails.
