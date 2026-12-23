import { findCircles } from './detector.mjs?v=97f9f804421c';
self.onmessage = ({ data: { pixels, width, height } }) => {
  try {
    self.postMessage({ circles: findCircles(pixels, width, height) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
