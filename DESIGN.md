# RepoMind design system

## World
A technical critical edition. Graphite ground, bone type, one safety-orange annotation. The page reads like a well-set manual; the product is shown as real interface fragments, never as illustration. Landing is Persuade; the workspace is Operate and follows the data-terminal app style.

## Direction
`type-only-statement` (seed 496931433) for the landing: the first screen is words, colour and space. `data-terminal` (seed 348844582) for the app: cards darker than the ground, 1px accent selection lines, tabular figures, colour under 3%.

## Idea sentence
On this page, the citation in the margin becomes the interface: every claim about a repository can be opened at its file and line.

## Tokens
```css
--ground: #18191b;
--surface: #222427;
--raised: #2b2d30;
--bone: #eff0f1;
--muted: #a3a5aa;
--muted-2: #7c7f85;
--accent: #ff4a1f;
--accent-ink: #18191b;
--paper: #eff0f1;
--paper-ink: #18191b;
--paper-muted: #5e6066;
--line-dark: #303236;
--line-light: #d3d5d9;
--high: #e5566f;
--medium: #e0a33e;
--low: #8a8c92;
```

## Type
- Display: Libre Franklin 700, tracking -0.035em, leading 0.92. Hero uppercase, section headings sentence case.
- Text: Source Serif 4 400/600, leading 1.55.
- Code and measurements: JetBrains Mono 400/500, only for code, paths, line numbers and figures.
- Steps: 13, 17, 22, 34, display `clamp(64px, 9vw, 150px)`.

## Shape and frame
- Landing: square corners, 28px outer margins desktop, 20px phone, no shadows at rest, no gradients, no glass.
- App: 4px radius on controls and panels, 1px lines only inside the workspace, 56px icon rail, 56px top bar.
- One accent: orange. On the app it is a 1px selection line or a risk marker, never a filled chrome surface. Primary app action is inverted bone.

## Motion
- Masked two-line headline reveal, 900ms exponential ease-out, second line +110ms.
- Section parts enter once: heading, then text, then fragment, 70ms stagger, 18px rise.
- Feedback on every control; reduced-motion keeps content and drops travel.
- The live demo runs its retrieval steps in place.

## Content rules
- No invented proof. The proof table is measured on the bundled Aurora repo.
- No eyebrow labels, no section numbers, no fake dashboards, no emoji.
- Every section has a heading; every claim about code names a file.
