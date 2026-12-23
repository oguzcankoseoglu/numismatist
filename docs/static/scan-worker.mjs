import { findCircles } from './detector.mjs?v=4ea01ead83b6';
self.onmessage = ({ data: { pixels, width, height } }) => {
  try {
    self.postMessage({ circles: findCircles(pixels, width, height) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
