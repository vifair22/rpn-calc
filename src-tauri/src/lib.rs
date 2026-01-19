use std::str::FromStr;
use std::sync::Mutex;

use num_bigint::BigInt;
use rust_decimal::prelude::{FromPrimitive, ToPrimitive};
use rust_decimal::{Decimal, MathematicalOps};
use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

const GITLAB_BASE: &str = "https://git.airies.net";
const GITLAB_PROJECT: &str = "vifair22%2Frpn-calc";
const RELEASES_URL: &str = "https://git.airies.net/vifair22/rpn-calc/-/releases";

#[derive(Deserialize)]
struct Release {
    tag_name: String,
}

#[derive(Serialize, Clone)]
struct UpdateStatus {
    level: String,
    message: String,
}

struct AppState {
    stack: Mutex<Vec<Decimal>>,
}

#[derive(serde::Serialize)]
struct PopResult {
    stack: Vec<String>,
    value: Option<String>,
}

fn binary_op<F>(state: &AppState, op_name: &str, op: F) -> Result<Vec<String>, String>
where
    F: FnOnce(Decimal, Decimal) -> Result<Decimal, String>,
{
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    if stack.len() < 2 {
        return Err(format!("need at least two values for {}", op_name));
    }
    let a = stack[stack.len() - 2];
    let b = stack[stack.len() - 1];
    let result = op(a, b)?;
    stack.pop();
    stack.pop();
    stack.push(result);
    Ok(stack.iter().map(|value| value.normalize().to_string()).collect())
}

fn unary_op<F>(state: &AppState, op_name: &str, op: F) -> Result<Vec<String>, String>
where
    F: FnOnce(Decimal) -> Result<Decimal, String>,
{
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    if stack.is_empty() {
        return Err(format!("need at least one value for {}", op_name));
    }
    let value = stack[stack.len() - 1];
    let result = op(value)?;
    stack.pop();
    stack.push(result);
    Ok(stack.iter().map(|value| value.normalize().to_string()).collect())
}

fn pow_decimal_int(base: Decimal, exp: i64) -> Result<Decimal, String> {
    if exp == 0 {
        return Ok(Decimal::ONE);
    }
    if exp < 0 {
        if base.is_zero() {
            return Err("division by zero".to_string());
        }
        let denom = pow_decimal_int(base, -exp)?;
        return Decimal::ONE
            .checked_div(denom)
            .ok_or_else(|| "overflow".to_string());
    }
    if base.scale() == 0 {
        if let Some(base_int) = base.to_i128() {
            let exp_u32 = u32::try_from(exp).map_err(|_| "exponent out of range".to_string())?;
            let big = BigInt::from(base_int).pow(exp_u32);
            let value = Decimal::from_str(&big.to_string())
                .map_err(|_| "overflow".to_string())?;
            return Ok(value);
        }
    }
    let mut result = Decimal::ONE;
    let mut power = base;
    let mut exponent = exp;
    while exponent > 0 {
        if exponent % 2 == 1 {
            result = result
                .checked_mul(power)
                .ok_or_else(|| "overflow".to_string())?;
        }
        power = power
            .checked_mul(power)
            .ok_or_else(|| "overflow".to_string())?;
        exponent /= 2;
    }
    Ok(result)
}

#[tauri::command]
fn push(value: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err("value is required".to_string());
    }
    let parsed = Decimal::from_str(trimmed).map_err(|_| {
        if trimmed.len() > 29 {
            "number too large".to_string()
        } else {
            "invalid number".to_string()
        }
    })?;
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.push(parsed);
    Ok(stack.iter().map(|value| value.normalize().to_string()).collect())
}

#[tauri::command]
fn pop(state: tauri::State<AppState>) -> Result<PopResult, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    let value = stack.pop();
    Ok(PopResult {
        stack: stack.iter().map(|value| value.normalize().to_string()).collect(),
        value: value.map(|value| value.normalize().to_string()),
    })
}

#[tauri::command]
fn clear(state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    stack.clear();
    Ok(Vec::new())
}

#[tauri::command]
fn apply(op: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    match op.as_str() {
        "+" => binary_op(&state, "addition", |a, b| {
            a.checked_add(b).ok_or_else(|| "overflow".to_string())
        }),
        "-" => binary_op(&state, "subtraction", |a, b| {
            a.checked_sub(b).ok_or_else(|| "overflow".to_string())
        }),
        "*" => binary_op(&state, "multiplication", |a, b| {
            a.checked_mul(b).ok_or_else(|| "overflow".to_string())
        }),
        "/" => binary_op(&state, "division", |a, b| {
            if b.is_zero() {
                Err("division by zero".to_string())
            } else {
                a.checked_div(b).ok_or_else(|| "overflow".to_string())
            }
        }),
        "%" => binary_op(&state, "modulo", |a, b| {
            if b.is_zero() {
                Err("division by zero".to_string())
            } else {
                a.checked_rem(b).ok_or_else(|| "overflow".to_string())
            }
        }),
        "pow" => binary_op(&state, "power", |a, b| {
            let Some(exp) = b.to_i64() else {
                return Err("exponent must be integer".to_string());
            };
            let exp_decimal = Decimal::from_i64(exp).ok_or("exponent out of range".to_string())?;
            if exp_decimal != b {
                return Err("exponent must be integer".to_string());
            }
            pow_decimal_int(a, exp)
        }),
        _ => Err("unknown operator".to_string()),
    }
}

