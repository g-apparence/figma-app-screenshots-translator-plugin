# 🌍 Figma App Screenshot Translator

![Figma App Screenshot Translator](docs/screenshot.png)

Bulk translate all your app store screenshots in Figma using Google Gemini. No more copy-pasting!

- create your screenshots in Figma for one language
- translate in bulk to 38 languages
- automatically rename frames to `langCode_N` (e.g. `fr_1`, `fr_2`)

## ✨ Features

- Translate selected text layers.
- Bulk: translate every text inside a frame and rename it `langCode_N`.
- 38 languages supported.
- API key stored locally in Figma. (locally secured and private)

## 📦 Installation

No Node, no build — just 3 files.

1. Download the repo as ZIP (`Code → Download ZIP`) and unzip it.
2. In Figma: `Plugins → Development → Import plugin from manifest...` and select `manifest.json`.

That's it. Only `manifest.json`, `code.js`, and `ui.html` are needed at runtime.

### 🧑‍💻 Dev setup (optional)

If you want to edit the TypeScript source:

```bash
git clone <repo-url>
cd figma_translator
npm install
npx tsc        # rebuilds code.js from code.ts
```

## 🔑 Configuration

1. Get a Gemini API key on [Google AI Studio](https://aistudio.google.com/apikey).
2. Open the plugin, paste the key in the `Gemini API Key` field.

## 🚀 Usage

- **Translate Selection**: select text layers, pick a language, click.
- **Bulk Translate Frames**: select frames, pick a language, click. Frames are renamed `fr_1`, `fr_2`, etc.

## 🛠 Stack

- TypeScript (Figma sandbox)
- HTML/JS (UI iframe)
- Gemini API for translation

## Author
Made with ❤️ by Gautier. 

![ApparenceKit flutter template](docs/flutter_template.png)
Check [ApparenceKit flutter template](https://apparenceKit.dev) to bootstrap your next iOS or Android app with a beautiful design and ready-to-use components.