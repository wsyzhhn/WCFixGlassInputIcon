// WCFixGlassInputIcon — JinSB / WeChat 8.0.81
// Refresh WeChat's dynamic Liquid Glass icons when the input bar lays out
// again after the app returns from the background.

const IMAGE_VIEW = cls("UIImageView");
const pending = new Set();
const trackedInputs = new Set();
let refreshCount = 0;

function refreshImages(view, stats) {
  if (!view) return;
  try {
    if (IMAGE_VIEW && view.isKindOfClass_(IMAGE_VIEW)) {
      stats.imageViews++;
      const image = view.image();
      if (image && image.respondsToSelector_("isDynamicImage") && image.isDynamicImage()) {
        stats.dynamicImages++;
        if (view.respondsToSelector_("setForceUpdateOnTraitChange:")) {
          view.setForceUpdateOnTraitChange_(true);
          stats.forceUpdate++;
        }
        // Reassign the original dynamic image so WeChat resolves its current appearance.
        view.setImage_(image);
        stats.reassigned++;
      }
    }
  } catch (e) {
    stats.errors++;
    log("WCFixGlassInputIcon: image refresh error", String(e));
  }

  try {
    const children = view.subviews();
    for (let i = 0; i < children.count(); i++) {
      refreshImages(children.objectAtIndex_(i), stats);
    }
  } catch (e) {}
}

function refreshInput(input, reason) {
  try {
    if (!input || !input.respondsToSelector_("slotGlassContainerView")) return;
    const container = input.slotGlassContainerView();
    if (!container) {
      log("WCFixGlassInputIcon: container is nil; trigger=" + reason);
      return;
    }
    const stats = { imageViews: 0, dynamicImages: 0, forceUpdate: 0, reassigned: 0, errors: 0 };
    refreshImages(container, stats);
    refreshCount++;
    log("WCFixGlassInputIcon: refresh #" + refreshCount +
      " trigger=" + reason +
      " imageViews=" + stats.imageViews +
      " dynamic=" + stats.dynamicImages +
      " reassigned=" + stats.reassigned +
      " forceUpdate=" + stats.forceUpdate +
      " errors=" + stats.errors);
  } catch (e) {
    log("WCFixGlassInputIcon: input refresh error (" + reason + ")", String(e));
  }
}

function scheduleRefresh(input, reason) {
  try {
    if (!input || !input.respondsToSelector_("slotGlassContainerView")) return;
    trackedInputs.add(input);
    if (pending.has(input)) return;
    pending.add(input);
    after(0.08, () => {
      pending.delete(input);
      refreshInput(input, reason);
    });
  } catch (e) {
    log("WCFixGlassInputIcon: schedule error", String(e));
  }
}

function refreshTracked(reason) {
  log("WCFixGlassInputIcon: foreground refresh; tracked inputs=" + trackedInputs.size);
  for (const input of trackedInputs) scheduleRefresh(input, reason);
}

// Primary trigger: the input bar lays out again after returning to the chat.
const hookLayout = hook("MMInputToolView", "layoutSubviews", (self, orig) => {
  orig();
  scheduleRefresh(self, "MMInputToolView.layoutSubviews");
});
log("WCFixGlassInputIcon: MMInputToolView layout hook=" + hookLayout);

// Also catch the initial construction/reconstruction of the glass container.
const hookSetup = hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  orig();
  scheduleRefresh(self, "setupSplitGlassContainer");
});
log("WCFixGlassInputIcon: setup hook=" + hookSetup);

// Fallback: UIView's layout hook catches the input view if it inherits the implementation.
const hookUIViewLayout = hook("UIView", "layoutSubviews", (self, orig) => {
  orig();
  scheduleRefresh(self, "UIView.layoutSubviews");
});
log("WCFixGlassInputIcon: UIView layout hook=" + hookUIViewLayout);

// Foreground notifications actively refresh the tracked input bar instances.
const hookNotify3 = hook("NSNotificationCenter", "postNotificationName:object:userInfo:", (self, orig, name, object, userInfo) => {
  orig(name, object, userInfo);
  const n = String(name);
  if (n === "UIApplicationWillEnterForegroundNotification" || n === "UIApplicationDidBecomeActiveNotification") {
    refreshTracked(n);
  }
});
log("WCFixGlassInputIcon: 3-argument notification hook=" + hookNotify3);

const hookNotify2 = hook("NSNotificationCenter", "postNotificationName:object:", (self, orig, name, object) => {
  orig(name, object);
  const n = String(name);
  if (n === "UIApplicationWillEnterForegroundNotification" || n === "UIApplicationDidBecomeActiveNotification") {
    refreshTracked(n);
  }
});
log("WCFixGlassInputIcon: 2-argument notification hook=" + hookNotify2);

log("WCFixGlassInputIcon loaded; system=" + device.system);
