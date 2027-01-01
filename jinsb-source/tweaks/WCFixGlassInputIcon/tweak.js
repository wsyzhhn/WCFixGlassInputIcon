// WCFixGlassInputIcon — JinSB 1.2.3
// Refresh the three actual UIButton controls declared by WeChat's MMInputToolView.
// This deliberately does not depend on slotGlassContainerView or a recursive
// UIImageView search to locate the icons.

const IMAGE_VIEW = cls("UIImageView");
const UI_BUTTON = cls("UIButton");
const STATES = [0, 1, 2, 4, 8]; // normal, highlighted, disabled, selected, focused

function refreshDynamicImage(image, imageView) {
  if (!image) return false;
  try {
    if (!image.respondsToSelector_("isDynamicImage") || !image.isDynamicImage())
      return false;

    if (imageView &&
        imageView.respondsToSelector_("setForceUpdateOnTraitChange:")) {
      imageView.setForceUpdateOnTraitChange_(true);
    }

    // Preserve the original UIImage object; UIKit can re-resolve its dynamic
    // appearance when the image is reassigned after the trait update.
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

    // UIButton stores images per control state. Refresh those state images
    // through UIButton itself, not only its transient imageView.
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

// The remaining glass glyph is an UIImageView inside slotGlassContainerView.
// Re-select the dynamic image after WeChat's background snapshot changes traits,
// matching the original WCFixGlassInputIcon implementation for WeChat 8.0.81.
function refreshGlassIconImages(view) {
  if (!view) return;
  try {
    if (view.isKindOfClass_(IMAGE_VIEW)) {
      const image = view.image();
      if (image &&
          image.respondsToSelector_("isDynamicImage") &&
          image.isDynamicImage()) {
        if (view.respondsToSelector_("setForceUpdateOnTraitChange:"))
          view.setForceUpdateOnTraitChange_(true);
        if (view.respondsToSelector_("setImage:"))
          view.setImage_(image);
      }
    }
  } catch (e) {}
  let children = [];
  try { children = view.subviews(); } catch (e) { return; }
  for (let i = 0; i < children.length; i++)
    refreshGlassIconImages(children[i]);
}

function refreshGlassIcons(input) {
  if (!input) return;
  try {
    if (!input.respondsToSelector_("slotGlassContainerView")) return;
    const container = input.slotGlassContainerView();
    if (container) refreshGlassIconImages(container);
  } catch (e) {}
}

function refreshInput(input) {
  if (!input) return;
  // These are real MMInputToolView UIButton properties in WeChat's class
  // interface: inputModeChangeButton, expressionButton, attachmentButton.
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
  // The press-and-hold voice control is a separate MMTransparentButton
  // (recordButton), not one of the three ordinary UIButton properties.
  try {
    if (input.respondsToSelector_("recordButton"))
      refreshButton(input.recordButton());
  } catch (e) {}
  // Also refresh dynamic UIImageViews in the glass container (including tag 10088).
  refreshGlassIcons(input);
}

function refreshAll() {
  let inputs = [];
  try { inputs = views("MMInputToolView"); } catch (e) { return; }
  for (let i = 0; i < inputs.length; i++)
    refreshInput(inputs[i]);
}

// The layout and window callbacks cover existing and newly attached input bars.
hook("MMInputToolView", "layoutSubviews", (self, orig) => {
  orig();
  refreshInput(self);
});

hook("MMInputToolView", "didMoveToWindow", (self, orig) => {
  orig();
  refreshInput(self);
});

// Keep setup hook as an additional creation-time entry point.
hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  orig();
  refreshInput(self);
});

// A foreground scan handles an input bar whose traits changed while suspended.
hook("NSNotificationCenter", "postNotificationName:object:", (self, orig, name, object) => {
  orig(name, object);
  const n = String(name);
  if (n === "UIApplicationWillEnterForegroundNotification" ||
      n === "UIApplicationDidBecomeActiveNotification")
    after(0.20, refreshAll);
});

hook("NSNotificationCenter", "postNotificationName:object:userInfo:", (self, orig, name, object, info) => {
  orig(name, object, info);
  const n = String(name);
  if (n === "UIApplicationWillEnterForegroundNotification" ||
      n === "UIApplicationDidBecomeActiveNotification")
    after(0.20, refreshAll);
});


// Refresh the adjacent voice glyph independently of the main record button.
hook("InputToolViewBar", "layoutSubviews", (self, orig) => {
  orig();
  refreshVoiceGlyphInBar(self);
});

hook("InputToolViewBar", "didMoveToWindow", (self, orig) => {
  orig();
  refreshVoiceGlyphInBar(self);
});
