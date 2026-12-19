---
name: create-video
description: Create a video (promo, explainer, animated diagram, product demo, title sequence) as an MP4 file. Use when the user asks for a video or animation they can play or share. The agent must build it with Remotion, writing React code that renders to MP4. If Remotion is not on the machine, tell the user it must be installed first.
---

# Create video

Videos are code. Write the animation as React components and render it to MP4 with **Remotion**. Do not use another video tool.

## Step 1: check that Remotion is available

Look for an existing Remotion project (a folder with `remotion` in its `package.json` and `node_modules`), or check that Node is present:

```
node -v
npm -v
```

- Remotion found, or a project folder exists: go to step 2.
- Remotion not found: **stop and tell the user "Remotion is not installed on this machine. We need to install it first. Want me to set it up?"** Do not install it, and do not switch to another tool, until the user says yes.
- Node missing: tell the user Node.js is needed before Remotion can be installed.

Remotion is free for individuals and companies of up to 3 people. Larger companies need a paid license. Mention this when installing for a company.

## Step 2: set up a project (only after the user agreed)

Use a folder outside any repo unless the user names one. Create it by hand so nothing asks questions:

```
npm init -y
npm i remotion @remotion/cli @remotion/bundler react react-dom
```

The first render downloads a headless Chrome. This is normal.

Layout:

- `src/index.ts`: `registerRoot(Root)`.
- `src/Root.tsx`: a `<Composition id durationInFrames fps width height component />`.
- one file per video, for example `src/Promo.tsx`.

Entry files must be `.ts` / `.tsx`. With `.js` / `.jsx` the bundler failed.

## Step 3: plan before coding

- Ask for length, format and message if missing. Default: 1920x1080, 30 fps, 30 to 120 seconds.
- Split the video into scenes of 5 to 20 seconds, each with one idea. Keep a list of `[Scene, frames]` and place them with `<Sequence from durationInFrames>`.
- Everything animates from `useCurrentFrame()`. No timers, no CSS transitions, no `Math.random()`. Use `random('seed')` from Remotion if you need noise.
- Use `interpolate` or an easing helper to drive each property. Fade each scene in and out for about 12 frames.
- Give every scene a big short headline plus one or two supporting facts. Do not fill the frame with text.
- Draw artwork with SVG and CSS, or use files from `public/` with `staticFile()`. Do not invent logos or use someone's brand marks unless the user supplied them.
- 3D looks (a phone split into layers, a card flipping) work with CSS `perspective`, `transformStyle: 'preserve-3d'` and `translateZ`.
- Facts on screen (specs, numbers, dates) must come from the user or a source you checked. Say which ones you could not verify.

## Step 4: check before the full render

A full render takes minutes. First render stills of key frames and look at them:

```
npx remotion still src/index.ts <CompositionId> out/f100.png --frame=100
```

Check one frame per scene, including the middle of a transition. Fix overlaps, clipped text and wrong colors, then render:

```
npx remotion render src/index.ts <CompositionId> out/video.mp4
```

Report the path, length, resolution and file size. Say that you checked stills and that you did not watch the video.

## Audio

The video is silent unless the user gives audio. Use Remotion's `<Audio src={staticFile('music.mp3')} />` (volume and fades are props), or mix a track in afterwards with ffmpeg. Do not use music or voice you do not have the rights to. Ask where the file comes from.

## Pitfalls

- **Encoding:** on Windows, do not edit `.tsx` files with PowerShell `Get-Content -Raw | Set-Content`. It turns `″ ● … ·` into junk like `â€³`. Use the Edit tool, or write with `[IO.File]::WriteAllText` as UTF-8.
- Render time grows with length and with heavy frames (big images, many animated SVG elements). Use `--concurrency` to control CPU use.
- Remotion does not make footage, people or photoreal scenes. It makes motion graphics.
- Keep the output in an `out/` folder inside the project. Do not commit rendered videos or `node_modules`.
