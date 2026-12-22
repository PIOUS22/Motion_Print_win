#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[cfg(not(windows))]
compile_error!("MOTION PRINT supports Windows only");

use mp_core::{booklet, pages};

#[tauri::command]
async fn plan_booklet(range: String, total: u32, sig: usize, rtl: bool) -> Result<Vec<[booklet::Side; 2]>, String> {
    let list = pages::parse(&range, total).map_err(|e| format!("Invalid page range: {e:?}"))?;
    let binding = if rtl { booklet::Binding::RightToLeft } else { booklet::Binding::LeftToRight };
    Ok(booklet::impose(&list, sig, binding).into_iter().map(|s| [s.front, s.back]).collect())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![plan_booklet])
        .run(tauri::generate_context!())
        .expect("failed to start MOTION PRINT");
}
