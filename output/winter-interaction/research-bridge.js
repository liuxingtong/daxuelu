// Expose the source application's full state and model to the enclosing platform.
window.winterStudy = {
  read() { return {input:{...S, climate:{...S.climate}}, touch:{...T25}}; },
  set(input) {
    const {consent, ...fields} = input;
    S = {...S, ...fields, climate:{...fields.climate}};
    render();
  },
  evaluate(input, touch, reference) {
    // Analyze the currently linked case through the complete V25 pipeline.
    return t25Evaluate(input, touch, reference);
  }
};
parent.winterPlatform?.researchReady();
