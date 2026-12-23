import { findCircles } from './detector.mjs';
self.onmessage = ({ data: { pixels, width, height } }) => {
  try {
    self.postMessage({ circles: findCircles(pixels, width, height) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
