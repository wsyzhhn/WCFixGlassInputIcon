// WCFixGlassInputIcon — JinSB diagnostic build / WeChat 8.0.81
// Instrument callback delivery and glass-container discovery before changing refresh logic.

const IMAGE_VIEW = cls("UIImageView");
const pending = new Set();
const trackedInputs = new Set();
let layoutCalls = 0;
let setupCalls = 0;
let refreshCount = 0;
let scheduleChecks = 0;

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
    for (let i = 0; i < children.count(); i++) refreshImages(children.objectAtIndex_(i), stats);
  } catch (e) {}
}

function refreshInput(input, reason) {
  log("WCFixGlassInputIcon: refresh start; trigger=" + reason);
  try {
    if (!input) {
      log("WCFixGlassInputIcon: refresh input is nil");
      return;
    }
    const responds = input.respondsToSelector_("slotGlassContainerView");
    log("WCFixGlassInputIcon: slotGlassContainerView responds=" + responds);
    if (!responds) return;
    const container = input.slotGlassContainerView();
    log("WCFixGlassInputIcon: glass container=" + (container ? "present" : "nil"));
    if (!container) return;
    const stats = { imageViews: 0, dynamicImages: 0, forceUpdate: 0, reassigned: 0, errors: 0 };
    refreshImages(container, stats);
    refreshCount++;
    log("WCFixGlassInputIcon: refresh #" + refreshCount +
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
    scheduleChecks++;
    if (!input) {
      if (scheduleChecks <= 3) log("WCFixGlassInputIcon: schedule received nil input");
      return;
    }
    const responds = input.respondsToSelector_("slotGlassContainerView");
    if (reason !== "UIView.layoutSubviews" || scheduleChecks <= 3) {
      log("WCFixGlassInputIcon: schedule check #" + scheduleChecks +
        " trigger=" + reason + " slotSelector=" + responds);
    }
    if (!responds) return;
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
  log("WCFixGlassInputIcon: lifecycle callback=" + reason +
    "; tracked inputs=" + trackedInputs.size);
  for (const input of trackedInputs) scheduleRefresh(input, reason);
}

const hookLayout = hook("MMInputToolView", "layoutSubviews", (self, orig) => {
  orig();
  layoutCalls++;
  if (layoutCalls <= 5) {
    let responds = false;
    try { responds = self.respondsToSelector_("slotGlassContainerView"); } catch (e) {}
    log("WCFixGlassInputIcon: MMInputToolView layout callback #" + layoutCalls +
      "; slot selector=" + responds);
  }
  scheduleRefresh(self, "MMInputToolView.layoutSubviews");
});
log("WCFixGlassInputIcon: MMInputToolView layout hook=" + hookLayout);

const hookSetup = hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  setupCalls++;
  log("WCFixGlassInputIcon: setup callback #" + setupCalls);
  orig();
  scheduleRefresh(self, "setupSplitGlassContainer");
});
log("WCFixGlassInputIcon: setup hook=" + hookSetup);

const hookUIViewLayout = hook("UIView", "layoutSubviews", (self, orig) => {
  orig();
  try {
    if (self.respondsToSelector_("slotGlassContainerView")) {
      scheduleRefresh(self, "UIView.layoutSubviews");
    }
  } catch (e) {}
});
log("WCFixGlassInputIcon: UIView layout hook=" + hookUIViewLayout);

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

log("WCFixGlassInputIcon 1.0.3 diagnostic loaded; system=" + device.system);
