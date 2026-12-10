# Skill 1: any material to notes

PDFs, slides, Word files, e-books, photos of handwriting, web pages, notebooks, plain text, or only a topic.

## Read

```
python scripts/read_files.py <notes folder> <files, folders or web addresses>
```

It saves the words page by page in `source/s1.txt` and a picture of every page in `source/s1/`.

- **Read all the text files first**, then look at the pictures of pages marked "almost no words". Handwriting, scans and diagrams exist only in the pictures.
- Look at pages with sums even when they have text. Fractions, powers and diagrams come out scrambled as text.
- No PowerPoint or LibreOffice on this computer means no slide pictures. If slides look like they lean on pictures, ask for a PDF.
- A web page that comes back almost empty needs a browser. Use your own web tools, save the text as a file, and run the reader on that.
- For pasted text, save it as a `.txt` file and run the reader on that.
- For only a topic, skip the reader. Leave `sources` empty and say on the first page that it's from general knowledge.

## Plan

- If there's a syllabus, follow its order and cover every line of it. Otherwise follow the material.
- Page 0 holds the basics other pages lean on: old formulas, units, words. Make each one an `@f` card so it can pop up anywhere.
- End with a revision page (`=page revise|The night before`): every formula on one screen, and a "which method do I use?" table.

## Write

- Give each section its pages (`==id|Title|s1:14-22`) and each question its page (`@s1:18`). The build turns these into a page-by-page guide to their own file, which people love because they can study with it open.
- Solve **every** question in the material, then add a few of your own in kinds it missed.
- Reuse their best diagrams with `scripts/crop.py` and `@pic`. Redraw the ones that are blurry.
- When the source has a mistake, don't quietly fix it. Say so, because they'll otherwise think the notes are wrong.

Then go back to step 5 of SKILL.md.
