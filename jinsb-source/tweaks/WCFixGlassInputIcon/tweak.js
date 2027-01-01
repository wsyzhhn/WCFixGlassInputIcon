// WCFixGlassInputIcon — JinSB port of the original Objective-C tweak.
// Refresh the glass container after it is created and whenever WeChat lays it out.

const IMAGE_VIEW = cls("UIImageView");

function refreshImages(view) {
  if (!view) return;
  try {
    if (IMAGE_VIEW && view.isKindOfClass_(IMAGE_VIEW)) {
      const image = view.image();
      if (image && image.respondsToSelector_("isDynamicImage") && image.isDynamicImage()) {
        if (view.respondsToSelector_("setForceUpdateOnTraitChange:"))
          view.setForceUpdateOnTraitChange_(true);
        // Reassign the paired image through WeChat's setImage: implementation.
        view.setImage_(image);
      }
    }
  } catch (e) {}
  try {
    const children = view.subviews();
    for (let i = 0; i < children.count(); i++)
      refreshImages(children.objectAtIndex_(i));
  } catch (e) {}
}

function refreshInput(input) {
  try {
    if (!input || !input.respondsToSelector_("slotGlassContainerView")) return;
    const container = input.slotGlassContainerView();
    if (container) refreshImages(container);
  } catch (e) {}
}

// setupSplitGlassContainer covers input bars created after injection.
hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  orig();
  refreshInput(self);
});

// layoutSubviews also covers an input bar that already existed when injected.
// It refreshes after WeChat/UIKit has completed each layout pass, including on return
// from the background, without relying on notification-center delivery.
hook("MMInputToolView", "layoutSubviews", (self, orig) => {
  orig();
  refreshInput(self);
});
