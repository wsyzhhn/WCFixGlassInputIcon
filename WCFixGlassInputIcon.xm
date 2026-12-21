#import <UIKit/UIKit.h>
#import <objc/runtime.h>
#import <objc/message.h>

@interface MMInputToolView : UIView
@end

// 微信 8.0.81 的液态玻璃输入栏里，语音、表情、加号图标切后台再回来会变成另一种外观的那张
// （浅色模式下变白，深色模式下变黑），按一下按钮才恢复。
// 这些图标是深浅成对的两张图，由 UIImageView(DarkMode) 在外观变化时换。系统进后台拍快照会把外观切到
// 另一种再切回来，玻璃里的图片视图停在了切过去的那张上。微信给导航栏按钮设了 forceUpdateOnTraitChange
// 处理同样的情况，输入栏没设；这里补上，回前台时再让它们按当前外观重选一次。
static void WCFixGlassInputIconReselect(UIView *view) {
    if ([view isKindOfClass:[UIImageView class]]) {
        UIImageView *imageView = (UIImageView *)view;
        UIImage *image = imageView.image;
        SEL dynamicSel = NSSelectorFromString(@"isDynamicImage");
        if ([image respondsToSelector:dynamicSel] && ((BOOL (*)(id, SEL))objc_msgSend)(image, dynamicSel)) {
            SEL forceSel = NSSelectorFromString(@"setForceUpdateOnTraitChange:");
            if ([imageView respondsToSelector:forceSel]) ((void (*)(id, SEL, BOOL))objc_msgSend)(imageView, forceSel, YES);
            // 微信换过的 setImage: 收到成对的图会按当前外观挑一张
            imageView.image = image;
        }
    }
    for (UIView *subview in view.subviews) WCFixGlassInputIconReselect(subview);
}

%hook MMInputToolView

- (void)setupSplitGlassContainer {
    %orig;
    if (objc_getAssociatedObject(self, @selector(wcfix_reselectGlassIcons))) return;
    objc_setAssociatedObject(self, @selector(wcfix_reselectGlassIcons), @YES, OBJC_ASSOCIATION_RETAIN_NONATOMIC);
    NSNotificationCenter *center = [NSNotificationCenter defaultCenter];
    for (NSNotificationName name in @[UIApplicationWillEnterForegroundNotification, UIApplicationDidBecomeActiveNotification]) {
        [center addObserver:self selector:@selector(wcfix_reselectGlassIcons) name:name object:nil];
    }
}

%new
- (void)wcfix_reselectGlassIcons {
    SEL containerSel = NSSelectorFromString(@"slotGlassContainerView");
    if (![self respondsToSelector:containerSel]) return;
    UIView *container = ((id (*)(id, SEL))objc_msgSend)(self, containerSel);
    if ([container isKindOfClass:[UIView class]]) WCFixGlassInputIconReselect(container);
}

%end
