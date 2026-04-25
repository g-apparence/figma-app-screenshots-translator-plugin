# 🌍 Figma App Screenshot Translator 

Figma plugin that translates your text layers using Google Gemini.

## ✨ Features

- Translate selected text layers.
- Bulk: translate every text inside a frame and rename it `langCode_N`.
- 38 languages supported.
- API key stored locally in Figma. (locally secured and private)

## 📦 Installation

1. Clone the repo.
   ```bash
   git clone <repo-url>
   cd figma_translator
   ```
2. Install deps.
   ```bash
   npm install
   ```
3. Build.
   ```bash
   npx tsc
   ```
4. In Figma: `Plugins → Development → Import plugin from manifest...` and select `manifest.json`.

## 🔑 Configuration

1. Get a Gemini API key on [Google AI Studio](https://aistudio.google.com/apikey).
2. Open the plugin, paste the key in the `Gemini API Key` field.

## 🚀 Usage

- **Translate Selection**: select text layers, pick a language, click.
- **Bulk Translate Frames**: select frames, pick a language, click. Frames are renamed `fr_1`, `fr_2`, etc.

## 🛠 Stack

- TypeScript (Figma sandbox)
- HTML/JS (UI iframe)
- Gemini 2.5 Flash API
