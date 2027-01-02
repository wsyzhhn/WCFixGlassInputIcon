// WCFixGlassInputIcon — JinSB 1.2.6
// Refresh only the WeChat input bar's own controls and glass container.
// No process-wide notification hooks and no layoutSubviews hook.

const IMAGE_VIEW = cls("UIImageView");
const UI_BUTTON = cls("UIButton");
const STATES = [0, 1, 2, 4, 8]; // normal, highlighted, disabled, selected, focused

function refreshDynamicImage(image, imageView) {
  if (!image) return false;
  try {
    if (!image.respondsToSelector_("isDynamicImage") || !image.isDynamicImage())
      return false;
    if (imageView && imageView.respondsToSelector_("setForceUpdateOnTraitChange:"))
      imageView.setForceUpdateOnTraitChange_(true);
    if (imageView && imageView.respondsToSelector_("setImage:"))
      imageView.setImage_(image);
    return true;
  } catch (e) {
    return false;
  }
}

function refreshButton(button) {
  if (!button) return;
  try {
    if (!button.isKindOfClass_(UI_BUTTON)) return;

    let imageView = null;
    try { imageView = button.imageView(); } catch (e) {}
    if (imageView) refreshDynamicImage(imageView.image(), imageView);

    if (button.respondsToSelector_("imageForState:") &&
        button.respondsToSelector_("setImage:forState:")) {
      for (let i = 0; i < STATES.length; i++) {
        const state = STATES[i];
        let image = null;
        try { image = button.imageForState_(state); } catch (e) {}
        if (refreshDynamicImage(image, null))
          button.setImage_forState_(image, state);
      }
    }

    if (button.respondsToSelector_("backgroundImageForState:") &&
        button.respondsToSelector_("setBackgroundImage:forState:")) {
      for (let i = 0; i < STATES.length; i++) {
        const state = STATES[i];
        let image = null;
        try { image = button.backgroundImageForState_(state); } catch (e) {}
        if (refreshDynamicImage(image, null))
          button.setBackgroundImage_forState_(image, state);
      }
    }
  } catch (e) {}
}

function refreshGlassIconImages(view, depth) {
  if (!view || depth > 8) return;
  try {
    if (view.isKindOfClass_(IMAGE_VIEW)) {
      const image = view.image();
      refreshDynamicImage(image, view);
    }
  } catch (e) {}

  let children = [];
  try { children = view.subviews(); } catch (e) { return; }
  for (let i = 0; i < children.length; i++)
    refreshGlassIconImages(children[i], depth + 1);
}

function refreshInput(input) {
  if (!input) return;

  // Refresh the real controls declared by WeChat's MMInputToolView.
  try {
    if (input.respondsToSelector_("inputModeChangeButton"))
      refreshButton(input.inputModeChangeButton());
  } catch (e) {}
  try {
    if (input.respondsToSelector_("expressionButton"))
      refreshButton(input.expressionButton());
  } catch (e) {}
  try {
    if (input.respondsToSelector_("attachmentButton"))
      refreshButton(input.attachmentButton());
  } catch (e) {}
  try {
    if (input.respondsToSelector_("recordButton"))
      refreshButton(input.recordButton());
  } catch (e) {}

  // The remaining glass glyph is an UIImageView inside this container.
  try {
    if (input.respondsToSelector_("slotGlassContainerView")) {
      const container = input.slotGlassContainerView();
      if (container) refreshGlassIconImages(container, 0);
    }
  } catch (e) {}
}

function refreshAllInputs() {
  let inputs = [];
  try { inputs = views("MMInputToolView"); } catch (e) { return; }
  for (let i = 0; i < inputs.length; i++)
    refreshInput(inputs[i]);
}

// The glyph immediately left of “按住说话” is a sibling control in
// InputToolViewBar, identified in WeChat's layout by tag 10088.
function refreshVoiceGlyphInBar(bar) {
  if (!bar) return;

  function walk(view, depth) {
    if (!view || depth > 12) return;
    try {
      if (view.respondsToSelector_("tag") && view.tag() === 10088)
        refreshButton(view);
    } catch (e) {}

    let children = [];
    try { children = view.subviews(); } catch (e) { return; }
    for (let i = 0; i < children.length; i++)
      walk(children[i], depth + 1);
  }

  walk(bar, 0);
}

function refreshAllVoiceGlyphs() {
  let bars = [];
  try { bars = views("InputToolViewBar"); } catch (e) { return; }
  for (let i = 0; i < bars.length; i++)
    refreshVoiceGlyphInBar(bars[i]);
}

// Creation-time refresh: defer briefly so WeChat has finished adding its
// glass subviews. The callback re-fetches live input bars instead of retaining
// a possibly detached Objective-C proxy.
hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  orig();
  refreshInput(self);
  after(0.12, refreshAllInputs);\n  after(0.16, refreshAllVoiceGlyphs);
});

// Window attachment and trait changes are low-frequency lifecycle events.
// They cover reattachment / return-from-background without intercepting
// every notification or every layout pass.
hook("MMInputToolView", "didMoveToWindow", (self, orig) => {
  orig();
  refreshInput(self);
});

hook("MMInputToolView", "traitCollectionDidChange:", (self, orig, previousTraits) => {
  orig(previousTraits);
  refreshInput(self);
});


// The adjacent voice glyph belongs to InputToolViewBar, not MMInputToolView.
// These callbacks run on attachment / trait changes, not on every layout pass.
hook("InputToolViewBar", "didMoveToWindow", (self, orig) => {
  orig();
  refreshVoiceGlyphInBar(self);
});

hook("InputToolViewBar", "traitCollectionDidChange:", (self, orig, previousTraits) => {
  orig(previousTraits);
  refreshVoiceGlyphInBar(self);
});
