# Skill 2: YouTube video or playlist to notes

## Read

```
python scripts/read_youtube.py <notes folder> "<link>"
python scripts/read_youtube.py <notes folder> "<playlist link>" --from 1 --to 5
```

It saves what is said in `source/v1.txt`, `v2.txt` and so on, with a `[minute:second]` mark every half minute, under the video's own chapter names when it has them. `--lang hi` asks for another language.

- Long playlist? Do it in batches of about five and build after each. Running it again carries on and keeps what's there.
- **Automatic captions get names and technical words wrong.** Fix them from what you know, and from the title and description. If you can't tell what was meant, leave it out.
- Captions don't show what was drawn on screen. When the speaker says "as you can see here", work out the diagram yourself and draw it, or send the reader to that time.
- No captions at all? Say which videos. Never write notes about what you imagine was said.

## Plan

One numbered page per video, in playlist order, with `src=v1`, `src=v2`. Add page 0 only if the whole series assumes something a beginner wouldn't know. For a single long video, make one page per big chapter, all with `src=v1`.

## Write

```
=page 1|What a neural network is|How a pile of numbers reads your handwriting.|short=The idea|src=v1

==neuron|A neuron is just a number|2:30-4:10
@story ...
```

- The video's order is usually the right order. Give every section its time range, so each heading links to that moment.
- **Teach the content; don't report on the video.** "A neuron holds a number from 0 to 1", not "the speaker then explains that neurons hold numbers".
- Put `[4:15]` beside the moments worth watching: a demo, an animation, a tricky step.
- Do the examples the video does, with every step written out, since that's what goes by too fast.
- End each video with 5 to 10 questions: some recall, some "why", some where they work something out. Give each a time (`@3:40`) to go back to.
- Finish the page with an `@idea`: the whole video in one sentence.
- Use your own words. The captions belong to the person who made the video. Set `credit` in `notes.json` to the channel's name, with a link.

Then go back to step 5 of SKILL.md.
