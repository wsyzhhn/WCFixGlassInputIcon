// WCFixGlassInputIcon for JinSB — WeChat 8.0.81 (com.tencent.xin).
// Re-select dynamic light/dark glass icons when the input bar is rebuilt or
// WeChat returns to the foreground.

const INPUT_VIEW = "MMInputToolView";
const IMAGE_VIEW = cls("UIImageView");
const inputViews = new Set();

function refreshDynamicImages(view) {
  if (!view) return;

  try {
    if (IMAGE_VIEW && view.isKindOfClass_(IMAGE_VIEW)) {
      const image = view.image();
      if (image &&
          image.respondsToSelector_("isDynamicImage") &&
          image.isDynamicImage()) {
        if (view.respondsToSelector_("setForceUpdateOnTraitChange:")) {
          view.setForceUpdateOnTraitChange_(true);
        }
        // Reassigning the dynamic image makes WeChat select the current trait variant.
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
  } catch (e) {}
}

function refreshInputView(input) {
  try {
    if (!input || !input.respondsToSelector_("slotGlassContainerView")) return;
    const container = input.slotGlassContainerView();
    if (container) refreshDynamicImages(container);
  } catch (e) {
    log("WCFixGlassInputIcon: input refresh failed:", String(e));
  }
}

// Track actual WeChat input-bar instances. views() only searches SpringBoard
// windows and therefore cannot be used to find views inside the injected app.
hook(INPUT_VIEW, "setupSplitGlassContainer", (self, orig) => {
  orig();
  inputViews.add(self);
  // Let WeChat finish constructing the glass container before walking it.
  after(0.1, () => refreshInputView(self));
});

// Refresh the tracked instances after the app becomes active.
hook("NSNotificationCenter", "postNotificationName:object:userInfo:", (self, orig, name, object, userInfo) => {
  orig(name, object, userInfo);
  const notification = String(name);
  if (notification === "UIApplicationWillEnterForegroundNotification" ||
      notification === "UIApplicationDidBecomeActiveNotification") {
    after(0.2, () => {
      for (const input of inputViews) refreshInputView(input);
    });
  }
});

log("WCFixGlassInputIcon loaded in WeChat", device.system);
