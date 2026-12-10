# Anything to notes

A Claude skill that turns whatever you're studying into one HTML page you can learn from. Three skills in one:

| Give it | You get |
|---|---|
| **Any material:** PDFs, slides, Word files, photos, web pages, text | Notes with stories, diagrams and every question solved step by step |
| **A YouTube video or playlist** | A course, video by video, with times you can click |
| **A codebase or GitHub link** | A guided tour, with diagrams and real code |

The page is a single file. It works offline, on a phone, in dark or light, and it prints.

### From a PDF handout
![Circuit notes](examples/images/1-files.jpg)

### From a YouTube playlist
![Neural network notes](examples/images/2-youtube.jpg)

### From a codebase
![Codebase guide](examples/images/3-codebase.jpg)

To try the real pages, download them from [`examples`](examples) and open them in a browser.

## Install

You need [Node](https://nodejs.org) 22 or newer and [Python](https://python.org) 3.10 or newer.

```
git clone https://github.com/aditya-ms-14/anything-to-notes ~/.claude/skills/anything-to-notes
cd ~/.claude/skills/anything-to-notes
npm install
pip install -r requirements.txt
```

## Use

Ask Claude Code:

> make notes from these slides, I have an exam on Friday

> turn this playlist into a course: (link)

> explain this repo to me

Or start with `/anything-to-notes`.

## What's on a page

- A story from real life before any formula
- Solved questions, easy to hard, with answers that fold away
- Basics that pop up when you click them, so you keep your place
- Sliders to play with, and diagrams that draw themselves
- Links back to the exact page, video time or line of code
- Search, progress ticks, and a "Surprise me" button

## Good to know

- Slides become pictures only if PowerPoint or LibreOffice is installed. Otherwise, save them as a PDF.
- A video needs captions.
- The notes are only as right as the checking. Read them with your brain switched on.
- The neural networks example is based on [3Blue1Brown's series](https://www.youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi). Watch it.

MIT licence. Uses [KaTeX](https://katex.org), [yt-dlp](https://github.com/yt-dlp/yt-dlp), [PyMuPDF](https://pymupdf.readthedocs.io), and the Chakra Petch and Atkinson Hyperlegible fonts.
