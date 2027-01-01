// WCFixGlassInputIcon — JinSB port of the original Objective-C tweak.
// Keep the original trigger and refresh sequence: setup input view, then refresh its glass
// container when the app returns to the foreground / becomes active.

const IMAGE_VIEW = cls("UIImageView");
const inputViews = new Set();

function refreshImages(view) {
  if (!view) return;
  try {
    if (IMAGE_VIEW && view.isKindOfClass_(IMAGE_VIEW)) {
      const image = view.image();
      if (image && image.respondsToSelector_("isDynamicImage") && image.isDynamicImage()) {
        if (view.respondsToSelector_("setForceUpdateOnTraitChange:"))
          view.setForceUpdateOnTraitChange_(true);
        // Use WeChat's setImage: implementation to reselect the paired light/dark image.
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

function refreshAllInputs() {
  for (const input of inputViews) refreshInput(input);
}

// The original registers observers after setupSplitGlassContainer. The setup hook
// records the actual MMInputToolView instance; lifecycle notifications then refresh
// only that instance's slotGlassContainerView, matching the original implementation.
hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  orig();
  inputViews.add(self);
  after(0.05, () => refreshInput(self));
});

// Also catch an already-created input view when it is laid out after injection.
hook("MMInputToolView", "layoutSubviews", (self, orig) => {
  orig();
  inputViews.add(self);
});

function isForegroundNotification(name) {
  const value = String(name);
  return value === "UIApplicationWillEnterForegroundNotification" ||
    value === "UIApplicationDidBecomeActiveNotification";
}

hook("NSNotificationCenter", "postNotificationName:object:userInfo:",
  (self, orig, name, object, userInfo) => {
    orig(name, object, userInfo);
    if (isForegroundNotification(name))
      after(0.05, refreshAllInputs);
  });

hook("NSNotificationCenter", "postNotificationName:object:",
  (self, orig, name, object) => {
    orig(name, object);
    if (isForegroundNotification(name))
      after(0.05, refreshAllInputs);
  });
