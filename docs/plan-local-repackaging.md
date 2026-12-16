# Plan: repackaging on the phone

Status: approved by the owner 2026-12-11. Checks done the same day (below). Steps 1 and 2 built the same day (`src/lib/pieces.ts`).

## Goal

Play more files as they are, with the phone's own player, so the Silo server repackages and converts less. First
for the problems we have now in Firefox for Android: crackling AAC sound and Matroska files.

## What phones can do (checked 2026-12-11, MDN's browser data 8.1.13)

| | Firefox Android | Chrome Android | iPhone Safari |
|---|---|---|---|
| Feed the player in pieces (Media Source) | yes | yes | yes, from iOS 17.1 (its own variant) |
| WebCodecs (Silo's web engine is built on it) | **no** | yes | yes |

So Silo's own browser engine, which decodes with WebCodecs and draws the picture itself, can't help Firefox for
Android. Feeding the phone's own player in pieces can, and it keeps hardware decoding, the browser's own sound and
picture sync, full screen, and the Firefox orientation fix as they are.

## How

Mediabunny (MPL-2.0, free to use in Mobale; loaded only when needed) reads the original file from the server in
ranges, as Silo's engine does, and rewrites it into short MP4 pieces without converting anything. Mobale hands the
pieces to the phone's player. Silo's own engine code is AGPL, so none of it is copied; Mobale writes its own.

### Step 1: repackaging (no wasm)

- Matroska (MKV) files play in Firefox as they are. Today Firefox gets the server's repackaged copy, because it
  downloads a whole MKV before it starts one.
- AAC sound starts right: Mobale writes the pieces itself and leaves out the start delay that makes Firefox crackle
  (silo-server issue 2441), so Firefox can get the original file instead of the server's HLS.
- Changing the audio track no longer reloads from the server: the file holds every track, and Mobale just picks
  another one (Silo's `client_selected_audio_track_v1`).
- The server is told what Mobale can now play, so it chooses "original file" more often. When something fails,
  Mobale asks the server for its own version, as today.

### Step 2: Dolby and DTS sound (small wasm)

Phones can't decode AC-3, E-AC-3, DTS or TrueHD sound, so today the server converts the sound of those films. In
this step a small FFmpeg build compiled to wasm, with only those decoders, turns that sound into FLAC (lossless)
on the phone, which goes into the same pieces. The picture is never converted: converting video in software on a
phone is far too slow and drains the battery. It is our own FFmpeg build (LGPL), not Silo's.

## Checks (done 2026-12-11)

Firefox 162 on the Android 14 emulator, test files with a 440 Hz tone; a test page records the sound Firefox
produces and counts breaks in the wave (it found the 100 breaks a deliberately broken file has; desktop Chrome and
Firefox play every file clean).

1. **The crackle.** Silo's repackaged stream (fragmented MP4 with converted AAC, made with Silo's own ffmpeg flags):
   449 breaks in 10 s, about one per sound frame. The same stream without the start-delay marker (edit list): none.
   A plain MP4: none. **The unchanged Silo stream fed through Media Source: none.** So the bug is Firefox's direct
   playback of fragmented MP4 with an edit list; anything fed in pieces avoids it.
2. **Reading the stream from a page.** The demo server allows it: a ranged read of a stream link from
   mobale.pages.dev, through the relay's redirect, answered 206 with the bytes. The owner's server runs the same Silo,
   but wasn't probed.
3. **Seeking.** A prototype (Mediabunny reads an MKV, writes 6-second MP4 pieces, Media Source plays them) on a
   180 s, 720p H.264/AAC MKV: playing 0.5 s after start; seeks ready in 0.1 to 0.6 s; no sound breaks at the joins
   between pieces in 26 s of play. Each piece took about 0.14 s to build.
   Not measured: a real phone's speed, a real network, and large real films.

## Step 1 as built (2026-12-11)

- Firefox for Android only. Original files go through pieces: 2 s first piece after a start or a jump, then 6 s;
  up to 30 s (and 60 MB) ahead, 20 s kept behind. The redirect to the stream is followed once.
- Checked on the demo server in Firefox 162 on the emulator: an H.264 MP4 film and a 4K HEVC MKV clip
  came as original files and played through pieces; no dropped frames on H.264. Seeks were ready in about 1.5 s over
  the internet (Chrome's direct playback: 0.5 to 0.9 s on desktop). The 4K HEVC film dropped most frames, but that is
  the emulator's software decoder.
- The sound track choice was checked with a local two-track MKV (440 and 880 Hz): the right track each time, through
  seeks, to the end. The demo server has no H.264 MKV with two tracks; its HEVC ones get converted on the emulator.

## Step 2 as built (2026-12-11)

- Instead of our own FFmpeg build, Mediabunny's ready-made decoder extensions (MPL-2.0, same version as Mediabunny):
  `@mediabunny/ac3` (AC-3, E-AC-3), `@mediabunny/dts`, `@mediabunny/truehd`, and `@mediabunny/flac-encoder`. Each is
  small wasm, loaded only when a film needs it. The site's content rules allow wasm (`'wasm-unsafe-eval'`).
- When the browser can't play the film's sound in MP4, the sound is decoded and written into each piece as stereo
  16-bit FLAC, cut exactly at the piece's start and end, so pieces join without gaps. The picture is copied as is.
- Mobale tells the server it decodes these four itself, so the server sends the original file instead of converting.
- Checked on the demo server in Firefox 162 on the emulator: DTS and TrueHD films played with sound (the recorded
  level moved with the film) and kept playing through seeks; in desktop Firefox posing as Android, switching to the
  AC-3 and E-AC-3 tracks of a TrueHD film also played with sound. A piece of a 36 Mbit/s film took 0.5 to 2.6 s to
  fetch and build, mostly the download. Not measured: battery and heat on a real phone.

## Cost

- Step 1: the biggest part of the work is seeking and keeping the right amount buffered. No server change.
- Step 2: a wasm build to set up, plus checking battery and heat on a real phone.
- Until it is proven, it runs only on Firefox for Android (where it helps most); others keep today's path.

## Chrome for Android, limited (owner 2026-12-15)

- Chrome for Android now tells the server what pieces can play (Matroska, Dolby and DTS sound, any sound track), but
  uses pieces only where its own playback can't: sound it can't decode, a container it doesn't read, or a sound track
  other than the first. Everything else plays directly, as before (`piecesFor` in `src/lib/playback.ts`). The Dolby
  and DTS setting (Settings → Audio) shows there too.
- Checked in desktop Chromium posing as Chrome for Android, with the server's plans pointed at local test MKVs (the
  demo server converts its MKVs for remote viewers): DTS 5.1 and TrueHD played through pieces; a FLAC + AAC MKV played
  directly on its first track and through pieces after switching to the AAC track; seeks to 60 s and to 100 s then
  straight back to 5 s kept playing with 0 dropped frames. MP4 with AAC stays direct; Firefox for Android still uses
  pieces for every original file; desktop Chrome is unchanged.
- Open: the +11.6 ms/min drift measured once on the Pixel's Chrome with one header per run (playback-findings.md)
  now matters for those files; the sync test page's rerun on the Pixel will tell. Not yet run on a real phone.
