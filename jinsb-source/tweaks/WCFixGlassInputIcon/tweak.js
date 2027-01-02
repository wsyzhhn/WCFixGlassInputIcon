// WCFixGlassInputIcon — JinSB 1.2.4
// Minimal port of the original tweak.
// Only refresh dynamic images inside MMInputToolView's glass container.
// Deliberately avoid layoutSubviews/didMoveToWindow hooks: those run often
// during scrolling and can make WeChat's main thread stall.

const IMAGE_VIEW = cls("UIImageView");
let refreshPending = false;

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

function refreshAllInputs() {
  let inputs = [];
  try { inputs = views("MMInputToolView"); } catch (e) { return; }
  for (let i = 0; i < inputs.length; i++)
    refreshInput(inputs[i]);
}

function scheduleForegroundRefresh() {
  if (refreshPending) return;
  refreshPending = true;
  after(0.25, () => {
    refreshPending = false;
    refreshAllInputs();
  });
}

// Initial setup: refresh this input bar once after WeChat creates its glass UI.
hook("MMInputToolView", "setupSplitGlassContainer", (self, orig) => {
  orig();
  after(0.10, () => refreshInput(self));
});

// Refresh only when WeChat returns to the foreground.
// These are notification-posting hooks, not view/layout hooks.
function handleAppNotification(name) {
  const n = String(name);
  if (n === "UIApplicationWillEnterForegroundNotification" ||
      n === "UIApplicationDidBecomeActiveNotification")
    scheduleForegroundRefresh();
}

hook("NSNotificationCenter", "postNotificationName:object:", (self, orig, name, object) => {
  orig(name, object);
  handleAppNotification(name);
});

hook("NSNotificationCenter", "postNotificationName:object:userInfo:", (self, orig, name, object, info) => {
  orig(name, object, info);
  handleAppNotification(name);
});

