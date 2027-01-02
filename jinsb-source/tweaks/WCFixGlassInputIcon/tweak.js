// WCFixGlassInputIcon — JinSB 1.2.4
// Target only MMInputToolView. No process-wide notification hooks and no
// layoutSubviews hooks: those would intercept high-frequency WeChat activity.

const IMAGE_VIEW = cls("UIImageView");

function refreshGlassIconImages(view, depth) {
  if (!view || depth > 8) return;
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
    refreshGlassIconImages(children[i], depth + 1);
}

function refreshInput(input) {
  if (!input) return;
  try {
    if (!input.respondsToSelector_("slotGlassContainerView")) return;
    const container = input.slotGlassContainerView();
    if (container) refreshGlassIconImages(container, 0);
  } catch (e) {}
}

// Initial setup and trait changes are limited to the input bar itself.
// No global NSNotificationCenter interception or full-app view scans.
hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  orig();
  refreshInput(self);
});

hook("MMInputToolView", "traitCollectionDidChange:", (self, orig, previousTraits) => {
  orig(previousTraits);
  refreshInput(self);
});
