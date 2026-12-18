//! Warframe 뉴비 알림 앱 - 네이티브 쪽 코드.
//!
//! 이 앱은 게임 메모리, 게임 파일, 게임 로그를 읽지 않고 키 입력도 자동화하지 않는다.
//! 모든 데이터는 공개 웹 API(warframestat.us, warframe.market)에서 가져온다.
//! '내 진행도' 탭은 사용자가 불러오기를 누를 때만 워프레임 공식 공개 프로필
//! (api.warframe.com/cdn/getProfileViewingData.php)을 HTTP 플러그인으로 한 번 조회한다.
//! 허용 주소는 capabilities/profile.json(main 창 전용)에 있다.
//! Rust 쪽은 트레이 아이콘, 창 숨기기/보이기, 플러그인 등록만 담당하고
//! 실제 조회/알림 로직은 TypeScript(src/)에 있다.

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

const MINIMIZED_ARG: &str = "--minimized";

fn show_window(app: &AppHandle, label: &str) {
    if let Some(w) = app.get_webview_window(label) {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // 두 번째 실행 시 새 창을 띄우지 않고 기존 창을 보여준다.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_window(app, "main");
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        // 월드 상태·시세·공식 공개 프로필 요청에 같이 쓴다 (허용 주소는 capabilities/*.json).
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![MINIMIZED_ARG]),
        ))
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "열기", true, None::<&str>)?;
            let price = MenuItem::with_id(app, "price", "시세 검색", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &price, &quit])?;

            TrayIconBuilder::with_id("main-tray")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("워프레임 뉴비 알리미")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_window(app, "main"),
                    "price" => show_window(app, "price"),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_window(tray.app_handle(), "main");
                    }
                })
                .build(app)?;

            // 윈도우 시작 시 자동 실행된 경우에는 트레이에만 머문다.
            let started_minimized = std::env::args().any(|a| a == MINIMIZED_ARG);
            if !started_minimized {
                show_window(app.handle(), "main");
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            // 창의 X 버튼은 종료가 아니라 트레이로 숨기기. 종료는 트레이 메뉴에서.
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app, _event| {
            // macOS: 창을 닫아 숨긴 뒤 Dock 아이콘을 누르면 메인 창을 다시 보여 준다.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { has_visible_windows, .. } = _event {
                if !has_visible_windows {
                    show_window(_app, "main");
                }
            }
        });
}
