//! macOS 알림: 허용 상태 확인과 보내기.
//!
//! tauri-plugin-notification은 데스크톱에서 항상 "허용됨"이라고 답한다. 그대로 믿으면
//! 알림이 꺼져 있어도 보낸 것으로 기록하게 되므로 macOS에는 직접 물어본다.
//! 플러그인은 옛 API(NSUserNotification)로 보내는데, 한 앱이 새 API와 섞어 쓰면 macOS가
//! 알림을 거절한다. 그래서 macOS에서는 보내기도 여기서 한다.

/// "granted" | "denied" | "default"(아직 허용받지 못함) | "unknown"(다른 OS, 개발 실행)
#[tauri::command(async)]
pub fn notification_permission() -> &'static str {
    #[cfg(target_os = "macos")]
    return macos::status();
    #[cfg(not(target_os = "macos"))]
    "unknown"
}

/// 아직 정하지 않았으면 허용 창을 띄운다. 사용자의 답을 기다리지는 않는다.
#[tauri::command(async)]
pub fn request_notification_permission() {
    #[cfg(target_os = "macos")]
    macos::request();
}

/// macOS가 알림을 받아 줬을 때만 Ok.
#[tauri::command(async)]
pub fn send_mac_notification(title: String, body: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    return macos::send(&title, &body);
    #[cfg(not(target_os = "macos"))]
    Err(format!("macOS 전용: {title} {body}"))
}

/// 앱을 켤 때 한 번 부른다.
pub fn init() {
    #[cfg(target_os = "macos")]
    macos::init();
}

#[cfg(target_os = "macos")]
mod macos {
    use std::{ptr::NonNull, sync::mpsc, time::Duration};

    use block2::{DynBlock, RcBlock};
    use objc2::{
        define_class, msg_send,
        rc::Retained,
        runtime::{Bool, ProtocolObject},
        AnyThread,
    };
    use objc2_foundation::{NSBundle, NSError, NSObject, NSObjectProtocol, NSString, NSUUID};
    use objc2_user_notifications::{
        UNAuthorizationOptions, UNAuthorizationStatus, UNMutableNotificationContent, UNNotification,
        UNNotificationPresentationOptions, UNNotificationRequest, UNNotificationSettings, UNNotificationSound,
        UNUserNotificationCenter, UNUserNotificationCenterDelegate,
    };

    define_class!(
        // SAFETY: NSObject는 상속에 조건이 없고, 이 클래스는 Drop을 구현하지 않는다.
        #[unsafe(super(NSObject))]
        #[name = "WfNotificationDelegate"]
        struct Delegate;

        unsafe impl NSObjectProtocol for Delegate {}

        unsafe impl UNUserNotificationCenterDelegate for Delegate {
            // 이 답이 없으면 앱 창을 보고 있을 때 알림이 뜨지 않는다.
            #[unsafe(method(userNotificationCenter:willPresentNotification:withCompletionHandler:))]
            fn will_present(
                &self,
                _center: &UNUserNotificationCenter,
                _notification: &UNNotification,
                done: &DynBlock<dyn Fn(UNNotificationPresentationOptions)>,
            ) {
                done.call((UNNotificationPresentationOptions::Banner
                    | UNNotificationPresentationOptions::List
                    | UNNotificationPresentationOptions::Sound,));
            }
        }
    );

    pub fn init() {
        let Some(center) = center() else { return };
        // SAFETY: NSObject의 init은 언제나 부를 수 있다.
        let delegate: Retained<Delegate> = unsafe { msg_send![Delegate::alloc(), init] };
        center.setDelegate(Some(ProtocolObject::from_ref(&*delegate)));
        // center는 delegate를 약하게 잡으므로 앱이 끝날 때까지 살려 둔다.
        std::mem::forget(delegate);
    }

    pub fn send(title: &str, body: &str) -> Result<(), String> {
        let center = center().ok_or("앱 번들 밖에서는 보낼 수 없음")?;
        let content = UNMutableNotificationContent::new();
        content.setTitle(&NSString::from_str(title));
        content.setBody(&NSString::from_str(body));
        content.setSound(Some(&UNNotificationSound::defaultSound()));
        let request = UNNotificationRequest::requestWithIdentifier_content_trigger(
            &NSUUID::new().UUIDString(),
            &content,
            None,
        );
        let (tx, rx) = mpsc::channel();
        let block = RcBlock::new(move |error: *mut NSError| {
            // SAFETY: macOS가 콜백이 끝날 때까지 유효한 객체이거나 null을 넘겨준다.
            let _ = tx.send(unsafe { error.as_ref() }.map(|e| e.localizedDescription().to_string()));
        });
        center.addNotificationRequest_withCompletionHandler(&request, Some(&block));
        match rx.recv_timeout(Duration::from_secs(5)) {
            Ok(None) => Ok(()),
            Ok(Some(e)) => Err(e),
            Err(_) => Err("macOS가 답하지 않음".into()),
        }
    }

    /// 앱 번들 밖(tauri dev)에서 호출하면 앱이 죽으므로 그때는 None.
    fn center() -> Option<Retained<UNUserNotificationCenter>> {
        let bundle = NSBundle::mainBundle();
        bundle.bundleIdentifier()?;
        if !bundle.bundlePath().to_string().ends_with(".app") {
            return None;
        }
        Some(UNUserNotificationCenter::currentNotificationCenter())
    }

    pub fn status() -> &'static str {
        let Some(center) = center() else { return "unknown" };
        let (tx, rx) = mpsc::channel();
        let block = RcBlock::new(move |s: NonNull<UNNotificationSettings>| {
            // SAFETY: macOS가 콜백이 끝날 때까지 유효한 객체를 넘겨준다.
            let _ = tx.send(unsafe { s.as_ref() }.authorizationStatus());
        });
        center.getNotificationSettingsWithCompletionHandler(&block);
        match rx.recv_timeout(Duration::from_secs(3)) {
            Ok(UNAuthorizationStatus::Denied) => "denied",
            // 확실히 허용된 것이 아니면 보냈다고 하지 않는다. 다음 조회 때 다시 확인한다.
            Ok(UNAuthorizationStatus::NotDetermined) | Err(_) => "default",
            Ok(_) => "granted",
        }
    }

    pub fn request() {
        let Some(center) = center() else { return };
        let block = RcBlock::new(|_granted: Bool, error: *mut NSError| {
            // SAFETY: macOS가 콜백이 끝날 때까지 유효한 객체이거나 null을 넘겨준다.
            if let Some(e) = unsafe { error.as_ref() } {
                eprintln!("알림 허용 요청 실패: {}", e.localizedDescription());
            }
        });
        center.requestAuthorizationWithOptions_completionHandler(
            UNAuthorizationOptions::Alert | UNAuthorizationOptions::Sound,
            &block,
        );
    }
}
