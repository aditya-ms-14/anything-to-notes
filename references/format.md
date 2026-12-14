# The notes format

A notes folder looks like this:

```
my-notes/
  notes.json      title, colours, sources
  pages/          00-basics.txt, 01-first.txt, 02-second.txt ...   (you write these)
  pics/           pictures used in the notes
  source/         what the readers saved (not part of the page)
  widgets.js      sliders to play with (optional)
```

Contents: [notes.json](#notesjson) · [A page](#a-page) · [Words](#words) · [Blocks](#blocks) · [Questions](#questions) · [Diagrams](#diagrams) · [Pictures and code](#pictures-and-code) · [Sliders](#sliders)

## notes.json

The readers start this file and fill in `sources`. Add the rest.

```json
{
  "title": "Operating Systems",
  "subtitle": "Five modules, 120 questions solved step by step.",
  "brand": "OS notes",
  "mode": "notes",
  "unit": "Module",
  "sources": {
    "s1": { "name": "Unit 1.pdf", "unit": "page" },
    "v1": { "name": "Lecture 1", "unit": "time", "url": "https://www.youtube.com/watch?v=..." },
    "code": { "name": "my-app", "unit": "file", "root": "../my-app", "url": "https://github.com/me/my-app/blob/main/" }
  },
  "chat": { "A": "Sam", "B": "Riya" },
  "welcome": ["A: I made you notes.", "B: Who hurt you."],
  "autolink": { "Ohm's law": "ohm", "Big O": "bigo" },
  "colors": { "gold": "#F0C85A" }
}
```

- `colors` changes the base colours. For a whole new colour scheme, including each module's own accent (`[data-c="1"]` to `[data-c="5"]`), put a `style.css` in the notes folder: it is added after the built-in styles.
- `mode`: `notes`, `youtube` or `codebase`. It sets the wording on the page.
- `unit`: the word before each number, such as Module, Chapter, Video, Part.
- `chat` (optional): two people who banter. First speaker on the left.
- `autolink` (optional): words that become pop-up links in solutions. Left side is the word, right side is an `@f` card.
- `start`: `"light"` to open in light mode. `file`: name of the HTML file. `credit`: a line at the bottom of the home page.

## A page

```
=page 2|Processes and threads|Who gets the CPU, and for how long.|short=Processes|src=s1
A first line or two that says what this page is about.

==sched|Scheduling: who goes next|14-22
```

- `=page 0` is the basics page. `1, 2, 3...` are numbered. A word, like `=page revise|...`, is an extra page.
- `short=` is the name on the tab. `src=` is the source this page comes from.
- `==id|Title|where` starts a section. The id is short, lowercase and unique in the whole set. `where` is the place in the source: pages `14-22`, a time `3:10-5:40`, or a file `src/app.py:10-60`. Use `key:where` for another source, and `;` between several: `s1:14-22;s2:3`.

## Words

| You write | You get |
|---|---|
| `**bold**`, `*italic*`, `` `code` `` | bold, italic, code |
| `$x^2$` and `$$\frac{a}{b}$$` | formulas, in the line or on their own. Write `\$` for money |
| `[[sched\|scheduling]]` | a link to a section or question |
| `[[f-ohm\|Ohm's law]]` | a pop-up of that `@f` card |
| `[[https://...\|a page]]` | a web link |
| `[4:15]` on a video page | a link to that moment in the video |
| `` `src/app.py:40` `` with a code source | a link to that line. The build warns if it doesn't exist |
| `- item` | a bullet (a numbered step inside a question) |
| `a \|\| b \|\| c` | a table row |

## Blocks

A block starts with `@name` and runs to the next one. Most take an optional title on the same line.

| Block | What it's for |
|---|---|
| `@story Title` | the idea as something from real life. Start every section with one |
| `@map` | rows of `story thing \|\| real thing`, tying the story to the subject |
| `@p` | plain paragraphs. Text straight after `==` doesn't need it; text after another block does |
| `@sub Title` | a small heading and text |
| `@idea` | one big sentence to remember |
| `@formula Title` | the black and gold box. The first in a section also becomes a pop-up |
| `@f id\|Title` | a pop-up card for a basic. `eg: ` lines become examples |
| `@need` | `ohm, kcl, vdiv`: buttons for the basics this page uses |
| `@read` | rows of `symbol \|\| how to say it` |
| `@why Title` | why it works, for the curious |
| `@recipe Title` | numbered steps that solve any question of this kind |
| `@try Title` | a worked example with real numbers. `- ` lines become steps |
| `@trap` / `@tip` | a common mistake / a shortcut |
| `@slip Title` | a mistake in the source, and what's right. Also listed on the last page |
| `@table` | first row is the heading. `@table nohead` for none |
| `@chat` | `A: ...` and `B: ...` lines, a short joke. `N: ...` for a stage note |

## Questions

```
??+ Scheduling 1 @s1:18 | Three jobs take 5, 3 and 8 ms. Find the average wait, first come first served.
? The average time each job spends waiting before it starts.
> Draw the timeline first.
& gantt
- The first waits 0, the second waits 5, the third waits $5+3=8$.
- Average: $\frac{0+5+8}{3}=4.33$.
= **4.33 ms**
# Shortest first would give 3.67 ms, so this is worse, as expected.
~ A note. Start it with ~! if it's about a mistake in the source.
```

`??+` starts open, `??` starts folded. Open the first one of each topic. `@s1:18` is where it comes from; leave it out for extra practice. Every question needs a `=` answer. `?`, `>`, `&` and `#` are optional. `&` lists pop-up cards. Inside a question use `@@ckt`, `@@wave`, `@@pic`, `@@snip`, `@@table`, or `@@code py` ... `@@end`. Put a drawing that gives the answer away after the steps.

## Diagrams

**Boxes and arrows** lay themselves out:

```
@flow What happens when you press Send
Browser -> Server : your message
Server -> Database -> Server
Server -> Browser : the reply
Server {g}
```

`{g}` makes a box gold. A line with only `{lr}` draws it left to right, for short chains. Keep it under about 10 boxes, and keep names short.

**Circuits and block diagrams** use grid positions (`x,y`, y goes down):

```
@ckt A simple loop
V 0,2 0,0 12 V
R 0,0 2,0 4 Ω
R 2,0 2,2 8 Ω
W 2,2 0,2
```

Two-ended parts: `R` resistor, `V` voltage source (+ at the second point), `I` current source, `E`/`F` dependent sources, `B` battery, `C`, `L`, `D` diode, `Z` zener, `K` LED, `P` photodiode, `S` switch, `X` box, `H` meter, `Y` variable resistor. Others: `W` wire, `N` node, `O` terminal, `G` ground, `T` text, `A` arrow, `M` mesh loop, `U x,y w,h` box, `AR` arrow line, `OA` op-amp, `Q` transistor, `J` JFET, `MS` MOSFET, and `AND OR NOT NAND NOR XOR XNOR`. Options go last: `{l}` label on the other side, `{2}` second colour, `{g}` gold.

**Timing diagrams:** `@wave` then lines like `CLK 010101`.

**Anything else:** save your own SVG in `pics/` and use `@svg file.svg|caption`. Use the page's colours through these classes so it works in light and dark: lines `c1 c2 ck dash`, fills `f1 f2 fill1 blk blkg`, text `t t1 t2 tm`.

## Pictures and code

- `@pic file.jpg s1:14|What to notice in it.` shows `pics/file.jpg` and says where it's from. Cut one out of a page with `python scripts/crop.py source/s1/014.jpg 0.1,0.2,0.9,0.6 pics/file.jpg`.
- `@snip src/app.py:40-58|What this does.` copies those lines from the real file, so they can't be wrong. Use this, never retyped code, for a codebase.
- `@code py|Caption` then the code, for short examples you write yourself.
- `@tree Title` then indented names: `src/` and, two spaces in, `app.py | where it starts`.

## Sliders

`@widget ohm` shows the slider called `ohm` in `widgets.js`:

```js
widget('ohm', {
  title: 'Be the battery', hint: 'Push harder and watch the current.', alt: 'A bar that grows with current',
  w: 560, h: 80,
  sliders: [{ label: 'Voltage', min: 0, max: 12, step: 0.5, val: 6 }],
  draw(V) {
    const I = V / 4;
    return [`<rect x="20" y="20" width="${40 * I}" height="40" class="f1"/>`, `<strong>${n2(I)} A</strong> through 4 Ω`];
  }
});
```

`draw` gets the slider values and returns the picture and the line under it. `toggler` does the same with on/off switches. `plane(w, h, x0, x1, y0, y1)` gives graph paper for curves. One good slider per hard idea beats five decorative ones.
