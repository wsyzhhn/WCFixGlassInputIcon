// WCFixGlassInputIcon diagnostic build.
// This build records whether JinSB reaches the real input view and what is inside its glass container.

const IMAGE_VIEW = cls("UIImageView");
const dumped = new Set();

function className(obj) {
  try { return String(obj.class().description()); } catch (e) { return "?"; }
}

function inspectContainer(input, reason) {
  try {
    if (!input || !input.respondsToSelector_("slotGlassContainerView")) {
      log("[WCFix DIAG] " + reason + ": input has no slotGlassContainerView");
      return;
    }
    const container = input.slotGlassContainerView();
    if (!container) {
      log("[WCFix DIAG] " + reason + ": slotGlassContainerView is nil");
      return;
    }
    log("[WCFix DIAG] " + reason + ": input=" + className(input) +
        " container=" + className(container));
    let count = 0;
    function walk(view, depth) {
      if (!view || count >= 100) return;
      count++;
      try {
        if (IMAGE_VIEW && view.isKindOfClass_(IMAGE_VIEW)) {
          const image = view.image();
          let dynamic = false;
          try { dynamic = !!(image && image.respondsToSelector_("isDynamicImage") && image.isDynamicImage()); } catch (e) {}
          let alpha = "?";
          let hidden = "?";
          try { alpha = String(view.alpha()); } catch (e) {}
          try { hidden = String(view.isHidden()); } catch (e) {}
          log("[WCFix DIAG] imageView depth=" + depth + " dynamic=" + dynamic +
              " alpha=" + alpha + " hidden=" + hidden + " image=" + String(image));
        }
      } catch (e) {
        log("[WCFix DIAG] imageView inspect error: " + String(e));
      }
      try {
        const children = view.subviews();
        for (let i = 0; i < children.count() && count < 100; i++)
          walk(children.objectAtIndex_(i), depth + 1);
      } catch (e) {}
    }
    walk(container, 0);
    log("[WCFix DIAG] inspected nodes=" + count);
  } catch (e) {
    log("[WCFix DIAG] inspectContainer error: " + String(e));
  }
}

function refreshImages(view) {
  if (!view) return;
  try {
    if (IMAGE_VIEW && view.isKindOfClass_(IMAGE_VIEW)) {
      const image = view.image();
      if (image && image.respondsToSelector_("isDynamicImage") && image.isDynamicImage()) {
        if (view.respondsToSelector_("setForceUpdateOnTraitChange:"))
          view.setForceUpdateOnTraitChange_(true);
        view.setImage_(image);
      }
    }
  } catch (e) {
    log("[WCFix DIAG] refresh image error: " + String(e));
  }
  try {
    const children = view.subviews();
    for (let i = 0; i < children.count(); i++)
      refreshImages(children.objectAtIndex_(i));
  } catch (e) {}
}

function refreshInput(input) {
  try {
    if (!input || !input.respondsToSelector_("slotGlassContainerView")) {
      log("[WCFix DIAG] refresh: no slotGlassContainerView selector");
      return;
    }
    const container = input.slotGlassContainerView();
    if (!container) {
      log("[WCFix DIAG] refresh: container nil");
      return;
    }
    refreshImages(container);
    log("[WCFix DIAG] refresh executed");
  } catch (e) {
    log("[WCFix DIAG] refreshInput error: " + String(e));
  }
}

hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  log("[WCFix DIAG] setupSplitGlassContainer HIT");
  orig();
  inspectContainer(self, "after setup");
  refreshInput(self);
});

hook("MMInputToolView", "layoutSubviews", (self, orig) => {
  orig();
  if (!dumped.has(self)) {
    dumped.add(self);
    log("[WCFix DIAG] MMInputToolView layoutSubviews HIT");
    inspectContainer(self, "first layout");
  }
  refreshInput(self);
});

log("[WCFix DIAG] script loaded; hooks requested");
