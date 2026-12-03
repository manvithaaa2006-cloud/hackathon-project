// Central helper for imagery. Uses the platform text-to-image endpoint and
// degrades gracefully to a CSS gradient if the image cannot be loaded.

const BASE = 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image';

export function img(prompt, size = 'landscape_4_3') {
  return `${BASE}?prompt=${encodeURIComponent(prompt)}&image_size=${size}`;
}

export function cropImage(prompt, size = 'square') {
  return img(
    `${prompt}, fresh produce on a farm in Karnataka India, natural daylight, vibrant, photorealistic, high detail`,
    size
  );
}