#[tauri::command]
fn unary(op: String, state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    match op.as_str() {
        "inv" => unary_op(&state, "reciprocal", |value| {
            if value.is_zero() {
                Err("division by zero".to_string())
            } else {
                Decimal::ONE
                    .checked_div(value)
                    .ok_or_else(|| "overflow".to_string())
            }
        }),
        "sqr" => unary_op(&state, "square", |value| {
            value
                .checked_mul(value)
                .ok_or_else(|| "overflow".to_string())
        }),
        "sqrt" => unary_op(&state, "square root", |value| {
            if value.is_sign_negative() {
                Err("square root of negative".to_string())
            } else {
                value
                    .sqrt()
                    .ok_or_else(|| "overflow".to_string())
            }
        }),
        "neg" => unary_op(&state, "negate", |value| {
            Decimal::ZERO
                .checked_sub(value)
                .ok_or_else(|| "overflow".to_string())
        }),
        _ => Err("unknown operator".to_string()),
    }
}

#[tauri::command]
fn swap(state: tauri::State<AppState>) -> Result<Vec<String>, String> {
    let mut stack = state
        .stack
        .lock()
        .map_err(|_| "stack lock poisoned".to_string())?;
    if stack.len() < 2 {
        return Err("need at least two values to swap".to_string());
    }
    let len = stack.len();
    stack.swap(len - 1, len - 2);
    Ok(stack.iter().map(|value| value.normalize().to_string()).collect())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                let window = window.clone();
                tauri::async_runtime::spawn(async move {
                    check_for_app_update(window).await;
                });
            }
            Ok(())
        })
        .manage(AppState {
            stack: Mutex::new(Vec::new()),
        })
        .invoke_handler(tauri::generate_handler![push, pop, clear, apply, swap, unary])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

async fn check_for_app_update(window: tauri::WebviewWindow) {
    let _ = window.emit(
        "update_status",
        UpdateStatus {
            level: "info".to_string(),
            message: "Checking for updates...".to_string(),
        },
    );
    let api_url = format!(
        "{}/api/v4/projects/{}/releases",
        GITLAB_BASE, GITLAB_PROJECT
    );
    let client = reqwest::Client::new();
    let releases: Vec<Release> = match client.get(api_url).send().await {
        Ok(resp) => match resp.error_for_status() {
            Ok(ok) => match ok.json().await {
                Ok(list) => list,
                Err(_) => {
                    let _ = window.emit(
                        "update_status",
                        UpdateStatus {
                            level: "warning".to_string(),
                            message: "Update check failed.".to_string(),
                        },
                    );
                    return;
                }
            },
            Err(_) => {
                let _ = window.emit(
                    "update_status",
                    UpdateStatus {
                        level: "warning".to_string(),
                        message: "Update check failed.".to_string(),
                    },
                );
                return;
            }
        },
        Err(_) => {
            let _ = window.emit(
                "update_status",
                UpdateStatus {
                    level: "warning".to_string(),
                    message: "Update check failed.".to_string(),
                },
            );
            return;
        }
    };

    let Some(latest) = releases.first() else {
        let _ = window.emit(
            "update_status",
            UpdateStatus {
                level: "warning".to_string(),
                message: "No releases found.".to_string(),
            },
        );
        return;
    };

    let remote = semver::Version::parse(latest.tag_name.trim_start_matches('v'))
        .unwrap_or_else(|_| semver::Version::new(0, 0, 0));
    let local = semver::Version::parse(env!("CARGO_PKG_VERSION"))
        .unwrap_or_else(|_| semver::Version::new(0, 0, 0));

    if remote <= local {
        let _ = window.emit(
            "update_status",
            UpdateStatus {
                level: "success".to_string(),
                message: format!("Up to date ({})", latest.tag_name),
            },
        );
        return;
    }

    let _ = window.emit(
        "update_status",
        UpdateStatus {
            level: "info".to_string(),
            message: format!("New version {} available.", latest.tag_name),
        },
    );
    let proceed = window
        .dialog()
        .message(&format!(
            "Version {} is available. Would you like to update now?",
            latest.tag_name
        ))
        .title("Update Available")
        .buttons(MessageDialogButtons::YesNo)
        .blocking_show();

    if proceed {
        let _ = window.emit(
            "update_status",
            UpdateStatus {
                level: "info".to_string(),
                message: "Opening releases page...".to_string(),
            },
        );
        let _ = webbrowser::open(RELEASES_URL);
        let _ = window.close();
    }
}
