/**
 * Extracts the embedded ICC color profile (e.g. Apple Display P3) from an ISO BMFF HEIC/HEIF file
 * and injects it into an output JPEG as standard APP2 (ICC_PROFILE) marker segment(s).
 *
 * This prevents iPhone Display P3 photos from looking washed out / desaturated when decoded
 * through an sRGB Canvas in Chrome/Firefox/Edge.
 */

function matchAscii(bytes: Uint8Array, offset: number, str: string): boolean {
  if (offset < 0 || offset + str.length > bytes.length) return false;
  for (let i = 0; i < str.length; i++) {
    if (bytes[offset + i] !== str.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * Scans a HEIC/HEIF file for a `colr` box containing a `prof` or `rICC` ICC color profile.
 * Returns the raw ICC profile bytes if found and validated (contains `acsp` signature at offset 36).
 */
export async function extractIccFromHeic(file: Blob): Promise<Uint8Array | null> {
  // HEIF metadata (`meta` / `iprp` / `colr`) is almost always near the start of the file,
  // but some cameras write `meta` at the end. Reading the full buffer for a 1-10 MB photo is fast.
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const len = bytes.length;

  for (let i = 4; i <= len - 16; i++) {
    // Fast check for 'colr'
    if (
      bytes[i] === 0x63 && // 'c'
      bytes[i + 1] === 0x6f && // 'o'
      bytes[i + 2] === 0x6c && // 'l'
      bytes[i + 3] === 0x72 // 'r'
    ) {
      const boxStart = i - 4;
      const boxSize = view.getUint32(boxStart, false);
      if (boxSize < 52 || boxStart + boxSize > len) continue;

      const isProf = matchAscii(bytes, i + 4, 'prof');
      const isRicc = matchAscii(bytes, i + 4, 'rICC');
      if (!isProf && !isRicc) continue;

      const profileStart = i + 8;
      const profileEnd = boxStart + boxSize;
      const profile = bytes.subarray(profileStart, profileEnd);

      // Standard ICC profile header has ASCII 'acsp' at offset 36..39
      if (profile.length >= 40 && matchAscii(profile, 36, 'acsp')) {
        return profile.slice();
      }
    }
  }

  return null;
}

/**
 * Injects an ICC profile into a JPEG Blob right after the SOI (0xFF 0xD8) marker
 * using standard APP2 (0xFF 0xE2) `ICC_PROFILE\0` chunks.
 */
export async function injectIccIntoJpeg(jpegBlob: Blob, iccProfile: Uint8Array): Promise<Blob> {
  const jpegBuffer = await jpegBlob.arrayBuffer();
  const jpegBytes = new Uint8Array(jpegBuffer);

  // Verify JPEG SOI marker (0xFF 0xD8)
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBlob;
  }

  const MAX_CHUNK_SIZE = 65519; // 65535 - 2 (len) - 12 ("ICC_PROFILE\0") - 2 (seq/total)
  const totalChunks = Math.ceil(iccProfile.length / MAX_CHUNK_SIZE);
  if (totalChunks === 0 || totalChunks > 255) {
    return jpegBlob;
  }

  const headerTag = new TextEncoder().encode('ICC_PROFILE\0');
  const segments: Uint8Array[] = [];

  for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx++) {
    const start = chunkIdx * MAX_CHUNK_SIZE;
    const chunk = iccProfile.subarray(start, Math.min(start + MAX_CHUNK_SIZE, iccProfile.length));
    const segmentLength = 2 + headerTag.length + 2 + chunk.length;
    const segment = new Uint8Array(2 + segmentLength);
    const segView = new DataView(segment.buffer);

    segment[0] = 0xff;
    segment[1] = 0xe2; // APP2
    segView.setUint16(2, segmentLength, false);
    segment.set(headerTag, 4);
    segment[4 + headerTag.length] = chunkIdx + 1; // 1-based sequence number
    segment[4 + headerTag.length + 1] = totalChunks;
    segment.set(chunk, 4 + headerTag.length + 2);

    segments.push(segment);
  }

  const parts: BlobPart[] = [
    jpegBytes.slice(0, 2),
    ...segments.map((seg) => seg.slice()),
    jpegBytes.slice(2),
  ];

  return new Blob(parts, { type: 'image/jpeg' });
}
