// WCFixGlassInputIcon for JinSB — runs inside WeChat (com.tencent.xin).
// Re-selects WeChat's dynamic light/dark glass icons after the app returns to foreground.

const INPUT_VIEW = "MMInputToolView";
const IMAGE_VIEW = cls("UIImageView");

function refreshDynamicImages(view) {
  if (!view) return;

  try {
    if (view.isKindOfClass_(IMAGE_VIEW)) {
      const image = view.image();
      if (image &&
          image.respondsToSelector_("isDynamicImage") &&
          image.isDynamicImage()) {
        if (view.respondsToSelector_("setForceUpdateOnTraitChange:")) {
          view.setForceUpdateOnTraitChange_(true);
        }
        // WeChat's setImage: chooses the correct member of its light/dark pair.
        view.setImage_(image);
      }
    }
  } catch (e) {
    log("WCFixGlassInputIcon: image refresh failed:", String(e));
  }

  try {
    const children = view.subviews();
    for (let i = 0; i < children.count(); i++) {
      refreshDynamicImages(children.objectAtIndex_(i));
    }
  } catch (e) {
    // A view may disappear while the hierarchy is being traversed.
  }
}

function refreshInputViews() {
  try {
    const inputs = views(INPUT_VIEW);
    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];
      if (input.respondsToSelector_("slotGlassContainerView")) {
        const container = input.slotGlassContainerView();
        if (container) refreshDynamicImages(container);
      }
    }
  } catch (e) {
    log("WCFixGlassInputIcon: input view scan failed:", String(e));
  }
}

// The input view can be created/rebuilt after a chat is opened.
hook(INPUT_VIEW, "setupSplitGlassContainer", (self, orig) => {
  orig();
  try {
    if (self.respondsToSelector_("slotGlassContainerView")) {
      const container = self.slotGlassContainerView();
      if (container) refreshDynamicImages(container);
    }
  } catch (e) {
    log("WCFixGlassInputIcon: setup refresh failed:", String(e));
  }
});

// Re-run the same image selection when UIKit posts either foreground notification.
// This avoids adding an Objective-C observer or a block from the JavaScript runtime.
hook("NSNotificationCenter", "postNotificationName:object:userInfo:", (self, orig, name, object, userInfo) => {
  orig(name, object, userInfo);
  if (name === "UIApplicationWillEnterForegroundNotification" ||
      name === "UIApplicationDidBecomeActiveNotification") {
    after(0.1, refreshInputViews);
  }
});

log("WCFixGlassInputIcon loaded in WeChat", device.system);
