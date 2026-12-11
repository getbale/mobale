# Plan: repackaging on the phone

Status: proposed 2026-12-11, waiting for the owner's approval.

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

## What has to be checked first (before building)

1. Whether the crackle really comes from the start delay: a test page in Firefox on the Android emulator plays the
   same file both ways. If it doesn't fix it, step 1 still helps MKV and audio tracks.
2. Whether Silo's stream links allow a web page from another address to read them (needed to read the file
   ourselves; the player doesn't need this today). Checked on the demo server only. If not, the public demo can't
   use this, and it works only when Mobale is served by the owner's own server.
3. How smooth seeking is: Mobale has to find the nearest key frame and refill the pieces itself.

## Cost

- Step 1: the biggest part of the work is seeking and keeping the right amount buffered. No server change.
- Step 2: a wasm build to set up, plus checking battery and heat on a real phone.
- Until it is proven, it runs only on Firefox for Android (where it helps most); others keep today's path.
