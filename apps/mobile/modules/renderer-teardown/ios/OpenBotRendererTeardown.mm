#import <objc/runtime.h>

#import <React/RCTScheduler.h>
#import <React/RCTSurfacePresenter.h>

using facebook::react::RuntimeExecutor;

typedef BOOL (*SuspendImplementation)(RCTSurfacePresenter *, SEL);

static void releaseOnJavaScriptThread(const RuntimeExecutor &runtimeExecutor, RCTScheduler *scheduler)
{
  if (scheduler == nil || !runtimeExecutor) {
    return;
  }
  runtimeExecutor([retiredScheduler = scheduler](facebook::jsi::Runtime &) {});
}

@interface OpenBotRendererTeardown : NSObject
@end

@implementation OpenBotRendererTeardown

+ (void)load
{
  Method suspend = class_getInstanceMethod([RCTSurfacePresenter class], @selector(suspend));
  if (suspend == nullptr) {
    return;
  }
  SuspendImplementation suspendSurfaces = reinterpret_cast<SuspendImplementation>(method_getImplementation(suspend));
  IMP suspendKeepingScheduler = imp_implementationWithBlock(^BOOL(RCTSurfacePresenter *presenter) {
    RCTScheduler *scheduler = presenter.scheduler;
    BOOL suspended = suspendSurfaces(presenter, @selector(suspend));
    releaseOnJavaScriptThread(presenter.runtimeExecutor, scheduler);
    return suspended;
  });
  method_setImplementation(suspend, suspendKeepingScheduler);
}

@end
