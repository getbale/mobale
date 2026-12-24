// Whether the phone's own video hardware decodes the picture, for Playback info. A page can't see the decoder itself:
// it asks the browser about a stream like the one playing. Checked against Android's list of running decoders on a
// Pixel (2026-12-24, 1080p and 360p H.264, HEVC, AV1 and VP9): Firefox's answer matched each time, and so did Chrome's
// with its hardware decoding turned off.

/** The picture's part of a codec list such as "mp4a.40.2,avc1.640028". */
export const picturePart = (codecs = '') => codecs.split(',').map((c) => c.trim()).find((c) => /^(avc|hvc|hev|dv[ah]|av01|vp0?[89])/i.test(c)) ?? '';

/** A typical codec string for a file the browser plays by itself, of which only the codec's name is known. */
export function typicalCodec(name = '', bits = 8, height = 1080) {
  const deep = bits > 8, uhd = height > 1080;
  switch (name.toLowerCase()) {
    case 'h264': return `avc1.${deep ? '6e' : '64'}00${uhd ? '33' : '28'}`;
    case 'hevc': return `hvc1.${deep ? '2.4' : '1.6'}.L${uhd ? '150' : '120'}.B0`;
    case 'av1': return `av01.0.${uhd ? '12' : '08'}M.${deep ? '10' : '08'}`;
    case 'vp9': return `vp09.0${deep ? '2' : '0'}.${uhd ? '51' : '40'}.${deep ? '10' : '08'}`;
    default: return '';
  }
}

export interface Picture { type: MediaDecodingType; codec: string; width: number; height: number }

/** "Hardware" or "Software", or null where the browser doesn't say. */
export async function pictureDecoder({ type, codec, width, height }: Picture, ask: Pick<MediaCapabilities, 'decodingInfo'> | undefined = navigator.mediaCapabilities) {
  if (!codec || !width || !height || !ask) return null;
  try {
    const r = await ask.decodingInfo({ type, video: { contentType: `video/mp4; codecs="${codec}"`, width, height, bitrate: width > 2000 ? 20_000_000 : 10_000_000, framerate: 30 } });
    return r.supported ? (r.powerEfficient ? 'Hardware' : 'Software') : null;
  } catch { return null; }
}
