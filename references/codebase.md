# Skill 3: codebase to HTML guide

## Read

```
python scripts/read_code.py <notes folder> <project folder or GitHub link>
```

It saves `source/map.md`: what's in the project, where it starts, which files lean on which, its web addresses and settings. It only reads, and it leaves `.env` and key files shut. You should too.

Use the map to choose what to read, then **read the real files**. In this order:

1. The README and the file where it starts.
2. The files the others rely on most.
3. One real action from start to finish, such as "someone presses Send". Follow every call.

Don't explain a file you haven't opened. Function names lie.

## Plan

Four to seven parts. This order works for most projects:

1. **What it is.** What it does and for whom, in plain words, with one diagram of the big pieces.
2. **A tour of the folders.** `@tree`, with one line on what each is for.
3. **One thing, start to finish.** The most important action, step by step through the real code. This is the heart of the guide.
4. **The clever parts.** One part for each piece that's hard to understand.
5. **The data.** What's stored and what it looks like, if that matters.
6. **Run it and change it.** How to start it, and three small changes to try: "to add a new page, edit this file".

## Write

- **Show real code with `@snip path:10-24`.** The build copies it from the file, so it can't be wrong, and it warns you if the lines don't exist. Five to twenty lines each.
- After each snippet, say what it does in plain words, then why it's done that way.
- Mention files as `` `src/app.py:40` ``. They turn into links, and the build warns about any that don't exist.
- Draw with `@flow`: one picture of the big pieces, and one per journey. Label the arrows with what travels along them.
- Make the story fit the project: a restaurant kitchen for a web server, a librarian for a search engine. One story that lasts the whole guide beats a new one each page.
- Found a bug, or something that isn't what it seems? Use `@slip`. Be sure first, and be kind.
- Say "it looks like" when you're inferring the reason for something. Say nothing about how fast or how good it is unless you measured it.
- Questions should make people open the code: "Which file would you change to ...?", "What happens if ...?"

Before sharing a guide outside the team, check that the project is public. Delete `url` in `notes.json` to turn links off.

Then go back to step 5 of SKILL.md.
