#import <TargetConditionals.h>
#import <WebKit/WebKit.h>
#if TARGET_OS_OSX
#import <Cocoa/Cocoa.h>
#else
#import <UIKit/UIKit.h>
#endif

static WKWebView *gameView(CGRect frame) {
    WKWebViewConfiguration *settings = [[WKWebViewConfiguration alloc] init];
    WKWebView *view = [[WKWebView alloc] initWithFrame:frame configuration:settings];
    NSURL *page = [[NSBundle mainBundle] URLForResource:@"index" withExtension:@"html"];
    [view loadFileURL:page allowingReadAccessToURL:page];
    return view;
}
#if TARGET_OS_OSX
@interface GameDelegate : NSObject<NSApplicationDelegate>
@property(strong) NSWindow *window;
@end
@implementation GameDelegate
-(void)applicationDidFinishLaunching:(NSNotification *)notification {
    NSRect frame = NSMakeRect(0,0,1050,760);
    self.window = [[NSWindow alloc] initWithContentRect:frame
        styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskResizable|NSWindowStyleMaskMiniaturizable
        backing:NSBackingStoreBuffered defer:NO];
    self.window.title = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"CFBundleName"];
    self.window.contentView = gameView(frame);
    if (getenv("WAYSTONE_CHECK")) {
        WKWebView *game = (WKWebView *)self.window.contentView;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 4*NSEC_PER_SEC),dispatch_get_main_queue(),^{
            [game evaluateJavaScript:@"document.querySelector('#play')?.click();document.querySelector('h1')?.textContent" completionHandler:^(id result,NSError *error){
                if (error || ![result length]) {fprintf(stderr,"Web view test failed\n");exit(1);}
                NSLog(@"Game UI started for %@",result);
                exit(0);
            }];
        });
        return;
    }
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [self.window makeFirstResponder:self.window.contentView];
}
-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {return YES;}
@end
int main(void) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        __attribute__((objc_precise_lifetime)) GameDelegate *delegate = [[GameDelegate alloc] init];
        app.delegate = delegate;
        [app run];
        (void)delegate;
    }
    return 0;
}
#else
@interface GameDelegate : UIResponder<UIApplicationDelegate>
@end
@implementation GameDelegate
@end
@interface GameScene : UIResponder<UIWindowSceneDelegate>
@property(strong,nonatomic) UIWindow *window;
@property(strong,nonatomic) WKWebView *web;
@end
@implementation GameScene
- (void)sceneWillResignActive:(UIScene *)scene {
    [self.web evaluateJavaScript:@"window.dispatchEvent(new Event('blur'))" completionHandler:nil];
}
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    self.window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    UIViewController *vc = [[UIViewController alloc] init];
    self.window.rootViewController = vc;
    vc.view.backgroundColor = UIColor.blackColor;
    WKWebView *game = gameView(vc.view.bounds);
    game.scrollView.bounces = NO;
    game.translatesAutoresizingMaskIntoConstraints = NO;
    [vc.view addSubview:game];
    UILayoutGuide *safe=vc.view.safeAreaLayoutGuide;
    [NSLayoutConstraint activateConstraints:@[
        [game.topAnchor constraintEqualToAnchor:safe.topAnchor],
        [game.bottomAnchor constraintEqualToAnchor:safe.bottomAnchor],
        [game.leadingAnchor constraintEqualToAnchor:safe.leadingAnchor],
        [game.trailingAnchor constraintEqualToAnchor:safe.trailingAnchor]
    ]];
    self.web = game;
    [self.window makeKeyAndVisible];
    if (getenv("WAYSTONE_CHECK")) {
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 3*NSEC_PER_SEC),dispatch_get_main_queue(),^{
            [game evaluateJavaScript:@"document.querySelector('#play')?.click(); document.title" completionHandler:^(id result,NSError *error) {
                if(error)return;
                dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC),dispatch_get_main_queue(),^{
                    [game evaluateJavaScript:@"document.querySelector('.scorebar')?.innerText" completionHandler:^(id score,NSError *err) {
                        if(err||![score length])return;
                        NSString *out=[NSHomeDirectory() stringByAppendingPathComponent:@"Documents/check.txt"];
                        [[NSString stringWithFormat:@"%@  %@",result,score] writeToFile:out atomically:YES encoding:NSUTF8StringEncoding error:nil];
                    }];
                });
            }];
        });
    }
}
@end
int main(int argc,char **argv) {
   @autoreleasepool {return UIApplicationMain(argc,argv,nil,NSStringFromClass(GameDelegate.class));}
}
#endif
